<template>
  <div class="phone-setup">
    <p v-if="busy" class="body">Setting up {{ label }}…</p>
    <p v-else-if="error" class="problem" role="alert">{{ error }}</p>
    <template v-else>
      <p class="body">
        Scan this with the phone's camera. It opens Trailkeep (or OwnTracks) with everything filled in; tap Import when
        it asks. Install the app first if nothing happens.
      </p>
      <img class="qr" :src="qr" :alt="`Setup QR code for ${label}`" width="240" height="240" />
      <a class="secondary" :href="link">Open on this phone</a>
      <p class="hint">Reading this on the phone itself? Use the button instead of scanning.</p>
      <p class="hint">This phone gets its own password; you never type it. You can remove it here if the phone is lost.</p>
    </template>
  </div>
</template>

<script setup>
import QRCode from "qrcode";
import { onMounted, ref } from "vue";
import { SignedOut, appSetupLinkFromConfig, createAppPassword } from "@/api.js";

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
