import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import PayoutAccountForm, { check, sameName } from "./PayoutAccountForm.jsx";
import { STUDIO_UI } from "../pages/StudioPayouts.jsx";

// This screen decides where somebody's money lands, so the things worth
// holding still are the ones that would send it to the wrong place: a
// nine-digit account number going through, a change taking effect
// without the email, or the screen saying it changed when it has not.

const ACCOUNT = {
  kind: "person",
  fullName: "Ola Oriola",
  nin: "12345678901",
  companyName: "",
  rcNumber: "",
  tin: "",
  bankName: "Guaranty Trust Bank",
  accountNumber: "0123456789",
  accountName: "ORIOLA, OLA",
};

const hands = () => ({
  onSave: vi.fn(),
  onRequestChange: vi.fn(),
  onCancelChange: vi.fn(),
  onResend: vi.fn(),
});

let on;
beforeEach(() => {
  on = hands();
});

const show = (props = {}) =>
  render(<PayoutAccountForm ui={STUDIO_UI} {...on} {...props} />);

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fillPerson = (over = {}) => {
  const all = { ...ACCOUNT, ...over };
  type("Full name", all.fullName);
  type("NIN", all.nin);
  type("Bank", all.bankName);
  type("Account number", all.accountNumber);
  type("Account name", all.accountName);
};

describe("what it refuses", () => {
  it("will not save an empty form, and says why for each field", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));

    expect(on.onSave).not.toHaveBeenCalled();
    const said = screen.getAllByRole("alert").map((p) => p.textContent);
    expect(said).toHaveLength(5);
    for (const p of said) expect(p.length).toBeGreaterThan(20);
  });

  it("will not take an account number that is not ten digits", () => {
    show();
    fillPerson({ accountNumber: "012345678" });
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));

    expect(on.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/10 digits. This one has 9/)).toBeInTheDocument();
  });

  it("will not take a NIN that is not eleven digits", () => {
    show();
    fillPerson({ nin: "1234567890" });
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));

    expect(on.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/11 digits. Yours has 10/)).toBeInTheDocument();
  });

  // This used to cut to the first ten digits, which turned a pasted
  // phone number into a different, valid-looking account number with no
  // warning anywhere. Over-length is kept now so it can be reported.
  it("keeps too many digits rather than quietly cutting them to ten", () => {
    show();
    fillPerson();
    type("Account number", "+234 801 234 5678");
    expect(screen.getByLabelText("Account number")).toHaveValue("2348012345678");

    fireEvent.click(screen.getByRole("button", { name: "Save account" }));
    expect(on.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/10 digits. This one has 13/)).toBeInTheDocument();
  });

  it("says so for a NIN that is too long, instead of trimming it", () => {
    show();
    fillPerson();
    type("NIN", "1234567890123456");
    expect(screen.getByLabelText("NIN")).toHaveValue("1234567890123456");

    fireEvent.click(screen.getByRole("button", { name: "Save account" }));
    expect(on.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/11 digits. Yours has 16/)).toBeInTheDocument();
  });

  it("refuses a name long enough to be a pasted page", () => {
    show();
    fillPerson({ fullName: "a".repeat(141) });
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));
    expect(on.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/at most 140 characters/)).toBeInTheDocument();
  });

  it("says how many things are wrong, and puts the cursor on the first", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));

    expect(screen.getByRole("status")).toHaveTextContent("5 fields need fixing");
    expect(screen.getByLabelText("Full name")).toHaveFocus();
  });

  it("will not crash on a field that arrives as a number", () => {
    // check() runs before every early return, so one integer field from
    // an API unmounted the whole page rather than failing that field.
    expect(() => show({ account: { ...ACCOUNT, fullName: 12345, rcNumber: 678 } })).not.toThrow();
    expect(screen.getByText("12345")).toBeInTheDocument();
  });

  it("never lets anything but digits into the number", () => {
    show();
    fillPerson({ accountNumber: "0123456789" });
    type("Account number", "012-345 6789");
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));
    expect(on.onSave).toHaveBeenCalledWith(expect.objectContaining({ accountNumber: "0123456789" }));
  });
});

describe("a name that does not match the bank's", () => {
  it("warns, and still lets it through", () => {
    show();
    fillPerson({ accountName: "Jane Doe" });

    expect(screen.getByText(/not the name you gave above/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save account" }));
    expect(on.onSave).toHaveBeenCalledTimes(1);
  });

  it("does not warn when the bank has written the same name differently", () => {
    show();
    fillPerson({ accountName: "ORIOLA, OLA" });
    expect(screen.queryByText(/not the name you gave above/)).toBeNull();
  });

  it("knows the same words in another order are the same name", () => {
    expect(sameName("Ola Oriola", "ORIOLA, OLA")).toBe(true);
    expect(sameName("Ola Oriola", "ola  oriola")).toBe(true);
    expect(sameName("Ola Oriola", "Jane Doe")).toBe(false);
    expect(sameName("Ola Oriola", "")).toBe(true);
  });

  // The ordinary case for this product, and the one thing this screen
  // must never do: tell somebody their own name is wrong. They type
  // proper Yoruba or Igbo and the bank holds plain ASCII.
  it("does not warn when the marks are the only difference", () => {
    expect(sameName("Chinedu Ọkẽkẽ", "Chinedu Okeke")).toBe(true);
    expect(sameName("Olúáwáségun Adéyẽmí", "Oluawasegun Adeyemi")).toBe(true);
    expect(sameName("Ṣade Ṣoyinka", "Sade Soyinka")).toBe(true);
    expect(sameName("Adébayọ", "ADEBAYO")).toBe(true);
  });

  it("still warns for a different name written in the same script", () => {
    expect(sameName("Chinedu Ọkẽkẽ", "Chinedu Adeyemi")).toBe(false);
  });

  // The opposite failure: a name outside the Latin alphabet survived
  // none of the stripping, came out empty, and turned the only bounce
  // guard on the screen off without saying so.
  it("compares a non-Latin name rather than giving up on it", () => {
    expect(sameName("陳大文", "陳大文")).toBe(true);
    expect(sameName("陳大文", "Chan Tai Man")).toBe(false);
    expect(sameName("Алексей", "АЛЕКСЕЙ")).toBe(true);
  });

  it("will not fall over on a name that is not a string", () => {
    expect(sameName(12345, "12345")).toBe(true);
    expect(sameName(null, undefined)).toBe(true);
  });
});

describe("reaching it from a keyboard, and hearing it", () => {
  // A screen reader says "radio button, 1 of 2", the user presses an
  // arrow, and nothing happened: both were tab stops and no key was
  // handled. The promise the role makes has to be kept.
  it("moves between the two choices with the arrow keys", () => {
    show();
    const [me, co] = screen.getAllByRole("radio");
    expect(me).toHaveAttribute("aria-checked", "true");
    expect(me).toHaveAttribute("tabindex", "0");
    expect(co).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(me, { key: "ArrowRight" });
    expect(screen.getAllByRole("radio")[1]).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("Registered name")).toBeInTheDocument();

    fireEvent.keyDown(screen.getAllByRole("radio")[1], { key: "ArrowLeft" });
    expect(screen.getAllByRole("radio")[0]).toHaveAttribute("aria-checked", "true");

    // And it wraps, so neither end is a dead key.
    fireEvent.keyDown(screen.getAllByRole("radio")[0], { key: "ArrowUp" });
    expect(screen.getAllByRole("radio")[1]).toHaveAttribute("aria-checked", "true");
  });

  it("reads out the hint under a field, not only the complaint", () => {
    show();
    // "Nigeria requires it on a payout of this kind" was a plain
    // paragraph a screen reader never reached.
    const nin = screen.getByLabelText("NIN");
    expect(nin).toHaveAttribute("aria-describedby", "hint-nin");

    show({ defaultKind: "company" });
    // This one is the difference between required and optional.
    expect(screen.getByLabelText("Tax identification number")).toHaveAttribute(
      "aria-describedby",
      "hint-tin",
    );
  });

  it("keeps the hint audible once the field is also wrong", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));
    expect(screen.getByLabelText("NIN")).toHaveAttribute("aria-describedby", "why-nin hint-nin");
  });
});

describe("a company rather than a person", () => {
  it("asks the company's questions, and not a person's", () => {
    show({ defaultKind: "company" });
    expect(screen.getByLabelText("Registered name")).toBeInTheDocument();
    expect(screen.getByLabelText("Registration number")).toBeInTheDocument();
    expect(screen.queryByLabelText("NIN")).toBeNull();
  });

  it("does not need a tax number to be paid", () => {
    expect(
      check({ ...ACCOUNT, kind: "company", companyName: "Vanta Works Limited", rcNumber: "RC 1", tin: "" }),
    ).toEqual({});
  });
});

// The whole reason this screen is not just a form.
describe("changing an account that already exists", () => {
  it("asks for a change rather than saving one", () => {
    show({ account: ACCOUNT });
    fireEvent.click(screen.getByRole("button", { name: "Change account" }));
    type("Account number", "9988776655");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(on.onSave).not.toHaveBeenCalled();
    expect(on.onRequestChange).toHaveBeenCalledWith(
      expect.objectContaining({ accountNumber: "9988776655" }),
    );
  });

  it("opens with what is already there, so one field can be changed", () => {
    show({ account: ACCOUNT });
    fireEvent.click(screen.getByRole("button", { name: "Change account" }));

    expect(screen.getByLabelText("Full name")).toHaveValue("Ola Oriola");
    expect(screen.getByLabelText("Account number")).toHaveValue("0123456789");
    expect(screen.getByLabelText("Bank")).toHaveValue("Guaranty Trust Bank");
  });

  it("says which account is being paid while one is waiting", () => {
    const pending = { ...ACCOUNT, accountNumber: "9988776655", id: "chg_1" };
    show({ account: ACCOUNT, pending });

    const today = screen.getByLabelText("The account in use");
    const next = screen.getByLabelText("The new account");

    expect(within(today).getByText("0123456789")).toBeInTheDocument();
    expect(within(next).getByText("9988776655")).toBeInTheDocument();
    expect(screen.getByText(/^Open it and confirm.*keep paying your current account/)).toBeInTheDocument();
  });

  // The two headings above are the only thing a sighted reader has to go
  // on, and they were asserted nowhere: swapping them, so the page named
  // the old account as the new one, passed every test in this file.
  it("labels the two accounts the right way round on screen, not just to a reader", () => {
    const pending = { ...ACCOUNT, accountNumber: "9988776655", id: "chg_1" };
    const { container } = show({ account: ACCOUNT, pending });

    const headings = [...container.querySelectorAll("h2")].map((h) => h.textContent);
    expect(headings).toEqual([
      "We have emailed you",
      "The new account, once you confirm",
      "Where we are paying you today",
    ]);

    // And the heading sits above the number it names.
    const said = container.textContent;
    expect(said.indexOf("The new account, once you confirm")).toBeLessThan(
      said.indexOf("9988776655"),
    );
    expect(said.indexOf("Where we are paying you today")).toBeLessThan(
      said.lastIndexOf("0123456789"),
    );
  });

  // Reachable: requestPayoutChange will set a pending on a scope with no
  // account. The sentence then pointed at the pending account as the one
  // being paid, which reads as confirmation the money already moved.
  it("does not claim to be paying an account that does not exist", () => {
    show({ pending: { ...ACCOUNT, accountNumber: "5555555555", id: "chg_1" } });

    expect(screen.queryByText(/^Open it and confirm.*keep paying your current account/)).toBeNull();
    expect(screen.getByText(/can’t pay you until you confirm/)).toBeInTheDocument();
    expect(screen.queryByLabelText("The account in use")).toBeNull();
  });

  it("offers no form at all while one is waiting", () => {
    show({ account: ACCOUNT, pending: { ...ACCOUNT, accountNumber: "9988776655", id: "chg_1" } });
    expect(screen.queryByLabelText("Account number")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
  });

  it("can be called off, and the letter can be sent again", () => {
    show({ account: ACCOUNT, pending: { ...ACCOUNT, accountNumber: "9988776655", id: "chg_1" } });

    fireEvent.click(screen.getByRole("button", { name: "Cancel this change" }));
    expect(on.onCancelChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Send it again" }));
    expect(on.onResend).toHaveBeenCalledTimes(1);
  });

  // The one that would be easiest to put back by accident. This screen is
  // reached by being signed in; if being signed in could also confirm,
  // the email would be guarding nothing, and somebody who got into the
  // login could move the money on their own.
  it("offers no way at all to confirm from here", () => {
    const { container } = show({
      account: ACCOUNT,
      pending: { ...ACCOUNT, accountNumber: "9988776655", id: "chg_7" },
    });
    const labels = [...container.querySelectorAll("button")].map((b) => b.textContent.trim());
    expect(labels).toEqual(["Send it again", "Cancel this change"]);
    for (const label of labels) expect(label).not.toMatch(/confirm/i);
  });

  it("holds every button still while one is in flight", () => {
    show({
      account: ACCOUNT,
      pending: { ...ACCOUNT, accountNumber: "9988776655", id: "chg_1" },
      busy: true,
    });
    expect(screen.getByRole("button", { name: "Send it again" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel this change" })).toBeDisabled();
  });

  it("holds Change account still too", () => {
    show({ account: ACCOUNT, busy: true });
    expect(screen.getByRole("button", { name: "Change account" })).toBeDisabled();
  });
});

describe("an account that is set", () => {
  it("shows it rather than a form", () => {
    show({ account: ACCOUNT });
    expect(screen.queryByLabelText("Account number")).toBeNull();
    expect(screen.getByText("0123456789")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change account" })).toBeInTheDocument();
  });

  it("says the change needs an email before anybody starts one", () => {
    show({ account: ACCOUNT });
    expect(screen.getByText(/asks you to confirm by email first/)).toBeInTheDocument();
  });
});
