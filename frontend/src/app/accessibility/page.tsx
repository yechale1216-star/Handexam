"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { getUiText } from "@/lib/speech/translations";

export default function AccessibilityPage() {
  const { language } = useSpeech();
  const t = getUiText(language);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar dark />
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold text-yellow-300">
          {t.accessibility.title}
        </h1>
        <p className="mt-4 text-lg text-slate-200">{t.accessibility.intro}</p>

        <section className="mt-8 rounded-xl border-2 border-yellow-400 bg-slate-900 p-6">
          <h2 className="text-2xl font-bold text-yellow-300">{t.accessibility.gestureTitle}</h2>
          <ul className="mt-4 space-y-2 text-base">
            {t.accessibility.gestures.map(([name, desc]) => (
              <li key={name}>
                <strong>{name}</strong> {desc}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-sky-300">{t.accessibility.gestureNote}</p>
        </section>

        <section className="mt-8 rounded-xl border-2 border-sky-400 bg-slate-900 p-6">
          <h2 className="text-2xl font-bold text-sky-300">{t.accessibility.keyboardTitle}</h2>
          <ul className="mt-4 grid gap-2 text-base sm:grid-cols-2">
            {t.accessibility.shortcuts.map(([key, desc]) => (
              <li key={key}>
                <kbd className="rounded bg-slate-800 px-2 py-1 font-mono text-yellow-300">
                  {key}
                </kbd>{" "}
                {desc}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8">
          <Link
            href="/login"
            className="inline-block rounded-xl bg-yellow-400 px-6 py-4 font-bold text-black hover:bg-yellow-300"
          >
            {t.accessibility.goLogin}
          </Link>
        </div>
      </main>
    </div>
  );
}
