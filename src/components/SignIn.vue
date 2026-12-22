<template>
  <main class="signin">
    <section v-if="challenge" class="card">
      <h1 class="brand">Trailkeep</h1>
      <TwoStep
        :username="username.trim()"
        :password="password"
        :challenge="challenge"
        @signed-in="$emit('signed-in', $event)"
        @back="challenge = null"
      />
    </section>
    <form v-else-if="changing" class="card" @submit.prevent="change">
      <h1 class="brand">Trailkeep</h1>
      <h2 class="title">{{ t("signIn.choosePassword") }}</h2>
      <p class="lede">{{ changeMessage }}</p>

      <label for="new-password">{{ t("signIn.newPassword") }}</label>
      <input id="new-password" ref="newField" v-model="newPassword" type="password" autocomplete="new-password" minlength="10" required />
      <p class="hint">{{ t("signIn.newPasswordHint") }}</p>

      <label for="confirm-password">{{ t("signIn.confirmPassword") }}</label>
      <input id="confirm-password" v-model="confirmPassword" type="password" autocomplete="new-password" required />

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="primary" type="submit" :disabled="busy">{{ busy ? t("signIn.saving") : t("signIn.saveAndContinue") }}</button>
      <button class="secondary" type="button" @click="restart">{{ t("common.back") }}</button>
    </form>
    <form v-else class="card" @submit.prevent="submit">
      <h1 class="brand">Trailkeep</h1>
      <p class="lede">{{ t("signIn.lede") }}</p>

      <label for="username">{{ t("common.username") }}</label>
      <input id="username" v-model="username" autocomplete="username" autocapitalize="none" spellcheck="false" required />

      <label for="password">{{ t("common.password") }}</label>
      <input id="password" v-model="password" type="password" autocomplete="current-password" required />

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="primary" type="submit" :disabled="busy">{{ busy ? t("signIn.signingIn") : t("signIn.signIn") }}</button>
      <LanguagePicker small class="lang" />
    </form>
  </main>
</template>

<script setup>
import { nextTick, ref } from "vue";
import { SignInError, signIn } from "@/api.js";
import TwoStep from "@/components/TwoStep.vue";
import LanguagePicker from "@/components/LanguagePicker.vue";
import { t } from "@/i18n.js";

const emit = defineEmits(["signed-in"]);
const username = ref("");
const password = ref("");
const error = ref("");
const busy = ref(false);
const challenge = ref(null); // SignInError with step "code" | "enroll": show the second step
// Step "change": the admin set this password, so choose your own before going on
const changing = ref(false);
const changeMessage = ref("");
const newPassword = ref("");
const confirmPassword = ref("");
const newField = ref(null);

function next(e) {
  if (!(e instanceof SignInError) || !e.step) return (error.value = e.message);
  if (e.step === "change") {
    changing.value = true;
    changeMessage.value = e.message;
    nextTick(() => newField.value?.focus());
  } else challenge.value = e;
}

async function submit() {
  busy.value = true;
  error.value = "";
  try {
    emit("signed-in", await signIn(username.value.trim(), password.value));
  } catch (e) {
    next(e);
  } finally {
    busy.value = false;
  }
}

async function change() {
  error.value = "";
  if (newPassword.value !== confirmPassword.value) return (error.value = t("signIn.passwordsDontMatch"));
  busy.value = true;
  try {
    emit("signed-in", await signIn(username.value.trim(), password.value, "", newPassword.value));
  } catch (e) {
    if (e instanceof SignInError && e.step === "change") return (error.value = e.message);
    // Saved: from here on the new password is the password (two-step sign-in comes next)
    if (e instanceof SignInError && e.step) {
      password.value = newPassword.value;
      changing.value = false;
    }
    next(e);
  } finally {
    busy.value = false;
  }
}

function restart() {
  changing.value = false;
  password.value = newPassword.value = confirmPassword.value = error.value = "";
}
</script>

<style scoped>
.signin {
  min-height: 100%;
  display: grid;
  place-items: center;
  padding: var(--space-6) max(16px, env(safe-area-inset-left, 0px));
  background: var(--fog);
  box-sizing: border-box;
}
.card {
  width: 100%;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-6);
  background: var(--paper);
  border-radius: var(--radius-md);
  box-shadow: var(--float);
  box-sizing: border-box;
}
.brand {
  margin: 0;
  font: 600 32px/36px var(--font-sans);
}
.title {
  margin: var(--space-2) 0 0;
  font: 600 20px/26px var(--font-sans);
}
.hint {
  margin: calc(var(--space-2) * -1) 0 var(--space-2);
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.secondary {
  min-height: 44px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--ink);
  font: 600 15px/20px var(--font-sans);
  cursor: pointer;
}
.lede {
  margin: 0 0 var(--space-4);
  color: var(--ink-muted);
}
label {
  font: 600 15px/20px var(--font-sans);
}
input {
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--paper);
  color: var(--ink);
  font: 400 16px/24px var(--font-sans);
  margin-bottom: var(--space-2);
}
.error {
  margin: 0;
  font: 500 15px/20px var(--font-sans);
}
.primary {
  min-height: 44px;
  margin-top: var(--space-2);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--overprint);
  color: var(--on-overprint);
  font: 600 15px/20px var(--font-sans);
  cursor: pointer;
}
.primary:disabled {
  opacity: 0.6;
}
.lang {
  margin-top: var(--space-4);
  align-self: center;
}
</style>
