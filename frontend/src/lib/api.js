const BASE = import.meta.env.VITE_API_URL || "";
const KEY = "archintx_token";

// The access token lives in sessionStorage: it is cleared when the tab closes and is
// never written to the URL or to long-lived storage. Tokens are short-lived (60 min).
export const tokenStore = {
  get: () => sessionStorage.getItem(KEY),
  set: (t) => sessionStorage.setItem(KEY, t),
  clear: () => sessionStorage.removeItem(KEY),
};

export class ApiError extends Error {
  constructor(status, code, message, fields = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

function qs(params) {
  const p = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.set(k, v);
  });
  const s = p.toString();
  return s ? `?${s}` : "";
}

export async function request(method, path, { body, params, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}/api${path}${qs(params)}`, {
      method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "network", "Can't reach the server. Check your connection and try again.");
  }
  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON error body */ }

  if (!res.ok) {
    const err = data?.error || {};
    if (res.status === 401 && auth && token) {
      onUnauthorized("Your session expired. Sign in again to continue.");
    }
    throw new ApiError(res.status, err.code || "error", err.message || `Request failed (${res.status}).`, err.fields || {});
  }
  return data;
}

export const api = {
  get: (path, params) => request("GET", path, { params }),
  post: (path, body, opts) => request("POST", path, { body: body ?? {}, ...opts }),
  put: (path, body) => request("PUT", path, { body }),
  del: (path) => request("DELETE", path),
};
