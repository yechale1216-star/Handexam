"use client";

import { useContext } from "react";
import { VoiceAssistantContext } from "@/components/accessibility/VoiceAssistantProvider";

export function useVoiceAssistant() {
  const ctx = useContext(VoiceAssistantContext);
  if (!ctx) {
    throw new Error("useVoiceAssistant must be used inside VoiceAssistantProvider");
  }
  return ctx;
}
