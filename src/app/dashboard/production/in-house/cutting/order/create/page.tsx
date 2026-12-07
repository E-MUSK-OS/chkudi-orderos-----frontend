import { Suspense } from "react";
import CreateCuttingOrderView from "@/components/Dashboard/Production/CreateCuttingOrderView";

export default function CreateCuttingOrderPage() {
  return (
    <Suspense fallback={null}>
      <CreateCuttingOrderView />
    </Suspense>
  );
}
