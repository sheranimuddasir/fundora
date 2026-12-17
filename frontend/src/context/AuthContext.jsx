import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, clearSession, readSession, writeSession } from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readSession());
  const [user, setUser] = useState(() => readSession()?.user || null);
  const [ready, setReady] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const openAuthPrompt = useCallback(() => setAuthPromptOpen(true), []);
  const closeAuthPrompt = useCallback(() => setAuthPromptOpen(false), []);

  const persist = useCallback((data) => {
    const next = { token: data.token, user: data.user };
    writeSession(next);
    setSession(next);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const current = readSession();
    if (!current?.token) return null;
    try {
      const data = await api.get("/auth/me");
      const next = { token: current.token, user: data.user };
      writeSession(next);
      setSession(next);
      setUser(data.user);
      return data.user;
    } catch (error) {
      if (error?.status === 401) logout();
      return null;
    }
  }, [logout]);

  useEffect(() => {
    let cancelled = false;
    const current = readSession();
    if (!current?.token) {
      setReady(true);
      return () => {
        cancelled = true;
      };
    }
    api
      .get("/auth/me")
      .then((data) => {
        if (cancelled) return;
        const next = { token: current.token, user: data.user };
        writeSession(next);
        setSession(next);
        setUser(data.user);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status === 401) logout();
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [logout]);

  const login = useCallback(
    async (email, password) => {
      const data = await api.post("/auth/login", { email, password });
      return persist(data);
    },
    [persist]
  );

  const register = useCallback(
    async (name, email, password) => {
      const data = await api.post("/auth/register", { name, email, password });
      return persist(data);
    },
    [persist]
  );

  const becomeCreator = useCallback(async () => {
    const data = await api.post("/auth/become-creator");
    return persist(data);
  }, [persist]);

  const value = useMemo(
    () => ({
      user,
      token: session?.token || null,
      ready,
      isAuthed: Boolean(user && session?.token),
      isExplorer: user?.role === "explorer",
      isCreator: user?.role === "creator",
      isAdmin: user?.role === "admin",
      login,
      register,
      becomeCreator,
      logout,
      refreshUser,
      authPromptOpen,
      openAuthPrompt,
      closeAuthPrompt
    }),
    [user, session, ready, login, register, becomeCreator, logout, refreshUser, authPromptOpen, openAuthPrompt, closeAuthPrompt]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
