import { AppLanguage } from "./LanguageService";

export type AssistantPageContext =
  | "landing"
  | "login"
  | "register"
  | "dashboard"
  | "exam_select"
  | "exam_mode"
  | "calibration"
  | "audio_test"
  | "results"
  | "general";

export type AssistantIntentType =
  | "SIGN_IN"
  | "REGISTER"
  | "ACCESSIBILITY_GUIDE"
  | "READ_LOGIN_HELP"
  | "READ_REGISTER_HELP"
  | "START_EXAM"
  | "LIST_EXAMS"
  | "SELECT_EXAM_BY_NAME"
  | "CONFIRM_ACTION"
  | "CANCEL_ACTION"
  | "VIEW_RESULTS"
  | "OPEN_CALIBRATION"
  | "OPEN_AUDIO_TEST"
  | "READ_INSTRUCTIONS"
  | "NAV_NEXT"
  | "NAV_PREV"
  | "NAV_REPEAT"
  | "REPEAT_OPTIONS"
  | "CHECK_TIME"
  | "CHANGE_LANGUAGE"
  | "LOGOUT"
  | "GO_HOME"
  | "BACK_DASHBOARD"
  | "HELP"
  | "BLOCKED_ANSWER_IN_EXAM_MODE"
  | "UNKNOWN";

export interface InterpretedCommand {
  type: AssistantIntentType;
  rawTranscript: string;
  examQuery?: string;
  targetLanguage?: AppLanguage;
}

const EXAM_ANSWER_BLOCK_PATTERNS = [
  /\b(option|select|choose|answer|pick)\s*(a|b|c|d|1|2|3|4)\b/i,
  /^(a|b|c|d|one|two|three|four|1|2|3|4)$/i,
  /\b(confirm|submit|record|save)\s*(answer|exam|examination|selection)?\b/i,
  /(አማራጭ|ምርጫ)\s*(ሀ|ለ|ሐ|መ|a|b|c|d)/i,
  /(አረጋግጥ|መልስ\s*አረጋግጥ|ፈተና\s*ላክ|ላክ)/i,
];

export class CommandInterpreter {
  interpret(
    transcript: string,
    context: AssistantPageContext,
    availableExamTitles: string[] = []
  ): InterpretedCommand {
    const raw = transcript.trim();
    const lower = raw.toLowerCase();

    // CRITICAL EXAMINATION MODE RULE: never interpret voice as MCQ answer/confirm/submit
    if (context === "exam_mode") {
      for (const pat of EXAM_ANSWER_BLOCK_PATTERNS) {
        if (pat.test(raw)) {
          return { type: "BLOCKED_ANSWER_IN_EXAM_MODE", rawTranscript: raw };
        }
      }

      if (this.matchesAny(lower, raw, ["next question", "next", "ቀጣይ ጥያቄ", "ቀጣይ"])) {
        return { type: "NAV_NEXT", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["previous question", "previous", "back", "ያለፈውን ጥያቄ", "ያለፈው"])) {
        return { type: "NAV_PREV", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["repeat options", "read options", "options", "አማራጮቹን ድገም", "አማራጮች"])) {
        return { type: "REPEAT_OPTIONS", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["repeat question", "repeat", "read question", "ጥያቄውን ድገም", "ድገም"])) {
        return { type: "NAV_REPEAT", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["instruction", "instructions", "መመሪያ", "መመሪያ አንብብ"])) {
        return { type: "READ_INSTRUCTIONS", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["time", "remaining", "how much time", "ሰዓት", "የቀረው ሰዓት"])) {
        return { type: "CHECK_TIME", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["help", "assist", "navigation", "እርዳታ"])) {
        return { type: "HELP", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["change language", "amharic", "english", "ቋንቋ ቀይር", "አማርኛ", "እንግሊዝኛ"])) {
        return {
          type: "CHANGE_LANGUAGE",
          rawTranscript: raw,
          targetLanguage: this.detectTargetLang(lower, raw),
        };
      }
      return { type: "UNKNOWN", rawTranscript: raw };
    }

    // Global language switch outside or across non-exam pages
    if (this.matchesAny(lower, raw, ["change language", "switch language", "ቋንቋ ቀይር", "switch to amharic", "switch to english"])) {
      return {
        type: "CHANGE_LANGUAGE",
        rawTranscript: raw,
        targetLanguage: this.detectTargetLang(lower, raw),
      };
    }

    if (this.matchesAny(lower, raw, ["help", "what can i do", "እርዳታ", "ምን ማድረግ እችላለሁ"])) {
      return { type: "HELP", rawTranscript: raw };
    }

    // Context-specific interpretation: only offer/recognize valid actions in current state
    if (context === "landing" || context === "general") {
      if (this.matchesAny(lower, raw, ["sign in", "login", "log in", "መግባት", "ግባ"])) {
        return { type: "SIGN_IN", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["create account", "register", "sign up", "new account", "አዲስ መለያ", "ተመዝገብ"])) {
        return { type: "REGISTER", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["accessibility", "guide", "የአጠቃቀም መመሪያ"])) {
        return { type: "ACCESSIBILITY_GUIDE", rawTranscript: raw };
      }
    }

    if (context === "login") {
      if (this.matchesAny(lower, raw, ["create account", "register", "አዲስ መለያ"])) {
        return { type: "REGISTER", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["instruction", "explain", "how to login", "መመሪያ"])) {
        return { type: "READ_LOGIN_HELP", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["home", "landing", "መነሻ"])) {
        return { type: "GO_HOME", rawTranscript: raw };
      }
    }

    if (context === "register") {
      if (this.matchesAny(lower, raw, ["sign in", "login", "መግባት"])) {
        return { type: "SIGN_IN", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["instruction", "explain", "መመሪያ"])) {
        return { type: "READ_REGISTER_HELP", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["home", "landing", "መነሻ"])) {
        return { type: "GO_HOME", rawTranscript: raw };
      }
    }

    if (context === "dashboard" || context === "exam_select" || context === "calibration" || context === "audio_test" || context === "results") {
      if (this.matchesAny(lower, raw, ["log out", "logout", "sign out", "ውጣ"])) {
        return { type: "LOGOUT", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["dashboard", "home", "ዳሽቦርድ"])) {
        return { type: "BACK_DASHBOARD", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["result", "results", "score", "grades", "ውጤት", "ውጤቶች"])) {
        return { type: "VIEW_RESULTS", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["calibration", "calibrate", "gesture", "የእጅ ምልክት"])) {
        return { type: "OPEN_CALIBRATION", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["audio test", "test audio", "ድምጽ ሙከራ"])) {
        return { type: "OPEN_AUDIO_TEST", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["instruction", "instructions", "መመሪያ", "መመሪያ አንብብ"])) {
        return { type: "READ_INSTRUCTIONS", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["available exam", "available examinations", "list exam", "view exam", "ያሉ ፈተናዎች", "ፈተናዎችን አሳይ"])) {
        return { type: "LIST_EXAMS", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["start exam", "start examination", "take exam", "ፈተና ጀምር"])) {
        return { type: "START_EXAM", rawTranscript: raw };
      }
    }

    if (context === "exam_select") {
      if (this.matchesAny(lower, raw, ["yes", "begin", "confirm", "start it", "አዎ", "ጀምር", "አረጋግጥ"])) {
        return { type: "CONFIRM_ACTION", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["no", "cancel", "stop", "አይ", "ሰርዝ"])) {
        return { type: "CANCEL_ACTION", rawTranscript: raw };
      }
      for (const title of availableExamTitles) {
        const tLower = title.toLowerCase();
        if (lower.includes(tLower) || tLower.split(/\s+/).some((w) => w.length >= 4 && lower.includes(w))) {
          return { type: "SELECT_EXAM_BY_NAME", rawTranscript: raw, examQuery: title };
        }
      }
    }

    return { type: "UNKNOWN", rawTranscript: raw };
  }

  private matchesAny(lower: string, raw: string, phrases: string[]): boolean {
    return phrases.some((p) => lower.includes(p.toLowerCase()) || raw.includes(p));
  }

  private detectTargetLang(lower: string, raw: string): AppLanguage | undefined {
    if (lower.includes("amharic") || raw.includes("አማርኛ")) return "am";
    if (lower.includes("english") || raw.includes("እንግሊዝኛ")) return "en";
    return undefined;
  }
}
