"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { PortalShell, ADMIN_LINKS } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function AdminUsersPage() {
  const [schools, setSchools] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // School form
  const [schoolName, setSchoolName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [schoolCity, setSchoolCity] = useState("");

  // User form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"teacher" | "student" | "admin">("teacher");
  const [schoolId, setSchoolId] = useState<string>("");
  const [classGroup, setClassGroup] = useState("");
  const [lang, setLang] = useState<"en" | "am">("en");

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (roleFilter) qs.set("role", roleFilter);
      if (search.trim()) qs.set("search", search.trim());
      const [sch, usr] = await Promise.all([
        apiFetch<any[]>("/api/admin/schools"),
        apiFetch<any[]>(`/api/admin/users?${qs.toString()}`),
      ]);
      setSchools(sch);
      setUsers(usr);
      if (sch.length > 0 && !schoolId) {
        setSchoolId(String(sch[0].id));
      }
    } catch (e: any) {
      setErr(e.message);
    }
  }, [roleFilter, schoolId, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await apiFetch("/api/admin/schools", {
        method: "POST",
        body: JSON.stringify({
          name: schoolName,
          code: schoolCode,
          city: schoolCity || null,
        }),
      });
      setSchoolName("");
      setSchoolCode("");
      setSchoolCity("");
      setMsg("School created successfully.");
      await loadData();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await apiFetch("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          role,
          school_id: schoolId ? Number(schoolId) : null,
          class_group: classGroup || null,
          preferred_language: lang,
        }),
      });
      setFullName("");
      setEmail("");
      setPassword("");
      setClassGroup("");
      setMsg(`${role} account created successfully.`);
      await loadData();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const toggleActive = async (user: any) => {
    try {
      await apiFetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      await loadData();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <RoleGuard allowedRoles={["admin"]}>
      <PortalShell title="Administrator" links={ADMIN_LINKS}>
        <h1 className="text-2xl font-extrabold">Schools, Teachers &amp; Students</h1>

        {msg && (
          <div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
            {msg}
          </div>
        )}
        {err && (
          <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-900">
            {err}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleCreateUser} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold">Create Teacher or Student Account</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="u-name" className="block text-sm font-semibold">Full Name</label>
                <input
                  id="u-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="u-email" className="block text-sm font-semibold">Email</label>
                <input
                  id="u-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="u-pass" className="block text-sm font-semibold">Password (min 6 chars)</label>
                <input
                  id="u-pass"
                  type="password"
                  minLength={6}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="u-role" className="block text-sm font-semibold">Role</label>
                <select
                  id="u-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as any)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="teacher">Teacher</option>
                  <option value="student">Student</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              <div>
                <label htmlFor="u-school" className="block text-sm font-semibold">School</label>
                <select
                  id="u-school"
                  value={schoolId}
                  onChange={(e) => setSchoolId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">No school</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="u-class" className="block text-sm font-semibold">Class Group (for students)</label>
                <input
                  id="u-class"
                  value={classGroup}
                  onChange={(e) => setClassGroup(e.target.value)}
                  placeholder="e.g. Grade 10-A"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="u-lang" className="block text-sm font-semibold">Preferred Language</label>
                <select
                  id="u-lang"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as "en" | "am")}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="en">English (en)</option>
                  <option value="am">Amharic (am)</option>
                </select>
              </div>
            </div>
            <button type="submit" className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800">
              Create User
            </button>
          </form>

          <form onSubmit={handleCreateSchool} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold">Add School</h2>
            <div className="space-y-3">
              <div>
                <label htmlFor="s-name" className="block text-sm font-semibold">School Name</label>
                <input
                  id="s-name"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="s-code" className="block text-sm font-semibold">School Code</label>
                  <input
                    id="s-code"
                    required
                    value={schoolCode}
                    onChange={(e) => setSchoolCode(e.target.value)}
                    placeholder="e.g. ADDIS-02"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="s-city" className="block text-sm font-semibold">City</label>
                  <input
                    id="s-city"
                    value={schoolCity}
                    onChange={(e) => setSchoolCity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
            <button type="submit" className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800">
              Create School
            </button>

            <div className="pt-2">
              <h3 className="text-sm font-bold text-slate-700">Registered Schools ({schools.length})</h3>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                {schools.map((s) => (
                  <li key={s.id}>{s.name} — <span className="font-mono">{s.code}</span> {s.city ? `(${s.city})` : ""}</li>
                ))}
              </ul>
            </div>
          </form>
        </div>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">User Directory ({users.length})</h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                aria-label="Search users"
                placeholder="Search name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">All Roles</option>
                <option value="teacher">Teachers</option>
                <option value="student">Students</option>
                <option value="admin">Administrators</option>
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Language</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3 font-semibold">{u.full_name}</td>
                    <td className="p-3">{u.email}</td>
                    <td className="p-3 uppercase text-xs font-bold">{u.role}</td>
                    <td className="p-3">{u.class_group || "—"}</td>
                    <td className="p-3">{u.preferred_language}</td>
                    <td className="p-3">
                      <span className={u.is_active ? "text-emerald-700 font-semibold" : "text-red-700 font-semibold"}>
                        {u.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => toggleActive(u)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100"
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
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
