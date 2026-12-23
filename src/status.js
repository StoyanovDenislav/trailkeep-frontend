// Status wording from the Trailkeep design system ("Status lines"). Same rules as the Android app's
// ContactStatus.kt, so a person reads the same on every platform.
import { locale, t } from "@/i18n.js";

export const STALE_SECONDS = 60 * 60;

/** Activity line, or null when there is no fresh activity (stock OwnTracks apps, stale reports). */
export function activityStatus(loc, now = Date.now() / 1000) {
  if (!loc || now - loc.tst >= STALE_SECONDS) return null;
  const place = loc.inregions?.[0];
  const speed = Math.round(loc.vel ?? 0);
  switch (loc.act) {
    case "vehicle":
      return { text: t("status.driving", { speed }), kind: "driving", speed };
    case "cycling":
      return { text: t("status.cycling", { speed }), kind: "cycling", speed };
    case "running":
      return { text: t("status.running"), kind: "running" };
    case "walking":
      return { text: t("status.walking"), kind: "walking" };
    case "still":
      return { text: place ? t("status.at", { place }) : t("status.stopped"), kind: "still" };
    default:
      return null;
  }
}

/** "Now", "4 min ago", "2 h ago", "3 d ago". inline: inside a sentence ("Last seen now"), so "Now" is lowercased. */
export function ago(tst, now = Date.now() / 1000, inline = false) {
  const s = Math.max(0, now - tst);
  if (s < 60) return inline ? t("time.now").toLocaleLowerCase(locale.value) : t("time.now");
  if (s < 3600) return t("time.minutesAgo", { count: Math.floor(s / 60) });
  if (s < 86400) return t("time.hoursAgo", { count: Math.floor(s / 3600) });
  return t("time.daysAgo", { count: Math.floor(s / 86400) });
}

/** The line under a name: SOS first, then activity if fresh, else place, else "Last seen …". */
export function statusLine(loc, now = Date.now() / 1000) {
  if (loc.sos) return { text: t("sos.status"), kind: "sos", stale: false };
  const a = activityStatus(loc, now);
  if (a) return { ...a, stale: false };
  const stale = now - loc.tst >= STALE_SECONDS;
  const place = loc.inregions?.[0];
  if (place && !stale) return { text: t("status.at", { place }), kind: "still", stale };
  return { text: t("status.lastSeen", { ago: ago(loc.tst, now, true) }), kind: "unknown", stale };
}

export function initials(loc) {
  if (loc.tid) return loc.tid.slice(0, 2).toUpperCase();
  const name = loc.name || loc.username || "?";
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export const displayName = (loc) => loc.name || loc.username;

/** "SOS: Anna needs help" (or may have fallen / been in a crash), the same sentences as the phone's alarm. */
export const sosTitle = (loc) =>
  t({ crash: "sos.titleCrash", fall: "sos.titleFall" }[loc.sosReason] || "sos.title", { name: displayName(loc) });

/** For text inside HTML strings handed to Leaflet (divIcon html, tooltips set innerHTML): names are user-controlled. */
export const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const personKey = (loc) => `${loc.username}/${loc.device}`;
