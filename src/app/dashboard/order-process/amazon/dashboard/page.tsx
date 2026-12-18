import React, { Suspense } from "react";
import { Metadata } from "next";
import VendorSalesDashboard from "@/components/Dashboard/OrderProcess/Amazon/VendorSalesDashboard";

export const metadata: Metadata = {
  title: "Amazon Vendor Dashboard | NetuOrderOS",
  description: "View Amazon Vendor PO Retail Sales and Direct Fulfillment Sales.",
  referrer: "no-referrer",
};

export default function AmazonVendorDashboardPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading Amazon Vendor Dashboard…</div>}>
      <VendorSalesDashboard />
    </Suspense>
  );
}
