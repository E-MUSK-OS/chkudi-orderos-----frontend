import { Suspense } from "react";
import CreatePurchaseIndraftView from "@/components/Dashboard/Purchase/CreatePurchaseIndraftView";

export default function CreatePurchaseIndraftPage() {
  return (
    <Suspense fallback={null}>
      <CreatePurchaseIndraftView />
    </Suspense>
  );
}
