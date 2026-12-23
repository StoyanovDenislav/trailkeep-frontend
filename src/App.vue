<template>
  <SetupPage v-if="setupCode" :code="setupCode" />
  <JoinPage v-else-if="joinCode" :code="joinCode" />
  <SignIn v-else-if="signedOut" @signed-in="onSignedIn" />
  <!-- Admin accounts only manage people and groups: they are not tracked and never see the map -->
  <AdminPanel v-else-if="me?.admin" :me="me" @signed-out="signOutLocally" />
  <template v-else-if="me">
  <MapView
    ref="mapView"
    :people="visiblePeople"
    :selected-key="selectedKey"
    :trail="trail"
    :stops="layer === 'trail' ? stops : []"
    :layer="layer"
    :inset="inset"
    @select="select"
    @map-click="select(null)"
  />
  <!-- Top of the map: which group is shown (pill, teleported from PeoplePanel) and zoom out to everyone -->
  <div id="map-top" class="map-top">
    <button class="map-ctl map-ctl--icon globe" type="button" :aria-label="t('map.showEveryone')" :title="t('map.showEveryone')" @click="mapView?.showEveryone()">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></svg>
    </button>
  </div>
  <PeoplePanel
    :people="sortedPeople"
    :selected-key="selectedKey"
    :day="day"
    :range="range"
    :layer="layer"
    :trail-count="trail.length"
    :stop-count="stops.length"
    :groups="groups"
    :group-id="groupId"
    :me="me"
    @select="select"
    @back="backToEveryone"
    @day="shiftDay"
    @range="range = $event"
    @layer="layer = $event"
    @inset="inset = $event"
    @invite="inviteTo = $event"
    @group="chooseGroup"
    @groups-changed="groupsChanged"
    @signed-out="signOutLocally"
    @account="accountOpen = true"
  />
  <AccountDialog v-if="accountOpen" :me="me" @close="accountOpen = false" @signed-out="signOutLocally" @tour="startTour" />
  <Tour v-if="touring" @done="endTour" />
  <InviteDialog v-if="inviteTo !== undefined" :group-id="inviteTo" @close="inviteTo = undefined" />
  <p v-if="error" class="error" role="alert">{{ t(error) }}</p>
  <!-- SOS from anyone in my groups, whatever group is shown: never filtered away -->
  <div v-if="sosPeople.length" class="sos-banner" role="alert">
    <div v-for="p in sosPeople" :key="personKey(p)" class="sos-banner__row">
      <p class="sos-banner__text">
        <strong>{{ sosTitle(p) }}</strong>
        <span v-if="p.sosSince">{{ ago(p.sosSince) }}</span>
      </p>
      <button type="button" class="sos-banner__show" @click="showSos(p)">{{ t("sos.show") }}</button>
    </div>
  </div>
  </template>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from "vue";
import MapView from "@/components/MapView.vue";
import PeoplePanel from "@/components/PeoplePanel.vue";
import SignIn from "@/components/SignIn.vue";
import JoinPage from "@/components/JoinPage.vue";
import SetupPage from "@/components/SetupPage.vue";
import InviteDialog from "@/components/InviteDialog.vue";
import AdminPanel from "@/components/AdminPanel.vue";
import AccountDialog from "@/components/AccountDialog.vue";
import Tour from "@/components/Tour.vue";
import { SignedOut, getMe, getMyGroups, getPeople, getTrail, watchLocations } from "@/api.js";
import { existingGroup, inGroup, loadChoice, saveChoice } from "@/groups.js";
import { ago, personKey, sosTitle } from "@/status.js";
import { findStops } from "@/trail.js";
import { t } from "@/i18n.js";

const people = ref([]);
const selectedKey = ref(null);
const day = ref(startOfDay(new Date()));
const trail = ref([]);
const range = ref(1); // days ending on `day`: 1, 7 or 30
const layer = ref("trail"); // "trail" | "heat" | "points"
const inset = ref({ left: 0, bottom: 0 });
const error = ref("");
const mapView = ref(null);
const signedOut = ref(false);
const inviteTo = ref(undefined); // undefined: no invite open; null: server picks the group
const groups = ref([]);
const accountOpen = ref(false);

// First visit: a short tour of the map page. "Seen" is a per-browser convenience, so localStorage is fine.
const TOUR_KEY = "trailkeep.tourSeen";
const touring = ref(false);
function tourSeen() {
  try {
    return localStorage.getItem(TOUR_KEY) === "1";
  } catch {
    return true; // storage blocked: don't nag on every visit
  }
}
function startTour() {
  accountOpen.value = false;
  touring.value = true;
}
function endTour() {
  touring.value = false;
  try {
    localStorage.setItem(TOUR_KEY, "1");
  } catch {
    /* storage blocked: nothing to remember */
  }
}
const groupId = ref(null); // null: everyone in all my groups
const me = ref(null); // GET /api/me, or the user from sign-in; nothing renders until it is known
// Invite links look like /join/<code>; that page works without signing in
const joinCode = window.location.pathname.match(/^\/join\/([0-9a-f]{32})$/)?.[1] || null;
// First run: the server logs /setup/<code> while it has no accounts
const setupCode = window.location.pathname.match(/^\/setup\/([0-9a-f]{32})$/)?.[1] || null;
let stopWatching = null;

// Most recent first, like Life360
// The group switcher narrows both the list and the map
const visiblePeople = computed(() => inGroup(people.value, groups.value, groupId.value));
const sortedPeople = computed(() => [...visiblePeople.value].sort((a, b) => !!b.sos - !!a.sos || b.tst - a.tst)); // SOS on top
// One entry per person in SOS, even with several phones
const sosPeople = computed(() => people.value.filter((p, i, all) => p.sos && all.findIndex((q) => q.sos && q.username === p.username) === i));
const pageTitle = document.title;
watch(sosPeople, (list) => (document.title = list.length ? `${sosTitle(list[0])} – ${pageTitle}` : pageTitle));

function showSos(p) {
  if (!visiblePeople.value.includes(p)) chooseGroup(null); // they're in another group than the one shown
  nextTick(() => select(personKey(p)));
}
const stops = computed(() => findStops(trail.value));

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

async function loadPeople() {
  try {
    people.value = (await getPeople()).filter((p) => p.lat != null);
    error.value = "";
  } catch (e) {
    if (e instanceof SignedOut) return signOutLocally();
    error.value = "error.unreachable"; // message key
  }
}

async function loadGroups() {
  try {
    groups.value = await getMyGroups();
    groupId.value = existingGroup(groups.value, groupId.value ?? loadChoice());
  } catch (e) {
    if (e instanceof SignedOut) return signOutLocally();
    // keep the last known groups; the people list still loads on its own
  }
}

function chooseGroup(id) {
  groupId.value = id;
  saveChoice(id);
  select(null);
  nextTick(() => mapView.value?.showEveryone()); // once the map has the narrowed people
}

// After creating (id) or leaving (null) a group
async function groupsChanged(id) {
  await Promise.all([loadGroups(), loadPeople()]);
  chooseGroup(existingGroup(groups.value, id));
}

function signOutLocally() {
  signedOut.value = true;
  accountOpen.value = false;
  stopWatching?.();
  stopWatching = null;
}

async function start() {
  await Promise.all([loadPeople(), loadGroups()]);
  if (signedOut.value) return;
  if (!tourSeen()) nextTick(() => (touring.value = true)); // once people and groups are on screen
  stopWatching = watchLocations(async () => {
    await loadPeople();
    if (selectedKey.value) loadTrail();
  });
}

function onSignedIn(user) {
  me.value = user;
  signedOut.value = false;
  if (!user.admin) start();
}

async function loadTrail() {
  const p = people.value.find((x) => personKey(x) === selectedKey.value);
  if (!p) return (trail.value = []);
  const end = new Date(day.value);
  end.setHours(23, 59, 59, 999);
  try {
    const from = new Date(day.value);
    from.setDate(from.getDate() - (range.value - 1));
    trail.value = await getTrail(p.username, p.device, from, end);
  } catch {
    trail.value = [];
  }
}

function select(key) {
  selectedKey.value = key;
  day.value = startOfDay(new Date());
}

// Back from a person: deselect and ease out so everyone is in view (a map tap only deselects)
function backToEveryone() {
  select(null);
  mapView.value?.showEveryone();
}

function shiftDay(n) {
  const d = new Date(day.value);
  d.setDate(d.getDate() + n);
  const today = startOfDay(new Date());
  day.value = d > today ? today : d; // a 7- or 30-day step forward stops at today
}

watch([selectedKey, day, range], loadTrail);

onMounted(async () => {
  if (joinCode || setupCode) return;
  try {
    me.value = await getMe();
    if (!me.value.admin) start();
  } catch {
    signOutLocally();
  }
});
</script>

<style>
.map-top {
  position: absolute;
  z-index: 600;
  top: var(--space-4);
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: var(--space-2);
  max-width: calc(100% - 2 * 16px - 2 * 56px); /* clear the corner controls */
}
@media (min-width: 900px) {
  .map-top {
    left: calc(360px + var(--space-4) * 2);
    transform: none;
  }
}
.map-ctl {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--ink);
  box-shadow: var(--float);
  font: 600 15px/20px var(--font-sans);
  cursor: pointer;
}
.map-ctl--icon {
  width: 44px;
  justify-content: center;
  padding: 0;
}
.map-ctl svg {
  flex: none;
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.globe {
  order: 1; /* after the teleported group pill */
}

.sos-banner {
  position: absolute;
  z-index: 800;
  top: calc(var(--space-4) + 44px + var(--space-2)); /* under the group pill, which stays usable */
  left: 50%;
  transform: translateX(-50%);
  width: min(560px, calc(100% - 2 * 16px));
  display: grid;
  gap: var(--space-2);
}
@media (min-width: 900px) {
  .sos-banner {
    left: calc(360px + var(--space-4) * 2);
    transform: none;
    width: min(560px, calc(100% - 360px - var(--space-4) * 3 - 56px));
  }
}
.sos-banner__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--alert);
  color: var(--paper);
  box-shadow: var(--float);
}
.sos-banner__text {
  flex: 1 1 200px;
  margin: 0;
  display: grid;
  font: 500 15px/20px var(--font-sans);
}
.sos-banner__text strong {
  font: 700 17px/22px var(--font-condensed);
}
.sos-banner__show {
  min-height: 44px;
  padding: 0 var(--space-4);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--alert);
  font: 700 15px/20px var(--font-sans);
  cursor: pointer;
}
.sos-banner__show:focus-visible {
  outline: 3px solid var(--paper);
  outline-offset: 2px;
}

.error {
  position: absolute;
  z-index: 700;
  top: var(--space-4);
  right: var(--space-4);
  max-width: 320px;
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--ink);
  box-shadow: var(--float);
  font: 500 15px/20px var(--font-sans);
}
</style>
