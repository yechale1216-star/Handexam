import { AppLanguage } from "./LanguageService";
import { SpeechRecognitionService } from "./SpeechRecognitionService";

export interface WakeWordMatch {
  wakePhrase: "en" | "am";
  matchedText: string;
  trailingCommand: string;
}

export interface WakeWordProvider {
  readonly id: string;
  readonly supportsAmharicReliably: boolean;
  start(
    lang: AppLanguage,
    onWake: (match: WakeWordMatch) => void,
    onError: (reason: string) => void
  ): boolean;
  stop(): void;
}

const EN_WAKE_PATTERNS = [
  "hey handexam",
  "hey hand exam",
  "hi handexam",
  "hi hand exam",
  "hey and exam",
  "hey hand-exam",
  "handexam",
  "hand exam",
];

const AM_WAKE_PATTERNS = [
  "ሄይ ሃንድ ኤግዛም",
  "ሄይ ሀንድ ኤግዛም",
  "ሃይ ሃንድ ኤግዛም",
  "ሀይ ሃንድ ኤግዛም",
  "ሄይ ሃንድ ኢግዛም",
  "ሃንድ ኤግዛም",
  "ሀንድ ኤግዛም",
];

export function matchWakeWord(transcript: string): WakeWordMatch | null {
  const clean = transcript.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();

  for (const pat of AM_WAKE_PATTERNS) {
    const idx = clean.indexOf(pat);
    if (idx !== -1) {
      return {
        wakePhrase: "am",
        matchedText: pat,
        trailingCommand: clean.slice(idx + pat.length).trim(),
      };
    }
  }

  for (const pat of EN_WAKE_PATTERNS) {
    const idx = lower.indexOf(pat);
    if (idx !== -1) {
      return {
        wakePhrase: "en",
        matchedText: pat,
        trailingCommand: clean.slice(idx + pat.length).trim(),
      };
    }
  }

  return null;
}

/**
 * Local browser-speech wake-word detector.
 * Evaluates English ("Hey HandExam") and Amharic ("ሄይ ሃንድ ኤግዛም") phrases locally
 * without saving or uploading audio files. Because browser STT support for am-ET
 * varies across operating systems, paired with Alt+V / Ctrl+Space fallback activation.
 */
class LocalSpeechWakeWordProvider implements WakeWordProvider {
  readonly id = "local_speech_wake_word";
  readonly supportsAmharicReliably = false;
  private recognizer = new SpeechRecognitionService();

  start(
    lang: AppLanguage,
    onWake: (match: WakeWordMatch) => void,
    onError: (reason: string) => void
  ): boolean {
    return this.recognizer.start(
      lang,
      {
        onResult: ({ transcript }) => {
          const matched = matchWakeWord(transcript);
          if (matched) {
            onWake(matched);
          }
        },
        onError,
      },
      true
    );
  }

  stop() {
    this.recognizer.stop();
  }
}

/**
 * Adapter stub documenting Picovoice Porcupine integration if custom .ppn models
 * and an AccessKey are provided in the future. Porcupine does not ship a prebuilt
 * Amharic wake-word acoustic model by default, so custom training is required for am-ET.
 */
export interface PorcupineWakeWordConfig {
  accessKey: string;
  englishKeywordPath: string;
  amharicKeywordPath?: string;
}

export class WakeWordService {
  private provider: WakeWordProvider;
  private active = false;

  constructor(provider?: WakeWordProvider) {
    this.provider = provider || new LocalSpeechWakeWordProvider();
  }

  getProviderInfo() {
    return {
      id: this.provider.id,
      supportsAmharicReliably: this.provider.supportsAmharicReliably,
      fallbackShortcut: "Alt+V or Ctrl+Space",
    };
  }

  isActive(): boolean {
    return this.active;
  }

  start(
    lang: AppLanguage,
    onWake: (match: WakeWordMatch) => void,
    onError: (reason: string) => void
  ): boolean {
    this.active = this.provider.start(lang, onWake, onError);
    return this.active;
  }

  stop() {
    this.provider.stop();
    this.active = false;
  }
}
