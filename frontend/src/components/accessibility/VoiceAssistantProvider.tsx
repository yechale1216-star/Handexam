"use client";

import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { getToken } from "@/lib/api";
import {
  AssistantStateSnapshot,
  HandExamVoiceAssistant,
  sharedVoiceAssistant,
} from "@/services/voice/VoiceAssistant";
import { AppLanguage, BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";
import { InterpretedCommand } from "@/services/voice/CommandInterpreter";

interface VoiceAssistantContextValue {
  assistant: HandExamVoiceAssistant;
  snapshot: AssistantStateSnapshot;
  startListening: () => Promise<boolean>;
  enableWakeWord: () => boolean;
  pauseMicrophone: () => void;
  activateAssistant: () => void;
  replayWelcome: () => void;
  setAssistantLanguage: (lang: AppLanguage) => void;
  setExamLanguage: (lang: AppLanguage) => void;
  speak: HandExamVoiceAssistant["speak"];
  stopSpeaking: () => void;
  repeatLast: () => void;
}

export const VoiceAssistantContext =
  createContext<VoiceAssistantContextValue | null>(null);

export function VoiceAssistantProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<AssistantStateSnapshot>(() =>
    sharedVoiceAssistant.getSnapshot()
  );

  useEffect(() => {
    sharedVoiceAssistant.hydrateClientState();
    return sharedVoiceAssistant.subscribe(setSnapshot);
  }, []);

  // Global navigation handler for common intents outside page-specific overrides
  useEffect(() => {
    const handleGlobal = (cmd: InterpretedCommand): boolean => {
      const lang = sharedVoiceAssistant.languageService.getAssistantLanguage();

      if (cmd.type === "CONFIRM_ACTION" && sharedVoiceAssistant.navigation.getPendingTarget()) {
        return sharedVoiceAssistant.navigation.confirmPending(router, {
          isAuthenticated: Boolean(getToken()),
          lang,
          onExit: () => sharedVoiceAssistant.pauseOrMuteMicrophone(),
        });
      }

      if (cmd.type === "CANCEL_ACTION" && sharedVoiceAssistant.navigation.getPendingTarget()) {
        return sharedVoiceAssistant.navigation.cancelPending(lang);
      }

      switch (cmd.type) {
        case "START_EXAM":
          sharedVoiceAssistant.navigation.requestStartExamination(lang);
          return true;
        case "PRACTICE":
          sharedVoiceAssistant.navigation.requestPractice(lang);
          return true;
        case "EXIT_APP":
          sharedVoiceAssistant.navigation.requestExit(lang);
          return true;
        case "GO_BACK":
          sharedVoiceAssistant.navigation.goBack(router, lang);
          return true;
        case "SIGN_IN":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening sign in page.", am: "የመግቢያ ገጽን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/login");
          return true;
        case "REGISTER":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening student account registration.", am: "የተማሪ መለያ መመዝገቢያ ገጽን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/register");
          return true;
        case "ACCESSIBILITY_GUIDE":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening accessibility guide.", am: "የአጠቃቀምና የተደራሽነት መመሪያን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/accessibility");
          return true;
        case "GO_HOME":
          sharedVoiceAssistant.speakPrompt(
            { en: "Returning to home page.", am: "ወደ መነሻ ገጽ በመመለስ ላይ።" },
            { earcon: "select" }
          );
          router.push("/");
          return true;
        case "BACK_DASHBOARD":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening student dashboard.", am: "የተማሪ ዳሽቦርድን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/student");
          return true;
        case "LIST_EXAMS":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening available examinations.", am: "ያሉ ፈተናዎችን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/student/exams");
          return true;
        case "VIEW_RESULTS":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening results page.", am: "የውጤት ገጽን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/student/results");
          return true;
        case "OPEN_CALIBRATION":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening gesture calibration.", am: "የእጅ ምልክት ማስተካከያን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/student/calibration");
          return true;
        case "OPEN_AUDIO_TEST":
          sharedVoiceAssistant.speakPrompt(
            { en: "Opening audio and device test.", am: "የድምጽ እና መሳሪያ ሙከራን በመክፈት ላይ።" },
            { earcon: "select" }
          );
          router.push("/student/audio-test");
          return true;
        case "READ_LOGIN_HELP":
          sharedVoiceAssistant.speakPrompt(BILINGUAL_PROMPTS.loginGuide);
          return true;
        case "READ_REGISTER_HELP":
          sharedVoiceAssistant.speakPrompt(BILINGUAL_PROMPTS.registerGuide);
          return true;
        default:
          return false;
      }
    };
    return sharedVoiceAssistant.registerHandler("global_nav", handleGlobal);
  }, [router]);

  // Global accessible shortcut: Alt+V or Ctrl+Space activates command listening
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && e.key.toLowerCase() === "v") || (e.ctrlKey && e.code === "Space")) {
        e.preventDefault();
        sharedVoiceAssistant.activateCommandListening();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const startListening = useCallback(
    () => sharedVoiceAssistant.requestAndStartListening(),
    []
  );
  const enableWakeWord = useCallback(
    () => sharedVoiceAssistant.enableWakeWordListening(),
    []
  );
  const pauseMicrophone = useCallback(
    () => sharedVoiceAssistant.pauseOrMuteMicrophone(),
    []
  );
  const activateAssistant = useCallback(
    () => sharedVoiceAssistant.activateCommandListening(),
    []
  );
  const replayWelcome = useCallback(
    () => sharedVoiceAssistant.playWelcome({ force: true, activateMicAfter: true }),
    []
  );
  const setAssistantLanguage = useCallback(
    (lang: AppLanguage) => sharedVoiceAssistant.setAssistantLanguage(lang),
    []
  );
  const setExamLanguage = useCallback(
    (lang: AppLanguage) => sharedVoiceAssistant.setExamLanguage(lang),
    []
  );
  const speak: HandExamVoiceAssistant["speak"] = useCallback(
    (text, opts) => sharedVoiceAssistant.speak(text, opts),
    []
  );
  const stopSpeaking = useCallback(
    () => sharedVoiceAssistant.stopSpeaking(),
    []
  );
  const repeatLast = useCallback(() => sharedVoiceAssistant.repeatLast(), []);

  const value = useMemo(
    () => ({
      assistant: sharedVoiceAssistant,
      snapshot,
      startListening,
      enableWakeWord,
      pauseMicrophone,
      activateAssistant,
      replayWelcome,
      setAssistantLanguage,
      setExamLanguage,
      speak,
      stopSpeaking,
      repeatLast,
    }),
    [
      activateAssistant,
      enableWakeWord,
      pauseMicrophone,
      repeatLast,
      replayWelcome,
      setAssistantLanguage,
      setExamLanguage,
      snapshot,
      speak,
      startListening,
      stopSpeaking,
    ]
  );

  return (
    <VoiceAssistantContext.Provider value={value}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {snapshot.lastSpoken}
      </div>
    </VoiceAssistantContext.Provider>
  );
}
