// Group ("circle") switcher logic for the map side. A selection is a group id, or null for everyone.

import { t } from "@/i18n.js";

const KEY = "trailkeep.group";

/** People whose username is in the group; everyone when groupId is null or unknown. */
export function inGroup(people, groups, groupId) {
  const g = groups.find((x) => String(x.id) === String(groupId));
  if (!g) return people;
  const names = new Set(g.members.map((m) => m.username));
  return people.filter((p) => names.has(p.username));
}

/** The group id if it still exists, else null (everyone). */
export const existingGroup = (groups, groupId) =>
  groups.find((g) => String(g.id) === String(groupId))?.id ?? null;

export const memberCount = (g) => t("groups.memberCount", { count: g.members.length });

/** Group an invite goes into: the selected one, the only one, or null when they must choose. */
export const inviteGroup = (groups, groupId) => existingGroup(groups, groupId) ?? (groups.length === 1 ? groups[0].id : null);

// Remembered choice; storage can be blocked (private mode), so it is best effort
export function loadChoice() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function saveChoice(groupId) {
  try {
    if (groupId == null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(groupId));
  } catch {
    /* works without it */
  }
}
