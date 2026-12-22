import { locale, t } from "@/i18n.js";
import { ago } from "@/status.js";

// Pure helpers for the admin panel, sign-in, the join page and phones (tested in tests/admin.test.js).

/** "Mila Ivanova" → "mila-ivanova": lowercase a-z, 0-9 and "-", accents dropped, at most 32 characters. */
export const usernameFrom = (name) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);

/** People who can be added to a group: not already in it, and not admins (admins are never tracked). */
export const addableTo = (group, users) =>
  users.filter((u) => !u.admin && !group.members.some((m) => m.username === u.username));

/** Authenticator secret in groups of 4 for typing by hand: "JBSW Y3DP EHPK 3PXP". */
export const groupSecret = (secret) => (secret || "").replace(/\s+/g, "").match(/.{1,4}/g)?.join(" ") || "";

/** The line under a phone's name: "Used 3 h ago · added 4 Dec 2026", or "Never used · added …". Times in unix seconds. */
export function phoneMeta(p, now = Date.now() / 1000) {
  const used =
    p.lastUsedAt == null
      ? t("phones.neverUsed")
      : now - p.lastUsedAt < 60
        ? t("phones.usedJustNow")
        : t("phones.used", { ago: ago(p.lastUsedAt, now, true) });
  const date = new Date(p.createdAt * 1000).toLocaleDateString(locale.value, { day: "numeric", month: "short", year: "numeric" });
  return t("phones.meta", { used, date });
}
