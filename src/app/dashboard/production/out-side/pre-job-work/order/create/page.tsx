import { Suspense } from "react";
import CreatePreJobWorkOrderView from "@/components/Dashboard/Production/CreatePreJobWorkOrderView";

export default function CreatePreJobWorkOrderPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading...</div>}>
      <CreatePreJobWorkOrderView />
    </Suspense>
  );
}
