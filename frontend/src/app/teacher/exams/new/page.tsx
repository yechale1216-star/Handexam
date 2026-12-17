"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, TEACHER_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function CreateExamPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState(
    "Listen carefully to each question. Show 1 to 4 fingers for options A through D, open palm to confirm, or closed fist to cancel."
  );
  const [language, setLanguage] = useState<"en" | "am">("en");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const created = await apiFetch<any>("/api/teacher/exams", {
        method: "POST",
        body: JSON.stringify({
          title,
          description: description || null,
          instructions: instructions || null,
          language,
          duration_minutes: Number(durationMinutes),
          start_time: startTime ? new Date(startTime).toISOString() : null,
          end_time: endTime ? new Date(endTime).toISOString() : null,
        }),
      });
      router.push(`/teacher/exams/${created.id}`);
    } catch (e: any) {
      setErr(e.message);
      setSaving(false);
    }
  };

  return (
    <RoleGuard allowedRoles={["teacher", "admin"]}>
      <PortalShell title="Teacher Workspace" links={TEACHER_LINKS}>
        <h1 className="text-2xl font-extrabold">Create New Examination</h1>
        <p className="mt-1 text-slate-600">
          Configure examination details and spoken instructions. You will add questions and assign
          students next.
        </p>

        {err && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-900">{err}</div>}

        <form onSubmit={handleSubmit} className="mt-6 max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label htmlFor="ex-title" className="block text-sm font-bold">Examination Title</label>
            <input
              id="ex-title"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Grade 10 Biology Mid-Term"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            />
          </div>

          <div>
            <label htmlFor="ex-desc" className="block text-sm font-bold">Description (Optional)</label>
            <textarea
              id="ex-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="ex-inst" className="block text-sm font-bold">
              Spoken Instructions (Read aloud when student starts)
            </label>
            <textarea
              id="ex-inst"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ex-lang" className="block text-sm font-bold">Language</label>
              <select
                id="ex-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as "en" | "am")}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="en">English (en)</option>
                <option value="am">Amharic (am)</option>
              </select>
            </div>
            <div>
              <label htmlFor="ex-dur" className="block text-sm font-bold">Duration (Minutes)</label>
              <input
                id="ex-dur"
                type="number"
                min={1}
                max={360}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ex-start" className="block text-sm font-bold">Start Window (Optional)</label>
              <input
                id="ex-start"
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ex-end" className="block text-sm font-bold">End Window (Optional)</label>
              <input
                id="ex-end"
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? "Creating Draft..." : "Save Draft & Add Questions"}
          </button>
        </form>
      </PortalShell>
    </RoleGuard>
  );
}
