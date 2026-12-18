"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  Accessibility,
  ArrowRight,
  BookOpen,
  Check,
  HelpCircle,
  Mic,
  MicOff,
  PlayCircle,
  Radio,
  RotateCcw,
  ShieldCheck,
  UserPlus,
  Volume2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { getToken } from "@/lib/api";
import { getUiText } from "@/lib/speech/translations";
import { BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";

export default function HomePage() {
  const router = useRouter();
  const { assistant, snapshot } = useExamAccessibility("landing");
  const { startListening, pauseMicrophone, replayWelcome } = useVoiceAssistant();
  const lang = snapshot.assistantLanguage;
  const isAm = lang === "am";
  const t = getUiText(lang);

  // Automatic welcome experience on initial landing load
  useEffect(() => {
    const timer = setTimeout(() => {
      assistant.playWelcome({ activateMicAfter: true });
    }, 200);
    return () => clearTimeout(timer);
  }, [assistant]);

  // First-interaction unlock fallback if browser autoplay blocks automatic TTS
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

  const welcomeStatusText =
    snapshot.welcomeStatus === "speaking"
      ? isAm
        ? "የእንኳን ደህና መጡ መልዕክት በመነበብ ላይ"
        : "Speaking Welcome Message"
      : snapshot.welcomeStatus === "autoplay_blocked"
      ? isAm
        ? "የአሳሽ ራስ-ሰር ድምጽ ታግዷል — ድምጽ ለመጀመር ማንኛውንም ቁልፍ ይጫኑ"
        : "Audio Ready — Press Any Key or Click Activate Voice"
      : snapshot.welcomeStatus === "completed"
      ? isAm
        ? "የእንኳን ደህና መጡ መልዕክት ተጠናቋል"
        : "Welcome Completed"
      : isAm
      ? "ዝግጁ"
      : "Initializing Welcome";

  const assistantStatusText = snapshot.pendingNavTarget
    ? isAm
      ? "ማረጋገጫ በመጠበቅ ላይ (አዎ ወይም አይ ይበሉ)"
      : "Awaiting Confirmation (Say Yes or No)"
    : snapshot.userSpeaking
    ? isAm
      ? "ድምጽዎ እየተሰማ ነው (ማቋረጥ ይችላሉ)"
      : "Hearing You (Barge-In Ready)"
    : snapshot.isSpeaking
    ? isAm
      ? "ረዳቱ እየተናገረ ነው (ለመናገር ይጀምሩ)"
      : "Speaking (Speak Anytime to Interrupt)"
    : isListening
    ? isAm
      ? "ቀጥታ ውይይት ንቁ — በነፃነት ይናገሩ"
      : "Live Conversation Active — Speak Naturally"
    : isAm
      ? "ዝግጁ (ቁልፍ ሰሌዳ እና ድምጽ)"
      : "Ready (Voice & Keyboard)";

  const micStatusText =
    snapshot.micStatus === "command_listening"
      ? isAm
        ? "ንቁ — በማዳመጥ ላይ"
        : "Active — Listening for Commands"
      : snapshot.micStatus === "requesting_permission"
      ? isAm
        ? "የማይክሮፎን ፈቃድ በመጠየቅ ላይ..."
        : "Requesting Microphone Permission..."
      : snapshot.micStatus === "denied"
      ? isAm
        ? "የማይክሮፎን ፈቃድ ተከልክሏል"
        : "Permission Denied (Keyboard Active)"
      : snapshot.micStatus === "unsupported"
      ? isAm
        ? "የድምጽ ማወቂያ አይደገፍም"
        : "Browser Speech Input Unavailable"
      : snapshot.micStatus === "paused"
      ? isAm
        ? "ቆሟል"
        : "Paused"
      : isAm
      ? "ጠፍቷል"
      : "Off";

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar dark />
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {/* Voice-First Hero & Accessible Controls */}
        <section
          aria-labelledby="welcome-heading"
          className="rounded-2xl border-2 border-yellow-400 bg-slate-900 p-6 shadow-xl sm:p-10"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-yellow-400 text-black">
                <Accessibility className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-yellow-300">
                  {t.home.badge}
                </p>
                <p className="text-lg font-extrabold text-white">HandExam AI</p>
              </div>
            </div>

            {/* Live Status Badges */}
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-400 bg-sky-950 px-3 py-1.5 text-sky-200"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isAm ? "እንኳን ደህና መጡ፡" : "Welcome:"} {welcomeStatusText}
                </span>
              </span>
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-yellow-400 bg-yellow-950 px-3 py-1.5 text-yellow-200"
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isAm ? "ረዳት፡" : "Assistant:"} {assistantStatusText}
                </span>
              </span>
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${
                  isListening
                    ? "bg-emerald-400 text-black"
                    : snapshot.micStatus === "denied"
                    ? "bg-red-500 text-white"
                    : "border border-slate-600 bg-slate-800 text-slate-200"
                }`}
              >
                {isListening ? (
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isAm ? "ማይክሮፎን፡" : "Microphone:"} {micStatusText}
                </span>
              </span>
            </div>
          </div>

          <h1
            id="welcome-heading"
            className="mt-6 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            {t.home.title}
          </h1>
          <p className="mt-3 max-w-3xl text-lg leading-relaxed text-slate-200">
            {t.home.subtitle}
          </p>

          {/* Autoplay Blocked First-Interaction Banner */}
          {snapshot.welcomeStatus === "autoplay_blocked" && (
            <div
              role="region"
              aria-live="assertive"
              className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-amber-300 bg-amber-950/80 p-4"
            >
              <div>
                <p className="font-extrabold text-amber-200">
                  {isAm
                    ? "ድምጽን ለማስጀመር ከታች ያለውን ቁልፍ ይጫኑ ወይም ማንኛውንም ቁልፍ ይንኩ።"
                    : "Press any key or select Activate Voice & Microphone to start spoken guidance and enable microphone access."}
                </p>
                <p className="mt-1 text-sm text-amber-100">
                  {isAm
                    ? "አሳሾች ድምጽና ማይክሮፎን ከመጀመሩ በፊት የመጀመሪያ ንክኪ ይጠይቃሉ።"
                    : "Browsers require one initial interaction before automatic speech and microphone listening can begin."}
                </p>
              </div>
              <button
                type="button"
                onClick={replayWelcome}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-3 font-extrabold text-black hover:bg-amber-200"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>
                  {isAm ? "ድምጽ እና ማይክሮፎን አንቃ" : "Activate Voice & Microphone"}
                </span>
              </button>
            </div>
          )}

          {/* Pending Voice Confirmation Banner */}
          {snapshot.pendingNavTarget && (
            <div
              role="region"
              aria-live="assertive"
              className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-emerald-400 bg-emerald-950/80 p-4"
            >
              <p className="text-lg font-extrabold text-emerald-200">
                {snapshot.lastSpoken}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    assistant.navigation.confirmPending(router, {
                      isAuthenticated: Boolean(getToken()),
                      lang,
                      onExit: () => assistant.pauseOrMuteMicrophone(),
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-extrabold text-black hover:bg-emerald-300"
                >
                  <Check className="h-5 w-5" aria-hidden="true" />
                  <span>{isAm ? "አዎ፣ ቀጥል" : "Yes, Continue"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => assistant.navigation.cancelPending(lang)}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 font-extrabold text-white hover:bg-red-500"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                  <span>{isAm ? "አይ፣ ሰርዝ" : "No, Cancel"}</span>
                </button>
              </div>
            </div>
          )}

          {/* Microphone Error / Denial Notice */}
          {snapshot.micError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border-2 border-red-400 bg-red-950/80 p-4 text-sm font-semibold text-red-100"
            >
              {snapshot.micError}
            </div>
          )}

          {/* Primary Voice Control Buttons */}
          <div className="mt-6 flex flex-wrap gap-3" role="group" aria-label="Voice Assistant Controls">
            {isListening ? (
              <button
                type="button"
                onClick={pauseMicrophone}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3.5 text-base font-extrabold text-white hover:bg-red-500"
              >
                <MicOff className="h-5 w-5" aria-hidden="true" />
                <span>{isAm ? "ማዳመጥ አቁም" : "Stop Listening"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startListening()}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3.5 text-base font-extrabold text-black hover:bg-emerald-300"
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
                <span>{isAm ? "ማዳመጥ ጀምር" : "Start Listening"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={replayWelcome}
              className="inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-5 py-3.5 text-base font-extrabold text-black hover:bg-yellow-300"
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              <span>{isAm ? "እንኳን ደህና መጡን ድገም" : "Repeat Welcome"}</span>
            </button>

            <button
              type="button"
              onClick={() => assistant.speakPrompt(BILINGUAL_PROMPTS.landingInstructions)}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-sky-400 px-5 py-3.5 text-base font-extrabold text-sky-200 hover:bg-sky-950"
            >
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
              <span>{isAm ? "እርዳታ / መመሪያ" : "Help & Instructions"}</span>
            </button>
          </div>

          {/* Primary Accessible Task Actions (Voice + Keyboard Equivalent) */}
          <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-700 pt-6">
            <button
              type="button"
              onClick={() => assistant.navigation.requestStartExamination(lang)}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-6 py-4 text-base font-extrabold text-black hover:bg-sky-300"
            >
              <PlayCircle className="h-5 w-5" aria-hidden="true" />
              <span>{isAm ? "ፈተና ጀምር" : "Start Examination"}</span>
            </button>

            <button
              type="button"
              onClick={() => assistant.navigation.requestPractice(lang)}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-emerald-400 px-6 py-4 text-base font-extrabold text-emerald-200 hover:bg-emerald-950"
            >
              <span>{isAm ? "ልምምድ ጀምር" : "Practice Mode"}</span>
            </button>

            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-white px-5 py-4 text-base font-bold text-white hover:bg-white hover:text-black"
            >
              <span>{t.home.signInBtn}</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>

            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-500 px-5 py-4 text-base font-bold text-slate-200 hover:border-white hover:text-white"
            >
              <UserPlus className="h-5 w-5" aria-hidden="true" />
              <span>{t.home.registerBtn}</span>
            </Link>
          </div>

          {/* Last Spoken / Heard Transcript */}
          {(snapshot.lastSpoken || snapshot.lastTranscript) && (
            <div
              aria-live="polite"
              className="mt-5 grid gap-3 rounded-xl bg-slate-950 p-4 text-sm sm:grid-cols-2"
            >
              <div>
                <p className="text-xs font-bold uppercase text-yellow-300">
                  {isAm ? "የረዳቱ መልዕክት" : "Assistant Message"}
                </p>
                <p className="mt-1 text-slate-200">{snapshot.lastSpoken || "—"}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase text-emerald-300">
                  {isAm ? "መጨረሻ የተሰማ ትዕዛዝ" : "Last Recognized Speech"}
                </p>
                <p className="mt-1 text-slate-200">{snapshot.lastTranscript || "—"}</p>
              </div>
            </div>
          )}
        </section>

        {/* Supported Spoken Commands Reference */}
        <section
          aria-labelledby="commands-heading"
          className="grid gap-6 md:grid-cols-2"
        >
          <article className="rounded-2xl border-2 border-slate-700 bg-slate-900 p-6">
            <h2 id="commands-heading" className="text-xl font-extrabold text-yellow-300">
              {isAm ? "ተፈጥሯዊ የውይይት ምሳሌዎች" : "Speak Naturally — No Button Presses Needed"}
            </h2>
            <ul className="mt-4 space-y-2 text-slate-200">
              <li>
                <strong className="text-white">&ldquo;I want to take my exam.&rdquo;</strong> —{" "}
                {isAm ? "ወደ ፈተና ክፍል ይወስዳል (በማረጋገጫ)" : "Confirms and opens your examinations"}
              </li>
              <li>
                <strong className="text-white">&ldquo;What examinations are available?&rdquo;</strong> —{" "}
                {isAm ? "ያሉትን ፈተናዎች ይዘረዝራል" : "Reads assigned or available examinations"}
              </li>
              <li>
                <strong className="text-white">&ldquo;Practice&rdquo;</strong> —{" "}
                {isAm ? "የድምጽ ልምምድ ፈተና ይከፍታል" : "Opens interactive voice-guided practice mode"}
              </li>
              <li>
                <strong className="text-white">&ldquo;Hear instructions&rdquo;</strong> /{" "}
                <strong className="text-white">&ldquo;Help&rdquo;</strong> —{" "}
                {isAm ? "የአጠቃቀም መመሪያን ያነባል" : "Speaks natural platform guidance"}
              </li>
              <li>
                <strong className="text-white">&ldquo;Go back&rdquo; / &ldquo;Exit&rdquo;</strong> —{" "}
                {isAm ? "ወደ ቀዳሚው ገጽ ይመለሳል ወይም ይወጣል" : "Returns to previous page or exits safely"}
              </li>
            </ul>
          </article>

          <article className="rounded-2xl border-2 border-slate-700 bg-slate-900 p-6">
            <h2 className="text-xl font-extrabold text-sky-300">
              {isAm ? "የፈተና ሁኔታ ቀጥታ ውይይት" : "Live Examination Assistance (Integrity Protected)"}
            </h2>
            <ul className="mt-4 space-y-2 text-slate-200">
              <li>
                <strong className="text-white">&ldquo;Please repeat the question.&rdquo;</strong> /{" "}
                <strong className="text-white">&ldquo;Repeat options&rdquo;</strong>
              </li>
              <li>
                <strong className="text-white">&ldquo;I didn&apos;t understand option C.&rdquo;</strong> —{" "}
                {isAm ? "ምርጫ ሐን በዝግታ በግልጽ ያነባል (መልስ ሳይሰጥ)" : "Re-reads option C slowly without giving answer hints"}
              </li>
              <li>
                <strong className="text-white">&ldquo;Select option B&rdquo;</strong> →{" "}
                <strong className="text-white">&ldquo;Confirm answer&rdquo;</strong>
              </li>
              <li>
                <strong className="text-white">&ldquo;Let&apos;s move to the next question.&rdquo;</strong> /{" "}
                <strong className="text-white">&ldquo;Previous question&rdquo;</strong>
              </li>
              <li>
                <strong className="text-white">&ldquo;Submit examination&rdquo;</strong> —{" "}
                {isAm ? "ያለ ግልጽ ማረጋገጫ በፍጹም አይልክም" : "Always requires explicit confirmation"}
              </li>
            </ul>
          </article>
        </section>

        {/* Core Capabilities */}
        <section aria-labelledby="pillars-heading" className="grid gap-6 md:grid-cols-3">
          <h2 id="pillars-heading" className="sr-only">
            {t.home.pillarsHeading}
          </h2>
          <article className="rounded-xl border border-slate-700 bg-slate-900 p-6">
            <Volume2 className="h-8 w-8 text-yellow-300" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-bold text-white">{t.home.pillar1Title}</h3>
            <p className="mt-2 text-slate-300">{t.home.pillar1Desc}</p>
          </article>

          <article className="rounded-xl border border-slate-700 bg-slate-900 p-6">
            <ShieldCheck className="h-8 w-8 text-sky-300" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-bold text-white">{t.home.pillar3Title}</h3>
            <p className="mt-2 text-slate-300">{t.home.pillar3Desc}</p>
          </article>

          <article className="rounded-xl border border-slate-700 bg-slate-900 p-6">
            <BookOpen className="h-8 w-8 text-emerald-300" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-bold text-white">{t.home.missionTitle}</h3>
            <p className="mt-2 text-slate-300">{t.home.missionDesc}</p>
          </article>
        </section>
      </main>
    </div>
  );
}
