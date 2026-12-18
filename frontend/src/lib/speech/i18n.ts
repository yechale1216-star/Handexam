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
      `Examination ${title} started. There are ${count} questions. You have ${minutes} minutes remaining. Press R anytime to repeat the current question, or T to hear remaining time.`,
    questionRead: (num, total, prompt) =>
      `Question ${num} of ${total}. ${prompt}`,
    optionRead: (key, text) => `Option ${key}: ${text}.`,
    writtenPromptHint:
      "This is a written response question. Type your answer in the text area or use voice dictation, then confirm your response.",
    selectedPending: (key, text) =>
      `Option ${key} selected${text ? `, ${text}` : ""}. Would you like to confirm this answer? Say Confirm answer or Yes to save, or Cancel to choose another option.`,
    confirmedSaved: (key) => `Answer confirmed and saved: Option ${key}.`,
    cancelledSelection: "Selection cancelled. Please choose another option.",
    uncertainGesture:
      "Uncertain gesture detected. Please hold your hand clearly in front of the camera and repeat.",
    noHandDetected:
      "No hand detected in camera view. Center your hand or use keyboard keys A through D.",
    currentSelection: (key) =>
      key
        ? `Your currently confirmed answer for this question is Option ${key}.`
        : "You have not confirmed an answer for this question yet.",
    remainingTime: (minutes, seconds) =>
      `Remaining time: ${minutes} minutes and ${seconds} seconds.`,
    submittedOk: (receipt, answered, total) =>
      `Examination submitted successfully. You answered ${answered} of ${total} questions. Your receipt code is ${receipt}.`,
    errorPrefix: (msg) => `Notice: ${msg}`,
    audioTestSample:
      "Hello. HandExam AI audio test is active in English. Adjust speech speed and volume until comfortable.",
    welcomeStudent: (name) =>
      `Welcome ${name} to HandExam AI Student Portal. Use Tab to navigate, or open Available Examinations.`,
    calibrationStart:
      "Gesture calibration started. Follow each spoken instruction and hold your hand steadily in front of the camera.",
    calibrationSuccess: (label) =>
      `Calibration verified for ${label}. Moving to the next step.`,
  },
  am: {
    examStarted: (title, count, minutes) =>
      `የ${title} ፈተና ተጀምሯል። ጠቅላላ ${count} ጥያቄዎች አሉ። ${minutes} ደቂቃ ይቀርዎታል። ጥያቄውን ለመድገም R ይጫኑ፣ የቀረውን ሰዓት ለመስማት T ይጫኑ።`,
    questionRead: (num, total, prompt) =>
      `ጥያቄ ${num} ከ${total}። ${prompt}`,
    optionRead: (key, text) => `ምርጫ ${key}፡ ${text}።`,
    writtenPromptHint:
      "ይህ የጽሑፍ መልስ ጥያቄ ነው። መልስዎን በጽሑፍ ሳጥን ውስጥ ይጻፉ ወይም በድምጽ ያስገቡ፣ ከዚያ ያረጋግጡ።",
    selectedPending: (key, text) =>
      `ምርጫ ${key}${text ? `፣ ${text}` : ""} ተመርጧል። ይህን መልስ ማረጋገጥ ይፈልጋሉ? ለማረጋገጥ አረጋግጥ ወይም አዎ ይበሉ፣ ወይም ለመሰረዝ ሰርዝ ይበሉ።`,
    confirmedSaved: (key) => `መልስዎ ተረጋግጦ ተቀምጧል፡ ምርጫ ${key}።`,
    cancelledSelection: "ምርጫው ተሰርዟል። እባክዎ ሌላ ምርጫ ይምረጡ።",
    uncertainGesture:
      "የእጅ ምልክቱ ግልጽ አይደለም። እባክዎ እጅዎን በግልጽ በካሜራው ፊት ይያዙና ይድገሙ።",
    noHandDetected:
      "በካሜራው ውስጥ እጅ አልታየም። እጅዎን ያስተካክሉ ወይም የቁልፍ ሰሌዳ A እስከ D ይጠቀሙ።",
    currentSelection: (key) =>
      key
        ? `ለዚህ ጥያቄ የተረጋገጠው መልስዎ ምርጫ ${key} ነው።`
        : "ለዚህ ጥያቄ እስካሁን የተረጋገጠ መልስ የለም።",
    remainingTime: (minutes, seconds) =>
      `የቀረው ሰዓት፡ ${minutes} ደቂቃ ከ${seconds} ሰከንድ።`,
    submittedOk: (receipt, answered, total) =>
      `ፈተናዎ በተሳካ ሁኔታ ተልኳል። ከ${total} ጥያቄዎች ${answered} መልሰዋል። የማረጋገጫ ኮድዎ ${receipt} ነው።`,
    errorPrefix: (msg) => `ማሳሰቢያ፡ ${msg}`,
    audioTestSample:
      "ሰላም። የሃንድ ኤግዛም AI የአማርኛ ድምጽ ሙከራ እየሰራ ነው። የንግግር ፍጥነትና ድምጽ መጠን እንደሚመችዎ ያስተካክሉ።",
    welcomeStudent: (name) =>
      `እንኳን ደህና መጡ ${name} ወደ ሃንድ ኤግዛም AI የተማሪ ፖርታል።`,
    calibrationStart:
      "የእጅ ምልክት ማስተካከያ ተጀምሯል። እያንዳንዱን የድምጽ መመሪያ ይከተሉ።",
    calibrationSuccess: (label) =>
      `ለ${label} የእጅ ምልክት ማስተካከያ ተረጋግጧል።`,
  },
};
