export type ExamState =
  | "IDLE"
  | "EXAM_LOADING"
  | "EXAM_INSTRUCTIONS"
  | "QUESTION_READING"
  | "WAITING_FOR_SELECTION"
  | "ANSWER_SELECTED"
  | "WAITING_FOR_CONFIRMATION"
  | "ANSWER_SAVED"
  | "MOVING_TO_NEXT_QUESTION"
  | "EXAM_SUBMIT_CONFIRMATION"
  | "EXAM_SUBMITTED";

export interface ExamSessionSnapshot {
  state: ExamState;
  examId: number;
  attemptId: number | null;
  currentQuestionIndex: number;
  pendingOption: string | null;
  pendingMethod: "gesture" | "keyboard" | "voice" | "button" | null;
  pendingConfidence: number | null;
  lastSavedAt: number | null;
}

const STORAGE_PREFIX = "handexam_session_";

export class ExamStateManager {
  private snapshot: ExamSessionSnapshot;
  private listeners = new Set<(snap: ExamSessionSnapshot) => void>();

  constructor(examId: number) {
    this.snapshot = {
      state: "IDLE",
      examId,
      attemptId: null,
      currentQuestionIndex: 0,
      pendingOption: null,
      pendingMethod: null,
      pendingConfidence: null,
      lastSavedAt: null,
    };
    this.restoreFromStorage();
  }

  subscribe(fn: (snap: ExamSessionSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot);
    return () => this.listeners.delete(fn);
  }

  getSnapshot(): ExamSessionSnapshot {
    return { ...this.snapshot };
  }

  getState(): ExamState {
    return this.snapshot.state;
  }

  private emit() {
    this.persistToStorage();
    const copy = this.getSnapshot();
    for (const fn of this.listeners) {
      fn(copy);
    }
  }

  private persistToStorage() {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.setItem(
        `${STORAGE_PREFIX}${this.snapshot.examId}`,
        JSON.stringify({
          attemptId: this.snapshot.attemptId,
          currentQuestionIndex: this.snapshot.currentQuestionIndex,
          state: this.snapshot.state,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private restoreFromStorage() {
    if (typeof window === "undefined") return;
    try {
      const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${this.snapshot.examId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.currentQuestionIndex === "number" && parsed.currentQuestionIndex >= 0) {
        this.snapshot.currentQuestionIndex = parsed.currentQuestionIndex;
      }
      if (parsed.state === "EXAM_SUBMITTED") {
        this.snapshot.state = "EXAM_SUBMITTED";
      }
    } catch {
      // ignore malformed storage
    }
  }

  clearStorage() {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${this.snapshot.examId}`);
    } catch {
      // ignore
    }
  }

  transition(nextState: ExamState, patch: Partial<ExamSessionSnapshot> = {}) {
    // Prevent unauthorized state regressions after submission
    if (this.snapshot.state === "EXAM_SUBMITTED" && nextState !== "IDLE") {
      return;
    }
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      state: nextState,
    };
    this.emit();
  }
}
