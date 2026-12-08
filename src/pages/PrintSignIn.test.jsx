import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// The print partner's door.
//
// A shop accepted its invitation, chose a username and a password, then
// signed in at /signin and arrived in the creators hub, having never signed
// up to be a creator. The account is the same one underneath, and always
// was: what was wrong is that the only sign-in screen is addressed to
// creators and ends where creators go.
//
// So what these tests hold down is the ending. Signing in here lands in the
// portal, and an account with no shop behind it is told so in those words
// rather than being dropped somewhere that implies it joined something.

const navigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const real = await vi.importActual("react-router-dom");
  return { ...real, useNavigate: () => navigate };
});

const signIn = vi.fn(async () => {});
let currentUser = null;
vi.mock("../data/AuthContext.jsx", () => ({
  useAuth: () => ({ signIn, user: currentUser, loading: false }),
}));

const loadMyPrinter = vi.fn(async () => ({ printer: { id: "p1", name: "Printfactory" } }));
vi.mock("../data/printer", () => ({ loadMyPrinter: () => loadMyPrinter() }));
vi.mock("../data/pageMeta", () => ({ usePrivatePage: () => {} }));

const { default: PrintSignIn } = await import("./PrintSignIn.jsx");

const show = () =>
  render(
    <MemoryRouter initialEntries={["/printers"]}>
      <PrintSignIn />
    </MemoryRouter>
  );

const fillIn = (account = "@printfactory", password = "supersecret1") => {
  fireEvent.change(screen.getByLabelText("Username or email address"), {
    target: { value: account },
  });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

const notAPrinter = () => {
  const error = new Error("No such printer");
  error.status = 404;
  return error;
};

beforeEach(() => {
  navigate.mockClear();
  signIn.mockClear();
  signIn.mockImplementation(async () => {});
  loadMyPrinter.mockClear();
  loadMyPrinter.mockImplementation(async () => ({ printer: { id: "p1", name: "Printfactory" } }));
  currentUser = null;
});

describe("The print partner sign-in", () => {
  it("asks for the username the invitation told them to choose", () => {
    show();

    const field = screen.getByLabelText("Username or email address");
    // Not type="email": the username is the thing they wrote down, and a
    // browser will not submit "@printfactory" through an email field.
    expect(field).toHaveAttribute("type", "text");
    expect(field).toHaveAttribute("autocomplete", "username");
    expect(screen.getByRole("heading", { name: "Sign in to your print dashboard" })).toBeTruthy();
  });

  it("ends in the portal, which is the whole point of it", async () => {
    show();
    fillIn();

    await waitFor(() =>
      expect(signIn).toHaveBeenCalledWith({ email: "@printfactory", password: "supersecret1" })
    );
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/print", { replace: true }));
    // Never the creators hub. That is the bug this page exists to fix.
    expect(navigate).not.toHaveBeenCalledWith("/creators-hub", expect.anything());
  });

  it("tells an account with no shop behind it, rather than moving it along", async () => {
    loadMyPrinter.mockImplementation(async () => {
      throw notAPrinter();
    });
    show();
    fillIn("@somebodyelse");

    expect(await screen.findByRole("alert")).toHaveTextContent("does not print for us");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("shows what the API said when the details are wrong", async () => {
    signIn.mockImplementation(async () => {
      throw new Error("Email, username or password is incorrect");
    });
    show();
    fillIn("@printfactory", "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email, username or password is incorrect"
    );
    expect(navigate).not.toHaveBeenCalled();
    expect(loadMyPrinter).not.toHaveBeenCalled();
  });

  it("does not make somebody already signed in type it again", async () => {
    currentUser = { id: "u1", email: "shop@example.test" };
    show();

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/print", { replace: true }));
    expect(signIn).not.toHaveBeenCalled();
  });

  it("points at the reset, and says which address the code goes to", () => {
    show();

    expect(screen.getByRole("link", { name: "Forgotten your password?" })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
    // Somebody who remembers only their username needs telling, because the
    // reset asks for an address and has to.
    expect(screen.getByText(/code goes to the email address/i)).toBeTruthy();
  });
});

describe("The portal when nobody is signed in", () => {
  // RequireAuth used to send everybody to /signin. For the print pages that
  // was the wrong door, so it takes the door as a prop now.
  it("sends a visitor to the printer door, not the creator one", async () => {
    const { default: RequireAuth } = await import("../components/RequireAuth.jsx");

    render(
      <MemoryRouter initialEntries={["/print"]}>
        <Routes>
          <Route
            path="/print"
            element={
              <RequireAuth to="/printers">
                <div>the portal</div>
              </RequireAuth>
            }
          />
          <Route path="/printers" element={<div>the printer door</div>} />
          <Route path="/signin" element={<div>the creator door</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("the printer door")).toBeTruthy();
    expect(screen.queryByText("the creator door")).toBeNull();
  });

  it("still sends a creator to the creator one", async () => {
    const { default: RequireAuth } = await import("../components/RequireAuth.jsx");

    render(
      <MemoryRouter initialEntries={["/creators-hub"]}>
        <Routes>
          <Route
            path="/creators-hub"
            element={
              <RequireAuth>
                <div>the hub</div>
              </RequireAuth>
            }
          />
          <Route path="/printers" element={<div>the printer door</div>} />
          <Route path="/signin" element={<div>the creator door</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("the creator door")).toBeTruthy();
  });
});
