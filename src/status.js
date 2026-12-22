// Status wording from the Trailkeep design system ("Status lines"). Same rules as the Android app's
// ContactStatus.kt, so a person reads the same on every platform.

export const STALE_SECONDS = 60 * 60;

/** Activity line, or null when there is no fresh activity (stock OwnTracks apps, stale reports). */
export function activityStatus(loc, now = Date.now() / 1000) {
  if (!loc || now - loc.tst >= STALE_SECONDS) return null;
  const place = loc.inregions?.[0];
  const speed = Math.round(loc.vel ?? 0);
  switch (loc.act) {
    case "vehicle":
      return { text: `Driving at ${speed} km/h`, kind: "driving", speed };
    case "cycling":
      return { text: `Cycling at ${speed} km/h`, kind: "cycling", speed };
    case "running":
      return { text: "Running", kind: "running" };
    case "walking":
      return { text: "Walking", kind: "walking" };
    case "still":
      return { text: place ? `At ${place}` : "Stopped", kind: "still" };
    default:
      return null;
  }
}

/** "Now", "4 min ago", "2 h ago", "3 d ago". */
export function ago(tst, now = Date.now() / 1000) {
  const s = Math.max(0, now - tst);
  if (s < 60) return "Now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** The line under a name: activity if fresh, else place, else "Last seen …". */
export function statusLine(loc, now = Date.now() / 1000) {
  const a = activityStatus(loc, now);
  if (a) return { ...a, stale: false };
  const stale = now - loc.tst >= STALE_SECONDS;
  const place = loc.inregions?.[0];
  if (place && !stale) return { text: `At ${place}`, kind: "still", stale };
  return { text: `Last seen ${ago(loc.tst, now)}`, kind: "unknown", stale };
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
export const personKey = (loc) => `${loc.username}/${loc.device}`;
