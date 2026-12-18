import { EarconKind } from "@/lib/speech/earcons";
import { BilingualText, LanguageService } from "./LanguageService";
import { TextToSpeechService, TTSOptions } from "./TextToSpeechService";

/**
 * AudioFeedbackService: Provides standardized spoken confirmations, prompts,
 * warnings, and error messages paired with acoustic earcon cues.
 */
export class AudioFeedbackService {
  constructor(
    private tts: TextToSpeechService,
    private languageService: LanguageService
  ) {}

  confirm(text: BilingualText | string, opts: TTSOptions = {}) {
    this.emit(text, "confirm", opts);
  }

  prompt(text: BilingualText | string, opts: TTSOptions = {}) {
    this.emit(text, "select", opts);
  }

  cancel(text: BilingualText | string, opts: TTSOptions = {}) {
    this.emit(text, "cancel", opts);
  }

  warn(text: BilingualText | string, opts: TTSOptions = {}) {
    this.emit(text, "warning", opts);
  }

  error(text: BilingualText | string, opts: TTSOptions = {}) {
    this.emit(text, "error", opts);
  }

  submit(text: BilingualText | string, opts: TTSOptions = {}) {
    this.emit(text, "submit", opts);
  }

  private emit(
    text: BilingualText | string,
    earcon: EarconKind,
    opts: TTSOptions
  ) {
    const lang = opts.lang || this.languageService.getAssistantLanguage();
    const message =
      typeof text === "string" ? text : this.languageService.pick(text, lang);
    this.tts.speak(message, { ...opts, lang, earcon: opts.earcon ?? earcon });
  }
}
