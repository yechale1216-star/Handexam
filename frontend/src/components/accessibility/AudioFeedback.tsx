"use client";

import React from "react";
import { Volume2 } from "lucide-react";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

export function AudioFeedback() {
  const { snapshot, repeatLast } = useVoiceAssistant();

  if (!snapshot.lastSpoken) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 rounded-xl border border-sky-500/50 bg-slate-900 px-4 py-2.5 text-sm text-sky-100"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Volume2 className="h-4 w-4 shrink-0 text-yellow-300" aria-hidden="true" />
        <p className="truncate">{snapshot.lastSpoken}</p>
      </div>
      <button
        type="button"
        onClick={repeatLast}
        className="shrink-0 rounded border border-sky-400 px-2.5 py-1 text-xs font-bold text-sky-200 hover:bg-sky-900"
      >
        {snapshot.assistantLanguage === "am" ? "ድገም" : "Repeat"}
      </button>
    </div>
  );
}
