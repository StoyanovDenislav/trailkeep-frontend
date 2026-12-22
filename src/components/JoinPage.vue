<template>
  <main class="join">
    <section class="card">
      <h1 class="brand">Trailkeep</h1>

      <p v-if="loading" class="lede">Checking your invite…</p>

      <template v-else-if="problem">
        <p class="lede">{{ problem }}</p>
      </template>

      <!-- Step 1: create the account -->
      <form v-else-if="stage === 'account'" class="form" @submit.prevent="submit">
        <p class="lede">
          {{ invite.invitedBy }} invited you to share locations with <strong>{{ invite.group }}</strong>.
        </p>

        <label for="name">Your name</label>
        <input id="name" v-model="name" autocomplete="name" required @input="suggestUsername" />

        <label for="username">Username</label>
        <input
          id="username"
          v-model="username"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          required
          @input="usernameEdited = true"
        />
        <p class="hint">Lowercase letters, digits, - and _.</p>

        <label for="password">Password</label>
        <input id="password" v-model="password" type="password" autocomplete="new-password" minlength="10" required />
        <p class="hint">At least 10 characters. You use it to sign in on the web.</p>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary" type="submit" :disabled="busy">{{ busy ? "Creating your account…" : "Join" }}</button>
      </form>

      <!-- Step 2: turn on two-step sign-in (the first sign-in enrolls the authenticator) -->
      <TwoStep
        v-else-if="stage === 'twostep'"
        :username="username.trim()"
        :password="password"
        :challenge="challenge"
        @signed-in="stage = 'phone'"
        @back="stage = 'signin'"
      />

      <!-- Account made, but sign-in didn't continue here: finish it on the sign-in page -->
      <div v-else-if="stage === 'signin'" class="form">
        <p class="lede">Your account is ready. {{ error }}</p>
        <a class="primary" href="/">Sign in</a>
      </div>

      <!-- Step 3: set up the phone -->
      <div v-else class="form">
        <p class="lede">You're in, {{ name.trim() }}. Now set up the app on your phone.</p>
        <PhoneSetup label="Phone" @signed-out="stage = 'signin'" />
        <a class="primary" href="/">Open the map</a>
      </div>
    </section>
  </main>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { SignInError, acceptInvite, getInvite, signIn } from "@/api.js";
import { usernameFrom } from "@/admin.js";
import PhoneSetup from "@/components/PhoneSetup.vue";
import TwoStep from "@/components/TwoStep.vue";

const props = defineProps({ code: { type: String, required: true } });

const loading = ref(true);
const invite = ref(null);
const problem = ref("");
const name = ref("");
const username = ref("");
const password = ref("");
const error = ref("");
const busy = ref(false);
const stage = ref("account"); // "account" → "twostep" → "phone"; "signin" if sign-in can't continue here
const challenge = ref(null); // SignInError from the first sign-in (step "enroll")
let usernameEdited = false; // stop suggesting once they type their own

function suggestUsername() {
  if (usernameEdited) return;
  username.value = usernameFrom(name.value);
}

onMounted(async () => {
  try {
    invite.value = await getInvite(props.code);
  } catch (e) {
    problem.value = e.message;
  } finally {
    loading.value = false;
  }
});

async function submit() {
  busy.value = true;
  error.value = "";
  try {
    await acceptInvite(props.code, name.value.trim(), username.value.trim(), password.value);
  } catch (e) {
    error.value = e.message;
    busy.value = false;
    return;
  }
  // Joining gives no session: sign in with what they just typed, which starts two-step enrollment
  try {
    await signIn(username.value.trim(), password.value);
    stage.value = "phone"; // server without two-step sign-in
  } catch (e) {
    if (e instanceof SignInError && e.step) {
      challenge.value = e;
      stage.value = "twostep";
    } else {
      error.value = e.message;
      stage.value = "signin";
    }
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.join {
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
  padding: var(--space-6);
  background: var(--paper);
  border-radius: var(--radius-md);
  box-shadow: var(--float);
  box-sizing: border-box;
}
.brand {
  margin: 0 0 var(--space-2);
  font: 600 32px/36px var(--font-sans);
}
.lede {
  margin: 0 0 var(--space-4);
}
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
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
.primary,
.secondary {
  min-height: 44px;
  display: grid;
  place-items: center;
  border-radius: var(--radius-md);
  font: 600 15px/20px var(--font-sans);
  text-decoration: none;
  cursor: pointer;
}
.primary {
  border: 0;
  background: var(--overprint);
  color: var(--on-overprint);
}
.primary:disabled {
  opacity: 0.6;
}
.secondary {
  border: 1px solid var(--line-strong);
  color: var(--ink);
}
</style>
