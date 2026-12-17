"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Volume2, PlayCircle, Check, X } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { InterpretedCommand } from "@/services/voice/CommandInterpreter";
import { apiFetch } from "@/lib/api";

export default function StudentExamsListPage() {
  const router = useRouter();
  const [exams, setExams] = useState<any[]>([]);
  const [pendingExam, setPendingExam] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const selectableTitles = useMemo(
    () =>
      exams
        .filter((e) => e.availability === "available" || e.availability === "in_progress")
        .map((e) => e.title),
    [exams]
  );

  const handleVoiceCommand = useCallback(
    (cmd: InterpretedCommand): boolean => {
      if (cmd.type === "SELECT_EXAM_BY_NAME" && cmd.examQuery) {
        const match = exams.find(
          (e) =>
            e.title === cmd.examQuery &&
            (e.availability === "available" || e.availability === "in_progress")
        );
        if (match) {
          setPendingExam(match);
          return true;
        }
      }
      if (cmd.type === "CONFIRM_ACTION" && pendingExam) {
        router.push(`/student/exams/${pendingExam.id}`);
        return true;
      }
      if (cmd.type === "CANCEL_ACTION" && pendingExam) {
        setPendingExam(null);
        return true;
      }
      return false;
    },
    [exams, pendingExam, router]
  );

  const { assistant, snapshot } = useExamAccessibility(
    "exam_select",
    handleVoiceCommand,
    { availableExamTitles: selectableTitles }
  );

  useEffect(() => {
    if (pendingExam) {
      assistant.speak(
        snapshot.assistantLanguage === "am"
          ? `${pendingExam.title} መርጠዋል። ፈተናውን መጀመር ይፈልጋሉ? አዎ ወይም ጀምር ይበሉ።`
          : `You selected ${pendingExam.title}. Would you like to begin? Say yes to begin, or no to cancel.`,
        { earcon: "select" }
      );
    }
  }, [assistant, pendingExam, snapshot.assistantLanguage]);

  useEffect(() => {
    apiFetch<any[]>("/api/student/exams")
      .then(setExams)
      .catch((e) => setErr(e.message));
  }, []);

  const readExamsAloud = () => {
    if (exams.length === 0) {
      assistant.speak("You have no assigned examinations right now.");
      return;
    }
    const available = exams.filter(
      (e) => e.availability === "available" || e.availability === "in_progress"
    );
    if (available.length > 0) {
      const names = available.map((e) => e.title).join(", ");
      assistant.speak(
        snapshot.assistantLanguage === "am"
          ? `ዝግጁ የሆኑ ፈተናዎች፡ ${names}። የትኛውን ፈተና መውሰድ ይፈልጋሉ?`
          : `Available examinations are ${names}. Which examination would you like to take?`
      );
    } else {
      assistant.speak("All assigned examinations are already completed or closed.");
    }
  };

  return (
    <RoleGuard allowedRoles={["student"]}>
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar dark />
        <main id="main-content" className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-extrabold text-yellow-300">Available Examinations</h1>
            <button
              type="button"
              onClick={readExamsAloud}
              className="flex items-center gap-2 rounded-xl bg-yellow-400 px-5 py-3 font-bold text-black hover:bg-yellow-300"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              <span>Read Exam List Aloud</span>
            </button>
          </div>

          {pendingExam && (
            <section
              role="region"
              aria-live="assertive"
              className="rounded-2xl border-2 border-yellow-300 bg-yellow-950/70 p-6 space-y-4"
            >
              <h2 className="text-xl font-extrabold text-yellow-200">
                Confirm Examination Start: {pendingExam.title}
              </h2>
              <p className="text-slate-200">
                Duration: {pendingExam.duration_minutes} minutes | Questions:{" "}
                {pendingExam.question_count} | Question Language:{" "}
                {pendingExam.language.toUpperCase()}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => router.push(`/student/exams/${pendingExam.id}`)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-extrabold text-black hover:bg-emerald-400"
                >
                  <Check className="h-5 w-5" aria-hidden="true" />
                  <span>Begin Examination</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingExam(null)}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 font-extrabold text-white hover:bg-red-500"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                  <span>Cancel</span>
                </button>
              </div>
            </section>
          )}

          {err && (
            <div role="alert" className="rounded-xl border-2 border-red-400 bg-red-950 p-4 font-bold text-red-200">
              {err}
            </div>
          )}

          <div className="space-y-4">
            {exams.length === 0 ? (
              <div className="rounded-2xl border-2 border-slate-700 bg-slate-900 p-8 text-center text-slate-300">
                No examinations are currently assigned to you.
              </div>
            ) : (
              exams.map((ex) => (
                <article
                  key={ex.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-sky-400 bg-slate-900 p-6 sm:flex-row sm:items-center"
                >
                  <div>
                    <h2 className="text-2xl font-bold text-white">{ex.title}</h2>
                    {ex.description && <p className="mt-1 text-slate-300">{ex.description}</p>}
                    <p className="mt-2 text-sm font-semibold text-sky-300">
                      {ex.question_count} Questions | {ex.duration_minutes} Minutes | Language:{" "}
                      {ex.language.toUpperCase()} | Status: {ex.availability.toUpperCase()}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {(ex.availability === "available" || ex.availability === "in_progress") && (
                      <button
                        type="button"
                        onClick={() => setPendingExam(ex)}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-4 text-lg font-extrabold text-black hover:bg-emerald-400"
                      >
                        <PlayCircle className="h-6 w-6" aria-hidden="true" />
                        <span>
                          {ex.availability === "in_progress" ? "Resume Exam" : "Select Exam"}
                        </span>
                      </button>
                    )}
                    {ex.availability === "completed" && (
                      <button
                        type="button"
                        onClick={() => router.push("/student/results")}
                        className="inline-block rounded-xl border-2 border-yellow-300 px-5 py-3 font-bold text-yellow-300 hover:bg-yellow-300 hover:text-black"
                      >
                        Completed — View Results
                      </button>
                    )}
                    {ex.availability === "upcoming" && (
                      <span className="inline-block rounded-xl bg-slate-800 px-4 py-3 font-bold text-slate-300">
                        Opens Later
                      </span>
                    )}
                    {ex.availability === "closed" && (
                      <span className="inline-block rounded-xl bg-slate-800 px-4 py-3 font-bold text-red-300">
                        Window Closed
                      </span>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </main>
      </div>
    </RoleGuard>
  );
}
