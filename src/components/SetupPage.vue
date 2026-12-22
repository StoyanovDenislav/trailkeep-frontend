<template>
  <main class="setup">
    <section class="card">
      <h1 class="brand">Trailkeep</h1>
      <p v-if="state === 'checking'" class="lede">{{ t("setup.checking") }}</p>
      <template v-else-if="state === 'gone'">
        <p class="lede">{{ problem }}</p>
        <a class="primary" href="/">{{ t("signIn.signIn") }}</a>
      </template>
      <template v-else-if="state === 'done'">
        <p class="lede">{{ t("setup.done", { name: username.trim() }) }}</p>
        <a class="primary" href="/">{{ t("signIn.signIn") }}</a>
      </template>
      <form v-else class="form" @submit.prevent="submit">
        <h2 class="title">{{ t("setup.title") }}</h2>
        <p class="lede">{{ t("setup.lede") }}</p>
        <label for="setup-name">{{ t("join.yourName") }}</label>
        <input id="setup-name" v-model="name" autocomplete="name" maxlength="60" required />
        <label for="setup-username">{{ t("common.username") }}</label>
        <input id="setup-username" v-model="username" autocomplete="username" autocapitalize="none" spellcheck="false" required />
        <p class="hint">{{ t("join.usernameHint") }}</p>
        <label for="setup-password">{{ t("common.password") }}</label>
        <input id="setup-password" v-model="password" type="password" autocomplete="new-password" minlength="10" required />
        <p class="hint">{{ t("setup.passwordHint") }}</p>
        <label for="setup-confirm">{{ t("signIn.confirmPassword") }}</label>
        <input id="setup-confirm" v-model="confirm" type="password" autocomplete="new-password" required />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary" type="submit" :disabled="busy">{{ busy ? t("setup.creating") : t("setup.create") }}</button>
      </form>
      <LanguagePicker small class="lang" />
    </section>
  </main>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { t } from "@/i18n.js";
import LanguagePicker from "@/components/LanguagePicker.vue";

// First run: the server printed /setup/<code> in its log; this creates the admin account once.
const props = defineProps({ code: { type: String, required: true } });
const state = ref("checking"); // checking | form | done | gone
const problem = ref("");
const name = ref("");
const username = ref("");
const password = ref("");
const confirm = ref("");
const error = ref("");
const busy = ref(false);

onMounted(async () => {
  const res = await fetch(`/api/setup/${encodeURIComponent(props.code)}`).catch(() => null);
  if (res?.ok) state.value = "form";
  else {
    problem.value = res ? (await res.text()).trim() : t("error.generic");
    state.value = "gone";
  }
});

async function submit() {
  error.value = "";
  if (password.value !== confirm.value) return (error.value = t("signIn.passwordsDontMatch"));
  busy.value = true;
  try {
    const res = await fetch("/api/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: props.code, username: username.value.trim(), name: name.value.trim(), password: password.value }),
    });
    if (!res.ok) throw new Error((await res.text()).trim() || t("error.generic"));
    state.value = "done";
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.setup {
  min-height: 100%;
  display: grid;
  place-items: center;
  padding: var(--space-6) max(16px, env(safe-area-inset-left, 0px));
  background: var(--fog);
  box-sizing: border-box;
}
.card {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-6);
  background: var(--paper);
  border-radius: var(--radius-md);
  box-shadow: var(--float);
  box-sizing: border-box;
}
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.brand {
  margin: 0;
  font: 600 32px/36px var(--font-sans);
}
.title {
  margin: var(--space-2) 0 0;
  font: 600 20px/26px var(--font-sans);
}
.lede {
  margin: 0 0 var(--space-2);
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
}
.hint {
  margin: 0 0 var(--space-2);
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.error {
  margin: 0;
  font: 500 15px/20px var(--font-sans);
}
.primary {
  min-height: 44px;
  display: grid;
  place-items: center;
  margin-top: var(--space-2);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--overprint);
  color: var(--on-overprint);
  font: 600 15px/20px var(--font-sans);
  text-decoration: none;
  cursor: pointer;
}
.primary:disabled {
  opacity: 0.6;
}
.lang {
  margin-top: var(--space-4);
}
</style>
