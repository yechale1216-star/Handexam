"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, TEACHER_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function MonitorExamPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);

  const load = useCallback(() => {
    apiFetch(`/api/teacher/exams/${params.id}/monitor`).then(setData);
  }, [params.id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <RoleGuard allowedRoles={["teacher", "admin"]}>
      <PortalShell title="Teacher Workspace" links={TEACHER_LINKS}>
        <h1 className="text-2xl font-extrabold">
          Live Examination Monitoring {data?.exam ? `— ${data.exam.title}` : ""}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Updates every 5 seconds with server-synchronized remaining time and answered counts.
        </p>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Status</th>
                <th className="p-3">Progress</th>
                <th className="p-3">Server Remaining Time</th>
                <th className="p-3">Started</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.attempts?.length ? (
                data.attempts.map((a: any) => (
                  <tr key={a.attempt_id}>
                    <td className="p-3 font-semibold">{a.student_name}</td>
                    <td className="p-3 uppercase text-xs font-bold">{a.status}</td>
                    <td className="p-3">{a.answered_count} / {a.total_questions}</td>
                    <td className="p-3 font-mono">
                      {a.status === "in_progress"
                        ? `${Math.floor(a.remaining_seconds / 60)}m ${a.remaining_seconds % 60}s`
                        : "Completed"}
                    </td>
                    <td className="p-3 text-xs">{new Date(a.started_at).toLocaleString()}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-500">
                    No students have started this examination yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
