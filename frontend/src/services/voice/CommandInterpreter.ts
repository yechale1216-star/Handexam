import { AppLanguage } from "./LanguageService";

export type AssistantPageContext =
  | "landing"
  | "login"
  | "register"
  | "dashboard"
  | "exam_select"
  | "exam_mode"
  | "practice"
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
  | "PRACTICE"
  | "LIST_EXAMS"
  | "SELECT_EXAM_BY_NAME"
  | "SELECT_OPTION"
  | "CONFIRM_ACTION"
  | "CANCEL_ACTION"
  | "SUBMIT_EXAM"
  | "VIEW_RESULTS"
  | "OPEN_CALIBRATION"
  | "OPEN_AUDIO_TEST"
  | "READ_INSTRUCTIONS"
  | "NAV_NEXT"
  | "NAV_PREV"
  | "NAV_REPEAT"
  | "REPEAT_OPTIONS"
  | "REPEAT_LAST"
  | "CHECK_TIME"
  | "CHANGE_LANGUAGE"
  | "LOGOUT"
  | "GO_HOME"
  | "GO_BACK"
  | "EXIT_APP"
  | "BACK_DASHBOARD"
  | "HELP"
  | "UNKNOWN";

export interface InterpretedCommand {
  type: AssistantIntentType;
  rawTranscript: string;
  examQuery?: string;
  selectedOption?: "A" | "B" | "C" | "D";
  targetLanguage?: AppLanguage;
}

const OPTION_PATTERNS: Array<{ option: "A" | "B" | "C" | "D"; regex: RegExp }> = [
  {
    option: "A",
    regex: /^(?:please\s+)?(?:select|choose|pick|answer)?\s*(?:option\s+)?a$|(?:^|\s)(?:select|choose|pick)\s+option\s+a\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:ሀ|አንድ|a)(?:\s+ነው)?|\bሀ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)/i,
  },
  {
    option: "B",
    regex: /^(?:please\s+)?(?:select|choose|pick|answer)?\s*(?:option\s+)?b$|(?:^|\s)(?:select|choose|pick)\s+option\s+b\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:ለ|ሁለት|b)(?:\s+ነው)?|\bለ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)/i,
  },
  {
    option: "C",
    regex: /^(?:please\s+)?(?:select|choose|pick|answer)?\s*(?:option\s+)?c$|(?:^|\s)(?:select|choose|pick)\s+option\s+c\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:ሐ|ሶስት|ሦስት|c)(?:\s+ነው)?|\bሐ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)/i,
  },
  {
    option: "D",
    regex: /^(?:please\s+)?(?:select|choose|pick|answer)?\s*(?:option\s+)?d$|(?:^|\s)(?:select|choose|pick)\s+option\s+d\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:መ|አራት|d)(?:\s+ነው)?|\bመ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)/i,
  },
];

/**
 * Hybrid CommandParser / CommandInterpreter:
 * - Uses deterministic fixed rules for critical examination & navigation commands.
 * - Uses flexible natural-language matching for general assistance.
 * - Never executes ambiguous option selections or unconfirmed submissions.
 */
export class CommandInterpreter {
  interpret(
    transcript: string,
    context: AssistantPageContext,
    availableExamTitles: string[] = []
  ): InterpretedCommand {
    const raw = transcript.trim();
    if (!raw) return { type: "UNKNOWN", rawTranscript: raw };
    const normalized = raw.replace(/[.!?,;:"'“”]/g, " ").replace(/\s+/g, " ").trim();
    const lower = normalized.toLowerCase();

    // Critical Examination Mode (and Practice Mode): deterministic rules only
    if (context === "exam_mode" || context === "practice") {
      // Reject ambiguous multi-option utterances like "option A or B" or "maybe B"
      if (/\b(or|maybe|probably|guess|not sure)\b/i.test(lower)) {
        return { type: "UNKNOWN", rawTranscript: raw };
      }

      const matchedOptions = OPTION_PATTERNS.filter((p) => p.regex.test(normalized));
      if (matchedOptions.length === 1) {
        return {
          type: "SELECT_OPTION",
          rawTranscript: raw,
          selectedOption: matchedOptions[0].option,
        };
      }
      if (matchedOptions.length > 1) {
        return { type: "UNKNOWN", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "confirm answer",
          "confirm selection",
          "confirm",
          "yes",
          "አረጋግጥ",
          "መልስ አረጋግጥ",
          "አዎ",
        ])
      ) {
        return { type: "CONFIRM_ACTION", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "cancel answer",
          "cancel selection",
          "cancel",
          "no",
          "clear selection",
          "ሰርዝ",
          "አይ",
        ])
      ) {
        return { type: "CANCEL_ACTION", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "submit examination",
          "submit exam",
          "finish examination",
          "finish exam",
          "ፈተና ላክ",
          "ፈተናውን ላክ",
        ])
      ) {
        return { type: "SUBMIT_EXAM", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "next question",
          "go to next question",
          "next",
          "ቀጣይ ጥያቄ",
          "ቀጣዩን ጥያቄ",
          "ቀጣዩን ጥያቄ አሳየኝ",
          "ቀጣይ",
        ])
      ) {
        return { type: "NAV_NEXT", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "previous question",
          "go to previous question",
          "previous",
          "go back",
          "ያለፈውን ጥያቄ",
          "ያለፈው",
          "የቀድሞውን ጥያቄ",
        ])
      ) {
        return { type: "NAV_PREV", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "repeat options",
          "read options",
          "read the options",
          "what are the options",
          "options",
          "አማራጮቹን ድገም",
          "አማራጮቹን አንብብ",
          "አማራጮች",
        ])
      ) {
        return { type: "REPEAT_OPTIONS", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "read the question again",
          "read question again",
          "repeat the question",
          "repeat question",
          "read question",
          "ጥያቄውን ድገም",
          "ጥያቄውን እንደገና አንብብልኝ",
          "ጥያቄውን እንደገና",
          "ጥያቄውን አንብብልኝ",
        ])
      ) {
        return { type: "NAV_REPEAT", rawTranscript: raw };
      }

      if (lower === "repeat" || raw === "ድገም") {
        return { type: "REPEAT_LAST", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "hear instructions",
          "read instructions",
          "instructions",
          "instruction",
          "መመሪያ",
          "መመሪያ አንብብ",
        ])
      ) {
        return { type: "READ_INSTRUCTIONS", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "how much time",
          "remaining time",
          "time remaining",
          "check time",
          "time",
          "ሰዓት",
          "የቀረው ሰዓት",
        ])
      ) {
        return { type: "CHECK_TIME", rawTranscript: raw };
      }

      if (this.matchesAny(lower, raw, ["exit", "quit", "leave exam", "ውጣ"])) {
        return { type: "EXIT_APP", rawTranscript: raw };
      }

      if (this.matchesAny(lower, raw, ["help", "what can i say", "assist", "እርዳታ"])) {
        return { type: "HELP", rawTranscript: raw };
      }

      if (
        this.matchesAny(lower, raw, [
          "change language",
          "switch to amharic",
          "switch to english",
          "amharic",
          "english",
          "ቋንቋ ቀይር",
          "አማርኛ",
          "እንግሊዝኛ",
        ])
      ) {
        return {
          type: "CHANGE_LANGUAGE",
          rawTranscript: raw,
          targetLanguage: this.detectTargetLang(lower, raw),
        };
      }

      return { type: "UNKNOWN", rawTranscript: raw };
    }

    // Global language switching outside exam mode
    if (
      this.matchesAny(lower, raw, [
        "change language",
        "switch language",
        "switch to amharic",
        "switch to english",
        "ቋንቋ ቀይር",
        "ቋንቋ",
        "ወደ አማርኛ",
        "ወደ እንግሊዝኛ",
        "አማርኛ",
        "እንግሊዝኛ",
        "amharic",
        "english",
      ])
    ) {
      return {
        type: "CHANGE_LANGUAGE",
        rawTranscript: raw,
        targetLanguage: this.detectTargetLang(lower, raw),
      };
    }

    // Global yes/no confirmation responses (used by NavigationService confirmations)
    if (
      this.matchesAny(lower, raw, [
        "yes",
        "yeah",
        "yep",
        "continue",
        "proceed",
        "confirm",
        "okay",
        "ok",
        "sure",
        "begin",
        "start it",
        "አዎ",
        "እሺ",
        "አረጋግጥ",
      ])
    ) {
      return { type: "CONFIRM_ACTION", rawTranscript: raw };
    }

    if (this.matchesAny(lower, raw, ["no", "nope", "cancel", "never mind", "አይ", "ሰርዝ", "ተው"])) {
      return { type: "CANCEL_ACTION", rawTranscript: raw };
    }

    // Global navigation & assistance commands (with NLU phrasings)
    if (
      this.matchesAny(lower, raw, [
        "repeat welcome",
        "repeat",
        "say that again",
        "read again",
        "play welcome",
        "ድገም",
      ])
    ) {
      return { type: "REPEAT_LAST", rawTranscript: raw };
    }

    if (
      this.matchesAny(lower, raw, [
        "go back",
        "back",
        "previous page",
        "return",
        "ተመለስ",
      ])
    ) {
      return { type: "GO_BACK", rawTranscript: raw };
    }

    if (this.matchesAny(lower, raw, ["exit", "quit", "close", "stop assistant", "ውጣ"])) {
      return { type: "EXIT_APP", rawTranscript: raw };
    }

    if (
      this.matchesAny(lower, raw, [
        "help",
        "what can i do",
        "what can i say",
        "options",
        "assist",
        "እርዳታ",
        "እርዳታ እፈልጋለሁ",
        "እርዳኝ",
        "ሰላም",
        "ምን ማድረግ እችላለሁ",
      ])
    ) {
      return { type: "HELP", rawTranscript: raw };
    }

    if (
      this.matchesAny(lower, raw, [
        "hear instructions",
        "read instructions",
        "instructions",
        "how does this work",
        "how to use",
        "መመሪያ",
        "መመሪያ ስማ",
        "መመሪያ አንብብ",
        "መመሪያ አንብብልኝ",
      ])
    ) {
      return { type: "READ_INSTRUCTIONS", rawTranscript: raw };
    }

    if (
      this.matchesAny(lower, raw, [
        "practice",
        "practice mode",
        "practice exam",
        "try practice",
        "let us practice",
        "lets practice",
        "ልምምድ",
      ])
    ) {
      return { type: "PRACTICE", rawTranscript: raw };
    }

    if (
      this.matchesAny(lower, raw, [
        "start examination",
        "start exam",
        "take examination",
        "take exam",
        "take my test",
        "begin examination",
        "open examination",
        "ፈተና ጀምር",
        "ፈተናዬን መጀመር እፈልጋለሁ",
        "ፈተናዬን መጀመር",
        "ፈተና መጀመር",
        "ፈተና ውሰድ",
      ])
    ) {
      return { type: "START_EXAM", rawTranscript: raw };
    }

    // Context-specific interpretation
    if (context === "landing" || context === "general") {
      if (this.matchesAny(lower, raw, ["sign in", "login", "log in", "መግባት", "ግባ", "መግቢያ"])) {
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
      if (this.matchesAny(lower, raw, ["create account", "register", "አዲስ መለያ", "ተመዝገብ"])) {
        return { type: "REGISTER", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["how to login", "explain", "መመሪያ"])) {
        return { type: "READ_LOGIN_HELP", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["home", "landing", "መነሻ"])) {
        return { type: "GO_HOME", rawTranscript: raw };
      }
    }

    if (context === "register") {
      if (this.matchesAny(lower, raw, ["sign in", "login", "መግባት", "ግባ"])) {
        return { type: "SIGN_IN", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["explain", "መመሪያ"])) {
        return { type: "READ_REGISTER_HELP", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["home", "landing", "መነሻ"])) {
        return { type: "GO_HOME", rawTranscript: raw };
      }
    }

    if (
      context === "dashboard" ||
      context === "exam_select" ||
      context === "calibration" ||
      context === "audio_test" ||
      context === "results"
    ) {
      if (this.matchesAny(lower, raw, ["log out", "logout", "sign out", "ውጣ"])) {
        return { type: "LOGOUT", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["dashboard", "home", "ዳሽቦርድ", "መነሻ"])) {
        return { type: "BACK_DASHBOARD", rawTranscript: raw };
      }
      if (
        this.matchesAny(lower, raw, [
          "exam history",
          "my exam history",
          "open my exam history",
          "result",
          "results",
          "score",
          "grades",
          "ውጤት",
          "ውጤቶች",
          "የፈተና ታሪክ",
        ])
      ) {
        return { type: "VIEW_RESULTS", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["calibration", "calibrate", "gesture", "የእጅ ምልክት", "ማስተካከያ"])) {
        return { type: "OPEN_CALIBRATION", rawTranscript: raw };
      }
      if (this.matchesAny(lower, raw, ["audio test", "test audio", "ድምጽ ሙከራ"])) {
        return { type: "OPEN_AUDIO_TEST", rawTranscript: raw };
      }
      if (
        this.matchesAny(lower, raw, [
          "read instructions",
          "read the exam instructions",
          "read exam instructions",
          "exam instructions",
          "የፈተና መመሪያ",
          "መመሪያውን አንብብ",
        ])
      ) {
        return { type: "READ_INSTRUCTIONS", rawTranscript: raw };
      }
      if (
        this.matchesAny(lower, raw, [
          "open my exams",
          "my exams",
          "available exam",
          "available examinations",
          "what exams are available",
          "list exam",
          "view exam",
          "ያሉ ፈተናዎች",
          "ፈተናዎችን አሳይ",
          "ፈተናዎቼን ክፈት",
          "ፈተናዎች",
        ])
      ) {
        return { type: "LIST_EXAMS", rawTranscript: raw };
      }
    }

    if (context === "dashboard" || context === "exam_select") {
      const stopWords = new Set(["mock", "exam", "examination", "test", "quiz", "assessment", "general"]);
      for (const title of availableExamTitles) {
        const cleanedTitle = title.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, " ");
        const words = cleanedTitle.split(/\s+/).filter((w) => w.length >= 4 && !stopWords.has(w));
        if (lower.includes(title.toLowerCase()) || words.some((w) => lower.includes(w))) {
          return { type: "SELECT_EXAM_BY_NAME", rawTranscript: raw, examQuery: title };
        }
      }
    }

    return { type: "UNKNOWN", rawTranscript: raw };
  }

  /**
   * Checks multiple STT recognition alternatives and picks the first non-UNKNOWN match.
   */
  interpretAlternatives(
    alternatives: string[],
    context: AssistantPageContext,
    availableExamTitles: string[] = []
  ): InterpretedCommand {
    for (const alt of alternatives) {
      const res = this.interpret(alt, context, availableExamTitles);
      if (res.type !== "UNKNOWN") return res;
    }
    return this.interpret(alternatives[0] || "", context, availableExamTitles);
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

export { CommandInterpreter as CommandParser };
