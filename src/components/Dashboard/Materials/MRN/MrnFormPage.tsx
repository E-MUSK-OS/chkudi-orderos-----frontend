"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import MrnForm from "./components/MrnForm";
import { MaterialReturnNote } from "./types/mrn.types";
import { mrnService } from "./services/mrn.service";

const BASE_ROUTE = "/dashboard/inventory/material/mrn";

interface MrnFormPageProps {
  mrnId?: string;
}

export default function MrnFormPage({ mrnId }: MrnFormPageProps) {
  const router = useRouter();
  const [note, setNote] = useState<MaterialReturnNote | null>(null);
  const [loading, setLoading] = useState(Boolean(mrnId));

  useEffect(() => {
    if (!mrnId) return;
    let active = true;
    setLoading(true);
    mrnService
      .getMrnById(mrnId)
      .then((data) => {
        if (active) setNote(data);
      })
      .catch((err: any) => {
        toast.error(err?.message || "Failed to load Material Return Note");
        router.push(BASE_ROUTE);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mrnId, router]);

  return (
    <DashboardLayout title={mrnId ? "Edit MRN" : "Create MRN"}>
      {loading ? (
        <div className="flex items-center justify-center min-h-[360px]">
          <div className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
            Loading Material Return Note...
          </div>
        </div>
      ) : (
        <MrnForm
          initialNote={note}
          onBack={() => router.push(BASE_ROUTE)}
          onSaved={() => router.push(BASE_ROUTE)}
        />
      )}
    </DashboardLayout>
  );
}
