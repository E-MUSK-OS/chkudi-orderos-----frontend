import { Suspense } from "react";
import CreateStitchingInvoiceView from "@/components/Dashboard/Production/CreateStitchingInvoiceView";

export default function CreateStitchingInvoicePage() {
  return (
    <Suspense fallback={null}>
      <CreateStitchingInvoiceView />
    </Suspense>
  );
}
