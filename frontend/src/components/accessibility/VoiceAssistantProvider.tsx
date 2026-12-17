"use client";

import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  AssistantStateSnapshot,
  HandExamVoiceAssistant,
  sharedVoiceAssistant,
} from "@/services/voice/VoiceAssistant";
import { AppLanguage, BILINGUAL_PROMPTS } from "@/services/voice/LanguageService";
import { AssistantPageContext, InterpretedCommand } from "@/services/voice/CommandInterpreter";

interface VoiceAssistantContextValue {
  assistant: HandExamVoiceAssistant;
  snapshot: AssistantStateSnapshot;
  enableWakeWord: () => boolean;
  pauseMicrophone: () => void;
  activateAssistant: () => void;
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
    return sharedVoiceAssistant.subscribe(setSnapshot);
  }, []);

  // Global navigation handler for common intents outside page-specific overrides
  useEffect(() => {
    const handleGlobal = (cmd: InterpretedCommand): boolean => {
      switch (cmd.type) {
        case "SIGN_IN":
          sharedVoiceAssistant.speak("Opening sign in page.", { earcon: "select" });
          router.push("/login");
          return true;
        case "REGISTER":
          sharedVoiceAssistant.speak("Opening student account registration.", { earcon: "select" });
          router.push("/register");
          return true;
        case "ACCESSIBILITY_GUIDE":
          sharedVoiceAssistant.speak("Opening accessibility guide.", { earcon: "select" });
          router.push("/accessibility");
          return true;
        case "GO_HOME":
          router.push("/");
          return true;
        case "BACK_DASHBOARD":
          router.push("/student");
          return true;
        case "LIST_EXAMS":
        case "START_EXAM":
          router.push("/student/exams");
          return true;
        case "VIEW_RESULTS":
          router.push("/student/results");
          return true;
        case "OPEN_CALIBRATION":
          router.push("/student/calibration");
          return true;
        case "OPEN_AUDIO_TEST":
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
      enableWakeWord,
      pauseMicrophone,
      activateAssistant,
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
      setAssistantLanguage,
      setExamLanguage,
      snapshot,
      speak,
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
