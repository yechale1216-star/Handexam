export type AppLanguage = "en" | "am";

export interface BilingualText {
  en: string;
  am: string;
}

const STORAGE_ASSISTANT_LANG = "handexam_assistant_lang";
const STORAGE_EXAM_LANG = "handexam_exam_lang";

export class LanguageService {
  private assistantLang: AppLanguage = "en";
  private examLang: AppLanguage = "en";

  hydrateFromStorage() {
    if (typeof window === "undefined") return;
    try {
      const savedAssistant = localStorage.getItem(STORAGE_ASSISTANT_LANG);
      const savedExam = localStorage.getItem(STORAGE_EXAM_LANG);
      if (savedAssistant === "en" || savedAssistant === "am") {
        this.assistantLang = savedAssistant;
      }
      if (savedExam === "en" || savedExam === "am") {
        this.examLang = savedExam;
      }
      document.documentElement.lang = this.assistantLang;
    } catch {
      // ignore storage errors
    }
  }

  getAssistantLanguage(): AppLanguage {
    return this.assistantLang;
  }

  setAssistantLanguage(lang: AppLanguage) {
    this.assistantLang = lang;
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_ASSISTANT_LANG, lang);
      document.documentElement.lang = lang;
    }
  }

  getExamLanguage(): AppLanguage {
    return this.examLang;
  }

  setExamLanguage(lang: AppLanguage) {
    this.examLang = lang;
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_EXAM_LANG, lang);
    }
  }

  toggleAssistantLanguage(): AppLanguage {
    const next: AppLanguage = this.assistantLang === "en" ? "am" : "en";
    this.setAssistantLanguage(next);
    return next;
  }

  getLocale(lang: AppLanguage): string {
    return lang === "am" ? "am-ET" : "en-US";
  }

  pick(text: BilingualText, lang?: AppLanguage): string {
    const target = lang || this.assistantLang;
    return target === "am" ? text.am : text.en;
  }
}

export const BILINGUAL_PROMPTS = {
  landingWelcome: {
    en: "Hello! Welcome to HandExam AI. I'm your examination assistant. How can I help you today?",
    am: "ሰላም! እንኳን ወደ HandExam AI በደህና መጡ። እኔ የፈተና ረዳትዎ ነኝ። ዛሬ እንዴት ልረዳዎት እችላለሁ?",
  },
  landingInstructions: {
    en: "HandExam AI lets you navigate and complete examinations completely by voice, keyboard, or hand gestures. On this page, say Start Examination to open your exam, Practice to try a guided sample test, Help to hear commands, or Repeat to hear the welcome again. You can also press Alt plus V anytime to activate voice listening.",
    am: "HandExam AI ፈተናዎችን በድምጽ፣ በቁልፍ ሰሌዳ ወይም በእጅ ምልክት እንዲወስዱ ያስችልዎታል። በዚህ ገጽ ላይ ፈተና ጀምር፣ ልምምድ፣ እርዳታ ወይም ድገም ማለት ይችላሉ። በማንኛውም ጊዜ Alt+V መጫን ይችላሉ።",
  },
  loginGuide: {
    en: "Sign in page. Enter your student email ID, then enter your password, and press Enter to sign in. Passwords are never spoken aloud.",
    am: "የመግቢያ ገጽ። የተማሪ ኢሜይል መለያዎን ያስገቡ፣ ከዚያ የይለፍ ቃልዎን አስገብተው Enter ይጫኑ። የይለፍ ቃል በድምጽ አይነበብም።",
  },
  registerGuide: {
    en: "Create student account page. Enter your full name, email address, class group, preferred language, and a password of at least 6 characters.",
    am: "አዲስ የተማሪ መለያ መፍጠሪያ ገጽ። ሙሉ ስምዎን፣ ኢሜይልዎን፣ ክፍልዎን፣ የሚመርጡትን ቋንቋ እና ቢያንስ 6 ፊደል የይለፍ ቃል ያስገቡ።",
  },
  dashboardWelcome: {
    en: "Welcome to your dashboard. What would you like to do? You can say start examination, view available examinations, view previous results, hear instructions, change language, or log out.",
    am: "እንኳን ወደ ዳሽቦርድዎ በደህና መጡ። ምን ማድረግ ይፈልጋሉ? ፈተና ጀምር፣ ያሉ ፈተናዎችን አሳይ፣ ውጤቶችን አሳይ፣ መመሪያ አንብብ፣ ቋንቋ ቀይር ወይም ውጣ ማለት ይችላሉ።",
  },
  wakeWordReady: {
    en: "HandExam Assistant is ready. Please say a command.",
    am: "የHandExam ረዳት ዝግጁ ነው። እባክዎ ትዕዛዝዎን ይናገሩ።",
  },
  micMuted: {
    en: "Microphone paused and muted.",
    am: "ማይክሮፎን ቆሟል።",
  },
  micListeningWake: {
    en: "Microphone active. Say Hey HandExam, or press Alt plus V anytime to issue a command.",
    am: "ማይክሮፎን ነቅቷል። ሄይ ሃንድ ኤግዛም ይበሉ ወይም በማንኛውም ጊዜ Alt + V ይጫኑ።",
  },
  voiceAnswerBlocked: {
    en: "In Examination Mode, answers cannot be spoken by voice. Please use your configured hand gesture or keyboard fallback to select and confirm your answer.",
    am: "በፈተና ሁኔታ ውስጥ መልስ በድምጽ መስጠት አይፈቀድም። እባክዎ መልስዎን ለመምረጥና ለማረጋገጥ የእጅ ምልክት ወይም የቁልፍ ሰሌዳ ይጠቀሙ።",
  },
  languageSwitched: {
    en: "Assistant language switched to English.",
    am: "የረዳቱ ቋንቋ ወደ አማርኛ ተቀይሯል።",
  },
  unknownCommand: {
    en: "I did not understand that command. Say help to hear available actions for this page.",
    am: "ትዕዛዙን አልተረዳሁትም። በዚህ ገጽ ያሉትን ትዕዛዞች ለመስማት እርዳታ ይበሉ።",
  },
} as const;
