<template>
  <div class="scrim" @click.self="$emit('close')" @keydown.esc="$emit('close')">
    <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <h2 id="account-title" class="title">{{ me.name || me.username }}</h2>

      <!-- Set up a phone: name it, then show its QR / link -->
      <template v-if="setup === 'name'">
        <form class="inline" @submit.prevent="setup = 'show'">
          <label for="phone-label">{{ t("account.namePhone") }}</label>
          <input id="phone-label" v-model="label" v-focus maxlength="40" required autocomplete="off" :placeholder="t('account.namePhonePlaceholder')" />
          <div class="actions">
            <button type="submit" class="primary" :disabled="!label.trim()">{{ t("common.continue") }}</button>
            <button type="button" class="secondary" @click="setup = null">{{ t("common.cancel") }}</button>
          </div>
        </form>
      </template>
      <template v-else-if="setup === 'show'">
        <PhoneSetup :label="label.trim()" @created="load" @signed-out="$emit('signed-out')" />
        <button v-focus type="button" class="primary" @click="setup = null">{{ t("common.done") }}</button>
      </template>

      <template v-else>
        <h3 class="subtitle">{{ t("account.yourPhones") }}</h3>
        <p v-if="loadError" class="problem" role="alert">{{ loadError }}</p>
        <p v-else-if="loaded && !phones.length" class="empty">{{ t("account.noPhones") }}</p>
        <ul class="rows">
          <li v-for="p in phones" :key="p.id" class="row">
            <div v-if="removing === p.id" class="inline" role="group">
              <p class="confirm">{{ t("account.removeConfirm", { phone: p.label }) }}</p>
              <p v-if="error" class="problem" role="alert">{{ error }}</p>
              <div class="actions">
                <button type="button" class="secondary" :disabled="busy" @click="remove(p)">{{ t("common.remove") }}</button>
                <button v-focus type="button" class="secondary" @click="removing = null">{{ t("common.keep") }}</button>
              </div>
            </div>
            <template v-else>
              <span class="row__text">
                <span class="name">{{ p.label }}</span>
                <span class="meta">{{ phoneMeta(p) }}</span>
              </span>
              <button type="button" class="secondary" @click="askRemove(p)">{{ t("common.remove") }}</button>
            </template>
          </li>
        </ul>
        <div class="actions">
          <button v-focus type="button" class="primary" @click="startSetup">{{ t("account.setUpPhone") }}</button>
          <button type="button" class="secondary" @click="$emit('tour')">{{ t("account.takeTour") }}</button>
          <button type="button" class="secondary" @click="leave">{{ t("common.signOut") }}</button>
        </div>
        <LanguagePicker />
        <button type="button" class="secondary close" @click="$emit('close')">{{ t("common.close") }}</button>
      </template>
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import PhoneSetup from "@/components/PhoneSetup.vue";
import { SignedOut, deleteAppPassword, getAppPasswords, signOut } from "@/api.js";
import { phoneMeta } from "@/admin.js";
import LanguagePicker from "@/components/LanguagePicker.vue";
import { t } from "@/i18n.js";

defineProps({ me: { type: Object, required: true } });
const emit = defineEmits(["close", "signed-out", "tour"]);

const phones = ref([]);
const loaded = ref(false);
const loadError = ref("");
const setup = ref(null); // null: the list; "name": naming a new phone; "show": its QR and link
const label = ref("");
const removing = ref(null); // id of the phone whose removal is being confirmed
const busy = ref(false);
const error = ref("");
const vFocus = { mounted: (el) => el.focus() };

async function load() {
  try {
    phones.value = await getAppPasswords();
    loadError.value = "";
    loaded.value = true;
  } catch (e) {
    if (e instanceof SignedOut) return emit("signed-out");
    loadError.value = e.message;
  }
}

function startSetup() {
  label.value = "";
  setup.value = "name";
}
function askRemove(p) {
  removing.value = p.id;
  error.value = "";
}

async function remove(p) {
  busy.value = true;
  error.value = "";
  try {
    await deleteAppPassword(p.id);
    removing.value = null;
    await load();
  } catch (e) {
    if (e instanceof SignedOut) return emit("signed-out");
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

async function leave() {
  await signOut().catch(() => {});
  window.location.reload();
}

onMounted(load);
</script>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: var(--space-4);
  background: rgba(0, 0, 0, 0.45);
  overflow-y: auto;
}
.dialog {
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-6);
  background: var(--paper);
  border-radius: var(--radius-sheet);
  box-sizing: border-box;
}
.title {
  margin: 0;
  font: 600 22px/28px var(--font-sans);
}
.subtitle {
  margin: 0;
  font: 600 17px/22px var(--font-sans);
}
.empty {
  margin: 0;
  color: var(--ink-muted);
  font-size: 15px;
}
.rows {
  list-style: none;
  margin: 0;
  padding: 0;
}
.row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--line);
}
.row__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.name {
  font: 600 17px/22px var(--font-condensed);
  overflow-wrap: anywhere;
}
.meta {
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.inline {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
}
label {
  font: 600 15px/20px var(--font-sans);
}
input {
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
.close {
  align-self: stretch;
}
</style>
