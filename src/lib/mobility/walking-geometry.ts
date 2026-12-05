const radians = Math.PI / 180;
const earthRadiusMeters = 6_371_008.8;

function segmentMeters(lat: number, lon: number, nextLat: number, nextLon: number) {
  const halfLat = (nextLat - lat) * radians / 2;
  const halfLon = (nextLon - lon) * radians / 2;
  const haversine = Math.sin(halfLat) ** 2 +
    Math.cos(lat * radians) * Math.cos(nextLat * radians) * Math.sin(halfLon) ** 2;
  return 2 * earthRadiusMeters * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

/** Length along the returned MOTIS v6 walking path, in meters. */
export function walkingGeometryMeters(shape: Record<string, unknown> | undefined): number | null {
  const points = shape?.points;
  const count = shape?.length;
  if (typeof points !== "string" || shape?.precision !== 6 || typeof count !== "number" ||
      !Number.isInteger(count) || count < 3 || count > 10_000 ||
      points.length < 2 * count || points.length > 14 * count) return null;

  let offset = 0;
  // Each latitude or longitude delta is a signed integer in Google's polyline encoding.
  function readDelta(encoded: string): number | null {
    let value = 0;
    for (let shift = 0; shift <= 30 && offset < encoded.length; shift += 5) {
      const chunk = encoded.charCodeAt(offset++) - 63;
      if (chunk < 0 || chunk > 63) return null;
      value += (chunk & 31) * 2 ** shift;
      if (chunk < 32) return value % 2 ? -(value + 1) / 2 : value / 2;
    }
    return null;
  }

  let lat = 0;
  let lon = 0;
  let meters = 0;
  const distinct = new Set<string>();
  for (let i = 0; i < count; i++) {
    const deltaLat = readDelta(points);
    const deltaLon = readDelta(points);
    if (deltaLat === null || deltaLon === null) return null;
    const nextLat = lat + deltaLat;
    const nextLon = lon + deltaLon;
    if (Math.abs(nextLat) > 90_000_000 || Math.abs(nextLon) > 180_000_000) return null;
    if (i > 0) meters += segmentMeters(lat / 1e6, lon / 1e6, nextLat / 1e6, nextLon / 1e6);
    if (distinct.size < 3) distinct.add(nextLat + "," + nextLon);
    lat = nextLat;
    lon = nextLon;
  }
  // Endpoint-only connectors do not establish which way a pedestrian can walk.
  return offset === points.length && distinct.size === 3 ? Math.round(meters) : null;
}
