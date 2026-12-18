"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Mic, MicOff, Volume2, VolumeX, Radio, HelpCircle } from "lucide-react";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

export function VoiceStatus() {
  const pathname = usePathname();
  const {
    assistant,
    snapshot,
    startListening,
    pauseMicrophone,
    activateAssistant,
    stopSpeaking,
    repeatLast,
  } = useVoiceAssistant();

  // Keep landing page completely minimal (ChatGPT Voice style)
  if (pathname === "/") return null;

  const isWake = snapshot.micStatus === "wake_listening";
  const isCmd = snapshot.micStatus === "command_listening";
  const isReq = snapshot.micStatus === "requesting_permission";
  const isDenied = snapshot.micStatus === "denied";
  const isUnsupported = snapshot.micStatus === "unsupported";
  const isExam = snapshot.context === "exam_mode" || snapshot.context === "practice";
  const lang = snapshot.assistantLanguage;

  const micLabel = isCmd
    ? lang === "am"
      ? "ትዕዛዝ እየሰማ ነው"
      : "Listening for Command"
    : isReq
    ? lang === "am"
      ? "የማይክሮፎን ፈቃድ በመጠየቅ ላይ"
      : "Requesting Microphone Permission"
    : isWake
    ? lang === "am"
      ? 'ማንቂያ ንቁ ("ሄይ ሃንድ ኤግዛም")'
      : 'Wake-Word Active ("Hey HandExam")'
    : isDenied
    ? lang === "am"
      ? "የማይክሮፎን ፈቃድ ተከልክሏል"
      : "Microphone Permission Denied"
    : isUnsupported
    ? lang === "am"
      ? "የድምጽ ማወቂያ በዚህ አሳሽ አይደገፍም"
      : "Speech Recognition Unavailable (Keyboard Ready)"
    : snapshot.micStatus === "paused"
    ? lang === "am"
      ? "ማይክሮፎን ቆሟል"
      : "Microphone Paused"
    : lang === "am"
    ? "ማይክሮፎን ዝግ ነው"
    : "Microphone Off";

  return (
    <section
      aria-label="HandExam Voice Assistant Controls"
      className="border-b border-yellow-500/40 bg-slate-950 text-white"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold ${
              snapshot.userSpeaking
                ? "bg-sky-300 text-black"
                : isCmd
                ? "bg-emerald-400 text-black"
                : isWake || isReq
                ? "bg-sky-400 text-black"
                : isDenied
                ? "bg-red-500 text-white"
                : "bg-slate-800 text-slate-200"
            }`}
          >
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {snapshot.userSpeaking
                ? lang === "am"
                  ? "ድምጽዎ እየተሰማ ነው..."
                  : "Speaking Detected..."
                : micLabel}
            </span>
          </span>

          {snapshot.liveConnectionState === "live" && (
            <span className="rounded-full border border-emerald-400 bg-emerald-950 px-2.5 py-0.5 text-xs font-bold text-emerald-200">
              {lang === "am" ? "ቀጥታ ውይይት ንቁ" : "Live Voice AI"}
            </span>
          )}
          {snapshot.liveConnectionState === "reconnecting" && (
            <span className="rounded-full border border-amber-400 bg-amber-950 px-2.5 py-0.5 text-xs font-bold text-amber-200">
              {lang === "am" ? "በመገናኘት ላይ..." : "Reconnecting..."}
            </span>
          )}

          {isExam && (
            <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-black">
              {lang === "am"
                ? "የፈተና ሁኔታ፡ ድምጽ፣ የእጅ ምልክት እና ቁልፍ ሰሌዳ ንቁ"
                : "Exam Mode: Voice, Gesture & Keyboard Active"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={activateAssistant}
            aria-label="Activate single voice command listening (Shortcut Alt+V)"
            className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-400 px-3 py-1.5 text-xs font-extrabold text-black hover:bg-yellow-300"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === "am" ? "ረዳት አንቃ (Alt+V)" : "Speak Command (Alt+V)"}</span>
          </button>

          {isWake || isCmd ? (
            <button
              type="button"
              onClick={pauseMicrophone}
              aria-label="Stop listening and mute microphone"
              className="inline-flex items-center gap-1 rounded-lg border border-red-400 px-2.5 py-1.5 text-xs font-bold text-red-200 hover:bg-red-950"
            >
              <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "am" ? "ማዳመጥ አቁም" : "Stop Listening"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startListening()}
              aria-label="Start continuous voice command listening"
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400 px-2.5 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-950"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "am" ? "ማዳመጥ ጀምር" : "Start Listening"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => assistant.speakContextHelp()}
            aria-label="Hear page instructions and available voice commands"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-600 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === "am" ? "መመሪያ" : "Page Help"}</span>
          </button>

          {snapshot.isSpeaking ? (
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-300 px-2.5 py-1.5 text-xs font-bold text-black"
            >
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "am" ? "አቁም" : "Stop"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={repeatLast}
              aria-label="Repeat last spoken announcement"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "am" ? "ድገም" : "Repeat"}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
