"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold">About HandExam AI</h1>
        <p className="mt-4 text-lg text-slate-700">
          HandExam AI is an assistive examination technology platform created to empower blind and
          visually impaired students in Ethiopia and worldwide to take school examinations
          independently, privately, and accurately without requiring a human scribe.
        </p>

        <div className="mt-8 space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <section>
            <h2 className="text-xl font-bold">Privacy-First Computer Vision</h2>
            <p className="mt-2 text-slate-700">
              Camera frames are processed transiently in memory using MediaPipe hand landmarks and
              OpenCV. Raw video or photographs are never saved to disk or database storage. Only
              non-identifying geometric calibration thresholds and confirmed examination answers are
              persisted.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold">Never Auto-Submitting on Uncertainty</h2>
            <p className="mt-2 text-slate-700">
              HandExam AI enforces gesture confidence thresholds and consecutive-frame stability
              before recognizing an option, followed by an explicit spoken two-step confirmation.
              If a gesture is ambiguous, the student is asked to repeat or use keyboard/tactile
              alternatives.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold">Multilingual Modular Speech</h2>
            <p className="mt-2 text-slate-700">
              The modular speech architecture supports English and Amharic (`am-ET`) voice prompts,
              adjustable speed and volume, and Web Audio acoustic earcons for instant tactile-audio
              confirmation.
            </p>
          </section>
        </div>

        <div className="mt-8">
          <Link
            href="/login"
            className="inline-block rounded-lg bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800"
          >
            Proceed to Login
          </Link>
        </div>
      </main>
    </div>
  );
}
