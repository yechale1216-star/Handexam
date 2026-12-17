import type { Metadata } from "next";
import "./globals.css";
import { SpeechProvider } from "@/lib/speech/SpeechProvider";
import { AuthProvider } from "@/lib/auth/AuthProvider";
import { VoiceAssistantProvider } from "@/components/accessibility/VoiceAssistantProvider";
import { VoiceStatus } from "@/components/accessibility/VoiceStatus";

export const metadata: Metadata = {
  title: "HandExam AI — Accessible Examination Platform",
  description:
    "AI-powered accessible examination system for blind and visually impaired students using bilingual English/Amharic voice interaction and privacy-first hand gesture recognition.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <a href="#main-content" className="sr-skip-link">
          Skip to main content
        </a>
        <VoiceAssistantProvider>
          <SpeechProvider>
            <AuthProvider>
              <VoiceStatus />
              {children}
            </AuthProvider>
          </SpeechProvider>
        </VoiceAssistantProvider>
      </body>
    </html>
  );
}
