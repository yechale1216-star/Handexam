"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthProvider";

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: Array<"admin" | "teacher" | "student">;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      const target =
        user.role === "admin"
          ? "/admin"
          : user.role === "teacher"
          ? "/teacher"
          : "/student";
      router.replace(target);
    }
  }, [allowedRoles, loading, router, user]);

  if (loading || !user || !allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p role="status" className="text-lg font-semibold">
          Verifying accessible session...
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
