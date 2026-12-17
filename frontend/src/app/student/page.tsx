"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Volume2, Hand, ClipboardList, Award } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";
import { InterpretedCommand } from "@/services/voice/CommandInterpreter";
import { apiFetch } from "@/lib/api";

export default function StudentDashboardPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [exams, setExams] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);

  const availableCount = exams.filter(
    (e) => e.availability === "available" || e.availability === "in_progress"
  ).length;

  const handleVoiceCommand = useCallback(
    (cmd: InterpretedCommand): boolean => {
      if (cmd.type === "READ_INSTRUCTIONS") {
        return false; // handled via fallback or explicit prompt below
      }
      if (cmd.type === "LOGOUT") {
        logout();
        router.push("/login");
        return true;
      }
      return false;
    },
    [logout, router]
  );

  const { assistant, snapshot } = useExamAccessibility("dashboard", handleVoiceCommand);

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>("/api/student/exams"),
      apiFetch<any>("/api/student/gesture-profile"),
    ])
      .then(([ex, prof]) => {
        setExams(ex);
        setProfile(prof);
      })
      .catch(() => {});
  }, []);

  const speakSummary = () => {
    const welcome =
      snapshot.assistantLanguage === "am"
        ? BILINGUAL_PROMPTS.dashboardWelcome.am
        : BILINGUAL_PROMPTS.dashboardWelcome.en;
    const status =
      snapshot.assistantLanguage === "am"
        ? ` ${availableCount} ዝግጁ ፈተናዎች አሉ። የእጅ ምልክት ማስተካከያ ${
            profile?.is_calibrated ? "ተጠናቋል" : "ገና አልተጠናቀቀም"
          }።`
        : ` You have ${availableCount} available examinations. Gesture calibration is ${
            profile?.is_calibrated ? "completed" : "recommended before starting"
          }.`;
    assistant.speak(`${welcome}${status}`);
  };

  return (
    <RoleGuard allowedRoles={["student"]}>
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar dark />
        <main id="main-content" className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-yellow-400 bg-slate-900 p-6">
            <div>
              <h1 className="text-3xl font-extrabold text-yellow-300">
                Student Accessible Portal
              </h1>
              <p className="mt-1 text-lg text-slate-200">
                Welcome, {user?.full_name} {user?.class_group ? `(${user.class_group})` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={speakSummary}
              className="flex items-center gap-2 rounded-xl bg-yellow-400 px-6 py-4 text-base font-bold text-black hover:bg-yellow-300"
            >
              <Volume2 className="h-6 w-6" aria-hidden="true" />
              <span>Read Dashboard Aloud</span>
            </button>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <Link
              href="/student/exams"
              className="flex flex-col justify-between rounded-2xl border-2 border-sky-400 bg-slate-900 p-6 hover:bg-slate-800"
            >
              <div>
                <ClipboardList className="h-9 w-9 text-sky-300" aria-hidden="true" />
                <h2 className="mt-4 text-2xl font-bold text-white">Available Examinations</h2>
                <p className="mt-2 text-slate-300">
                  {availableCount} active examination{availableCount === 1 ? "" : "s"} ready to
                  start or resume.
                </p>
              </div>
              <span className="mt-4 font-bold text-sky-300">Open Examinations →</span>
            </Link>

            <Link
              href="/student/calibration"
              className="flex flex-col justify-between rounded-2xl border-2 border-emerald-400 bg-slate-900 p-6 hover:bg-slate-800"
            >
              <div>
                <Hand className="h-9 w-9 text-emerald-300" aria-hidden="true" />
                <h2 className="mt-4 text-2xl font-bold text-white">Gesture Calibration</h2>
                <p className="mt-2 text-slate-300">
                  Status:{" "}
                  <strong className={profile?.is_calibrated ? "text-emerald-300" : "text-amber-300"}>
                    {profile?.is_calibrated ? "Calibrated" : "Calibration Recommended"}
                  </strong>
                  . Practice answer and navigation gestures with spoken positioning feedback.
                </p>
              </div>
              <span className="mt-4 font-bold text-emerald-300">Calibrate Gestures →</span>
            </Link>

            <Link
              href="/student/audio-test"
              className="flex flex-col justify-between rounded-2xl border-2 border-yellow-400 bg-slate-900 p-6 hover:bg-slate-800"
            >
              <div>
                <Volume2 className="h-9 w-9 text-yellow-300" aria-hidden="true" />
                <h2 className="mt-4 text-2xl font-bold text-white">Audio &amp; Input Device Test</h2>
                <p className="mt-2 text-slate-300">
                  Adjust speech speed, volume, English/Amharic voice, and test wake-word or
                  keyboard controls.
                </p>
              </div>
              <span className="mt-4 font-bold text-yellow-300">Open Audio Test →</span>
            </Link>

            <Link
              href="/student/results"
              className="flex flex-col justify-between rounded-2xl border-2 border-purple-400 bg-slate-900 p-6 hover:bg-slate-800"
            >
              <div>
                <Award className="h-9 w-9 text-purple-300" aria-hidden="true" />
                <h2 className="mt-4 text-2xl font-bold text-white">Exam History &amp; Results</h2>
                <p className="mt-2 text-slate-300">
                  Listen to your submitted receipts, published grades, and teacher feedback.
                </p>
              </div>
              <span className="mt-4 font-bold text-purple-300">Open Results →</span>
            </Link>
          </div>
        </main>
      </div>
    </RoleGuard>
  );
}
