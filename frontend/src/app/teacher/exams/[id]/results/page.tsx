"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, TEACHER_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function TeacherResultsPage() {
  const params = useParams<{ id: string }>();
  const examId = params.id;

  const [data, setData] = useState<any>(null);
  const [gradeInputs, setGradeInputs] = useState<Record<number, { points: number; feedback: string }>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<any>(`/api/teacher/exams/${examId}/submissions`);
      setData(res);
      const init: Record<number, { points: number; feedback: string }> = {};
      for (const sub of res.submissions) {
        for (const ans of sub.answers) {
          if (ans.question_type === "written") {
            init[ans.answer_id] = {
              points: ans.points_awarded ?? 0,
              feedback: ans.teacher_feedback ?? "",
            };
          }
        }
      }
      setGradeInputs(init);
    } catch (e: any) {
      setErr(e.message);
    }
  }, [examId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveManualGrades = async (attemptId: number, answers: any[]) => {
    setErr(null);
    setMsg(null);
    const written = answers.filter((a) => a.question_type === "written");
    try {
      await apiFetch(`/api/teacher/attempts/${attemptId}/grade`, {
        method: "POST",
        body: JSON.stringify({
          grades: written.map((a) => ({
            answer_id: a.answer_id,
            points_awarded: Number(gradeInputs[a.answer_id]?.points ?? 0),
            teacher_feedback: gradeInputs[a.answer_id]?.feedback ?? "",
          })),
        }),
      });
      setMsg("Grades saved.");
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handlePublishResults = async () => {
    setErr(null);
    setMsg(null);
    try {
      await apiFetch(`/api/teacher/exams/${examId}/publish-results`, { method: "POST" });
      setMsg("Results published! Students can now listen to their scores and feedback.");
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <RoleGuard allowedRoles={["teacher", "admin"]}>
      <PortalShell title="Teacher Workspace" links={TEACHER_LINKS}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">
              Submissions &amp; Grading {data?.exam ? `— ${data.exam.title}` : ""}
            </h1>
            <p className="text-sm text-slate-600">
              Results Published: <strong>{data?.exam?.results_published ? "Yes" : "No"}</strong>
            </p>
          </div>
          {data?.exam && !data.exam.results_published && (
            <button
              type="button"
              onClick={handlePublishResults}
              className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Publish Results to Students
            </button>
          )}
        </div>

        {msg && <div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{msg}</div>}
        {err && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-900">{err}</div>}

        <div className="mt-6 space-y-6">
          {data?.submissions?.length ? (
            data.submissions.map((sub: any) => (
              <article key={sub.attempt_id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="text-lg font-bold">{sub.student_name}</h2>
                    <p className="text-xs text-slate-500">
                      Receipt: {sub.receipt_code || "In Progress"} | Status: {sub.status}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-extrabold text-blue-700">
                      {sub.total_score} / {sub.max_score}
                    </p>
                    <p className="text-xs text-slate-500">
                      Auto: {sub.auto_score} | Manual: {sub.manual_score}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {sub.answers.map((ans: any) => (
                    <div key={ans.answer_id} className="rounded-lg bg-slate-50 p-4 text-sm">
                      <p className="font-bold">
                        Q{ans.question_order}. {ans.prompt_text} ({ans.max_points} pts)
                      </p>
                      {ans.question_type === "mcq" ? (
                        <p className="mt-1">
                          Selected: <strong>{ans.selected_option}</strong> (via {ans.input_method}
                          {ans.gesture_confidence ? `, ${Math.round(ans.gesture_confidence * 100)}%` : ""}) —{" "}
                          <span className={ans.is_correct ? "text-emerald-700 font-bold" : "text-red-700 font-bold"}>
                            {ans.is_correct ? `Correct (+${ans.points_awarded})` : `Incorrect (Correct: ${ans.correct_option})`}
                          </span>
                        </p>
                      ) : (
                        <div className="mt-2 space-y-2">
                          <p className="rounded bg-white p-3 border border-slate-200">
                            {ans.written_response || "No written answer provided."}
                          </p>
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="text-xs font-bold">
                              Score (max {ans.max_points}):
                              <input
                                type="number"
                                min={0}
                                max={ans.max_points}
                                step="0.5"
                                value={gradeInputs[ans.answer_id]?.points ?? 0}
                                onChange={(e) =>
                                  setGradeInputs({
                                    ...gradeInputs,
                                    [ans.answer_id]: {
                                      ...gradeInputs[ans.answer_id],
                                      points: Number(e.target.value),
                                    },
                                  })
                                }
                                className="ml-2 w-20 rounded border border-slate-300 px-2 py-1"
                              />
                            </label>
                            <input
                              type="text"
                              placeholder="Spoken/written feedback for student..."
                              value={gradeInputs[ans.answer_id]?.feedback ?? ""}
                              onChange={(e) =>
                                setGradeInputs({
                                  ...gradeInputs,
                                  [ans.answer_id]: {
                                    ...gradeInputs[ans.answer_id],
                                    feedback: e.target.value,
                                  },
                                })
                              }
                              className="flex-1 rounded border border-slate-300 px-3 py-1"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {sub.answers.some((a: any) => a.question_type === "written") && (
                  <button
                    type="button"
                    onClick={() => handleSaveManualGrades(sub.attempt_id, sub.answers)}
                    className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
                  >
                    Save Written Grades
                  </button>
                )}
              </article>
            ))
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
              No submissions yet for this examination.
            </p>
          )}
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
