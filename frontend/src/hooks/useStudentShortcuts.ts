"use client";

import { useCallback, useEffect, useState } from "react";
import { sharedVoiceAssistant } from "@/services/voice/VoiceAssistant";
import type { LangCode as Language } from "@/lib/speech/i18n";

export interface StudentShortcutConfig {
  headingKey: string;
  repeatKey: string;
  customEnabled: boolean;
}

const STORAGE_KEY = "handexam_student_shortcuts";

export const DEFAULT_SHORTCUTS: StudentShortcutConfig = {
  headingKey: "h",
  repeatKey: "r",
  customEnabled: true,
};

export function loadShortcutConfig(): StudentShortcutConfig {
  if (typeof window === "undefined") return DEFAULT_SHORTCUTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SHORTCUTS;
    const parsed = JSON.parse(raw) as Partial<StudentShortcutConfig>;
    return {
      headingKey:
        typeof parsed.headingKey === "string" && parsed.headingKey.trim().length === 1
          ? parsed.headingKey.trim().toLowerCase()
          : DEFAULT_SHORTCUTS.headingKey,
      repeatKey:
        typeof parsed.repeatKey === "string" && parsed.repeatKey.trim().length === 1
          ? parsed.repeatKey.trim().toLowerCase()
          : DEFAULT_SHORTCUTS.repeatKey,
      customEnabled:
        typeof parsed.customEnabled === "boolean"
          ? parsed.customEnabled
          : DEFAULT_SHORTCUTS.customEnabled,
    };
  } catch {
    return DEFAULT_SHORTCUTS;
  }
}

export function saveShortcutConfig(next: StudentShortcutConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("handexam:shortcuts-updated", { detail: next }));
  } catch {
    // ignore storage errors
  }
}

export interface UseStudentShortcutsOptions {
  lang: Language;
  headingText?: string;
  onRepeat?: () => void;
  onEscape?: () => void;
  enabled?: boolean;
}

/**
 * Accessible keyboard shortcuts for the Student Portal:
 * - Tab / Shift+Tab / Enter remain native browser focus navigation.
 * - Escape closes open dialogs or triggers back navigation.
 * - H (configurable) reads the current page heading aloud.
 * - R (configurable) repeats current page summary / information.
 * Safely ignores text inputs and modifier combinations so screen-reader chords (NVDA/Narrator) are untouched.
 */
export function useStudentShortcuts({
  lang,
  headingText,
  onRepeat,
  onEscape,
  enabled = true,
}: UseStudentShortcutsOptions) {
  const [config, setConfig] = useState<StudentShortcutConfig>(DEFAULT_SHORTCUTS);

  useEffect(() => {
    setConfig(loadShortcutConfig());
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<StudentShortcutConfig>).detail;
      if (detail) setConfig(detail);
      else setConfig(loadShortcutConfig());
    };
    window.addEventListener("handexam:shortcuts-updated", onUpdated);
    return () => window.removeEventListener("handexam:shortcuts-updated", onUpdated);
  }, []);

  const announceHeading = useCallback(() => {
    const fallbackH1 =
      typeof document !== "undefined"
        ? document.querySelector("h1")?.textContent?.trim() || ""
        : "";
    const resolved = (headingText || fallbackH1).trim();
    if (!resolved) return;
    sharedVoiceAssistant.speak(resolved, { lang, interrupt: true });
  }, [headingText, lang]);

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditingText =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        Boolean(target?.isContentEditable);

      if (e.key === "Escape") {
        if (isEditingText && target) {
          target.blur();
        }
        if (onEscape) {
          e.preventDefault();
          onEscape();
        }
        return;
      }

      // Never hijack typing or modifier-key shortcuts (Alt/Ctrl/Meta/Shift) used by NVDA/Narrator/browser
      if (isEditingText || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (!config.customEnabled) return;

      const pressed = e.key.toLowerCase();
      if (pressed === config.headingKey) {
        e.preventDefault();
        announceHeading();
      } else if (pressed === config.repeatKey && onRepeat) {
        e.preventDefault();
        onRepeat();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [announceHeading, config, enabled, onEscape, onRepeat]);

  const updateConfig = useCallback((next: StudentShortcutConfig) => {
    setConfig(next);
    saveShortcutConfig(next);
  }, []);

  return {
    config,
    updateConfig,
    announceHeading,
  };
}
