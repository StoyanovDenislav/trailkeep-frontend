// Smooth markers: between fixes, a moving person's dot carries on along their heading at their last
// speed, briefly, so it glides instead of jumping. Honest by design: only while clearly moving, at
// most MAX_AHEAD_S past the last real fix, the real spot once the fix is STALE_S old, never in an
// SOS. The Android app (MarkerPrediction.kt) uses the same rules.
export const MIN_KMH = 8; // below this, GPS headings are too noisy to follow
export const MAX_AHEAD_S = 45;
export const STALE_S = 180;
const EARTH_M = 6371000;
const RAD = Math.PI / 180;

export function predict(loc, now = Date.now() / 1000) {
  const age = now - loc.tst;
  const kmh = loc.vel ?? 0;
  if (loc.sos || kmh < MIN_KMH || age <= 0 || age >= STALE_S) return [loc.lat, loc.lon];
  const metres = (kmh / 3.6) * Math.min(age, MAX_AHEAD_S);
  const b = (loc.cog ?? 0) * RAD;
  return [
    loc.lat + (metres * Math.cos(b)) / EARTH_M / RAD,
    loc.lon + (metres * Math.sin(b)) / (EARTH_M * Math.cos(loc.lat * RAD)) / RAD,
  ];
}

// One animation step from where the dot is drawn towards where it should be.
export const glide = ([lat, lon], [toLat, toLon], step = 0.35) => [lat + (toLat - lat) * step, lon + (toLon - lon) * step];
