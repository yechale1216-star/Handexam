"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Volume2 } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { SPEECH_PHRASES } from "@/lib/speech/i18n";
import { getUiText } from "@/lib/speech/translations";

function SubmittedContent() {
  const sp = useSearchParams();
  const { speak, language } = useSpeech();
  const t = getUiText(language);

  const receipt = sp.get("receipt") || "HEX-SAVED";
  const answered = Number(sp.get("answered") || 0);
  const total = Number(sp.get("total") || 0);

  const message = SPEECH_PHRASES[language].submittedOk(receipt, answered, total);

  useEffect(() => {
    speak(message, { earcon: "submit" });
  }, [message, speak]);

  return (
    <div className="rounded-2xl border-2 border-emerald-400 bg-slate-900 p-8 text-center space-y-6">
      <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-400" aria-hidden="true" />
      <h1 className="text-3xl font-extrabold text-emerald-300">
        {t.submitted.title}
      </h1>
      <p className="text-lg text-slate-200">{message}</p>
      <div className="rounded-xl bg-slate-950 p-4 font-mono text-2xl font-bold text-yellow-300">
        {t.submitted.receiptLabel} {receipt}
      </div>
      <div className="flex flex-wrap justify-center gap-4 pt-2">
        <button
          type="button"
          onClick={() => speak(message)}
          className="flex items-center gap-2 rounded-xl bg-yellow-400 px-6 py-3 font-bold text-black hover:bg-yellow-300"
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
          <span>{t.submitted.repeatBtn}</span>
        </button>
        <Link
          href="/student/results"
          className="rounded-xl bg-sky-400 px-6 py-3 font-bold text-black hover:bg-sky-300"
        >
          {t.submitted.viewResults}
        </Link>
        <Link
          href="/student"
          className="rounded-xl border-2 border-white px-6 py-3 font-bold text-white hover:bg-white hover:text-black"
        >
          {t.submitted.backDash}
        </Link>
      </div>
    </div>
  );
}

export default function ExamSubmittedPage() {
  const { language } = useSpeech();
  const t = getUiText(language);

  return (
    <RoleGuard allowedRoles={["student"]}>
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar dark />
        <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
          <Suspense fallback={<p className="text-center">{t.submitted.loading}</p>}>
            <SubmittedContent />
          </Suspense>
        </main>
      </div>
    </RoleGuard>
  );
}
