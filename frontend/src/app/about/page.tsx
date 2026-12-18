"use client";

import Link from "next/link";
import { GraduationCap, Eye, Sparkles, Volume2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { getUiText } from "@/lib/speech/translations";

export default function AboutPage() {
  const { language, speak } = useSpeech();
  const t = getUiText(language);

  const readAboutAloud = () => {
    const full = `${t.about.title}. ${t.about.intro} ${t.about.developedByTitle}: ${t.about.developedBySubtitle}. ${t.about.developedByBody} ${t.about.visionTitle}: ${t.about.visionBody} ${t.about.tagline}`;
    speak(full, { lang: language });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar dark />
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
        <section className="rounded-2xl border-2 border-yellow-400 bg-slate-900 p-8 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-yellow-300 sm:text-4xl">
                {t.about.title}
              </h1>
              <p className="mt-4 text-lg leading-relaxed text-slate-100">
                {t.about.intro}
              </p>
            </div>
            <button
              type="button"
              onClick={readAboutAloud}
              className="inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-5 py-3 text-sm font-extrabold text-black hover:bg-yellow-300"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              <span>{t.about.listenAbout}</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl border-2 border-sky-400 bg-slate-900 p-8 space-y-3">
          <div className="flex items-center gap-3 text-sky-300">
            <GraduationCap className="h-7 w-7 shrink-0" aria-hidden="true" />
            <h2 className="text-2xl font-extrabold">{t.about.developedByTitle}</h2>
          </div>
          <h3 className="text-xl font-bold text-white">{t.about.developedBySubtitle}</h3>
          <p className="text-base leading-relaxed text-slate-200">
            {t.about.developedByBody}
          </p>
        </section>

        <section className="rounded-2xl border-2 border-emerald-400 bg-slate-900 p-8 space-y-4">
          <div className="flex items-center gap-3 text-emerald-300">
            <Eye className="h-7 w-7 shrink-0" aria-hidden="true" />
            <h2 className="text-2xl font-extrabold">{t.about.visionTitle}</h2>
          </div>
          <p className="text-lg leading-relaxed text-slate-100">
            {t.about.visionBody}
          </p>
          <p className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 border border-emerald-400 px-4 py-2 text-sm font-extrabold text-emerald-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{t.about.tagline}</span>
          </p>
        </section>

        <div className="space-y-6 rounded-2xl border border-slate-700 bg-slate-900 p-6">
          <section>
            <h2 className="text-xl font-bold text-yellow-300">{t.about.sec1Title}</h2>
            <p className="mt-2 text-slate-200">{t.about.sec1Body}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-sky-300">{t.about.sec2Title}</h2>
            <p className="mt-2 text-slate-200">{t.about.sec2Body}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-emerald-300">{t.about.sec3Title}</h2>
            <p className="mt-2 text-slate-200">{t.about.sec3Body}</p>
          </section>
        </div>

        <div className="flex flex-wrap gap-4">
          <Link
            href="/login"
            className="inline-block rounded-xl bg-yellow-400 px-6 py-3 font-extrabold text-black hover:bg-yellow-300"
          >
            {t.about.proceedLogin}
          </Link>
          <Link
            href="/"
            className="inline-block rounded-xl border-2 border-white px-6 py-3 font-bold text-white hover:bg-white hover:text-black"
          >
            {t.nav.dashboard}
          </Link>
        </div>
      </main>
    </div>
  );
}
