<template>
  <main class="admin">
    <header class="top">
      <h1 class="brand">{{ t("admin.title") }}</h1>
      <span class="who">{{ me.name || me.username }}</span>
      <LanguagePicker small />
      <button type="button" class="secondary" @click="leave">{{ t("common.signOut") }}</button>
    </header>

    <p v-if="loadError" class="problem" role="alert">{{ loadError }}</p>

    <!-- People -->
    <section class="section" aria-labelledby="people-title">
      <h2 id="people-title" class="title">{{ t("people.title") }}</h2>
      <p v-if="loaded && !users.length" class="empty">{{ t("admin.noPeople") }}</p>
      <ul class="rows">
        <li v-for="u in users" :key="u.username" class="row">
          <div class="row__main">
            <span class="name">{{ u.name || u.username }}</span>
            <span v-if="u.admin" class="tag">{{ t("admin.adminTag") }}</span>
          </div>
          <dl class="facts">
            <div>
              <dt>{{ t("common.username") }}</dt>
              <dd>{{ u.username }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.groups") }}</dt>
              <dd>{{ list(u.groups.map((g) => g.name)) || t("admin.noGroups") }}</dd>
            </div>
            <div>
              <dt>{{ t("admin.lastSeen") }}</dt>
              <dd>{{ u.lastSeen == null ? t("admin.never") : ago(u.lastSeen) }}</dd>
            </div>
          </dl>

          <form v-if="open === `pw:${u.username}`" class="inline" @submit.prevent="resetPassword(u)">
            <label :for="`pw-${u.username}`">{{ t("admin.newPasswordFor", { name: u.name || u.username }) }}</label>
            <input
              :id="`pw-${u.username}`"
              v-model="draft"
              v-focus
              type="password"
              autocomplete="new-password"
              minlength="10"
              required
            />
            <p class="hint">{{ t("admin.newPasswordHint") }}</p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="submit" class="primary" :disabled="busy">{{ t("admin.changePassword") }}</button>
              <button type="button" class="secondary" @click="close">{{ t("common.cancel") }}</button>
            </div>
          </form>

          <div v-else-if="open === `del:${u.username}`" class="inline" role="group">
            <p class="confirm">{{ t("admin.deletePersonConfirm", { name: u.name || u.username }) }}</p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="button" class="secondary" :disabled="busy" @click="run(() => deleteUser(u.username))">{{ t("common.delete") }}</button>
              <button v-focus type="button" class="secondary" @click="close">{{ t("common.keep") }}</button>
            </div>
          </div>

          <div v-else-if="open === `2fa:${u.username}`" class="inline" role="group">
            <p class="confirm">{{ t("admin.resetTwoStepConfirm", { name: u.name || u.username }) }}</p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="button" class="secondary" :disabled="busy" @click="resetSecondStep(u)">{{ t("admin.reset") }}</button>
              <button v-focus type="button" class="secondary" @click="close">{{ t("common.keep") }}</button>
            </div>
          </div>

          <div v-else class="actions">
            <button type="button" class="secondary" @click="show(`pw:${u.username}`)">{{ t("admin.resetPassword") }}</button>
            <button type="button" class="secondary" @click="show(`2fa:${u.username}`)">{{ t("admin.resetTwoStep") }}</button>
            <button v-if="u.username !== me.username" type="button" class="secondary" @click="show(`del:${u.username}`)">
              {{ t("admin.deletePerson", { name: u.name || u.username }) }}
            </button>
            <p v-if="changed?.username === u.username" class="done" role="status">{{ t(changed.text) }}</p>
          </div>
        </li>
      </ul>

      <form class="add" @submit.prevent="addPerson">
        <h3 class="subtitle">{{ t("admin.addPerson") }}</h3>
        <label for="new-name">{{ t("admin.name") }}</label>
        <input id="new-name" v-model="person.name" autocomplete="off" required @input="suggestUsername" />
        <label for="new-username">{{ t("common.username") }}</label>
        <input
          id="new-username"
          v-model="person.username"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          pattern="[a-z0-9\-]+"
          required
          @input="usernameEdited = true"
        />
        <p class="hint">{{ t("admin.usernameHint") }}</p>
        <label for="new-password">{{ t("common.password") }}</label>
        <input id="new-password" v-model="person.password" type="password" autocomplete="new-password" minlength="10" required />
        <p class="hint">{{ t("admin.passwordHint") }}</p>
        <p v-if="errorAt === 'add-person'" class="problem" role="alert">{{ error }}</p>
        <button type="submit" class="primary" :disabled="busy">{{ t("admin.addPerson") }}</button>
      </form>
    </section>

    <!-- Groups -->
    <section class="section" aria-labelledby="groups-title">
      <h2 id="groups-title" class="title">{{ t("admin.groups") }}</h2>
      <p v-if="loaded && !groups.length" class="empty">{{ t("admin.noGroupsYet") }}</p>
      <ul class="rows">
        <li v-for="g in groups" :key="g.id" class="row">
          <span class="name">{{ g.name }}</span>
          <p v-if="!g.members.length" class="empty empty--inline">{{ t("admin.emptyGroup") }}</p>
          <ul class="members">
            <li v-for="m in g.members" :key="m.username" class="member">
              <template v-if="open === `rm:${g.id}:${m.username}`">
                <p class="confirm">{{ t("admin.removeMemberConfirm", { name: m.name || m.username, group: g.name }) }}</p>
                <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
                <div class="actions">
                  <button type="button" class="secondary" :disabled="busy" @click="run(() => removeMember(g.id, m.username))">
                    {{ t("common.remove") }}
                  </button>
                  <button v-focus type="button" class="secondary" @click="close">{{ t("common.keep") }}</button>
                </div>
              </template>
              <template v-else>
                <span>{{ m.name || m.username }}</span>
                <button type="button" class="secondary" @click="show(`rm:${g.id}:${m.username}`)">{{ t("common.remove") }}</button>
              </template>
            </li>
          </ul>

          <form v-if="open === `add:${g.id}`" class="inline" @submit.prevent="run(() => addMember(g.id, draft))">
            <label :for="`add-${g.id}`">{{ t("admin.addTo", { group: g.name }) }}</label>
            <select :id="`add-${g.id}`" v-model="draft" v-focus required>
              <option v-for="u in addableTo(g, users)" :key="u.username" :value="u.username">{{ u.name || u.username }}</option>
            </select>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="submit" class="primary" :disabled="busy">{{ t("admin.add") }}</button>
              <button type="button" class="secondary" @click="close">{{ t("common.cancel") }}</button>
            </div>
          </form>

          <div v-else-if="open === `delgroup:${g.id}`" class="inline" role="group">
            <p class="confirm">{{ t("admin.deleteGroupConfirm", { group: g.name }) }}</p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="button" class="secondary" :disabled="busy" @click="run(() => deleteGroup(g.id))">{{ t("common.delete") }}</button>
              <button v-focus type="button" class="secondary" @click="close">{{ t("common.keep") }}</button>
            </div>
          </div>

          <div v-else class="actions">
            <button v-if="addableTo(g, users).length" type="button" class="secondary" @click="showAdd(g)">{{ t("admin.addToGroup") }}</button>
            <button type="button" class="primary" @click="inviteTo = g.id">{{ t("admin.inviteToGroup") }}</button>
            <button type="button" class="secondary" @click="show(`delgroup:${g.id}`)">{{ t("admin.deleteGroup") }}</button>
          </div>
        </li>
      </ul>

      <form class="add" @submit.prevent="addGroup">
        <h3 class="subtitle">{{ t("admin.newGroup") }}</h3>
        <label for="new-group">{{ t("admin.name") }}</label>
        <input id="new-group" v-model="groupName" autocomplete="off" required />
        <p v-if="errorAt === 'add-group'" class="problem" role="alert">{{ error }}</p>
        <button type="submit" class="primary" :disabled="busy">{{ t("groups.create") }}</button>
      </form>
    </section>

    <!-- Test SOS -->
    <section class="section" aria-labelledby="testsos-title">
      <h2 id="testsos-title" class="title">{{ t("admin.testSos.title") }}</h2>
      <p class="hint">{{ t("admin.testSos.hint") }}</p>
      <div class="inline">
        <label for="testsos-to">{{ t("admin.testSos.to") }}</label>
        <select id="testsos-to" v-model="testTo" @change="close">
          <option :value="null">{{ t("admin.testSos.everyone") }}</option>
          <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
        <div v-if="open === 'testsos'" class="inline" role="group">
          <p class="confirm">
            {{ testTo == null ? t("admin.testSos.confirmAll") : t("admin.testSos.confirmGroup", { group: groups.find((g) => g.id === testTo)?.name }) }}
          </p>
          <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
          <div class="actions">
            <button type="button" class="primary" :disabled="busy" @click="sendTest">{{ t("admin.testSos.send") }}</button>
            <button v-focus type="button" class="secondary" @click="close">{{ t("common.cancel") }}</button>
          </div>
        </div>
        <div v-else class="actions">
          <button type="button" class="secondary" @click="show('testsos')">{{ t("admin.testSos.send") }}</button>
          <p v-if="testSent != null" class="done" role="status">{{ t("admin.testSos.sent", { count: testSent }) }}</p>
        </div>
      </div>
      <div v-if="receipts?.people?.length" class="receipts">
        <p class="done" role="status" aria-live="polite">
          {{ t("admin.testSos.confirmed", { count: receipts.people.filter((p) => p.devices.length).length, total: receipts.people.length }) }}
          · {{ ago(receipts.sentAt) }}
        </p>
        <ul class="rows">
          <li v-for="p in receipts.people" :key="p.username" class="receipt">
            <span class="receipt__mark" :class="{ ok: p.devices.length }" aria-hidden="true">{{ p.devices.length ? "✓" : "–" }}</span>
            <span class="receipt__text">
              <span class="name">{{ p.name || p.username }}</span>
              <span class="meta">{{ p.devices.length ? t("admin.testSos.received", { devices: p.devices.map((d) => d.device).join(", ") }) : t("admin.testSos.waiting") }}</span>
            </span>
          </li>
        </ul>
      </div>
    </section>

    <InviteDialog
      v-if="inviteTo != null"
      :group-id="inviteTo"
      :create="() => createGroupInvite(inviteTo)"
      @close="inviteTo = null"
    />
  </main>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref } from "vue";
import InviteDialog from "@/components/InviteDialog.vue";
import {
  SignedOut,
  addMember,
  createGroup,
  createGroupInvite,
  createUser,
  deleteGroup,
  deleteUser,
  getGroups,
  getTestSos,
  getUsers,
  removeMember,
  resetTwoStep,
  sendTestSos,
  setUserPassword,
  signOut,
} from "@/api.js";
import { addableTo, usernameFrom } from "@/admin.js";
import { ago } from "@/status.js";
import LanguagePicker from "@/components/LanguagePicker.vue";
import { locale, t } from "@/i18n.js";

defineProps({ me: { type: Object, required: true } });
const emit = defineEmits(["signed-out"]);
const list = (names) => new Intl.ListFormat(locale.value, { type: "unit" }).format(names);

const users = ref([]);
const groups = ref([]);
const loaded = ref(false);
const loadError = ref("");
// One inline form or confirmation is open at a time, keyed like "pw:mila", "del:mila", "add:3", "rm:3:mila"
const open = ref(null);
const draft = ref(""); // the open inline form's value (new password, person to add)
const busy = ref(false);
const error = ref("");
const errorAt = ref(null);
const changed = ref(null); // { username, text: message key } after a reset that worked
const inviteTo = ref(null);
const person = reactive({ name: "", username: "", password: "" });
const groupName = ref("");
const testTo = ref(null); // group id, or null for everyone
const testSent = ref(null); // recipients of the last test that went out
const receipts = ref(null); // the last test and which phones confirmed it
let receiptTimer = null;

async function loadReceipts() {
  try {
    receipts.value = await getTestSos();
  } catch {
    // receipts are extra: the test itself went out
  }
}
// Phones confirm within seconds while awake, later after Doze or a reconnect: watch for 2 minutes.
function watchReceipts() {
  clearInterval(receiptTimer);
  const until = Date.now() + 2 * 60_000;
  loadReceipts();
  receiptTimer = setInterval(() => (Date.now() > until ? clearInterval(receiptTimer) : loadReceipts()), 3000);
}
onUnmounted(() => clearInterval(receiptTimer));
let usernameEdited = false; // stop suggesting once they type their own

// Move focus into a form or confirmation as it replaces the button that opened it
const vFocus = { mounted: (el) => el.focus() };

function show(key) {
  open.value = key;
  draft.value = "";
  errorAt.value = null;
  changed.value = null;
  testSent.value = null;
}
function showAdd(g) {
  show(`add:${g.id}`);
  draft.value = addableTo(g, users.value)[0]?.username || "";
}
const close = () => show(null);

function fail(e, at) {
  if (e instanceof SignedOut) return emit("signed-out");
  error.value = e.message;
  errorAt.value = at;
}

async function load() {
  try {
    [users.value, groups.value] = await Promise.all([getUsers(), getGroups()]);
    loadError.value = "";
    loaded.value = true;
  } catch (e) {
    if (e instanceof SignedOut) return emit("signed-out");
    loadError.value = e.message;
  }
}

/** Runs a change, then closes the open form and reloads both lists. On failure the form stays open with the server's reason. */
async function run(change, at = open.value) {
  busy.value = true;
  errorAt.value = null;
  try {
    await change();
    if (at === open.value) close();
    await load();
    return true;
  } catch (e) {
    fail(e, at);
    return false;
  } finally {
    busy.value = false;
  }
}

async function resetPassword(u) {
  if (await run(() => setUserPassword(u.username, draft.value))) changed.value = { username: u.username, text: "admin.passwordSet" };
}

async function resetSecondStep(u) {
  if (await run(() => resetTwoStep(u.username))) changed.value = { username: u.username, text: "admin.twoStepReset" };
}

function suggestUsername() {
  if (!usernameEdited) person.username = usernameFrom(person.name);
}

async function addPerson() {
  const ok = await run(() => createUser(person.username.trim(), person.name.trim(), person.password), "add-person");
  if (ok) {
    Object.assign(person, { name: "", username: "", password: "" });
    usernameEdited = false;
  }
}

async function addGroup() {
  if (await run(() => createGroup(groupName.value.trim()), "add-group")) groupName.value = "";
}

async function sendTest() {
  busy.value = true;
  try {
    const { recipients } = await sendTestSos(testTo.value);
    close();
    testSent.value = recipients;
    watchReceipts();
  } catch (e) {
    fail(e, "testsos");
  } finally {
    busy.value = false;
  }
}

async function leave() {
  await signOut().catch(() => {});
  window.location.reload();
}

onMounted(() => {
  load();
  loadReceipts();
});
</script>

<style scoped>
.admin {
  min-height: 100%;
  max-width: 880px;
  padding: var(--space-6) max(16px, env(safe-area-inset-left, 0px));
  box-sizing: border-box;
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--line);
}
.brand {
  margin: 0;
  font: 600 32px/36px var(--font-sans);
}
.who {
  flex: 1;
  color: var(--ink-muted);
}
.section {
  padding-top: var(--space-6);
}
.title {
  margin: 0 0 var(--space-2);
  font: 600 22px/28px var(--font-sans);
}
.subtitle {
  margin: 0 0 var(--space-2);
  font: 600 17px/22px var(--font-sans);
}
.empty {
  margin: 0 0 var(--space-4);
  color: var(--ink-muted);
  font-size: 15px;
}
.empty--inline {
  margin: var(--space-2) 0 0;
}
.rows,
.members {
  list-style: none;
  margin: 0;
  padding: 0;
}
.row {
  padding: var(--space-4) 0;
  border-bottom: 1px solid var(--line);
}
.row__main {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
.name {
  font: 600 17px/22px var(--font-condensed);
}
.tag {
  padding: 0 var(--space-2);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  font: 500 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-6);
  margin: var(--space-2) 0 0;
}
.facts dt {
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.facts dd {
  margin: 0;
  font: 500 15px/20px var(--font-sans);
  font-variant-numeric: tabular-nums;
}
.member {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-1) 0;
  border-bottom: 1px solid var(--line);
}
.member:first-child {
  margin-top: var(--space-2);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-3);
}
.member .actions {
  margin: 0 0 var(--space-2);
}
.inline,
.add {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  margin-top: var(--space-3);
  max-width: 360px;
}
.add {
  margin-top: var(--space-6);
  padding: var(--space-4);
  background: var(--fog);
  border-radius: var(--radius-md);
}
label {
  font: 600 15px/20px var(--font-sans);
}
input,
select {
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
.hint {
  margin: 0;
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.confirm {
  margin: var(--space-2) 0 0;
  font: 500 15px/20px var(--font-sans);
}
.problem {
  margin: var(--space-2) 0 0;
  font: 500 15px/20px var(--font-sans);
}
.receipts {
  margin-top: var(--space-3);
}
.receipt {
  display: flex;
  gap: var(--space-3);
  align-items: center;
}
.receipt__mark {
  width: 24px;
  text-align: center;
  font: 700 18px/24px var(--font-sans);
  color: var(--ink-muted);
}
.receipt__mark.ok {
  color: var(--ink);
}
.receipt__text {
  display: flex;
  flex-direction: column;
}
.done {
  margin: 0;
  font: 500 15px/20px var(--font-sans);
  color: var(--ink-muted);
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
  opacity: 0.6;
}
</style>
