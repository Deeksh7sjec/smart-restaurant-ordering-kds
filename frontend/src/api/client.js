const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

export async function apiRequest(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || ('Request failed (' + res.status + ')'));
  }
  return data;
}
