// Orders, and the one thing only whoever runs this can do to one.
//
// This screen exists because the chain stopped one step after a reader
// pressed buy. checkout.js writes the order, freezes every figure on it and
// leaves it at pending_payment for a payment provider that is not connected
// yet. Nothing anywhere moved it off that, so the print shop saw the job and
// got refused when it tried to start, nothing shipped, and the creator's
// "awaiting fulfilment" counted nothing.
//
// So this records a payment that arrived some other way, which here mostly
// means a transfer into the bank. It is not a workaround for the provider: a
// transfer will still have to be recorded by hand the day one is connected,
// because that money did not come through it.
//
// What it cannot do is decide an amount. The amount was settled when the
// order was written. This says the money arrived, who says so, and what
// reference says it did.
import { useCallback, useEffect, useState } from "react";

import { CARD, INK, BODY, MUTED } from "../AdminShell";
import { loadOrder, loadOrders, recordPayment } from "../../data/admin";

const FIELD =
  "w-full box-border min-h-[40px] rounded-lg border border-[#908a7e] bg-white px-3 py-2 font-ui text-sm text-[#1b2233] outline-none focus:border-[#6a28a8] focus:outline focus:outline-2 focus:outline-[#6a28a8] focus:outline-offset-[-1px]";
const LABEL = `block font-ui text-xs font-semibold ${INK} mb-1.5`;
const BTN =
  "inline-flex items-center justify-center min-h-[40px] px-4 rounded-lg bg-[#6a28a8] text-white font-ui text-sm font-semibold hover:opacity-90 disabled:opacity-50";
const BTN_QUIET =
  "inline-flex items-center justify-center min-h-[40px] px-4 rounded-lg border border-[#908a7e] bg-white text-[#39435a] font-ui text-sm font-medium hover:bg-[#f6f7f9] disabled:opacity-50";

// Humans read naira; the database keeps kobo. Whole amounts stay whole and
// anything with a fraction shows it, so two figures beside each other never
// read as arithmetic that does not work.
const money = (minor, currency) => {
  if (typeof minor !== "number" || !Number.isFinite(minor)) return "Not set";
  const symbol = currency === "NGN" ? "\u20a6" : currency === "GBP" ? "\u00a3" : "";
  const units = minor / 100;
  return `${symbol}${units.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(units) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

const when = (iso) => {
  if (!iso) return "";
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  return at.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

// The vocabulary 0032 actually has, said the way a person would say it.
const SAYS = {
  pending_payment: "Waiting for payment",
  paid: "Paid, waiting for the shop",
  in_production: "Being printed",
  shipped: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
  returned: "Returned",
  disputed: "Disputed",
};

const FILTERS = [
  ["pending_payment", "Waiting for payment"],
  ["paid", "Paid"],
  ["in_production", "Being printed"],
  ["shipped", "On its way"],
  ["delivered", "Delivered"],
  ["all", "Everything"],
];

// How the money came in. Named rather than assumed, because the day a
// provider is connected this is what tells the two apart.
const ARRIVED = [
  ["bank_transfer", "Bank transfer"],
  ["cash", "Cash"],
  ["paystack", "Paystack"],
  ["stripe", "Stripe"],
];

function Line({ label, value, strong }) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <span className={`shrink-0 font-ui text-sm ${MUTED}`}>{label}</span>
      <span
        className={`min-w-0 break-words text-right font-ui text-sm tabular-nums ${
          strong ? `font-semibold ${INK}` : BODY
        }`}
      >
        {value}
      </span>
    </div>
  );
}

// Recording it. The reference is required by the server and required here,
// so the refusal is read before the press rather than after it: an order
// marked paid with nothing to point at is a claim, not a record.
function RecordPayment({ order, onDone, onTrouble }) {
  const [reference, setReference] = useState("");
  const [provider, setProvider] = useState("bank_transfer");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState("");

  const send = async (event) => {
    event.preventDefault();
    if (!reference.trim() || busy) return;
    setBusy(true);
    setRefused("");
    try {
      const paid = await recordPayment(order.publicId, {
        reference: reference.trim(),
        provider,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onDone(paid);
    } catch (trouble) {
      setRefused(trouble.message);
      if (onTrouble) onTrouble(trouble.message, order.publicId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="mt-4 border-t border-[#e6e8ec] pt-4">
      <p className={`mb-3 font-ui text-sm ${BODY}`}>
        Say the money arrived. The amount was settled when the order was placed, so this does not
        ask for one.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor={`ref-${order.publicId}`}>
            Reference
          </label>
          <input
            id={`ref-${order.publicId}`}
            className={FIELD}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="What the transfer came in as"
            maxLength={120}
            required
          />
        </div>
        <div>
          <label className={LABEL} htmlFor={`how-${order.publicId}`}>
            How it arrived
          </label>
          <select
            id={`how-${order.publicId}`}
            className={FIELD}
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
          >
            {ARRIVED.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="mt-3">
        <label className={LABEL} htmlFor={`note-${order.publicId}`}>
          Note, if there is one
        </label>
        <input
          id={`note-${order.publicId}`}
          className={FIELD}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Anything whoever reads this later should know"
          maxLength={500}
        />
      </div>
      {refused && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#f3c6d4] bg-[#fdf2f7] px-4 py-3 font-ui text-sm text-[#9b1c44]"
        >
          {refused}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className={BTN} disabled={busy || !reference.trim()}>
          {busy ? "Recording" : "Record the payment"}
        </button>
        <span className={`self-center font-ui text-xs ${MUTED}`}>
          Once recorded, the print shop can start it.
        </span>
      </div>
    </form>
  );
}

// The trail for one order, which is the thing to read when somebody asks
// what happened to it.
function Trail({ publicId, onTrouble }) {
  const [events, setEvents] = useState(null);

  useEffect(() => {
    let dropped = false;
    loadOrder(publicId)
      .then((full) => {
        if (!dropped) setEvents(full.events ?? []);
      })
      .catch((trouble) => {
        if (!dropped) onTrouble(trouble.message);
      });
    return () => {
      dropped = true;
    };
  }, [publicId, onTrouble]);

  if (!events) return <p className={`mt-3 font-ui text-sm ${MUTED}`}>Reading the trail.</p>;
  if (!events.length) {
    return <p className={`mt-3 font-ui text-sm ${MUTED}`}>Nothing written down yet.</p>;
  }

  return (
    <ol className="mt-3 space-y-2">
      {events.map((event) => (
        <li key={event.id} className="border-l-2 border-[#e6e8ec] pl-3">
          <p className={`font-ui text-sm font-semibold ${INK}`}>
            {SAYS[event.status] ?? event.status}
          </p>
          <p className={`font-ui text-xs ${MUTED}`}>
            {when(event.createdAt)}
            {event.actor ? `, by the ${event.actor}` : ""}
          </p>
          {event.note && <p className={`mt-1 font-ui text-sm ${BODY}`}>{event.note}</p>}
        </li>
      ))}
    </ol>
  );
}

function OrderCard({ order, onPaid, onTrouble }) {
  const [open, setOpen] = useState(false);
  const titles = (order.items ?? [])
    .map((item) => `${item.title}${item.quantity > 1 ? ` x${item.quantity}` : ""}`)
    .join(", ");

  return (
    <li className={`${CARD} p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`break-words font-ui text-base font-semibold ${INK}`}>
            {titles || "No items on it"}
          </p>
          <p className={`font-ui text-sm ${MUTED}`}>
            {order.buyerName}, {order.countryCode}, {when(order.createdAt)}
          </p>
          <p className={`font-ui text-xs ${MUTED}`}>{order.publicId}</p>
        </div>
        <div className="text-right">
          <p className={`font-ui text-base font-semibold tabular-nums ${INK}`}>
            {money(order.totalMinor, order.currency)}
          </p>
          <p className={`font-ui text-sm ${BODY}`}>{SAYS[order.status] ?? order.status}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-x-8 sm:grid-cols-2">
        <Line label="The book" value={money(order.retailMinor, order.currency)} />
        <Line label="Delivery" value={money(order.deliveryMinor, order.currency)} />
        <Line label="What the shop is paid" value={money(order.printerCostMinor, order.currency)} />
        <Line label="Our cut" value={money(order.platformFeeMinor, order.currency)} />
        <Line label="Total" value={money(order.totalMinor, order.currency)} strong />
        {order.providerReference && <Line label="Reference" value={order.providerReference} />}
        {order.trackingNumber && (
          <Line label="Tracking" value={`${order.courier ?? ""} ${order.trackingNumber}`.trim()} />
        )}
      </div>

      {order.status === "pending_payment" ? (
        <RecordPayment order={order} onDone={onPaid} onTrouble={onTrouble} />
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={BTN_QUIET} onClick={() => setOpen(!open)}>
          {open ? "Hide what happened" : "What happened to it"}
        </button>
        {!order.printerId && order.status !== "pending_payment" && (
          <span className={`self-center font-ui text-xs ${MUTED}`}>
            No print shop has this one yet.
          </span>
        )}
      </div>

      {open && <Trail publicId={order.publicId} onTrouble={onTrouble} />}
    </li>
  );
}

export default function Orders({ onTrouble }) {
  const [status, setStatus] = useState("pending_payment");
  const [data, setData] = useState(null);
  const [problem, setProblem] = useState("");

  const complain = useCallback(
    (message, onCard) => {
      // A refusal that belongs to one order is drawn on that order. The
      // page-level slot is for what has nowhere else to go.
      if (!onCard) setProblem(message);
      if (onTrouble) onTrouble(message);
    },
    [onTrouble]
  );

  const fetchOrders = useCallback(
    async (which) => {
      try {
        setData(await loadOrders({ status: which }));
      } catch (trouble) {
        complain(trouble.message);
      }
    },
    [complain]
  );

  useEffect(() => {
    let dropped = false;
    loadOrders({ status })
      .then((got) => {
        if (!dropped) setData(got);
      })
      .catch((trouble) => {
        if (!dropped) complain(trouble.message);
      });
    return () => {
      dropped = true;
    };
  }, [status, complain]);

  // A recorded payment takes the order out of the waiting list, so the list
  // is read again rather than patched in place: the count at the top has to
  // move with it.
  const paid = (order) => {
    setProblem("");
    fetchOrders(status);
    return order;
  };

  const waiting = data?.waitingForPayment ?? 0;

  return (
    <section>
      {problem && (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-[#f3c6d4] bg-[#fdf2f7] px-5 py-4 font-ui text-base text-[#9b1c44]"
        >
          {problem}
        </p>
      )}

      <div className={`${CARD} mb-6 p-5`}>
        <p className={`font-ui text-base font-semibold ${INK}`}>
          {waiting === 0
            ? "Nothing is waiting for payment."
            : `${waiting} ${waiting === 1 ? "order is" : "orders are"} waiting for payment.`}
        </p>
        <p className={`mt-1 font-ui text-sm ${BODY}`}>
          No card is charged here yet. When the money arrives some other way, record it against the
          order and the print shop can start.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map(([value, name]) => (
          <button
            key={value}
            type="button"
            onClick={() => setStatus(value)}
            aria-pressed={status === value}
            className={
              status === value
                ? "inline-flex min-h-[40px] items-center rounded-lg bg-[#6a28a8] px-4 font-ui text-sm font-semibold text-white"
                : BTN_QUIET
            }
          >
            {name}
          </button>
        ))}
      </div>

      {!data ? (
        <p className={`font-ui text-sm ${MUTED}`}>Reading the orders.</p>
      ) : !data.orders.length ? (
        <p className={`font-ui text-sm ${MUTED}`}>Nothing here under that.</p>
      ) : (
        <ul className="space-y-4">
          {data.orders.map((order) => (
            <OrderCard
              key={order.publicId}
              order={order}
              onPaid={paid}
              onTrouble={complain}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
