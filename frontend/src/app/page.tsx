"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Accessibility, Check, Mic, MicOff, Volume2, X } from "lucide-react";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { getToken } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";

export default function HomePage() {
  const router = useRouter();
  const { user, updatePreferences } = useAuth();
  const { setLanguage } = useSpeech();
  const { assistant, snapshot } = useExamAccessibility("landing");
  const { startListening, pauseMicrophone, replayWelcome } = useVoiceAssistant();
  const [showTranscript, setShowTranscript] = useState(false);

  const lang = snapshot.assistantLanguage;
  const isAm = lang === "am";

  // Speak welcome message automatically on initial landing load
  useEffect(() => {
    const timer = setTimeout(() => {
      assistant.playWelcome({ activateMicAfter: true });
    }, 200);
    return () => clearTimeout(timer);
  }, [assistant]);

  // First-interaction unlock if browser autoplay blocks automatic audio
  useEffect(() => {
    if (snapshot.welcomeStatus !== "autoplay_blocked") return;
    const unlock = () => {
      assistant.playWelcome({ force: true, activateMicAfter: true });
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [assistant, snapshot.welcomeStatus]);

  const isListening =
    snapshot.micStatus === "command_listening" ||
    snapshot.micStatus === "wake_listening";

  const handleToggleLanguage = async () => {
    const next = lang === "en" ? "am" : "en";
    setLanguage(next);
    if (user) {
      try {
        await updatePreferences({ preferred_language: next });
      } catch {
        // Ignore offline preference sync error
      }
    }
    assistant.speakPrompt(BILINGUAL_PROMPTS.languageSwitched, { lang: next });
  };

  const handleMainMicAction = () => {
    if (snapshot.welcomeStatus === "autoplay_blocked") {
      replayWelcome();
      return;
    }
    if (isListening) {
      pauseMicrophone();
    } else {
      void startListening();
    }
  };

  const primaryStatusText = snapshot.pendingNavTarget
    ? isAm
      ? "ማረጋገጫ በመጠበቅ ላይ — አዎ ወይም አይ ይበሉ"
      : "Awaiting confirmation — say Yes or No"
    : snapshot.welcomeStatus === "autoplay_blocked"
    ? isAm
      ? "ድምጽን ለመጀመር ማይክሮፎኑን ይጫኑ ወይም ማንኛውንም ቁልፍ ይንኩ"
      : "Press the microphone button or any key to start voice"
    : snapshot.userSpeaking
    ? isAm
      ? "እያዳመጥኩዎት ነው..."
      : "Hearing you..."
    : snapshot.isSpeaking
    ? isAm
      ? "በመናገር ላይ — ለማቋረጥ መናገር ይችላሉ"
      : "Speaking — speak anytime to interrupt"
    : snapshot.micStatus === "requesting_permission"
    ? isAm
      ? "የማይክሮፎን ፈቃድ በመጠየቅ ላይ..."
      : "Requesting microphone permission..."
    : snapshot.micStatus === "denied"
    ? isAm
      ? "የማይክሮፎን ፈቃድ ተከልክሏል — የቁልፍ ሰሌዳ ወይም መግቢያ ይጠቀሙ"
      : "Microphone permission denied — use keyboard or Sign In below"
    : snapshot.micStatus === "unsupported"
    ? isAm
      ? "በዚህ አሳሽ የድምጽ ግቤት አይገኝም — የቁልፍ ሰሌዳ ወይም መግቢያ ይጠቀሙ"
      : "Browser speech input unavailable — use keyboard or Sign In"
    : isListening
    ? isAm
      ? "በማዳመጥ ላይ — በነፃነት ይናገሩ"
      : "Listening — speak naturally"
    : snapshot.micStatus === "paused"
    ? isAm
      ? "ማዳመጥ ቆሟል — ለመቀጠል ማይክሮፎኑን ይጫኑ"
      : "Listening paused — press microphone to resume"
    : isAm
      ? "ዝግጁ — ለመናገር ማይክሮፎኑን ይጫኑ"
      : "Ready — press microphone to speak";

  const micButtonLabel =
    snapshot.welcomeStatus === "autoplay_blocked"
      ? isAm
        ? "የድምጽ ረዳትን እና ማይክሮፎንን አንቃ"
        : "Activate voice assistant and microphone"
      : isListening
      ? isAm
        ? "ማዳመጥ አቁም"
        : "Stop listening"
      : isAm
      ? "ማዳመጥ ጀምር"
      : "Start listening";

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-white">
      {/* Minimal Header */}
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <Accessibility className="h-6 w-6 text-yellow-300" aria-hidden="true" />
          <span className="text-lg font-extrabold tracking-tight text-white">
            HandExam AI
          </span>
        </div>

        <nav aria-label="Primary actions" className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleLanguage}
            aria-label={
              isAm
                ? "ቋንቋን ወደ እንግሊዝኛ ቀይር"
                : "Switch voice language to Amharic"
            }
            className="rounded-full border border-slate-700 px-3.5 py-1.5 text-xs font-bold text-slate-200 hover:border-yellow-300 hover:text-yellow-300"
          >
            {isAm ? "አማርኛ / EN" : "EN / አማርኛ"}
          </button>

          <Link
            href={user ? (user.role === "student" ? "/student" : `/${user.role}`) : "/login"}
            className="rounded-full border border-slate-700 px-4 py-1.5 text-xs font-bold text-slate-200 hover:border-white hover:text-white"
          >
            {user ? (isAm ? "ፖርታል" : "Portal") : isAm ? "ግባ" : "Sign In"}
          </Link>
        </nav>
      </header>

      {/* Central ChatGPT Voice-Style Interaction Area */}
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 pb-12 text-center"
      >
        <h1 className="sr-only">
          {isAm
            ? "HandExam AI የድምጽ ረዳት"
            : "HandExam AI Voice Assistant"}
        </h1>

        {/* Large Central Accessible Microphone Control */}
        <div className="relative flex items-center justify-center">
          {(isListening || snapshot.isSpeaking) && (
            <span
              aria-hidden="true"
              className={`absolute h-44 w-44 rounded-full border-2 opacity-50 transition-transform duration-300 ${
                snapshot.userSpeaking
                  ? "scale-110 border-emerald-300"
                  : snapshot.isSpeaking
                  ? "scale-105 border-yellow-300"
                  : "scale-100 border-sky-400"
              }`}
            />
          )}

          <button
            type="button"
            onClick={handleMainMicAction}
            aria-label={micButtonLabel}
            aria-pressed={isListening}
            className={`relative flex h-36 w-36 flex-col items-center justify-center gap-2 rounded-full border-4 text-sm font-extrabold shadow-2xl transition focus:outline-none focus:ring-4 focus:ring-yellow-300 ${
              isListening
                ? "border-emerald-300 bg-emerald-400 text-black hover:bg-emerald-300"
                : snapshot.isSpeaking
                ? "border-yellow-300 bg-yellow-400 text-black hover:bg-yellow-300"
                : "border-sky-400 bg-slate-900 text-white hover:bg-slate-800"
            }`}
          >
            {isListening ? (
              <Mic className="h-12 w-12" aria-hidden="true" />
            ) : snapshot.isSpeaking ? (
              <Volume2 className="h-12 w-12" aria-hidden="true" />
            ) : snapshot.micStatus === "denied" || snapshot.micStatus === "paused" ? (
              <MicOff className="h-12 w-12" aria-hidden="true" />
            ) : (
              <Mic className="h-12 w-12" aria-hidden="true" />
            )}
            <span>
              {isListening
                ? isAm
                  ? "አቁም"
                  : "Stop"
                : isAm
                ? "ተናገር"
                : "Speak"}
            </span>
          </button>
        </div>

        {/* Simple Accessible Listening / Speaking Status */}
        <p
          role="status"
          aria-live="polite"
          className="mt-8 text-xl font-bold tracking-tight text-white sm:text-2xl"
        >
          {primaryStatusText}
        </p>

        {/* Microphone Error Notice (Screen Reader Alert) */}
        {snapshot.micError && (
          <p
            role="alert"
            className="mt-4 max-w-md rounded-xl border border-red-400 bg-red-950/70 px-4 py-3 text-sm font-semibold text-red-100"
          >
            {snapshot.micError}
          </p>
        )}

        {/* Two-Step Confirmation Controls (Shown Only When Required) */}
        {snapshot.pendingNavTarget && (
          <div
            role="region"
            aria-live="assertive"
            className="mt-6 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              type="button"
              onClick={() =>
                assistant.navigation.confirmPending(router, {
                  isAuthenticated: Boolean(getToken()),
                  lang,
                  onExit: () => assistant.pauseOrMuteMicrophone(),
                })
              }
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-6 py-3 text-sm font-extrabold text-black hover:bg-emerald-300"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{isAm ? "አዎ፣ ቀጥል" : "Yes, Continue"}</span>
            </button>
            <button
              type="button"
              onClick={() => assistant.navigation.cancelPending(lang)}
              className="inline-flex items-center gap-2 rounded-full bg-red-600 px-6 py-3 text-sm font-extrabold text-white hover:bg-red-500"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{isAm ? "አይ፣ ሰርዝ" : "No, Cancel"}</span>
            </button>
          </div>
        )}

        {/* Optional Text Transcription Toggle */}
        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            aria-expanded={showTranscript}
            className="text-xs font-semibold text-slate-400 underline underline-offset-4 hover:text-slate-200"
          >
            {showTranscript
              ? isAm
                ? "ጽሑፍ ደብቅ"
                : "Hide transcript"
              : isAm
              ? "ጽሑፍ አሳይ"
              : "Show transcript"}
          </button>

          {showTranscript && (
            <div
              aria-live="polite"
              className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-left text-sm text-slate-200 space-y-2"
            >
              {snapshot.lastTranscript && (
                <p>
                  <span className="font-bold text-emerald-300">
                    {isAm ? "እርስዎ፡ " : "You: "}
                  </span>
                  {snapshot.lastTranscript}
                </p>
              )}
              <p>
                <span className="font-bold text-yellow-300">
                  {isAm ? "ረዳት፡ " : "Assistant: "}
                </span>
                {snapshot.lastSpoken ||
                  (isAm
                    ? "ሰላም! ወደ HandExam AI እንኳን በደህና መጡ። እንዴት ልርዳዎት?"
                    : "Hello! Welcome to HandExam AI. I'm here to help you. What would you like to do today?")}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
