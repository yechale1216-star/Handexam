"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Volume2, VolumeX, LogOut, Accessibility } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useSpeech } from "@/lib/speech/SpeechProvider";

export function Navbar({ dark = false }: { dark?: boolean }) {
  const { user, logout, updatePreferences } = useAuth();
  const { language, setLanguage, isSpeaking, stopSpeaking, speak } = useSpeech();
  const pathname = usePathname();
  const router = useRouter();

  const handleToggleLanguage = async () => {
    const next = language === "en" ? "am" : "en";
    setLanguage(next);
    if (user) {
      try {
        await updatePreferences({ preferred_language: next });
      } catch {
        // Ignore preference sync error if offline
      }
    }
    speak(
      next === "am"
        ? "ቋንቋ ወደ አማርኛ ተቀይሯል።"
        : "Language switched to English.",
      { lang: next }
    );
  };

  const handleLogout = () => {
    stopSpeaking();
    logout();
    router.push("/login");
  };

  const roleHome =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "teacher"
      ? "/teacher"
      : user?.role === "student"
      ? "/student"
      : "/";

  return (
    <header
      className={
        dark
          ? "border-b-2 border-yellow-400 bg-slate-950 text-white"
          : "border-b border-slate-200 bg-white text-slate-900 shadow-sm"
      }
    >
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6"
      >
        <div className="flex items-center gap-6">
          <Link
            href={user ? roleHome : "/"}
            className="flex items-center gap-2 text-lg font-bold tracking-tight"
          >
            <Accessibility
              className={dark ? "h-6 w-6 text-yellow-300" : "h-6 w-6 text-blue-700"}
              aria-hidden="true"
            />
            <span>HandExam AI</span>
          </Link>

          <div className="hidden items-center gap-4 text-sm font-medium md:flex">
            {!user && (
              <>
                <Link
                  href="/about"
                  className={pathname === "/about" ? "underline font-bold" : "hover:underline"}
                >
                  About
                </Link>
                <Link
                  href="/accessibility"
                  className={pathname === "/accessibility" ? "underline font-bold" : "hover:underline"}
                >
                  Accessibility Guide
                </Link>
              </>
            )}
            {user?.role === "admin" && (
              <>
                <Link href="/admin" className="hover:underline">Dashboard</Link>
                <Link href="/admin/users" className="hover:underline">Users & Schools</Link>
                <Link href="/admin/exams" className="hover:underline">Exams</Link>
                <Link href="/admin/settings" className="hover:underline">Settings</Link>
                <Link href="/admin/analytics" className="hover:underline">Analytics</Link>
              </>
            )}
            {user?.role === "teacher" && (
              <>
                <Link href="/teacher" className="hover:underline">Dashboard</Link>
                <Link href="/teacher/exams/new" className="hover:underline">Create Exam</Link>
              </>
            )}
            {user?.role === "student" && (
              <>
                <Link href="/student" className="hover:underline">Dashboard</Link>
                <Link href="/student/exams" className="hover:underline">Available Exams</Link>
                <Link href="/student/calibration" className="hover:underline">Gesture Calibration</Link>
                <Link href="/student/audio-test" className="hover:underline">Audio Test</Link>
                <Link href="/student/results" className="hover:underline">Results</Link>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLanguage}
            aria-label={`Switch speech and interface language. Current: ${language === "en" ? "English" : "Amharic"}`}
            className={
              dark
                ? "rounded-lg border-2 border-yellow-300 px-3 py-2 text-sm font-bold text-yellow-300 hover:bg-yellow-300 hover:text-black"
                : "rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            }
          >
            {language === "en" ? "EN / አማርኛ" : "አማርኛ / EN"}
          </button>

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              aria-label="Stop speech output"
              className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-bold text-black hover:bg-amber-300"
            >
              <VolumeX className="h-4 w-4" aria-hidden="true" />
              <span>Stop Audio</span>
            </button>
          )}

          {!isSpeaking && (
            <button
              type="button"
              onClick={() =>
                speak(
                  user
                    ? `Signed in as ${user.full_name}, role ${user.role}.`
                    : "Welcome to HandExam AI, an accessible examination platform."
                )
              }
              aria-label="Announce current user and page"
              className={
                dark
                  ? "flex items-center gap-1 rounded-lg border border-sky-400 px-3 py-2 text-sm font-semibold text-sky-300 hover:bg-sky-900/40"
                  : "flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              }
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Speak</span>
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden text-sm font-medium sm:inline">
                {user.full_name} ({user.role})
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className={
                  dark
                    ? "flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-bold text-white hover:bg-red-500"
                    : "flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-700"
                }
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
              Login
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
