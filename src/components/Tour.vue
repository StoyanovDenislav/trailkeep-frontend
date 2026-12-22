<template>
  <div v-if="step" class="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" @keydown.esc="finish">
    <!-- The spotlight's huge shadow is the dimmed backdrop; clicks on it do nothing (no accidental skip) -->
    <div class="spot" :style="spotStyle" aria-hidden="true" />
    <section ref="card" class="card" :style="cardStyle">
      <p class="count">{{ t("tour.count", { current: index + 1, total: steps.length }) }}</p>
      <h2 id="tour-title" class="title">{{ t(step.title) }}</h2>
      <p id="tour-body" class="body">{{ t(step.body) }}</p>
      <div class="actions">
        <button type="button" class="skip" @click="finish">{{ t("tour.skip") }}</button>
        <button ref="nextButton" type="button" class="primary" @click="next">{{ index === steps.length - 1 ? t("common.done") : t("tour.next") }}</button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { TOUR_STEPS, cardPosition, visibleSteps } from "@/tour.js";
import { t } from "@/i18n.js";

const emit = defineEmits(["done"]);
const steps = ref([]);
const index = ref(0);
const rect = ref(null);
const pos = ref({ left: 16, top: 16 });
const card = ref(null);
const nextButton = ref(null);
const step = computed(() => steps.value[index.value]);
const PAD = 8;

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });
const rectOf = (selector) => document.querySelector(selector)?.getBoundingClientRect() || null;

const spotStyle = computed(() => {
  const r = rect.value;
  if (!r) return {};
  return { left: `${r.left - PAD}px`, top: `${r.top - PAD}px`, width: `${r.width + PAD * 2}px`, height: `${r.height + PAD * 2}px` };
});
const cardStyle = computed(() => ({ left: `${pos.value.left}px`, top: `${pos.value.top}px` }));

async function place() {
  if (!step.value) return;
  rect.value = rectOf(step.value.target);
  await nextTick();
  const c = card.value?.getBoundingClientRect();
  if (rect.value && c) {
    const r = rect.value;
    pos.value = cardPosition({ left: r.left - PAD, top: r.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 }, { width: c.width, height: c.height }, viewport());
  }
  nextButton.value?.focus();
}

function next() {
  if (index.value >= steps.value.length - 1) return finish();
  index.value++;
  place();
}
function finish() {
  emit("done");
}

onMounted(async () => {
  await nextTick(); // let the map page lay out first
  const rects = Object.fromEntries(TOUR_STEPS.map((s) => [s.target, rectOf(s.target)]));
  steps.value = visibleSteps(TOUR_STEPS, rects, viewport());
  if (!steps.value.length) return finish();
  place();
  window.addEventListener("resize", place);
});
onBeforeUnmount(() => window.removeEventListener("resize", place));
</script>

<style scoped>
.tour {
  position: fixed;
  inset: 0;
  z-index: 2000;
}
.spot {
  position: fixed;
  border-radius: var(--radius-md);
  box-shadow: 0 0 0 200vmax rgba(0, 0, 0, 0.62);
  outline: 2px solid var(--paper);
  pointer-events: none;
  transition: left 0.25s ease, top 0.25s ease, width 0.25s ease, height 0.25s ease;
}
.tour::before {
  content: "";
  position: fixed;
  inset: 0; /* catches clicks so the page underneath can't be used mid-tour */
}
.card {
  position: fixed;
  width: min(320px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--ink);
  box-shadow: var(--float);
}
.count {
  margin: 0;
  font: 500 13px/18px var(--font-sans);
  color: var(--ink-muted);
}
.title {
  margin: var(--space-1) 0 0;
  font: 600 20px/26px var(--font-sans);
}
.body {
  margin: var(--space-2) 0 var(--space-4);
  font: 400 15px/22px var(--font-sans);
}
.actions {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
}
.actions button {
  min-height: 44px;
  padding: 0 var(--space-4);
  border-radius: var(--radius-md);
  font: 600 15px/20px var(--font-sans);
  cursor: pointer;
}
.skip {
  border: 0;
  background: none;
  color: var(--ink-muted);
}
.primary {
  border: 0;
  background: var(--overprint);
  color: var(--on-overprint);
}
button:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .spot {
    transition: none;
  }
}
</style>
