"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";

export interface SidebarLink {
  href: string;
  label: string;
}

export const ADMIN_LINKS: SidebarLink[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users & Schools" },
  { href: "/admin/exams", label: "Examinations & Audit" },
  { href: "/admin/settings", label: "Accessibility Settings" },
  { href: "/admin/analytics", label: "Reports & Analytics" },
];

export const TEACHER_LINKS: SidebarLink[] = [
  { href: "/teacher", label: "Dashboard" },
  { href: "/teacher/exams/new", label: "Create Examination" },
];

export function PortalShell({
  title,
  links,
  children,
}: {
  title: string;
  links: SidebarLink[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row">
        <aside aria-label={`${title} navigation`} className="w-full shrink-0 lg:w-64">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="px-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              {title}
            </h2>
            <ul className="mt-3 space-y-1">
              {links.map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        active
                          ? "block rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-bold text-white"
                          : "block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                      }
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
        <main id="main-content" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
