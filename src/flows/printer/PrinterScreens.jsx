// The printer's journey, as drawn.
//
// The shape of it is the agreement: a print shop sees what to print and
// where it goes, and never what anybody paid. Not out of secrecy, but
// because a printer quoting us a price should not be quoting against the
// retail price of the book.
import { PrinterFrame, CARD, BTN, BTN_QUIET, FIELD, LABEL, H1, LEAD } from "../Chrome.jsx";
import { Clock, Warn } from "../Glyphs.jsx";

const Step = ({ n, on }) => (
  <span
    className={`flex size-[26px] shrink-0 items-center justify-center rounded-full font-ui text-[13px] font-semibold tabular-nums ${
      on ? "bg-studio-brand text-white" : "bg-studio-shelf text-studio-muted"
    }`}
  >
    {n}
  </span>
);

// 1. What a shop opens from the email. The agreement comes before the
// account exists, which is the whole point of the screen.
export function Invite({ next, back, goTo, demo, set }) {
  const points = [
    "Jobs arrive one at a time. There is no minimum and no commitment to take any of them.",
    "Print files reach you through a link that stops working after 30 minutes, and only for that one job.",
    "If a reader reports damage within 48 hours of delivery, you reprint it. That is the part worth reading properly.",
    "You will never see what the reader paid or what the creator earns. You see the job and the address.",
  ];

  return (
    <PrinterFrame who={null}>
      <p className="font-ui text-[13px] font-semibold uppercase tracking-[0.08em] text-studio-brand">
        An invitation
      </p>
      <h1 className="mt-2.5 font-studio text-[34px] font-bold leading-tight tracking-[-0.02em] text-studio-ink">
        Ola Oriola has asked iPrints to print for VantaOrigin in Nigeria
      </h1>
      <p className="mt-3.5 font-ui text-base leading-relaxed">
        We send you a book to print and an address to send it to. You print it, hand it to a
        courier, and tell us the tracking number. We pay you monthly against what you printed.
      </p>

      <section className={`${CARD} mt-6 px-[22px] py-5`} aria-label="What this means">
        <h2 className="mb-3.5 font-ui text-[15px] font-semibold text-studio-ink">
          Before you decide
        </h2>
        <ul className="list-disc pl-5 font-ui text-sm leading-[1.75]">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <section className={`${CARD} mt-4 px-[22px] py-5`} aria-label="Read the agreement">
        <div className="flex gap-3.5">
          <Step n={1} on />
          <div className="min-w-0 flex-[999_1_auto]">
            <h2 className="font-ui text-base font-semibold text-studio-ink">
              Read the printer agreement
            </h2>
            <p className="mb-3.5 mt-1.5 font-ui text-sm leading-relaxed text-studio-muted">
              Four pages. It covers reprints, what we pay and when, and how either side walks away.
            </p>
            <span className="inline-flex min-h-[48px] items-center rounded-[10px] border border-studio-brand bg-studio-card px-5 font-ui text-[15px] font-semibold text-studio-brand">
              Open the agreement
            </span>
            <p className="mt-2.5 font-ui text-xs text-studio-muted">
              Printer agreement v2, 12 October 2026. You can download a copy.
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-3.5 border-t border-studio-line pt-[18px]">
          <Step n={2} on={Boolean(demo.agreed)} />
          <div className="min-w-0 flex-[999_1_auto]">
            <h2 className="font-ui text-base font-semibold text-studio-muted">Accept it</h2>
            <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-[10px] border border-studio-line bg-studio-paper p-3.5">
              <input
                type="checkbox"
                className="mt-px size-5 shrink-0 accent-studio-brand"
                checked={Boolean(demo.agreed)}
                onChange={(event) => set({ agreed: event.target.checked })}
              />
              <span className="font-ui text-sm leading-relaxed">
                I have read the printer agreement and I accept it on behalf of iPrints.
              </span>
            </label>
            <p className="mt-2.5 flex items-center gap-2 font-ui text-xs font-medium text-studio-warn">
              <Clock size={14} />
              Open the agreement first. We record the moment you accept, and which version.
            </p>
          </div>
        </div>
      </section>

      <section className={`${CARD} mt-4 px-[22px] py-5 ${demo.agreed ? "" : "opacity-60"}`} aria-label="Make your account">
        <div className="flex gap-3.5">
          <Step n={3} on={Boolean(demo.agreed)} />
          <div className="min-w-0 flex-[999_1_auto]">
            <h2 className={`font-ui text-base font-semibold ${demo.agreed ? "text-studio-ink" : "text-studio-muted"}`}>Make your sign-in</h2>
            <p className="mb-4 mt-1.5 font-ui text-sm text-studio-muted">
              {demo.agreed ? "Pick a password and the shop is set up." : "Opens once the agreement is accepted."}
            </p>
            <div className="flex flex-wrap gap-3.5">
              <div className="min-w-0 flex-[999_1_220px]">
                <span className={`${LABEL} text-studio-muted`}>Email</span>
                <div className={`${FIELD} flex items-center bg-studio-shelf text-studio-muted`}>
                  print@iprints.example
                </div>
              </div>
              <div className="min-w-0 flex-[999_1_220px]">
                <span className={`${LABEL} text-studio-muted`}>Who will use this</span>
                <div className={`${FIELD} flex items-center bg-studio-shelf text-studio-muted`}>
                  Your name
                </div>
              </div>
            </div>
            <button type="button" disabled={!demo.agreed} onClick={next} className={`mt-4 inline-flex min-h-[50px] items-center rounded-[10px] px-6 font-ui text-[15px] font-semibold text-white ${demo.agreed ? "bg-studio-brand" : "bg-office-off"}`}>
              Create the account
            </button>
          </div>
        </div>
      </section>

      <p className="mt-6 font-ui text-[13px] leading-relaxed text-studio-muted">
        This link was made for print@iprints.example and stops working on 24 November. If it has
        expired, ask Ola for another. There is no other way to make a printer account.
      </p>
    </PrinterFrame>
  );
}

// 2.
export function Jobs({ next, back, goTo, demo, set }) {
  const jobs = [
    {
      title: "Urokojin, Vol. 1",
      ref: "VO-1039",
      spec: "Full colour comic · 6.625 × 10.25in · 32 pages",
      copies: "1 copy",
      to: "To Ikeja, Lagos",
      waited: "Waiting 2 days",
      late: true,
    },
    {
      title: "Urokojin, Vol. 1",
      ref: "VO-1043",
      spec: "Full colour comic · 6.625 × 10.25in · 32 pages",
      copies: "1 copy",
      to: "To Yaba, Lagos",
      waited: "Came in 4 hours ago",
    },
    {
      title: "Atlas Veyron",
      ref: "VO-1045",
      spec: "B&W paperback · 6 × 9in · 180 pages",
      copies: "1 copy",
      to: "To Surulere, Lagos · replacing a damaged copy, no charge",
      waited: "Came in today",
      reprint: true,
    },
  ];

  return (
    <PrinterFrame wide>
      <h1 className={H1}>Jobs to print</h1>
      <p className={LEAD}>Oldest first. Somebody has been waiting for each of these.</p>

      <div className="mt-[22px] flex flex-wrap gap-2">
        {[
          ["To print", 3, true],
          ["Printed, to collect", 2],
          ["Gone", 29],
        ].map(([name, count, on]) => (
          <span
            key={name}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 font-ui text-sm font-medium ${
              on
                ? "border-studio-brand bg-studio-brand-soft text-studio-brand"
                : "border-studio-edge bg-studio-card text-studio-body"
            }`}
          >
            {name} <span className="tabular-nums opacity-70">{count}</span>
          </span>
        ))}
      </div>

      <div className="mt-[18px] flex flex-col gap-3.5">
        {jobs.map((job) => (
          <article
            key={job.ref}
            className={`flex flex-wrap items-center gap-[18px] rounded-xl border bg-studio-card px-5 py-[18px] ${
              job.late ? "border-studio-note-line" : "border-studio-line"
            }`}
          >
            <div className="min-w-0 flex-[999_1_280px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-ui text-[17px] font-semibold text-studio-ink">{job.title}</h2>
                <span className="font-ui text-[13px] tabular-nums text-studio-muted">
                  {job.ref}
                </span>
                {job.reprint && (
                  <span className="rounded-full bg-studio-brand-soft px-2.5 py-0.5 font-ui text-xs font-semibold text-studio-brand">
                    Reprint
                  </span>
                )}
              </div>
              <p className="mt-1.5 font-ui text-sm">
                {job.spec} · <strong className="text-studio-ink">{job.copies}</strong>
              </p>
              <p className="mt-1.5 font-ui text-[13px] text-studio-muted">{job.to}</p>
            </div>

            <p
              className={`shrink-0 font-ui text-[13px] ${
                job.late
                  ? "inline-flex items-center gap-1.5 font-semibold text-studio-warn"
                  : "text-studio-muted"
              }`}
            >
              {job.late && <Clock size={14} />}
              {job.waited}
            </p>

            <span className={job.late ? BTN : BTN_QUIET}>Open the job</span>
          </article>
        ))}
      </div>

      <section className={`${CARD} mt-[26px] px-5 py-[18px]`} aria-label="Getting paid">
        <h2 className="mb-2 font-ui text-[15px] font-semibold text-studio-ink">
          What you are owed
        </h2>
        <p className="font-ui text-sm leading-relaxed">
          <strong className="tabular-nums text-studio-ink">&#8358;38,200</strong> for 11 jobs
          printed since the last payment. Paid monthly, into Zenith ····8820.
        </p>
        <p className="mt-2 font-ui text-xs text-studio-muted">
          A reprint under the agreement is not billed.
        </p>
      </section>
    </PrinterFrame>
  );
}

// 3. The job itself. Everything a press needs and nothing it does not.
export function Job({ next, back, goTo, demo, set }) {
  const spec = [
    ["Copies", "1"],
    ["Trim size", "6.625 × 10.25 in"],
    ["Pages", "32"],
    ["Interior", "Full colour"],
    ["Binding", "Saddle stitch"],
    ["Cover", "Gloss, single sided"],
  ];

  const files = [
    ["Interior", "32 pages · 48.2 MB"],
    ["Cover, full wrap with bleed", "11.2 MB"],
  ];

  return (
    <PrinterFrame wide>
      <span className="font-ui text-[13px] font-medium text-studio-brand">&larr; All jobs</span>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={H1}>Urokojin, Vol. 1</h1>
          <p className={LEAD}>
            Job <span className="tabular-nums">VO-1039</span> · came in 15 November
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-studio-note-line bg-studio-note-soft px-3.5 py-2 font-ui text-[13px] font-semibold text-studio-warn">
          <Clock size={14} />
          Waiting 2 days
        </span>
      </div>

      <div className="mt-[22px] flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-4">
          <section className={`${CARD} p-5`} aria-label="The files">
            <h2 className="mb-3.5 font-ui text-base font-semibold text-studio-ink">The files</h2>
            {files.map(([name, size]) => (
              <div
                key={name}
                className="mb-2.5 flex flex-wrap items-center gap-3 rounded-[10px] border border-studio-line p-3.5"
              >
                <div className="min-w-0 flex-[999_1_160px]">
                  <p className="font-ui text-sm font-medium text-studio-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs text-studio-muted">{size}</p>
                </div>
                <button type="button" onClick={next} className={BTN_QUIET}>Download</button>
              </div>
            ))}
            <p className="mt-3.5 flex items-center gap-2 font-ui text-xs leading-relaxed text-studio-warn">
              <Clock size={15} />
              These links die in 28 minutes and are only for this job. Press again for new ones.
            </p>
          </section>

          <section className={`${CARD} p-5`} aria-label="Print it like this">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Print it like this</h2>
            <div className="mt-1.5">
              {spec.map(([key, value], at) => (
                <div
                  key={key}
                  className={`flex justify-between gap-4 py-2.5 font-ui text-sm ${
                    at === 0 ? "" : "border-t border-studio-line"
                  }`}
                >
                  <span className="text-studio-muted">{key}</span>
                  <span className={at === 0 ? "font-semibold tabular-nums text-studio-ink" : ""}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3.5 font-ui text-[13px] leading-relaxed text-studio-muted">
              If the file does not match this, stop and tell us rather than guessing. A wrong trim
              is a reprint at your cost.
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <section className={`${CARD} p-5`} aria-label="Send it to">
            <h2 className="mb-3 font-ui text-[15px] font-semibold text-studio-ink">Send it to</h2>
            <p className="font-ui text-sm leading-relaxed">
              A. Okonkwo
              <br />
              14 Oduduwa Crescent
              <br />
              Off Allen Avenue, near the GTB
              <br />
              Ikeja, Lagos
              <br />
              <span className="tabular-nums">0801 234 5678</span>
            </p>
            <p className="mt-3 border-t border-studio-line pt-3 font-ui text-[13px] text-studio-muted">
              Courier: <strong className="text-studio-ink">GIG Logistics</strong>, booked by us.
              They collect from you.
            </p>
            <button type="button" onClick={next} className={`${BTN_QUIET} mt-3 w-full`}>Print the address label</button>
          </section>

          <section className={`${CARD} p-5`} aria-label="When it is done">
            <h2 className="font-ui text-[15px] font-semibold text-studio-ink">When it is done</h2>
            <p className="mb-3.5 mt-1.5 font-ui text-[13px] leading-relaxed text-studio-muted">
              Tell us at each point. The reader is watching this move.
            </p>
            <button type="button" onClick={next} className={`${BTN} w-full`}>I have started printing</button>
            <button type="button" onClick={next} className={`${BTN_QUIET} mt-2.5 w-full`}>Handed to the courier</button>
            <div className="mt-3.5 border-t border-studio-line pt-3.5">
              <label className={LABEL} htmlFor="tracking">
                Their tracking number
              </label>
              <input id="tracking" className={FIELD} placeholder="GIG4471902" />
            </div>
          </section>

          <section className={`${CARD} p-5`} aria-label="A problem">
            <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
              Something wrong with the job?
            </h2>
            <p className="mb-3 mt-1.5 font-ui text-[13px] leading-relaxed text-studio-muted">
              A file that will not open, a trim that does not match, paper you have run out of.
            </p>
            <span className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-studio-bad bg-studio-card font-ui text-sm font-semibold text-studio-bad">
              <Warn tone="#b91c1c" size={15} />
              Send it back to us
            </span>
          </section>
        </div>
      </div>
    </PrinterFrame>
  );
}
