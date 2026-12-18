import { LangCode, SPEECH_PHRASES } from "@/lib/speech/i18n";
import { AudioFeedbackService } from "@/services/voice/AudioFeedbackService";
import { HandExamVoiceAssistant } from "@/services/voice/VoiceAssistant";
import { AnswerController } from "./AnswerController";
import { AllowedAnswerMethod, AnswerValidationService } from "./AnswerValidationService";
import { ExamStateManager } from "./ExamStateManager";
import { ExamQuestionItem, QuestionReader } from "./QuestionReader";

/**
 * ExaminationService: Coordinates question reading, option selection,
 * two-step spoken/gesture/keyboard answer confirmation, and safe exam submission.
 */
export class ExaminationService {
  readonly stateManager: ExamStateManager;
  readonly validator: AnswerValidationService;
  readonly answerController: AnswerController;
  readonly reader: QuestionReader;
  readonly feedback: AudioFeedbackService;

  constructor(examId: number, assistant: HandExamVoiceAssistant) {
    this.stateManager = new ExamStateManager(examId);
    this.validator = new AnswerValidationService();
    this.answerController = new AnswerController(this.stateManager);
    this.reader = new QuestionReader(assistant);
    this.feedback = assistant.feedback;
  }

  validateSelection(
    question: ExamQuestionItem | null,
    optionKey: string,
    method: AllowedAnswerMethod
  ) {
    return this.validator.validateSelection(
      question,
      optionKey,
      method,
      this.stateManager.getState()
    );
  }

  announceSelectionPending(
    question: ExamQuestionItem,
    optionKey: string,
    method: AllowedAnswerMethod,
    confidence: number | null,
    examLang: LangCode
  ) {
    const optObj = question.options?.find((o) => o.key === optionKey);
    this.stateManager.transition("ANSWER_SELECTED", {
      pendingOption: optionKey,
      pendingMethod: method,
      pendingConfidence: confidence,
    });
    this.stateManager.transition("WAITING_FOR_CONFIRMATION");
    this.feedback.prompt(SPEECH_PHRASES[examLang].selectedPending(optionKey, optObj?.text), {
      lang: examLang,
    });
  }

  requestSubmissionConfirmation(
    answeredCount: number,
    totalCount: number,
    lang: LangCode
  ) {
    this.stateManager.transition("EXAM_SUBMIT_CONFIRMATION");
    this.feedback.warn(
      {
        en: `You have answered ${answeredCount} of ${totalCount} questions. You are about to submit your examination. Would you like to confirm submission? Say Confirm or Yes to submit, or Cancel to keep working.`,
        am: `ከ${totalCount} ጥያቄዎች ${answeredCount} መልሰዋል። ፈተናዎን ሊልኩ ነው። መላክን ማረጋገጥ ይፈልጋሉ? ለመላክ አረጋግጥ ወይም አዎ ይበሉ፣ ወይም ለመቀጠል ሰርዝ ይበሉ።`,
      },
      { lang }
    );
  }
}
