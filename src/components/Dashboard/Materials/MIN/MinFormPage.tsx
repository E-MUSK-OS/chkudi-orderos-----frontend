"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import MinForm from "./components/MinForm";
import { MaterialIssueNote } from "./types/min.types";
import { minService } from "./services/min.service";

const BASE_ROUTE = "/dashboard/inventory/material/min";

interface MinFormPageProps {
  minId?: string;
}

export default function MinFormPage({ minId }: MinFormPageProps) {
  const router = useRouter();
  const [note, setNote] = useState<MaterialIssueNote | null>(null);
  const [loading, setLoading] = useState(Boolean(minId));

  useEffect(() => {
    if (!minId) return;
    let active = true;
    setLoading(true);
    minService
      .getMinById(minId)
      .then((data) => {
        if (active) setNote(data);
      })
      .catch((err: any) => {
        toast.error(err?.message || "Failed to load Material Issue Note");
        router.push(BASE_ROUTE);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [minId, router]);

  return (
    <DashboardLayout title={minId ? "Edit MIN" : "Create MIN"}>
      {loading ? (
        <div className="flex items-center justify-center h-[60dvh] gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#B88728] dark:text-[#F5C451]" />
          <span>Loading Material Issue Note...</span>
        </div>
      ) : (
        <MinForm
          minToEdit={note}
          onBack={() => router.push(BASE_ROUTE)}
          onSaved={() => router.push(BASE_ROUTE)}
        />
      )}
    </DashboardLayout>
  );
}
