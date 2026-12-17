"use client";

import Link from "next/link";
import { Volume2, Hand, ShieldCheck, BookOpen, ArrowRight, UserPlus } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";

export default function HomePage() {
  const { assistant } = useExamAccessibility("landing");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <section className="rounded-2xl bg-slate-950 p-8 text-white shadow-xl sm:p-12">
          <div className="max-w-3xl">
            <span className="inline-block rounded-full bg-yellow-400 px-3 py-1 text-xs font-bold uppercase tracking-wide text-black">
              Assistive Examination Platform
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              HandExam AI — Independent Examinations for Blind &amp; Visually Impaired Students
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-slate-200">
              Take examinations independently using English and Amharic voice navigation, privacy-first
              hand gesture answering, or full keyboard and tactile controls.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-6 py-4 text-base font-bold text-black hover:bg-yellow-300"
              >
                <span>Sign In</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-4 text-base font-bold text-black hover:bg-emerald-300"
              >
                <UserPlus className="h-5 w-5" aria-hidden="true" />
                <span>Create Student Account</span>
              </Link>
              <button
                type="button"
                onClick={() => assistant.speakPrompt(BILINGUAL_PROMPTS.landingWelcome)}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-sky-400 px-6 py-4 text-base font-bold text-sky-300 hover:bg-sky-950"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>Listen to Assistant</span>
              </button>
              <Link
                href="/accessibility"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-white px-6 py-4 text-base font-bold text-white hover:bg-white hover:text-black"
              >
                <span>Accessibility Guide</span>
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="pillars-heading"
          className="mt-12 grid gap-6 md:grid-cols-3"
        >
          <h2 id="pillars-heading" className="sr-only">
            Core Platform Capabilities
          </h2>
          <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <Volume2 className="h-8 w-8 text-blue-700" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-bold">Bilingual Voice Assistant</h3>
            <p className="mt-2 text-slate-700">
              Navigate from landing page to examination selection in English or Amharic (`am-ET`),
              with wake-word support and `Alt+V` instant activation.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <Hand className="h-8 w-8 text-blue-700" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-bold">Gesture-Only Exam Answers</h3>
            <p className="mt-2 text-slate-700">
              In Examination Mode, spoken answers are blocked for privacy and exam integrity—answers
              are selected and confirmed via calibrated hand gestures or keyboard fallback.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <ShieldCheck className="h-8 w-8 text-blue-700" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-bold">Privacy &amp; Exam Integrity</h3>
            <p className="mt-2 text-slate-700">
              No camera footage or raw microphone audio is stored. Server-enforced timing, RBAC, and
              audit logging protect every assessment.
            </p>
          </article>
        </section>

        <section className="mt-12 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-bold">
                <BookOpen className="h-6 w-6 text-blue-700" aria-hidden="true" />
                <span>Designed for Ethiopian Schools and Blind Learners</span>
              </h2>
              <p className="mt-2 max-w-2xl text-slate-700">
                Administrators manage schools and accessibility defaults, teachers author bilingual
                or audio-supported exams, and blind students navigate independently.
              </p>
            </div>
            <Link
              href="/about"
              className="shrink-0 rounded-lg bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800"
            >
              Read Architecture &amp; Mission
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
