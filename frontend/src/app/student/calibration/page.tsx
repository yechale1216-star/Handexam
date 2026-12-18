"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Volume2, RotateCcw } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import {
  CameraGesturePanel,
  GestureDetectionResult,
  HandPositionInfo,
} from "@/components/CameraGesturePanel";
import { useAuth } from "@/lib/auth/AuthProvider";
import { SPEECH_PHRASES } from "@/lib/speech/i18n";
import { getUiText } from "@/lib/speech/translations";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";
import { GestureCalibrationService } from "@/services/gesture/GestureCalibrationService";

const ACTIONS = [
  { id: "SELECT_A", label: "Select Option A", labelAm: "ምርጫ ሀ (A)" },
  { id: "SELECT_B", label: "Select Option B", labelAm: "ምርጫ ለ (B)" },
  { id: "SELECT_C", label: "Select Option C", labelAm: "ምርጫ ሐ (C)" },
  { id: "SELECT_D", label: "Select Option D", labelAm: "ምርጫ መ (D)" },
  { id: "CONFIRM", label: "Confirm Answer", labelAm: "መልስ አረጋግጥ" },
  { id: "CANCEL", label: "Cancel / Change Selection", labelAm: "ምርጫ ሰርዝ" },
  { id: "NAV_NEXT", label: "Next Question (Navigation)", labelAm: "ቀጣይ ጥያቄ" },
  { id: "NAV_PREV", label: "Previous Question (Navigation)", labelAm: "ያለፈውን ጥያቄ" },
  { id: "NAV_REPEAT", label: "Repeat Question (Navigation)", labelAm: "ጥያቄውን ድገም" },
];

const calibrationService = new GestureCalibrationService();

export default function GestureCalibrationPage() {
  const { user } = useAuth();
  const { assistant, snapshot } = useExamAccessibility("calibration");
  const lang = snapshot.assistantLanguage;
  const t = getUiText(lang);

  const [catalog, setCatalog] = useState<any[]>([]);
  const [actionToGesture, setActionToGesture] = useState<Record<string, string>>({
    SELECT_A: "one_finger",
    SELECT_B: "two_fingers",
    SELECT_C: "three_fingers",
    SELECT_D: "four_fingers",
    CONFIRM: "open_palm",
    CANCEL: "fist",
    NAV_NEXT: "thumbs_up",
    NAV_PREV: "thumb_index_l",
    NAV_REPEAT: "pinky_up",
  });
  const [threshold, setThreshold] = useState(0.72);
  const [templates, setTemplates] = useState<Record<string, number[]>>({});
  const [verifiedActions, setVerifiedActions] = useState<Record<string, boolean>>({});
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      calibrationService.loadVocabulary(),
      calibrationService.loadProfile(),
    ]).then(([vocabRes, profile]) => {
      setCatalog(vocabRes.gestures || []);
      if (profile?.vocabulary_json) {
        const rev: Record<string, string> = {};
        for (const [g, act] of Object.entries<string>(profile.vocabulary_json)) {
          rev[act] = g;
        }
        setActionToGesture((prev) => ({ ...prev, ...rev }));
      }
      if (profile?.confidence_threshold) {
        setThreshold(profile.confidence_threshold);
      }
      if (profile?.custom_templates_json) {
        setTemplates(profile.custom_templates_json);
      }
    });
  }, []);

  const currentAction = ACTIONS[activeStepIdx];
  const expectedGestureId = actionToGesture[currentAction.id];
  const expectedGestureMeta = catalog.find((g) => g.id === expectedGestureId);

  const speakCurrentStep = useCallback(() => {
    const desc =
      lang === "am"
        ? expectedGestureMeta?.description_am
        : expectedGestureMeta?.description_en;
    const actionLabel = lang === "am" ? currentAction.labelAm : currentAction.label;
    assistant.speak(
      lang === "am"
        ? `ደረጃ ${activeStepIdx + 1} ከ${ACTIONS.length}፡ ${actionLabel}። ${desc || ""}`
        : `Calibration step ${activeStepIdx + 1} of ${ACTIONS.length}: ${actionLabel}. ${desc || ""}`
    );
  }, [activeStepIdx, assistant, currentAction.label, currentAction.labelAm, expectedGestureMeta, lang]);

  const handlePositionGuidance = useCallback(
    (pos: HandPositionInfo) => {
      assistant.speak(lang === "am" ? pos.guidance_am : pos.guidance_en, {
        interrupt: false,
      });
    },
    [assistant, lang]
  );

  const handleHandPresence = useCallback(
    (detected: boolean) => {
      assistant.speak(
        detected
          ? lang === "am"
            ? "እጅዎ ታይቷል።"
            : "Hand detected in camera view."
          : lang === "am"
          ? "እጅዎ አይታይም። እጅዎን ከካሜራው ፊት መሃል ያድርጉ።"
          : "Hand not visible. Center one hand about 40 centimeters in front of the camera.",
        { interrupt: false }
      );
    },
    [assistant, lang]
  );

  const handleFrameResult = useCallback(
    (res: GestureDetectionResult) => {
      if (!cameraActive || !res.hand_detected || res.uncertain) return;
      if (res.detected_gesture === expectedGestureId && res.confidence >= threshold) {
        if (res.normalized_vector) {
          setTemplates((prev) => ({
            ...prev,
            [expectedGestureId]: res.normalized_vector!,
          }));
        }
        setVerifiedActions((prev) => ({ ...prev, [currentAction.id]: true }));
        assistant.speak(
          SPEECH_PHRASES[lang].calibrationSuccess(
            lang === "am" ? currentAction.labelAm : currentAction.label
          ),
          { earcon: "confirm" }
        );
        if (activeStepIdx < ACTIONS.length - 1) {
          setActiveStepIdx((i) => i + 1);
        } else {
          setCameraActive(false);
          assistant.speak(
            lang === "am"
              ? "ሁሉም የእጅ ምልክቶች ተረጋግጠዋል። መገለጫዎን ያስቀምጡ።"
              : "All nine answer and navigation gestures verified! Save your calibration profile now."
          );
        }
      }
    },
    [
      activeStepIdx,
      assistant,
      cameraActive,
      currentAction.id,
      currentAction.label,
      currentAction.labelAm,
      expectedGestureId,
      lang,
      threshold,
    ]
  );

  const handleSaveProfile = async (markCalibrated = true) => {
    const vocabulary_json: Record<string, string> = {};
    for (const [act, gest] of Object.entries(actionToGesture)) {
      vocabulary_json[gest] = act;
    }
    try {
      await calibrationService.saveProfile({
        vocabulary_json,
        custom_templates_json: templates,
        confidence_threshold: threshold,
        is_calibrated: markCalibrated,
      });
      const msg =
        lang === "am"
          ? "የእጅ ምልክት ማስተካከያዎ በተሳካ ሁኔታ ተቀምጧል።"
          : "Personalized gesture calibration profile saved.";
      setStatusMsg(msg);
      assistant.speak(msg, { earcon: "confirm" });
    } catch (e: any) {
      setStatusMsg(e.message);
      assistant.speak(e.message, { earcon: "error" });
    }
  };

  return (
    <RoleGuard allowedRoles={["student"]}>
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar dark />
        <main id="main-content" className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-yellow-300">
                {t.calibration.title}
              </h1>
              <p className="mt-1 text-slate-200">{t.calibration.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCameraActive((v) => !v);
                if (!cameraActive) {
                  assistant.speak(SPEECH_PHRASES[lang].calibrationStart);
                }
              }}
              className="rounded-xl bg-yellow-400 px-6 py-4 text-base font-bold text-black hover:bg-yellow-300"
            >
              {cameraActive ? t.calibration.pauseCam : t.calibration.startCam}
            </button>
          </div>

          {statusMsg && (
            <div role="status" className="rounded-xl border-2 border-emerald-400 bg-emerald-950 p-4 font-bold text-emerald-200">
              {statusMsg}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border-2 border-sky-400 bg-slate-900 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-sky-300">
                  {t.calibration.stepHeading(
                    activeStepIdx + 1,
                    ACTIONS.length,
                    lang === "am" ? currentAction.labelAm : currentAction.label
                  )}
                </h2>
                <button
                  type="button"
                  onClick={speakCurrentStep}
                  className="flex items-center gap-1 rounded-lg border border-sky-400 px-3 py-2 text-sm font-bold text-sky-300"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t.calibration.repeatInstruction}</span>
                </button>
              </div>

              <p className="rounded-lg bg-slate-950 p-4 text-base text-slate-200">
                {lang === "am"
                  ? expectedGestureMeta?.description_am
                  : expectedGestureMeta?.description_en}
              </p>

              <CameraGesturePanel
                studentId={user?.id}
                active={cameraActive}
                onFrameResult={handleFrameResult}
                onPositionGuidance={handlePositionGuidance}
                onHandPresenceChanged={handleHandPresence}
                onCameraError={(msg) => assistant.speak(msg, { earcon: "error" })}
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setVerifiedActions((prev) => ({ ...prev, [currentAction.id]: true }));
                    if (activeStepIdx < ACTIONS.length - 1) setActiveStepIdx((i) => i + 1);
                  }}
                  className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold hover:bg-slate-800"
                >
                  {t.calibration.markNext}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveStepIdx(0);
                    setVerifiedActions({});
                  }}
                  className="flex items-center gap-1 rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold hover:bg-slate-800"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{t.calibration.restartSteps}</span>
                </button>
              </div>
            </section>

            <section className="rounded-2xl border-2 border-yellow-400 bg-slate-900 p-6 space-y-4">
              <h2 className="text-xl font-bold text-yellow-300">
                {t.calibration.mappingTitle}
              </h2>
              <p className="text-sm text-slate-300">{t.calibration.mappingDesc}</p>

              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {ACTIONS.map((act, idx) => (
                  <div
                    key={act.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                      idx === activeStepIdx
                        ? "border-yellow-400 bg-slate-800"
                        : "border-slate-700 bg-slate-950"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {verifiedActions[act.id] && (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-label="Verified" />
                      )}
                      <span className="font-bold text-sm">
                        {lang === "am" ? act.labelAm : act.label}
                      </span>
                    </div>
                    <select
                      aria-label={lang === "am" ? act.labelAm : act.label}
                      value={actionToGesture[act.id]}
                      onChange={(e) =>
                        setActionToGesture({ ...actionToGesture, [act.id]: e.target.value })
                      }
                      className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-white"
                    >
                      {catalog.map((g) => (
                        <option key={g.id} value={g.id}>
                          {lang === "am" ? g.label_am : g.label_en}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <label htmlFor="cal-thresh" className="block text-sm font-bold">
                  {t.calibration.thresholdLabel(Math.round(threshold * 100))}
                </label>
                <input
                  id="cal-thresh"
                  type="range"
                  min="0.55"
                  max="0.90"
                  step="0.02"
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="mt-2 w-full"
                />
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleSaveProfile(true)}
                  className="rounded-xl bg-emerald-500 px-6 py-3 font-bold text-black hover:bg-emerald-400"
                >
                  {t.calibration.saveBtn}
                </button>
                <Link
                  href="/student/exams"
                  className="rounded-xl border-2 border-white px-5 py-3 font-bold text-white hover:bg-white hover:text-black"
                >
                  {t.calibration.goExams}
                </Link>
              </div>
            </section>
          </div>
        </main>
      </div>
    </RoleGuard>
  );
}
