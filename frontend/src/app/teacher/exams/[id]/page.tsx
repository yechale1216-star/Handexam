"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Trash2, CheckCircle2, Upload } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, TEACHER_LINKS } from "@/components/PortalShell";
import { API_BASE_URL, apiFetch } from "@/lib/api";

export default function ManageExamPage() {
  const params = useParams<{ id: string }>();
  const examId = params.id;

  const [exam, setExam] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<{ students: any[]; class_groups: any[] }>({
    students: [],
    class_groups: [],
  });

  // Add question state
  const [qType, setQType] = useState<"mcq" | "written">("mcq");
  const [promptText, setPromptText] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [correctOpt, setCorrectOpt] = useState<"A" | "B" | "C" | "D">("A");
  const [points, setPoints] = useState(2);
  const [audioUrl, setAudioUrl] = useState<string>("");

  // Assign state
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [classGroupInput, setClassGroupInput] = useState("");

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [detail, studs, assigns] = await Promise.all([
        apiFetch<any>(`/api/teacher/exams/${examId}`),
        apiFetch<any[]>("/api/teacher/students"),
        apiFetch<any>(`/api/teacher/exams/${examId}/assignments`),
      ]);
      setExam(detail.exam);
      setQuestions(detail.questions);
      setStudents(studs);
      setAssignments(assigns);
    } catch (e: any) {
      setErr(e.message);
    }
  }, [examId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await apiFetch<{ audio_url: string }>(`/api/teacher/exams/${examId}/audio`, {
        method: "POST",
        body: form,
      });
      setAudioUrl(res.audio_url);
      setMsg("Question audio uploaded.");
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      const payload: any = {
        order_index: questions.length + 1,
        question_type: qType,
        prompt_text: promptText,
        audio_url: audioUrl || null,
        points: Number(points),
      };
      if (qType === "mcq") {
        payload.options = [
          { key: "A", text: optA },
          { key: "B", text: optB },
          { key: "C", text: optC },
          { key: "D", text: optD },
        ].filter((o) => o.text.trim().length > 0);
        payload.correct_option = correctOpt;
      }
      await apiFetch(`/api/teacher/exams/${examId}/questions`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setPromptText("");
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      setAudioUrl("");
      setMsg("Question added.");
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleDeleteQuestion = async (qid: number) => {
    await apiFetch(`/api/teacher/exams/${examId}/questions/${qid}`, { method: "DELETE" });
    await loadAll();
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await apiFetch(`/api/teacher/exams/${examId}/assign`, {
        method: "POST",
        body: JSON.stringify({
          student_ids: selectedStudentIds,
          class_groups: classGroupInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setSelectedStudentIds([]);
      setClassGroupInput("");
      setMsg("Assignments updated.");
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handlePublish = async () => {
    setErr(null);
    setMsg(null);
    try {
      const updated = await apiFetch<any>(`/api/teacher/exams/${examId}/publish`, {
        method: "POST",
      });
      setExam(updated);
      setMsg("Examination published! Assigned students can now access it.");
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <RoleGuard allowedRoles={["teacher", "admin"]}>
      <PortalShell title="Teacher Workspace" links={TEACHER_LINKS}>
        {exam && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold">{exam.title}</h1>
              <p className="text-sm text-slate-600">
                Status: <strong className="uppercase">{exam.status}</strong> | Language:{" "}
                <strong className="uppercase">{exam.language}</strong> | Duration:{" "}
                <strong>{exam.duration_minutes} min</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {exam.status !== "published" && (
                <button
                  type="button"
                  onClick={handlePublish}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Publish Examination</span>
                </button>
              )}
              <Link
                href={`/teacher/exams/${examId}/monitor`}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold hover:bg-slate-100"
              >
                Monitor
              </Link>
              <Link
                href={`/teacher/exams/${examId}/results`}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold hover:bg-slate-100"
              >
                Results &amp; Grading
              </Link>
            </div>
          </div>
        )}

        {msg && <div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{msg}</div>}
        {err && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-900">{err}</div>}

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleAddQuestion} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold">Add Question</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="q-type" className="block text-sm font-semibold">Question Type</label>
                <select
                  id="q-type"
                  value={qType}
                  onChange={(e) => setQType(e.target.value as any)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="mcq">Multiple Choice (A–D)</option>
                  <option value="written">Written Response</option>
                </select>
              </div>
              <div>
                <label htmlFor="q-pts" className="block text-sm font-semibold">Points</label>
                <input
                  id="q-pts"
                  type="number"
                  min={0.5}
                  step="0.5"
                  value={points}
                  onChange={(e) => setPoints(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="q-prompt" className="block text-sm font-semibold">Question Prompt (Read Aloud)</label>
              <textarea
                id="q-prompt"
                required
                rows={3}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="q-audio" className="flex items-center gap-2 text-sm font-semibold">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Optional Audio Clip (MP3/WAV/OGG)</span>
              </label>
              <input
                id="q-audio"
                type="file"
                accept="audio/*"
                onChange={handleAudioUpload}
                className="mt-1 block w-full text-sm"
              />
              {audioUrl && (
                <audio controls src={`${API_BASE_URL}${audioUrl}`} className="mt-2 w-full" />
              )}
            </div>

            {qType === "mcq" && (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input aria-label="Option A" required placeholder="Option A" value={optA} onChange={(e) => setOptA(e.target.value)} className="rounded border border-slate-300 px-3 py-2 text-sm" />
                  <input aria-label="Option B" required placeholder="Option B" value={optB} onChange={(e) => setOptB(e.target.value)} className="rounded border border-slate-300 px-3 py-2 text-sm" />
                  <input aria-label="Option C" placeholder="Option C" value={optC} onChange={(e) => setOptC(e.target.value)} className="rounded border border-slate-300 px-3 py-2 text-sm" />
                  <input aria-label="Option D" placeholder="Option D" value={optD} onChange={(e) => setOptD(e.target.value)} className="rounded border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="q-correct" className="block text-sm font-semibold">Correct Option</label>
                  <select
                    id="q-correct"
                    value={correctOpt}
                    onChange={(e) => setCorrectOpt(e.target.value as any)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="A">Option A</option>
                    <option value="B">Option B</option>
                    <option value="C">Option C</option>
                    <option value="D">Option D</option>
                  </select>
                </div>
              </div>
            )}

            <button type="submit" className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800">
              Add Question
            </button>
          </form>

          <form onSubmit={handleAssign} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold">Assign to Students or Classes</h2>
            <div>
              <label htmlFor="assign-class" className="block text-sm font-semibold">
                Class Groups (comma-separated, e.g. Grade 10-A)
              </label>
              <input
                id="assign-class"
                value={classGroupInput}
                onChange={(e) => setClassGroupInput(e.target.value)}
                placeholder="Grade 10-A, Grade 10-B"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <p className="text-sm font-semibold">Select Individual Students</p>
              <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-3 space-y-1">
                {students.length === 0 ? (
                  <p className="text-xs text-slate-500">No active student accounts found.</p>
                ) : (
                  students.map((st) => (
                    <label key={st.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(st.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedStudentIds([...selectedStudentIds, st.id]);
                          else setSelectedStudentIds(selectedStudentIds.filter((id) => id !== st.id));
                        }}
                      />
                      <span>{st.full_name} ({st.class_group || st.email})</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <button type="submit" className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800">
              Assign Selected
            </button>

            <div className="border-t border-slate-200 pt-3 text-sm">
              <p className="font-bold">Currently Assigned:</p>
              <p className="text-slate-600">
                Classes: {assignments.class_groups.map((c) => c.class_group).join(", ") || "None"}
              </p>
              <p className="text-slate-600">
                Students: {assignments.students.map((s) => s.full_name).join(", ") || "None"}
              </p>
            </div>
          </form>
        </div>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold">Examination Questions ({questions.length})</h2>
          <div className="mt-4 space-y-3">
            {questions.map((q) => (
              <div key={q.id} className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 p-4">
                <div>
                  <p className="font-bold">
                    Q{q.order_index}. [{q.question_type.toUpperCase()} — {q.points} pts] {q.prompt_text}
                  </p>
                  {q.options && (
                    <ul className="mt-2 grid gap-1 text-sm text-slate-700 sm:grid-cols-2">
                      {q.options.map((o: any) => (
                        <li key={o.key} className={o.key === q.correct_option ? "font-bold text-emerald-700" : ""}>
                          {o.key}: {o.text} {o.key === q.correct_option ? "(Correct)" : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteQuestion(q.id)}
                  aria-label={`Delete question ${q.order_index}`}
                  className="rounded p-2 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </PortalShell>
    </RoleGuard>
  );
}
