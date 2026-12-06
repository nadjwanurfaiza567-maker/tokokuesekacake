const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const API_ORIGIN = new URL(API_URL, window.location.origin).origin;
export const BANGKA_BOUNDS = Object.freeze({ minLat: -3.25, maxLat: -1.45, minLng: 105.10, maxLng: 106.90 });

export function isInsideBangkaBounds(point) {
  return point.lat >= BANGKA_BOUNDS.minLat && point.lat <= BANGKA_BOUNDS.maxLat
    && point.lng >= BANGKA_BOUNDS.minLng && point.lng <= BANGKA_BOUNDS.maxLng;
}

export async function api(path, options = {}) {
  const { token, ...requestOptions } = options;
  const headers = { 'Content-Type': 'application/json', ...(requestOptions.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_URL}${path}`, {
    ...requestOptions,
    headers,
    body: requestOptions.body === undefined ? undefined : JSON.stringify(requestOptions.body)
  });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload && payload.error ? payload.error.message : 'Permintaan gagal. Coba lagi.');
    error.status = response.status;
    error.code = payload && payload.error ? payload.error.code : 'REQUEST_FAILED';
    throw error;
  }
  return payload ? payload.data : null;
}

export async function uploadFile(path, file, { token, field = 'file' } = {}) {
  const form = new FormData();
  form.append(field, file);
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(`${API_URL}${path}`, { method: 'POST', headers, body: form });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload && payload.error ? payload.error.message : 'Upload gagal. Coba lagi.');
    error.status = response.status;
    error.code = payload && payload.error ? payload.error.code : 'UPLOAD_FAILED';
    throw error;
  }
  return payload ? payload.data : null;
}

export async function apiForm(path, form, { token, method = 'POST' } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(`${API_URL}${path}`, { method, headers, body: form });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload && payload.error ? payload.error.message : 'Permintaan gagal. Coba lagi.');
    error.status = response.status;
    error.code = payload && payload.error ? payload.error.code : 'REQUEST_FAILED';
    throw error;
  }
  return payload ? payload.data : null;
}

export async function loadPrivateImage(path, token) {
  const imageUrl = path.startsWith('/uploads/') ? `${API_ORIGIN}${path}` : `${API_URL}${path}`;
  const response = await fetch(imageUrl, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload && payload.error ? payload.error.message : 'Bukti pembayaran tidak dapat dimuat.');
  }
  return URL.createObjectURL(await response.blob());
}

export function assetUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const image = value.trim();
  if (/\.svg(?:[?#]|$)/i.test(image)) return null;
  if (image.startsWith('blob:') || /^data:image\/(?:jpeg|png|webp);/i.test(image)) return image;
  if (image.startsWith('/uploads/')) return `${API_ORIGIN}${image}`;
  try {
    const url = new URL(image, API_ORIGIN);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(value || 0));
}
