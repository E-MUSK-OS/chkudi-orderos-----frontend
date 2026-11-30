"use client";
import { Suspense } from "react";
import SalesReportView from "@/components/Dashboard/Report/components/SalesReportView";

export default function SalesAccountReportPage() {
  return (
    <Suspense fallback={null}>
      <SalesReportView />
    </Suspense>
  );
}
