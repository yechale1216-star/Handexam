import { EarconKind } from "@/lib/speech/earcons";
import {
  AssistantPageContext,
  CommandInterpreter,
  InterpretedCommand,
} from "./CommandInterpreter";
import { AppLanguage, BILINGUAL_PROMPTS, LanguageService } from "./LanguageService";
import { SpeechRecognitionService } from "./SpeechRecognitionService";
import { TextToSpeechService, TTSOptions } from "./TextToSpeechService";
import { WakeWordService } from "./WakeWordService";

export type AssistantMicStatus =
  | "off"
  | "wake_listening"
  | "command_listening"
  | "paused";

export interface AssistantStateSnapshot {
  assistantLanguage: AppLanguage;
  examLanguage: AppLanguage;
  context: AssistantPageContext;
  micStatus: AssistantMicStatus;
  isSpeaking: boolean;
  lastSpoken: string;
  lastTranscript: string;
  rate: number;
  volume: number;
  earconsEnabled: boolean;
  sttSupported: boolean;
  hasAmharicVoice: boolean;
}

export type AssistantCommandHandler = (cmd: InterpretedCommand) => Promise<boolean> | boolean;

/**
 * Centralized bilingual voice assistant shared across the entire HandExam AI application.
 */
export class HandExamVoiceAssistant {
  readonly languageService = new LanguageService();
  readonly tts = new TextToSpeechService();
  readonly stt = new SpeechRecognitionService();
  readonly wakeWord = new WakeWordService();
  readonly interpreter = new CommandInterpreter();

  private context: AssistantPageContext = "landing";
  private micStatus: AssistantMicStatus = "off";
  private wakeEnabled = false;
  private lastTranscript = "";
  private availableExamTitles: string[] = [];
  private contextHandlers = new Map<string, AssistantCommandHandler>();
  private stateListeners = new Set<(snap: AssistantStateSnapshot) => void>();

  constructor() {
    this.tts.subscribe(() => {
      this.emitState();
    });
  }

  subscribe(fn: (snap: AssistantStateSnapshot) => void): () => void {
    this.stateListeners.add(fn);
    fn(this.getSnapshot());
    return () => this.stateListeners.delete(fn);
  }

  getSnapshot(): AssistantStateSnapshot {
    return {
      assistantLanguage: this.languageService.getAssistantLanguage(),
      examLanguage: this.languageService.getExamLanguage(),
      context: this.context,
      micStatus: this.micStatus,
      isSpeaking: this.tts.isSpeaking(),
      lastSpoken: this.tts.getLastText(),
      lastTranscript: this.lastTranscript,
      rate: this.tts.getRate(),
      volume: this.tts.getVolume(),
      earconsEnabled: this.tts.getEarconsEnabled(),
      sttSupported: this.stt.isSupported(),
      hasAmharicVoice: this.tts.hasAmharicVoice(),
    };
  }

  private emitState() {
    const snap = this.getSnapshot();
    for (const fn of this.stateListeners) {
      fn(snap);
    }
  }

  setContext(context: AssistantPageContext) {
    this.context = context;
    this.emitState();
  }

  getContext(): AssistantPageContext {
    return this.context;
  }

  setAvailableExamTitles(titles: string[]) {
    this.availableExamTitles = titles;
  }

  registerHandler(id: string, handler: AssistantCommandHandler): () => void {
    this.contextHandlers.set(id, handler);
    return () => {
      this.contextHandlers.delete(id);
    };
  }

  setAssistantLanguage(lang: AppLanguage) {
    this.languageService.setAssistantLanguage(lang);
    this.emitState();
    if (this.wakeEnabled && this.micStatus === "wake_listening") {
      this.restartWakeWord();
    }
  }

  setExamLanguage(lang: AppLanguage) {
    this.languageService.setExamLanguage(lang);
    this.emitState();
  }

  setSpeechRate(rate: number) {
    this.tts.setRate(rate);
    this.emitState();
  }

  setVolume(vol: number) {
    this.tts.setVolume(vol);
    this.emitState();
  }

  setEarconsEnabled(enabled: boolean) {
    this.tts.setEarconsEnabled(enabled);
    this.emitState();
  }

  speak(text: string, opts: TTSOptions = {}) {
    const lang = opts.lang || this.languageService.getAssistantLanguage();
    this.tts.speak(text, { ...opts, lang });
  }

  speakPrompt(prompt: { en: string; am: string }, opts: TTSOptions = {}) {
    const lang = opts.lang || this.languageService.getAssistantLanguage();
    this.speak(this.languageService.pick(prompt, lang), { ...opts, lang });
  }

  stopSpeaking() {
    this.tts.stop();
  }

  repeatLast() {
    this.tts.repeatLast(this.languageService.getAssistantLanguage());
  }

  cue(kind: EarconKind) {
    this.tts.cue(kind);
  }

  enableWakeWordListening(): boolean {
    if (!this.stt.isSupported()) {
      this.speak(
        this.stt.getCapabilityNotice(this.languageService.getAssistantLanguage()),
        { earcon: "error" }
      );
      return false;
    }
    this.wakeEnabled = true;
    return this.restartWakeWord();
  }

  private restartWakeWord(): boolean {
    this.stt.stop();
    this.wakeWord.stop();
    const lang = this.languageService.getAssistantLanguage();
    const ok = this.wakeWord.start(
      lang,
      (match) => {
        this.tts.cue("select");
        if (match.trailingCommand) {
          this.handleRecognizedTranscript(match.trailingCommand);
        } else {
          this.activateCommandListening();
        }
      },
      (reason) => {
        if (reason === "not-allowed" || reason === "service-not-allowed") {
          this.wakeEnabled = false;
          this.micStatus = "off";
          this.emitState();
          this.speak(
            lang === "am"
              ? "የማይክሮፎን ፈቃድ አልተሰጠም። የቁልፍ ሰሌዳ ወይም የእጅ ምልክት መጠቀም ይችላሉ።"
              : "Microphone permission was denied. Keyboard and gesture controls remain active.",
            { earcon: "error" }
          );
        }
      }
    );
    this.micStatus = ok ? "wake_listening" : "off";
    this.emitState();
    if (ok) {
      this.speakPrompt(BILINGUAL_PROMPTS.micListeningWake, { earcon: "confirm" });
    }
    return ok;
  }

  pauseOrMuteMicrophone() {
    this.wakeEnabled = false;
    this.wakeWord.stop();
    this.stt.stop();
    this.micStatus = "paused";
    this.emitState();
    this.speakPrompt(BILINGUAL_PROMPTS.micMuted, { earcon: "cancel" });
  }

  /**
   * Instant activation via Alt+V / button (accessible alternative to wake-word).
   */
  activateCommandListening() {
    if (!this.stt.isSupported()) {
      this.speak(
        this.stt.getCapabilityNotice(this.languageService.getAssistantLanguage()),
        { earcon: "error" }
      );
      return;
    }
    this.wakeWord.stop();
    this.tts.stop();
    this.micStatus = "command_listening";
    this.emitState();

    const lang = this.languageService.getAssistantLanguage();
    this.speakPrompt(BILINGUAL_PROMPTS.wakeWordReady, {
      earcon: "select",
      onEnd: () => {
        if (this.micStatus !== "command_listening") return;
        this.stt.start(
          lang,
          {
            onResult: ({ transcript }) => {
              this.handleRecognizedTranscript(transcript);
            },
            onError: () => {
              if (this.wakeEnabled) {
                this.restartWakeWord();
              } else {
                this.micStatus = "off";
                this.emitState();
              }
            },
            onStateChange: (listening) => {
              if (!listening && this.micStatus === "command_listening") {
                if (this.wakeEnabled) {
                  this.restartWakeWord();
                } else {
                  this.micStatus = "off";
                  this.emitState();
                }
              }
            },
          },
          false
        );
      },
    });
  }

  async handleRecognizedTranscript(transcript: string): Promise<InterpretedCommand> {
    this.lastTranscript = transcript;
    this.emitState();

    const interpreted = this.interpreter.interpret(
      transcript,
      this.context,
      this.availableExamTitles
    );

    if (interpreted.type === "BLOCKED_ANSWER_IN_EXAM_MODE") {
      this.speakPrompt(BILINGUAL_PROMPTS.voiceAnswerBlocked, { earcon: "error" });
      return interpreted;
    }

    if (interpreted.type === "CHANGE_LANGUAGE") {
      const next =
        interpreted.targetLanguage ||
        this.languageService.toggleAssistantLanguage();
      this.setAssistantLanguage(next);
      this.speakPrompt(BILINGUAL_PROMPTS.languageSwitched, { lang: next, earcon: "confirm" });
      return interpreted;
    }

    // Dispatch to registered context handlers (newest first)
    const handlers = Array.from(this.contextHandlers.values()).reverse();
    for (const h of handlers) {
      const handled = await h(interpreted);
      if (handled) {
        return interpreted;
      }
    }

    if (interpreted.type === "HELP") {
      this.speakContextHelp();
      return interpreted;
    }

    if (interpreted.type === "UNKNOWN") {
      this.speakPrompt(BILINGUAL_PROMPTS.unknownCommand, { earcon: "uncertain" });
    }
    return interpreted;
  }

  speakContextHelp() {
    const lang = this.languageService.getAssistantLanguage();
    const map: Record<AssistantPageContext, { en: string; am: string }> = {
      landing: BILINGUAL_PROMPTS.landingWelcome,
      login: BILINGUAL_PROMPTS.loginGuide,
      register: BILINGUAL_PROMPTS.registerGuide,
      dashboard: BILINGUAL_PROMPTS.dashboardWelcome,
      exam_select: {
        en: "Available examinations page. Say an examination title to select it, or say back to dashboard.",
        am: "የፈተና መምረጫ ገጽ። ለመምረጥ የፈተናውን ስም ይናገሩ ወይም ወደ ዳሽቦርድ ተመለስ ይበሉ።",
      },
      exam_mode: {
        en: "Examination Mode. Voice commands allow next question, previous question, repeat question, repeat options, read instructions, and remaining time. Answers must be selected and confirmed with hand gestures or keyboard fallback.",
        am: "የፈተና ሁኔታ። በድምጽ ቀጣይ ጥያቄ፣ ያለፈውን ጥያቄ፣ ጥያቄውን ድገም፣ አማራጮቹን ድገም፣ መመሪያ እና የቀረው ሰዓት ማለት ይችላሉ። መልሶች በእጅ ምልክት ወይም በቁልፍ ሰሌዳ ብቻ ይመረጣሉ።",
      },
      calibration: {
        en: "Gesture calibration page. Follow spoken steps to verify each hand gesture.",
        am: "የእጅ ምልክት ማስተካከያ ገጽ። እያንዳንዱን የድምጽ መመሪያ ይከተሉ።",
      },
      audio_test: {
        en: "Audio and input device test page. Test English and Amharic speech, speed, volume, keyboard, and microphone.",
        am: "የድምጽ እና የመሳሪያ ሙከራ ገጽ። እንግሊዝኛ እና አማርኛ ድምጽ፣ ፍጥነት፣ መጠን እና ማይክሮፎን ይሞክሩ።",
      },
      results: {
        en: "Results page. Choose a published examination to listen to your score and teacher feedback.",
        am: "የውጤት ገጽ። የታተመ ፈተና መርጠው ውጤትዎን እና የመምህር አስተያየት ያዳምጡ።",
      },
      general: BILINGUAL_PROMPTS.landingWelcome,
    };
    this.speakPrompt(map[this.context] || BILINGUAL_PROMPTS.landingWelcome, { lang });
  }
}

export const sharedVoiceAssistant = new HandExamVoiceAssistant();
