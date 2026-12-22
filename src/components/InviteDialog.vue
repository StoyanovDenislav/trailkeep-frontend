<template>
  <div class="scrim" @click.self="$emit('close')">
    <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="invite-title">
      <h2 id="invite-title" class="title">Invite someone</h2>
      <p v-if="busy" class="body">Making an invite…</p>
      <p v-else-if="error" class="body" role="alert">{{ error }}</p>
      <template v-else>
        <p class="body">
          They scan this with their phone camera, choose a name and password, and the app sets itself up. Works once,
          for {{ daysLeft }} days.
        </p>
        <img class="qr" :src="qr" alt="Invite QR code" width="240" height="240" />
        <div class="link">
          <input id="invite-link" :value="url" readonly @focus="$event.target.select()" />
          <button type="button" class="secondary" @click="copy">{{ copied ? "Copied" : "Copy link" }}</button>
        </div>
      </template>
      <button type="button" class="primary" @click="$emit('close')">Done</button>
    </section>
  </div>
</template>

<script setup>
import QRCode from "qrcode";
import { computed, onMounted, ref } from "vue";
import { createInvite } from "@/api.js";

const props = defineProps({
  groupId: { type: [Number, String], default: null },
  // Async () => { url, expiresAt }; the admin panel passes its own per-group invite
  create: { type: Function, default: null },
});
defineEmits(["close"]);
const busy = ref(true);
const error = ref("");
const url = ref("");
const qr = ref("");
const expiresAt = ref(0);
const copied = ref(false);
const daysLeft = computed(() => Math.round((expiresAt.value - Date.now() / 1000) / 86400));

onMounted(async () => {
  try {
    const inv = await (props.create ? props.create() : createInvite(props.groupId));
    url.value = inv.url;
    expiresAt.value = inv.expiresAt;
    qr.value = await QRCode.toDataURL(inv.url, { width: 480, margin: 1, color: { dark: "#000000", light: "#ffffff" } });
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
});

async function copy() {
  try {
    await navigator.clipboard.writeText(url.value);
    copied.value = true;
  } catch {
    document.getElementById("invite-link").select(); // clipboard blocked: let them copy by hand
  }
}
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
.body {
  margin: 0;
  color: var(--ink-muted);
}
/* QR stays black on white in dark mode too, so every camera reads it */
.qr {
  align-self: center;
  width: 240px;
  height: 240px;
  padding: var(--space-2);
  background: #ffffff;
  border-radius: var(--radius-sm);
}
.link {
  display: flex;
  gap: var(--space-2);
}
.link input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--fog);
  color: var(--ink);
  font: 400 14px/20px var(--font-sans);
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
</style>
