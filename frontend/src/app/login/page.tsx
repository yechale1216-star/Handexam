"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Volume2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";

export default function LoginPage() {
  const { login } = useAuth();
  const { assistant, snapshot } = useExamAccessibility("login");
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      const msg =
        snapshot.assistantLanguage === "am"
          ? "እባክዎ የኢሜይል መለያዎን እና የይለፍ ቃልዎን ያስገቡ።"
          : "Please enter both your email address and password.";
      setError(msg);
      assistant.speak(msg, { earcon: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      assistant.speak(
        snapshot.assistantLanguage === "am"
          ? `በተሳካ ሁኔታ ገብተዋል ${user.full_name}።`
          : `Authentication successful. Welcome ${user.full_name}.`,
        { earcon: "confirm" }
      );
      if (user.role === "admin") router.push("/admin");
      else if (user.role === "teacher") router.push("/teacher");
      else router.push("/student");
    } catch (err: any) {
      const msg = err?.message || "Sign in failed. Please check your credentials.";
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
            <h1 className="text-2xl font-extrabold">Sign In</h1>
            <button
              type="button"
              onClick={() => assistant.speakPrompt(BILINGUAL_PROMPTS.loginGuide)}
              aria-label="Read sign in instructions aloud"
              className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-100"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>Audio Help</span>
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Access your Administrator, Teacher, or Student workspace.
          </p>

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
                Student / User Email ID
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
                  assistant.speak(
                    snapshot.assistantLanguage === "am"
                      ? "የኢሜይል መለያ መጻፊያ ሳጥን።"
                      : "Student email ID field. Type your registered email address.",
                    { interrupt: false }
                  )
                }
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base focus:border-blue-700"
                placeholder="name@school.edu"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-bold text-slate-800">
                Password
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
                  assistant.speak(
                    snapshot.assistantLanguage === "am"
                      ? "የይለፍ ቃል መጻፊያ ሳጥን። የይለፍ ቃል በድምጽ አይነበብም።"
                      : "Password entry field. For privacy, passwords are never spoken aloud.",
                    { interrupt: false }
                  )
                }
                className="mt-1 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-base focus:border-blue-700"
                placeholder="Enter your password"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-blue-700 px-6 py-4 text-base font-bold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center text-sm text-slate-600">
            <p>
              New student?{" "}
              <Link href="/register" className="font-bold text-blue-700 underline">
                Create Student Account
              </Link>
            </p>
            <p>
              Need keyboard or gesture help?{" "}
              <Link href="/accessibility" className="font-bold text-blue-700 underline">
                Read Accessibility Guide
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
