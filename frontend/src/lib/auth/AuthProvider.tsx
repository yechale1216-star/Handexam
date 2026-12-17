"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getToken, setToken } from "@/lib/api";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { LangCode } from "@/lib/speech/i18n";

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: "admin" | "teacher" | "student";
  school_id?: number | null;
  class_group?: string | null;
  preferred_language: LangCode;
  speech_rate: number;
  audio_volume: number;
  high_contrast: boolean;
  is_active: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updatePreferences: (prefs: Partial<Pick<AuthUser, "preferred_language" | "speech_rate" | "audio_volume" | "high_contrast">>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const { setLanguage, setRate, setVolume } = useSpeech();

  const applyUserPrefs = useCallback(
    (u: AuthUser) => {
      setLanguage((u.preferred_language as LangCode) || "en");
      setRate(u.speech_rate || 1.0);
      setVolume(u.audio_volume ?? 1.0);
    },
    [setLanguage, setRate, setVolume]
  );

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<AuthUser>("/api/auth/me");
      setUser(me);
      applyUserPrefs(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyUserPrefs]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ access_token: string; user: AuthUser }>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        }
      );
      setToken(res.access_token);
      setUser(res.user);
      applyUserPrefs(res.user);
      return res.user;
    },
    [applyUserPrefs]
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const updatePreferences = useCallback(
    async (
      prefs: Partial<
        Pick<
          AuthUser,
          "preferred_language" | "speech_rate" | "audio_volume" | "high_contrast"
        >
      >
    ) => {
      const updated = await apiFetch<AuthUser>("/api/auth/me/preferences", {
        method: "PATCH",
        body: JSON.stringify(prefs),
      });
      setUser(updated);
      applyUserPrefs(updated);
    },
    [applyUserPrefs]
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, refreshUser, updatePreferences }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
