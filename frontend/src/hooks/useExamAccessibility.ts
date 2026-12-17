"use client";

import { useEffect } from "react";
import {
  AssistantCommandHandler,
  AssistantPageContext,
} from "@/services/voice/CommandInterpreter";
import { useVoiceAssistant } from "./useVoiceAssistant";

export function useExamAccessibility(
  context: AssistantPageContext,
  handler?: (cmd: any) => Promise<boolean> | boolean,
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
