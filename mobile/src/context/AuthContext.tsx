import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  apiFetch,
  type AuthUser,
  type LoginResponse,
  type RegisterPayload,
} from "../lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function persistSession(token: string, user: AuthUser): Promise<void> {
  await AsyncStorage.multiSet([
    [TOKEN_STORAGE_KEY, token],
    [USER_STORAGE_KEY, JSON.stringify(user)],
  ]);
}

async function clearStoredSession(): Promise<void> {
  await AsyncStorage.multiRemove([TOKEN_STORAGE_KEY, USER_STORAGE_KEY]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const applySession = useCallback(async (sessionToken: string, sessionUser: AuthUser) => {
    setToken(sessionToken);
    setUser(sessionUser);
    await persistSession(sessionToken, sessionUser);
  }, []);

  // Restore the persisted session and validate it against GET /auth/me on startup.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const storedToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
        if (storedToken) {
          const me = await apiFetch<{ user: AuthUser }>("/auth/me", { token: storedToken });
          if (!cancelled) {
            setToken(storedToken);
            setUser(me.user);
            await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(me.user));
          }
        }
      } catch {
        await clearStoredSession();
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const data = await apiFetch<LoginResponse>("/auth/login", {
        method: "POST",
        token: null,
        body: { email: email.trim().toLowerCase(), password },
      });
      await applySession(data.token, data.user);
      return data.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthUser> => {
      const data = await apiFetch<LoginResponse>("/auth/register", {
        method: "POST",
        token: null,
        body: { ...payload, email: payload.email.trim().toLowerCase() },
      });
      await applySession(data.token, data.user);
      return data.user;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    setUser(null);
    setToken(null);
    await clearStoredSession();
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser> => {
    const currentToken = token ?? (await AsyncStorage.getItem(TOKEN_STORAGE_KEY));
    if (!currentToken) throw new Error("No active session.");
    const me = await apiFetch<{ user: AuthUser }>("/auth/me", { token: currentToken });
    setUser(me.user);
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(me.user));
    return me.user;
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
