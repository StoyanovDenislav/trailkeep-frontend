<template>
  <div class="phone-setup">
    <p v-if="busy" class="body">{{ t("phone.settingUp", { phone: label }) }}</p>
    <p v-else-if="error" class="problem" role="alert">{{ error }}</p>
    <template v-else>
      <ol class="steps">
        <li>{{ t("phone.step1") }}</li>
        <li>
          <T k="phone.step2">
            <template #menu><strong>{{ t("phone.step2.menu") }}</strong></template>
            <template #allow><strong>{{ t("phone.step2.allow") }}</strong></template>
          </T>
        </li>
      </ol>
      <p class="hint">
        <T k="phone.cameraHint"><template #path><strong>{{ t("phone.cameraHint.path") }}</strong></template></T>
      </p>
      <img class="qr" :src="qr" :alt="t('phone.qrAlt', { phone: label })" width="240" height="240" />
      <a class="secondary" :href="link">{{ t("phone.openHere") }}</a>
      <p class="hint">{{ t("phone.openHereHint") }}</p>
      <details class="trouble">
        <summary>{{ t("phone.trouble.title") }}</summary>
        <ul>
          <li v-for="[k, title] in TROUBLE" :key="k">
            <T :k="k"><template #title><strong>{{ t(title) }}</strong></template></T>
          </li>
        </ul>
      </details>
      <p class="hint">{{ t("phone.ownPassword") }}</p>
    </template>
  </div>
</template>

<script setup>
import QRCode from "qrcode";
import { onMounted, ref } from "vue";
import { SignedOut, appSetupLinkFromConfig, createAppPassword } from "@/api.js";
import { T, t } from "@/i18n.js";

// [message, its bold lead-in]
const TROUBLE = [
  ["phone.trouble.disabled", "phone.trouble.disabled.title"],
  ["phone.trouble.noOpen", "phone.trouble.noOpen.title"],
  ["phone.trouble.nothing", "phone.trouble.nothing.title"],
  ["phone.trouble.owntracks", "phone.trouble.owntracks.title"],
];

const props = defineProps({ label: { type: String, default: "Phone" } });
const emit = defineEmits(["created", "signed-out"]);

// The link holds the phone's password: it lives only in this component, never stored or logged
const busy = ref(true);
const error = ref("");
const link = ref("");
const qr = ref("");

onMounted(async () => {
  try {
    const { config } = await createAppPassword(props.label);
    link.value = appSetupLinkFromConfig(config);
    qr.value = await QRCode.toDataURL(link.value, { width: 480, margin: 1, color: { dark: "#000000", light: "#ffffff" } });
    emit("created");
  } catch (e) {
    if (e instanceof SignedOut) return emit("signed-out");
    error.value = e.message;
  } finally {
    busy.value = false;
  }
});
</script>

<style scoped>
.phone-setup {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.body,
.problem {
  margin: 0;
}
.problem {
  font: 500 15px/20px var(--font-sans);
}
.steps {
  margin: 0;
  padding-left: 1.4em;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  font: 400 15px/22px var(--font-sans);
}
.trouble {
  font: 400 14px/20px var(--font-sans);
}
.trouble summary {
  min-height: 44px;
  display: flex;
  align-items: center;
  font-weight: 600;
  cursor: pointer;
}
.trouble ul {
  margin: 0;
  padding-left: 1.2em;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.hint {
  margin: 0;
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
/* QR stays black on white in dark mode too, so every camera reads it */
.qr {
  align-self: center;
  width: 240px;
  max-width: 100%;
  height: auto;
  aspect-ratio: 1;
  padding: var(--space-2);
  background: #ffffff;
  border-radius: var(--radius-sm);
  box-sizing: border-box;
}
.secondary {
  min-height: 44px;
  display: grid;
  place-items: center;
  padding: 0 var(--space-4);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  color: var(--ink);
  font: 600 15px/20px var(--font-sans);
  text-decoration: none;
}
</style>
