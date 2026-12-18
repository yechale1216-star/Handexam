import { ExamState } from "./ExamStateManager";
import { ExamQuestionItem } from "./QuestionReader";

export type AllowedAnswerMethod = "gesture" | "keyboard" | "voice" | "button";

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export class AnswerValidationService {
  validateSelection(
    question: ExamQuestionItem | null,
    optionKey: string,
    method: string,
    examState: ExamState
  ): ValidationResult {
    if (examState === "EXAM_SUBMITTED") {
      return { valid: false, reason: "Examination is already submitted and locked." };
    }
    if (!["gesture", "keyboard", "voice", "button"].includes(method)) {
      return {
        valid: false,
        reason: "Unsupported answer input method.",
      };
    }
    if (!question || question.question_type !== "mcq") {
      return { valid: false, reason: "Current question is not multiple-choice." };
    }
    const exists = question.options?.some((o) => o.key === optionKey);
    if (!exists) {
      return {
        valid: false,
        reason: `Option ${optionKey} is not available for this question.`,
      };
    }
    return { valid: true };
  }

  validateConfirmation(
    question: ExamQuestionItem | null,
    pendingOption: string | null,
    method: string,
    examState: ExamState
  ): ValidationResult {
    if (examState === "EXAM_SUBMITTED") {
      return { valid: false, reason: "Examination is already submitted." };
    }
    if (!["gesture", "keyboard", "voice", "button"].includes(method)) {
      return {
        valid: false,
        reason: "Unsupported answer confirmation method.",
      };
    }
    if (!question) {
      return { valid: false, reason: "No active question." };
    }
    if (question.question_type === "mcq" && !pendingOption) {
      return {
        valid: false,
        reason: "No pending option selected. Select an option first.",
      };
    }
    return { valid: true };
  }
}
