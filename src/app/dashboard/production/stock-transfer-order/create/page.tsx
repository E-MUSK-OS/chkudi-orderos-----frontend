import { Suspense } from "react";
import CreateStockTransferOrderView from "@/components/Dashboard/Production/CreateStockTransferOrderView";

export default function CreateStockTransferOrderPage() {
  return (
    <Suspense fallback={null}>
      <CreateStockTransferOrderView />
    </Suspense>
  );
}
