// The dashboard's reading list. Everything here is refused unless the signed
// in account is named in the API's ADMIN_EMAILS setting.
import { API_BASE, api } from "./api";

// Answered for anyone: false for an ordinary creator, and for a visitor.
export const amIAdmin = () =>
  api
    .get("/admin/me")
    .then((answer) => Boolean(answer?.admin))
    .catch(() => false);

export const loadOverview = () => api.get("/admin/overview");
export const loadCreators = (limit = 50) => api.get(`/admin/creators?limit=${limit}`);
export const loadTopCharacters = (limit = 20) => api.get(`/admin/characters?limit=${limit}`);
export const loadReports = (status = "open") => api.get(`/admin/reports?status=${status}`);
export const settleReport = (id, status) => api.patch(`/admin/reports/${id}`, { status });

// The newsletter list. `q` searches inside the address; `status` narrows to
// who is still on it.
export const loadSubscribers = ({ q = "", status = "all", limit = 100, offset = 0 } = {}) =>
  api.get(
    `/admin/newsletter?status=${status}&limit=${limit}&offset=${offset}` +
      (q ? `&q=${encodeURIComponent(q)}` : "")
  );

export const setSubscriberStatus = (id, status) => api.patch(`/admin/newsletter/${id}`, { status });
export const forgetSubscriber = (id) => api.delete(`/admin/newsletter/${id}`);

// The download is a file, not JSON, so it goes straight to the browser rather
// than through the JSON helper. The session cookie travels with it.
export const subscribersFileUrl = (status = "subscribed") =>
  `${API_BASE}/admin/newsletter.csv?status=${status}`;

// The way back in. Takes a whole file or whatever was pasted, and the server
// picks the addresses out of it, so a CSV, a column from a spreadsheet and a
// line of addresses all arrive the same way.
export const importSubscribers = (text) => api.post("/admin/newsletter/import", { text });

// Writing the newsletter. A draft is kept as blocks, so the preview below is
// built the same way the real email will be.
export const loadIssues = () => api.get("/admin/newsletter/issues");
export const loadIssue = (id) => api.get(`/admin/newsletter/issues/${id}`);
export const startIssue = (writing = {}) => api.post("/admin/newsletter/issues", writing);
export const saveIssue = (id, writing) => api.patch(`/admin/newsletter/issues/${id}`, writing);
export const discardIssue = (id) => api.delete(`/admin/newsletter/issues/${id}`);
export const previewIssue = (writing) => api.post("/admin/newsletter/preview", writing);

// Sending. A test copy changes nothing; the real send answers at once and
// works through the list in the background, so the screen watches the counts.
export const sendTestCopy = (id, to) =>
  api.post(`/admin/newsletter/issues/${id}/test`, to ? { to } : {});
export const countWaiting = (id) => api.get(`/admin/newsletter/issues/${id}/waiting`);
export const sendIssue = (id) => api.post(`/admin/newsletter/issues/${id}/send`, {});

// Posting the welcome letter again to somebody who never got one.
export const resendWelcome = (to) => api.post("/admin/welcome", { to });

// Shrinking the pictures stored before anything shrank them. Answers at once
// and works through the bucket in the background, so the screen watches.
export const startShrinking = () => api.post("/admin/images/shrink", {});
export const shrinkProgress = () => api.get("/admin/images/shrink");

// How far people get, counted from what the site already holds.
export const loadFunnel = (days = 30) => api.get(`/admin/funnel?days=${days}`);

// What each ad brought.
export const loadAds = (days = 30) => api.get(`/admin/ads?days=${days}`);

// Templates: a letter's shape, kept to start the next one from.
export const loadTemplates = () => api.get("/admin/newsletter/templates");
export const saveTemplate = (name, fromIssue) =>
  api.post("/admin/newsletter/templates", { name, fromIssue });
export const forgetTemplate = (id) => api.delete(`/admin/newsletter/templates/${id}`);
export const startFromTemplate = (fromTemplate) =>
  api.post("/admin/newsletter/issues", { fromTemplate });

// The suppression list: addresses we have stopped writing to, and the way
// back. Being on it means not even a password reset arrives, so a wrong
// entry costs somebody their account.
export const loadSuppressions = (q = "") =>
  api.get(`/admin/suppressions${q ? `?q=${encodeURIComponent(q)}` : ""}`);

// `note` is required by the API, not optional: lifting one is a decision
// about somebody's access, and the record of why is the point.
export const liftSuppression = (email, note) =>
  api.delete("/admin/suppressions", { email, note });

// What the sender has told us lately. The one screen that can say whether
// the webhook is set up at all, which is otherwise a question only a SQL
// console can answer.
export const loadWebhookEvents = () => api.get("/admin/webhooks/recent");

// ---- Distribution: the costs the price floor is built from ----
//
// Admin only, like everything else here. These are the numbers a creator's
// price is judged against, so a creator who could edit them could price
// below cost.

export const loadDistributionRates = () => api.get("/admin/distribution/rates");

// What a quote would mean, before anybody saves it. Runs the real pricing
// engine on the server, so what this screen shows and what the checkout
// will charge cannot drift apart.
export const previewPrice = (body) => api.post("/admin/distribution/preview", body);

export const addPrinter = (body) => api.post("/admin/distribution/printers", body);

// Saving the same printer, format and step again corrects it rather than
// leaving two.
export const savePrinterCost = (body) => api.post("/admin/distribution/printer-costs", body);

export const addDeliveryRate = (body) => api.post("/admin/distribution/delivery-rates", body);
export const saveDeliveryRate = (id, body) =>
  api.patch(`/admin/distribution/delivery-rates/${id}`, body);

export const saveDistributionSettings = (body) => api.patch("/admin/distribution/settings", body);

// Opening a country for selling, or closing it. Countries ship closed so
// nobody prices into somewhere we cannot deliver to.
export const setCountryOpen = (code, enabled) =>
  api.patch(`/admin/distribution/countries/${encodeURIComponent(code)}`, { enabled });

// ---- Orders, and the one thing only an admin can do to one ----
//
// Nothing charges a card yet, so an order sits at pending_payment until
// somebody says the money arrived. These three are what says it.

export const loadOrders = ({ status = "pending_payment", limit = 100 } = {}) =>
  api.get(
    `/admin/orders?status=${encodeURIComponent(status)}&limit=${encodeURIComponent(limit)}`
  );

export const loadOrder = (publicId) =>
  api.get(`/admin/orders/${encodeURIComponent(publicId)}`);

// The reference is what proves it arrived. The amount is not sent: it was
// decided when the order was written and this does not get to change it.
export const recordPayment = (publicId, body) =>
  api.post(`/admin/orders/${encodeURIComponent(publicId)}/payment`, body);
