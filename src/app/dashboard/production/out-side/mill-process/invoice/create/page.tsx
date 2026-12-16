import { Suspense } from "react";
import CreateMillProcessInvoiceView from "@/components/Dashboard/Production/CreateMillProcessInvoiceView";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CreateMillProcessInvoiceView />
    </Suspense>
  );
}
