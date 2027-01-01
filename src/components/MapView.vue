<template>
  <div class="map-wrap">
    <div ref="mapEl" class="map" />

    <!-- Edge pointers: people outside the visible map, pinned to the edge in their direction -->
    <button
      v-for="p in pointers"
      :key="p.key"
      class="pointer"
      :class="{ 'pointer--driving': p.driving, 'pointer--selected': p.selected }"
      :style="{ left: `${p.x}px`, top: `${p.y}px` }"
      :aria-label="t('map.showPerson', { name: p.name })"
      @click="$emit('select', p.key)"
    >
      <span class="pointer__arrow" :style="{ transform: `rotate(${p.angle}deg)` }" />
      <span class="pointer__label">{{ p.initials }}</span>
    </button>

  </div>
</template>

<script setup>
import L from "@/leaflet-global.js";
import "leaflet.heat";
import "leaflet/dist/leaflet.css";
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { activityStatus, displayName, escapeHtml, initials, personKey } from "@/status.js";
import { locale, t } from "@/i18n.js";
import { glide, predict } from "@/predict.js";

const props = defineProps({
  people: { type: Array, required: true },
  selectedKey: { type: String, default: null },
  trail: { type: Array, default: () => [] },
  stops: { type: Array, default: () => [] },
  layer: { type: String, default: "trail" }, // "trail" | "heat" | "points", as in the recorder's page
  // Space the panel/sheet covers, so fitting and edge pointers use the visible part only
  inset: { type: Object, default: () => ({ left: 0, bottom: 0 }) },
});
const emit = defineEmits(["select", "map-click"]);

const mapEl = ref(null);
const pointers = ref([]);
let map;
let markers = new Map();
let trailLayer;
let fittedOnce = false;
let zoomControl;
let glideTimer;

const CAR =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16v-4l2.5-5h13l2.5 5v4z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function markerHtml(loc) {
  const driving = activityStatus(loc)?.kind === "driving";
  const selected = personKey(loc) === props.selectedKey;
  const cls = ["tk-marker", loc.sos ? "tk-marker--sos" : selected ? "tk-marker--selected" : driving ? "tk-marker--driving" : ""].join(" ");
  return `<div class="${cls}" role="img" aria-label="${escapeHtml(displayName(loc))}">${escapeHtml(initials(loc))}${
    driving ? `<span class="tk-marker__badge">${CAR}</span>` : ""
  }</div>`;
}

function syncMarkers() {
  const seen = new Set();
  for (const loc of props.people) {
    const key = personKey(loc);
    seen.add(key);
    const icon = L.divIcon({ className: "tk-map-icon", html: markerHtml(loc), iconSize: [40, 40], iconAnchor: [20, 20] });
    if (markers.has(key)) {
      markers.get(key).setIcon(icon); // stays where it's drawn; glideMarkers carries it to the new fix
    } else {
      const m = L.marker([loc.lat, loc.lon], { icon, keyboard: true, title: displayName(loc) });
      m.on("click", () => emit("select", key));
      m.addTo(map);
      markers.set(key, m);
    }
    markers.get(key).setZIndexOffset(loc.sos ? 2000 : key === props.selectedKey ? 1000 : 0); // SOS is never hidden under others
  }
  for (const [key, m] of markers) if (!seen.has(key)) (m.remove(), markers.delete(key));
}

// 4 steps a second, each marker a bit closer to its predicted spot (see predict.js)
function glideMarkers() {
  const now = Date.now() / 1000;
  for (const loc of props.people) {
    const m = markers.get(personKey(loc));
    if (!m) continue;
    const from = m.getLatLng();
    const to = predict(loc, now);
    if (Math.abs(to[0] - from.lat) + Math.abs(to[1] - from.lng) < 1e-7) continue; // there already
    m.setLatLng(reduceMotion() ? to : glide([from.lat, from.lng], to));
  }
}

// Leaflet's zoom buttons, with titles in the current language (re-added when it changes)
function addZoom() {
  zoomControl?.remove();
  zoomControl = L.control.zoom({ position: "topright", zoomInTitle: t("map.zoomIn"), zoomOutTitle: t("map.zoomOut") }).addTo(map);
}

function padding() {
  return { paddingTopLeft: [props.inset.left + 48, 48], paddingBottomRight: [48, props.inset.bottom + 48] };
}

function showEveryone() {
  if (!props.people.length) return;
  const bounds = L.latLngBounds(props.people.map((p) => [p.lat, p.lon]));
  map.flyToBounds(bounds, { ...padding(), maxZoom: 15, animate: !reduceMotion(), duration: 1.2 });
}

function flyToPerson(loc) {
  // Keep the person in the visible part of the map (not under the panel or sheet)
  const zoom = Math.max(map.getZoom(), 14);
  const target = map.project([loc.lat, loc.lon], zoom).add([-props.inset.left / 2, props.inset.bottom / 2]);
  map.flyTo(map.unproject(target, zoom), zoom, { animate: !reduceMotion(), duration: 1.0 });
}

function drawTrail() {
  trailLayer.clearLayers();
  if (props.layer === "heat") return drawHeat();
  if (props.layer === "points") return drawPoints();
  if (props.trail.length < 2) return;
  const color = css("--overprint");
  const latlngs = props.trail.map((p) => [p.lat, p.lon]);
  L.polyline(latlngs, { color, weight: 3, opacity: 1, lineJoin: "round" }).addTo(trailLayer);
  // Start of the day: open triangle
  const start = latlngs[0];
  L.marker(start, {
    interactive: false,
    icon: L.divIcon({
      className: "tk-map-icon tk-start",
      iconSize: [28, 24],
      iconAnchor: [14, 14],
      html: `<svg width="28" height="24" viewBox="0 0 28 24"><path d="M14 2 L26 22 H2 Z" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/></svg>`,
    }),
  }).addTo(trailLayer);
  // Stops of 5+ minutes: open circles
  for (const s of props.stops) {
    L.circleMarker([s.lat, s.lon], { radius: 9, color, weight: 3, fill: true, fillColor: css("--paper"), fillOpacity: 1 })
      .bindTooltip(escapeHtml(t("map.stopTooltip", { from: fmt(s.arrive), to: fmt(s.leave) })))
      .addTo(trailLayer);
  }
}
const fmt = (t) => new Date(t * 1000).toLocaleTimeString(locale.value, { hour: "2-digit", minute: "2-digit" });

// Where they spend time: denser = hotter. Gradient stays in our palette (moving blue to overprint magenta).
function drawHeat() {
  if (!props.trail.length) return;
  L.heatLayer(
    props.trail.map((p) => [p.lat, p.lon, 0.6]),
    { radius: 18, blur: 20, minOpacity: 0.25, gradient: { 0.3: css("--moving"), 0.65: css("--overprint"), 1: css("--alert") } },
  ).addTo(trailLayer);
}

// Every recorded fix, with its time on hover (canvas renderer: fine for thousands of points)
const pointsRenderer = L.canvas({ padding: 0.5 });
function drawPoints() {
  const color = css("--overprint");
  for (const p of props.trail) {
    L.circleMarker([p.lat, p.lon], { renderer: pointsRenderer, radius: 4, color, weight: 1, fillColor: color, fillOpacity: 0.7 })
      .bindTooltip(escapeHtml(new Date(p.tst * 1000).toLocaleString(locale.value, { dateStyle: "medium", timeStyle: "short" })))
      .addTo(trailLayer);
  }
}

function updatePointers() {
  if (!map) return;
  const size = map.getSize();
  const m = 28; // bubble half-size + margin from the edge
  const box = { left: props.inset.left + m, top: m, right: size.x - m, bottom: size.y - props.inset.bottom - m };
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const out = [];
  for (const loc of props.people) {
    const pt = map.latLngToContainerPoint([loc.lat, loc.lon]);
    if (pt.x >= box.left && pt.x <= box.right && pt.y >= box.top && pt.y <= box.bottom) continue;
    // Clamp along the ray from the visible centre towards the person
    const dx = pt.x - cx;
    const dy = pt.y - cy;
    const t = Math.min(
      dx ? (dx > 0 ? box.right - cx : box.left - cx) / dx : Infinity,
      dy ? (dy > 0 ? box.bottom - cy : box.top - cy) / dy : Infinity,
    );
    const key = personKey(loc);
    out.push({
      key,
      name: displayName(loc),
      initials: initials(loc),
      x: cx + dx * t,
      y: cy + dy * t,
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
      driving: activityStatus(loc)?.kind === "driving",
      selected: key === props.selectedKey,
    });
  }
  pointers.value = out;
}

onMounted(() => {
  map = L.map(mapEl.value, { zoomControl: false, attributionControl: true, worldCopyJump: true }).setView([30, 10], 2);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://osm.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  addZoom();
  trailLayer = L.layerGroup().addTo(map);
  map.on("move zoom resize", updatePointers);
  map.on("click", () => emit("map-click"));
  syncMarkers();
  updatePointers();
  glideTimer = setInterval(glideMarkers, 250);
});
onBeforeUnmount(() => (clearInterval(glideTimer), map?.remove()));

watch(
  () => props.people,
  () => {
    syncMarkers();
    if (!fittedOnce && props.people.length) {
      fittedOnce = true;
      const bounds = L.latLngBounds(props.people.map((p) => [p.lat, p.lon]));
      map.fitBounds(bounds, { ...padding(), maxZoom: 15 });
    }
    updatePointers();
  },
  { deep: true },
);
watch(
  () => props.selectedKey,
  (key) => {
    syncMarkers();
    const loc = props.people.find((p) => personKey(p) === key);
    if (loc) flyToPerson(loc);
    updatePointers();
  },
);
watch(() => [props.trail, props.stops, props.layer], drawTrail);
watch(() => props.inset, updatePointers, { deep: true });
watch(locale, () => {
  addZoom();
  drawTrail();
});

defineExpose({ showEveryone });
</script>

<style scoped>
.map-wrap {
  position: absolute;
  inset: 0;
}
.map {
  position: absolute;
  inset: 0;
}
.pointer {
  position: absolute;
  z-index: 450;
  width: 40px;
  height: 40px;
  margin: -20px 0 0 -20px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.pointer__label {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--paper);
  color: var(--ink);
  font: 700 14px/16px var(--font-condensed);
  box-shadow: 0 0 0 2px var(--ink), var(--float);
}
.pointer--driving .pointer__label {
  box-shadow: 0 0 0 2px var(--moving), var(--float);
}
.pointer--selected .pointer__label {
  box-shadow: 0 0 0 3px var(--overprint), var(--float);
}
/* small arrowhead on the bubble's rim, pointing at the person */
.pointer__arrow {
  position: absolute;
  inset: 0;
}
.pointer__arrow::after {
  content: "";
  position: absolute;
  right: -9px;
  top: 50%;
  margin-top: -6px;
  border: 6px solid transparent;
  border-left: 8px solid var(--ink);
}
.pointer--driving .pointer__arrow::after {
  border-left-color: var(--moving);
}
.pointer--selected .pointer__arrow::after {
  border-left-color: var(--overprint);
}
</style>
