"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import ViewMaterialIssueOrderModal from "@/components/Dashboard/Production/ViewMaterialIssueOrderModal";
import {
  MaterialIssueOrderRecord,
  materialIssueOrderService,
} from "@/components/Dashboard/Production/services/materialIssueOrder.service";

function ViewMaterialIssueOrderContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = params?.id;
  const autoPrint = searchParams.get("print") === "1";

  const [order, setOrder] = useState<MaterialIssueOrderRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!orderId) {
      setLoading(false);
      return;
    }

    materialIssueOrderService
      .getAll()
      .then((res) => {
        if (!active) return;
        const found = (res.orders || []).find((o) => o.id === orderId) || null;
        setOrder(found);
      })
      .catch(() => {
        if (active) setOrder(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderId]);

  const handleClose = () => {
    router.push("/dashboard/production/material-issue-order");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#232529] flex items-center justify-center text-white text-xs gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#E8C16D]" />
        <span>Loading Material Issue Order...</span>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#232529] flex flex-col items-center justify-center text-white gap-3 p-6">
        <p className="text-sm font-semibold">Material Issue Order not found.</p>
        <button
          type="button"
          onClick={handleClose}
          className="px-4 py-2 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold cursor-pointer"
        >
          Back to List
        </button>
      </div>
    );
  }

  return (
    <ViewMaterialIssueOrderModal
      open={true}
      order={order}
      autoPrint={autoPrint}
      onClose={handleClose}
    />
  );
}

export default function ViewMaterialIssueOrderPage() {
  return (
    <Suspense fallback={null}>
      <ViewMaterialIssueOrderContent />
    </Suspense>
  );
}
