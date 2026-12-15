import { Suspense } from "react";
import CreateInHouseJobWorkLayerReturnView from "@/components/Dashboard/Production/CreateInHouseJobWorkLayerReturnView";

export default function CreateInHouseJobWorkLayerReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateInHouseJobWorkLayerReturnView />
    </Suspense>
  );
}
