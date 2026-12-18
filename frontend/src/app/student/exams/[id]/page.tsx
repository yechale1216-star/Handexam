"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Volume2,
  Clock,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Send,
  Camera,
  HelpCircle,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import {
  CameraGesturePanel,
  GestureDetectionResult,
  HandPositionInfo,
} from "@/components/CameraGesturePanel";
import { AudioFeedback } from "@/components/accessibility/AudioFeedback";
import { useAuth } from "@/lib/auth/AuthProvider";
import { SPEECH_PHRASES, LangCode } from "@/lib/speech/i18n";
import { getUiText } from "@/lib/speech/translations";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { loadShortcutConfig } from "@/hooks/useStudentShortcuts";
import { InterpretedCommand } from "@/services/voice/CommandInterpreter";
import {
  ExamSessionSnapshot,
  ExamStateManager,
} from "@/services/examination/ExamStateManager";
import {
  ExamQuestionItem,
  QuestionReader,
} from "@/services/examination/QuestionReader";
import { AnswerController } from "@/services/examination/AnswerController";
import {
  AllowedAnswerMethod,
  AnswerValidationService,
} from "@/services/examination/AnswerValidationService";

export default function TakeExamPage() {
  const params = useParams<{ id: string }>();
  const examIdNum = Number(params.id);
  const router = useRouter();
  const { user } = useAuth();

  const stateManager = useMemo(() => new ExamStateManager(examIdNum), [examIdNum]);
  const validator = useMemo(() => new AnswerValidationService(), []);
  const answerController = useMemo(
    () => new AnswerController(stateManager),
    [stateManager]
  );

  const [examSnap, setExamSnap] = useState<ExamSessionSnapshot>(() =>
    stateManager.getSnapshot()
  );
  const [exam, setExam] = useState<any>(null);
  const [questions, setQuestions] = useState<ExamQuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [writtenDraft, setWrittenDraft] = useState<string>("");
  const [cameraActive, setCameraActive] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitConfirmPending, setSubmitConfirmPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const warnedMilestonesRef = useRef<Set<number>>(new Set());
  const pendingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return stateManager.subscribe(setExamSnap);
  }, [stateManager]);

  const currentIdx = examSnap.currentQuestionIndex;
  const currentQuestion = questions[currentIdx] || null;
  const confirmedAnswer = currentQuestion ? answers[currentQuestion.id] : null;
  const attemptId = examSnap.attemptId;

  // Navigation-only voice commands inside Examination Mode (answers are strictly blocked!)
  const readerRef = useRef<QuestionReader | null>(null);

  const { assistant, snapshot } = useExamAccessibility("exam_mode");
  const assistantLang: LangCode = snapshot.assistantLanguage;
  const examLang: LangCode = (exam?.language === "am" ? "am" : "en") as LangCode;
  const t = getUiText(assistantLang);

  useEffect(() => {
    readerRef.current = new QuestionReader(assistant);
  }, [assistant]);

  const goQuestion = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= questions.length) return;
      if (pendingTimeoutRef.current) clearTimeout(pendingTimeoutRef.current);
      setReviewOpen(false);
      setSubmitConfirmPending(false);
      stateManager.transition("MOVING_TO_NEXT_QUESTION", {
        currentQuestionIndex: nextIdx,
        pendingOption: null,
        pendingMethod: null,
        pendingConfidence: null,
      });
      stateManager.transition("QUESTION_READING");
      readerRef.current?.readQuestionAndOptions(
        questions[nextIdx],
        nextIdx,
        questions.length,
        examLang,
        () => stateManager.transition("WAITING_FOR_SELECTION")
      );
    },
    [examLang, questions, stateManager]
  );

  // Start or resume attempt
  useEffect(() => {
    let active = true;
    stateManager.transition("EXAM_LOADING");

    apiFetch<any>(`/api/student/exams/${params.id}/start`, { method: "POST" })
      .then((res) => {
        if (!active) return;
        setExam(res.exam);
        setQuestions(res.questions || []);
        setRemainingSeconds(res.remaining_seconds || 0);

        const ansMap: Record<number, any> = {};
        for (const a of res.answers || []) {
          ansMap[a.question_id] = a;
        }
        setAnswers(ansMap);

        const safeIdx = Math.min(
          stateManager.getSnapshot().currentQuestionIndex,
          Math.max(0, (res.questions?.length || 1) - 1)
        );
        if (res.questions?.[safeIdx]) {
          setWrittenDraft(ansMap[res.questions[safeIdx].id]?.written_response || "");
        }

        const qLang: LangCode = res.exam?.language === "am" ? "am" : "en";
        assistant.setExamLanguage(qLang);
        setLoading(false);

        stateManager.transition("EXAM_INSTRUCTIONS", {
          attemptId: res.attempt_id,
          currentQuestionIndex: safeIdx,
        });
        readerRef.current?.readInstructions(
          res.exam.title,
          res.exam.instructions,
          res.questions.length,
          Math.ceil((res.remaining_seconds || 0) / 60),
          qLang
        );
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err.message);
        setLoading(false);
        assistant.speak(SPEECH_PHRASES[assistantLang].errorPrefix(err.message), {
          earcon: "error",
        });
      });

    return () => {
      active = false;
      if (pendingTimeoutRef.current) clearTimeout(pendingTimeoutRef.current);
    };
  }, [assistant, assistantLang, params.id, stateManager]);

  // Keep written draft and live assistant question context synced
  useEffect(() => {
    if (!currentQuestion) return;
    setWrittenDraft(answers[currentQuestion.id]?.written_response || "");
    assistant.setActiveQuestion(currentQuestion);
  }, [answers, assistant, currentIdx, currentQuestion]);

  const handleSubmitExam = useCallback(async () => {
    if (!attemptId || submitting || examSnap.state === "EXAM_SUBMITTED") return;
    setSubmitting(true);
    stateManager.transition("EXAM_SUBMIT_CONFIRMATION");
    try {
      const res = await apiFetch<any>(`/api/student/attempts/${attemptId}/submit`, {
        method: "POST",
      });
      stateManager.transition("EXAM_SUBMITTED");
      stateManager.clearStorage();
      assistant.speak(
        SPEECH_PHRASES[assistantLang].submittedOk(
          res.receipt_code,
          res.answered_count,
          res.total_questions
        ),
        { lang: assistantLang, earcon: "submit" }
      );
      router.push(
        `/student/exams/${params.id}/submitted?receipt=${encodeURIComponent(
          res.receipt_code
        )}&answered=${res.answered_count}&total=${res.total_questions}`
      );
    } catch (err: any) {
      setErrorMsg(err.message);
      assistant.speak(SPEECH_PHRASES[assistantLang].errorPrefix(err.message), {
        lang: assistantLang,
        earcon: "error",
      });
      setSubmitting(false);
    }
  }, [
    assistant,
    assistantLang,
    attemptId,
    examSnap.state,
    params.id,
    router,
    stateManager,
    submitting,
  ]);

  // Server-synchronized countdown timer
  useEffect(() => {
    if (loading || !attemptId) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitExam();
          return 0;
        }
        const next = prev - 1;
        if (
          (next === 300 || next === 60 || next === 30) &&
          !warnedMilestonesRef.current.has(next)
        ) {
          warnedMilestonesRef.current.add(next);
          assistant.speak(
            SPEECH_PHRASES[assistantLang].remainingTime(
              Math.floor(next / 60),
              next % 60
            ),
            { lang: assistantLang, earcon: "warning" }
          );
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [assistant, assistantLang, attemptId, handleSubmitExam, loading]);

  const cancelSelection = useCallback(() => {
    if (pendingTimeoutRef.current) clearTimeout(pendingTimeoutRef.current);
    if (submitConfirmPending) {
      setSubmitConfirmPending(false);
      stateManager.transition("WAITING_FOR_SELECTION");
      assistant.feedback.cancel(
        {
          en: "Submission cancelled. Continuing your examination.",
          am: "መላክ ተሰርዟል። ፈተናዎን ይቀጥሉ።",
        },
        { lang: assistantLang }
      );
      return;
    }
    stateManager.transition("WAITING_FOR_SELECTION", {
      pendingOption: null,
      pendingMethod: null,
      pendingConfidence: null,
    });
    assistant.speak(SPEECH_PHRASES[assistantLang].cancelledSelection, {
      lang: assistantLang,
      earcon: "cancel",
    });
  }, [assistant, assistantLang, stateManager, submitConfirmPending]);

  const selectOptionPending = useCallback(
    (
      key: string,
      method: AllowedAnswerMethod,
      confidence: number | null = null
    ) => {
      const check = validator.validateSelection(
        currentQuestion,
        key,
        method,
        stateManager.getState()
      );
      if (!check.valid) {
        assistant.speak(check.reason || "Invalid selection.", {
          lang: assistantLang,
          earcon: "error",
        });
        return;
      }

      if (pendingTimeoutRef.current) clearTimeout(pendingTimeoutRef.current);
      const optObj = currentQuestion?.options?.find((o) => o.key === key);
      stateManager.transition("ANSWER_SELECTED", {
        pendingOption: key,
        pendingMethod: method,
        pendingConfidence: confidence,
      });
      stateManager.transition("WAITING_FOR_CONFIRMATION");
      assistant.speak(SPEECH_PHRASES[examLang].selectedPending(key, optObj?.text), {
        lang: examLang,
        earcon: "select",
      });

      // Gesture confirmation timeout handling (20s)
      pendingTimeoutRef.current = setTimeout(() => {
        if (stateManager.getState() === "WAITING_FOR_CONFIRMATION") {
          stateManager.transition("WAITING_FOR_SELECTION", {
            pendingOption: null,
            pendingMethod: null,
            pendingConfidence: null,
          });
          assistant.speak(t.examMode.timeoutCleared, {
            lang: assistantLang,
            earcon: "uncertain",
          });
        }
      }, 20000);
    },
    [
      assistant,
      assistantLang,
      currentQuestion,
      examLang,
      stateManager,
      validator,
    ]
  );

  const confirmSelection = useCallback(async () => {
    if (!attemptId || !currentQuestion) return;
    if (pendingTimeoutRef.current) clearTimeout(pendingTimeoutRef.current);

    if (currentQuestion.question_type === "mcq") {
      const pendingOpt = examSnap.pendingOption;
      const pendingMethod = examSnap.pendingMethod || "button";
      if (!pendingOpt) {
        assistant.speak(t.examMode.noPendingSpeech, {
          lang: assistantLang,
          earcon: "uncertain",
        });
        return;
      }
      try {
        const saved = await answerController.confirmMcqAnswer({
          attemptId,
          question: currentQuestion,
          selectedOption: pendingOpt,
          method: pendingMethod,
          confidence: examSnap.pendingConfidence,
        });
        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: saved }));
        assistant.speak(SPEECH_PHRASES[assistantLang].confirmedSaved(pendingOpt), {
          lang: assistantLang,
          earcon: "confirm",
        });
      } catch (err: any) {
        setErrorMsg(err.message);
        assistant.speak(SPEECH_PHRASES[assistantLang].errorPrefix(err.message), {
          lang: assistantLang,
          earcon: "error",
        });
      }
    } else {
      try {
        const saved = await answerController.saveWrittenAnswer({
          attemptId,
          question: currentQuestion,
          writtenResponse: writtenDraft,
        });
        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: saved }));
        assistant.speak(t.examMode.writtenSavedSpeech, {
          lang: assistantLang,
          earcon: "confirm",
        });
      } catch (err: any) {
        setErrorMsg(err.message);
        assistant.speak(SPEECH_PHRASES[assistantLang].errorPrefix(err.message), {
          lang: assistantLang,
          earcon: "error",
        });
      }
    }
  }, [
    answerController,
    assistant,
    assistantLang,
    attemptId,
    currentQuestion,
    examSnap.pendingConfidence,
    examSnap.pendingMethod,
    examSnap.pendingOption,
    writtenDraft,
  ]);

  // Hand gesture handler: answers AND separate navigation gestures
  const handleStableGesture = useCallback(
    (res: GestureDetectionResult) => {
      switch (res.mapped_action) {
        case "SELECT_A":
          selectOptionPending("A", "gesture", res.confidence);
          break;
        case "SELECT_B":
          selectOptionPending("B", "gesture", res.confidence);
          break;
        case "SELECT_C":
          selectOptionPending("C", "gesture", res.confidence);
          break;
        case "SELECT_D":
          selectOptionPending("D", "gesture", res.confidence);
          break;
        case "CONFIRM":
          confirmSelection();
          break;
        case "CANCEL":
          cancelSelection();
          break;
        case "NAV_NEXT":
          goQuestion(currentIdx + 1);
          break;
        case "NAV_PREV":
          goQuestion(currentIdx - 1);
          break;
        case "NAV_REPEAT":
          if (currentQuestion) {
            readerRef.current?.readQuestionAndOptions(
              currentQuestion,
              currentIdx,
              questions.length,
              examLang
            );
          }
          break;
      }
    },
    [
      cancelSelection,
      confirmSelection,
      currentIdx,
      currentQuestion,
      examLang,
      goQuestion,
      questions.length,
      selectOptionPending,
    ]
  );

  const handlePositionGuidance = useCallback(
    (pos: HandPositionInfo) => {
      assistant.speak(
        assistantLang === "am" ? pos.guidance_am : pos.guidance_en,
        { lang: assistantLang, interrupt: false }
      );
    },
    [assistant, assistantLang]
  );

  const handleHandPresence = useCallback(
    (detected: boolean) => {
      assistant.speak(
        detected ? t.examMode.handDetected : t.examMode.noHand,
        { lang: assistantLang, interrupt: false }
      );
    },
    [assistant, assistantLang, t.examMode.handDetected, t.examMode.noHand]
  );

  // Accessible non-voice keyboard fallback (never conflicts with textarea typing or screen-reader chords)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") {
        if (e.key === "Escape") target?.blur();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const k = e.key.toLowerCase();
      const shortcutCfg = loadShortcutConfig();

      if (e.key === "Escape") {
        if (examSnap.pendingOption || submitConfirmPending) {
          e.preventDefault();
          cancelSelection();
          return;
        }
        if (reviewOpen) {
          e.preventDefault();
          setReviewOpen(false);
          return;
        }
      }

      if (k === "a" || k === "1") selectOptionPending("A", "keyboard");
      else if (k === "b" || k === "2") selectOptionPending("B", "keyboard");
      else if (k === "c" || k === "3") {
        if (currentQuestion?.question_type === "mcq") selectOptionPending("C", "keyboard");
      } else if (k === "d" || k === "4") selectOptionPending("D", "keyboard");
      else if (e.key === "Enter" && examSnap.pendingOption) {
        e.preventDefault();
        confirmSelection();
      } else if (e.key === "Enter" && submitConfirmPending) {
        e.preventDefault();
        setSubmitConfirmPending(false);
        void handleSubmitExam();
      } else if (e.key === "Backspace" && examSnap.pendingOption) {
        e.preventDefault();
        cancelSelection();
      } else if (shortcutCfg.customEnabled && k === shortcutCfg.headingKey && currentQuestion) {
        e.preventDefault();
        const headingSpeech =
          assistantLang === "am"
            ? `${exam?.title || "ፈተና"}። ጥያቄ ${currentIdx + 1} ከ ${questions.length}።`
            : `${exam?.title || "Examination"}. Question ${currentIdx + 1} of ${questions.length}.`;
        assistant.speak(headingSpeech, { lang: assistantLang, interrupt: true });
      } else if (
        ((shortcutCfg.customEnabled && k === shortcutCfg.repeatKey) || k === "r") &&
        currentQuestion
      ) {
        e.preventDefault();
        readerRef.current?.readQuestionAndOptions(
          currentQuestion,
          currentIdx,
          questions.length,
          examLang
        );
      } else if (k === "t") {
        readerRef.current?.readRemainingTime(remainingSeconds, assistantLang);
      } else if (k === "n" || e.key === "ArrowRight") {
        goQuestion(currentIdx + 1);
      } else if (k === "p" || e.key === "ArrowLeft") {
        goQuestion(currentIdx - 1);
      } else if (k === "s") {
        setReviewOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    assistant,
    assistantLang,
    cancelSelection,
    confirmSelection,
    currentIdx,
    currentQuestion,
    exam?.title,
    examLang,
    examSnap.pendingOption,
    goQuestion,
    handleSubmitExam,
    questions.length,
    remainingSeconds,
    reviewOpen,
    selectOptionPending,
    submitConfirmPending,
  ]);

  const answeredCount = useMemo(
    () => Object.values(answers).filter((a) => a?.is_confirmed).length,
    [answers]
  );

  const handleVoiceExamCommand = useCallback(
    (cmd: InterpretedCommand): boolean => {
      if (!currentQuestion) return false;
      switch (cmd.type) {
        case "SELECT_OPTION":
          if (cmd.selectedOption) {
            setSubmitConfirmPending(false);
            selectOptionPending(cmd.selectedOption, "voice");
            return true;
          }
          return false;
        case "CONFIRM_ACTION":
          if (submitConfirmPending) {
            setSubmitConfirmPending(false);
            void handleSubmitExam();
            return true;
          }
          void confirmSelection();
          return true;
        case "CANCEL_ACTION":
          cancelSelection();
          return true;
        case "SUBMIT_EXAM":
          setReviewOpen(true);
          setSubmitConfirmPending(true);
          stateManager.transition("EXAM_SUBMIT_CONFIRMATION");
          assistant.feedback.warn(
            {
              en: `You have answered ${answeredCount} of ${questions.length} questions. You are about to submit your examination. Would you like to confirm submission? Say Confirm or Yes to submit, or Cancel to keep working.`,
              am: `ከ${questions.length} ጥያቄዎች ${answeredCount} መልሰዋል። ፈተናዎን ሊልኩ ነው። መላክን ማረጋገጥ ይፈልጋሉ? ለመላክ አረጋግጥ ወይም አዎ ይበሉ፣ ወይም ለመቀጠል ሰርዝ ይበሉ።`,
            },
            { lang: assistantLang }
          );
          return true;
        case "NAV_NEXT":
          goQuestion(currentIdx + 1);
          return true;
        case "NAV_PREV":
          goQuestion(currentIdx - 1);
          return true;
        case "NAV_REPEAT":
          readerRef.current?.readQuestionAndOptions(
            currentQuestion,
            currentIdx,
            questions.length,
            examLang
          );
          return true;
        case "REPEAT_OPTIONS":
          readerRef.current?.readOptionsOnly(currentQuestion, examLang);
          return true;
        case "READ_INSTRUCTIONS":
          if (exam) {
            readerRef.current?.readInstructions(
              exam.title,
              exam.instructions,
              questions.length,
              Math.ceil(remainingSeconds / 60),
              examLang
            );
          }
          return true;
        case "CHECK_TIME":
          readerRef.current?.readRemainingTime(remainingSeconds, assistantLang);
          return true;
        default:
          return false;
      }
    },
    [
      answeredCount,
      assistant.feedback,
      assistantLang,
      cancelSelection,
      confirmSelection,
      currentIdx,
      currentQuestion,
      exam,
      examLang,
      goQuestion,
      handleSubmitExam,
      questions.length,
      remainingSeconds,
      selectOptionPending,
      stateManager,
      submitConfirmPending,
    ]
  );

  useEffect(() => {
    return assistant.registerHandler("exam_mode_nav", handleVoiceExamCommand);
  }, [assistant, handleVoiceExamCommand]);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;

  return (
    <RoleGuard allowedRoles={["student"]}>
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar dark />
        <main id="main-content" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-5">
          <AudioFeedback />

          {loading ? (
            <p role="status" className="py-12 text-center text-xl font-bold">
              {t.examMode.loading}
            </p>
          ) : errorMsg && !exam ? (
            <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-950 p-6">
              <h1 className="text-2xl font-bold text-red-200">{t.examMode.unableTitle}</h1>
              <p className="mt-2">{errorMsg}</p>
            </div>
          ) : (
            <>
              <section
                aria-label="Examination controls and timer"
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-yellow-400 bg-slate-900 p-4"
              >
                <div>
                  <h1 className="text-2xl font-extrabold text-yellow-300">{exam?.title}</h1>
                  <p className="text-sm text-slate-300">
                    {t.examMode.questionProgress(
                      currentIdx + 1,
                      questions.length,
                      answeredCount,
                      examSnap.state
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => readerRef.current?.readRemainingTime(remainingSeconds, assistantLang)}
                    aria-label={SPEECH_PHRASES[assistantLang].remainingTime(mins, secs)}
                    className="flex items-center gap-2 rounded-xl border-2 border-sky-400 bg-slate-950 px-4 py-3 font-mono text-lg font-extrabold text-sky-300"
                  >
                    <Clock className="h-5 w-5" aria-hidden="true" />
                    <span>
                      {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCameraActive((v) => !v)}
                    aria-pressed={cameraActive}
                    className={`flex items-center gap-2 rounded-xl px-4 py-3 font-bold ${
                      cameraActive
                        ? "bg-emerald-500 text-black"
                        : "border-2 border-emerald-400 text-emerald-300"
                    }`}
                  >
                    <Camera className="h-5 w-5" aria-hidden="true" />
                    <span>{cameraActive ? t.examMode.cameraOn : t.examMode.cameraOff}</span>
                  </button>
                </div>
              </section>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-red-400 bg-red-950 p-4 font-bold text-red-200"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-3">
                <section
                  aria-label="Current Question"
                  className="lg:col-span-2 rounded-2xl border-2 border-sky-400 bg-slate-900 p-6 space-y-6"
                >
                  {currentQuestion && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="rounded-full bg-sky-900 px-4 py-1 text-sm font-bold text-sky-200">
                          {t.examMode.questionBadge(currentIdx + 1, currentQuestion.points)}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              readerRef.current?.readQuestionAndOptions(
                                currentQuestion,
                                currentIdx,
                                questions.length,
                                examLang
                              )
                            }
                            className="flex items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-extrabold text-black hover:bg-yellow-300"
                          >
                            <Volume2 className="h-5 w-5" aria-hidden="true" />
                            <span>{t.examMode.readQuestion}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              assistant.speak(
                                SPEECH_PHRASES[assistantLang].currentSelection(
                                  confirmedAnswer?.selected_option || null
                                ),
                                { lang: assistantLang }
                              )
                            }
                            className="flex items-center gap-1 rounded-xl border border-slate-500 px-3 py-2 text-sm font-semibold hover:bg-slate-800"
                          >
                            <HelpCircle className="h-4 w-4" aria-hidden="true" />
                            <span>{t.examMode.checkAnswer}</span>
                          </button>
                        </div>
                      </div>

                      <h2 className="text-2xl font-bold leading-snug text-white">
                        {currentQuestion.prompt_text}
                      </h2>

                      {currentQuestion.audio_url && (
                        <div className="rounded-xl bg-slate-950 p-3">
                          <p className="mb-2 text-xs font-bold uppercase text-sky-300">
                            {t.examMode.teacherAudio}
                          </p>
                          <audio
                            controls
                            src={`${API_BASE_URL}${currentQuestion.audio_url}`}
                            className="w-full"
                          />
                        </div>
                      )}

                      {currentQuestion.question_type === "mcq" ? (
                        <div className="space-y-3" role="radiogroup" aria-label="Answer options">
                          {(currentQuestion.options || []).map((opt) => {
                            const isPending = examSnap.pendingOption === opt.key;
                            const isConfirmed = confirmedAnswer?.selected_option === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                role="radio"
                                aria-checked={isPending || isConfirmed}
                                onClick={() => selectOptionPending(opt.key, "button")}
                                className={`flex w-full min-h-[68px] items-center justify-between gap-4 rounded-xl border-2 px-5 py-4 text-left text-lg font-bold transition ${
                                  isPending
                                    ? "border-yellow-300 bg-yellow-400 text-black"
                                    : isConfirmed
                                    ? "border-emerald-400 bg-emerald-950 text-emerald-200"
                                    : "border-slate-700 bg-slate-950 text-white hover:border-sky-400"
                                }`}
                              >
                                <span>
                                  <span className="mr-3 inline-block rounded bg-slate-800 px-3 py-1 text-yellow-300">
                                    {opt.key}
                                  </span>
                                  {opt.text}
                                </span>
                                {isPending && (
                                  <span className="text-sm uppercase">{t.examMode.pendingConfirm}</span>
                                )}
                                {!isPending && isConfirmed && (
                                  <span className="text-sm uppercase text-emerald-300">
                                    {t.examMode.confirmed}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <label htmlFor="written-ans" className="block font-bold text-yellow-300">
                            {t.examMode.writtenLabel}
                          </label>
                          <textarea
                            id="written-ans"
                            rows={5}
                            value={writtenDraft}
                            onChange={(e) => setWrittenDraft(e.target.value)}
                            placeholder={t.examMode.writtenPlaceholder}
                            className="w-full rounded-xl border-2 border-slate-600 bg-slate-950 p-4 text-lg text-white focus:border-yellow-400"
                          />
                          <button
                            type="button"
                            onClick={confirmSelection}
                            className="rounded-xl bg-emerald-500 px-6 py-4 text-base font-extrabold text-black hover:bg-emerald-400"
                          >
                            {t.examMode.saveWritten}
                          </button>
                        </div>
                      )}

                      {examSnap.pendingOption && (
                        <div
                          role="region"
                          aria-live="assertive"
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-yellow-300 bg-yellow-950/70 p-4"
                        >
                          <p className="text-lg font-bold text-yellow-200">
                            {t.examMode.pendingBanner(examSnap.pendingOption)}
                          </p>
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={confirmSelection}
                              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-extrabold text-black hover:bg-emerald-400"
                            >
                              <Check className="h-5 w-5" aria-hidden="true" />
                              <span>{t.examMode.confirmBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={cancelSelection}
                              className="flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 font-extrabold text-white hover:bg-red-500"
                            >
                              <X className="h-5 w-5" aria-hidden="true" />
                              <span>{t.examMode.cancelBtn}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700 pt-4">
                        <button
                          type="button"
                          disabled={currentIdx === 0}
                          onClick={() => goQuestion(currentIdx - 1)}
                          className="flex items-center gap-2 rounded-xl border-2 border-slate-500 px-5 py-3 font-bold disabled:opacity-40"
                        >
                          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                          <span>{t.examMode.prevBtn}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReviewOpen((v) => !v);
                            assistant.speak(
                              t.examMode.reviewSpeech(answeredCount, questions.length)
                            );
                          }}
                          className="rounded-xl border-2 border-yellow-400 px-5 py-3 font-bold text-yellow-300 hover:bg-yellow-400 hover:text-black"
                        >
                          {t.examMode.reviewBtn}
                        </button>

                        <button
                          type="button"
                          disabled={currentIdx === questions.length - 1}
                          onClick={() => goQuestion(currentIdx + 1)}
                          className="flex items-center gap-2 rounded-xl border-2 border-slate-500 px-5 py-3 font-bold disabled:opacity-40"
                        >
                          <span>{t.examMode.nextBtn}</span>
                          <ChevronRight className="h-5 w-5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </section>

                <aside className="space-y-4">
                  <CameraGesturePanel
                    studentId={user?.id}
                    active={cameraActive}
                    holdFrames={2}
                    onStableAction={handleStableGesture}
                    onPositionGuidance={handlePositionGuidance}
                    onHandPresenceChanged={handleHandPresence}
                    onUncertain={() =>
                      assistant.speak(SPEECH_PHRASES[assistantLang].uncertainGesture, {
                        lang: assistantLang,
                        earcon: "uncertain",
                      })
                    }
                    onCameraError={(msg) => assistant.speak(msg, { earcon: "error" })}
                  />

                  <div className="rounded-xl border-2 border-slate-700 bg-slate-900 p-4 text-sm space-y-2">
                    <h3 className="font-bold text-yellow-300">{t.examMode.rulesTitle}</h3>
                    <p>{t.examMode.rulesAnswers}</p>
                    <p>{t.examMode.rulesGestureNav}</p>
                    <p>{t.examMode.rulesVoiceNav}</p>
                    <p>{t.examMode.rulesKeyboard}</p>
                  </div>
                </aside>
              </div>

              {reviewOpen && (
                <section
                  aria-label="Examination Review and Submit"
                  className="rounded-2xl border-2 border-emerald-400 bg-slate-900 p-6 space-y-4"
                >
                  <h2 className="text-2xl font-extrabold text-emerald-300">
                    {t.examMode.reviewTitle}
                  </h2>
                  <p className="text-slate-200">
                    {t.examMode.reviewDesc(answeredCount, questions.length)}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-5">
                    {questions.map((q, idx) => {
                      const a = answers[q.id];
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => goQuestion(idx)}
                          className={`rounded-lg border p-3 text-left text-sm font-bold ${
                            a?.is_confirmed
                              ? "border-emerald-400 bg-emerald-950 text-emerald-200"
                              : "border-amber-400 bg-amber-950 text-amber-200"
                          }`}
                        >
                          Q{idx + 1}:{" "}
                          {a?.selected_option ||
                            (a?.written_response
                              ? t.examMode.writtenShort
                              : t.examMode.unansweredShort)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSubmitExam}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-8 py-4 text-lg font-extrabold text-black hover:bg-emerald-400 disabled:opacity-60"
                    >
                      <Send className="h-5 w-5" aria-hidden="true" />
                      <span>{submitting ? t.examMode.submitting : t.examMode.submitFinal}</span>
                    </button>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </RoleGuard>
  );
}
