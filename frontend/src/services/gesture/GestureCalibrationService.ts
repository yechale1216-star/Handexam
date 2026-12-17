import { apiFetch } from "@/lib/api";

export interface GestureProfileData {
  id?: number;
  student_id?: number;
  vocabulary_json: Record<string, string>;
  custom_templates_json?: Record<string, number[]> | null;
  confidence_threshold: number;
  is_calibrated: boolean;
}

export class GestureCalibrationService {
  async loadVocabulary() {
    return apiFetch<{
      default_vocabulary: Record<string, string>;
      gestures: Array<{
        id: string;
        label_en: string;
        label_am: string;
        description_en: string;
        description_am: string;
        default_action: string;
      }>;
      actions: Array<{ id: string; label_en: string; label_am: string }>;
    }>("/api/cv/vocabulary");
  }

  async loadProfile(): Promise<GestureProfileData> {
    return apiFetch<GestureProfileData>("/api/student/gesture-profile");
  }

  async saveProfile(profile: GestureProfileData): Promise<GestureProfileData> {
    return apiFetch<GestureProfileData>("/api/student/gesture-profile", {
      method: "PUT",
      body: JSON.stringify({
        vocabulary_json: profile.vocabulary_json,
        custom_templates_json: profile.custom_templates_json ?? null,
        confidence_threshold: profile.confidence_threshold,
        is_calibrated: profile.is_calibrated,
      }),
    });
  }
}
