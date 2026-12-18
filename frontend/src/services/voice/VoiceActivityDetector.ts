/**
 * Real-time client Voice Activity Detection (VAD) using Web Audio API AnalyserNode.
 * Enables hands-free turn detection and instant barge-in interruption while the
 * assistant is speaking, without storing or uploading raw microphone audio.
 */
export class VoiceActivityDetector {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private speaking = false;
  private lastSpeechAt = 0;
  private speechStartedAt = 0;
  private running = false;

  async start(opts: {
    threshold?: number;
    silenceDurationMs?: number;
    onSpeechStart: () => void;
    onSpeechEnd: () => void;
    onLevel?: (level: number) => void;
    onPermissionDenied?: (reason: string) => void;
  }): Promise<boolean> {
    this.stop();

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      opts.onPermissionDenied?.("unsupported");
      return false;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch (err: any) {
      opts.onPermissionDenied?.(err?.name || "not-allowed");
      return false;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) {
      this.running = true;
      return true;
    }

    this.audioCtx = new Ctx();
    if (this.audioCtx.state === "suspended") {
      await this.audioCtx.resume().catch(() => {});
    }
    this.source = this.audioCtx.createMediaStreamSource(this.stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.75;
    this.source.connect(this.analyser);

    const data = new Uint8Array(this.analyser.fftSize);
    const threshold = opts.threshold ?? 0.032;
    const silenceMs = opts.silenceDurationMs ?? 720;
    this.running = true;

    const tick = () => {
      if (!this.running || !this.analyser) return;
      this.analyser.getByteTimeDomainData(data);
      let sumSquares = 0;
      for (let i = 0; i < data.length; i += 1) {
        const norm = (data[i] - 128) / 128;
        sumSquares += norm * norm;
      }
      const rms = Math.sqrt(sumSquares / data.length);
      opts.onLevel?.(Math.min(1, rms * 8));

      const now = performance.now();
      if (rms >= threshold) {
        this.lastSpeechAt = now;
        if (!this.speaking) {
          this.speaking = true;
          this.speechStartedAt = now;
          opts.onSpeechStart();
        }
      } else if (
        this.speaking &&
        now - this.lastSpeechAt >= silenceMs &&
        now - this.speechStartedAt >= 200
      ) {
        this.speaking = false;
        opts.onSpeechEnd();
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
    return true;
  }

  isUserSpeaking(): boolean {
    return this.speaking;
  }

  stop() {
    this.running = false;
    this.speaking = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }
}
