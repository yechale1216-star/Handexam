import { API_BASE_URL, getLiveWebSocketUrl } from "@/lib/api";
import { AppLanguage } from "./LanguageService";

export type LiveConnectionState =
  | "disconnected"
  | "connecting"
  | "live"
  | "reconnecting"
  | "offline_fallback";

export interface SecureCommandProposal {
  intent: string;
  params?: Record<string, any>;
  requires_confirmation?: boolean;
}

export interface LiveSessionCallbacks {
  onConnectionChange?: (state: LiveConnectionState, mode: string) => void;
  onAssistantText?: (
    text: string,
    secureCommand: SecureCommandProposal | null,
    detectedLanguage?: AppLanguage | null
  ) => void;
  onAudioSpeakingChange?: (speaking: boolean) => void;
  onTurnComplete?: () => void;
  onError?: (msg: string) => void;
}

/**
 * LiveVoiceSessionService:
 * Manages full-duplex real-time conversation over backend WebSocket (or optional
 * server-brokered OpenAI Realtime WebRTC), streaming prosodic neural audio chunks,
 * instant barge-in interruption, and automatic network reconnect with offline fallback.
 */
export class LiveVoiceSessionService {
  private ws: WebSocket | null = null;
  private peerConn: RTCPeerConnection | null = null;
  private connectionState: LiveConnectionState = "disconnected";
  private mode = "neural_live_ws";
  private callbacks: LiveSessionCallbacks = {};
  private manualClose = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;

  private audioQueue: Array<{ url: string; text: string }> = [];
  private activeAudio: HTMLAudioElement | null = null;
  private activeTurnId = 0;
  private isPlayingAudio = false;
  private volume = 1.0;

  setCallbacks(callbacks: LiveSessionCallbacks) {
    this.callbacks = callbacks;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0.0, Math.min(1.0, vol));
    if (this.activeAudio) {
      this.activeAudio.volume = this.volume;
    }
  }

  getConnectionState(): LiveConnectionState {
    return this.connectionState;
  }

  getMode(): string {
    return this.mode;
  }

  isLive(): boolean {
    return (
      this.connectionState === "live" &&
      this.ws !== null &&
      this.ws.readyState === WebSocket.OPEN
    );
  }

  isStreamingAudio(): boolean {
    return this.isPlayingAudio || this.audioQueue.length > 0;
  }

  private setConnState(state: LiveConnectionState) {
    this.connectionState = state;
    this.callbacks.onConnectionChange?.(state, this.mode);
  }

  async connect(lang: AppLanguage): Promise<boolean> {
    if (typeof window === "undefined") return false;
    this.manualClose = false;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return true;
    }

    this.setConnState(
      this.reconnectAttempt > 0 ? "reconnecting" : "connecting"
    );

    try {
      const res = await fetch(`${API_BASE_URL}/api/live/session?lang=${lang}`, {
        method: "POST",
      });
      if (!res.ok) {
        this.setConnState("offline_fallback");
        return false;
      }
      const sessionMeta = await res.json();
      this.mode = sessionMeta.mode || "neural_live_ws";

      // If an ephemeral OpenAI Realtime WebRTC token is configured on backend, initialize WebRTC
      if (
        sessionMeta.mode === "openai_webrtc" &&
        sessionMeta.ephemeral_key &&
        typeof RTCPeerConnection !== "undefined"
      ) {
        const webrtcOk = await this.tryConnectWebRTC(sessionMeta);
        if (webrtcOk) {
          this.reconnectAttempt = 0;
          this.setConnState("live");
          return true;
        }
      }
    } catch {
      this.setConnState("offline_fallback");
      return false;
    }

    return this.connectWebSocket();
  }

  private async tryConnectWebRTC(meta: {
    ephemeral_key: string;
    webrtc_url: string;
  }): Promise<boolean> {
    try {
      const pc = new RTCPeerConnection();
      const audioEl = new Audio();
      audioEl.autoplay = true;
      pc.ontrack = (ev) => {
        audioEl.srcObject = ev.streams[0];
      };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpResp = await fetch(meta.webrtc_url, {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${meta.ephemeral_key}`,
          "Content-Type": "application/sdp",
        },
      });
      if (!sdpResp.ok) {
        pc.close();
        return false;
      }
      const answerSdp = await sdpResp.text();
      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
      this.peerConn = pc;
      return true;
    } catch {
      return false;
    }
  }

  private connectWebSocket(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const ws = new WebSocket(getLiveWebSocketUrl());
        this.ws = ws;

        const timeout = setTimeout(() => {
          if (ws.readyState !== WebSocket.OPEN) {
            this.setConnState("offline_fallback");
            resolve(false);
          }
        }, 3500);

        ws.onopen = () => {
          clearTimeout(timeout);
          this.reconnectAttempt = 0;
          this.mode = "neural_live_ws";
          this.setConnState("live");
          resolve(true);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            this.handleWsMessage(msg);
          } catch {
            // ignore malformed frame
          }
        };

        ws.onerror = () => {
          clearTimeout(timeout);
          if (this.connectionState !== "live") {
            this.setConnState("offline_fallback");
            resolve(false);
          }
        };

        ws.onclose = () => {
          clearTimeout(timeout);
          this.ws = null;
          if (!this.manualClose) {
            this.scheduleReconnect();
          } else {
            this.setConnState("disconnected");
          }
        };
      } catch {
        this.setConnState("offline_fallback");
        resolve(false);
      }
    });
  }

  private scheduleReconnect() {
    if (this.manualClose || this.reconnectTimer) return;
    if (this.reconnectAttempt >= 4) {
      this.setConnState("offline_fallback");
      return;
    }
    const delayMs = Math.min(8000, 1000 * 2 ** this.reconnectAttempt);
    this.reconnectAttempt += 1;
    this.setConnState("reconnecting");
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connectWebSocket();
    }, delayMs);
  }

  private handleWsMessage(msg: any) {
    if (msg.type === "assistant_turn") {
      this.activeTurnId = Number(msg.turn_id || 0);
      const detLang =
        msg.detected_language === "am" || msg.detected_language === "en"
          ? (msg.detected_language as AppLanguage)
          : null;
      this.callbacks.onAssistantText?.(
        msg.reply || "",
        msg.secure_command || null,
        detLang
      );
      return;
    }

    if (msg.type === "audio_chunk") {
      if (Number(msg.turn_id) !== this.activeTurnId) return;
      if (msg.audio_base64) {
        const bytes = Uint8Array.from(atob(msg.audio_base64), (c) =>
          c.charCodeAt(0)
        );
        const blob = new Blob([bytes], { type: "audio/mpeg" });
        const url = URL.createObjectURL(blob);
        this.audioQueue.push({ url, text: msg.text || "" });
        if (!this.isPlayingAudio) {
          void this.drainAudioQueue();
        }
      }
      return;
    }

    if (msg.type === "turn_complete") {
      if (!this.isPlayingAudio && this.audioQueue.length === 0) {
        this.callbacks.onTurnComplete?.();
      }
    }
  }

  private async drainAudioQueue() {
    if (this.isPlayingAudio) return;
    this.isPlayingAudio = true;
    this.callbacks.onAudioSpeakingChange?.(true);

    while (this.audioQueue.length > 0) {
      const next = this.audioQueue.shift();
      if (!next) break;
      await new Promise<void>((resolve) => {
        const audio = new Audio(next.url);
        audio.volume = this.volume;
        this.activeAudio = audio;
        const cleanup = () => {
          if (this.activeAudio === audio) this.activeAudio = null;
          URL.revokeObjectURL(next.url);
          resolve();
        };
        audio.onended = cleanup;
        audio.onerror = cleanup;
        audio.play().catch(cleanup);
      });
    }

    this.isPlayingAudio = false;
    this.callbacks.onAudioSpeakingChange?.(false);
    this.callbacks.onTurnComplete?.();
  }

  sendContext(ctx: {
    context: string;
    lang: AppLanguage;
    voice_id?: string;
    rate?: number;
    available_exams?: string[];
    question?: any;
    pending_confirmation?: string | null;
  }) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "context", ...ctx }));
    }
  }

  sendTranscript(text: string, lang: AppLanguage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(
      JSON.stringify({
        type: "user_transcript",
        text,
        lang,
      })
    );
    return true;
  }

  /**
   * Instant Barge-In: clears queued audio, pauses current stream, and tells
   * the backend to abort any remaining synthesis chunks for the interrupted turn.
   */
  interrupt() {
    this.activeTurnId += 1;
    for (const item of this.audioQueue) {
      URL.revokeObjectURL(item.url);
    }
    this.audioQueue = [];
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.src = "";
      this.activeAudio = null;
    }
    if (this.isPlayingAudio) {
      this.isPlayingAudio = false;
      this.callbacks.onAudioSpeakingChange?.(false);
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "interrupt" }));
    }
  }

  disconnect() {
    this.manualClose = true;
    this.interrupt();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.peerConn) {
      this.peerConn.close();
      this.peerConn = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setConnState("disconnected");
  }
}
