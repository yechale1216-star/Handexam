import { API_BASE_URL } from "@/lib/api";
import { EarconKind, playEarcon } from "@/lib/speech/earcons";
import { AppLanguage } from "./LanguageService";

export type AmharicNeuralVoiceId = "am-ET-MekdesNeural" | "am-ET-AmehaNeural";
export type EnglishNeuralVoiceId =
  | "en-US-EmmaMultilingualNeural"
  | "en-US-AvaMultilingualNeural"
  | "en-US-AndrewMultilingualNeural"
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

function splitIntoSpeechChunks(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // Keep normal conversational turns (<= 220 chars) as one natural synthesis unit
  // so cross-sentence Amharic and English intonation stays completely fluid.
  if (clean.length <= 220) return [clean];
  const rawParts = clean.split(/(?<=[.!?።])\s+/);
  const chunks: string[] = [];
  for (const part of rawParts) {
    const p = part.trim();
    if (!p) continue;
    if (chunks.length > 0 && chunks[chunks.length - 1].length + p.length < 180) {
      chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${p}`;
    } else {
      chunks.push(p);
    }
  }
  return chunks.length > 0 ? chunks : [clean];
}

function normalizeForOfflineSpeech(text: string, lang: AppLanguage): string {
  if (lang === "am") {
    return text
      .replace(/Addis Hiwot School/gi, "አዲስ ህይወት ትምህርት ቤት")
      .replace(/Addis Hiwot/gi, "አዲስ ህይወት")
      .replace(/ሕይወት/g, "ህይወት");
  }
  return text
    .replace(/Addis Hiwot School/gi, "Ad-dis Hee-wot School")
    .replace(/Addis Hiwot/gi, "Ad-dis Hee-wot")
    .replace(/Addis Ababa/gi, "Ad-dis A-ba-ba");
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
      const amVoices = voices.filter((v) => norm(v).startsWith("am"));
      return (
        amVoices.find((v) => /natural|online|mekdes|ameha/i.test(v.name)) ||
        amVoices.find((v) => norm(v) === "am-et") ||
        amVoices[0]
      );
    }
    const enVoices = voices.filter((v) => norm(v).startsWith("en"));
    // Strictly prefer Natural / Online / Google neural voices over legacy robotic SAPI voices
    return (
      enVoices.find((v) => /online.*natural|natural|google us english/i.test(v.name)) ||
      enVoices.find((v) => /emma|ava|andrew|aria|jenny|samantha/i.test(v.name)) ||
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
    const utt = new SpeechSynthesisUtterance(
      normalizeForOfflineSpeech(text, opts.lang)
    );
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
  private abortControllers: AbortController[] = [];
  private audioCache = new Map<string, string>();
  private backendAvailable: boolean | null = null;
  private lastProbeAt = 0;
  private sequenceId = 0;
  private buffering = false;

  isAvailable(): boolean {
    if (this.backendAvailable === false && Date.now() - this.lastProbeAt > 8000) {
      void this.probeAvailability();
    }
    return this.backendAvailable === true;
  }

  canAttempt(): boolean {
    if (this.backendAvailable === false && Date.now() - this.lastProbeAt > 8000) {
      return true;
    }
    return this.backendAvailable !== false;
  }

  isBuffering(): boolean {
    return this.buffering;
  }

  async probeAvailability(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    this.lastProbeAt = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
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
    this.buffering = false;
    for (const c of this.abortControllers) {
      c.abort();
    }
    this.abortControllers = [];
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = "";
      this.currentAudio = null;
    }
  }

  private async fetchChunkBlobUrl(
    chunkText: string,
    opts: { lang: AppLanguage; rate: number; voiceId: NeuralVoiceId },
    seq: number
  ): Promise<{ blobUrl: string | null; aborted: boolean }> {
    const cacheKey = `${opts.lang}|${opts.voiceId}|${opts.rate.toFixed(1)}|${chunkText}`;
    const cached = this.audioCache.get(cacheKey);
    if (cached) {
      return { blobUrl: cached, aborted: false };
    }

    const controller = new AbortController();
    this.abortControllers.push(controller);
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const res = await fetch(`${API_BASE_URL}/api/tts/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: chunkText,
          lang: opts.lang,
          rate: opts.rate,
          voice: opts.voiceId,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (seq !== this.sequenceId) return { blobUrl: null, aborted: true };
      if (!res.ok) {
        return { blobUrl: null, aborted: false };
      }
      const blob = await res.blob();
      if (seq !== this.sequenceId) return { blobUrl: null, aborted: true };
      this.backendAvailable = true;
      const blobUrl = URL.createObjectURL(blob);
      this.audioCache.set(cacheKey, blobUrl);
      if (this.audioCache.size > 60) {
        const oldestKey = this.audioCache.keys().next().value;
        if (oldestKey) {
          const oldestUrl = this.audioCache.get(oldestKey);
          if (oldestUrl) URL.revokeObjectURL(oldestUrl);
          this.audioCache.delete(oldestKey);
        }
      }
      return { blobUrl, aborted: false };
    } catch (err: any) {
      clearTimeout(timer);
      if (err?.name === "AbortError" && seq !== this.sequenceId) {
        return { blobUrl: null, aborted: true };
      }
      return { blobUrl: null, aborted: false };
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
    this.buffering = true;

    const chunks = splitIntoSpeechChunks(text);
    // Pipelined synthesis: start fetching all sentence chunks immediately so chunk N+1 is ready before chunk N ends
    const chunkPromises = chunks.map((chunk) =>
      this.fetchChunkBlobUrl(chunk, opts, seq)
    );

    let notifiedStart = false;
    try {
      for (let i = 0; i < chunkPromises.length; i += 1) {
        const { blobUrl, aborted } = await chunkPromises[i];
        if (aborted || seq !== this.sequenceId) {
          this.buffering = false;
          onEnd();
          return;
        }
        if (!blobUrl) {
          this.buffering = false;
          if (!notifiedStart) {
            this.backendAvailable = false;
            onFallback();
            return;
          }
          break;
        }

        const playResult = await new Promise<"ok" | "not-allowed" | "error">(
          (resolve) => {
            const audio = new Audio(blobUrl);
            audio.volume = Math.max(0.0, Math.min(1.0, opts.volume));
            this.currentAudio = audio;

            audio.onplay = () => {
              if (seq !== this.sequenceId) return;
              this.buffering = false;
              if (!notifiedStart) {
                notifiedStart = true;
                onStart();
              }
            };
            audio.onended = () => {
              if (this.currentAudio === audio) this.currentAudio = null;
              resolve("ok");
            };
            audio.onerror = () => {
              if (this.currentAudio === audio) this.currentAudio = null;
              resolve("error");
            };

            audio.play().catch((err: any) => {
              if (this.currentAudio === audio) this.currentAudio = null;
              if (err?.name === "NotAllowedError") {
                resolve("not-allowed");
              } else {
                resolve("error");
              }
            });
          }
        );

        if (seq !== this.sequenceId) return;

        if (playResult === "not-allowed") {
          this.buffering = false;
          onError("not-allowed");
          return;
        }
        if (playResult === "error") {
          this.buffering = false;
          if (!notifiedStart) {
            onFallback();
            return;
          }
          break;
        }
      }

      this.buffering = false;
      onEnd();
    } catch {
      this.buffering = false;
      if (seq === this.sequenceId && !notifiedStart) {
        this.backendAvailable = false;
        onFallback();
      }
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
  private englishVoice: EnglishNeuralVoiceId = "en-US-EmmaMultilingualNeural";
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
          savedEnVoice === "en-US-EmmaMultilingualNeural" ||
          savedEnVoice === "en-US-AvaMultilingualNeural" ||
          savedEnVoice === "en-US-AndrewMultilingualNeural" ||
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

  isBufferingOrSpeaking(): boolean {
    return this.speaking || this.neuralAdapter.isBuffering();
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

    // Always prefer natural neural voices (Emma/Ava/Mekdes/Ameha) unless backend is truly offline
    if (this.neuralAdapter.canAttempt()) {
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
          // Offline-only fallback: never pass Amharic Ge'ez into an English OS voice
          if (lang === "am" && !this.webAdapter.hasVoiceForLanguage("am")) {
            handleError("amharic_offline_unavailable");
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
