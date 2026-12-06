const BANGKA_BOUNDS = Object.freeze({ minLat: -3.25, maxLat: -1.45, minLng: 105.10, maxLng: 106.90 });
const MAX_DELIVERY_DISTANCE_KM = 15;

function parseGeoJson(value) {
  if (!value) return null;
  return typeof value === 'string' ? JSON.parse(value) : value;
}

function pointWkt({ lat, lng }) {
  return `POINT(${lng} ${lat})`;
}

function polygonWkt(polygon) {
  const rings = polygon.coordinates.map((ring) => `(${ring.map(([lng, lat]) => `${lng} ${lat}`).join(', ')})`);
  return `POLYGON(${rings.join(', ')})`;
}

function isInsideBangkaBounds({ lat, lng }) {
  return lat >= BANGKA_BOUNDS.minLat && lat <= BANGKA_BOUNDS.maxLat
    && lng >= BANGKA_BOUNDS.minLng && lng <= BANGKA_BOUNDS.maxLng;
}

module.exports = {
  BANGKA_BOUNDS,
  MAX_DELIVERY_DISTANCE_KM,
  isInsideBangkaBounds,
  parseGeoJson,
  pointWkt,
  polygonWkt
};
