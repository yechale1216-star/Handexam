"use client";

import React, { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, ADMIN_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch("/api/admin/analytics").then(setData);
  }, []);

  return (
    <RoleGuard allowedRoles={["admin"]}>
      <PortalShell title="Administrator" links={ADMIN_LINKS}>
        <h1 className="text-2xl font-extrabold">Examination Reports &amp; Analytics</h1>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold">Input Modality Usage</h2>
            <p className="mt-1 text-sm text-slate-600">
              Distribution of confirmed answers across camera hand gestures, keyboard, voice, and
              accessible buttons.
            </p>
            <ul className="mt-4 space-y-2">
              {data?.input_methods?.length ? (
                data.input_methods.map((m: any) => (
                  <li key={m.method} className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
                    <span className="font-semibold capitalize">{m.method}</span>
                    <span className="font-mono font-bold text-blue-700">{m.count} answers</span>
                  </li>
                ))
              ) : (
                <li className="text-sm text-slate-500">No submitted answers recorded yet.</li>
              )}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold">Examination Performance</h2>
            <ul className="mt-4 space-y-2">
              {data?.exam_stats?.length ? (
                data.exam_stats.map((ex: any) => (
                  <li key={ex.exam_id} className="rounded-lg bg-slate-50 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{ex.title}</span>
                      <span className="text-xs font-semibold uppercase text-slate-600">{ex.status}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      Submissions: {ex.submissions} | Average Score: {ex.average_percentage}%
                    </p>
                  </li>
                ))
              ) : (
                <li className="text-sm text-slate-500">No examinations created yet.</li>
              )}
            </ul>
          </section>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
