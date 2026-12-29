export type GiveawayMode = false | "preview" | "live";
export const firstDay = "2026-12-30";
export const lastDay = "2027-01-05";
export const drawDay = "2027-01-06";
const pacific = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
});
export function ticketDay(now = new Date()) {
  const fields = Object.fromEntries(pacific.formatToParts(now).map(p => [p.type, p.value]));
  return [fields.year, fields.month, fields.day].join("-");
}
export function isEntryOpen(now = new Date()) {
  const day = ticketDay(now);
  return day >= firstDay && day <= lastDay;
}
export function ticketPreview() {
  return process.env.VERCEL_ENV === "preview" && process.env.VERCEL_TARGET_ENV !== "production"
    && process.env.BEATFIRST_STAGING_ISOLATION === "1" && process.env.GROOVE_HOME_PREVIEW === "1"
    && process.env.GOLDEN_TICKET_PREVIEW === "1";
}

export function giveawayMode(): GiveawayMode {
  if (ticketPreview()) return "preview";
  if (process.env.VERCEL_ENV === "production" &&
      (!process.env.VERCEL_TARGET_ENV || process.env.VERCEL_TARGET_ENV === "production") &&
      process.env.BEATFIRST_STAGING_ISOLATION !== "1" && process.env.GOLDEN_TICKET_PREVIEW !== "1" &&
      process.env.GOLDEN_TICKET_DISABLED !== "1") return "live";
  return false;
}
