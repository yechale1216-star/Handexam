"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Volume2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { apiFetch, setToken } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";
import { getUiText } from "@/lib/speech/translations";

export default function StudentRegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const { assistant, snapshot } = useExamAccessibility("register");
  const t = getUiText(snapshot.assistantLanguage);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [classGroup, setClassGroup] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "am">(
    snapshot.assistantLanguage
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPreferredLanguage(snapshot.assistantLanguage);
  }, [snapshot.assistantLanguage]);

  useEffect(() => {
    assistant.speakPrompt(BILINGUAL_PROMPTS.registerGuide);
  }, [assistant]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      const msg = t.register.validationError;
      setError(msg);
      assistant.speak(msg, { earcon: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ access_token: string; user: any }>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            password,
            class_group: classGroup.trim() || null,
            school_code: schoolCode.trim() || null,
            preferred_language: preferredLanguage,
          }),
        }
      );
      setToken(res.access_token);
      assistant.setAssistantLanguage(preferredLanguage);
      await refreshUser();
      assistant.speak(
        getUiText(preferredLanguage).register.createdSuccess(res.user.full_name),
        { lang: preferredLanguage, earcon: "confirm" }
      );
      router.push("/student");
    } catch (err: any) {
      const msg = err?.message || t.register.failed;
      setError(msg);
      assistant.speak(msg, { earcon: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-lg px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-extrabold">{t.register.title}</h1>
            <button
              type="button"
              onClick={() => assistant.speakPrompt(BILINGUAL_PROMPTS.registerGuide)}
              className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-100"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>{t.common.audioHelp}</span>
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600">{t.register.subtitle}</p>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-4 rounded-lg border-2 border-red-600 bg-red-50 p-3 text-sm font-semibold text-red-900"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="reg-lang" className="block text-sm font-bold text-slate-800">
                {t.register.langLabel}
              </label>
              <select
                id="reg-lang"
                value={preferredLanguage}
                onChange={(e) => {
                  const val = e.target.value as "en" | "am";
                  setPreferredLanguage(val);
                  assistant.setAssistantLanguage(val);
                }}
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base"
              >
                <option value="en">English</option>
                <option value="am">አማርኛ (Amharic)</option>
              </select>
            </div>

            <div>
              <label htmlFor="reg-name" className="block text-sm font-bold text-slate-800">
                {t.register.fullNameLabel}
              </label>
              <input
                id="reg-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onFocus={() =>
                  assistant.speak(t.register.fullNameFocus, {
                    interrupt: false,
                  })
                }
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base"
                placeholder={t.register.fullNamePlaceholder}
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-bold text-slate-800">
                {t.register.emailLabel}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() =>
                  assistant.speak(t.register.emailFocus, { interrupt: false })
                }
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base"
                placeholder="student@school.edu"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-class" className="block text-sm font-bold text-slate-800">
                  {t.register.classGroupLabel}
                </label>
                <input
                  id="reg-class"
                  value={classGroup}
                  onChange={(e) => setClassGroup(e.target.value)}
                  className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base"
                  placeholder="Grade 10-A"
                />
              </div>
              <div>
                <label htmlFor="reg-school" className="block text-sm font-bold text-slate-800">
                  {t.register.schoolCodeLabel}
                </label>
                <input
                  id="reg-school"
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base"
                  placeholder="ADDIS-01"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-pass" className="block text-sm font-bold text-slate-800">
                {t.register.passwordLabel}
              </label>
              <input
                id="reg-pass"
                type="password"
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() =>
                  assistant.speak(t.register.passwordFocus, { interrupt: false })
                }
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-blue-700 px-6 py-4 text-base font-bold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? t.register.submitting : t.register.submit}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t.register.alreadyRegistered}{" "}
            <Link href="/login" className="font-bold text-blue-700 underline">
              {t.common.signIn}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
