const API = import.meta.env.VITE_API_URL || 'http://localhost:7000/api';
export const token = () => localStorage.getItem('smartbank_token');
export async function api(path: string, method = 'GET', body?: object) {
  const response = await fetch(`${API}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: `Bearer ${token()}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
