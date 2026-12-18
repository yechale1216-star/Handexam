import { EarconKind } from "@/lib/speech/earcons";
import { AudioFeedbackService } from "./AudioFeedbackService";
import {
  AssistantPageContext,
  CommandInterpreter,
  InterpretedCommand,
} from "./CommandInterpreter";
import { AppLanguage, BILINGUAL_PROMPTS, LanguageService } from "./LanguageService";
import {
  LiveConnectionState,
  LiveVoiceSessionService,
  SecureCommandProposal,
} from "./LiveVoiceSessionService";
import { NavigationService } from "./NavigationService";
import { SecureCommandExecutor } from "./SecureCommandExecutor";
import { SpeechRecognitionService } from "./SpeechRecognitionService";
import { TextToSpeechService, TTSOptions } from "./TextToSpeechService";
import { VoiceActivityDetector } from "./VoiceActivityDetector";
import { WakeWordService } from "./WakeWordService";

export type AssistantMicStatus =
  | "off"
  | "requesting_permission"
  | "wake_listening"
  | "command_listening"
  | "paused"
  | "denied"
  | "unsupported";

export type WelcomeStatus =
  | "pending"
  | "speaking"
  | "autoplay_blocked"
  | "completed";

export interface AssistantStateSnapshot {
  assistantLanguage: AppLanguage;
  examLanguage: AppLanguage;
  context: AssistantPageContext;
  micStatus: AssistantMicStatus;
  micError: string | null;
  liveConnectionState: LiveConnectionState;
  liveMode: string;
  userSpeaking: boolean;
  micLevel: number;
  welcomeStatus: WelcomeStatus;
  hasPlayedWelcome: boolean;
  pendingNavTarget: string | null;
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

const WELCOME_PLAYED_KEY = "handexam_welcome_played";

/**
 * VoiceAssistantService (HandExamVoiceAssistant):
 * Gemini Live-style continuous conversational assistant with neural streaming TTS,
 * real-time Web Audio VAD barge-in interruption, automatic turn detection,
 * live WebSocket/WebRTC transport, and a separate SecureCommandExecutor layer.
 */
export class HandExamVoiceAssistant {
  readonly languageService = new LanguageService();
  readonly tts = new TextToSpeechService();
  readonly feedback = new AudioFeedbackService(this.tts, this.languageService);
  readonly navigation = new NavigationService(this.feedback);
  readonly stt = new SpeechRecognitionService();
  readonly wakeWord = new WakeWordService();
  readonly interpreter = new CommandInterpreter();
  readonly liveSession = new LiveVoiceSessionService();
  readonly vad = new VoiceActivityDetector();
  readonly secureExecutor = new SecureCommandExecutor();

  private context: AssistantPageContext = "landing";
  private micStatus: AssistantMicStatus = "off";
  private micError: string | null = null;
  private userSpeaking = false;
  private micLevel = 0;
  private welcomeStatus: WelcomeStatus = "pending";
  private hasPlayedWelcome = false;
  private wakeEnabled = false;
  private continuousCommandMode = false;
  private lastTranscript = "";
  private availableExamTitles: string[] = [];
  private activeQuestionMeta: any = null;
  private clientHydrated = false;
  private contextHandlers = new Map<string, AssistantCommandHandler>();
  private stateListeners = new Set<(snap: AssistantStateSnapshot) => void>();

  constructor() {
    this.tts.subscribe(() => {
      this.emitState();
    });
    this.liveSession.setCallbacks({
      onConnectionChange: () => this.emitState(),
      onAudioSpeakingChange: () => this.emitState(),
      onAssistantText: (text, proposal, detectedLanguage) => {
        void this.handleLiveAssistantReply(text, proposal, detectedLanguage);
      },
      onTurnComplete: () => {
        if (this.continuousCommandMode && !this.stt.isListening()) {
          this.startCommandRecognitionLoop(true);
        }
        this.emitState();
      },
    });
  }

  /**
   * Hydrates browser-only state (storage, SpeechRecognition capability, voices)
   * after initial React hydration so SSR and client initial renders always match.
   */
  hydrateClientState() {
    if (this.clientHydrated || typeof window === "undefined") return;
    this.clientHydrated = true;
    this.languageService.hydrateFromStorage();
    try {
      if (sessionStorage.getItem(WELCOME_PLAYED_KEY) === "1") {
        this.hasPlayedWelcome = true;
        this.welcomeStatus = "completed";
      }
    } catch {
      // ignore storage errors
    }
    if (!this.stt.isSupported()) {
      this.micStatus = "unsupported";
    }
    this.emitState();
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
      micError: this.micError,
      liveConnectionState: this.liveSession.getConnectionState(),
      liveMode: this.liveSession.getMode(),
      userSpeaking: this.userSpeaking,
      micLevel: this.micLevel,
      welcomeStatus: this.welcomeStatus,
      hasPlayedWelcome: this.hasPlayedWelcome,
      pendingNavTarget: this.navigation.getPendingTarget(),
      isSpeaking: this.tts.isSpeaking() || this.liveSession.isStreamingAudio(),
      lastSpoken: this.tts.getLastText(),
      lastTranscript: this.lastTranscript,
      rate: this.tts.getRate(),
      volume: this.tts.getVolume(),
      earconsEnabled: this.tts.getEarconsEnabled(),
      sttSupported: this.clientHydrated ? this.stt.isSupported() : false,
      hasAmharicVoice: this.clientHydrated ? this.tts.hasAmharicVoice() : false,
    };
  }

  emitState() {
    const snap = this.getSnapshot();
    for (const fn of this.stateListeners) {
      fn(snap);
    }
  }

  private syncLiveContext() {
    this.liveSession.sendContext({
      context: this.context,
      lang: this.languageService.getAssistantLanguage(),
      voice_id:
        this.languageService.getAssistantLanguage() === "am"
          ? this.tts.getAmharicVoice()
          : this.tts.getEnglishVoice(),
      rate: this.tts.getRate(),
      available_exams: this.availableExamTitles,
      question: this.activeQuestionMeta,
      pending_confirmation: this.navigation.getPendingTarget(),
    });
  }

  setContext(context: AssistantPageContext) {
    this.context = context;
    if (context !== "exam_mode" && context !== "practice") {
      this.activeQuestionMeta = null;
    }
    this.syncLiveContext();
    this.emitState();
  }

  getContext(): AssistantPageContext {
    return this.context;
  }

  setAvailableExamTitles(titles: string[]) {
    this.availableExamTitles = titles;
    this.syncLiveContext();
  }

  setActiveQuestion(question: any | null) {
    this.activeQuestionMeta = question
      ? {
          id: question.id,
          order_index: question.order_index,
          question_type: question.question_type,
          prompt_text: question.prompt_text,
          options: question.options || [],
        }
      : null;
    this.syncLiveContext();
  }

  registerHandler(id: string, handler: AssistantCommandHandler): () => void {
    this.contextHandlers.set(id, handler);
    return () => {
      this.contextHandlers.delete(id);
    };
  }

  setAssistantLanguage(lang: AppLanguage) {
    const prev = this.languageService.getAssistantLanguage();
    this.languageService.setAssistantLanguage(lang);
    this.syncLiveContext();
    this.emitState();
    if (prev !== lang) {
      if (this.continuousCommandMode && this.stt.isListening()) {
        this.stt.stop();
        setTimeout(() => {
          if (this.continuousCommandMode) {
            this.startCommandRecognitionLoop(true);
          }
        }, 120);
      } else if (this.wakeEnabled && this.micStatus === "wake_listening") {
        this.restartWakeWord();
      }
    }
  }

  setExamLanguage(lang: AppLanguage) {
    this.languageService.setExamLanguage(lang);
    this.emitState();
  }

  setSpeechRate(rate: number) {
    this.tts.setRate(rate);
    this.syncLiveContext();
    this.emitState();
  }

  setVolume(vol: number) {
    this.tts.setVolume(vol);
    this.liveSession.setVolume(vol);
    this.emitState();
  }

  setEarconsEnabled(enabled: boolean) {
    this.tts.setEarconsEnabled(enabled);
    this.emitState();
  }

  /**
   * Instant Barge-In: interrupts any active TTS or live streamed response immediately.
   */
  interruptAssistantSpeech() {
    this.tts.stop();
    this.liveSession.interrupt();
  }

  speak(text: string, opts: TTSOptions = {}) {
    if (opts.interrupt ?? true) {
      this.liveSession.interrupt();
    }
    const lang = opts.lang || this.languageService.getAssistantLanguage();
    this.tts.speak(text, { ...opts, lang });
  }

  speakPrompt(prompt: { en: string; am: string }, opts: TTSOptions = {}) {
    const lang = opts.lang || this.languageService.getAssistantLanguage();
    this.speak(this.languageService.pick(prompt, lang), { ...opts, lang });
  }

  stopSpeaking() {
    this.interruptAssistantSpeech();
  }

  repeatLast() {
    this.tts.repeatLast(this.languageService.getAssistantLanguage());
  }

  cue(kind: EarconKind) {
    this.tts.cue(kind);
  }

  markAutoplayBlocked() {
    if (!this.hasPlayedWelcome) {
      this.welcomeStatus = "autoplay_blocked";
      this.emitState();
    }
  }

  playWelcome(opts: { force?: boolean; activateMicAfter?: boolean } = {}) {
    if (!opts.force && (this.hasPlayedWelcome || this.welcomeStatus === "speaking")) {
      return;
    }

    const lang = this.languageService.getAssistantLanguage();
    const text = this.languageService.pick(BILINGUAL_PROMPTS.landingWelcome, lang);
    let started = false;
    let settled = false;

    this.welcomeStatus = "speaking";
    this.emitState();

    const autoplayTimer =
      typeof window !== "undefined"
        ? setTimeout(() => {
            if (
              !started &&
              !this.tts.isBufferingOrSpeaking() &&
              !window.speechSynthesis?.speaking
            ) {
              settled = true;
              this.markAutoplayBlocked();
            }
          }, 4500)
        : null;

    this.tts.speak(text, {
      lang,
      interrupt: true,
      onStart: () => {
        started = true;
        if (autoplayTimer) clearTimeout(autoplayTimer);
        this.hasPlayedWelcome = true;
        this.welcomeStatus = "speaking";
        try {
          sessionStorage.setItem(WELCOME_PLAYED_KEY, "1");
        } catch {
          // ignore
        }
        this.emitState();
      },
      onError: (reason) => {
        if (autoplayTimer) clearTimeout(autoplayTimer);
        if (reason === "not-allowed" || !started) {
          settled = true;
          this.markAutoplayBlocked();
        }
      },
      onEnd: () => {
        if (autoplayTimer) clearTimeout(autoplayTimer);
        if (settled) return;
        this.hasPlayedWelcome = true;
        this.welcomeStatus = "completed";
        try {
          sessionStorage.setItem(WELCOME_PLAYED_KEY, "1");
        } catch {
          // ignore
        }
        this.emitState();
        if (opts.activateMicAfter) {
          void this.requestAndStartListening({ silentPrompt: true });
        }
      },
    });
  }

  /**
   * Starts Gemini Live-style continuous conversation:
   * 1. Requests microphone permission with echo cancellation + noise suppression.
   * 2. Connects persistent live WebSocket (or WebRTC) session.
   * 3. Starts real-time VAD for automatic turn detection & instant barge-in.
   * 4. Runs continuous SpeechRecognition loop without needing button presses.
   */
  async requestAndStartListening(opts: { silentPrompt?: boolean } = {}): Promise<boolean> {
    if (!this.stt.isSupported()) {
      this.micStatus = "unsupported";
      this.micError = this.stt.getCapabilityNotice(this.languageService.getAssistantLanguage());
      this.emitState();
      this.speak(this.micError, { earcon: "error" });
      return false;
    }

    this.micStatus = "requesting_permission";
    this.micError = null;
    this.emitState();

    const vadOk = await this.vad.start({
      onSpeechStart: () => {
        this.userSpeaking = true;
        // Barge-in: immediately interrupt assistant speech when student begins talking
        if (this.tts.isSpeaking() || this.liveSession.isStreamingAudio()) {
          this.interruptAssistantSpeech();
        }
        this.emitState();
      },
      onSpeechEnd: () => {
        this.userSpeaking = false;
        this.emitState();
      },
      onLevel: (lvl) => {
        if (Math.abs(lvl - this.micLevel) > 0.08) {
          this.micLevel = lvl;
          this.emitState();
        }
      },
      onPermissionDenied: (reason) => {
        const denied = reason === "NotAllowedError" || reason === "PermissionDeniedError" || reason === "not-allowed";
        this.micStatus = denied ? "denied" : "off";
        const lang = this.languageService.getAssistantLanguage();
        this.micError =
          lang === "am"
            ? "የማይክሮፎን ፈቃድ ተከልክሏል። በአሳሽ አድራሻ አሞሌው ማይክሮፎን ይፍቀዱ ወይም የቁልፍ ሰሌዳ መቆጣጠሪያዎችን ይጠቀሙ።"
            : "Microphone permission was denied. Allow microphone access in your browser bar, or use keyboard navigation and buttons.";
        this.emitState();
        this.speak(this.micError, { earcon: "error" });
      },
    });

    if (!vadOk) {
      return false;
    }

    this.continuousCommandMode = true;
    this.wakeEnabled = false;
    this.wakeWord.stop();

    const lang = this.languageService.getAssistantLanguage();
    await this.liveSession.connect(lang);
    this.syncLiveContext();

    return this.startCommandRecognitionLoop(opts.silentPrompt ?? false);
  }

  private startCommandRecognitionLoop(silentPrompt: boolean): boolean {
    const beginRecognition = () => {
      if (!this.continuousCommandMode) return;
      const lang = this.languageService.getAssistantLanguage();
      this.micStatus = "command_listening";
      this.micError = null;
      this.emitState();

      this.stt.start(
        lang,
        {
          onResult: ({ transcript, alternatives }) => {
            this.interruptAssistantSpeech();
            void this.handleRecognizedTranscript(transcript, alternatives);
          },
          onError: (reason) => {
            if (reason === "not-allowed" || reason === "service-not-allowed") {
              this.continuousCommandMode = false;
              this.vad.stop();
              this.micStatus = "denied";
              this.micError =
                lang === "am"
                  ? "የማይክሮፎን ፈቃድ ተከልክሏል። የቁልፍ ሰሌዳ መቆጣጠሪያዎችን መጠቀም ይችላሉ።"
                  : "Microphone access was denied. Keyboard and button controls remain fully available.";
              this.emitState();
              this.speak(this.micError, { earcon: "error" });
              return;
            }
            if (reason === "no-speech" || reason === "aborted") {
              return;
            }
            this.micError = `Voice recognition notice: ${reason}`;
            this.emitState();
          },
          onStateChange: (listening) => {
            if (!listening && this.continuousCommandMode) {
              setTimeout(() => {
                if (this.continuousCommandMode && !this.stt.isListening()) {
                  this.startCommandRecognitionLoop(true);
                }
              }, 220);
            } else if (!listening && !this.continuousCommandMode && this.micStatus === "command_listening") {
              this.micStatus = "off";
              this.emitState();
            }
          },
        },
        false
      );
    };

    if (silentPrompt) {
      this.tts.cue("select");
      beginRecognition();
    } else {
      this.micStatus = "command_listening";
      this.emitState();
      this.tts.cue("select");
      beginRecognition();
    }
    return true;
  }

  enableWakeWordListening(): boolean {
    if (!this.stt.isSupported()) {
      this.micStatus = "unsupported";
      this.speak(
        this.stt.getCapabilityNotice(this.languageService.getAssistantLanguage()),
        { earcon: "error" }
      );
      return false;
    }
    this.continuousCommandMode = false;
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
          void this.handleRecognizedTranscript(match.trailingCommand);
        } else {
          this.activateCommandListening();
        }
      },
      (reason) => {
        if (reason === "not-allowed" || reason === "service-not-allowed") {
          this.wakeEnabled = false;
          this.micStatus = "denied";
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
    this.continuousCommandMode = false;
    this.wakeEnabled = false;
    this.userSpeaking = false;
    this.micLevel = 0;
    this.vad.stop();
    this.wakeWord.stop();
    this.stt.stop();
    this.interruptAssistantSpeech();
    this.micStatus = "paused";
    this.emitState();
    this.speakPrompt(BILINGUAL_PROMPTS.micMuted, { earcon: "cancel" });
  }

  activateCommandListening() {
    if (!this.stt.isSupported()) {
      this.micStatus = "unsupported";
      this.emitState();
      this.speak(
        this.stt.getCapabilityNotice(this.languageService.getAssistantLanguage()),
        { earcon: "error" }
      );
      return;
    }
    this.wakeWord.stop();
    this.interruptAssistantSpeech();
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
            onResult: ({ transcript, alternatives }) => {
              void this.handleRecognizedTranscript(transcript, alternatives);
            },
            onError: (reason) => {
              if (reason === "not-allowed" || reason === "service-not-allowed") {
                this.continuousCommandMode = false;
                this.micStatus = "denied";
                this.emitState();
                return;
              }
              if (this.continuousCommandMode) {
                this.startCommandRecognitionLoop(true);
              } else if (this.wakeEnabled) {
                this.restartWakeWord();
              } else {
                this.micStatus = "off";
                this.emitState();
              }
            },
            onStateChange: (listening) => {
              if (!listening && this.micStatus === "command_listening") {
                if (this.continuousCommandMode) {
                  this.startCommandRecognitionLoop(true);
                } else if (this.wakeEnabled) {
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

  private async handleLiveAssistantReply(
    replyText: string,
    proposal: SecureCommandProposal | null,
    detectedLanguage?: AppLanguage | null
  ) {
    if (
      detectedLanguage &&
      detectedLanguage !== this.languageService.getAssistantLanguage()
    ) {
      this.setAssistantLanguage(detectedLanguage);
    }

    if (replyText) {
      // Update transcript banner so screen readers and UI reflect live reply
      (this.tts as any).lastUtterance = replyText;
      this.emitState();
    }

    if (proposal) {
      const validated = this.secureExecutor.toValidatedCommand(
        proposal,
        this.context,
        this.lastTranscript
      );
      if (validated) {
        await this.dispatchValidatedCommand(validated);
      }
    }
  }

  private async dispatchValidatedCommand(interpreted: InterpretedCommand): Promise<boolean> {
    if (interpreted.type === "CHANGE_LANGUAGE") {
      const next =
        interpreted.targetLanguage ||
        this.languageService.toggleAssistantLanguage();
      this.setAssistantLanguage(next);
      return true;
    }

    const handlers = Array.from(this.contextHandlers.values()).reverse();
    for (const h of handlers) {
      const handled = await h(interpreted);
      if (handled) {
        this.syncLiveContext();
        this.emitState();
        return true;
      }
    }

    if (interpreted.type === "REPEAT_LAST") {
      if (this.context === "landing") {
        this.playWelcome({ force: true });
      } else {
        this.repeatLast();
      }
      return true;
    }

    if (interpreted.type === "READ_INSTRUCTIONS") {
      this.speakPrompt(BILINGUAL_PROMPTS.landingInstructions);
      return true;
    }

    if (interpreted.type === "HELP") {
      this.speakContextHelp();
      return true;
    }

    return false;
  }

  async handleRecognizedTranscript(
    transcript: string,
    alternatives: string[] = []
  ): Promise<InterpretedCommand> {
    this.lastTranscript = transcript;
    this.emitState();

    // Primary path: Gemini Live-style streaming WebSocket conversational AI + SecureCommandExecutor
    if (this.liveSession.isLive()) {
      this.syncLiveContext();
      const sent = this.liveSession.sendTranscript(
        transcript,
        this.languageService.getAssistantLanguage()
      );
      if (sent) {
        return { type: "HELP", rawTranscript: transcript };
      }
    }

    // Offline / local fallback path: auto-detect Ge'ez script if spoken naturally in Amharic
    if (/[\u1200-\u137F]/.test(transcript) && this.languageService.getAssistantLanguage() !== "am") {
      this.setAssistantLanguage("am");
    }

    const list = alternatives.length > 0 ? alternatives : [transcript];
    const interpreted = this.interpreter.interpretAlternatives(
      list,
      this.context,
      this.availableExamTitles
    );

    if (interpreted.type === "CHANGE_LANGUAGE") {
      const next =
        interpreted.targetLanguage ||
        this.languageService.toggleAssistantLanguage();
      this.setAssistantLanguage(next);
      this.speakPrompt(BILINGUAL_PROMPTS.languageSwitched, { lang: next, earcon: "confirm" });
      return interpreted;
    }

    const handled = await this.dispatchValidatedCommand(interpreted);
    if (handled) return interpreted;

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
        en: "Available examinations page. Say an examination title to select it, or say go back.",
        am: "የፈተና መምረጫ ገጽ። ለመምረጥ የፈተናውን ስም ይናገሩ ወይም ተመለስ ይበሉ።",
      },
      exam_mode: {
        en: "Examination Mode. You can say Read the question again, Repeat options, Select option A through D, Confirm answer, Next question, Previous question, Remaining time, or Submit examination.",
        am: "የፈተና ሁኔታ። ጥያቄውን ድገም፣ አማራጮቹን ድገም፣ ምርጫ ሀ እስከ መ፣ አረጋግጥ፣ ቀጣይ ጥያቄ፣ ያለፈውን ጥያቄ፣ የቀረው ሰዓት ወይም ፈተና ላክ ማለት ይችላሉ።",
      },
      practice: {
        en: "Practice Mode. Say Read the question again, Repeat options, Select option A through D, Confirm answer, Next question, Previous question, Submit examination, or Go back.",
        am: "የልምምድ ሁኔታ። ጥያቄውን ድገም፣ አማራጮቹን ድገም፣ ምርጫ ሀ እስከ መ፣ አረጋግጥ፣ ቀጣይ ጥያቄ፣ ያለፈውን ጥያቄ፣ ፈተና ላክ ወይም ተመለስ ማለት ይችላሉ።",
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

export { HandExamVoiceAssistant as VoiceAssistantService };
export const sharedVoiceAssistant = new HandExamVoiceAssistant();
