import { Suspense } from "react";
import CreatePreJobWorkInvoiceView from "@/components/Dashboard/Production/CreatePreJobWorkInvoiceView";

export default function CreatePreJobWorkInvoicePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading...</div>}>
      <CreatePreJobWorkInvoiceView />
    </Suspense>
  );
}
