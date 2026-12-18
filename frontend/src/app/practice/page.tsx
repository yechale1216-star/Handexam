"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Send,
  Volume2,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AudioFeedback } from "@/components/accessibility/AudioFeedback";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { LangCode, SPEECH_PHRASES } from "@/lib/speech/i18n";
import { getUiText } from "@/lib/speech/translations";
import { InterpretedCommand } from "@/services/voice/CommandInterpreter";
import { ExaminationService } from "@/services/examination/ExaminationService";
import { AllowedAnswerMethod } from "@/services/examination/AnswerValidationService";
import { ExamQuestionItem } from "@/services/examination/QuestionReader";

interface PracticeQuestion extends ExamQuestionItem {
  correct_option: "A" | "B" | "C" | "D";
}

const PRACTICE_QUESTIONS: Record<LangCode, PracticeQuestion[]> = {
  en: [
    {
      id: 9001,
      order_index: 1,
      question_type: "mcq",
      prompt_text: "Which gas do plants primarily absorb from the air during photosynthesis?",
      options: [
        { key: "A", text: "Carbon dioxide" },
        { key: "B", text: "Oxygen" },
        { key: "C", text: "Nitrogen" },
        { key: "D", text: "Helium" },
      ],
      correct_option: "A",
      points: 1,
    },
    {
      id: 9002,
      order_index: 2,
      question_type: "mcq",
      prompt_text: "What is the boiling point of pure water at standard sea-level pressure?",
      options: [
        { key: "A", text: "50 degrees Celsius" },
        { key: "B", text: "100 degrees Celsius" },
        { key: "C", text: "150 degrees Celsius" },
        { key: "D", text: "0 degrees Celsius" },
      ],
      correct_option: "B",
      points: 1,
    },
    {
      id: 9003,
      order_index: 3,
      question_type: "mcq",
      prompt_text: "Which organ pumps blood throughout the human circulatory system?",
      options: [
        { key: "A", text: "Liver" },
        { key: "B", text: "Lung" },
        { key: "C", text: "Heart" },
        { key: "D", text: "Kidney" },
      ],
      correct_option: "C",
      points: 1,
    },
  ],
  am: [
    {
      id: 9001,
      order_index: 1,
      question_type: "mcq",
      prompt_text: "ተክሎች በፎቶሲንተሲስ ሂደት ከአየር የሚወስዱት ዋና ጋዝ የቱ ነው?",
      options: [
        { key: "A", text: "ካርቦን ዳይኦክሳይድ" },
        { key: "B", text: "ኦክሲጅን" },
        { key: "C", text: "ናይትሮጅን" },
        { key: "D", text: "ሂሊየም" },
      ],
      correct_option: "A",
      points: 1,
    },
    {
      id: 9002,
      order_index: 2,
      question_type: "mcq",
      prompt_text: "ንጹህ ውሃ በመደበኛ የባህር ጠለል ግፊት የሚፈላበት የሙቀት መጠን ስንት ነው?",
      options: [
        { key: "A", text: "50 ዲግሪ ሴልሺየስ" },
        { key: "B", text: "100 ዲግሪ ሴልሺየስ" },
        { key: "C", text: "150 ዲግሪ ሴልሺየስ" },
        { key: "D", text: "0 ዲግሪ ሴልሺየስ" },
      ],
      correct_option: "B",
      points: 1,
    },
    {
      id: 9003,
      order_index: 3,
      question_type: "mcq",
      prompt_text: "በሰውነት ውስጥ ደምን የሚያሰራጨው ዋና አካል የቱ ነው?",
      options: [
        { key: "A", text: "ጉበት" },
        { key: "B", text: "ሳንባ" },
        { key: "C", text: "ልብ" },
        { key: "D", text: "ኩላሊት" },
      ],
      correct_option: "C",
      points: 1,
    },
  ],
};

export default function PracticeExamPage() {
  const { assistant, snapshot } = useExamAccessibility("practice");
  const lang: LangCode = snapshot.assistantLanguage;
  const isAm = lang === "am";
  const t = getUiText(lang);

  const examService = useMemo(
    () => new ExaminationService(0, assistant),
    [assistant]
  );
  const [examSnap, setExamSnap] = useState(() =>
    examService.stateManager.getSnapshot()
  );
  const [confirmed, setConfirmed] = useState<Record<number, string>>({});
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submittedScore, setSubmittedScore] = useState<{
    correct: number;
    total: number;
  } | null>(null);

  const questions = PRACTICE_QUESTIONS[lang];
  const currentIdx = Math.min(examSnap.currentQuestionIndex, questions.length - 1);
  const currentQuestion = questions[currentIdx];
  const pendingRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsub = examService.stateManager.subscribe(setExamSnap);
    return unsub;
  }, [examService]);

  useEffect(() => {
    assistant.setActiveQuestion(currentQuestion);
  }, [assistant, currentQuestion]);

  // Read first practice question on entry
  useEffect(() => {
    examService.stateManager.transition("QUESTION_READING", {
      currentQuestionIndex: 0,
      pendingOption: null,
    });
    const intro = isAm
      ? "የልምምድ ፈተና ተጀምሯል። ምርጫ A እስከ D ይናገሩ ወይም ቁልፍ ሰሌዳ ይጠቀሙ።"
      : "Practice examination started. Listen to the question, then say Select option A through D, or press keys A through D.";
    assistant.speak(intro, {
      lang,
      onEnd: () => {
        examService.reader.readQuestionAndOptions(
          questions[0],
          0,
          questions.length,
          lang,
          () => examService.stateManager.transition("WAITING_FOR_SELECTION")
        );
      },
    });
    return () => {
      if (pendingRef.current) clearTimeout(pendingRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goQuestion = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= questions.length) return;
      if (pendingRef.current) clearTimeout(pendingRef.current);
      setSubmitConfirmOpen(false);
      examService.stateManager.transition("MOVING_TO_NEXT_QUESTION", {
        currentQuestionIndex: nextIdx,
        pendingOption: null,
        pendingMethod: null,
      });
      examService.reader.readQuestionAndOptions(
        questions[nextIdx],
        nextIdx,
        questions.length,
        lang,
        () => examService.stateManager.transition("WAITING_FOR_SELECTION")
      );
    },
    [examService, lang, questions]
  );

  const selectOption = useCallback(
    (key: string, method: AllowedAnswerMethod) => {
      const check = examService.validateSelection(currentQuestion, key, method);
      if (!check.valid) {
        assistant.feedback.error(check.reason || "Invalid selection.", { lang });
        return;
      }
      if (pendingRef.current) clearTimeout(pendingRef.current);
      setSubmitConfirmOpen(false);
      examService.announceSelectionPending(currentQuestion, key, method, null, lang);
    },
    [assistant.feedback, currentQuestion, examService, lang]
  );

  const confirmOption = useCallback(() => {
    const pendingOpt = examSnap.pendingOption;
    if (!pendingOpt || !currentQuestion) {
      assistant.feedback.warn(t.examMode.noPendingSpeech, { lang });
      return;
    }
    setConfirmed((prev) => ({ ...prev, [currentQuestion.id]: pendingOpt }));
    examService.stateManager.transition("ANSWER_SAVED", {
      pendingOption: null,
      pendingMethod: null,
    });
    assistant.feedback.confirm(SPEECH_PHRASES[lang].confirmedSaved(pendingOpt), { lang });
  }, [assistant.feedback, currentQuestion, examService.stateManager, examSnap.pendingOption, lang, t.examMode.noPendingSpeech]);

  const cancelPending = useCallback(() => {
    if (submitConfirmOpen) {
      setSubmitConfirmOpen(false);
      examService.stateManager.transition("WAITING_FOR_SELECTION");
      assistant.feedback.cancel(
        {
          en: "Submission cancelled. Continuing practice examination.",
          am: "መላክ ተሰርዟል። ልምምዱን ይቀጥሉ።",
        },
        { lang }
      );
      return;
    }
    examService.stateManager.transition("WAITING_FOR_SELECTION", {
      pendingOption: null,
      pendingMethod: null,
    });
    assistant.feedback.cancel(SPEECH_PHRASES[lang].cancelledSelection, { lang });
  }, [assistant.feedback, examService.stateManager, lang, submitConfirmOpen]);

  const finalizePracticeSubmit = useCallback(() => {
    let correct = 0;
    for (const q of questions) {
      if (confirmed[q.id] === q.correct_option) correct += 1;
    }
    setSubmitConfirmOpen(false);
    setSubmittedScore({ correct, total: questions.length });
    examService.stateManager.transition("EXAM_SUBMITTED");
    assistant.feedback.submit(
      {
        en: `Practice examination submitted! You scored ${correct} out of ${questions.length}. Say Repeat to hear your score again, or Go back to return home.`,
        am: `የልምምድ ፈተናው ተልኳል! ከ${questions.length} ጥያቄዎች ${correct} አግኝተዋል።`,
      },
      { lang }
    );
  }, [assistant.feedback, confirmed, examService.stateManager, lang, questions]);

  const requestSubmit = useCallback(() => {
    setSubmitConfirmOpen(true);
    examService.requestSubmissionConfirmation(
      Object.keys(confirmed).length,
      questions.length,
      lang
    );
  }, [confirmed, examService, lang, questions.length]);

  const handleVoiceCommand = useCallback(
    (cmd: InterpretedCommand): boolean => {
      switch (cmd.type) {
        case "SELECT_OPTION":
          if (cmd.selectedOption) {
            selectOption(cmd.selectedOption, "voice");
            return true;
          }
          return false;
        case "CONFIRM_ACTION":
          if (submitConfirmOpen) {
            finalizePracticeSubmit();
            return true;
          }
          confirmOption();
          return true;
        case "CANCEL_ACTION":
          cancelPending();
          return true;
        case "SUBMIT_EXAM":
          requestSubmit();
          return true;
        case "NAV_NEXT":
          goQuestion(currentIdx + 1);
          return true;
        case "NAV_PREV":
          goQuestion(currentIdx - 1);
          return true;
        case "NAV_REPEAT":
          examService.reader.readQuestionAndOptions(
            currentQuestion,
            currentIdx,
            questions.length,
            lang
          );
          return true;
        case "REPEAT_OPTIONS":
          examService.reader.readOptionsOnly(currentQuestion, lang);
          return true;
        case "READ_INSTRUCTIONS":
          assistant.speak(
            isAm
              ? "በልምምድ ሁኔታ ውስጥ ጥያቄውን ድገም፣ አማራጮቹን ድገም፣ ምርጫ ሀ እስከ መ፣ አረጋግጥ፣ ቀጣይ ጥያቄ ወይም ፈተና ላክ ማለት ይችላሉ።"
              : "In Practice Mode, say Read the question again, Repeat options, Select option A through D, Confirm answer, Next question, Previous question, or Submit examination.",
            { lang }
          );
          return true;
        default:
          return false;
      }
    },
    [
      assistant,
      cancelPending,
      confirmOption,
      currentIdx,
      currentQuestion,
      examService.reader,
      finalizePracticeSubmit,
      goQuestion,
      isAm,
      lang,
      questions.length,
      requestSubmit,
      selectOption,
      submitConfirmOpen,
    ]
  );

  useEffect(() => {
    return assistant.registerHandler("practice_mode", handleVoiceCommand);
  }, [assistant, handleVoiceCommand]);

  // Keyboard fallback matching real exam mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (submittedScore) return;
      const k = e.key.toLowerCase();
      if (k === "a" || k === "1") selectOption("A", "keyboard");
      else if (k === "b" || k === "2") selectOption("B", "keyboard");
      else if (k === "c" || k === "3") selectOption("C", "keyboard");
      else if (k === "d" || k === "4") selectOption("D", "keyboard");
      else if (e.key === "Enter") {
        e.preventDefault();
        if (submitConfirmOpen) finalizePracticeSubmit();
        else if (examSnap.pendingOption) confirmOption();
      } else if (e.key === "Escape" || e.key === "Backspace") {
        e.preventDefault();
        cancelPending();
      } else if (k === "r") {
        examService.reader.readQuestionAndOptions(currentQuestion, currentIdx, questions.length, lang);
      } else if (k === "n" || e.key === "ArrowRight") {
        goQuestion(currentIdx + 1);
      } else if (k === "p" || e.key === "ArrowLeft") {
        goQuestion(currentIdx - 1);
      } else if (k === "s") {
        requestSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cancelPending,
    confirmOption,
    currentIdx,
    currentQuestion,
    examService.reader,
    examSnap.pendingOption,
    finalizePracticeSubmit,
    goQuestion,
    lang,
    questions.length,
    requestSubmit,
    selectOption,
    submitConfirmOpen,
    submittedScore,
  ]);

  const restartPractice = () => {
    setConfirmed({});
    setSubmittedScore(null);
    setSubmitConfirmOpen(false);
    examService.stateManager.transition("IDLE", { currentQuestionIndex: 0, pendingOption: null });
    goQuestion(0);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar dark />
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <AudioFeedback />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-emerald-400 bg-slate-900 p-5">
          <div>
            <h1 className="text-2xl font-extrabold text-emerald-300">
              {isAm ? "የድምጽ እና የቁልፍ ሰሌዳ ልምምድ ፈተና" : "Voice-First Practice Examination"}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {isAm
                ? "ምርጫ ለመምረጥ «ምርጫ A/B/C/D» ይበሉ ወይም A–D ቁልፎችን ይጫኑ።"
                : 'Say "Select option A–D", "Confirm answer", "Next question", or use keyboard A–D and Enter.'}
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl border-2 border-white px-4 py-2 text-sm font-bold text-white hover:bg-white hover:text-black"
          >
            {isAm ? "ወደ መነሻ ተመለስ" : "Back Home"}
          </Link>
        </div>

        {submittedScore ? (
          <section
            aria-live="polite"
            className="rounded-2xl border-2 border-yellow-400 bg-slate-900 p-8 text-center space-y-5"
          >
            <h2 className="text-3xl font-extrabold text-yellow-300">
              {isAm ? "የልምምድ ውጤት" : "Practice Examination Complete"}
            </h2>
            <p className="text-xl font-bold">
              {isAm
                ? `ከ${submittedScore.total} ጥያቄዎች ${submittedScore.correct} መልሰዋል!`
                : `You scored ${submittedScore.correct} out of ${submittedScore.total}!`}
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <button
                type="button"
                onClick={restartPractice}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 font-extrabold text-black hover:bg-emerald-300"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                <span>{isAm ? "ልምምድ እንደገና ጀምር" : "Practice Again"}</span>
              </button>
              <Link
                href="/login"
                className="rounded-xl bg-yellow-400 px-6 py-3 font-extrabold text-black hover:bg-yellow-300"
              >
                {t.home.signInBtn}
              </Link>
            </div>
          </section>
        ) : (
          <section
            aria-label="Practice Question"
            className="rounded-2xl border-2 border-sky-400 bg-slate-900 p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-sky-900 px-4 py-1 text-sm font-bold text-sky-200">
                {t.examMode.questionBadge(currentIdx + 1, currentQuestion.points)}
              </span>
              <button
                type="button"
                onClick={() =>
                  examService.reader.readQuestionAndOptions(
                    currentQuestion,
                    currentIdx,
                    questions.length,
                    lang
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-extrabold text-black hover:bg-yellow-300"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>{t.examMode.readQuestion}</span>
              </button>
            </div>

            <h2 className="text-2xl font-bold text-white">{currentQuestion.prompt_text}</h2>

            <div className="space-y-3" role="radiogroup" aria-label="Answer options">
              {(currentQuestion.options || []).map((opt) => {
                const isPending = examSnap.pendingOption === opt.key;
                const isConfirmed = confirmed[currentQuestion.id] === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={isPending || isConfirmed}
                    onClick={() => selectOption(opt.key, "button")}
                    className={`flex w-full min-h-[64px] items-center justify-between gap-4 rounded-xl border-2 px-5 py-4 text-left text-lg font-bold transition ${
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
                    onClick={confirmOption}
                    className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-extrabold text-black hover:bg-emerald-400"
                  >
                    <Check className="h-5 w-5" aria-hidden="true" />
                    <span>{t.examMode.confirmBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={cancelPending}
                    className="flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 font-extrabold text-white hover:bg-red-500"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                    <span>{t.examMode.cancelBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {submitConfirmOpen && (
              <div
                role="region"
                aria-live="assertive"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-emerald-400 bg-emerald-950/80 p-4"
              >
                <p className="text-lg font-bold text-emerald-200">
                  {isAm
                    ? "የልምምድ ፈተናውን መላክን ማረጋገጥ ይፈልጋሉ?"
                    : "Confirm submitting your practice examination?"}
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={finalizePracticeSubmit}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-extrabold text-black hover:bg-emerald-300"
                  >
                    <Send className="h-5 w-5" aria-hidden="true" />
                    <span>{isAm ? "አዎ፣ ላክ" : "Yes, Submit"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={cancelPending}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 font-extrabold text-white hover:bg-red-500"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                    <span>{t.common.cancel}</span>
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
                onClick={requestSubmit}
                className="rounded-xl border-2 border-yellow-400 px-5 py-3 font-bold text-yellow-300 hover:bg-yellow-400 hover:text-black"
              >
                {t.examMode.submitFinal}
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
          </section>
        )}
      </main>
    </div>
  );
}
