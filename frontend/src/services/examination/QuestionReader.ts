import { SPEECH_PHRASES, LangCode } from "@/lib/speech/i18n";
import { HandExamVoiceAssistant } from "@/services/voice/VoiceAssistant";

export interface ExamQuestionItem {
  id: number;
  order_index: number;
  question_type: "mcq" | "written";
  prompt_text: string;
  audio_url?: string | null;
  options?: Array<{ key: string; text: string }> | null;
  points: number;
}

export class QuestionReader {
  constructor(private assistant: HandExamVoiceAssistant) {}

  readInstructions(title: string, instructions: string | null | undefined, count: number, minutes: number, examLang: LangCode) {
    const intro = SPEECH_PHRASES[examLang].examStarted(title, count, minutes);
    const extra = instructions ? ` ${instructions}` : "";
    const gestureHint =
      examLang === "am"
        ? " መልስ ለመምረጥ የእጅ ምልክት ወይም የቁልፍ ሰሌዳ ይጠቀሙ። በድምጽ መልስ መስጠት አይፈቀድም።"
        : " Select and confirm answers using hand gestures or keyboard fallback. Spoken answers are not accepted in Examination Mode.";
    this.assistant.speak(`${intro}${extra}${gestureHint}`, { lang: examLang });
  }

  readQuestionAndOptions(q: ExamQuestionItem, idx: number, total: number, examLang: LangCode, onEnd?: () => void) {
    const phrases = SPEECH_PHRASES[examLang];
    const parts = [phrases.questionRead(idx + 1, total, q.prompt_text)];
    if (q.question_type === "mcq" && Array.isArray(q.options)) {
      for (const opt of q.options) {
        parts.push(phrases.optionRead(opt.key, opt.text));
      }
    } else {
      parts.push(phrases.writtenPromptHint);
    }
    this.assistant.speak(parts.join(" "), { lang: examLang, onEnd });
  }

  readOptionsOnly(q: ExamQuestionItem, examLang: LangCode) {
    const phrases = SPEECH_PHRASES[examLang];
    if (q.question_type !== "mcq" || !Array.isArray(q.options)) {
      this.assistant.speak(phrases.writtenPromptHint, { lang: examLang });
      return;
    }
    const text = q.options.map((opt) => phrases.optionRead(opt.key, opt.text)).join(" ");
    this.assistant.speak(text, { lang: examLang });
  }

  readRemainingTime(remainingSeconds: number, assistantLang: LangCode) {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    this.assistant.speak(SPEECH_PHRASES[assistantLang].remainingTime(mins, secs), {
      lang: assistantLang,
    });
  }
}
