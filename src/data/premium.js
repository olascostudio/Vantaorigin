// Paying for Premium. The money changes hands on Polar's own pages, so all
// this ever gets back is how things stand, or an address to go to.
import { api } from "./api";

export const premiumOpen = () => api.get("/premium");
export const loadPremium = () => api.get("/me/premium");
export const checkPremium = () => api.post("/me/premium/check");
export const startCheckout = (every) => api.post("/me/premium/checkout", { every });
export const managePremium = () => api.post("/me/premium/manage");

// Leaves the site. On its own so a test can watch it happen.
export const goTo = (url) => window.location.assign(url);
