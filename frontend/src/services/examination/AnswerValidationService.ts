import { ExamState } from "./ExamStateManager";
import { ExamQuestionItem } from "./QuestionReader";

export type AllowedAnswerMethod = "gesture" | "keyboard" | "button";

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
    if (method === "voice") {
      return {
        valid: false,
        reason: "Voice commands cannot select or confirm examination answers.",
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
    if (method === "voice") {
      return {
        valid: false,
        reason: "Voice commands cannot confirm or submit examination answers.",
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
