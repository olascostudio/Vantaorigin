import { useEffect, useState } from "react";
import { Skeleton } from "../Loading.jsx";
import { loadAds } from "../../data/admin";
import { adLink } from "../../data/adSource";

// What each ad brought, and the links to put in them.

const PLACES = ["TikTok", "Instagram", "Facebook", "YouTube", "X", "Google", "WhatsApp"];

const COLUMNS = [
  ["visits", "Visits"],
  ["joined", "Signed up"],
  ["verified", "Confirmed"],
  ["made", "Made a character"],
  ["published", "Published"],
];

const FIELD =
  "h-11 w-full rounded-lg border border-[#908a7e] bg-white px-3 font-ui text-base text-office-ink outline-none focus:border-studio-brand focus:ring-1 focus:ring-studio-brand";

function LinkMaker() {
  const [form, setForm] = useState({ source: PLACES[0], campaign: "", ad: "" });
  const [said, setSaid] = useState("");
  const set = (key) => (event) => {
    setForm({ ...form, [key]: event.target.value });
    setSaid("");
  };
  const link = adLink({ ...form, source: form.source.toLowerCase() });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setSaid("Copied");
    } catch {
      setSaid("Select the link and copy it");
    }
  };

  return (
    <div className="mt-5 border-t border-office-line pt-5">
      <h3 className="font-ui text-base font-bold text-office-ink">Make a link for an ad</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="font-ui text-sm text-office-body">
          Where it runs
          <select value={form.source} onChange={set("source")} className={`${FIELD} mt-1`}>
            {PLACES.map((place) => (
              <option key={place}>{place}</option>
            ))}
          </select>
        </label>
        <label className="font-ui text-sm text-office-body">
          Campaign
          <input value={form.campaign} onChange={set("campaign")} maxLength={60} placeholder="January launch" className={`${FIELD} mt-1`} />
        </label>
        <label className="font-ui text-sm text-office-body">
          This ad
          <input value={form.ad} onChange={set("ad")} maxLength={60} placeholder="Video 1" className={`${FIELD} mt-1`} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p data-testid="ad-link" className="min-w-0 flex-1 basis-[240px] select-all break-all rounded-lg bg-office-paper px-3 py-2.5 font-ui text-sm text-office-ink">
          {link}
        </p>
        <button
          type="button"
          onClick={copy}
          className="h-11 rounded-lg bg-studio-brand px-5 font-ui text-sm font-bold text-white hover:bg-studio-brand-dark"
        >
          Copy link
        </button>
        <span role="status" className="font-ui text-sm text-office-muted">{said}</span>
      </div>
    </div>
  );
}

export default function AdSources({ days = 30 }) {
  const [answer, setAnswer] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    loadAds(days)
      .then((next) => !gone && setAnswer(next))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [days]);

  const cell = "whitespace-nowrap py-2.5 pl-4 text-right";
  return (
    <section className="mt-4 rounded-xl border border-office-line bg-white p-5">
      <h2 className="font-ui text-base font-bold text-office-ink">
        Where sign-ups came from, these last {days} days
      </h2>

      {failed && <p role="alert" className="mt-3 font-ui text-sm text-studio-bad">These didn’t load. Refresh to try again.</p>}
      {!failed && !answer && <Skeleton className="mt-4 h-[96px] rounded-lg" />}
      {answer && (
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Sign-ups by ad">
          <table className="w-full font-ui text-sm text-office-ink">
            <thead>
              <tr className="text-office-muted">
                <th scope="col" className="py-2 text-left font-normal">Ad</th>
                {COLUMNS.map(([key, title]) => (
                  <th key={key} scope="col" className={`${cell} font-normal`}>{title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {answer.ads.map((row) => (
                <tr key={JSON.stringify([row.source, row.campaign, row.ad])} className="border-t border-office-line">
                  <th scope="row" className="min-w-[140px] py-2.5 text-left font-semibold">
                    {row.source}
                    {(row.campaign || row.ad) && (
                      <span className="block font-normal text-office-muted">
                        {[row.campaign, row.ad].filter(Boolean).join(", ")}
                      </span>
                    )}
                  </th>
                  {COLUMNS.map(([key]) => (
                    <td key={key} className={cell}>
                      {row[key]}
                      {key === "joined" && row.visits > 0 && (
                        <span className="ml-1.5 text-office-muted">
                          {Math.min(100, Math.round((row.joined / row.visits) * 100))}%
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-office-line">
                <th scope="row" className="py-2.5 text-left font-semibold">Everyone else</th>
                {COLUMNS.map(([key]) => (
                  <td key={key} className={cell}>{key === "visits" ? "" : answer.others[key]}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <LinkMaker />
    </section>
  );
}
