"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function MasterAdminIndexPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/master-admin/overview");
  }, [router]);

  return (
    <main className="h-screen w-screen flex items-center justify-center bg-[#F7F5F0] dark:bg-[#080B11]">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#C89B3C] border-t-transparent" />
    </main>
  );
}
