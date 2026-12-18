"use client";

import React, { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { apiFetch } from "@/lib/api";
import { getUiText } from "@/lib/speech/translations";

export default function StudentResultsPage() {
  const { assistant, snapshot } = useExamAccessibility("results");
  const t = getUiText(snapshot.assistantLanguage);
  const [results, setResults] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<any[]>("/api/student/results")
      .then(setResults)
      .catch((e) => setErr(e.message));
  }, []);

  const readDetailedResult = async (attemptId: number) => {
    setErr(null);
    try {
      const res = await apiFetch<any>(`/api/student/results/${attemptId}`);
      setDetail(res);
      const summary = t.results.spokenSummary(
        res.exam_title,
        res.total_score,
        res.max_score,
        res.percentage
      );
      const qs = res.questions
        .map((q: any) =>
          q.question_type === "mcq"
            ? t.results.spokenMcq(q.order_index, q.selected_option, q.is_correct, q.correct_option)
            : t.results.spokenWritten(
                q.order_index,
                q.points_awarded,
                q.max_points,
                q.teacher_feedback
              )
        )
        .join(" ");
      assistant.speak(`${summary} ${qs}`);
    } catch (e: any) {
      setErr(e.message);
      assistant.speak(e.message, { earcon: "error" });
    }
  };

  return (
    <RoleGuard allowedRoles={["student"]}>
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar dark />
        <main id="main-content" className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
          <h1 className="text-3xl font-extrabold text-yellow-300">{t.results.title}</h1>

          {err && (
            <div role="alert" className="rounded-xl border-2 border-amber-400 bg-amber-950 p-4 font-bold text-amber-200">
              {err}
            </div>
          )}

          <div className="space-y-4">
            {results.length === 0 ? (
              <div className="rounded-2xl border-2 border-slate-700 bg-slate-900 p-8 text-center text-slate-300">
                {t.results.empty}
              </div>
            ) : (
              results.map((r) => (
                <article
                  key={r.attempt_id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-purple-400 bg-slate-900 p-6"
                >
                  <div>
                    <h2 className="text-xl font-bold">{r.exam_title}</h2>
                    <p className="mt-1 text-sm text-slate-300">
                      {t.results.receipt}{" "}
                      <span className="font-mono text-yellow-300">{r.receipt_code}</span> |{" "}
                      {t.results.submitted} {new Date(r.submitted_at).toLocaleString()}
                    </p>
                    <p className="mt-2 text-lg font-bold text-emerald-300">
                      {r.results_published
                        ? t.results.score(r.total_score, r.max_score, r.percentage)
                        : t.results.awaiting}
                    </p>
                  </div>
                  {r.results_published && (
                    <button
                      type="button"
                      onClick={() => readDetailedResult(r.attempt_id)}
                      className="flex items-center gap-2 rounded-xl bg-yellow-400 px-5 py-3 font-bold text-black hover:bg-yellow-300"
                    >
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                      <span>{t.results.listenFull}</span>
                    </button>
                  )}
                </article>
              ))
            )}
          </div>

          {detail && (
            <section className="rounded-2xl border-2 border-emerald-400 bg-slate-900 p-6 space-y-4">
              <h2 className="text-2xl font-extrabold text-emerald-300">
                {detail.exam_title} — {detail.total_score} / {detail.max_score} ({detail.percentage}%)
              </h2>
              <div className="space-y-3">
                {detail.questions.map((q: any) => (
                  <div key={q.question_id} className="rounded-xl bg-slate-950 p-4">
                    <p className="font-bold">
                      Q{q.order_index}. {q.prompt_text}
                    </p>
                    {q.question_type === "mcq" ? (
                      <p className="mt-1 text-sm">
                        {t.results.yourAnswer}{" "}
                        <strong>{q.selected_option || t.results.none}</strong> | {t.results.correct}{" "}
                        <strong>{q.correct_option}</strong> |{" "}
                        <span className={q.is_correct ? "text-emerald-400" : "text-red-400"}>
                          {q.points_awarded} / {q.max_points} {t.results.ptsUnit}
                        </span>
                      </p>
                    ) : (
                      <div className="mt-1 text-sm">
                        <p>
                          {t.results.yourResponse} {q.written_response || t.results.none}
                        </p>
                        <p className="text-emerald-300">
                          {t.results.points} {q.points_awarded} / {q.max_points}
                        </p>
                        {q.teacher_feedback && (
                          <p className="mt-1 text-yellow-300">
                            {t.results.teacherFeedback} {q.teacher_feedback}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </RoleGuard>
  );
}
