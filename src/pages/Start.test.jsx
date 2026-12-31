import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const auth = { user: null, signUp: vi.fn() };
vi.mock("../data/AuthContext.jsx", () => ({ useAuth: () => auth }));
vi.mock("../data/api", () => ({ API_BASE: "https://api.test", api: { post: vi.fn(async () => null) } }));

const { api } = await import("../data/api");
const { adLink, adOn, currentAd, noticeAd } = await import("../data/adSource");
const { default: Start } = await import("./Start.jsx");

function Where() {
  const { pathname, state } = useLocation();
  return <p data-testid="where">{JSON.stringify({ pathname, next: state?.next })}</p>;
}
const show = () =>
  render(
    <MemoryRouter initialEntries={["/start"]}>
      <Routes>
        <Route path="/start" element={<Start />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  auth.signUp.mockResolvedValue({ emailSent: true });
});
afterEach(() => vi.restoreAllMocks());

describe("the page an ad opens", () => {
  it("puts the name on the card, the button and the way through", async () => {
    show();
    expect(screen.getByTestId("name-card")).toHaveTextContent("No name yet");
    type("Give them a name.", "  Sub & Xero ");
    expect(screen.getByTestId("name-card")).toHaveTextContent("Sub & Xero");

    type("Your username", "ada");
    type("Email address", "ada@demo.test");
    type("Password, 8 or more", "supersecret1");
    fireEvent.click(screen.getByRole("button", { name: "Create Sub & Xero’s page" }));

    await waitFor(() => expect(screen.getByTestId("where")).toBeInTheDocument());
    expect(auth.signUp).toHaveBeenCalledWith({ username: "ada", email: "ada@demo.test", password: "supersecret1" });
    expect(JSON.parse(screen.getByTestId("where").textContent)).toEqual({
      pathname: "/signup/verify",
      next: "/creators-hub/character/new?name=Sub%20%26%20Xero",
    });
  });

  it("keeps what was typed when sign-up is refused", async () => {
    auth.signUp.mockRejectedValue(new Error("That username is taken. Try another."));
    show();
    type("Your username", "ada");
    fireEvent.submit(screen.getByLabelText("Your username").form);
    expect(await screen.findByRole("alert")).toHaveTextContent("That username is taken");
    expect(screen.getByLabelText("Your username")).toHaveValue("ada");
    expect(screen.getByRole("button", { name: "Create their page" })).toBeEnabled();
  });

  it("offers Google in a real browser and not inside TikTok", () => {
    const { unmount } = show();
    expect(screen.getByRole("link", { name: /with Google/ })).toHaveAttribute(
      "href",
      expect.stringContaining("next=%2Fcreators-hub%2Fcharacter%2Fnew")
    );
    unmount();
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone) musical_ly_33 BytedanceWebview");
    show();
    expect(screen.queryByRole("link", { name: /with Google/ })).toBeNull();
  });

  it("does not ask somebody signed in to join again", () => {
    auth.user = { username: "@ada" };
    show();
    type("Give them a name.", "Iyanu");
    expect(screen.queryByLabelText("Email address")).toBeNull();
    expect(screen.getByRole("link", { name: "Create Iyanu’s page" })).toHaveAttribute(
      "href",
      "/creators-hub/character/new?name=Iyanu"
    );
  });
});

describe("remembering the ad", () => {
  it("ignores an ordinary visit", () => {
    noticeAd("?utm_campaign=x");
    expect(api.post).not.toHaveBeenCalled();
    expect(currentAd()).toBeNull();
  });

  it("counts an arrival once, and a different ad again", () => {
    const search = "?utm_source=tiktok&utm_campaign=January+launch&utm_content=Video+1&ttclid=secret";
    const ad = { source: "tiktok", campaign: "January launch", ad: "Video 1" };
    noticeAd(search);
    noticeAd(search);
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/public/visits", ad);
    expect(currentAd()).toEqual(ad);
    noticeAd("?utm_source=instagram");
    expect(api.post).toHaveBeenCalledTimes(2);
  });

  it("makes links it can read back", () => {
    const ad = { source: "tiktok", campaign: "January & co", ad: "Video 1" };
    expect(adOn(new URL(adLink(ad)).search)).toEqual(ad);
    expect(adLink({ source: "x", campaign: " ", ad: "" })).toBe("https://www.vantaorigin.com/start?utm_source=x");
  });
});
