"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Play,
  Volume2,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { useStudentShortcuts } from "@/hooks/useStudentShortcuts";
import { apiFetch } from "@/lib/api";
import {
  formatExamWindow,
  getExamStatusLabel,
  isExamStartable,
  parseExamMetadata,
  type StudentExamSummary,
} from "@/lib/student/examFormatters";

export default function StudentExamsPage() {
  const { user, loading: authLoading } = useAuth();
  const { language: lang } = useSpeech();
  const router = useRouter();
  const isAm = lang === "am";

  const [exams, setExams] = useState<StudentExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingExam, setPendingExam] = useState<StudentExamSummary | null>(null);
  const [expandedInstructionId, setExpandedInstructionId] = useState<number | null>(null);
  const [liveStatus, setLiveStatus] = useState("");
  const confirmRef = useRef<HTMLButtonElement>(null);

  const availableTitles = useMemo(
    () => exams.filter((e) => isExamStartable(e.availability)).map((e) => e.title),
    [exams]
  );

  const { assistant } = useExamAccessibility("exam_select", undefined, {
    availableExamTitles: availableTitles,
  });

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiFetch<StudentExamSummary[]>("/api/student/exams")
      .then((data: StudentExamSummary[]) => setExams(data))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Failed to load exams"))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (pendingExam) confirmRef.current?.focus();
  }, [pendingExam]);

  const speakExamList = useCallback(() => {
    const startable = exams.filter((e) => isExamStartable(e.availability));
    const msg =
      startable.length === 0
        ? isAm
          ? "በአሁኑ ጊዜ ዝግጁ ፈተና የለም። ወደ ዳሽቦርድ ለመመለስ ተመለስ ይበሉ ወይም Escape ይጫኑ።"
          : "No examinations are open to start right now. Say go back or press Escape to return."
        : isAm
        ? `${startable.length} ዝግጁ ፈተናዎች አሉ፡ ${startable.map((e) => `${e.title} (${e.duration_minutes} ደቂቃ)`).join("፣ ")}። ለመጀመር የፈተናውን ስም ይናገሩ።`
        : `${startable.length} available examinations: ${startable.map((e) => `${e.title}, ${e.duration_minutes} minutes`).join("; ")}. Say a subject or exam title to start it.`;
    setLiveStatus(msg);
    assistant.speak(msg, { lang, interrupt: true });
  }, [assistant, exams, isAm, lang]);

  const announcedRef = useRef(false);
  useEffect(() => {
    if (!loading && user && !announcedRef.current) {
      announcedRef.current = true;
      speakExamList();
    }
  }, [loading, speakExamList, user]);

  const readInstructions = useCallback(
    (exam: StudentExamSummary) => {
      const meta = parseExamMetadata(exam.title, lang);
      const instr =
        exam.instructions?.trim() ||
        (isAm
          ? "ጥያቄዎችን በድምጽ፣ በቁልፍ ሰሌዳ ወይም በእጅ ምልክት መመለስ ይችላሉ።"
          : "Answer each question by voice, keyboard, or hand gesture.");
      const msg = isAm
        ? `ትምህርት፡ ${meta.subject}። ፈተና፡ ${meta.displayTitle}። ${exam.duration_minutes} ደቂቃ፣ ${exam.question_count} ጥያቄዎች። መመሪያ፡ ${instr}`
        : `Subject: ${meta.subject}. ${meta.displayTitle}. ${exam.duration_minutes} minutes, ${exam.question_count} questions. Instructions: ${instr}`;
      setExpandedInstructionId(exam.id);
      setLiveStatus(msg);
      assistant.speak(msg, { lang, interrupt: true });
    },
    [assistant, isAm, lang]
  );

  const requestStart = useCallback(
    (exam: StudentExamSummary) => {
      setPendingExam(exam);
      const msg = isAm
        ? `${exam.title} ፈተናን መጀመር ይፈልጋሉ? አረጋግጥ ይበሉ ወይም ለመሰረዝ ሰርዝ ይበሉ።`
        : `Confirm starting ${exam.title}? Say Confirm or press Confirm & Start, or Cancel.`;
      setLiveStatus(msg);
      assistant.speak(msg, { lang, interrupt: true });
    },
    [assistant, isAm, lang]
  );

  const confirmStart = useCallback(() => {
    if (!pendingExam) return;
    const target = pendingExam;
    setPendingExam(null);
    assistant.speakPrompt(
      { en: `Starting ${target.title}. Please wait.`, am: `${target.title} በመጀመር ላይ ነው።` },
      { lang, earcon: "confirm" }
    );
    router.push(`/student/exams/${target.id}`);
  }, [assistant, lang, pendingExam, router]);

  const cancelStart = useCallback(() => {
    if (!pendingExam) return;
    setPendingExam(null);
    const msg = isAm ? "ፈተና መጀመር ተሰርዟል።" : "Start cancelled.";
    setLiveStatus(msg);
    assistant.speak(msg, { lang, interrupt: true });
  }, [assistant, isAm, lang, pendingExam]);

  const handleEscape = useCallback(() => {
    if (pendingExam) {
      cancelStart();
      return;
    }
    router.push("/student");
  }, [cancelStart, pendingExam, router]);

  const headingText = isAm ? "ፈተናዎቼ" : "My Examinations";
  useStudentShortcuts({
    lang,
    headingText,
    onRepeat: speakExamList,
    onEscape: handleEscape,
  });

  useEffect(() => {
    return assistant.registerHandler("exam_select_page", (cmd) => {
      if (cmd.type === "SELECT_EXAM_BY_NAME" && cmd.examQuery) {
        const q = cmd.examQuery.toLowerCase();
        const found = exams.find(
          (e) =>
            e.title.toLowerCase() === q ||
            e.title.toLowerCase().includes(q) ||
            q.includes(e.title.toLowerCase())
        );
        if (found) {
          requestStart(found);
          return true;
        }
      }
      if (cmd.type === "READ_INSTRUCTIONS") {
        const target =
          pendingExam ||
          exams.find((e) => e.id === expandedInstructionId) ||
          exams.find((e) => isExamStartable(e.availability)) ||
          exams[0];
        if (target) {
          readInstructions(target);
          return true;
        }
      }
      if (cmd.type === "CONFIRM_ACTION" && pendingExam) {
        confirmStart();
        return true;
      }
      if (cmd.type === "CANCEL_ACTION" && pendingExam) {
        cancelStart();
        return true;
      }
      if (cmd.type === "LIST_EXAMS" || cmd.type === "REPEAT_LAST") {
        speakExamList();
        return true;
      }
      return false;
    });
  }, [
    assistant,
    cancelStart,
    confirmStart,
    exams,
    expandedInstructionId,
    pendingExam,
    readInstructions,
    requestStart,
    speakExamList,
  ]);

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
            onClick={speakExamList}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            {isAm ? "ፈተናዎችን አንብብ (R)" : "Read Available Exams (R)"}
          </button>
        </header>

        {pendingExam && (
          <section
            role="alertdialog"
            aria-labelledby="exam-confirm-heading"
            className="rounded-2xl border-2 border-slate-950 bg-amber-50 p-6 space-y-4"
          >
            <h2 id="exam-confirm-heading" className="text-xl font-bold text-slate-950">
              {isAm ? "ፈተና መጀመርን ያረጋግጡ" : "Confirm Starting Examination"}
            </h2>
            <p className="text-base text-slate-900">
              {pendingExam.title} ({pendingExam.duration_minutes} {isAm ? "ደቂቃ" : "minutes"},{" "}
              {pendingExam.question_count} {isAm ? "ጥያቄዎች" : "questions"})
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                ref={confirmRef}
                type="button"
                onClick={confirmStart}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {isAm ? "አረጋግጥ እና ጀምር" : "Confirm & Start"}
              </button>
              <button
                type="button"
                onClick={cancelStart}
                className="rounded-xl border-2 border-slate-400 bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
              >
                {isAm ? "ሰርዝ (Escape)" : "Cancel (Escape)"}
              </button>
            </div>
          </section>
        )}

        {error && (
          <div role="alert" className="rounded-xl border-2 border-red-400 bg-red-50 p-4 text-sm font-medium text-red-900">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-base text-slate-700">
            {isAm ? "ፈተናዎችን በመጫን ላይ..." : "Loading examinations..."}
          </p>
        ) : exams.length === 0 ? (
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 text-base text-slate-800">
            {isAm ? "ምንም የተመደበ ፈተና የለም።" : "No examinations have been assigned to you yet."}
          </div>
        ) : (
          <div className="space-y-4">
            {exams.map((exam) => {
              const meta = parseExamMetadata(exam.title, lang);
              const startable = isExamStartable(exam.availability);
              const instrOpen = expandedInstructionId === exam.id;
              return (
                <article
                  key={exam.id}
                  aria-labelledby={`full-exam-${exam.id}`}
                  className="rounded-2xl border-2 border-slate-200 bg-white p-6 space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-slate-900">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          {meta.subject}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-slate-900">
                          {startable ? (
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : exam.availability === "completed" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {getExamStatusLabel(exam.availability, lang)}
                        </span>
                      </div>
                      <h2 id={`full-exam-${exam.id}`} className="text-xl font-bold text-slate-950">
                        {meta.displayTitle}
                      </h2>
                      {exam.description && (
                        <p className="text-sm text-slate-700 leading-relaxed">{exam.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => readInstructions(exam)}
                        aria-expanded={instrOpen}
                        className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        {isAm ? "መመሪያ አንብብ" : "Read Instructions"}
                      </button>

                      {startable && (
                        <button
                          type="button"
                          onClick={() => requestStart(exam)}
                          className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
                        >
                          <Play className="h-4 w-4" aria-hidden="true" />
                          {exam.availability === "in_progress"
                            ? isAm
                              ? "ፈተናውን ቀጥል"
                              : "Resume Exam"
                            : isAm
                            ? "ፈተና ጀምር"
                            : "Start Examination"}
                        </button>
                      )}
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 text-sm sm:grid-cols-3 text-slate-800">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                      <dd>{formatExamWindow(exam.start_time, exam.end_time, lang)}</dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                      <dd>
                        {exam.duration_minutes} {isAm ? "ደቂቃ" : "minutes"}
                      </dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                      <dd>
                        {exam.question_count} {isAm ? "ጥያቄዎች" : "questions"}
                      </dd>
                    </div>
                  </dl>

                  {instrOpen && (
                    <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-900 space-y-1">
                      <p className="font-bold">
                        {isAm ? "የፈተና መመሪያዎች" : "Examination Instructions"}
                      </p>
                      <p className="leading-relaxed">
                        {exam.instructions?.trim() ||
                          (isAm
                            ? "ጥያቄዎችን በድምጽ፣ በቁልፍ ሰሌዳ ወይም በእጅ ምልክት መመለስ ይችላሉ።"
                            : "Answer each question by voice, keyboard, or hand gesture.")}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
    </RoleGuard>
  );
}
