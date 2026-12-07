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
      // The one that was missed. It is the page somebody lands on when
      // the answer is no, and it was still telling them to go and open
      // the invitation link they were sent. There is no link to open.
      "src/components/RequireStudio.jsx",
    ]) {
      expect(read(file), `${file} still says Studio is coming`).not.toMatch(
        /Creator Studio,?\s+(soon|coming)/i
      );
    }
  });
});

// The wall, and the thing that is not the wall.
//
// "No" and "I could not ask" used to be the same answer, so any failed
// request drew the not found page at a real member. That was survivable
// while Studio was reachable only from the admin bar. The commit this test
// belongs to put it on the footer and the hub, which makes a rarely walked
// path the front door.

describe("being refused and being unable to ask are different answers", () => {
  it("a failed request does not render the not found wall", async () => {
    const { render, screen } = await import("@testing-library/react");
    const { MemoryRouter } = await import("react-router-dom");
    const { vi } = await import("vitest");

    vi.resetModules();
    vi.doMock("../data/studio", () => ({
      amIInStudio: vi.fn().mockRejectedValue(new Error("Can't reach VantaOrigin.")),
    }));
    const { default: RequireStudio } = await import("./RequireStudio.jsx");

    render(
      <MemoryRouter>
        <RequireStudio>
          <p>the studio</p>
        </RequireStudio>
      </MemoryRouter>
    );

    expect(await screen.findByText("We could not check your access")).toBeInTheDocument();
    expect(screen.queryByText("Page not found")).toBeNull();
    // And a way out of it, because a blip should not be final.
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    vi.doUnmock("../data/studio");
  });

  it("a plain no is still the wall, and a yes still draws the page", async () => {
    const { render, screen } = await import("@testing-library/react");
    const { MemoryRouter } = await import("react-router-dom");
    const { vi } = await import("vitest");

    for (const [studio, expected] of [
      [false, "Page not found"],
      [true, "the studio"],
    ]) {
      vi.resetModules();
      vi.doMock("../data/studio", () => ({
        amIInStudio: vi.fn().mockResolvedValue({ studio, admin: false }),
      }));
      const { default: RequireStudio } = await import("./RequireStudio.jsx");

      const { unmount } = render(
        <MemoryRouter>
          <RequireStudio>
            <p>the studio</p>
          </RequireStudio>
        </MemoryRouter>
      );
      expect(await screen.findByText(expected)).toBeInTheDocument();
      unmount();
      vi.doUnmock("../data/studio");
    }
  });
});
