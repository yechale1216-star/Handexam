"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";
import { useSpeech } from "@/lib/speech/SpeechProvider";
import { getUiText } from "@/lib/speech/translations";

export interface SidebarLink {
  href: string;
  label: string;
  labelAm?: string;
}

export const ADMIN_LINKS: SidebarLink[] = [
  { href: "/admin", label: "Overview", labelAm: "አጠቃላይ እይታ" },
  { href: "/admin/users", label: "Users & Schools", labelAm: "ተጠቃሚዎችና ትምህርት ቤቶች" },
  { href: "/admin/exams", label: "Examinations & Audit", labelAm: "ፈተናዎች እና ኦዲት" },
  { href: "/admin/settings", label: "Accessibility Settings", labelAm: "የተደራሽነት ቅንብሮች" },
  { href: "/admin/analytics", label: "Reports & Analytics", labelAm: "ሪፖርቶችና ትንታኔ" },
];

export const TEACHER_LINKS: SidebarLink[] = [
  { href: "/teacher", label: "Dashboard", labelAm: "ዳሽቦርድ" },
  { href: "/teacher/exams/new", label: "Create Examination", labelAm: "ፈተና ፍጠር" },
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
  const { language } = useSpeech();
  const t = getUiText(language);
  const localizedTitle =
    title === "Administrator"
      ? t.portal.adminTitle
      : title === "Teacher Workspace"
      ? t.portal.teacherTitle
      : title;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row">
        <aside aria-label={`${localizedTitle} navigation`} className="w-full shrink-0 lg:w-64">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="px-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              {localizedTitle}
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
                      {language === "am" && item.labelAm ? item.labelAm : item.label}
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
