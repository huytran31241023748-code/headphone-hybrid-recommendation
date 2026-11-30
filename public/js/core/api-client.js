export class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
export async function apiRequest(endpoint, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api${endpoint}`, {
    method, credentials: 'same-origin', signal,
    headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new ApiError(response.status, payload.error?.code || 'REQUEST_FAILED', payload.error?.message || 'Không tải được dữ liệu.');
  return payload;
}
