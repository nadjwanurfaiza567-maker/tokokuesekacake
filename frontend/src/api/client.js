const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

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

export function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(value || 0));
}
