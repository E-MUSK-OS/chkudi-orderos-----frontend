"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth/auth.service";

export default function MasterAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    authService
      .getMe("")
      .then((res) => {
        if (!active) return;
        const role = res?.data?.role;
        if (role === "MASTER_ADMIN") {
          setAuthorized(true);
        } else {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (authorized !== true) {
    return (
      <main className="h-screen w-screen flex items-center justify-center bg-[#F7F5F0] dark:bg-[#080B11]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#C89B3C] border-t-transparent" />
      </main>
    );
  }

  return <>{children}</>;
}
