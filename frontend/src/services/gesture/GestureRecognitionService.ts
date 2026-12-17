import { GestureDetectionResult, HandPositionInfo } from "./HandDetectionService";

export interface GestureReliabilityConfig {
  holdFrames: number;
  cooldownMs: number;
  uncertainAnnounceIntervalMs: number;
  positionAnnounceIntervalMs: number;
}

export interface GesturePipelineCallbacks {
  onStableAction: (result: GestureDetectionResult) => void;
  onUncertain: (result: GestureDetectionResult) => void;
  onPositionGuidance?: (position: HandPositionInfo) => void;
  onHandPresenceChanged?: (detected: boolean) => void;
}

/**
 * Enforces stability checks, debouncing, duplicate-event prevention,
 * and spoken webcam positioning feedback for blind students.
 */
export class GestureRecognitionService {
  private config: GestureReliabilityConfig;
  private streakAction: string | null = null;
  private streakCount = 0;
  private lastTriggerAt = 0;
  private lastUncertainAt = 0;
  private lastPositionAt = 0;
  private lastHandDetected: boolean | null = null;

  constructor(config?: Partial<GestureReliabilityConfig>) {
    this.config = {
      holdFrames: config?.holdFrames ?? 2,
      cooldownMs: config?.cooldownMs ?? 1800,
      uncertainAnnounceIntervalMs: config?.uncertainAnnounceIntervalMs ?? 4500,
      positionAnnounceIntervalMs: config?.positionAnnounceIntervalMs ?? 6000,
    };
  }

  reset() {
    this.streakAction = null;
    this.streakCount = 0;
    this.lastTriggerAt = 0;
    this.lastHandDetected = null;
  }

  processFrameResult(
    res: GestureDetectionResult,
    callbacks: GesturePipelineCallbacks
  ) {
    const now = Date.now();

    if (this.lastHandDetected !== res.hand_detected) {
      this.lastHandDetected = res.hand_detected;
      callbacks.onHandPresenceChanged?.(res.hand_detected);
    }

    if (
      res.hand_detected &&
      res.hand_position &&
      res.hand_position.status !== "centered" &&
      now - this.lastPositionAt > this.config.positionAnnounceIntervalMs
    ) {
      this.lastPositionAt = now;
      callbacks.onPositionGuidance?.(res.hand_position);
    }

    if (!res.hand_detected || res.uncertain || !res.mapped_action) {
      this.streakAction = null;
      this.streakCount = 0;
      if (
        res.hand_detected &&
        res.uncertain &&
        now - this.lastUncertainAt > this.config.uncertainAnnounceIntervalMs
      ) {
        this.lastUncertainAt = now;
        callbacks.onUncertain(res);
      }
      return;
    }

    if (this.streakAction === res.mapped_action) {
      this.streakCount += 1;
    } else {
      this.streakAction = res.mapped_action;
      this.streakCount = 1;
    }

    if (
      this.streakCount >= this.config.holdFrames &&
      now - this.lastTriggerAt >= this.config.cooldownMs
    ) {
      this.lastTriggerAt = now;
      this.streakAction = null;
      this.streakCount = 0;
      callbacks.onStableAction(res);
    }
  }
}
