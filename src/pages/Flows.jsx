// The four prototypes, and the door to each.
//
// Public, and meant to be sent as a link. Somebody who has never heard of
// us should be able to open one of these on a phone and understand what
// the thing does without making an account, because asking a printer to
// sign up before they can see what they are signing up for is backwards.
import { Link, useParams } from "react-router-dom";
import { usePrivatePage } from "../data/pageMeta";
import FlowPlayer from "../flows/FlowPlayer.jsx";
import { FLOWS, flowBySlug } from "../flows/flows.js";
import logoMark from "../assets/landing/hero/logo-mark.svg";

export function FlowIndex() {
  usePrivatePage();

  return (
    <div className="min-h-screen bg-night-base">
      <main className="mx-auto max-w-[820px] px-5 pb-24 pt-12 sm:px-8">
        <img src={logoMark} alt="" className="h-9 w-auto" aria-hidden="true" />
        <h1 className="mt-6 font-studio text-3xl font-bold text-white sm:text-[40px]">
          Creator Studio, walked through
        </h1>
        <p className="mt-4 max-w-[560px] font-ui text-base leading-relaxed text-neutral-300">
          Four journeys through the same thing: selling a printed book from your own page. These
          are prototypes, so nothing is connected and nothing is charged. Click through at your
          own pace.
        </p>

        <ul className="mt-10 flex flex-col gap-3">
          {FLOWS.map((flow) => {
            const ready = flow.screens.length > 0;
            const body = (
              <>
                <span
                  aria-hidden="true"
                  className="mt-1.5 block size-2.5 shrink-0 rounded-full"
                  style={{ background: ready ? flow.tint : "#3a3f4b" /* design-drift: allow */ }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-ui text-lg font-bold text-white">{flow.name}</span>
                    <span className="font-ui text-sm text-neutral-500">
                      {ready ? `${flow.screens.length} screens` : "not drawn yet"}
                    </span>
                  </span>
                  <span className="mt-1 block font-ui text-sm leading-relaxed text-neutral-400">
                    {flow.who}
                  </span>
                </span>
              </>
            );

            return (
              <li key={flow.slug}>
                {ready ? (
                  <Link
                    to={`/flows/${flow.slug}/1`}
                    className="flex gap-4 rounded-2xl border border-white/10 bg-night-card p-5 transition-colors hover:border-white/25 sm:p-6"
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="flex gap-4 rounded-2xl border border-dashed border-white/10 p-5 opacity-60 sm:p-6">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {/* Not a journey, so not in the list above: one email, once a
            week. It sits here because this is where the things to look at
            live. */}
        <h2 className="mt-12 font-ui text-lg font-bold text-white">Also to look at</h2>
        <ul className="mt-3 flex flex-col gap-3">
          <li>
            <Link
              to="/flows/weekly-report"
              className="flex gap-4 rounded-2xl border border-white/10 bg-night-card p-5 transition-colors hover:border-white/25 sm:p-6"
            >
              <span
                aria-hidden="true"
                className="mt-1.5 block size-2.5 shrink-0 rounded-full bg-[#eb1c8d]"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-ui text-lg font-bold text-white">The Monday report</span>
                  <span className="font-ui text-sm text-neutral-500">1 email</span>
                </span>
                <span className="mt-1 block font-ui text-sm leading-relaxed text-neutral-400">
                  What a creator gets every Monday about their own page. VantaOrigin only, nothing
                  about printing.
                </span>
              </span>
            </Link>
          </li>
        </ul>

        <p className="mt-10 font-ui text-sm text-neutral-500">
          Nothing on these pages is real. No account is made, no money moves, and nothing typed
          into them is kept.
        </p>
      </main>
    </div>
  );
}

export default function Flow() {
  const { slug } = useParams();
  const flow = flowBySlug(slug);

  usePrivatePage();

  if (!flow || !flow.screens.length) {
    return (
      <div className="min-h-screen bg-night-base">
        <main className="mx-auto max-w-[560px] px-5 py-24 text-center">
          <h1 className="font-ui text-2xl font-bold text-white">
            {flow ? `${flow.name} is not drawn yet` : "No such walkthrough"}
          </h1>
          <Link to="/flows" className="mt-6 inline-block font-ui text-base text-night-violet">
            The ones that are
          </Link>
        </main>
      </div>
    );
  }

  return <FlowPlayer flow={flow} />;
}
