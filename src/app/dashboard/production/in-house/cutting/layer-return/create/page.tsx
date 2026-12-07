import React, { Suspense } from "react";
import CreateCuttingLayerReturnView from "@/components/Dashboard/Production/CreateCuttingLayerReturnView";

export default function CreateCuttingLayerReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateCuttingLayerReturnView />
    </Suspense>
  );
}
