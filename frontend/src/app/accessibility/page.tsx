"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export default function AccessibilityPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar dark />
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold text-yellow-300">
          Accessibility &amp; Input Alternatives Guide
        </h1>
        <p className="mt-4 text-lg text-slate-200">
          Every workflow in HandExam AI is designed for screen readers (NVDA, JAWS, VoiceOver),
          full keyboard operation, spoken voice guidance, and optional camera hand gestures. No
          visual CAPTCHA or vision-only instruction is ever required.
        </p>

        <section className="mt-8 rounded-xl border-2 border-yellow-400 bg-slate-900 p-6">
          <h2 className="text-2xl font-bold text-yellow-300">Default Hand Gesture Vocabulary</h2>
          <ul className="mt-4 space-y-2 text-base">
            <li><strong>One Finger (Index):</strong> Select Option A</li>
            <li><strong>Two Fingers:</strong> Select Option B</li>
            <li><strong>Three Fingers:</strong> Select Option C</li>
            <li><strong>Four Fingers:</strong> Select Option D</li>
            <li><strong>Open Palm (Five Fingers):</strong> Confirm selected answer</li>
            <li><strong>Closed Fist:</strong> Cancel or change current selection</li>
          </ul>
          <p className="mt-4 text-sm text-sky-300">
            Students can customize and test any gesture mapping before an exam in Gesture
            Calibration.
          </p>
        </section>

        <section className="mt-8 rounded-xl border-2 border-sky-400 bg-slate-900 p-6">
          <h2 className="text-2xl font-bold text-sky-300">
            Keyboard &amp; Tactile Exam Shortcuts
          </h2>
          <ul className="mt-4 grid gap-2 text-base sm:grid-cols-2">
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">A / 1</kbd> Select Option A</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">B / 2</kbd> Select Option B</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">C / 3</kbd> Select Option C</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">D / 4</kbd> Select Option D</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">Enter</kbd> Confirm pending selection</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">Esc / Backspace</kbd> Cancel selection</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">R</kbd> Repeat current question aloud</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">T</kbd> Announce remaining time</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">N / Right Arrow</kbd> Next question</li>
            <li><kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">P / Left Arrow</kbd> Previous question</li>
          </ul>
        </section>

        <div className="mt-8">
          <Link
            href="/login"
            className="inline-block rounded-xl bg-yellow-400 px-6 py-4 font-bold text-black hover:bg-yellow-300"
          >
            Go to Login
          </Link>
        </div>
      </main>
    </div>
  );
}
