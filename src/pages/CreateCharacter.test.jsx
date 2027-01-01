import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CreateCharacter from "./CreateCharacter.jsx";
import { api } from "../data/api";

vi.mock("../components/DashboardNav", () => ({ default: () => null }));
vi.mock("../data/AuthContext.jsx", () => ({ useAuth: () => ({ user: { username: "ada" } }) }));
vi.mock("../data/character", async (original) => ({
  ...(await original()),
  uploadImage: async () => "https://pictures.example/cover.webp",
}));

const LABEL = /Where can people find more/;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "get").mockImplementation(async (path) =>
    path === "/categories" ? [{ id: "c1", name: "Mine" }] : []
  );
  vi.spyOn(api, "post").mockImplementation(async (path, body) => ({ id: "h1", ...body }));
  vi.spyOn(api, "patch").mockResolvedValue({});
});

async function fillIn(link) {
  const { container } = render(
    <MemoryRouter initialEntries={["/creators-hub/character/new?name=Hope"]}>
      <CreateCharacter />
    </MemoryRouter>
  );
  fireEvent.change(container.querySelector("input[type=file]"), {
    target: { files: [new File(["x"], "hope.png", { type: "image/png" })] },
  });
  await screen.findByAltText("Character cover");
  if (link !== undefined) {
    fireEvent.change(screen.getByLabelText(LABEL), { target: { value: link } });
  }
  fireEvent.submit(container.querySelector("form"));
}

async function save({ publish = false } = {}) {
  if (publish) fireEvent.click(screen.getByLabelText("Make Public"));
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Save Character" }));
  await waitFor(() => expect(api.post).toHaveBeenCalled());
  return api.post.mock.calls[0][1];
}

describe("the link on a new character", () => {
  it("is saved with the character, with https added for them", async () => {
    await fillIn("heartline.example/hope");
    expect((await save()).linkUrl).toBe("https://heartline.example/hope");
  });

  // One request, so there is no half done character to make twice.
  it("is published in the same request that makes the character", async () => {
    await fillIn("https://heartline.example/hope");
    expect(await save({ publish: true })).toMatchObject({
      isPublic: true,
      linkUrl: "https://heartline.example/hope",
    });
    expect(api.patch).not.toHaveBeenCalled();
  });

  it("can be left out, like everything but a name and a picture", async () => {
    await fillIn();
    expect([...document.querySelectorAll("form :required")].map((box) => box.id)).toEqual(["name"]);
    expect(await save()).toMatchObject({ linkUrl: null, isPublic: false });
  });

  it("stops at a bad one and says why, beside the box", async () => {
    await fillIn("not a link");
    expect(screen.getByText(/not a full web address/)).toBeInTheDocument();
    expect(screen.getByLabelText(LABEL)).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Save Character" })).toBeNull();
  });
});
