import React, { Suspense } from "react";
import CreatePreFinishingInvoiceView from "@/components/Dashboard/Production/CreatePreFinishingInvoiceView";

export default function CreatePreFinishingInvoicePage() {
  return (
    <Suspense fallback={null}>
      <CreatePreFinishingInvoiceView />
    </Suspense>
  );
}
