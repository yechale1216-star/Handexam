import { apiFetch, getCVWebSocketUrl } from "@/lib/api";

export interface HandPositionInfo {
  status: string;
  cx: number;
  cy: number;
  palm_scale: number;
  guidance_en: string;
  guidance_am: string;
}

export interface GestureDetectionResult {
  hand_detected: boolean;
  detected_gesture: string | null;
  mapped_action: string | null;
  confidence: number;
  uncertain: boolean;
  message: string;
  message_am?: string | null;
  normalized_vector?: number[] | null;
  hand_position?: HandPositionInfo | null;
  engine: string;
}

/**
 * Privacy-first webcam frame capture and landmark/frame transport.
 * Never persists video or images to disk or storage.
 */
export class HandDetectionService {
  private stream: MediaStream | null = null;
  private ws: WebSocket | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;

  async start(
    videoEl: HTMLVideoElement,
    canvasEl: HTMLCanvasElement,
    opts: {
      studentId?: number;
      intervalMs?: number;
      onResult: (res: GestureDetectionResult) => void;
      onReady: () => void;
      onError: (msg: string) => void;
    }
  ): Promise<void> {
    this.stop();

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      opts.onError(
        "Camera API is unavailable in this browser. Use keyboard or accessible button controls."
      );
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false,
      });
      videoEl.srcObject = this.stream;
      await videoEl.play();
      opts.onReady();
    } catch (err: any) {
      const msg =
        err?.name === "NotAllowedError"
          ? "Camera permission denied. Enable camera access or use keyboard/tactile controls."
          : "Unable to access camera device. Use keyboard keys A-D, Enter, and Escape instead.";
      opts.onError(msg);
      return;
    }

    try {
      const ws = new WebSocket(getCVWebSocketUrl());
      ws.onmessage = (event) => {
        this.busy = false;
        try {
          const data: GestureDetectionResult = JSON.parse(event.data);
          opts.onResult(data);
        } catch {
          // ignore malformed packet
        }
      };
      ws.onerror = () => {
        this.busy = false;
      };
      this.ws = ws;
    } catch {
      this.ws = null;
    }

    this.timer = setInterval(async () => {
      if (this.busy || videoEl.readyState < 2) return;
      const ctx = canvasEl.getContext("2d");
      if (!ctx) return;

      canvasEl.width = 320;
      canvasEl.height = 240;
      ctx.drawImage(videoEl, 0, 0, 320, 240);
      const imageBase64 = canvasEl.toDataURL("image/jpeg", 0.7);

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.busy = true;
        this.ws.send(
          JSON.stringify({ image_base64: imageBase64, student_id: opts.studentId })
        );
      } else {
        this.busy = true;
        try {
          const res = await apiFetch<GestureDetectionResult>("/api/cv/analyze", {
            method: "POST",
            body: JSON.stringify({
              image_base64: imageBase64,
              student_id: opts.studentId,
            }),
          });
          opts.onResult(res);
        } catch {
          // ignore transient frame error
        } finally {
          this.busy = false;
        }
      }
    }, opts.intervalMs ?? 550);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.busy = false;
  }
}
