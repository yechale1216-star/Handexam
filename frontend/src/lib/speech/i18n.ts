export type LangCode = "en" | "am";

export const SPEECH_PHRASES: Record<LangCode, {
  examStarted: (title: string, count: number, minutes: number) => string;
  questionRead: (num: number, total: number, prompt: string) => string;
  optionRead: (key: string, text: string) => string;
  writtenPromptHint: string;
  selectedPending: (key: string, text?: string) => string;
  confirmedSaved: (key: string) => string;
  cancelledSelection: string;
  uncertainGesture: string;
  noHandDetected: string;
  currentSelection: (key: string | null) => string;
  remainingTime: (minutes: number, seconds: number) => string;
  submittedOk: (receipt: string, answered: number, total: number) => string;
  errorPrefix: (msg: string) => string;
  audioTestSample: string;
  welcomeStudent: (name: string) => string;
  calibrationStart: string;
  calibrationSuccess: (gestureLabel: string) => string;
}> = {
  en: {
    examStarted: (title, count, minutes) =>
      `Alright, your ${title} examination is ready. There are ${count} questions, and you have ${minutes} minutes. You can ask me to repeat a question or check your remaining time whenever you like.`,
    questionRead: (num, total, prompt) =>
      `Question ${num} of ${total}. ${prompt}`,
    optionRead: (key, text) => `Option ${key}: ${text}.`,
    writtenPromptHint:
      "This is a written question. Go ahead and type or dictate your response, then let me know when you'd like to confirm it.",
    selectedPending: (key, text) =>
      `I've selected Option ${key}${text ? `, ${text}` : ""}. Would you like me to confirm this answer? Just say Confirm or Yes, or say Cancel to pick a different option.`,
    confirmedSaved: (key) => `Got it, Option ${key} is confirmed and saved.`,
    cancelledSelection: "No problem, I cleared that selection. Which option would you like instead?",
    uncertainGesture:
      "I couldn't quite make out that hand gesture. Hold your hand steady in front of the camera and try again.",
    noHandDetected:
      "I don't see a hand in the camera view right now. Center your hand, or use keys A through D.",
    currentSelection: (key) =>
      key
        ? `Right now, your confirmed answer for this question is Option ${key}.`
        : "You haven't confirmed an answer for this question yet.",
    remainingTime: (minutes, seconds) =>
      `You have ${minutes} minutes and ${seconds} seconds remaining.`,
    submittedOk: (receipt, answered, total) =>
      `Your examination is submitted! You answered ${answered} out of ${total} questions. Your receipt code is ${receipt}.`,
    errorPrefix: (msg) => `Heads up: ${msg}`,
    audioTestSample:
      "Hi there! HandExam AI is speaking with a natural conversational English voice. Feel free to adjust the speed and volume until it feels comfortable for you.",
    welcomeStudent: (name) =>
      `Welcome back, ${name}! Say what you'd like to do, or open Available Examinations whenever you're ready.`,
    calibrationStart:
      "Let's calibrate your hand gestures. Follow each prompt and hold your hand steadily in front of the camera.",
    calibrationSuccess: (label) =>
      `Great, ${label} is verified! Let's move to the next gesture.`,
  },
  am: {
    examStarted: (title, count, minutes) =>
      `እሺ፣ የ${title} ፈተና ተጀምሯል። ጠቅላላ ${count} ጥያቄዎች አሉ፣ እና ${minutes} ደቂቃ ጊዜ አለዎት። በማንኛውም ጊዜ ጥያቄውን እንድደግምልዎ ወይም የቀረውን ሰዓት እንድነግርዎ መጠየቅ ይችላሉ።`,
    questionRead: (num, total, prompt) =>
      `ጥያቄ ${num} ከ${total}። ${prompt}`,
    optionRead: (key, text) => `ምርጫ ${key}፡ ${text}።`,
    writtenPromptHint:
      "ይህ የጽሑፍ መልስ ጥያቄ ነው። መልስዎን በጽሑፍ ሳጥን ውስጥ ይጻፉ ወይም በድምጽ ያስገቡና ያረጋግጡ።",
    selectedPending: (key, text) =>
      `ምርጫ ${key}${text ? `፣ ${text}፣` : ""} ተመርጧል። ይህን መልስ ላረጋግጥልዎ? ለማረጋገጥ አረጋግጥ ወይም አዎ ይበሉ፣ ለመቀየር ደግሞ ሰርዝ ይበሉ።`,
    confirmedSaved: (key) => `እሺ፣ ምርጫ ${key} ተረጋግጦ ተቀምጧል።`,
    cancelledSelection: "ችግር የለም፣ ምርጫውን ሰርዤዋለሁ። ሌላ ምርጫ መምረጥ ይችላሉ።",
    uncertainGesture:
      "የእጅ ምልክቱን በግልጽ ማየት አልቻልኩም። እባክዎ እጅዎን በካሜራው ፊት በረጋ ሁኔታ ይያዙና ይድገሙ።",
    noHandDetected:
      "በካሜራው ውስጥ እጅ አልታየም። እጅዎን መሃል ላይ ያድርጉ ወይም የቁልፍ ሰሌዳ ቁልፎችን ይጠቀሙ።",
    currentSelection: (key) =>
      key
        ? `ለዚህ ጥያቄ አሁን የተረጋገጠው መልስዎ ምርጫ ${key} ነው።`
        : "ለዚህ ጥያቄ እስካሁን የተረጋገጠ መልስ የለም።",
    remainingTime: (minutes, seconds) =>
      `የቀረዎት ሰዓት ${minutes} ደቂቃ ከ${seconds} ሰከንድ ነው።`,
    submittedOk: (receipt, answered, total) =>
      `ፈተናዎ በተሳካ ሁኔታ ተልኳል! ከ${total} ጥያቄዎች ${answered}ቱን መልሰዋል። የማረጋገጫ ኮድዎ ${receipt} ነው።`,
    errorPrefix: (msg) => `ማሳሰቢያ፡ ${msg}`,
    audioTestSample:
      "ሰላም! ይህ የሃንድ ኤግዛም የተፈጥሮ የአማርኛ ድምጽ ነው። እስኪመችዎ ድረስ የንግግሩን ፍጥነትና የድምጽ መጠን ማስተካከል ይችላሉ።",
    welcomeStudent: (name) =>
      `እንኳን ደህና መጡ ${name}! ምን ማድረግ እንደሚፈልጉ በነፃነት ይናገሩ ወይም ያሉ ፈተናዎችን ይክፈቱ።`,
    calibrationStart:
      "የእጅ ምልክት ማስተካከያውን እንጀምር። እያንዳንዱን መመሪያ ተከትለው እጅዎን በካሜራው ፊት በረጋ ሁኔታ ይያዙ።",
    calibrationSuccess: (label) =>
      `በጣም ጥሩ፣ ለ${label} ያለው ምልክት ተረጋግጧል። ወደ ቀጣዩ እንሂድ።`,
  },
};
