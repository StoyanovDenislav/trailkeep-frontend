// Talks to the Trailkeep server on the same origin (in dev, Vite proxies /api to it). The server
// signs people in and only returns people in their groups. Error sentences from the server are shown as-is (English).
import { t } from "@/i18n.js";

export class SignedOut extends Error {}

async function getJson(path, params = {}) {
  const url = new URL(path, window.location.origin);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url, { credentials: "same-origin" });
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) throw new Error((await res.text()).trim() || `${res.status} from ${url.pathname}`);
  return res.json();
}

export const getMe = () => getJson("/api/me");

/** Sign-in refused. `step` is "code" (ask for the authenticator code) or "enroll" (also has secret and otpauthUrl). */
export class SignInError extends Error {
  constructor({ message, step, secret, otpauthUrl }) {
    super(message || t("error.signInFailed"));
    Object.assign(this, { step, secret, otpauthUrl });
  }
}

/** Resolves to the user, or rejects with a SignInError carrying the server's explanation and next step. */
export async function signIn(username, password, code, newPassword) {
  const body = { username, password };
  if (code) body.code = code;
  if (newPassword) body.newPassword = newPassword; // step "change": the admin set this password
  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new SignInError(await res.json().catch(() => ({})));
  return res.json();
}

export const signOut = () => fetch("/api/logout", { method: "POST" });

/** Latest location of every user/device (includes card name when there is one). */
export const getPeople = () => getJson("/api/0/last");

/** One day of points for a person, sorted by time. `from`/`to` are Date objects. */
export async function getTrail(username, device, from, to) {
  const utc = (d) => d.toISOString().slice(0, 19);
  const json = await getJson("/api/0/locations", {
    user: username,
    device,
    from: utc(from),
    to: utc(to),
    format: "json",
  });
  return (json.data || [])
    .filter((p) => p._type === "location")
    .sort((a, b) => a.tst - b.tst);
}

/** Calls onLocation() whenever someone in your groups sends a location. EventSource reconnects on its own. */
export function watchLocations(onLocation) {
  const events = new EventSource("/api/events");
  events.addEventListener("location", () => onLocation());
  return () => events.close();
}

async function postJson(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) throw new Error((await res.text()).trim() || t("error.generic"));
  return res.json();
}

/** { url, expiresAt } for a one-time invite to your (first) group. */
export const createInvite = (groupId) => postJson("/api/invites", groupId ? { groupId } : {});

/** { group, invitedBy, expiresAt }, or throws with the reason (expired, used). */
export const getInvite = (code) => getJson(`/api/invites/${encodeURIComponent(code)}`);

/** Creates the account; resolves to { user }. No session: sign in next (which enrolls the authenticator). */
export const acceptInvite = (code, name, username, password) =>
  postJson(`/api/invites/${encodeURIComponent(code)}/accept`, { name, username, password });

/** owntracks:// link that sets up Trailkeep or stock OwnTracks from a complete config (password and tid included). */
export function appSetupLinkFromConfig(config) {
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(config))));
  return `owntracks:///config?inline=${encodeURIComponent(b64)}`;
}

// Admin (accounts with admin: true). 204 responses have no body, so these resolve to null.
async function send(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) throw new Error((await res.text()).trim() || t("error.generic"));
  return res.status === 204 ? null : res.json();
}

const enc = encodeURIComponent;
// Phones (members only): each gets its own app password. [{ id, label, createdAt, lastUsedAt | null }], unix seconds
export const getAppPasswords = () => getJson("/api/app-passwords");
/** { id, config }; config holds the new password, shown only this once. */
export const createAppPassword = (label) => send("POST", "/api/app-passwords", { label });
export const deleteAppPassword = (id) => send("DELETE", `/api/app-passwords/${enc(id)}`);

// Groups the signed-in person is in. [{ id, name, members: [{ username, name }] }]
export const getMyGroups = () => getJson("/api/groups");
/** { id, name }; the creator is the first member. */
export const createMyGroup = (name) => send("POST", "/api/groups", { name });
export const leaveGroup = (id) => send("POST", `/api/groups/${enc(id)}/leave`);

/** [{ username, name, admin, groups: [{ id, name }], lastSeen: unix seconds | null }] */
export const getUsers = () => getJson("/api/admin/users");
export const createUser = (username, name, password) => send("POST", "/api/admin/users", { username, name, password });
export const setUserPassword = (username, password) => send("POST", `/api/admin/users/${enc(username)}/password`, { password });
export const resetTwoStep = (username) => send("POST", `/api/admin/users/${enc(username)}/reset-2fa`);
export const deleteUser = (username) => send("DELETE", `/api/admin/users/${enc(username)}`);
/** [{ id, name, members: [{ username, name }] }] */
export const getGroups = () => getJson("/api/admin/groups");
export const createGroup = (name) => send("POST", "/api/admin/groups", { name });
export const deleteGroup = (id) => send("DELETE", `/api/admin/groups/${enc(id)}`);
export const addMember = (id, username) => send("POST", `/api/admin/groups/${enc(id)}/members`, { username });
export const removeMember = (id, username) => send("DELETE", `/api/admin/groups/${enc(id)}/members/${enc(username)}`);
/** { url, expiresAt } for a one-time invite to this group. */
export const createGroupInvite = (id) => send("POST", `/api/admin/groups/${enc(id)}/invites`);
/** Alert marked TEST to everyone (groupId null) or one group's members. { recipients } */
export const sendTestSos = (groupId) => send("POST", "/api/admin/test-sos", { groupId });
// The last test and which phones confirmed it: { sentAt | null, people: [{ username, name, devices: [{ device, at }] }] }
export const getTestSos = () => getJson("/api/admin/test-sos");
