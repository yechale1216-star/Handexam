"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Volume2, VolumeX, LogOut, Accessibility } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { getUiText } from "@/lib/speech/translations";

export function Navbar({ dark = false }: { dark?: boolean }) {
  const { user, logout, updatePreferences } = useAuth();
  const { language, setLanguage, isSpeaking, stopSpeaking, speak } = useSpeech();
  const pathname = usePathname();
  const router = useRouter();
  const t = getUiText(language);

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
                  {t.nav.about}
                </Link>
                <Link
                  href="/accessibility"
                  className={pathname === "/accessibility" ? "underline font-bold" : "hover:underline"}
                >
                  {t.nav.accessibilityGuide}
                </Link>
              </>
            )}
            {user?.role === "admin" && (
              <>
                <Link href="/admin" className="hover:underline">{t.nav.dashboard}</Link>
                <Link href="/admin/users" className="hover:underline">{t.nav.usersAndSchools}</Link>
                <Link href="/admin/exams" className="hover:underline">{t.nav.exams}</Link>
                <Link href="/admin/settings" className="hover:underline">{t.nav.settings}</Link>
                <Link href="/admin/analytics" className="hover:underline">{t.nav.analytics}</Link>
              </>
            )}
            {user?.role === "teacher" && (
              <>
                <Link href="/teacher" className="hover:underline">{t.nav.dashboard}</Link>
                <Link href="/teacher/exams/new" className="hover:underline">{t.nav.createExam}</Link>
              </>
            )}
            {user?.role === "student" && (
              <>
                <Link href="/student" className="hover:underline">{t.nav.dashboard}</Link>
                <Link href="/student/exams" className="hover:underline">{t.nav.availableExams}</Link>
                <Link href="/student/calibration" className="hover:underline">{t.nav.gestureCalibration}</Link>
                <Link href="/student/audio-test" className="hover:underline">{t.nav.audioTest}</Link>
                <Link href="/student/results" className="hover:underline">{t.nav.results}</Link>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLanguage}
            aria-label={t.common.languageToggleAria}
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
              aria-label={t.common.stopAudio}
              className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-bold text-black hover:bg-amber-300"
            >
              <VolumeX className="h-4 w-4" aria-hidden="true" />
              <span>{t.common.stopAudio}</span>
            </button>
          )}

          {!isSpeaking && (
            <button
              type="button"
              onClick={() =>
                speak(
                  user
                    ? t.common.signedInSpeak(user.full_name, user.role)
                    : t.common.guestSpeak
                )
              }
              aria-label={t.common.speak}
              className={
                dark
                  ? "flex items-center gap-1 rounded-lg border border-sky-400 px-3 py-2 text-sm font-semibold text-sky-300 hover:bg-sky-900/40"
                  : "flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              }
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t.common.speak}</span>
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden text-sm font-medium sm:inline">
                {user.full_name} ({t.common.roleLabel(user.role)})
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
                <span>{t.common.signOut}</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
              {t.common.login}
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
