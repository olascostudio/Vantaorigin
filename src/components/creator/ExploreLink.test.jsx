import { describe, it, expect, vi, beforeEach } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ExploreButton, ExploreLinkEditor, useExploreLink } from "./ExploreLink.jsx";
import { readLink } from "../../data/exploreLink";

const LINK = "https://www.heartline.example/hope-breaker";
const saved = vi.fn();

function Editor({ start = null }) {
  const [link, setLink] = useState(start);
  const editor = useExploreLink(link, (next) => {
    saved(next);
    setLink(next);
  });
  return <ExploreLinkEditor editor={editor} />;
}

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const type = (value) =>
  fireEvent.change(screen.getByLabelText("Where can people find more?"), { target: { value } });

beforeEach(() => saved.mockClear());

describe("the button readers see", () => {
  it("says where it goes and opens safely in a new tab", () => {
    render(<ExploreButton link={LINK} />);
    const button = screen.getByRole("link", { name: /Explore more on heartline\.example/ });
    expect(button).toHaveAttribute("href", LINK);
    expect(button).toHaveAttribute("target", "_blank");
    expect(button.getAttribute("rel")).toMatch(/noopener.*nofollow ugc/);
  });

  it("is not there without a link, or with one that is not safe", () => {
    const { container, rerender } = render(<ExploreButton link={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ExploreButton link="javascript:alert(1)" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("adding a link", () => {
  it("adds https for somebody who left it off, and shows the button first", () => {
    render(<Editor />);
    press(/Add a link/);
    type("heartline.example/hope-breaker");
    expect(screen.getByText("What people will see")).toBeInTheDocument();
    expect(saved).not.toHaveBeenCalled();
    press("Save link");
    expect(saved).toHaveBeenCalledWith("https://heartline.example/hope-breaker");
    expect(screen.getByRole("link", { name: /Explore more/ })).toBeInTheDocument();
  });

  it("explains a mistake and saves nothing", () => {
    render(<Editor />);
    press(/Add a link/);
    type("hope breaker comic");
    press("Save link");
    expect(screen.getByRole("status")).toHaveTextContent(/not a full web address/);
    expect(saved).not.toHaveBeenCalled();
    type("http://heartline.example");
    press("Save link");
    expect(screen.getByRole("status")).toHaveTextContent(/not secure/);
    expect(saved).not.toHaveBeenCalled();
  });

  it("keeps the old link when a change is cancelled", () => {
    render(<Editor start={LINK} />);
    press("Change the link");
    type("https://elsewhere.example");
    press("Cancel");
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole("link")).toHaveAttribute("href", LINK);
  });

  it("removes a link, and puts it back", () => {
    render(<Editor start={LINK} />);
    press("Remove the link");
    expect(saved).toHaveBeenLastCalledWith(null);
    press("Undo");
    expect(saved).toHaveBeenLastCalledWith(LINK);
    expect(screen.getByRole("link")).toHaveAttribute("href", LINK);
  });
});

it("refuses the addresses the API refuses", () => {
  for (const bad of ["", "javascript:alert(1)", "mailto:a@b.example", "https://a.example@evil.example", "localhost", "127.0.0.1", "ftp://a.example"]) {
    expect(readLink(bad).error, bad).toBeTruthy();
  }
});
