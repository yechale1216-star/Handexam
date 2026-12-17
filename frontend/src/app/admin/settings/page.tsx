"use client";

import React, { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, ADMIN_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<any>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/api/admin/settings")
      .then(setSettings)
      .catch((e) => setErr(e.message));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const updated = await apiFetch("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          default_language: settings.default_language,
          default_speech_rate: Number(settings.default_speech_rate),
          gesture_confidence_threshold: Number(settings.gesture_confidence_threshold),
          gesture_hold_frames: Number(settings.gesture_hold_frames),
          allow_keyboard_fallback: settings.allow_keyboard_fallback,
          allow_voice_commands: settings.allow_voice_commands,
        }),
      });
      setSettings(updated);
      setMsg("System accessibility and recognition settings saved.");
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <RoleGuard allowedRoles={["admin"]}>
      <PortalShell title="Administrator" links={ADMIN_LINKS}>
        <h1 className="text-2xl font-extrabold">Accessibility &amp; Recognition Settings</h1>

        {msg && <div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{msg}</div>}
        {err && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-900">{err}</div>}

        {settings && (
          <form onSubmit={handleSave} className="mt-6 max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <label htmlFor="s-lang" className="block text-sm font-bold">Default Language</label>
              <select
                id="s-lang"
                value={settings.default_language}
                onChange={(e) => setSettings({ ...settings, default_language: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="en">English (en)</option>
                <option value="am">Amharic (am)</option>
              </select>
            </div>

            <div>
              <label htmlFor="s-rate" className="block text-sm font-bold">
                Default Speech Speed ({settings.default_speech_rate}x)
              </label>
              <input
                id="s-rate"
                type="range"
                min="0.6"
                max="1.8"
                step="0.1"
                value={settings.default_speech_rate}
                onChange={(e) => setSettings({ ...settings, default_speech_rate: Number(e.target.value) })}
                className="mt-1 w-full"
              />
            </div>

            <div>
              <label htmlFor="s-conf" className="block text-sm font-bold">
                Gesture Confidence Threshold ({Math.round(settings.gesture_confidence_threshold * 100)}%)
              </label>
              <input
                id="s-conf"
                type="range"
                min="0.50"
                max="0.95"
                step="0.02"
                value={settings.gesture_confidence_threshold}
                onChange={(e) => setSettings({ ...settings, gesture_confidence_threshold: Number(e.target.value) })}
                className="mt-1 w-full"
              />
            </div>

            <div>
              <label htmlFor="s-hold" className="block text-sm font-bold">
                Consecutive Stable Frames Required
              </label>
              <input
                id="s-hold"
                type="number"
                min={1}
                max={6}
                value={settings.gesture_hold_frames}
                onChange={(e) => setSettings({ ...settings, gesture_hold_frames: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={settings.allow_keyboard_fallback}
                  onChange={(e) => setSettings({ ...settings, allow_keyboard_fallback: e.target.checked })}
                />
                <span>Allow Keyboard &amp; Tactile Alternative Inputs</span>
              </label>
              <label className="flex items-center gap-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={settings.allow_voice_commands}
                  onChange={(e) => setSettings({ ...settings, allow_voice_commands: e.target.checked })}
                />
                <span>Allow Voice Command Navigation</span>
              </label>
              <p className="rounded-lg bg-slate-100 p-3 text-xs text-slate-700">
                <strong>Privacy Policy Enforced:</strong> Camera footage storage is permanently{" "}
                <strong>disabled ({String(settings.store_camera_footage)})</strong>. Frames are
                processed transiently in memory only.
              </p>
            </div>

            <button type="submit" className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-800">
              Save System Settings
            </button>
          </form>
        )}
      </PortalShell>
    </RoleGuard>
  );
}
