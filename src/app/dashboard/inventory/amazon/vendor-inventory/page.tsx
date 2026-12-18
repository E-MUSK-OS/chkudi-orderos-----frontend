import React, { Suspense } from "react";
import { Metadata } from "next";
import VendorInventoryPage from "@/components/Dashboard/Products/AmazonVendorInventory/VendorInventoryPage";

export const metadata: Metadata = {
  title: "Amazon Vendor Inventory | NetuOrderOS",
  description: "View and sync Amazon Vendor Central warehouse inventory reports.",
  referrer: "no-referrer",
};

export default function AmazonVendorInventoryRoutePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading Vendor Inventory…</div>}>
      <VendorInventoryPage />
    </Suspense>
  );
}
