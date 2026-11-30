import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setUnauthorizedHandler, tokenStore } from "./api";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);
export const homeFor = (user) => (user?.role === "admin" ? "/admin" : "/");

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(!!tokenStore.get());
  const [notice, setNotice] = useState("");

  const signOut = useCallback((message = "") => {
    tokenStore.clear();
    setUser(null);
    setNotice(message);
  }, []);

  useEffect(() => { setUnauthorizedHandler((msg) => signOut(msg)); }, [signOut]);

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.get("/auth/me").then(setUser).catch(() => tokenStore.clear()).finally(() => setBooting(false));
  }, []);

  const accept = (res) => { tokenStore.set(res.access_token); setUser(res.user); setNotice(""); return res.user; };
  const value = useMemo(() => ({
    user, booting, notice, setUser, clearNotice: () => setNotice(""),
    login: async (email, password) => accept(await api.post("/auth/login", { email, password }, { auth: false })),
    register: async (name, email, password) => accept(await api.post("/auth/register", { name, email, password }, { auth: false })),
    logout: () => signOut(""),
  }), [user, booting, notice, signOut]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
