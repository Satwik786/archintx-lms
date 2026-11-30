import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, setUnauthorizedHandler, tokenStore } from "../lib/api";

const reply = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

beforeEach(() => { sessionStorage.clear(); });
afterEach(() => vi.restoreAllMocks());

describe("api client", () => {
  it("sends the bearer token and query params", async () => {
    tokenStore.set("tok123");
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(() => reply(200, { ok: 1 }));
    await api.get("/courses", { q: "py", level: "", page: 2 });
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe("/api/courses?q=py&page=2");
    expect(opts.headers.Authorization).toBe("Bearer tok123");
  });

  it("turns validation errors into ApiError with field messages", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => reply(422, { error: { code: "validation_error", message: "Fix fields", fields: { email: "bad email" } } }));
    await expect(api.post("/auth/register", {}, { auth: false })).rejects.toMatchObject({ status: 422, fields: { email: "bad email" } });
  });

  it("calls the session-expiry handler on 401 for authenticated requests", async () => {
    tokenStore.set("old");
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.spyOn(globalThis, "fetch").mockImplementation(() => reply(401, { error: { code: "unauthorized", message: "expired" } }));
    await expect(api.get("/me/progress")).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledWith(expect.stringMatching(/session expired/i));
  });

  it("does not trigger session expiry for a failed login", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.spyOn(globalThis, "fetch").mockImplementation(() => reply(401, { error: { code: "invalid_credentials", message: "Incorrect email or password." } }));
    await expect(api.post("/auth/login", {}, { auth: false })).rejects.toMatchObject({ code: "invalid_credentials" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("reports network failures clearly", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fail"));
    await expect(api.get("/courses")).rejects.toMatchObject({ code: "network" });
  });
});
