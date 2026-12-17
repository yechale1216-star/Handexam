"use client";

import { useVoiceAssistant } from "./useVoiceAssistant";

export function useWakeWord() {
  const {
    snapshot,
    enableWakeWord,
    pauseMicrophone,
    activateAssistant,
    assistant,
  } = useVoiceAssistant();

  return {
    micStatus: snapshot.micStatus,
    wakeActive: snapshot.micStatus === "wake_listening",
    commandActive: snapshot.micStatus === "command_listening",
    providerInfo: assistant.wakeWord.getProviderInfo(),
    enableWakeWord,
    pauseMicrophone,
    activateAssistant,
  };
}
