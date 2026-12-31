// Which ad or shared link brought somebody here.
//
// Read off the labels at the end of the link and kept until the tab closes,
// so it is still known on the sign-up form two pages later. No cookie, and
// nothing goes to the company that ran the ad. The privacy page says this;
// change one and change the other.
import { api } from "./api";

const KEY = "vantaorigin.came-from";

export const adOn = (search) => {
  const read = new URLSearchParams(search);
  const source = read.get("utm_source")?.trim();
  if (!source) return null;
  return {
    source,
    campaign: read.get("utm_campaign")?.trim() || "",
    ad: read.get("utm_content")?.trim() || "",
  };
};

// Some browsers inside other apps refuse storage. Then it lasts for the page.
let held = null;
export const currentAd = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) ?? held;
  } catch {
    return held;
  }
};

// Once per arrival: a refresh is the same person, still here.
export function noticeAd(search = window.location.search) {
  const ad = adOn(search);
  if (!ad || JSON.stringify(ad) === JSON.stringify(currentAd())) return;
  held = ad;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ad));
  } catch {
    // held has it
  }
  api.post("/public/visits", ad).catch(() => {});
}

// The link to put in an ad.
export const adLink = ({ source, campaign, ad }) => {
  const labels = new URLSearchParams({ utm_source: source });
  if (campaign.trim()) labels.set("utm_campaign", campaign.trim());
  if (ad.trim()) labels.set("utm_content", ad.trim());
  return `https://www.vantaorigin.com/start?${labels}`;
};
