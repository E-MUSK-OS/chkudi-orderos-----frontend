"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ViewStockTransferOrderModal from "@/components/Dashboard/Production/ViewStockTransferOrderModal";
import {
  StockTransferOrderRecord,
  stockTransferOrderService,
} from "@/components/Dashboard/Production/services/stockTransferOrder.service";

export default function ViewStockTransferOrderPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params?.id;

  const [order, setOrder] = useState<StockTransferOrderRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!orderId) {
      setLoading(false);
      return;
    }

    stockTransferOrderService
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
    router.push("/dashboard/production/stock-transfer-order");
  };

  if (loading) {
    return (
      <DashboardLayout title="Stock Transfer Order">
        <div className="max-w-[1600px] mx-auto py-24 flex flex-col items-center justify-center text-slate-600 dark:text-slate-300 text-xs gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
          <span>Loading Stock Transfer Order...</span>
        </div>
      </DashboardLayout>
    );
  }

  if (!order) {
    return (
      <DashboardLayout title="Stock Transfer Order">
        <div className="max-w-[1600px] mx-auto py-24 flex flex-col items-center justify-center text-slate-700 dark:text-white gap-3 p-6">
          <p className="text-sm font-semibold">Stock Transfer Order not found.</p>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold cursor-pointer"
          >
            Back to List
          </button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <ViewStockTransferOrderModal open={true} order={order} onClose={handleClose} />
  );
}
