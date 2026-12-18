"use client";

import { useEffect } from "react";
import { AssistantPageContext } from "@/services/voice/CommandInterpreter";
import { AssistantCommandHandler } from "@/services/voice/VoiceAssistant";
import { useVoiceAssistant } from "./useVoiceAssistant";

export function useExamAccessibility(
  context: AssistantPageContext,
  handler?: AssistantCommandHandler,
  opts?: { availableExamTitles?: string[] }
) {
  const { assistant, snapshot } = useVoiceAssistant();

  useEffect(() => {
    assistant.setContext(context);
  }, [assistant, context]);

  useEffect(() => {
    if (opts?.availableExamTitles) {
      assistant.setAvailableExamTitles(opts.availableExamTitles);
    }
  }, [assistant, opts?.availableExamTitles]);

  useEffect(() => {
    if (!handler) return;
    return assistant.registerHandler(`ctx_${context}`, handler);
  }, [assistant, context, handler]);

  return {
    assistant,
    snapshot,
  };
}
