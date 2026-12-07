import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

// Recording a payment that arrived some other way.
//
// The thing worth holding still here is not the list. It is that the one
// write on this screen cannot be made without a reference, cannot be made
// twice, and does not offer itself on an order that is past it. An order
// marked paid with nothing to point at is a claim rather than a record, and
// this is the screen where that would happen.

vi.mock("../../data/admin", () => ({
  loadOrders: vi.fn(),
  loadOrder: vi.fn(),
  recordPayment: vi.fn(),
}));

const api = await import("../../data/admin");
const { default: Orders } = await import("./Orders.jsx");

const WAITING = {
  publicId: "ord-aaa",
  status: "pending_payment",
  countryCode: "NG",
  currency: "NGN",
  buyerName: "A Reader",
  buyerEmail: "reader@example.test",
  retailMinor: 1500000,
  deliveryMinor: 150000,
  totalMinor: 1650000,
  printerCostMinor: 320000,
  platformFeeMinor: 180000,
  printerId: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  items: [{ title: "The Long Walk", quantity: 1, bookId: "bk-1" }],
};

const show = () => {
  const onTrouble = vi.fn();
  render(<Orders onTrouble={onTrouble} />);
  return onTrouble;
};

beforeEach(() => {
  vi.clearAllMocks();
  api.loadOrders.mockResolvedValue({ orders: [WAITING], waitingForPayment: 1 });
  api.loadOrder.mockResolvedValue({ ...WAITING, events: [] });
  api.recordPayment.mockResolvedValue({ ...WAITING, status: "paid", providerReference: "TRF-1" });
});

describe("the orders screen", () => {
  it("says how many are waiting, in words a person would use", async () => {
    show();
    expect(await screen.findByText("1 order is waiting for payment.")).toBeInTheDocument();
  });

  it("counts more than one properly", async () => {
    api.loadOrders.mockResolvedValue({
      orders: [WAITING, { ...WAITING, publicId: "ord-bbb" }],
      waitingForPayment: 2,
    });
    show();
    expect(await screen.findByText("2 orders are waiting for payment.")).toBeInTheDocument();
  });

  it("will not record a payment with no reference", async () => {
    show();
    const press = await screen.findByRole("button", { name: "Record the payment" });

    // Disabled rather than refused after the press, so the rule is read
    // before the money is claimed rather than after.
    expect(press).toBeDisabled();
    fireEvent.click(press);
    expect(api.recordPayment).not.toHaveBeenCalled();
  });

  it("records it once the reference is there, and says how it arrived", async () => {
    show();
    fireEvent.change(await screen.findByLabelText("Reference"), {
      target: { value: "  TRF-99812  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Record the payment" }));

    await waitFor(() => expect(api.recordPayment).toHaveBeenCalledTimes(1));
    expect(api.recordPayment).toHaveBeenCalledWith("ord-aaa", {
      // Trimmed, because a reference with spaces around it is the same
      // reference and the server would keep the spaces.
      reference: "TRF-99812",
      provider: "bank_transfer",
    });
  });

  it("never sends an amount", async () => {
    show();
    fireEvent.change(await screen.findByLabelText("Reference"), { target: { value: "TRF-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Record the payment" }));

    await waitFor(() => expect(api.recordPayment).toHaveBeenCalled());
    const [, sent] = api.recordPayment.mock.calls[0];
    // The total was settled when the order was written. This screen does
    // not get to change it, so it must not be able to send one.
    for (const key of Object.keys(sent)) {
      expect(key).not.toMatch(/minor|amount|total|price/i);
    }
  });

  it("does not offer to record a payment on an order that is past it", async () => {
    api.loadOrders.mockResolvedValue({
      orders: [{ ...WAITING, status: "paid", providerReference: "TRF-DONE" }],
      waitingForPayment: 0,
    });
    show();

    expect(await screen.findByText("Nothing is waiting for payment.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record the payment" })).toBeNull();
    expect(screen.getByText("TRF-DONE")).toBeInTheDocument();
  });

  it("reads the list again after a payment, so the count moves with it", async () => {
    show();
    await screen.findByText("1 order is waiting for payment.");
    expect(api.loadOrders).toHaveBeenCalledTimes(1);

    api.loadOrders.mockResolvedValue({ orders: [], waitingForPayment: 0 });
    fireEvent.change(screen.getByLabelText("Reference"), { target: { value: "TRF-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Record the payment" }));

    expect(await screen.findByText("Nothing is waiting for payment.")).toBeInTheDocument();
  });

  it("shows what the server refused, rather than looking like it worked", async () => {
    api.recordPayment.mockRejectedValue(new Error("This order is already paid"));
    const onTrouble = show();

    fireEvent.change(await screen.findByLabelText("Reference"), { target: { value: "TRF-2" } });
    fireEvent.click(screen.getByRole("button", { name: "Record the payment" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This order is already paid");
    await waitFor(() => expect(onTrouble).toHaveBeenCalledWith("This order is already paid"));
  });

  it("asks for a different list when a filter is pressed", async () => {
    show();
    await screen.findByText("1 order is waiting for payment.");

    fireEvent.click(screen.getByRole("button", { name: "On its way" }));
    await waitFor(() => expect(api.loadOrders).toHaveBeenCalledWith({ status: "shipped" }));
  });

  it("fetches the trail only when it is asked for", async () => {
    show();
    await screen.findByText("1 order is waiting for payment.");
    expect(api.loadOrder).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "What happened to it" }));
    await waitFor(() => expect(api.loadOrder).toHaveBeenCalledWith("ord-aaa"));
    expect(await screen.findByText("Nothing written down yet.")).toBeInTheDocument();
  });

  it("names who recorded it when the trail says so", async () => {
    api.loadOrder.mockResolvedValue({
      ...WAITING,
      events: [
        {
          id: "e1",
          status: "paid",
          actor: "admin",
          note: "Recorded by boss@vantaorigin.test. reference TRF-99812",
          createdAt: "2026-12-02T09:00:00.000Z",
        },
      ],
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "What happened to it" }));

    expect(
      await screen.findByText("Recorded by boss@vantaorigin.test. reference TRF-99812")
    ).toBeInTheDocument();
    expect(screen.getByText("Paid, waiting for the shop")).toBeInTheDocument();
  });

  it("says plainly when the list cannot be read at all", async () => {
    api.loadOrders.mockRejectedValue(new Error("Can't reach VantaOrigin."));
    const onTrouble = show();

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach VantaOrigin.");
    expect(onTrouble).toHaveBeenCalledWith("Can't reach VantaOrigin.");
  });
});
