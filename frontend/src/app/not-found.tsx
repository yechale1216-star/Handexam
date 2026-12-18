"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { useSpeech } from "@/lib/speech/SpeechProvider";

export default function NotFoundPage() {
  const { language } = useSpeech();
  const isAm = language === "am";

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar dark />
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center space-y-6">
        <h1 className="text-3xl font-extrabold text-yellow-300">
          {isAm ? "ገጹ አልተገኘም (404)" : "Page Not Found (404)"}
        </h1>
        <p className="text-slate-200">
          {isAm
            ? "የፈለጉት ገጽ አልተገኘም። ወደ HandExam AI መነሻ ገጽ መመለስ ይችላሉ።"
            : "The page you requested could not be found. Return to the HandExam AI home page."}
        </p>
        <Link
          href="/"
          className="inline-block rounded-xl bg-yellow-400 px-6 py-3 font-extrabold text-black hover:bg-yellow-300"
        >
          {isAm ? "ወደ መነሻ ገጽ ተመለስ" : "Return Home"}
        </Link>
      </main>
    </div>
  );
}
