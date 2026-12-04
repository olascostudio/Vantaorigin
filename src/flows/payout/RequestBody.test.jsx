import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, fireEvent } from "@testing-library/react";
import { RequestPayment as CreatorRequest, Requested as CreatorRequested } from "../creator/CreatorScreens.jsx";
import { RequestPayment as PrinterRequest, Requested as PrinterRequested } from "../printer/PrinterScreens.jsx";
import { Requests, OneRequest } from "../admin/AdminScreens.jsx";

// The suite had 393 tests and not one of them read a figure off a
// withdraw screen, so every one of these was found by hand: a creator
// quoting ₦14,157 while the approval screen quoted ₦14,156.50 for the
// same request, and a typed "100.00" asking for ₦10,000. A test that
// only checks the screen is not blank would pass all of it.

const noop = () => {};

// The screens hold their amount in `demo` and change it through `set`,
// so a test needs somewhere for that to live.
function Harness({ screen: Screen, start = {} }) {
  const [demo, setDemo] = useState(start);
  return (
    <Screen
      next={noop}
      back={noop}
      goTo={noop}
      demo={demo}
      set={(patch) => setDemo((was) => ({ ...was, ...patch }))}
    />
  );
}

const show = (Screen, start) => render(<Harness screen={Screen} start={start} />);

// Kobo out of whatever the screen printed, so the assertions are about
// what somebody actually reads rather than what the module returned.
const kobo = (text) => {
  const found = String(text ?? "").match(/₦([\d,]+)\.(\d{2})/);
  return found ? Number(found[1].replace(/,/g, "")) * 100 + Number(found[2]) : null;
};

const breakdown = (container) => {
  const section = container.querySelector('[aria-label="What it comes to"]');
  const rows = [...section.children];
  expect(rows).toHaveLength(4);
  const at = (index) => kobo(rows[index].children[1].textContent);
  return { asked: at(0), fee: at(1), duty: at(2) ?? 0, lands: at(3) };
};

const field = (container) => container.querySelector("#ask");
const request = (container) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent.startsWith("Request "));

const type = (container, text) => fireEvent.change(field(container), { target: { value: text } });

const adminRow = (container, who) => {
  const row = [...container.querySelectorAll("tbody tr")].find((tr) =>
    tr.children[0].textContent.includes(who),
  );
  expect(row, `no row for ${who}`).toBeTruthy();
  const at = (index) => kobo(row.children[index].textContent);
  return { asked: at(1), fee: at(2), duty: at(3) ?? 0, lands: at(4), row };
};

describe("the breakdown adds up on the screen, not just in the module", () => {
  for (const [name, Screen] of [
    ["a creator", CreatorRequest],
    ["a printer", PrinterRequest],
  ]) {
    it(`${name} at every amount I can reach`, () => {
      const { container } = show(Screen);
      for (const typed of ["2000", "2500", "9999", "10000", "14350", "19100", "28700", "1"]) {
        type(container, typed);
        const bill = breakdown(container);
        expect(bill.asked, `asked for ${typed}`).toBe(Number(typed) * 100);
        expect(
          bill.fee + bill.duty + bill.lands,
          `${typed}: ${bill.fee} + ${bill.duty} + ${bill.lands} is not ${bill.asked}`,
        ).toBe(bill.asked);
      }
    });
  }
});

describe("what you type is what you asked for", () => {
  it("a decimal point does not multiply the amount by a hundred", () => {
    const { container } = show(CreatorRequest);
    type(container, "100.00");
    expect(breakdown(container).asked).toBe(10000);
    type(container, "100.50");
    expect(breakdown(container).asked).toBe(10050);
    type(container, "₦5,000.00");
    expect(breakdown(container).asked).toBe(500000);
    type(container, "2500.00");
    expect(breakdown(container).asked).toBe(250000);
  });

  it("the field can be emptied", () => {
    const { container } = show(CreatorRequest);
    type(container, "");
    expect(field(container).value).toBe("");
    expect(breakdown(container).asked).toBe(0);
  });

  it("a wall of digits cannot push the sum off an exact integer", () => {
    const { container } = show(CreatorRequest);
    type(container, "9".repeat(40));
    const bill = breakdown(container);
    expect(Number.isSafeInteger(bill.asked)).toBe(true);
    expect(bill.fee + bill.duty + bill.lands).toBe(bill.asked);
    expect(container.textContent).not.toContain("e+");
  });
});

describe("the button never stops without saying why", () => {
  const reasons = [
    ["0", "zero"],
    ["", "an empty field"],
    ["abc", "letters"],
    ["1999", "under the minimum"],
    ["2870001", "over the balance"],
  ];

  for (const [typed, why] of reasons) {
    it(`${why} gives a reason`, () => {
      const { container } = show(CreatorRequest);
      type(container, typed);
      expect(request(container).disabled, `${why} should stop the button`).toBe(true);
      const said = container.querySelector("#ask-why");
      expect(said, `${why} gave no reason`).toBeTruthy();
      expect(said.textContent.trim().length).toBeGreaterThan(20);
      expect(said.getAttribute("role")).toBe("alert");
      expect(field(container).getAttribute("aria-describedby")).toBe("ask-why");
    });
  }

  it("an amount it can send carries no reason and no stop", () => {
    const { container } = show(CreatorRequest);
    type(container, "2000");
    expect(request(container).disabled).toBe(false);
    expect(container.querySelector("#ask-why")).toBeNull();
  });
});

describe("the three screens quote one request", () => {
  it("a creator's default is the figure your queue shows for it", () => {
    const creator = show(CreatorRequest);
    const mine = breakdown(creator.container);
    expect(mine.asked).toBe(1435000);

    const admin = show(Requests);
    const theirs = adminRow(admin.container, "Ola Oriola");
    expect(theirs).toMatchObject({ asked: mine.asked, fee: mine.fee, duty: mine.duty, lands: mine.lands });
  });

  it("a printer asking for all of it is the figure on the one you read by hand", () => {
    const printer = show(PrinterRequest);
    type(printer.container, "38200");
    const theirs = breakdown(printer.container);

    const admin = show(Requests);
    expect(adminRow(admin.container, "Printfactory")).toMatchObject(theirs);

    const one = show(OneRequest);
    const rows = [...one.container.querySelectorAll('[aria-label="The request"] > div')];
    expect(rows.map((r) => kobo(r.children[1].textContent))).toEqual([
      theirs.asked,
      theirs.fee,
      theirs.duty,
      theirs.lands,
    ]);
  });
});

// Pressing Next rather than Request is how anybody walks a prototype,
// and it used to land on a ₦20,000 that belonged to neither flow.
describe("paging on shows the figure the screen before it quoted", () => {
  for (const [name, Ask, Done] of [
    ["creator", CreatorRequest, CreatorRequested],
    ["printer", PrinterRequest, PrinterRequested],
  ]) {
    it(`the ${name}'s`, () => {
      const asked = breakdown(show(Ask).container);
      const after = show(Done).container.textContent;
      expect(kobo(after.match(/₦[\d,]+\.\d{2} requested/)?.[0])).toBe(asked.asked);
      expect(after).not.toContain("₦20,000.00 requested");
    });
  }
});

describe("your queue answers to what you just pressed", () => {
  it("approving one takes it out of the count and the totals", () => {
    const { container } = show(Requests);
    const before = container.textContent;
    expect(before).toContain("₦54,550.00");

    const approve = [...container.querySelectorAll("button")].find((b) => b.textContent === "Approve");
    fireEvent.click(approve);

    const after = container.textContent;
    expect(after).not.toContain("₦54,550.00");
    expect(adminRow(container, "Ola Oriola").row.textContent).toContain("Approved");
    const waiting = [...container.querySelectorAll('[aria-label="Totals"] > div')][0];
    expect(waiting.textContent).toContain("2");
  });

  it("the fee column is the fee, and the tile is the sum of it", () => {
    const { container } = show(Requests);
    const fees = ["Ola Oriola", "Printfactory", "Tunde Bakare"].map(
      (who) => adminRow(container, who).fee,
    );
    const tiles = [...container.querySelectorAll('[aria-label="Totals"] > div')];
    expect(kobo(tiles[2].textContent)).toBe(fees.reduce((a, b) => a + b, 0));
    expect(kobo(tiles[1].textContent)).toBe(
      ["Ola Oriola", "Printfactory", "Tunde Bakare"].reduce(
        (sum, who) => sum + adminRow(container, who).asked,
        0,
      ),
    );
  });
});

describe("the message you are about to send matches what you picked", () => {
  const said = (container) => container.querySelector("#pay-why").value;

  it("a full approval does not announce a part payment", () => {
    const { container } = show(OneRequest);
    expect(said(container)).toContain("19,200");

    const all = [...container.querySelectorAll('[role="radio"]')].find((b) =>
      b.textContent.startsWith("Approve all of it"),
    );
    fireEvent.click(all);
    expect(said(container)).not.toContain("19,200");
    expect(said(container)).toContain("37,768");
  });

  it("declining does not tell them money is on its way", () => {
    const { container } = show(OneRequest);
    const no = [...container.querySelectorAll('[role="radio"]')].find((b) =>
      b.textContent.startsWith("Decline for now"),
    );
    fireEvent.click(no);
    expect(said(container)).not.toContain("on its way");
  });
});
