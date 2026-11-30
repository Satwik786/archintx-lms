import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import App from "../App";
import { ToastProvider } from "../components/ui";
import { AuthProvider } from "../lib/auth";

export const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
export const person = (role) => ({ id: role === "admin" ? 1 : 2, name: role === "admin" ? "Platform Admin" : "Asha Student", email: `${role}@x.com`, role, is_active: true, created_at: "2026-01-01T00:00:00Z" });

/** Signs in as `role`, mocks fetch with `routes` ({ "METHOD /path-substring": body | (opts)=>body }), mounts the app at `path`. */
export function mountAs(role, path, routes = {}) {
  sessionStorage.setItem("archintx_token", "t");
  const calls = [];
  vi.spyOn(globalThis, "fetch").mockImplementation((url, opts = {}) => {
    const method = opts.method || "GET";
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    calls.push({ method, url, body });
    if (url.includes("/auth/me")) return json(200, person(role));
    const key = Object.keys(routes).find((k) => { const [m, frag] = k.split(" "); return m === method && url.includes(frag); });
    if (!key) return json(404, { error: { code: "not_found", message: `No mock for ${method} ${url}` } });
    const r = routes[key];
    return typeof r === "function" ? r({ url, body }) : json(200, r);
  });
  render(<MemoryRouter initialEntries={[path]}><AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider></MemoryRouter>);
  return calls;
}
