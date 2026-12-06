const { HttpError } = require('./errors');

function requiredText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${field} wajib diisi (maksimal ${maxLength} karakter).`, 'VALIDATION_ERROR');
  }
  return value.trim();
}

function positiveId(value, field = 'id') {
  const parsed = numeric(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new HttpError(400, `${field} harus berupa bilangan bulat positif.`, 'VALIDATION_ERROR');
  }
  return parsed;
}

function nonNegativeNumber(value, field, { integer = false } = {}) {
  const parsed = numeric(value);
  if (!Number.isFinite(parsed) || parsed < 0 || (integer && !Number.isInteger(parsed))) {
    throw new HttpError(400, `${field} harus berupa angka ${integer ? 'bulat ' : ''}nol atau lebih.`, 'VALIDATION_ERROR');
  }
  return parsed;
}

function positiveNumber(value, field, { integer = false } = {}) {
  const parsed = numeric(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || (integer && !Number.isInteger(parsed))) {
    throw new HttpError(400, `${field} harus berupa angka ${integer ? 'bulat ' : ''}lebih dari nol.`, 'VALIDATION_ERROR');
  }
  return parsed;
}

function coordinates(value, field = 'koordinat') {
  const lat = numeric(value && value.lat);
  const lng = numeric(value && value.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new HttpError(400, `${field} harus memiliki latitude -90..90 dan longitude -180..180.`, 'VALIDATION_ERROR');
  }
  return { lat, lng };
}

function polygonCoordinates(value) {
  const coordinates = value && value.type === 'Polygon' && value.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    throw new HttpError(400, 'area harus berupa GeoJSON Polygon.', 'VALIDATION_ERROR');
  }

  for (const ring of coordinates) {
    if (!Array.isArray(ring) || ring.length < 4) {
      throw new HttpError(400, 'Setiap ring polygon harus memiliki minimal empat titik.', 'VALIDATION_ERROR');
    }
    const points = ring.map((point) => {
      if (!Array.isArray(point) || point.length < 2) {
        throw new HttpError(400, 'Koordinat polygon tidak valid.', 'VALIDATION_ERROR');
      }
      const lng = numeric(point[0]);
      const lat = numeric(point[1]);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180 || !Number.isFinite(lat) || lat < -90 || lat > 90) {
        throw new HttpError(400, 'Koordinat polygon berada di luar rentang longitude/latitude.', 'VALIDATION_ERROR');
      }
      return [lng, lat];
    });
    const first = points[0];
    const last = points[points.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      throw new HttpError(400, 'Ring polygon harus tertutup (titik awal dan akhir sama).', 'VALIDATION_ERROR');
    }
  }
  return coordinates;
}

function numeric(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return Number(value);
  return NaN;
}

module.exports = {
  coordinates,
  nonNegativeNumber,
  polygonCoordinates,
  positiveId,
  positiveNumber,
  requiredText
};
