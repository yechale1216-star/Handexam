import { API_BASE_URL } from "@/lib/api";
import { EarconKind, playEarcon } from "@/lib/speech/earcons";
import { AppLanguage } from "./LanguageService";

export type AmharicNeuralVoiceId = "am-ET-MekdesNeural" | "am-ET-AmehaNeural";
export type EnglishNeuralVoiceId =
  | "en-US-AvaMultilingualNeural"
  | "en-US-AndrewMultilingualNeural"
  | "en-US-EmmaMultilingualNeural"
  | "en-US-AriaNeural";
export type NeuralVoiceId = AmharicNeuralVoiceId | EnglishNeuralVoiceId;

const STORAGE_AM_VOICE = "handexam_am_neural_voice";
const STORAGE_EN_VOICE = "handexam_en_neural_voice";

export interface TTSOptions {
  lang?: AppLanguage;
  rate?: number;
  volume?: number;
  interrupt?: boolean;
  earcon?: EarconKind;
  voiceId?: NeuralVoiceId;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason?: string) => void;
}

export interface TTSAdapter {
  readonly name: string;
  isAvailable(): boolean;
  hasVoiceForLanguage(lang: AppLanguage): boolean;
  speak(
    text: string,
    opts: Required<Pick<TTSOptions, "lang" | "rate" | "volume" | "interrupt">>,
    onStart: () => void,
    onEnd: () => void,
    onError: (reason?: string) => void
  ): void;
  stop(): void;
}

class WebSpeechTTSAdapter implements TTSAdapter {
  readonly name = "web_speech_synthesis";
  private voices: SpeechSynthesisVoice[] = [];
  private listenersReady = false;

  constructor() {
    this.refreshVoices();
  }

  refreshVoices() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) this.voices = list;
    };
    load();
    if (!this.listenersReady) {
      this.listenersReady = true;
      window.speechSynthesis.addEventListener("voiceschanged", load);
    }
  }

  getVoices(): SpeechSynthesisVoice[] {
    this.refreshVoices();
    return this.voices;
  }

  isAvailable(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  private findVoiceForLanguage(lang: AppLanguage): SpeechSynthesisVoice | undefined {
    const voices = this.getVoices();
    const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace("_", "-");
    if (lang === "am") {
      return (
        voices.find((v) => norm(v) === "am-et") ||
        voices.find((v) => norm(v).startsWith("am"))
      );
    }
    const enVoices = voices.filter((v) => norm(v).startsWith("en"));
    return (
      enVoices.find((v) =>
        /natural|google us english|aria|jenny|samantha|zira/i.test(v.name)
      ) ||
      voices.find((v) => norm(v) === "en-us") ||
      enVoices[0] ||
      voices.find((v) => v.default) ||
      voices[0]
    );
  }

  hasVoiceForLanguage(lang: AppLanguage): boolean {
    const prefix = lang === "am" ? "am" : "en";
    return this.getVoices().some((v) =>
      v.lang.toLowerCase().replace("_", "-").startsWith(prefix)
    );
  }

  speak(
    text: string,
    opts: Required<Pick<TTSOptions, "lang" | "rate" | "volume" | "interrupt">>,
    onStart: () => void,
    onEnd: () => void,
    onError: (reason?: string) => void
  ) {
    if (!this.isAvailable()) {
      onError("speech_synthesis_unavailable");
      onEnd();
      return;
    }
    if (opts.interrupt) {
      window.speechSynthesis.cancel();
    }
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = Math.max(0.5, Math.min(2.0, opts.rate));
    utt.volume = Math.max(0.0, Math.min(1.0, opts.volume));
    utt.lang = opts.lang === "am" ? "am-ET" : "en-US";

    const match = this.findVoiceForLanguage(opts.lang);
    if (match) {
      utt.voice = match;
    }

    utt.onstart = onStart;
    utt.onend = onEnd;
    utt.onerror = (event: SpeechSynthesisErrorEvent) => {
      onError(event?.error || "tts_error");
      onEnd();
    };
    window.speechSynthesis.speak(utt);
  }

  stop() {
    if (this.isAvailable()) {
      window.speechSynthesis.cancel();
    }
  }
}

class NeuralBackendTTSAdapter {
  private currentAudio: HTMLAudioElement | null = null;
  private abortController: AbortController | null = null;
  private audioCache = new Map<string, string>();
  private backendAvailable: boolean | null = null;
  private lastProbeAt = 0;
  private sequenceId = 0;

  isAvailable(): boolean {
    if (this.backendAvailable === false && Date.now() - this.lastProbeAt > 10000) {
      void this.probeAvailability();
    }
    return this.backendAvailable === true;
  }

  canAttempt(): boolean {
    if (this.backendAvailable === false && Date.now() - this.lastProbeAt > 10000) {
      return true;
    }
    return this.backendAvailable !== false;
  }

  async probeAvailability(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    this.lastProbeAt = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${API_BASE_URL}/api/tts/voices`, {
        method: "GET",
        signal: controller.signal,
      });
      clearTimeout(timer);
      this.backendAvailable = res.ok;
      return res.ok;
    } catch {
      this.backendAvailable = false;
      return false;
    }
  }

  stop() {
    this.sequenceId += 1;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = "";
      this.currentAudio = null;
    }
  }

  async speak(
    text: string,
    opts: {
      lang: AppLanguage;
      rate: number;
      volume: number;
      voiceId: NeuralVoiceId;
      interrupt: boolean;
    },
    onStart: () => void,
    onEnd: () => void,
    onError: (reason?: string) => void,
    onFallback: () => void
  ) {
    if (typeof window === "undefined") {
      onEnd();
      return;
    }

    if (opts.interrupt) {
      this.stop();
    }
    const seq = ++this.sequenceId;
    const cacheKey = `${opts.lang}|${opts.voiceId}|${opts.rate.toFixed(1)}|${text}`;

    try {
      let blobUrl = this.audioCache.get(cacheKey);
      if (!blobUrl) {
        const controller = new AbortController();
        this.abortController = controller;
        const fetchTimer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(`${API_BASE_URL}/api/tts/speak`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            lang: opts.lang,
            rate: opts.rate,
            voice: opts.voiceId,
          }),
          signal: controller.signal,
        });
        clearTimeout(fetchTimer);

        if (seq !== this.sequenceId) return;
        if (!res.ok) {
          this.backendAvailable = false;
          onFallback();
          return;
        }
        const blob = await res.blob();
        if (seq !== this.sequenceId) return;
        this.backendAvailable = true;
        blobUrl = URL.createObjectURL(blob);
        this.audioCache.set(cacheKey, blobUrl);
        if (this.audioCache.size > 40) {
          const oldestKey = this.audioCache.keys().next().value;
          if (oldestKey) {
            const oldestUrl = this.audioCache.get(oldestKey);
            if (oldestUrl) URL.revokeObjectURL(oldestUrl);
            this.audioCache.delete(oldestKey);
          }
        }
      }

      const audio = new Audio(blobUrl);
      audio.volume = Math.max(0.0, Math.min(1.0, opts.volume));
      this.currentAudio = audio;

      let started = false;
      audio.onplay = () => {
        if (seq !== this.sequenceId) return;
        started = true;
        onStart();
      };
      audio.onended = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        if (seq !== this.sequenceId) return;
        onEnd();
      };
      audio.onerror = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        if (seq !== this.sequenceId) return;
        onFallback();
      };

      await audio.play();
      if (!started && seq === this.sequenceId) {
        onStart();
      }
    } catch (err: any) {
      if (seq !== this.sequenceId) return;
      if (err?.name === "AbortError") {
        // Timeout or manual abort -> fall back to browser Web Speech API
        onFallback();
        return;
      }
      if (err?.name === "NotAllowedError") {
        onError("not-allowed");
        return;
      }
      this.backendAvailable = false;
      onFallback();
    }
  }
}

export class TextToSpeechService {
  private webAdapter: WebSpeechTTSAdapter;
  private neuralAdapter: NeuralBackendTTSAdapter;
  private rate = 1.0;
  private volume = 1.0;
  private earconsEnabled = true;
  private amharicVoice: AmharicNeuralVoiceId = "am-ET-MekdesNeural";
  private englishVoice: EnglishNeuralVoiceId = "en-US-AvaMultilingualNeural";
  private lastUtterance = "";
  private speaking = false;
  private stateListeners = new Set<(speaking: boolean, lastText: string) => void>();

  constructor() {
    this.webAdapter = new WebSpeechTTSAdapter();
    this.neuralAdapter = new NeuralBackendTTSAdapter();
    if (typeof window !== "undefined") {
      try {
        const savedVoice = localStorage.getItem(STORAGE_AM_VOICE);
        if (
          savedVoice === "am-ET-MekdesNeural" ||
          savedVoice === "am-ET-AmehaNeural"
        ) {
          this.amharicVoice = savedVoice;
        }
        const savedEnVoice = localStorage.getItem(STORAGE_EN_VOICE);
        if (
          savedEnVoice === "en-US-AvaMultilingualNeural" ||
          savedEnVoice === "en-US-AndrewMultilingualNeural" ||
          savedEnVoice === "en-US-EmmaMultilingualNeural" ||
          savedEnVoice === "en-US-AriaNeural"
        ) {
          this.englishVoice = savedEnVoice;
        }
      } catch {
        // ignore storage errors
      }
      void this.neuralAdapter.probeAvailability().then(() => this.notify());
    }
  }

  subscribe(fn: (speaking: boolean, lastText: string) => void): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  private notify() {
    for (const fn of this.stateListeners) {
      fn(this.speaking, this.lastUtterance);
    }
  }

  setRate(rate: number) {
    this.rate = Math.max(0.5, Math.min(2.0, rate));
  }

  getRate(): number {
    return this.rate;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0.0, Math.min(1.0, volume));
  }

  getVolume(): number {
    return this.volume;
  }

  setEarconsEnabled(enabled: boolean) {
    this.earconsEnabled = enabled;
  }

  getEarconsEnabled(): boolean {
    return this.earconsEnabled;
  }

  setAmharicVoice(voice: AmharicNeuralVoiceId) {
    this.amharicVoice = voice;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_AM_VOICE, voice);
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  getAmharicVoice(): AmharicNeuralVoiceId {
    return this.amharicVoice;
  }

  setEnglishVoice(voice: EnglishNeuralVoiceId) {
    this.englishVoice = voice;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_EN_VOICE, voice);
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  getEnglishVoice(): EnglishNeuralVoiceId {
    return this.englishVoice;
  }

  getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.webAdapter.getVoices();
  }

  hasAmharicVoice(): boolean {
    return (
      this.webAdapter.hasVoiceForLanguage("am") ||
      this.neuralAdapter.isAvailable()
    );
  }

  hasNeuralAmharicBackend(): boolean {
    return this.neuralAdapter.isAvailable();
  }

  getLastText(): string {
    return this.lastUtterance;
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  cue(kind: EarconKind) {
    if (this.earconsEnabled) {
      playEarcon(kind, this.volume);
    }
  }

  speak(text: string, opts: TTSOptions = {}) {
    if (!text) return;
    if (opts.earcon && this.earconsEnabled) {
      playEarcon(opts.earcon, opts.volume ?? this.volume);
    }

    this.lastUtterance = text;
    this.notify();

    const lang = opts.lang || "en";
    const rate = opts.rate ?? this.rate;
    const volume = opts.volume ?? this.volume;
    const interrupt = opts.interrupt ?? true;

    const handleStart = () => {
      this.speaking = true;
      this.notify();
      opts.onStart?.();
    };

    const handleEnd = () => {
      this.speaking = false;
      this.notify();
      opts.onEnd?.();
    };

    const handleError = (reason?: string) => {
      this.speaking = false;
      this.notify();
      opts.onError?.(reason);
    };

    if (interrupt) {
      this.webAdapter.stop();
      this.neuralAdapter.stop();
    }

    // Use neural backend TTS when confirmed online (or for Amharic when reachable),
    // otherwise speak synchronously via Web Speech API so browser audio is immediate.
    const useNeural = this.neuralAdapter.canAttempt();

    if (useNeural) {
      const resolvedVoice: NeuralVoiceId =
        opts.voiceId ||
        (lang === "am" ? this.amharicVoice : this.englishVoice);
      void this.neuralAdapter.speak(
        text,
        {
          lang,
          rate,
          volume,
          voiceId: resolvedVoice,
          interrupt,
        },
        handleStart,
        handleEnd,
        handleError,
        () => {
          // Graceful offline fallback to browser speechSynthesis
          this.webAdapter.speak(
            text,
            { lang, rate, volume, interrupt },
            handleStart,
            handleEnd,
            handleError
          );
        }
      );
      return;
    }

    this.webAdapter.speak(
      text,
      { lang, rate, volume, interrupt },
      handleStart,
      handleEnd,
      handleError
    );
  }

  stop() {
    this.neuralAdapter.stop();
    this.webAdapter.stop();
    this.speaking = false;
    this.notify();
  }

  repeatLast(lang: AppLanguage) {
    if (this.lastUtterance) {
      this.speak(this.lastUtterance, { lang, interrupt: true });
    }
  }
}
