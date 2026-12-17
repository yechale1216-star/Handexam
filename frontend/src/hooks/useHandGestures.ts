"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  GestureDetectionResult,
  HandDetectionService,
  HandPositionInfo,
} from "@/services/gesture/HandDetectionService";
import { GestureRecognitionService } from "@/services/gesture/GestureRecognitionService";

export function useHandGestures(opts: {
  studentId?: number;
  active: boolean;
  holdFrames?: number;
  cooldownMs?: number;
  onStableAction?: (res: GestureDetectionResult) => void;
  onUncertain?: (res: GestureDetectionResult) => void;
  onPositionGuidance?: (pos: HandPositionInfo) => void;
  onHandPresenceChanged?: (detected: boolean) => void;
  onFrameResult?: (res: GestureDetectionResult) => void;
  onCameraError?: (msg: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const detectorRef = useRef<HandDetectionService | null>(null);
  const recognizerRef = useRef<GestureRecognitionService | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<GestureDetectionResult | null>(null);

  const callbacksRef = useRef(opts);
  callbacksRef.current = opts;

  useEffect(() => {
    recognizerRef.current = new GestureRecognitionService({
      holdFrames: opts.holdFrames ?? 2,
      cooldownMs: opts.cooldownMs ?? 1800,
    });
  }, [opts.cooldownMs, opts.holdFrames]);

  const handleResult = useCallback((res: GestureDetectionResult) => {
    setLastResult(res);
    callbacksRef.current.onFrameResult?.(res);
    recognizerRef.current?.processFrameResult(res, {
      onStableAction: (r) => callbacksRef.current.onStableAction?.(r),
      onUncertain: (r) => callbacksRef.current.onUncertain?.(r),
      onPositionGuidance: (p) => callbacksRef.current.onPositionGuidance?.(p),
      onHandPresenceChanged: (d) => callbacksRef.current.onHandPresenceChanged?.(d),
    });
  }, []);

  useEffect(() => {
    if (!opts.active) {
      detectorRef.current?.stop();
      recognizerRef.current?.reset();
      setCameraReady(false);
      return;
    }

    const videoEl = videoRef.current;
    const canvasEl = canvasRef.current;
    if (!videoEl || !canvasEl) return;

    const detector = new HandDetectionService();
    detectorRef.current = detector;
    setErrorMsg(null);

    detector.start(videoEl, canvasEl, {
      studentId: opts.studentId,
      onReady: () => setCameraReady(true),
      onResult: handleResult,
      onError: (msg) => {
        setErrorMsg(msg);
        callbacksRef.current.onCameraError?.(msg);
      },
    });

    return () => {
      detector.stop();
      recognizerRef.current?.reset();
      setCameraReady(false);
    };
  }, [handleResult, opts.active, opts.studentId]);

  return {
    videoRef,
    canvasRef,
    cameraReady,
    errorMsg,
    lastResult,
  };
}
