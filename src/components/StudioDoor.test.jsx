import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// The ways into Creator Studio.
//
// Studio was invitation only while it was half built, so nothing could
// honestly link to it: the footer said "Creator Studio" and went to the
// hub, and the hub said "Creator Studio, soon" on a span with a dashed
// border that looked like a control and did nothing when pressed. The two
// pointed at each other and neither went anywhere.
//
// It is open to every account now. These hold the doors open, because a
// link that quietly goes back to pointing at the hub is exactly the kind
// of rot that nothing else here would catch: the page still renders, the
// suite still passes, and the only symptom is a person who cannot find
// the thing they were told they have.

const read = (file) => readFileSync(file, "utf8");

describe("the ways into Creator Studio", () => {
  it("the footer link goes to Studio, not back to the hub", () => {
    const footer = read("src/components/Footer.jsx");
    expect(footer).toContain(`{ label: "Creator Studio", to: "/studio/dashboard" }`);
    expect(footer).not.toContain(`{ label: "Creator Studio", to: "/creators-hub" }`);
  });

  it("the hub's own pill is a link and not a dead span", () => {
    const hub = read("src/pages/CreatorHub.jsx");

    // The exact thing that was wrong: a span, styled like a control.
    expect(hub).not.toContain("Creator Studio, soon");
    expect(hub).not.toMatch(/<span[^>]*border-dashed[^>]*>\s*Creator Studio/);

    expect(hub).toMatch(/<Link[\s\S]{0,200}to="\/studio\/dashboard"[\s\S]{0,300}Creator Studio/);
  });

  it("the signed-in bar carries one too", () => {
    const nav = read("src/components/DashboardNav.jsx");
    expect(nav).toContain("/studio/dashboard");
  });

  it("nothing still tells a creator that Studio is coming", () => {
    // Said in three places once. The walkthroughs are allowed to: they are
    // drawn mock-ups of a journey, not the app.
    for (const file of [
      "src/components/Footer.jsx",
      "src/pages/CreatorHub.jsx",
      "src/components/DashboardNav.jsx",
    ]) {
      expect(read(file), `${file} still says Studio is coming`).not.toMatch(
        /Creator Studio,?\s+(soon|coming)/i
      );
    }
  });
});
