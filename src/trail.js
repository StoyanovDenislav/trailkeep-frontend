// Turn a day of location points into an orienteering course: the path, and the stops
// (anywhere the person stayed within STOP_RADIUS_M for at least STOP_MIN_SECONDS).

export const STOP_RADIUS_M = 60;
export const STOP_MIN_SECONDS = 5 * 60;

export function distanceM(a, b) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** points sorted by tst → [{lat, lon, arrive, leave}] */
export function findStops(points) {
  const stops = [];
  let i = 0;
  while (i < points.length) {
    let j = i + 1;
    while (j < points.length && distanceM(points[i], points[j]) <= STOP_RADIUS_M) j++;
    const last = points[j - 1];
    if (last.tst - points[i].tst >= STOP_MIN_SECONDS) {
      const group = points.slice(i, j);
      stops.push({
        lat: group.reduce((s, p) => s + p.lat, 0) / group.length,
        lon: group.reduce((s, p) => s + p.lon, 0) / group.length,
        arrive: points[i].tst,
        leave: last.tst,
      });
      i = j;
    } else {
      i++;
    }
  }
  return stops;
}
