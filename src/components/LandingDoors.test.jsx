import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

let auth;
vi.mock("../data/AuthContext.jsx", () => ({ useAuth: () => auth }));

const { default: Hero } = await import("./Hero.jsx");
const { default: Features } = await import("./Features.jsx");
const { default: SignIn } = await import("../pages/auth/SignIn.jsx");

const hrefs = (name) => screen.getAllByRole("link", { name }).map((a) => a.getAttribute("href"));

beforeEach(() => {
  auth = { user: null, loading: false, signIn: vi.fn() };
});

describe("The doors on the landing page", () => {
  it("sends Get started to sign up", () => {
    render(<Hero />, { wrapper: MemoryRouter });
    expect(hrefs(/Get started/)).toEqual(["/signup"]);
    expect(hrefs("Sign in")).toEqual(["/signin", "/signin"]);
  });

  it("offers the hub, not another sign in, to somebody signed in", () => {
    auth.user = { username: "ada" };
    render(<Hero />, { wrapper: MemoryRouter });
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(hrefs("Your hub")).toEqual(["/creators-hub", "/creators-hub"]);
  });

  it("gives every Learn more a page to open", () => {
    render(<Features />, { wrapper: MemoryRouter });
    expect(hrefs(/Learn more/i)).toEqual(["/character", "/creators", "/docs", "/help"]);
  });

  it("skips the form for somebody already signed in, and keeps their destination", () => {
    auth.user = { username: "ada" };
    render(
      <MemoryRouter initialEntries={["/signin?next=/settings"]}>
        <Routes>
          <Route path="/signin" element={<SignIn />} />
          <Route path="/settings" element={<p>settings page</p>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("settings page")).toBeInTheDocument();
  });
});
