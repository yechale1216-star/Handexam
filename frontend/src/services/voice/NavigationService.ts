import { AudioFeedbackService } from "./AudioFeedbackService";
import { AppLanguage } from "./LanguageService";

export type PendingNavigationTarget = "START_EXAM" | "PRACTICE" | "EXIT_APP" | null;

export interface RouterAdapter {
  push: (href: string) => void;
  back: () => void;
}

/**
 * NavigationService: Controls voice-first navigation and two-step confirmations
 * before transitioning into examination or practice sessions.
 */
export class NavigationService {
  private pendingTarget: PendingNavigationTarget = null;

  constructor(private feedback: AudioFeedbackService) {}

  getPendingTarget(): PendingNavigationTarget {
    return this.pendingTarget;
  }

  clearPending() {
    this.pendingTarget = null;
  }

  requestStartExamination(lang: AppLanguage) {
    this.pendingTarget = "START_EXAM";
    this.feedback.prompt({
      en: "You are about to enter the examination section. Would you like to continue?",
      am: "ወደ ፈተና ክፍል ሊገቡ ነው። መቀጠል ይፈልጋሉ?",
    }, { lang });
  }

  requestPractice(lang: AppLanguage) {
    this.pendingTarget = "PRACTICE";
    this.feedback.prompt({
      en: "You are about to enter practice mode. Would you like to continue?",
      am: "ወደ ልምምድ ሁኔታ ሊገቡ ነው። መቀጠል ይፈልጋሉ?",
    }, { lang });
  }

  requestExit(lang: AppLanguage) {
    this.pendingTarget = "EXIT_APP";
    this.feedback.prompt({
      en: "Would you like to exit to the HandExam AI home page and pause listening?",
      am: "ወደ HandExam AI መነሻ ገጽ መመለስ እና ማይክሮፎን ማቆም ይፈልጋሉ?",
    }, { lang });
  }

  confirmPending(
    router: RouterAdapter,
    opts: { isAuthenticated: boolean; lang: AppLanguage; onExit?: () => void }
  ): boolean {
    if (!this.pendingTarget) return false;
    const target = this.pendingTarget;
    this.pendingTarget = null;

    if (target === "START_EXAM") {
      if (opts.isAuthenticated) {
        this.feedback.confirm(
          {
            en: "Please wait. Loading your available examination.",
            am: "እባክዎ ይጠብቁ። ያሉ ፈተናዎችን በመጫን ላይ።",
          },
          { lang: opts.lang }
        );
        router.push("/student/exams");
      } else {
        this.feedback.confirm(
          {
            en: "Please wait. Opening student sign in so we can load your assigned examination.",
            am: "እባክዎ ይጠብቁ። የተመደበልዎትን ፈተና ለመጫን የመግቢያ ገጽን በመክፈት ላይ።",
          },
          { lang: opts.lang }
        );
        router.push("/login?next=/student/exams");
      }
      return true;
    }

    if (target === "PRACTICE") {
      this.feedback.confirm(
        {
          en: "Please wait. Loading practice examination mode.",
          am: "እባክዎ ይጠብቁ። የልምምድ ፈተና ሁኔታን በመጫን ላይ።",
        },
        { lang: opts.lang }
      );
      router.push("/practice");
      return true;
    }

    if (target === "EXIT_APP") {
      opts.onExit?.();
      this.feedback.cancel(
        {
          en: "Returning to HandExam AI home page.",
          am: "ወደ HandExam AI መነሻ ገጽ በመመለስ ላይ።",
        },
        { lang: opts.lang }
      );
      router.push("/");
      return true;
    }

    return false;
  }

  cancelPending(lang: AppLanguage): boolean {
    if (!this.pendingTarget) return false;
    this.pendingTarget = null;
    this.feedback.cancel(
      {
        en: "Cancelled. Remaining on the current page.",
        am: "ተሰርዟል። በዚህ ገጽ ላይ ይቆያሉ።",
      },
      { lang }
    );
    return true;
  }

  goBack(router: RouterAdapter, lang: AppLanguage) {
    this.pendingTarget = null;
    this.feedback.prompt(
      {
        en: "Going back to the previous page.",
        am: "ወደ ቀዳሚው ገጽ በመመለስ ላይ።",
      },
      { lang }
    );
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }
}
