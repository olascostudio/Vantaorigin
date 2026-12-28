import { expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

let session = { username: "ada" };
vi.mock("./api", () => ({
  api: {
    get: async () => {
      if (!session) throw new Error("Not signed in");
      return { user: session };
    },
    // A reset ends every session on the account, as the API does.
    post: async (path) => {
      if (path === "/auth/reset-password") session = null;
      return { ok: true };
    },
  },
}));

const { AuthProvider, useAuth } = await import("./AuthContext.jsx");

it("stops believing somebody is signed in once a reset has ended the session", async () => {
  let auth;
  function Who() {
    auth = useAuth();
    return <p>{auth.user ? auth.user.username : "nobody"}</p>;
  }
  render(
    <AuthProvider>
      <Who />
    </AuthProvider>
  );
  expect(await screen.findByText("ada")).toBeInTheDocument();
  await act(() => auth.resetPassword("ada@example.test", "1234", "a-new-password"));
  expect(screen.getByText("nobody")).toBeInTheDocument();
});
