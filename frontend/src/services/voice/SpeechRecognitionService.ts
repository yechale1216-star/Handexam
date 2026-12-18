import { AppLanguage } from "./LanguageService";

export interface SpeechRecognitionResultEvent {
  transcript: string;
  alternatives: string[];
  confidence: number;
  isFinal: boolean;
}

export interface SpeechRecognitionCallbacks {
  onResult: (result: SpeechRecognitionResultEvent) => void;
  onError?: (reason: string) => void;
  onStateChange?: (listening: boolean) => void;
}

/**
 * Browser-local SpeechRecognition wrapper with explicit microphone privacy controls.
 * Never persists raw audio recordings.
 */
export class SpeechRecognitionService {
  private recognition: any = null;
  private listening = false;
  private manualStop = false;

  isSupported(): boolean {
    if (typeof window === "undefined") return false;
    return Boolean(
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    );
  }

  isListening(): boolean {
    return this.listening;
  }

  /**
   * Honest capability report: Web Speech API supports en-US broadly in Chromium/Edge,
   * while am-ET support depends on browser vendor speech backends and may be unavailable offline.
   */
  getCapabilityNotice(lang: AppLanguage): string {
    if (!this.isSupported()) {
      return lang === "am"
        ? "በዚህ አሳሽ ውስጥ የድምጽ ትዕዛዝ ማወቂያ አይገኝም። የቁልፍ ሰሌዳ እና የእጅ ምልክት መቆጣጠሪያዎች ሙሉ በሙሉ ይሰራሉ።"
        : "Speech recognition is unavailable in this browser. Keyboard and gesture controls remain fully active.";
    }
    if (lang === "am") {
      return "የአማርኛ ድምጽ ትዕዛዝ (am-ET) ንቁ ነው፤ ካልታወቀ የእንግሊዝኛ ትዕዛዝ፣ Alt+V ወይም የቁልፍ ሰሌዳ መቆጣጠሪያዎችን መጠቀም ይችላሉ።";
    }
    return "Speech recognition active for English (en-US).";
  }

  start(
    lang: AppLanguage,
    callbacks: SpeechRecognitionCallbacks,
    continuous = false
  ): boolean {
    if (!this.isSupported()) {
      callbacks.onError?.("unsupported");
      return false;
    }

    this.stop();
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = lang === "am" ? "am-ET" : "en-US";
    rec.continuous = continuous;
    rec.interimResults = false;
    rec.maxAlternatives = 3;

    this.manualStop = false;
    this.recognition = rec;

    rec.onstart = () => {
      this.listening = true;
      callbacks.onStateChange?.(true);
    };

    rec.onresult = (event: any) => {
      const latest = event.results[event.results.length - 1];
      if (!latest || !latest[0]) return;
      const alts: string[] = [];
      for (let i = 0; i < latest.length; i += 1) {
        const text = String(latest[i]?.transcript || "").trim();
        if (text) alts.push(text);
      }
      callbacks.onResult({
        transcript: alts[0] || "",
        alternatives: alts,
        confidence: Number(latest[0].confidence ?? 0.8),
        isFinal: Boolean(latest.isFinal),
      });
    };

    rec.onerror = (event: any) => {
      const errCode = String(event?.error || "unknown");
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        this.manualStop = true;
      }
      this.listening = false;
      callbacks.onStateChange?.(false);
      callbacks.onError?.(errCode);
    };

    rec.onend = () => {
      this.listening = false;
      callbacks.onStateChange?.(false);
      if (continuous && !this.manualStop && this.recognition === rec) {
        try {
          rec.start();
        } catch {
          // Ignore restart race if already stopped
        }
      }
    };

    try {
      rec.start();
      return true;
    } catch {
      this.listening = false;
      callbacks.onStateChange?.(false);
      callbacks.onError?.("start_failed");
      return false;
    }
  }

  stop() {
    this.manualStop = true;
    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors when idle
      }
    }
    this.listening = false;
  }
}
