import { Suspense } from "react";
import CreateFinishingInvoiceView from "@/components/Dashboard/Production/CreateFinishingInvoiceView";

export default function CreateFinishingInvoicePage() {
  return (
    <Suspense fallback={null}>
      <CreateFinishingInvoiceView />
    </Suspense>
  );
}
