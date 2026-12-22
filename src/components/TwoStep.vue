<template>
  <form class="twostep" @submit.prevent="submit">
    <template v-if="enroll">
      <h2 class="title">{{ t("twoStep.enrollTitle") }}</h2>
      <p class="lede">{{ t("twoStep.enrollLede") }}</p>
      <img v-if="qr" class="qr" :src="qr" :alt="t('twoStep.qrAlt')" width="200" height="200" />
      <p class="hint">{{ t("twoStep.cantScan") }}</p>
      <div class="secret">
        <code id="totp-secret">{{ grouped }}</code>
        <button type="button" class="secondary" @click="copy">{{ copied ? t("common.copied") : t("twoStep.copyKey") }}</button>
      </div>
    </template>
    <h2 v-else class="title">{{ t("twoStep.title") }}</h2>

    <p class="message" :role="tried ? 'alert' : null">{{ message }}</p>

    <label for="totp-code">{{ t("twoStep.codeLabel") }}</label>
    <input
      id="totp-code"
      ref="field"
      v-model="code"
      inputmode="numeric"
      autocomplete="one-time-code"
      pattern="[0-9]{6}"
      maxlength="6"
      required
      @input="typed"
    />

    <button class="primary" type="submit" :disabled="busy">{{ busy ? t("twoStep.checking") : t("signIn.signIn") }}</button>
    <button class="secondary" type="button" @click="$emit('back')">{{ t("common.back") }}</button>
  </form>
</template>

<script setup>
import QRCode from "qrcode";
import { computed, onMounted, ref, watch } from "vue";
import { SignInError, signIn } from "@/api.js";
import { groupSecret } from "@/admin.js";
import { t } from "@/i18n.js";

// challenge: the SignInError with step "code" or "enroll" from the password step
const props = defineProps({
  username: { type: String, required: true },
  password: { type: String, required: true },
  challenge: { type: Object, required: true },
});
const emit = defineEmits(["signed-in", "back"]);

const state = ref(props.challenge);
const code = ref("");
const busy = ref(false);
const tried = ref(false);
const copied = ref(false);
const qr = ref("");
const field = ref(null);
const enroll = computed(() => state.value.step === "enroll");
const message = computed(() => state.value.message);
const grouped = computed(() => groupSecret(state.value.secret));

async function drawQr() {
  qr.value = enroll.value
    ? await QRCode.toDataURL(state.value.otpauthUrl, { width: 400, margin: 1, color: { dark: "#000000", light: "#ffffff" } })
    : "";
}
watch(() => state.value.otpauthUrl, drawQr);
onMounted(() => {
  drawQr();
  field.value?.focus();
});

function typed() {
  code.value = code.value.replace(/\D/g, "").slice(0, 6);
  if (code.value.length === 6) submit();
}

async function submit() {
  if (busy.value || code.value.length !== 6) return;
  busy.value = true;
  try {
    emit("signed-in", await signIn(props.username, props.password, code.value));
  } catch (e) {
    tried.value = true;
    code.value = "";
    // Without a step the password itself was refused (or the server failed): keep the message, stay here
    state.value = e instanceof SignInError && e.step ? e : { ...state.value, message: e.message };
    field.value?.focus();
  } finally {
    busy.value = false;
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(state.value.secret);
    copied.value = true;
  } catch {
    getSelection().selectAllChildren(document.getElementById("totp-secret")); // clipboard blocked: copy by hand
  }
}
</script>

<style scoped>
.twostep {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.title {
  margin: 0;
  font: 600 22px/28px var(--font-sans);
}
.lede,
.message {
  margin: 0;
}
.message {
  font: 500 15px/20px var(--font-sans);
}
.hint {
  margin: 0;
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
/* QR stays black on white in dark mode too, so every camera reads it */
.qr {
  align-self: center;
  width: 200px;
  height: 200px;
  padding: var(--space-2);
  background: #ffffff;
  border-radius: var(--radius-sm);
}
.secret {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
}
.secret code {
  flex: 1;
  min-width: 0;
  padding: var(--space-2) var(--space-3);
  background: var(--fog);
  border-radius: var(--radius-sm);
  font: 500 16px/24px var(--font-sans);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.05em;
  overflow-wrap: anywhere;
  user-select: all;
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
  font: 500 20px/24px var(--font-sans);
  letter-spacing: 0.2em;
  font-variant-numeric: tabular-nums;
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
  margin-top: var(--space-2);
  border: 0;
  background: var(--overprint);
  color: var(--on-overprint);
}
.primary:disabled {
  opacity: 0.6;
}
.secondary {
  border: 1px solid var(--line-strong);
  background: var(--paper);
  color: var(--ink);
}
</style>
