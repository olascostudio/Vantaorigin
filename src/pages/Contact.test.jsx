import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// The bar shows a different door to somebody signed in. Nobody is, here.
vi.mock("../data/AuthContext.jsx", () => ({ useAuth: () => ({ user: null }) }));

const sendFeedback = vi.fn();
vi.mock("../data/feedback", () => ({ sendFeedback: (...args) => sendFeedback(...args) }));

const { default: Contact } = await import("./Contact.jsx");

const send = () => {
  render(<Contact />, { wrapper: MemoryRouter });
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ada" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.test" } });
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Hello there" } });
  fireEvent.click(screen.getByRole("button", { name: "Send Message" }));
};

beforeEach(() => {
  sendFeedback.mockReset();
});

describe("The contact form", () => {
  it("sends the message, and says so once it has gone", async () => {
    sendFeedback.mockResolvedValue({ ok: true });
    send();
    expect(await screen.findByText(/Message sent/)).toBeInTheDocument();
    expect(sendFeedback).toHaveBeenCalledWith({
      message: "General Inquiry\nFrom Ada\n\nHello there",
      email: "ada@example.test",
      page: "/contact",
    });
    expect(screen.getByLabelText("Message")).toHaveValue("");
  });

  it("keeps what was written when it does not send", async () => {
    sendFeedback.mockRejectedValue(new Error("That did not send."));
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent("That did not send.");
    expect(screen.getByLabelText("Message")).toHaveValue("Hello there");
    expect(screen.queryByText(/Message sent/)).not.toBeInTheDocument();
  });
});
