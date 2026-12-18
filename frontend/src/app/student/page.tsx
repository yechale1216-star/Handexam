"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Hand,
  HelpCircle,
  Keyboard,
  Lock,
  Mic,
  Play,
  SlidersHorizontal,
  Volume2,
  X,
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

interface ExamHistoryItem {
  attempt_id: number;
  exam_id: number;
  exam_title: string;
  language: string;
  status: string;
  submitted_at: string | null;
  receipt_code: string | null;
  results_published: boolean;
  total_score: number | null;
  max_score: number | null;
  percentage: number | null;
}

type ExamFilter = "all" | "available" | "upcoming" | "completed";

export default function StudentDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { language: lang } = useSpeech();
  const router = useRouter();
  const isAm = lang === "am";

  const [exams, setExams] = useState<StudentExamSummary[]>([]);
  const [history, setHistory] = useState<ExamHistoryItem[]>([]);
  const [gestureCalibrated, setGestureCalibrated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ExamFilter>("all");
  const [pendingExam, setPendingExam] = useState<StudentExamSummary | null>(null);
  const [expandedInstructionId, setExpandedInstructionId] = useState<number | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [liveStatus, setLiveStatus] = useState("");

  const examsSectionRef = useRef<HTMLElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  const availableTitles = useMemo(
    () => exams.filter((e) => isExamStartable(e.availability)).map((e) => e.title),
    [exams]
  );

  const { assistant } = useExamAccessibility("dashboard", undefined, {
    availableExamTitles: availableTitles,
  });

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      apiFetch<StudentExamSummary[]>("/api/student/exams"),
      apiFetch<ExamHistoryItem[]>("/api/student/results"),
      apiFetch<{ calibrated_at?: string | null }>("/api/student/gesture-profile"),
    ])
      .then(([examData, resultData, profileData]) => {
        if (cancelled) return;
        setExams(examData);
        setHistory(resultData);
        setGestureCalibrated(Boolean(profileData?.calibrated_at));
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load student portal data.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const counts = useMemo(() => {
    const available = exams.filter((e) => isExamStartable(e.availability)).length;
    const upcoming = exams.filter((e) => e.availability === "upcoming").length;
    const completed = exams.filter((e) => e.availability === "completed").length;
    return { all: exams.length, available, upcoming, completed };
  }, [exams]);

  const filteredExams = useMemo(() => {
    if (filter === "available") return exams.filter((e) => isExamStartable(e.availability));
    if (filter === "upcoming") return exams.filter((e) => e.availability === "upcoming");
    if (filter === "completed") return exams.filter((e) => e.availability === "completed");
    return exams;
  }, [exams, filter]);

  const buildWelcomeSummary = useCallback(() => {
    const name = user?.full_name || (isAm ? "ተማሪ" : "Student");
    const firstOpen = exams.find((e) => isExamStartable(e.availability));
    if (isAm) {
      const nextPart = firstOpen
        ? `ቀጣይ ዝግጁ ፈተናዎ ${firstOpen.title} ነው።`
        : "በአሁኑ ጊዜ ዝግጁ ፈተና የለም።";
      return `እንኳን ደህና መጡ ${name}። ${counts.available} ዝግጁ ፈተናዎች፣ ${counts.upcoming} የሚመጡ ፈተናዎች እና ${counts.completed} የተጠናቀቁ ፈተናዎች አሉዎት። ${nextPart} ለመጀመር «ፈተናዎቼን ክፈት» ወይም «የሂሳብ ፈተናዬን ጀምር» ማለት ይችላሉ።`;
    }
    const nextPart = firstOpen
      ? `Your next available exam is ${firstOpen.title}.`
      : "No exams are currently open to start.";
    return `Welcome, ${name}. You have ${counts.available} available, ${counts.upcoming} upcoming, and ${counts.completed} completed examinations. ${nextPart} Say Open my exams, Start my exam by subject, Read instructions, or Open my exam history.`;
  }, [counts.available, counts.completed, counts.upcoming, exams, isAm, user?.full_name]);

  const speakDashboardSummary = useCallback(() => {
    const text = buildWelcomeSummary();
    setLiveStatus(text);
    assistant.speak(text, { lang, interrupt: true });
  }, [assistant, buildWelcomeSummary, lang]);

  // Announce concise spoken introduction once portal data finishes loading
  const announcedLoadRef = useRef(false);
  useEffect(() => {
    if (!loading && user && !announcedLoadRef.current) {
      announcedLoadRef.current = true;
      const summary = buildWelcomeSummary();
      setLiveStatus(summary);
      assistant.speak(summary, { lang, interrupt: false });
    }
  }, [assistant, buildWelcomeSummary, lang, loading, user]);

  useEffect(() => {
    if (pendingExam) {
      confirmButtonRef.current?.focus();
    }
  }, [pendingExam]);

  const readExamInstructions = useCallback(
    (exam: StudentExamSummary) => {
      const meta = parseExamMetadata(exam.title, lang);
      const instr =
        exam.instructions?.trim() ||
        (isAm
          ? "ጥያቄዎችን በድምጽ፣ በቁልፍ ሰሌዳ ወይም በእጅ ምልክት መመለስ ይችላሉ።"
          : "Answer each question using voice, keyboard, or hand gestures. Confirm each answer before moving on.");
      const text = isAm
        ? `ትምህርት፡ ${meta.subject}። ፈተና፡ ${meta.displayTitle}። ቆይታ፡ ${exam.duration_minutes} ደቂቃ። የጥያቄ ብዛት፡ ${exam.question_count}። መመሪያ፡ ${instr}`
        : `Subject: ${meta.subject}. Examination: ${meta.displayTitle}. Duration: ${exam.duration_minutes} minutes. ${exam.question_count} questions. Instructions: ${instr}`;
      setExpandedInstructionId(exam.id);
      setLiveStatus(text);
      assistant.speak(text, { lang, interrupt: true });
    },
    [assistant, isAm, lang]
  );

  const requestStartExam = useCallback(
    (exam: StudentExamSummary) => {
      if (!isExamStartable(exam.availability)) {
        const msg = isAm
          ? `${exam.title} በአሁኑ ጊዜ መጀመር አይቻልም።`
          : `${exam.title} is not open to start right now.`;
        setLiveStatus(msg);
        assistant.speak(msg, { lang, interrupt: true });
        return;
      }
      setPendingExam(exam);
      const msg = isAm
        ? `${exam.title} ፈተናን መጀመር ይፈልጋሉ? ቆይታ ${exam.duration_minutes} ደቂቃ ነው። ለመጀመር አረጋግጥ ይበሉ ወይም ለመሰረዝ ሰርዝ ይበሉ።`
        : `You selected ${exam.title}, ${exam.duration_minutes} minutes, ${exam.question_count} questions. Would you like to confirm and start? Say Confirm or press Enter, or Cancel.`;
      setLiveStatus(msg);
      assistant.speak(msg, { lang, interrupt: true });
    },
    [assistant, isAm, lang]
  );

  const confirmStartExam = useCallback(() => {
    if (!pendingExam) return;
    const target = pendingExam;
    setPendingExam(null);
    assistant.speakPrompt(
      {
        en: `Starting ${target.title}. Please wait.`,
        am: `${target.title} በመጀመር ላይ ነው። እባክዎ ይጠብቁ።`,
      },
      { lang, earcon: "confirm" }
    );
    router.push(`/student/exams/${target.id}`);
  }, [assistant, lang, pendingExam, router]);

  const cancelStartExam = useCallback(() => {
    if (!pendingExam) return;
    setPendingExam(null);
    const msg = isAm ? "ፈተና መጀመር ተሰርዟል።" : "Examination start cancelled.";
    setLiveStatus(msg);
    assistant.speak(msg, { lang, interrupt: true });
  }, [assistant, isAm, lang, pendingExam]);

  const handleEscape = useCallback(() => {
    if (shortcutsOpen) {
      setShortcutsOpen(false);
      return;
    }
    if (pendingExam) {
      cancelStartExam();
      return;
    }
    if (expandedInstructionId !== null) {
      setExpandedInstructionId(null);
    }
  }, [cancelStartExam, expandedInstructionId, pendingExam, shortcutsOpen]);

  const headingText = isAm
    ? `እንኳን ደህና መጡ፣ ${user?.full_name || "ተማሪ"}`
    : `Welcome, ${user?.full_name || "Student"}`;

  const { config: shortcutConfig, updateConfig: updateShortcutConfig } = useStudentShortcuts({
    lang,
    headingText,
    onRepeat: speakDashboardSummary,
    onEscape: handleEscape,
  });

  // Register student dashboard voice navigation commands
  useEffect(() => {
    const unregister = assistant.registerHandler("student_dashboard", (cmd) => {
      if (cmd.type === "LIST_EXAMS") {
        setFilter("available");
        examsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        const avail = exams.filter((e) => isExamStartable(e.availability));
        const msg =
          avail.length === 0
            ? isAm
              ? "በአሁኑ ጊዜ ዝግጁ ፈተና የለም።"
              : "There are no available examinations open right now."
            : isAm
            ? `${avail.length} ዝግጁ ፈተናዎች አሉ፡ ${avail.map((e) => e.title).join("፣ ")}።`
            : `You have ${avail.length} available examinations: ${avail.map((e) => e.title).join(", ")}.`;
        setLiveStatus(msg);
        assistant.speak(msg, { lang, interrupt: true });
        return true;
      }

      if (cmd.type === "SELECT_EXAM_BY_NAME" && cmd.examQuery) {
        const q = cmd.examQuery.toLowerCase();
        const found = exams.find(
          (e) =>
            e.title.toLowerCase() === q ||
            e.title.toLowerCase().includes(q) ||
            q.includes(e.title.toLowerCase())
        );
        if (found) {
          requestStartExam(found);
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
          readExamInstructions(target);
          return true;
        }
      }

      if (cmd.type === "CONFIRM_ACTION" && pendingExam) {
        confirmStartExam();
        return true;
      }

      if (cmd.type === "CANCEL_ACTION" && pendingExam) {
        cancelStartExam();
        return true;
      }

      if (cmd.type === "REPEAT_LAST") {
        speakDashboardSummary();
        return true;
      }

      return false;
    });
    return unregister;
  }, [
    assistant,
    cancelStartExam,
    confirmStartExam,
    exams,
    expandedInstructionId,
    isAm,
    lang,
    pendingExam,
    readExamInstructions,
    requestStartExam,
    speakDashboardSummary,
  ]);

  if (authLoading || !user) {
    return (
      <RoleGuard allowedRoles={["student"]}>
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <main className="mx-auto max-w-4xl px-4 py-12" aria-busy="true">
            <p className="text-lg font-medium text-slate-800">
              {isAm ? "የተማሪ ገጽ በመጫን ላይ..." : "Loading student portal..."}
            </p>
          </main>
        </div>
      </RoleGuard>
    );
  }

  return (
    <RoleGuard allowedRoles={["student"]}>
    <div className="min-h-screen bg-white text-slate-950">
      <Navbar />

      <main id="main-content" className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-10">
        {/* Polite screen-reader live announcement region */}
        <div role="status" aria-live="polite" className="sr-only">
          {liveStatus}
        </div>

        {/* 1. Welcome Section */}
        <section
          aria-labelledby="welcome-heading"
          className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 sm:p-8"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2 max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">
                {isAm ? "የተማሪ መድረክ" : "Student Portal"}
              </p>
              <h1 id="welcome-heading" className="text-3xl font-bold tracking-tight text-slate-950">
                {headingText}
              </h1>
              <p className="text-base leading-relaxed text-slate-800">
                {isAm
                  ? `${counts.available} ዝግጁ ፈተናዎች፣ ${counts.upcoming} የሚመጡ እና ${counts.completed} የተጠናቀቁ ፈተናዎች አሉዎት። በድምጽ ወይም በቁልፍ ሰሌዳ መንቀሳቀስ ይችላሉ።`
                  : `You have ${counts.available} available, ${counts.upcoming} upcoming, and ${counts.completed} completed examinations. Navigate by voice, keyboard, or screen reader.`}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button
                type="button"
                onClick={speakDashboardSummary}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                {isAm ? `ማጠቃለያ አንብብ (${shortcutConfig.repeatKey.toUpperCase()})` : `Read Summary (${shortcutConfig.repeatKey.toUpperCase()})`}
              </button>

              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
              >
                <Keyboard className="h-4 w-4" aria-hidden="true" />
                {isAm ? "የቁልፍ አቋራጮች" : "Shortcuts"}
              </button>
            </div>
          </div>

          {/* Essential Accessibility Setup Links & Voice Hint */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 text-sm">
            <p className="flex items-center gap-2 text-slate-700">
              <Mic className="h-4 w-4 text-brand-700 shrink-0" aria-hidden="true" />
              <span>
                {isAm
                  ? "ይሞክሩ፡ «ፈተናዎቼን ክፈት»፣ «የሂሳብ ፈተናዬን ጀምር»፣ «የፈተና ታሪክ ክፈት»"
                  : "Try saying: “Open my exams”, “Start my mathematics exam”, “Read the exam instructions”, or “Open my exam history”"}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/student/audio-test"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-900 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                {isAm ? "የድምጽ ሙከራ" : "Audio Test"}
              </Link>
              <Link
                href="/student/calibration"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-900 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
              >
                <Hand className="h-4 w-4" aria-hidden="true" />
                {isAm ? "የእጅ ምልክት" : "Gesture Setup"}
                <span className="text-xs font-medium text-slate-600">
                  ({gestureCalibrated ? (isAm ? "ዝግጁ" : "Ready") : (isAm ? "አማራጭ" : "Optional")})
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* Accessible Exam Start Confirmation Banner */}
        {pendingExam && (
          <section
            role="alertdialog"
            aria-modal="false"
            aria-labelledby="confirm-start-title"
            className="rounded-2xl border-2 border-slate-950 bg-amber-50 p-6 space-y-4"
          >
            <div className="space-y-1">
              <h2 id="confirm-start-title" className="text-xl font-bold text-slate-950">
                {isAm ? "ፈተና መጀመርን ያረጋግጡ" : "Confirm Starting Examination"}
              </h2>
              <p className="text-base text-slate-900">
                {isAm
                  ? `${pendingExam.title} (${pendingExam.duration_minutes} ደቂቃ፣ ${pendingExam.question_count} ጥያቄዎች) ለመጀመር ዝግጁ ነዎት?`
                  : `Are you ready to start ${pendingExam.title} (${pendingExam.duration_minutes} minutes, ${pendingExam.question_count} questions)?`}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                ref={confirmButtonRef}
                type="button"
                onClick={confirmStartExam}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {isAm ? "አረጋግጥ እና ጀምር" : "Confirm & Start"}
              </button>
              <button
                type="button"
                onClick={cancelStartExam}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-400 bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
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

        {/* 2. My Exams Section */}
        <section ref={examsSectionRef} aria-labelledby="my-exams-heading" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="my-exams-heading" className="text-2xl font-bold text-slate-950">
                {isAm ? "ፈተናዎቼ" : "My Exams"}
              </h2>
              <p className="text-sm text-slate-700">
                {isAm
                  ? "ዝግጁ፣ የሚመጡ እና የተጠናቀቁ ፈተናዎችዎ ከሙሉ መረጃ ጋር።"
                  : "Available, upcoming, and completed examinations with full details and instructions."}
              </p>
            </div>

            <Link
              href="/student/exams"
              className="text-sm font-semibold text-brand-700 underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
            >
              {isAm ? "ሁሉንም በዝርዝር ገጽ ክፈት" : "Open Full Exams Page"}
            </Link>
          </div>

          {/* Accessible Filter Tabs */}
          <div role="tablist" aria-label={isAm ? "የፈተና ሁኔታ ማጣሪያ" : "Filter exams by status"} className="flex flex-wrap gap-2">
            {(
              [
                { key: "all", label: isAm ? `ሁሉም (${counts.all})` : `All (${counts.all})` },
                { key: "available", label: isAm ? `ዝግጁ (${counts.available})` : `Available (${counts.available})` },
                { key: "upcoming", label: isAm ? `የሚመጡ (${counts.upcoming})` : `Upcoming (${counts.upcoming})` },
                { key: "completed", label: isAm ? `የተጠናቀቁ (${counts.completed})` : `Completed (${counts.completed})` },
              ] as Array<{ key: ExamFilter; label: string }>
            ).map((tab) => {
              const selected = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setFilter(tab.key)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-semibold border-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500 ${
                    selected
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-300 bg-white text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="rounded-2xl border-2 border-slate-200 p-6 text-base text-slate-700">
              {isAm ? "ፈተናዎችን በመጫን ላይ..." : "Loading your examinations..."}
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 text-base text-slate-800">
              {isAm ? "በዚህ ክፍል ውስጥ ምንም ፈተና የለም።" : "No examinations found in this category."}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredExams.map((exam) => {
                const meta = parseExamMetadata(exam.title, lang);
                const statusLabel = getExamStatusLabel(exam.availability, lang);
                const startable = isExamStartable(exam.availability);
                const instrOpen = expandedInstructionId === exam.id;

                return (
                  <article
                    key={exam.id}
                    aria-labelledby={`exam-title-${exam.id}`}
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
                            {exam.availability === "completed" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : startable ? (
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {statusLabel}
                          </span>
                          <span className="text-slate-600">
                            {exam.language === "am" ? "አማርኛ" : "English"}
                          </span>
                        </div>

                        <h3 id={`exam-title-${exam.id}`} className="text-xl font-bold text-slate-950">
                          {meta.displayTitle}
                        </h3>

                        {exam.description && (
                          <p className="text-sm text-slate-700 leading-relaxed">{exam.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => readExamInstructions(exam)}
                          aria-expanded={instrOpen}
                          aria-controls={`exam-instr-${exam.id}`}
                          className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                          {isAm ? "መመሪያ አንብብ" : "Read Instructions"}
                        </button>

                        {startable ? (
                          <button
                            type="button"
                            onClick={() => requestStartExam(exam)}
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
                        ) : exam.availability === "completed" ? (
                          <Link
                            href="/student/results"
                            className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
                          >
                            <Award className="h-4 w-4" aria-hidden="true" />
                            {isAm ? "ታሪክ ይመልከቱ" : "View Submission"}
                          </Link>
                        ) : null}
                      </div>
                    </div>

                    {/* Structured Exam Metadata */}
                    <dl className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 text-sm sm:grid-cols-3">
                      <div className="flex items-center gap-2 text-slate-800">
                        <Calendar className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                        <div>
                          <dt className="sr-only">{isAm ? "ቀን እና ሰዓት" : "Date and time"}</dt>
                          <dd>{formatExamWindow(exam.start_time, exam.end_time, lang)}</dd>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-slate-800">
                        <Clock className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                        <div>
                          <dt className="sr-only">{isAm ? "ቆይታ" : "Duration"}</dt>
                          <dd>
                            {exam.duration_minutes} {isAm ? "ደቂቃ" : "minutes"}
                          </dd>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-slate-800">
                        <FileText className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                        <div>
                          <dt className="sr-only">{isAm ? "የጥያቄ ብዛት" : "Number of questions"}</dt>
                          <dd>
                            {exam.question_count} {isAm ? "ጥያቄዎች" : "questions"}
                          </dd>
                        </div>
                      </div>
                    </dl>

                    {instrOpen && (
                      <div
                        id={`exam-instr-${exam.id}`}
                        className="rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-900 space-y-1"
                      >
                        <p className="font-bold">
                          {isAm ? "የፈተና መመሪያዎች" : "Examination Instructions"}
                        </p>
                        <p className="leading-relaxed">
                          {exam.instructions?.trim() ||
                            (isAm
                              ? "ጥያቄዎችን በድምጽ፣ በቁልፍ ሰሌዳ ወይም በእጅ ምልክት መመለስ ይችላሉ። ከመላክዎ በፊት መልሶችዎን ያረጋግጡ።"
                              : "Answer each question by voice, keyboard, or hand gesture. Confirm each selection and review all answers before submitting.")}
                        </p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Exam History Section */}
        <section aria-labelledby="exam-history-heading" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="exam-history-heading" className="text-2xl font-bold text-slate-950">
                {isAm ? "የፈተና ታሪክ" : "Exam History"}
              </h2>
              <p className="text-sm text-slate-700">
                {isAm
                  ? "የተላኩ ፈተናዎች፣ የመላኪያ ሁኔታ እና የተፈቀዱ ውጤቶች።"
                  : "Completed examinations, submission status, and authorized results."}
              </p>
            </div>
            <Link
              href="/student/results"
              className="text-sm font-semibold text-brand-700 underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
            >
              {isAm ? "ሙሉ የውጤት ዝርዝር ይክፈቱ" : "Open Exam History & Results"}
            </Link>
          </div>

          {history.length === 0 ? (
            <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 text-base text-slate-800">
              {isAm ? "እስካሁን የተላከ ፈተና የለም።" : "You have not submitted any examinations yet."}
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((item) => {
                const meta = parseExamMetadata(item.exam_title, lang);
                const submittedDate = item.submitted_at
                  ? new Date(item.submitted_at).toLocaleString(isAm ? "am-ET" : "en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "";
                const statusText =
                  item.status === "graded"
                    ? isAm
                      ? "ታርሟል"
                      : "Graded"
                    : isAm
                    ? "ተልኳል"
                    : "Submitted";

                return (
                  <article
                    key={item.attempt_id}
                    className="rounded-2xl border-2 border-slate-200 bg-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                        <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-900">
                          {meta.subject}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-slate-900">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {statusText}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-950">{meta.displayTitle}</h3>
                      <p className="text-sm text-slate-700">
                        {submittedDate}
                        {item.receipt_code ? ` · ${isAm ? "ደረሰኝ" : "Receipt"}: ${item.receipt_code}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      {item.results_published ? (
                        <div className="text-left sm:text-right">
                          <p className="text-lg font-bold text-slate-950">
                            {item.total_score} / {item.max_score} ({item.percentage}%)
                          </p>
                          <Link
                            href="/student/results"
                            className="text-sm font-semibold text-brand-700 underline underline-offset-4 hover:text-brand-800"
                          >
                            {isAm ? "ዝርዝር ይመልከቱ" : "Review Answers"}
                          </Link>
                        </div>
                      ) : (
                        <p className="text-sm font-semibold text-slate-700">
                          {isAm ? "ውጤት ገና አልተለቀቀም" : "Results pending teacher release"}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Configurable Keyboard Shortcuts Modal */}
        {shortcutsOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-heading"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          >
            <div className="w-full max-w-lg rounded-2xl border-2 border-slate-950 bg-white p-6 space-y-5 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 id="shortcuts-heading" className="text-xl font-bold text-slate-950">
                    {isAm ? "የቁልፍ ሰሌዳ አቋራጮች" : "Keyboard Navigation & Shortcuts"}
                  </h2>
                  <p className="text-sm text-slate-700">
                    {isAm
                      ? "ከ NVDA ወይም Windows Narrator ጋር እንዳይጋጭ አቋራጮችን ማስተካከል ይችላሉ።"
                      : "Standard navigation keys plus customizable shortcuts designed to avoid screen-reader conflicts."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShortcutsOpen(false)}
                  aria-label={isAm ? "መስኮቱን ዝጋ" : "Close shortcuts dialog"}
                  className="rounded-lg border border-slate-300 p-2 text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-left">
                    <th className="py-2 font-bold text-slate-950">{isAm ? "ቁልፍ" : "Key"}</th>
                    <th className="py-2 font-bold text-slate-950">{isAm ? "ተግባር" : "Action"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  <tr>
                    <td className="py-2 font-mono font-semibold">Tab / Shift + Tab</td>
                    <td className="py-2">{isAm ? "ቀጣይ / ቀዳሚ ንጥል" : "Next / Previous element"}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-mono font-semibold">Enter</td>
                    <td className="py-2">{isAm ? "አዝራር ወይም አገናኝ ክፈት" : "Activate button or link"}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-mono font-semibold">Escape</td>
                    <td className="py-2">{isAm ? "ወደ ኋላ ተመለስ / መስኮት ዝጋ" : "Go back or close dialog"}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-mono font-semibold">{shortcutConfig.headingKey.toUpperCase()}</td>
                    <td className="py-2">{isAm ? "የገጹን ርዕስ አንብብ" : "Read page heading aloud"}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-mono font-semibold">{shortcutConfig.repeatKey.toUpperCase()}</td>
                    <td className="py-2">{isAm ? "የአሁኑን መረጃ ድገም" : "Repeat current summary"}</td>
                  </tr>
                </tbody>
              </table>

              <div className="space-y-3 border-t border-slate-200 pt-4">
                <label className="flex items-center gap-3 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    checked={shortcutConfig.customEnabled}
                    onChange={(e) =>
                      updateShortcutConfig({ ...shortcutConfig, customEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-400"
                  />
                  {isAm
                    ? "ባለ አንድ ቁልፍ አቋራጮችን አንቃ (ለNVDA አሰሳ ሁነታ ሊያጠፉት ይችላሉ)"
                    : "Enable single-key shortcuts (disable if using NVDA browse mode H key)"}
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-medium text-slate-800">
                    <span>{isAm ? "ርዕስ ማንበቢያ ቁልፍ" : "Heading Key"}</span>
                    <input
                      type="text"
                      maxLength={1}
                      value={shortcutConfig.headingKey}
                      onChange={(e) => {
                        const v = e.target.value.trim().toLowerCase();
                        if (v) updateShortcutConfig({ ...shortcutConfig, headingKey: v });
                      }}
                      className="mt-1 w-full rounded-lg border-2 border-slate-300 px-3 py-2 font-mono uppercase"
                    />
                  </label>
                  <label className="block text-sm font-medium text-slate-800">
                    <span>{isAm ? "መድገሚያ ቁልፍ" : "Repeat Key"}</span>
                    <input
                      type="text"
                      maxLength={1}
                      value={shortcutConfig.repeatKey}
                      onChange={(e) => {
                        const v = e.target.value.trim().toLowerCase();
                        if (v) updateShortcutConfig({ ...shortcutConfig, repeatKey: v });
                      }}
                      className="mt-1 w-full rounded-lg border-2 border-slate-300 px-3 py-2 font-mono uppercase"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShortcutsOpen(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500"
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  {isAm ? "ተዘጋ" : "Done"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
    </RoleGuard>
  );
}
