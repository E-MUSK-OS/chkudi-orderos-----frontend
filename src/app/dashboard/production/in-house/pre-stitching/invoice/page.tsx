import React, { Suspense } from "react";
import PreStitchingInvoiceView from "@/components/Dashboard/Production/PreStitchingInvoiceView";

export default function PreStitchingInvoicePage() {
  return (
    <Suspense fallback={null}>
      <PreStitchingInvoiceView />
    </Suspense>
  );
}
