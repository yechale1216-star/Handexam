"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle, FileText, Users, Activity, Award } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, TEACHER_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function TeacherDashboardPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<any[]>("/api/teacher/exams")
      .then(setExams)
      .catch((e) => setErr(e.message));
  }, []);

  const filtered = exams.filter((ex) => {
    const matchSearch =
      !search.trim() ||
      ex.title.toLowerCase().includes(search.trim().toLowerCase());
    const matchStatus = !statusFilter || ex.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <RoleGuard allowedRoles={["teacher", "admin"]}>
      <PortalShell title="Teacher Workspace" links={TEACHER_LINKS}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">Teacher Dashboard</h1>
            <p className="mt-1 text-slate-600">
              Create accessible examinations, assign students, monitor progress, and publish grades.
            </p>
          </div>
          <Link
            href="/teacher/exams/new"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
          >
            <PlusCircle className="h-5 w-5" aria-hidden="true" />
            <span>Create Examination</span>
          </Link>
        </div>

        {err && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">{err}</div>}

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <FileText className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <p className="mt-2 text-sm text-slate-600">Total Examinations</p>
            <p className="text-3xl font-extrabold">{exams.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Activity className="h-6 w-6 text-emerald-700" aria-hidden="true" />
            <p className="mt-2 text-sm text-slate-600">Published</p>
            <p className="text-3xl font-extrabold">
              {exams.filter((e) => e.status === "published").length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Award className="h-6 w-6 text-amber-600" aria-hidden="true" />
            <p className="mt-2 text-sm text-slate-600">Results Published</p>
            <p className="text-3xl font-extrabold">
              {exams.filter((e) => e.results_published).length}
            </p>
          </div>
        </div>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Your Examinations</h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                aria-label="Search examinations"
                placeholder="Search title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="p-3">Title</th>
                  <th className="p-3">Lang</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Questions</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-500">
                      No examinations found. Create your first examination to get started.
                    </td>
                  </tr>
                ) : (
                  filtered.map((ex) => (
                    <tr key={ex.id}>
                      <td className="p-3 font-bold">{ex.title}</td>
                      <td className="p-3 uppercase">{ex.language}</td>
                      <td className="p-3">{ex.duration_minutes} min</td>
                      <td className="p-3">{ex.question_count}</td>
                      <td className="p-3">
                        <span
                          className={
                            ex.status === "published"
                              ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800"
                              : "rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-800"
                          }
                        >
                          {ex.status}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/teacher/exams/${ex.id}`}
                            className="rounded bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800 hover:bg-blue-100"
                          >
                            Questions &amp; Assign
                          </Link>
                          <Link
                            href={`/teacher/exams/${ex.id}/monitor`}
                            className="rounded bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-200"
                          >
                            Monitor
                          </Link>
                          <Link
                            href={`/teacher/exams/${ex.id}/results`}
                            className="rounded bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            Results &amp; Grade
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </PortalShell>
    </RoleGuard>
  );
}
