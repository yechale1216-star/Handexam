"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { EarconKind } from "./earcons";
import { LangCode } from "./i18n";
import {
  AmharicNeuralVoiceId,
  EnglishNeuralVoiceId,
  NeuralVoiceId,
} from "@/services/voice/TextToSpeechService";
import {
  AssistantStateSnapshot,
  sharedVoiceAssistant,
} from "@/services/voice/VoiceAssistant";

export interface SpeechProviderInterface {
  speak(
    text: string,
    opts?: { lang?: LangCode; rate?: number; volume?: number; interrupt?: boolean }
  ): void;
  stop(): void;
}

interface SpeechContextValue {
  language: LangCode;
  setLanguage: (lang: LangCode) => void;
  rate: number;
  setRate: (rate: number) => void;
  volume: number;
  setVolume: (vol: number) => void;
  earconsEnabled: boolean;
  setEarconsEnabled: (v: boolean) => void;
  amharicVoice: AmharicNeuralVoiceId;
  setAmharicVoice: (v: AmharicNeuralVoiceId) => void;
  englishVoice: EnglishNeuralVoiceId;
  setEnglishVoice: (v: EnglishNeuralVoiceId) => void;
  isSpeaking: boolean;
  lastSpoken: string;
  availableVoices: SpeechSynthesisVoice[];
  speak: (
    text: string,
    opts?: {
      lang?: LangCode;
      interrupt?: boolean;
      earcon?: EarconKind;
      voiceId?: NeuralVoiceId;
    }
  ) => void;
  stopSpeaking: () => void;
  repeatLast: () => void;
  cue: (kind: EarconKind) => void;
}

const SpeechContext = createContext<SpeechContextValue | null>(null);

export function SpeechProvider({ children }: { children: React.ReactNode }) {
  const [snap, setSnap] = useState<AssistantStateSnapshot>(() =>
    sharedVoiceAssistant.getSnapshot()
  );
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [amharicVoice, setAmharicVoiceState] = useState<AmharicNeuralVoiceId>(() =>
    sharedVoiceAssistant.tts.getAmharicVoice()
  );
  const [englishVoice, setEnglishVoiceState] = useState<EnglishNeuralVoiceId>(() =>
    sharedVoiceAssistant.tts.getEnglishVoice()
  );

  useEffect(() => {
    const unsub = sharedVoiceAssistant.subscribe(setSnap);
    const updateVoices = () => {
      setAvailableVoices(sharedVoiceAssistant.tts.getAvailableVoices());
    };
    updateVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", updateVoices);
    }
    return () => {
      unsub();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener("voiceschanged", updateVoices);
      }
    };
  }, []);

  const setLanguage = useCallback((lang: LangCode) => {
    sharedVoiceAssistant.setAssistantLanguage(lang);
  }, []);

  const setRate = useCallback((rate: number) => {
    sharedVoiceAssistant.setSpeechRate(rate);
  }, []);

  const setVolume = useCallback((vol: number) => {
    sharedVoiceAssistant.setVolume(vol);
  }, []);

  const setEarconsEnabled = useCallback((v: boolean) => {
    sharedVoiceAssistant.setEarconsEnabled(v);
  }, []);

  const setAmharicVoice = useCallback((v: AmharicNeuralVoiceId) => {
    sharedVoiceAssistant.tts.setAmharicVoice(v);
    setAmharicVoiceState(v);
  }, []);

  const setEnglishVoice = useCallback((v: EnglishNeuralVoiceId) => {
    sharedVoiceAssistant.tts.setEnglishVoice(v);
    setEnglishVoiceState(v);
  }, []);

  const speak = useCallback(
    (
      text: string,
      opts?: {
        lang?: LangCode;
        interrupt?: boolean;
        earcon?: EarconKind;
        voiceId?: NeuralVoiceId;
      }
    ) => {
      sharedVoiceAssistant.speak(text, opts);
    },
    []
  );

  const stopSpeaking = useCallback(() => {
    sharedVoiceAssistant.stopSpeaking();
  }, []);

  const repeatLast = useCallback(() => {
    sharedVoiceAssistant.repeatLast();
  }, []);

  const cue = useCallback((kind: EarconKind) => {
    sharedVoiceAssistant.cue(kind);
  }, []);

  const value = useMemo(
    () => ({
      language: snap.assistantLanguage,
      setLanguage,
      rate: snap.rate,
      setRate,
      volume: snap.volume,
      setVolume,
      earconsEnabled: snap.earconsEnabled,
      setEarconsEnabled,
      amharicVoice,
      setAmharicVoice,
      englishVoice,
      setEnglishVoice,
      isSpeaking: snap.isSpeaking,
      lastSpoken: snap.lastSpoken,
      availableVoices,
      speak,
      stopSpeaking,
      repeatLast,
      cue,
    }),
    [
      amharicVoice,
      availableVoices,
      cue,
      englishVoice,
      repeatLast,
      setAmharicVoice,
      setEarconsEnabled,
      setEnglishVoice,
      setLanguage,
      setRate,
      setVolume,
      snap,
      speak,
      stopSpeaking,
    ]
  );

  return (
    <SpeechContext.Provider value={value}>{children}</SpeechContext.Provider>
  );
}

export function useSpeech() {
  const ctx = useContext(SpeechContext);
  if (!ctx) {
    throw new Error("useSpeech must be used inside SpeechProvider");
  }
  return ctx;
}
