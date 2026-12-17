"use client";

import React from "react";
import { Mic, MicOff, Volume2, VolumeX, Radio, HelpCircle } from "lucide-react";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

export function VoiceStatus() {
  const {
    assistant,
    snapshot,
    enableWakeWord,
    pauseMicrophone,
    activateAssistant,
    stopSpeaking,
    repeatLast,
  } = useVoiceAssistant();

  const isWake = snapshot.micStatus === "wake_listening";
  const isCmd = snapshot.micStatus === "command_listening";
  const isExam = snapshot.context === "exam_mode";
  const lang = snapshot.assistantLanguage;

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
              isCmd
                ? "bg-emerald-400 text-black"
                : isWake
                ? "bg-sky-400 text-black"
                : "bg-slate-800 text-slate-200"
            }`}
          >
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isCmd
                ? lang === "am"
                  ? "ትዕዛዝ እየሰማ ነው"
                  : "Listening for Command"
                : isWake
                ? lang === "am"
                  ? 'ማንቂያ ንቁ ("ሄይ ሃንድ ኤግዛም")'
                  : 'Wake-Word Active ("Hey HandExam")'
                : snapshot.micStatus === "paused"
                ? lang === "am"
                  ? "ማይክሮፎን ቆሟል"
                  : "Microphone Paused"
                : lang === "am"
                ? "ማይክሮፎን ዝግ ነው"
                : "Microphone Off"}
            </span>
          </span>

          {isExam && (
            <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-black">
              {lang === "am"
                ? "የፈተና ሁኔታ፡ መልስ በእጅ ምልክት/ቁልፍ ሰሌዳ ብቻ"
                : "Exam Mode: Navigation Voice Only (Answers via Gesture/Keyboard)"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={activateAssistant}
            aria-label="Activate voice command listening (Shortcut Alt+V)"
            className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-400 px-3 py-1.5 text-xs font-extrabold text-black hover:bg-yellow-300"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === "am" ? "ረዳት አንቃ (Alt+V)" : "Speak Command (Alt+V)"}</span>
          </button>

          {isWake || isCmd ? (
            <button
              type="button"
              onClick={pauseMicrophone}
              aria-label="Mute and pause microphone"
              className="inline-flex items-center gap-1 rounded-lg border border-red-400 px-2.5 py-1.5 text-xs font-bold text-red-200 hover:bg-red-950"
            >
              <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "am" ? "አቁም" : "Mute Mic"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={enableWakeWord}
              aria-label="Enable local wake-word listening for Hey HandExam"
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400 px-2.5 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-950"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "am" ? "ማንቂያ ድምጽ አንቃ" : "Enable Wake-Word"}</span>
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
              <span>Stop</span>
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
