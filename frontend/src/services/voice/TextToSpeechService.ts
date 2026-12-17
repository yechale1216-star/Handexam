import { EarconKind, playEarcon } from "@/lib/speech/earcons";
import { AppLanguage } from "./LanguageService";

export interface TTSOptions {
  lang?: AppLanguage;
  rate?: number;
  volume?: number;
  interrupt?: boolean;
  earcon?: EarconKind;
  onEnd?: () => void;
}

export interface TTSAdapter {
  readonly name: string;
  isAvailable(): boolean;
  hasVoiceForLanguage(lang: AppLanguage): boolean;
  speak(text: string, opts: Required<Pick<TTSOptions, "lang" | "rate" | "volume" | "interrupt">>, onStart: () => void, onEnd: () => void): void;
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
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  getVoices(): SpeechSynthesisVoice[] {
    this.refreshVoices();
    return this.voices;
  }

  isAvailable(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  hasVoiceForLanguage(lang: AppLanguage): boolean {
    const prefix = lang === "am" ? "am" : "en";
    return this.getVoices().some((v) => v.lang.toLowerCase().startsWith(prefix));
  }

  speak(
    text: string,
    opts: Required<Pick<TTSOptions, "lang" | "rate" | "volume" | "interrupt">>,
    onStart: () => void,
    onEnd: () => void
  ) {
    if (!this.isAvailable()) {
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

    const voices = this.getVoices();
    if (voices.length > 0) {
      const prefix = opts.lang === "am" ? "am" : "en";
      const match =
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
        voices.find((v) => v.default) ||
        voices[0];
      if (match) utt.voice = match;
    }

    utt.onstart = onStart;
    utt.onend = onEnd;
    utt.onerror = onEnd;
    window.speechSynthesis.speak(utt);
  }

  stop() {
    if (this.isAvailable()) {
      window.speechSynthesis.cancel();
    }
  }
}

export class TextToSpeechService {
  private adapter: WebSpeechTTSAdapter;
  private rate = 1.0;
  private volume = 1.0;
  private earconsEnabled = true;
  private lastUtterance = "";
  private speaking = false;
  private stateListeners = new Set<(speaking: boolean, lastText: string) => void>();

  constructor() {
    this.adapter = new WebSpeechTTSAdapter();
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

  getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.adapter.getVoices();
  }

  hasAmharicVoice(): boolean {
    return this.adapter.hasVoiceForLanguage("am");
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

    this.adapter.speak(
      text,
      {
        lang: opts.lang || "en",
        rate: opts.rate ?? this.rate,
        volume: opts.volume ?? this.volume,
        interrupt: opts.interrupt ?? true,
      },
      () => {
        this.speaking = true;
        this.notify();
      },
      () => {
        this.speaking = false;
        this.notify();
        opts.onEnd?.();
      }
    );
  }

  stop() {
    this.adapter.stop();
    this.speaking = false;
    this.notify();
  }

  repeatLast(lang: AppLanguage) {
    if (this.lastUtterance) {
      this.speak(this.lastUtterance, { lang, interrupt: true });
    }
  }
}
