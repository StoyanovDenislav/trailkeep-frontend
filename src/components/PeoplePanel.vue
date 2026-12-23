<template>
  <aside ref="panel" class="panel" :class="{ 'panel--open': open }" :aria-label="t('people.title')">
    <button class="grabber" type="button" :aria-expanded="open" :aria-label="open ? t('people.showLess') : t('people.showMore')" @click="open = !open">
      <span />
    </button>

    <Teleport to="#map-top" defer>
      <div class="pill-wrap">
        <button
          ref="switcher"
          class="map-ctl pill"
          type="button"
          aria-haspopup="menu"
          :aria-expanded="menuOpen"
          aria-controls="group-menu"
          :aria-label="t('groups.shownOnMap', { group: group ? group.name : t('groups.all') })"
          @click="toggleMenu"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="9" r="3" /><circle cx="16" cy="9" r="3" /><path d="M3 19c0-3 2.5-5 5-5s5 2 5 5M11 19c0-3 2.5-5 5-5s5 2 5 5" /></svg>
          <span class="switch__label">{{ group ? group.name : t("groups.all") }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="menuOpen ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'" /></svg>
        </button>
          <ul v-if="menuOpen" id="group-menu" ref="menu" class="menu" role="menu" :aria-label="t('groups.menuLabel')" @keydown="menuKeys">
            <li role="none">
              <button type="button" role="menuitemradio" :aria-checked="!group" class="menu__item" @click="pick(null)">
                <span>{{ t("groups.all") }}</span><span class="menu__note">{{ t("groups.allNote") }}</span>
              </button>
            </li>
            <li v-for="g in groups" :key="g.id" role="none">
              <button type="button" role="menuitemradio" :aria-checked="group?.id === g.id" class="menu__item" @click="pick(g.id)">
                <span class="menu__name">{{ g.name }}</span><span class="menu__note">{{ memberCount(g) }}</span>
              </button>
            </li>
            <li role="none" class="menu__sep">
              <button type="button" role="menuitem" class="menu__item" @click="show('new')">{{ t("groups.new") }}</button>
            </li>
            <li v-if="group" role="none">
              <button type="button" role="menuitem" class="menu__item" @click="show('leave')">{{ t("groups.leaveGroup", { group: group.name }) }}</button>
            </li>
          </ul>
      </div>
    </Teleport>

    <Transition name="swap" mode="out-in">
      <!-- People: everyone at a glance -->
      <div v-if="!selected" key="list" class="pane">
        <div class="head">
          <h1 class="title">{{ t("people.title") }}</h1>
          <button class="invite" type="button" @click="invite">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="3.5" /><path d="M3 20c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6" /></svg>
            {{ t("people.invite") }}
          </button>
          <button
            v-if="me"
            class="tk-marker account"
            type="button"
            :aria-label="t('people.account', { name: me.name || me.username })"
            @click="$emit('account')"
          >
            {{ initials(me) }}
          </button>
        </div>


        <form v-if="pane === 'new'" class="inline" @submit.prevent="create">
          <label for="group-name">{{ t("groups.name") }}</label>
          <input id="group-name" v-model="draft" v-focus maxlength="60" required autocomplete="off" :placeholder="t('groups.namePlaceholder')" />
          <p v-if="error" class="problem" role="alert">{{ error }}</p>
          <div class="actions">
            <button type="submit" class="primary" :disabled="busy || !draft.trim()">{{ t("groups.create") }}</button>
            <button type="button" class="secondary" @click="close">{{ t("common.cancel") }}</button>
          </div>
        </form>

        <div v-else-if="pane === 'leave' && group" class="inline" role="group">
          <p class="confirm">{{ t("groups.leaveConfirm", { group: group.name }) }}</p>
          <p v-if="error" class="problem" role="alert">{{ error }}</p>
          <div class="actions">
            <button type="button" class="secondary" :disabled="busy" @click="leave">{{ t("groups.leave") }}</button>
            <button v-focus type="button" class="secondary" @click="close">{{ t("groups.stay") }}</button>
          </div>
        </div>

        <div v-else-if="pane === 'choose'" class="inline" role="group" aria-labelledby="choose-title">
          <p id="choose-title" class="confirm">{{ t("groups.inviteWhich") }}</p>
          <div class="actions">
            <button v-for="(g, i) in groups" :key="g.id" v-focus="i === 0" type="button" class="secondary" @click="inviteInto(g.id)">
              {{ g.name }}
            </button>
            <button type="button" class="secondary" @click="close">{{ t("common.cancel") }}</button>
          </div>
        </div>

        <div v-else-if="pane === 'created' && created" class="inline" role="status">
          <p class="confirm">{{ t("groups.created", { group: created.name }) }}</p>
          <div class="actions">
            <button v-focus type="button" class="primary" @click="inviteInto(created.id)">{{ t("groups.inviteTo", { group: created.name }) }}</button>
            <button type="button" class="secondary" @click="close">{{ t("groups.notNow") }}</button>
          </div>
        </div>

        <p v-if="!people.length" class="empty">{{ t("people.empty") }}</p>
        <ul class="rows">
          <li v-for="p in people" :key="key(p)">
            <button class="row" type="button" @click="$emit('select', key(p))">
              <span class="tk-marker" :class="{ 'tk-marker--driving': status(p).kind === 'driving', 'tk-marker--sos': p.sos }">
                {{ initials(p) }}
                <span v-if="status(p).kind === 'driving'" class="tk-marker__badge" v-html="CAR" />
              </span>
              <span class="row__text">
                <span class="name">{{ displayName(p) }}</span>
                <span class="status" :class="statusClass(p)">{{ status(p).text }}</span>
                <span class="meta">
                  <span v-if="!status(p).stale">{{ ago(p.tst) }}</span>
                  <Battery v-if="p.batt != null" :level="p.batt" />
                </span>
              </span>
            </button>
          </li>
        </ul>
      </div>

      <!-- Person: details and their day -->
      <div v-else :key="'person-' + selectedKey" class="pane">
        <button class="back" type="button" @click="$emit('back')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          {{ t("people.title") }}
        </button>
        <div class="person">
          <span class="tk-marker" :class="selected.sos ? 'tk-marker--sos' : 'tk-marker--selected'">{{ initials(selected) }}</span>
          <div>
            <h1 class="title">{{ displayName(selected) }}</h1>
            <p class="status" :class="statusClass(selected)">{{ status(selected).text }}</p>
          </div>
        </div>

        <p v-if="status(selected).speed != null" class="readout">{{ t("person.speed", { speed: status(selected).speed }) }}</p>

        <dl class="facts">
          <div>
            <dt>{{ t("person.lastUpdate") }}</dt>
            <dd :class="{ warn: status(selected).stale }">{{ ago(selected.tst) }}</dd>
          </div>
          <div v-if="selected.batt != null">
            <dt>{{ t("person.battery") }}</dt>
            <dd><Battery :level="selected.batt" /></dd>
          </div>
        </dl>

        <div class="day">
          <button type="button" class="icon-btn" :aria-label="range === 1 ? t('person.previousDay') : t('person.earlier')" @click="$emit('day', -range)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <span class="day__label">{{ dayLabel }}</span>
          <button type="button" class="icon-btn" :aria-label="range === 1 ? t('person.nextDay') : t('person.later')" :disabled="isToday" @click="$emit('day', range)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
        <div class="seg" role="radiogroup" :aria-label="t('person.range.label')">
          <button v-for="r in RANGES" :key="r.days" type="button" role="radio" :aria-checked="range === r.days" @click="$emit('range', r.days)">{{ t(r.label) }}</button>
        </div>
        <div class="seg" role="radiogroup" :aria-label="t('person.layer.label')">
          <button v-for="l in LAYERS" :key="l.id" type="button" role="radio" :aria-checked="layer === l.id" @click="$emit('layer', l.id)">{{ t(l.label) }}</button>
        </div>
        <p class="meta day__summary">{{ daySummary }}</p>
      </div>
    </Transition>
  </aside>
</template>

<script setup>
import { computed, h, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { SignedOut, createMyGroup, leaveGroup } from "@/api.js";
import { existingGroup, inviteGroup, memberCount } from "@/groups.js";
import { ago, displayName, initials, personKey as key, statusLine } from "@/status.js";
import { locale, t } from "@/i18n.js";

const props = defineProps({
  people: { type: Array, required: true },
  selectedKey: { type: String, default: null },
  day: { type: Date, required: true },
  range: { type: Number, default: 1 },
  layer: { type: String, default: "trail" },
  trailCount: { type: Number, default: 0 },
  stopCount: { type: Number, default: 0 },
  groups: { type: Array, default: () => [] },
  groupId: { type: [Number, String], default: null },
  me: { type: Object, default: null },
});
// invite(groupId | null), group(id | null), groups-changed(id to select | null)
const emit = defineEmits(["select", "back", "day", "range", "layer", "inset", "invite", "group", "groups-changed", "signed-out", "account"]);

const CAR =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16v-4l2.5-5h13l2.5 5v4z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>';

const open = ref(false);
const panel = ref(null);
const selected = computed(() => props.people.find((p) => key(p) === props.selectedKey) || null);
const status = (p) => statusLine(p);
const statusClass = (p) => ({ moving: status(p).kind === "driving", warn: status(p).stale, sos: p.sos });

const isToday = computed(() => props.day.toDateString() === new Date().toDateString());
// label: message key
const RANGES = [
  { days: 1, label: "person.range.day" },
  { days: 7, label: "person.range.days7" },
  { days: 30, label: "person.range.days30" },
];
const LAYERS = [
  { id: "trail", label: "person.layer.trail" },
  { id: "heat", label: "person.layer.heat" },
  { id: "points", label: "person.layer.points" },
];
const dayLabel = computed(() => {
  if (props.range === 1)
    return isToday.value ? t("person.today") : props.day.toLocaleDateString(locale.value, { weekday: "long", day: "numeric", month: "long" });
  const from = new Date(props.day);
  from.setDate(from.getDate() - (props.range - 1));
  const short = (d) => d.toLocaleDateString(locale.value, { day: "numeric", month: "short" });
  return t("person.dateRange", { from: short(from), to: isToday.value ? t("person.todayInRange") : short(props.day) });
});
const daySummary = computed(() => {
  // Whole sentences per case so each language can word them its own way; {days} is 7 or 30
  const oneDay = props.range === 1;
  const params = { count: props.trailCount, days: props.range };
  if (!props.trailCount) return oneDay ? t("person.summary.nothingDay") : t("person.summary.nothingRange", params);
  if (props.layer === "heat") return oneDay ? t("person.summary.heatDay", params) : t("person.summary.heatRange", params);
  if (props.layer === "points") return oneDay ? t("person.summary.pointsDay", params) : t("person.summary.pointsRange", params);
  return t("person.summary.stops", { count: props.stopCount });
});

// Group switcher: the pill at the top of the map with its menu, plus one inline form/confirmation at a time
const group = computed(() => props.groups.find((g) => g.id === existingGroup(props.groups, props.groupId)) || null);
const menuOpen = ref(false);
const switcher = ref(null);
const menu = ref(null);
const pane = ref(null); // "new" | "leave" | "choose" | "created"
const draft = ref("");
const busy = ref(false);
const error = ref("");
const created = ref(null);
const vFocus = { mounted: (el, b) => b.value !== false && el.focus() };

async function toggleMenu() {
  menuOpen.value = !menuOpen.value;
  if (!menuOpen.value) return;
  await nextTick();
  menu.value?.querySelector("button")?.focus();
}
function closeMenu(refocus = true) {
  menuOpen.value = false;
  if (refocus) switcher.value?.focus();
}
function menuKeys(e) {
  const items = [...menu.value.querySelectorAll("button")];
  const i = items.indexOf(document.activeElement);
  if (e.key === "Tab") return closeMenu(false); // tabbing away closes it, focus moves on normally
  if (e.key === "Escape") closeMenu();
  else if (e.key === "ArrowDown") items[(i + 1) % items.length].focus();
  else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length].focus();
  else if (e.key === "Home") items[0].focus();
  else if (e.key === "End") items[items.length - 1].focus();
  else return;
  e.preventDefault();
}
// Clicking or tapping anywhere else closes the menu
function outside(e) {
  if (menuOpen.value && !menu.value?.contains(e.target) && !switcher.value?.contains(e.target)) closeMenu(false);
}

function pick(id) {
  closeMenu();
  pane.value = null;
  emit("group", id);
}
function show(name) {
  closeMenu(false);
  pane.value = name;
  draft.value = "";
  error.value = "";
}
function close() {
  pane.value = null;
  switcher.value?.focus();
}

async function run(action) {
  busy.value = true;
  error.value = "";
  try {
    await action();
  } catch (e) {
    if (e instanceof SignedOut) return emit("signed-out");
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
const create = () =>
  run(async () => {
    const g = await createMyGroup(draft.value.trim());
    created.value = g;
    pane.value = "created";
    emit("groups-changed", g.id);
  });
const leave = () =>
  run(async () => {
    await leaveGroup(group.value.id);
    pane.value = null;
    emit("groups-changed", null);
    switcher.value?.focus();
  });

// Invite into the selected group; with "Everyone" and several groups, ask which one first
function invite() {
  const id = inviteGroup(props.groups, props.groupId);
  if (id == null && props.groups.length > 1) return show("choose");
  inviteInto(id);
}
function inviteInto(id) {
  pane.value = null;
  emit("invite", id);
}

// Battery: cell icon + percentage, amber at 15% or less
const Battery = (p) =>
  h("span", { class: ["batt", { warn: p.level <= 15 }] }, [
    h("span", { class: "batt__cell" }, [h("span", { class: "batt__fill", style: { width: `${p.level}%` } })]),
    (p.level / 100).toLocaleString(locale.value, { style: "percent" }),
  ]);
Battery.props = ["level"];

// Tell the map how much of it this panel covers (side panel on desktop, sheet on phones)
let ro;
onMounted(() => {
  ro = new ResizeObserver(() => {
    const r = panel.value.getBoundingClientRect();
    const wide = window.matchMedia("(min-width: 900px)").matches;
    emit("inset", wide ? { left: r.right, bottom: 0 } : { left: 0, bottom: window.innerHeight - r.top });
  });
  ro.observe(panel.value);
  document.addEventListener("pointerdown", outside);
});
onBeforeUnmount(() => {
  ro?.disconnect();
  document.removeEventListener("pointerdown", outside);
});
</script>

<style scoped>
.panel {
  position: absolute;
  z-index: 600;
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 34vh;
  display: flex;
  flex-direction: column;
  background: var(--paper);
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  box-shadow: var(--float);
  overflow: hidden;
  transition: max-height 0.3s ease;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.panel--open {
  max-height: 80vh;
}
@media (min-width: 900px) {
  .panel {
    top: var(--space-4);
    left: var(--space-4);
    bottom: var(--space-4);
    right: auto;
    width: 360px;
    max-height: none;
    border-radius: var(--radius-md);
  }
  .grabber {
    display: none;
  }
}
.grabber {
  flex: none;
  height: 20px;
  border: 0;
  background: none;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.grabber span {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--line-strong);
}
.pane {
  overflow-y: auto;
  padding: var(--space-2) 0 var(--space-4);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-right: var(--space-3);
}
.head .title {
  padding-bottom: 0;
}
.head {
  gap: var(--space-2);
}
.head .title {
  flex: 1;
  min-width: 0;
  padding-left: var(--space-2);
}
.switch__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pill-wrap {
  position: relative;
  min-width: 0;
}
.pill {
  max-width: 100%;
}
.pill svg {
  flex: none;
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.menu {
  position: absolute;
  top: calc(100% + var(--space-2));
  left: 0;
  min-width: 240px;
  box-shadow: var(--float);
  list-style: none;
  margin: 0;
  padding: var(--space-1) 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--paper);
}
.menu__item {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 0 var(--space-3);
  border: 0;
  background: none;
  text-align: left;
  font: 500 15px/20px var(--font-sans);
  cursor: pointer;
}
.menu__item:hover {
  background: var(--fog);
}
.menu__item[aria-checked="true"] {
  color: var(--overprint);
  font-weight: 600;
  box-shadow: inset 3px 0 0 var(--overprint);
}
.menu__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.menu__note {
  flex: none;
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.menu__sep {
  margin-top: var(--space-1);
  padding-top: var(--space-1);
  border-top: 1px solid var(--line);
}
.inline {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  margin: var(--space-2) var(--space-4) var(--space-3);
}
.inline label {
  font: 600 15px/20px var(--font-sans);
}
.inline input {
  width: 100%;
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--paper);
  color: var(--ink);
  font: 400 16px/24px var(--font-sans);
  box-sizing: border-box;
}
.confirm,
.problem {
  margin: 0;
  font: 500 15px/20px var(--font-sans);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.primary,
.secondary {
  min-height: 44px;
  padding: 0 var(--space-4);
  border-radius: var(--radius-md);
  font: 600 15px/20px var(--font-sans);
  cursor: pointer;
}
.primary {
  border: 0;
  background: var(--overprint);
  color: var(--on-overprint);
}
.secondary {
  border: 1px solid var(--line-strong);
  background: var(--paper);
  color: var(--ink);
}
.primary:disabled,
.secondary:disabled {
  opacity: 0.5;
  cursor: default;
}
.invite {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--paper);
  font: 600 15px/20px var(--font-sans);
  cursor: pointer;
}
/* Your initials, like everyone else's marker; opens your phones and sign out */
.account {
  width: 44px;
  height: 44px;
  border: 0;
  padding: 0;
  cursor: pointer;
}
.invite svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
.title {
  margin: 0;
  padding: 0 var(--space-4) var(--space-2);
  font: 600 22px/28px var(--font-sans);
}
.empty {
  margin: 0;
  padding: var(--space-2) var(--space-4);
  color: var(--ink-muted);
  font-size: 15px;
}
.rows {
  list-style: none;
  margin: 0;
  padding: 0;
}
.row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  text-align: left;
  cursor: pointer;
}
.row:hover {
  background: var(--fog);
}
.row__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.name {
  font: 600 17px/22px var(--font-condensed);
}
.status {
  margin: 0;
  font: 500 15px/20px var(--font-condensed);
  font-variant-numeric: tabular-nums;
}
.moving {
  color: var(--moving);
}
.warn {
  color: var(--warn);
}
.status.sos {
  color: var(--alert);
  font-weight: 700;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}
:deep(.batt) {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}
:deep(.batt__cell) {
  width: 20px;
  height: 10px;
  border: 1.5px solid currentColor;
  border-radius: 3px;
  padding: 1px;
  box-sizing: border-box;
}
:deep(.batt__fill) {
  display: block;
  height: 100%;
  background: currentColor;
  border-radius: 1px;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-height: 44px;
  margin: 0 var(--space-2) var(--space-2);
  padding: 0 var(--space-2);
  border: 0;
  background: none;
  color: var(--overprint);
  font: 600 15px/20px var(--font-sans);
  cursor: pointer;
}
.back svg,
.icon-btn svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.person {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 0 var(--space-4);
}
.person .title {
  padding: 0;
}
.readout {
  margin: var(--space-4) var(--space-4) 0;
  font: 600 32px/36px var(--font-condensed);
  font-variant-numeric: tabular-nums;
  color: var(--moving);
}
.facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
  margin: var(--space-4);
}
.facts dt {
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.facts dd {
  margin: 0;
  font: 600 15px/20px var(--font-sans);
}
.day {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0 var(--space-4);
  padding-top: var(--space-3);
  border-top: 1px solid var(--line);
}
.day__label {
  flex: 1;
  text-align: center;
  font: 600 15px/20px var(--font-sans);
}
.seg {
  display: flex;
  margin: var(--space-3) var(--space-4) 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.seg button {
  flex: 1;
  min-height: 40px;
  border: 0;
  background: var(--paper);
  color: var(--ink);
  font: 500 14px/18px var(--font-sans);
  cursor: pointer;
}
.seg button + button {
  border-left: 1px solid var(--line);
}
.seg button[aria-checked="true"] {
  background: var(--ink);
  color: var(--paper);
  font-weight: 600;
}
.seg button:focus-visible {
  outline: 2px solid var(--overprint);
  outline-offset: -2px;
}
.day__summary {
  padding: var(--space-2) var(--space-4) 0;
}
.icon-btn {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--paper);
  cursor: pointer;
}
.icon-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

/* list ⇄ person: quick cross-fade with a small slide, so the change reads as one motion */
.swap-enter-active,
.swap-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.swap-enter-from {
  opacity: 0;
  transform: translateX(12px);
}
.swap-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}
@media (prefers-reduced-motion: reduce) {
  .swap-enter-active,
  .swap-leave-active,
  .panel {
    transition: none;
  }
}
</style>
