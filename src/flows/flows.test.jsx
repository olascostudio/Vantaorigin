import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { FLOWS } from "./flows.js";
import { ADMIN_SCREEN, RAIL_SCREEN } from "./Chrome.jsx";

// Nothing in the suite had ever rendered a walkthrough screen, which is
// how a screen that referenced an undeclared constant shipped: it built
// cleanly, every test passed, and it drew a blank page. These are cheap
// and they only check the things that fail silently.

const noop = () => {};
const titlesOf = (slug) => FLOWS.find((f) => f.slug === slug).screens.map((s) => s.title);

describe("every walkthrough screen draws something", () => {
  for (const flow of FLOWS) {
    for (const [at, entry] of flow.screens.entries()) {
      it(`${flow.slug} ${at + 1}, ${entry.title}`, () => {
        const Screen = entry.render;
        expect(Screen, `${flow.slug} ${at + 1} has no component`).toBeTypeOf("function");
        const { container, unmount } = render(
          <Screen next={noop} back={noop} goTo={noop} demo={{}} set={noop} />,
        );
        const text = container.textContent ?? "";
        expect(text.trim().length).toBeGreaterThan(80);
        for (const rubbish of ["NaN", "undefined", "[object Object]"]) {
          expect(text).not.toContain(rubbish);
        }
        unmount();
      });
    }
  }
});

describe("the walkthroughs are the sizes they claim", () => {
  it("has four flows and no duplicate screen titles inside one", () => {
    expect(FLOWS.map((f) => f.slug)).toEqual(["creator", "buyer", "printer", "admin"]);
    for (const flow of FLOWS) {
      const titles = flow.screens.map((s) => s.title);
      expect(new Set(titles).size, `${flow.slug} repeats a title`).toBe(titles.length);
    }
  });
});

// A nav item wired to a screen that does not exist looks pressable and
// goes nowhere, which is worse than being dimmed.
describe("every navigation target exists", () => {
  it("the admin sidebar only points at admin screens", () => {
    const titles = titlesOf("admin");
    for (const [item, target] of Object.entries(ADMIN_SCREEN)) {
      expect(titles, `sidebar "${item}" points at "${target}"`).toContain(target);
    }
  });

  it("the creator rail only points at creator screens", () => {
    const titles = titlesOf("creator");
    for (const [item, target] of Object.entries(RAIL_SCREEN)) {
      expect(titles, `rail "${item}" points at "${target}"`).toContain(target);
    }
  });

  // goTo takes a title, so a typo in one is a dead button that nothing
  // else can catch: it throws no error, it simply does not move.
  for (const [slug, file] of [
    ["admin", "src/flows/admin/AdminScreens.jsx"],
    ["creator", "src/flows/creator/CreatorScreens.jsx"],
    ["buyer", "src/flows/buyer/BuyerScreens.jsx"],
    ["printer", "src/flows/printer/PrinterScreens.jsx"],
  ]) {
    it(`every goTo in the ${slug} screens names a real screen`, () => {
      const source = readFileSync(file, "utf8");
      const titles = titlesOf(slug);
      const targets = [...source.matchAll(/goTo\(\s*"([^"]+)"\s*\)/g)].map((m) => m[1]);
      expect(targets.length).toBeGreaterThan(0);
      for (const target of new Set(targets)) {
        expect(titles, `goTo("${target}") in ${file}`).toContain(target);
      }
    });
  }
});
