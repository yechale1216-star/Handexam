/**
 * Shared formatting helpers for Student Portal exam metadata, subject extraction,
 * accessible date/time presentation, and status labeling in English and Amharic.
 */

import type { LangCode as Language } from "@/lib/speech/i18n";

export interface StudentExamSummary {
  id: number;
  title: string;
  description: string | null;
  instructions: string | null;
  language: "en" | "am";
  duration_minutes: number;
  start_time: string | null;
  end_time: string | null;
  question_count: number;
  results_published: boolean;
  availability: "available" | "in_progress" | "completed" | "upcoming" | "closed";
  attempt_id: number | null;
  attempt_status: string | null;
}

export interface ParsedExamMetadata {
  subject: string;
  displayTitle: string;
}

const KNOWN_SUBJECTS: Array<{ match: RegExp; en: string; am: string }> = [
  { match: /\bmath(ematics)?\b|ሒሳብ/i, en: "Mathematics", am: "ሒሳብ" },
  { match: /\bphysics\b|ፊዚክስ/i, en: "Physics", am: "ፊዚክስ" },
  { match: /\bchemistry\b|ኬሚስትሪ/i, en: "Chemistry", am: "ኬሚስትሪ" },
  { match: /\bbiology\b|ባዮሎጂ/i, en: "Biology", am: "ባዮሎጂ" },
  { match: /\benglish\b|እንግሊዝኛ/i, en: "English", am: "እንግሊዝኛ" },
  { match: /\bamharic\b|አማርኛ/i, en: "Amharic", am: "አማርኛ" },
  { match: /\bhistory\b|ታሪክ/i, en: "History", am: "ታሪክ" },
  { match: /\bgeography\b|ጂኦግራፊ/i, en: "Geography", am: "ጂኦግራፊ" },
  { match: /\bcivics\b|citizenship|ሥነ\s*ዜጋ/i, en: "Civics", am: "ሥነ ዜጋ" },
  { match: /\beconomics\b|ኢኮኖሚክስ/i, en: "Economics", am: "ኢኮኖሚክስ" },
  { match: /\bict\b|computer|informatics|ኮምፒውተር/i, en: "Information Technology", am: "ኢንፎርሜሽን ቴክኖሎጂ" },
  { match: /\bscience\b|ሳይንስ/i, en: "General Science", am: "አጠቃላይ ሳይንስ" },
  { match: /\bpractice\b|ልምምድ/i, en: "Practice Assessment", am: "የልምምድ ፈተና" },
];

/**
 * Extracts a clean subject name and display title from an exam title
 * such as "Mock Exam 4: Mathematics — Algebra & Geometry".
 */
export function parseExamMetadata(rawTitle: string, lang: Language): ParsedExamMetadata {
  const title = rawTitle.trim();
  for (const entry of KNOWN_SUBJECTS) {
    if (entry.match.test(title)) {
      return {
        subject: lang === "am" ? entry.am : entry.en,
        displayTitle: title,
      };
    }
  }
  const colonIdx = title.indexOf(":");
  if (colonIdx > 0 && colonIdx < title.length - 1) {
    const afterColon = title.slice(colonIdx + 1).trim();
    const dashPart = afterColon.split(/—|-|\|/)[0]?.trim();
    if (dashPart && dashPart.length >= 3 && dashPart.length <= 40) {
      return {
        subject: dashPart,
        displayTitle: title,
      };
    }
  }
  return {
    subject: lang === "am" ? "አጠቃላይ ትምህርት" : "General Studies",
    displayTitle: title,
  };
}

/**
 * Formats an exam schedule window cleanly for screen readers and sighted users.
 */
export function formatExamWindow(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  lang: Language
): string {
  const locale = lang === "am" ? "am-ET" : "en-US";
  const formatSingle = (iso: string) => {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleString(locale, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  if (startIso && endIso) {
    return lang === "am"
      ? `${formatSingle(startIso)} እስከ ${formatSingle(endIso)}`
      : `${formatSingle(startIso)} to ${formatSingle(endIso)}`;
  }
  if (startIso) {
    return lang === "am"
      ? `መጀመሪያ፡ ${formatSingle(startIso)}`
      : `Starts ${formatSingle(startIso)}`;
  }
  if (endIso) {
    return lang === "am"
      ? `መጨረሻ፡ ${formatSingle(endIso)}`
      : `Closes ${formatSingle(endIso)}`;
  }
  return lang === "am" ? "በማንኛውም ጊዜ ክፍት" : "Open / Flexible schedule";
}

export function getExamStatusLabel(
  availability: StudentExamSummary["availability"],
  lang: Language
): string {
  if (lang === "am") {
    switch (availability) {
      case "available":
        return "ዝግጁ";
      case "in_progress":
        return "በመካሄድ ላይ";
      case "completed":
        return "ተጠናቅቋል";
      case "upcoming":
        return "በቅርቡ";
      case "closed":
      default:
        return "ተዘግቷል";
    }
  }
  switch (availability) {
    case "available":
      return "Available";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
    case "upcoming":
      return "Upcoming";
    case "closed":
    default:
      return "Closed";
  }
}

export function isExamStartable(availability: StudentExamSummary["availability"]): boolean {
  return availability === "available" || availability === "in_progress";
}
