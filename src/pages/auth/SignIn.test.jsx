import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// The one sign-in form, which everybody uses.
//
// Two things about it were wrong for a print shop. The field was
// type="email", so the username they had just been asked to choose at the end
// of their invitation would not submit at all, and the only identifier the
// API looked up was an address they never typed. And the invitation page sends
// them here as /signin?next=/print, a query parameter nothing read, so after
// signing in they arrived at the creators hub: the one room a print shop has
// no use for.
//
// A destination read out of the address bar is also the shape of an open
// redirect, so where it may point is part of what these tests are for.

const navigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const real = await vi.importActual("react-router-dom");
  return { ...real, useNavigate: () => navigate };
});

const signIn = vi.fn(async () => {});
vi.mock("../../data/AuthContext.jsx", () => ({ useAuth: () => ({ signIn }) }));
vi.mock("../../data/pageMeta", () => ({ usePrivatePage: () => {} }));

const { default: SignIn } = await import("./SignIn.jsx");

const at = (entry) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <SignIn />
    </MemoryRouter>
  );

const fillIn = (account, password = "supersecret1") => {
  fireEvent.change(screen.getByLabelText("Email address or username"), {
    target: { value: account },
  });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
};

const wentTo = async (where) =>
  waitFor(() => expect(navigate).toHaveBeenCalledWith(where, { replace: true }));

beforeEach(() => {
  navigate.mockClear();
  signIn.mockClear();
  signIn.mockImplementation(async () => {});
});

describe("Signing in", () => {
  it("takes the username somebody was asked to choose, not only an address", async () => {
    at("/signin");
    const field = screen.getByLabelText("Email address or username");

    // type="email" is the whole of the problem: a browser refuses to submit
    // "@printfactory" through one, so no API change would have been enough.
    expect(field).toHaveAttribute("type", "text");
    // Without this a password manager offers nothing, having never been told
    // what the field holds.
    expect(field).toHaveAttribute("autocomplete", "username");
    // A phone keyboard capitalises the first letter of an empty field.
    expect(field).toHaveAttribute("autocapitalize", "none");

    fillIn("@printfactory");
    await waitFor(() =>
      expect(signIn).toHaveBeenCalledWith({ email: "@printfactory", password: "supersecret1" })
    );
  });

  it("goes on to where the invitation was sending them", async () => {
    at("/signin?next=/print");
    fillIn("@printfactory");

    await wentTo("/print");
  });

  it("will not be sent to another site by its own address bar", async () => {
    // "//evil.test" is an absolute URL with the scheme left off, which is the
    // form that gets past a check for "does it start with a slash".
    //
    // "/\\evil.test" is the one the first version of this guard missed. A
    // browser reads a backslash as a slash, so it parses to https://evil.test/
    // exactly as the double slash does, while sailing through a test for
    // "starts with / and not //". pushState refuses to change origin, so it
    // threw rather than leaving the site, but a crafted link still signed
    // somebody in and then landed them nowhere.
    for (const nowhere of [
      "//evil.test",
      "/\\evil.test",
      "/\\\\evil.test",
      "https://evil.test",
      "evil.test",
      "/",
    ]) {
      navigate.mockClear();
      const view = at(`/signin?next=${encodeURIComponent(nowhere)}`);
      fillIn("@printfactory");

      await wentTo("/creators-hub");
      view.unmount();
    }
  });

  it("still prefers the door somebody was actually stopped at", async () => {
    // RequireAuth puts the destination in router state. A query parameter
    // cannot be allowed to talk over it, because anybody can write one.
    at({ pathname: "/signin", search: "?next=/print", state: { from: "/print/payouts" } });
    fillIn("@printfactory");

    await wentTo("/print/payouts");
  });

  it("says the same thing however the details are wrong", async () => {
    signIn.mockImplementation(async () => {
      throw new Error("Email, username or password is incorrect");
    });
    at("/signin");
    fillIn("@nobody");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email, username or password is incorrect"
    );
    expect(navigate).not.toHaveBeenCalled();
  });
});
