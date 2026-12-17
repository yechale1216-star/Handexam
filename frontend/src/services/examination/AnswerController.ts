import { apiFetch } from "@/lib/api";
import { AllowedAnswerMethod, AnswerValidationService } from "./AnswerValidationService";
import { ExamStateManager } from "./ExamStateManager";
import { ExamQuestionItem } from "./QuestionReader";

export class AnswerController {
  private validator = new AnswerValidationService();
  private savingLock = false;

  constructor(private stateManager: ExamStateManager) {}

  async confirmMcqAnswer(params: {
    attemptId: number;
    question: ExamQuestionItem;
    selectedOption: string;
    method: AllowedAnswerMethod;
    confidence?: number | null;
  }) {
    if (this.savingLock) {
      throw new Error("Answer save already in progress.");
    }
    const check = this.validator.validateConfirmation(
      params.question,
      params.selectedOption,
      params.method,
      this.stateManager.getState()
    );
    if (!check.valid) {
      throw new Error(check.reason || "Invalid answer confirmation.");
    }

    this.savingLock = true;
    try {
      const saved = await apiFetch<any>(
        `/api/student/attempts/${params.attemptId}/answers`,
        {
          method: "POST",
          body: JSON.stringify({
            question_id: params.question.id,
            selected_option: params.selectedOption,
            input_method: params.method,
            gesture_confidence: params.confidence ?? null,
            is_confirmed: true,
          }),
        }
      );
      this.stateManager.transition("ANSWER_SAVED", {
        pendingOption: null,
        pendingMethod: null,
        pendingConfidence: null,
        lastSavedAt: Date.now(),
      });
      return saved;
    } finally {
      this.savingLock = false;
    }
  }

  async saveWrittenAnswer(params: {
    attemptId: number;
    question: ExamQuestionItem;
    writtenResponse: string;
  }) {
    if (this.stateManager.getState() === "EXAM_SUBMITTED") {
      throw new Error("Examination is already submitted.");
    }
    if (this.savingLock) {
      throw new Error("Answer save already in progress.");
    }
    this.savingLock = true;
    try {
      const saved = await apiFetch<any>(
        `/api/student/attempts/${params.attemptId}/answers`,
        {
          method: "POST",
          body: JSON.stringify({
            question_id: params.question.id,
            written_response: params.writtenResponse,
            input_method: "keyboard",
            is_confirmed: true,
          }),
        }
      );
      this.stateManager.transition("ANSWER_SAVED", {
        lastSavedAt: Date.now(),
      });
      return saved;
    } finally {
      this.savingLock = false;
    }
  }
}
