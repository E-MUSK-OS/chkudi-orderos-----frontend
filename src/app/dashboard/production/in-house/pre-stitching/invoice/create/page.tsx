import React, { Suspense } from "react";
import CreatePreStitchingInvoiceView from "@/components/Dashboard/Production/CreatePreStitchingInvoiceView";

export default function CreatePreStitchingInvoicePage() {
  return (
    <Suspense fallback={null}>
      <CreatePreStitchingInvoiceView />
    </Suspense>
  );
}
