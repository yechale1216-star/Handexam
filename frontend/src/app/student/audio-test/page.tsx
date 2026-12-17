"use client";

import React, { useState } from "react";
import { Volume2, Mic, Keyboard } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { SPEECH_PHRASES } from "@/lib/speech/i18n";
import { useExamAccessibility } from "@/hooks/useExamAccessibility";

export default function AudioTestPage() {
  const { updatePreferences } = useAuth();
  const { assistant } = useExamAccessibility("audio_test");
  const {
    language,
    setLanguage,
    rate,
    setRate,
    volume,
    setVolume,
    earconsEnabled,
    setEarconsEnabled,
    availableVoices,
    speak,
    cue,
  } = useSpeech();

  const [lastKey, setLastKey] = useState<string>("None yet");
  const [micTranscript, setMicTranscript] = useState<string>("");
  const [micStatus, setMicStatus] = useState<string>("Idle");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSavePrefs = async () => {
    try {
      await updatePreferences({
        preferred_language: language,
        speech_rate: rate,
        audio_volume: volume,
      });
      setSavedMsg("Audio preferences saved to your profile.");
      speak("Audio preferences saved.", { earcon: "confirm" });
    } catch (e: any) {
      speak(e.message, { earcon: "error" });
    }
  };

  const testMicrophone = () => {
    if (!assistant.stt.isSupported()) {
      const msg = assistant.stt.getCapabilityNotice(language);
      setMicStatus(msg);
      speak(msg, { earcon: "error" });
      return;
    }
    setMicStatus(`Listening (${language === "am" ? "am-ET" : "en-US"})...`);
    assistant.stt.start(
      language,
      {
        onResult: ({ transcript }) => {
          setMicTranscript(transcript);
          setMicStatus("Microphone verified.");
          speak(`Heard: ${transcript}`, { earcon: "confirm" });
        },
        onError: () => {
          setMicStatus("Microphone error or permission denied.");
          speak("Could not access microphone.", { earcon: "error" });
        },
      },
      false
    );
  };

  return (
    <RoleGuard allowedRoles={["student"]}>
      <div
        className="min-h-screen bg-slate-950 text-white"
        onKeyDown={(e) => {
          if (["a", "b", "c", "d", "1", "2", "3", "4", "Enter", "Escape"].includes(e.key)) {
            setLastKey(e.key);
          }
        }}
      >
        <Navbar dark />
        <main id="main-content" className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
          <h1 className="text-3xl font-extrabold text-yellow-300">
            Audio &amp; Input Device Testing
          </h1>
          <p className="text-slate-200">
            Test English and Amharic speech playback, wake-word activation, keyboard shortcuts, and
            microphone input before starting an examination.
          </p>

          {savedMsg && (
            <div role="status" className="rounded-xl border-2 border-emerald-400 bg-emerald-950 p-4 font-bold text-emerald-200">
              {savedMsg}
            </div>
          )}

          <section className="rounded-2xl border-2 border-yellow-400 bg-slate-900 p-6 space-y-5">
            <h2 className="text-xl font-bold text-yellow-300">1. Speech &amp; Language Controls</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lang-sel" className="block font-bold">Assistant Language</label>
                <select
                  id="lang-sel"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "en" | "am")}
                  className="mt-2 w-full rounded-xl border-2 border-slate-600 bg-slate-950 px-4 py-3 text-white"
                >
                  <option value="en">English (en-US)</option>
                  <option value="am">Amharic (am-ET)</option>
                </select>
              </div>

              <div>
                <label htmlFor="rate-range" className="block font-bold">
                  Speech Speed: {rate.toFixed(1)}x
                </label>
                <input
                  id="rate-range"
                  type="range"
                  min="0.6"
                  max="1.8"
                  step="0.1"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="mt-3 w-full"
                />
              </div>

              <div>
                <label htmlFor="vol-range" className="block font-bold">
                  Audio Volume: {Math.round(volume * 100)}%
                </label>
                <input
                  id="vol-range"
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.1"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="mt-3 w-full"
                />
              </div>

              <div className="flex items-center gap-3 pt-6">
                <input
                  id="earcons-chk"
                  type="checkbox"
                  checked={earconsEnabled}
                  onChange={(e) => setEarconsEnabled(e.target.checked)}
                  className="h-5 w-5"
                />
                <label htmlFor="earcons-chk" className="font-bold">
                  Enable Acoustic Confirmation Tones (Earcons)
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => speak(SPEECH_PHRASES.en.audioTestSample, { lang: "en" })}
                className="flex items-center gap-2 rounded-xl bg-sky-400 px-5 py-3 font-bold text-black hover:bg-sky-300"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>Test English Speech</span>
              </button>
              <button
                type="button"
                onClick={() => speak(SPEECH_PHRASES.am.audioTestSample, { lang: "am" })}
                className="flex items-center gap-2 rounded-xl bg-yellow-400 px-5 py-3 font-bold text-black hover:bg-yellow-300"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>Test Amharic Speech (አማርኛ)</span>
              </button>
              <button
                type="button"
                onClick={() => cue("confirm")}
                className="rounded-xl border-2 border-emerald-400 px-4 py-3 font-bold text-emerald-300 hover:bg-emerald-950"
              >
                Test Confirm Tone
              </button>
              <button
                type="button"
                onClick={handleSavePrefs}
                className="rounded-xl bg-emerald-500 px-5 py-3 font-bold text-black hover:bg-emerald-400"
              >
                Save Preferences
              </button>
            </div>
            <p className="text-xs text-slate-400">
              System voices detected: {availableVoices.length}. Amharic (`am-ET`) TTS voice:{" "}
              {assistant.tts.hasAmharicVoice()
                ? "Installed on this device."
                : "Not installed in OS/browser; earcons and English fallback remain active."}{" "}
              Wake-word fallback shortcut: <strong>Alt+V</strong> or <strong>Ctrl+Space</strong>.
            </p>
          </section>

          <section className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-2xl border-2 border-sky-400 bg-slate-900 p-6 space-y-3">
              <h2 className="flex items-center gap-2 text-xl font-bold text-sky-300">
                <Keyboard className="h-5 w-5" aria-hidden="true" />
                <span>2. Tactile / Keyboard Test</span>
              </h2>
              <p className="text-sm text-slate-300">
                Press keys A, B, C, D, 1–4, Enter, or Escape anywhere on this page to verify.
              </p>
              <p className="rounded-lg bg-slate-950 p-3 font-mono text-lg text-yellow-300">
                Last detected key: {lastKey}
              </p>
            </div>

            <div className="rounded-2xl border-2 border-purple-400 bg-slate-900 p-6 space-y-3">
              <h2 className="flex items-center gap-2 text-xl font-bold text-purple-300">
                <Mic className="h-5 w-5" aria-hidden="true" />
                <span>3. Microphone Voice Command Test</span>
              </h2>
              <p className="text-sm text-slate-300">{micStatus}</p>
              {micTranscript && (
                <p className="rounded-lg bg-slate-950 p-3 text-yellow-300">
                  Transcript: &ldquo;{micTranscript}&rdquo;
                </p>
              )}
              <button
                type="button"
                onClick={testMicrophone}
                className="rounded-xl bg-purple-400 px-5 py-3 font-bold text-black hover:bg-purple-300"
              >
                Test Microphone
              </button>
            </div>
          </section>
        </main>
      </div>
    </RoleGuard>
  );
}
