<template>
  <main class="admin">
    <header class="top">
      <h1 class="brand">Trailkeep admin</h1>
      <span class="who">{{ me.name || me.username }}</span>
      <button type="button" class="secondary" @click="leave">Sign out</button>
    </header>

    <p v-if="loadError" class="problem" role="alert">{{ loadError }}</p>

    <!-- People -->
    <section class="section" aria-labelledby="people-title">
      <h2 id="people-title" class="title">People</h2>
      <p v-if="loaded && !users.length" class="empty">No one here yet. Add a person below, or invite people to a group.</p>
      <ul class="rows">
        <li v-for="u in users" :key="u.username" class="row">
          <div class="row__main">
            <span class="name">{{ u.name || u.username }}</span>
            <span v-if="u.admin" class="tag">Admin</span>
          </div>
          <dl class="facts">
            <div>
              <dt>Username</dt>
              <dd>{{ u.username }}</dd>
            </div>
            <div>
              <dt>Groups</dt>
              <dd>{{ u.groups.map((g) => g.name).join(", ") || "None" }}</dd>
            </div>
            <div>
              <dt>Last seen</dt>
              <dd>{{ u.lastSeen == null ? "Never" : ago(u.lastSeen) }}</dd>
            </div>
          </dl>

          <form v-if="open === `pw:${u.username}`" class="inline" @submit.prevent="resetPassword(u)">
            <label :for="`pw-${u.username}`">New password for {{ u.name || u.username }}</label>
            <input
              :id="`pw-${u.username}`"
              v-model="draft"
              v-focus
              type="password"
              autocomplete="new-password"
              minlength="10"
              required
            />
            <p class="hint">At least 10 characters. They'll choose their own the next time they sign in on the web. Their phones keep working.</p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="submit" class="primary" :disabled="busy">Change password</button>
              <button type="button" class="secondary" @click="close">Cancel</button>
            </div>
          </form>

          <div v-else-if="open === `del:${u.username}`" class="inline" role="group">
            <p class="confirm">
              Delete {{ u.name || u.username }} and all their location history? This can't be undone.
            </p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="button" class="secondary" :disabled="busy" @click="run(() => deleteUser(u.username))">Delete</button>
              <button v-focus type="button" class="secondary" @click="close">Keep</button>
            </div>
          </div>

          <div v-else-if="open === `2fa:${u.username}`" class="inline" role="group">
            <p class="confirm">
              Reset two-step sign-in for {{ u.name || u.username }}? They set it up again at their next sign-in.
            </p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="button" class="secondary" :disabled="busy" @click="resetSecondStep(u)">Reset</button>
              <button v-focus type="button" class="secondary" @click="close">Keep</button>
            </div>
          </div>

          <div v-else class="actions">
            <button type="button" class="secondary" @click="show(`pw:${u.username}`)">Reset password</button>
            <button type="button" class="secondary" @click="show(`2fa:${u.username}`)">Reset two-step sign-in</button>
            <button v-if="u.username !== me.username" type="button" class="secondary" @click="show(`del:${u.username}`)">
              Delete {{ u.name || u.username }}
            </button>
            <p v-if="changed?.username === u.username" class="done" role="status">{{ changed.text }}</p>
          </div>
        </li>
      </ul>

      <form class="add" @submit.prevent="addPerson">
        <h3 class="subtitle">Add person</h3>
        <label for="new-name">Name</label>
        <input id="new-name" v-model="person.name" autocomplete="off" required @input="suggestUsername" />
        <label for="new-username">Username</label>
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
        <p class="hint">Lowercase letters, numbers and dashes.</p>
        <label for="new-password">Password</label>
        <input id="new-password" v-model="person.password" type="password" autocomplete="new-password" minlength="10" required />
        <p class="hint">At least 10 characters. Give it to them in person; they'll choose their own the first time they sign in.</p>
        <p v-if="errorAt === 'add-person'" class="problem" role="alert">{{ error }}</p>
        <button type="submit" class="primary" :disabled="busy">Add person</button>
      </form>
    </section>

    <!-- Groups -->
    <section class="section" aria-labelledby="groups-title">
      <h2 id="groups-title" class="title">Groups</h2>
      <p v-if="loaded && !groups.length" class="empty">No groups yet. Create one, then invite people to it.</p>
      <ul class="rows">
        <li v-for="g in groups" :key="g.id" class="row">
          <span class="name">{{ g.name }}</span>
          <p v-if="!g.members.length" class="empty empty--inline">No one in this group yet. Add someone or invite them.</p>
          <ul class="members">
            <li v-for="m in g.members" :key="m.username" class="member">
              <template v-if="open === `rm:${g.id}:${m.username}`">
                <p class="confirm">Remove {{ m.name || m.username }} from {{ g.name }}? Their account stays.</p>
                <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
                <div class="actions">
                  <button type="button" class="secondary" :disabled="busy" @click="run(() => removeMember(g.id, m.username))">
                    Remove
                  </button>
                  <button v-focus type="button" class="secondary" @click="close">Keep</button>
                </div>
              </template>
              <template v-else>
                <span>{{ m.name || m.username }}</span>
                <button type="button" class="secondary" @click="show(`rm:${g.id}:${m.username}`)">Remove</button>
              </template>
            </li>
          </ul>

          <form v-if="open === `add:${g.id}`" class="inline" @submit.prevent="run(() => addMember(g.id, draft))">
            <label :for="`add-${g.id}`">Add to {{ g.name }}</label>
            <select :id="`add-${g.id}`" v-model="draft" v-focus required>
              <option v-for="u in addableTo(g, users)" :key="u.username" :value="u.username">{{ u.name || u.username }}</option>
            </select>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="submit" class="primary" :disabled="busy">Add</button>
              <button type="button" class="secondary" @click="close">Cancel</button>
            </div>
          </form>

          <div v-else-if="open === `delgroup:${g.id}`" class="inline" role="group">
            <p class="confirm">Delete {{ g.name }}? Its members keep their accounts but stop sharing through this group.</p>
            <p v-if="errorAt === open" class="problem" role="alert">{{ error }}</p>
            <div class="actions">
              <button type="button" class="secondary" :disabled="busy" @click="run(() => deleteGroup(g.id))">Delete</button>
              <button v-focus type="button" class="secondary" @click="close">Keep</button>
            </div>
          </div>

          <div v-else class="actions">
            <button v-if="addableTo(g, users).length" type="button" class="secondary" @click="showAdd(g)">Add to group</button>
            <button type="button" class="primary" @click="inviteTo = g.id">Invite to this group</button>
            <button type="button" class="secondary" @click="show(`delgroup:${g.id}`)">Delete group</button>
          </div>
        </li>
      </ul>

      <form class="add" @submit.prevent="addGroup">
        <h3 class="subtitle">New group</h3>
        <label for="new-group">Name</label>
        <input id="new-group" v-model="groupName" autocomplete="off" required />
        <p v-if="errorAt === 'add-group'" class="problem" role="alert">{{ error }}</p>
        <button type="submit" class="primary" :disabled="busy">Create group</button>
      </form>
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
import { onMounted, reactive, ref } from "vue";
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
  getUsers,
  removeMember,
  resetTwoStep,
  setUserPassword,
  signOut,
} from "@/api.js";
import { addableTo, usernameFrom } from "@/admin.js";
import { ago } from "@/status.js";

defineProps({ me: { type: Object, required: true } });
const emit = defineEmits(["signed-out"]);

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
const changed = ref(null); // { username, text } after a reset that worked
const inviteTo = ref(null);
const person = reactive({ name: "", username: "", password: "" });
const groupName = ref("");
let usernameEdited = false; // stop suggesting once they type their own

// Move focus into a form or confirmation as it replaces the button that opened it
const vFocus = { mounted: (el) => el.focus() };

function show(key) {
  open.value = key;
  draft.value = "";
  errorAt.value = null;
  changed.value = null;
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
  if (await run(() => setUserPassword(u.username, draft.value))) changed.value = { username: u.username, text: "Password set. They'll choose a new one at sign-in." };
}

async function resetSecondStep(u) {
  if (await run(() => resetTwoStep(u.username))) changed.value = { username: u.username, text: "Two-step sign-in reset" };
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

async function leave() {
  await signOut().catch(() => {});
  window.location.reload();
}

onMounted(load);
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
