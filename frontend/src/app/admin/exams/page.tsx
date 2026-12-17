"use client";

import React, { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, ADMIN_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function AdminExamsPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>("/api/admin/exams"),
      apiFetch<any[]>("/api/admin/audit-logs?limit=50"),
    ]).then(([e, l]) => {
      setExams(e);
      setLogs(l);
    });
  }, []);

  return (
    <RoleGuard allowedRoles={["admin"]}>
      <PortalShell title="Administrator" links={ADMIN_LINKS}>
        <h1 className="text-2xl font-extrabold">Examination Management &amp; Audit Trail</h1>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold">All System Examinations ({exams.length})</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="p-3">Title</th>
                  <th className="p-3">Teacher</th>
                  <th className="p-3">Lang</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Questions</th>
                  <th className="p-3">Attempts</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exams.map((ex) => (
                  <tr key={ex.id}>
                    <td className="p-3 font-semibold">{ex.title}</td>
                    <td className="p-3">{ex.teacher_name}</td>
                    <td className="p-3 uppercase">{ex.language}</td>
                    <td className="p-3">{ex.duration_minutes} min</td>
                    <td className="p-3">{ex.question_count}</td>
                    <td className="p-3">{ex.attempt_count}</td>
                    <td className="p-3 font-semibold">{ex.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold">Recent Security &amp; Submission Audit Logs</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="p-2">Time (UTC)</th>
                  <th className="p-2">Action</th>
                  <th className="p-2">User ID</th>
                  <th className="p-2">Exam / Attempt</th>
                  <th className="p-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-2 font-mono">{new Date(l.created_at).toLocaleString()}</td>
                    <td className="p-2 font-bold">{l.action}</td>
                    <td className="p-2">{l.user_id ?? "—"}</td>
                    <td className="p-2">{l.exam_id ?? "—"} / {l.attempt_id ?? "—"}</td>
                    <td className="p-2 font-mono">{JSON.stringify(l.details)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </PortalShell>
    </RoleGuard>
  );
}
