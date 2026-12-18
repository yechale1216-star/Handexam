import {
  AssistantIntentType,
  AssistantPageContext,
  InterpretedCommand,
} from "./CommandInterpreter";
import { SecureCommandProposal } from "./LiveVoiceSessionService";

const ALLOWED_INTENTS_BY_CONTEXT: Record<string, Set<AssistantIntentType>> = {
  exam_mode: new Set<AssistantIntentType>([
    "SELECT_OPTION",
    "CONFIRM_ACTION",
    "CANCEL_ACTION",
    "SUBMIT_EXAM",
    "NAV_NEXT",
    "NAV_PREV",
    "NAV_REPEAT",
    "REPEAT_OPTIONS",
    "REPEAT_LAST",
    "READ_INSTRUCTIONS",
    "CHECK_TIME",
    "CHANGE_LANGUAGE",
    "HELP",
    "EXIT_APP",
  ]),
  practice: new Set<AssistantIntentType>([
    "SELECT_OPTION",
    "CONFIRM_ACTION",
    "CANCEL_ACTION",
    "SUBMIT_EXAM",
    "NAV_NEXT",
    "NAV_PREV",
    "NAV_REPEAT",
    "REPEAT_OPTIONS",
    "REPEAT_LAST",
    "READ_INSTRUCTIONS",
    "CHECK_TIME",
    "CHANGE_LANGUAGE",
    "HELP",
    "GO_BACK",
    "EXIT_APP",
  ]),
};

/**
 * SecureCommandExecutor:
 * Isolates examination permissions and state mutations from conversational AI output.
 * Conversational AI only proposes a structured command; this layer verifies context,
 * enforces confirmation gates, and converts proposals into typed InterpretedCommand objects.
 */
export class SecureCommandExecutor {
  toValidatedCommand(
    proposal: SecureCommandProposal,
    context: AssistantPageContext,
    rawTranscript: string
  ): InterpretedCommand | null {
    const intent = proposal.intent as AssistantIntentType;

    // Enforce strict examination-mode capability boundary
    if (context === "exam_mode" || context === "practice") {
      const allowed = ALLOWED_INTENTS_BY_CONTEXT[context];
      if (!allowed.has(intent)) {
        return null;
      }
    }

    if (intent === "SELECT_OPTION") {
      const opt = String(proposal.params?.option || "").toUpperCase();
      if (!["A", "B", "C", "D"].includes(opt)) {
        return null;
      }
      return {
        type: "SELECT_OPTION",
        rawTranscript,
        selectedOption: opt as "A" | "B" | "C" | "D",
      };
    }

    if (intent === "SELECT_EXAM_BY_NAME") {
      const title = String(proposal.params?.exam_title || "").trim();
      if (!title) return null;
      return {
        type: "SELECT_EXAM_BY_NAME",
        rawTranscript,
        examQuery: title,
      };
    }

    if (intent === "CHANGE_LANGUAGE") {
      const lang = proposal.params?.lang;
      return {
        type: "CHANGE_LANGUAGE",
        rawTranscript,
        targetLanguage: lang === "am" || lang === "en" ? lang : undefined,
      };
    }

    return {
      type: intent,
      rawTranscript,
    };
  }
}
