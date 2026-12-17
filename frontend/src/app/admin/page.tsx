"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { School, Users, FileText, CheckCircle2 } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, ADMIN_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/api/admin/overview")
      .then(setOverview)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <RoleGuard allowedRoles={["admin"]}>
      <PortalShell title="Administrator" links={ADMIN_LINKS}>
        <h1 className="text-2xl font-extrabold">Administrator Dashboard</h1>
        <p className="mt-1 text-slate-600">
          Manage schools, teachers, blind students, accessibility defaults, and exam integrity.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-lg bg-red-50 p-4 text-red-800">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <School className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-600">Schools</p>
            <p className="mt-1 text-3xl font-extrabold">{overview?.total_schools ?? "—"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Users className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-600">Teachers / Students</p>
            <p className="mt-1 text-3xl font-extrabold">
              {overview ? `${overview.total_teachers} / ${overview.total_students}` : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <FileText className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-600">Published Exams</p>
            <p className="mt-1 text-3xl font-extrabold">
              {overview ? `${overview.published_exams} / ${overview.total_exams}` : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <CheckCircle2 className="h-6 w-6 text-emerald-700" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-600">Submitted Attempts</p>
            <p className="mt-1 text-3xl font-extrabold">{overview?.submitted_attempts ?? "—"}</p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Link
            href="/admin/users"
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-blue-600"
          >
            <h2 className="text-lg font-bold">Manage Teachers, Students &amp; Schools</h2>
            <p className="mt-1 text-sm text-slate-600">
              Create school records, register teachers and blind students, assign class groups, or
              deactivate accounts.
            </p>
          </Link>
          <Link
            href="/admin/settings"
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-blue-600"
          >
            <h2 className="text-lg font-bold">Configure Accessibility &amp; CV Thresholds</h2>
            <p className="mt-1 text-sm text-slate-600">
              Set default speech rate, Amharic/English language defaults, gesture confidence
              thresholds, and confirm privacy invariants.
            </p>
          </Link>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
