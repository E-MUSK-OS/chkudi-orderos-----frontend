import { Suspense } from "react";
import CreateInHouseJobWorkOrderView from "@/components/Dashboard/Production/CreateInHouseJobWorkOrderView";

export default function CreateInHouseJobWorkOrderPage() {
  return (
    <Suspense fallback={null}>
      <CreateInHouseJobWorkOrderView />
    </Suspense>
  );
}
