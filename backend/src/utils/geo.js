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

module.exports = { parseGeoJson, pointWkt, polygonWkt };
