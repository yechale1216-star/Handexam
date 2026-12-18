"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Volume2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";
import { getUiText } from "@/lib/speech/translations";

export default function LoginPage() {
  const { login } = useAuth();
  const { assistant, snapshot } = useExamAccessibility("login");
  const router = useRouter();
  const t = getUiText(snapshot.assistantLanguage);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      const msg = t.login.missingFields;
      setError(msg);
      assistant.speak(msg, { earcon: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      const welcomeLang = user.preferred_language || snapshot.assistantLanguage;
      const welcomeText = getUiText(welcomeLang).login.authSuccess(user.full_name);
      assistant.speak(welcomeText, { lang: welcomeLang, earcon: "confirm" });
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
        router.push(nextParam);
      } else if (user.role === "admin") router.push("/admin");
      else if (user.role === "teacher") router.push("/teacher");
      else router.push("/student");
    } catch (err: any) {
      const msg = err?.message || t.login.authFailed;
      setError(msg);
      assistant.speak(msg, { earcon: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-md">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-extrabold">{t.login.title}</h1>
            <button
              type="button"
              onClick={() => assistant.speakPrompt(BILINGUAL_PROMPTS.loginGuide)}
              aria-label={t.common.audioHelp}
              className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-100"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>{t.common.audioHelp}</span>
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600">{t.login.subtitle}</p>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-4 rounded-lg border-2 border-red-600 bg-red-50 p-3 text-sm font-semibold text-red-900"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-bold text-slate-800">
                {t.login.emailLabel}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() =>
                  assistant.speak(t.login.emailFocus, { interrupt: false })
                }
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base focus:border-blue-700"
                placeholder={t.login.emailPlaceholder}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-bold text-slate-800">
                {t.login.passwordLabel}
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() =>
                  assistant.speak(t.login.passwordFocus, { interrupt: false })
                }
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base focus:border-blue-700"
                placeholder={t.login.passwordPlaceholder}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-blue-700 px-6 py-4 text-base font-bold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? t.login.submitting : t.login.submit}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center text-sm text-slate-600">
            <p>
              {t.login.newStudent}{" "}
              <Link href="/register" className="font-bold text-blue-700 underline">
                {t.login.createAccount}
              </Link>
            </p>
            <p>
              {t.login.needHelp}{" "}
              <Link href="/accessibility" className="font-bold text-blue-700 underline">
                {t.login.readGuide}
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
