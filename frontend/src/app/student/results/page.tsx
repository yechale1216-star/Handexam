"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Award, BookOpen, CheckCircle2, Clock, Volume2 } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { useStudentShortcuts } from "@/hooks/useStudentShortcuts";
import { apiFetch } from "@/lib/api";
import { parseExamMetadata } from "@/lib/student/examFormatters";

interface StudentResultSummary {
  attempt_id: number;
  exam_id: number;
  exam_title: string;
  language: string;
  status: string;
  submitted_at: string;
  receipt_code: string;
  results_published: boolean;
  total_score: number | null;
  max_score: number | null;
  percentage: number | null;
}

interface ResultDetail {
  attempt_id: number;
  exam_title: string;
  total_score: number;
  max_score: number;
  percentage: number;
  breakdown: Array<{
    question_id: number;
    order_index: number;
    question_type: string;
    prompt_text: string;
    selected_option: string | null;
    written_response: string | null;
    correct_option: string | null;
    is_correct: boolean;
    points_awarded: number;
    max_points: number;
    teacher_feedback: string | null;
  }>;
}

export default function StudentResultsPage() {
  const { user, loading: authLoading } = useAuth();
  const { language: lang } = useSpeech();
  const router = useRouter();
  const isAm = lang === "am";

  const [results, setResults] = useState<StudentResultSummary[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<ResultDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveStatus, setLiveStatus] = useState("");

  const { assistant } = useExamAccessibility("results");

  useEffect(() => {
    if (!user) return;
    apiFetch<StudentResultSummary[]>("/api/student/results")
      .then((data: StudentResultSummary[]) => setResults(data))
      .finally(() => setLoading(false));
  }, [user]);

  const speakOverview = useCallback(() => {
    if (results.length === 0) {
      const emptyMsg = isAm
        ? "እስካሁን የተላኩ ፈተናዎች የሉም።"
        : "You have no completed examinations in your exam history yet.";
      setLiveStatus(emptyMsg);
      assistant.speak(emptyMsg, { lang, interrupt: true });
      return;
    }
    const published = results.filter((r) => r.results_published);
    const msg = isAm
      ? `${results.length} የተላኩ ፈተናዎች አሉዎት። ${published.length} ውጤቶች ተለቀዋል። ዝርዝር ለመስማት ውጤት አንብብ ይጫኑ።`
      : `You have ${results.length} submitted examinations in your history, with ${published.length} published results. Activate Read Result on any published exam for details.`;
    setLiveStatus(msg);
    assistant.speak(msg, { lang, interrupt: true });
  }, [assistant, isAm, lang, results]);

  const speakDetail = async (attemptId: number) => {
    try {
      const detail = await apiFetch<ResultDetail>(`/api/student/results/${attemptId}`);
      setSelectedDetail(detail);
      const msg = isAm
        ? `${detail.exam_title}። ውጤትዎ ${detail.total_score} ከ ${detail.max_score} ወይም ${detail.percentage} በመቶ ነው።`
        : `${detail.exam_title}. Your score is ${detail.total_score} out of ${detail.max_score}, which is ${detail.percentage} percent.`;
      setLiveStatus(msg);
      assistant.speak(msg, { lang, interrupt: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Results are not published yet.";
      setLiveStatus(msg);
      assistant.speak(msg, { lang, interrupt: true });
    }
  };

  const handleEscape = useCallback(() => {
    if (selectedDetail) {
      setSelectedDetail(null);
      return;
    }
    router.push("/student");
  }, [router, selectedDetail]);

  const headingText = isAm ? "የፈተና ታሪክ እና ውጤቶች" : "Exam History & Results";
  useStudentShortcuts({
    lang,
    headingText,
    onRepeat: speakOverview,
    onEscape: handleEscape,
  });

  useEffect(() => {
    return assistant.registerHandler("student_results_page", (cmd) => {
      if (cmd.type === "REPEAT_LAST") {
        speakOverview();
        return true;
      }
      return false;
    });
  }, [assistant, speakOverview]);

  if (authLoading || !user) return <RoleGuard allowedRoles={["student"]}><div /></RoleGuard>;

  return (
    <RoleGuard allowedRoles={["student"]}>
    <div className="min-h-screen bg-white text-slate-950">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-8">
        <div role="status" aria-live="polite" className="sr-only">
          {liveStatus}
        </div>

        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {isAm ? "ወደ ዳሽቦርድ ተመለስ (Escape)" : "Back to Dashboard (Escape)"}
            </Link>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">{headingText}</h1>
          </div>

          <button
            type="button"
            onClick={speakOverview}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            {isAm ? "ታሪክ አንብብ (R)" : "Read Summary (R)"}
          </button>
        </header>

        {loading ? (
          <p className="text-base text-slate-700">
            {isAm ? "የፈተና ታሪክ በመጫን ላይ..." : "Loading exam history..."}
          </p>
        ) : results.length === 0 ? (
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 text-base text-slate-800">
            {isAm ? "እስካሁን የተላከ ፈተና የለም።" : "You have not submitted any examinations yet."}
          </div>
        ) : (
          <div className="space-y-4">
            {results.map((r) => {
              const meta = parseExamMetadata(r.exam_title, lang);
              const statusLabel =
                r.status === "graded"
                  ? isAm
                    ? "ታርሟል"
                    : "Graded"
                  : isAm
                  ? "ተልኳል"
                  : "Submitted";
              return (
                <article
                  key={r.attempt_id}
                  aria-labelledby={`res-${r.attempt_id}`}
                  className="rounded-2xl border-2 border-slate-200 bg-white p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-slate-900">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {meta.subject}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-slate-900">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {statusLabel}
                      </span>
                    </div>
                    <h2 id={`res-${r.attempt_id}`} className="text-xl font-bold text-slate-950">
                      {meta.displayTitle}
                    </h2>
                    <p className="text-sm text-slate-700">
                      {isAm ? "ደረሰኝ" : "Receipt"}:{" "}
                      <span className="font-mono font-semibold">{r.receipt_code}</span> ·{" "}
                      {new Date(r.submitted_at).toLocaleString(isAm ? "am-ET" : "en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  {r.results_published ? (
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-left sm:text-right">
                        <p className="text-xl font-bold text-slate-950">
                          {r.total_score} / {r.max_score}
                        </p>
                        <p className="text-sm font-semibold text-slate-700">{r.percentage}%</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakDetail(r.attempt_id)}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
                      >
                        <Award className="h-4 w-4" aria-hidden="true" />
                        {isAm ? "ውጤት አንብብ" : "Read Result"}
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      {isAm ? "ውጤት በመምህር ገና አልተለቀቀም" : "Awaiting teacher authorization"}
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {selectedDetail && (
          <section
            aria-labelledby="detail-heading"
            className="rounded-2xl border-2 border-slate-950 bg-slate-50 p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 id="detail-heading" className="text-xl font-bold text-slate-950">
                {selectedDetail.exam_title} — {selectedDetail.percentage}%
              </h2>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                {isAm ? "ዝጋ (Escape)" : "Close (Escape)"}
              </button>
            </div>
            <div className="space-y-3">
              {selectedDetail.breakdown.map((q) => (
                <article
                  key={q.question_id}
                  className="rounded-xl border border-slate-300 bg-white p-4 space-y-1.5"
                >
                  <p className="font-bold text-slate-950">
                    Q{q.order_index}: {q.prompt_text}
                  </p>
                  <p className="text-sm text-slate-800">
                    {isAm ? "የእርስዎ መልስ" : "Your Answer"}:{" "}
                    <strong>{q.selected_option || q.written_response || (isAm ? "ባዶ" : "None")}</strong>
                    {" · "}
                    {isAm ? "ነጥብ" : "Score"}:{" "}
                    <strong>
                      {q.points_awarded} / {q.max_points}
                    </strong>
                  </p>
                  {q.teacher_feedback && (
                    <p className="text-sm text-slate-700">
                      {isAm ? "የመምህር አስተያየት" : "Feedback"}: {q.teacher_feedback}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
    </RoleGuard>
  );
}
