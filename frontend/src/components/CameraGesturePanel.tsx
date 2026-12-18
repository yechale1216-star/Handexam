"use client";

import React from "react";
import { Camera, CameraOff, Hand } from "lucide-react";
import { useHandGestures } from "@/hooks/useHandGestures";
import {
  GestureDetectionResult,
  HandPositionInfo,
} from "@/services/gesture/HandDetectionService";

import { useSpeech } from "@/lib/speech/SpeechProvider";
import { getUiText } from "@/lib/speech/translations";

export type { GestureDetectionResult, HandPositionInfo };

interface CameraGesturePanelProps {
  studentId?: number;
  active: boolean;
  holdFrames?: number;
  cooldownMs?: number;
  onStableAction?: (result: GestureDetectionResult) => void;
  onUncertain?: (result: GestureDetectionResult) => void;
  onPositionGuidance?: (pos: HandPositionInfo) => void;
  onHandPresenceChanged?: (detected: boolean) => void;
  onFrameResult?: (result: GestureDetectionResult) => void;
  onCameraError?: (message: string) => void;
}

export function CameraGesturePanel({
  studentId,
  active,
  holdFrames = 2,
  cooldownMs = 1800,
  onStableAction,
  onUncertain,
  onPositionGuidance,
  onHandPresenceChanged,
  onFrameResult,
  onCameraError,
}: CameraGesturePanelProps) {
  const { language } = useSpeech();
  const t = getUiText(language);
  const { videoRef, canvasRef, cameraReady, errorMsg, lastResult } = useHandGestures({
    studentId,
    active,
    holdFrames,
    cooldownMs,
    onStableAction,
    onUncertain,
    onPositionGuidance,
    onHandPresenceChanged,
    onFrameResult,
    onCameraError,
  });

  return (
    <div className="rounded-xl border-2 border-slate-700 bg-slate-900 p-4 text-white">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {cameraReady ? (
            <Camera className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          ) : (
            <CameraOff className="h-5 w-5 text-amber-400" aria-hidden="true" />
          )}
          <span className="font-bold">
            {cameraReady
              ? t.camera.activePrivacy
              : active
              ? t.camera.starting
              : t.camera.paused}
          </span>
        </div>
        {lastResult?.hand_detected && (
          <span className="rounded-full bg-sky-900 px-3 py-1 text-xs font-bold text-sky-200">
            {lastResult.detected_gesture?.replace(/_/g, " ")} (
            {Math.round(lastResult.confidence * 100)}%)
          </span>
        )}
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-lg border-2 border-amber-400 bg-amber-950/60 p-4 text-sm font-semibold text-amber-200"
        >
          {errorMsg}
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-lg bg-black">
          <video
            ref={videoRef}
            muted
            playsInline
            aria-label={t.camera.feedAria}
            className="h-48 w-full -scale-x-100 object-cover"
          />
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        </div>
      )}

      <div
        aria-live="polite"
        className="mt-3 flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-200"
      >
        <Hand className="h-4 w-4 shrink-0 text-yellow-300" aria-hidden="true" />
        <span>
          {lastResult
            ? lastResult.hand_position && lastResult.hand_position.status !== "centered"
              ? language === "am"
                ? lastResult.hand_position.guidance_am
                : lastResult.hand_position.guidance_en
              : language === "am" && lastResult.message_am
              ? lastResult.message_am
              : lastResult.message
            : t.camera.defaultPrompt}
        </span>
      </div>
    </div>
  );
}
