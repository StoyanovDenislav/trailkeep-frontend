<template>
  <label class="lang" :class="{ 'lang--small': small }">
    <span>{{ t("common.language") }}</span>
    <select :value="locale" @change="setLocale($event.target.value)">
      <option v-for="(name, code) in availableLocales" :key="code" :value="code" :lang="code">{{ name }}</option>
    </select>
  </label>
</template>

<script setup>
import { availableLocales, locale, setLocale, t } from "@/i18n.js";

defineProps({ small: { type: Boolean, default: false } });
</script>

<style scoped>
.lang {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font: 600 15px/20px var(--font-sans);
}
.lang select {
  min-height: 44px;
  padding: 0 var(--space-2);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--paper);
  color: var(--ink);
  font: 400 15px/20px var(--font-sans);
}
.lang--small {
  font: 400 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.lang--small select {
  min-height: 32px;
  font: 400 13px/18px var(--font-sans);
}
</style>
