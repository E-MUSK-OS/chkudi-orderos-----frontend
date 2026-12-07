import React, { Suspense } from "react";
import CuttingLayerReturnView from "@/components/Dashboard/Production/CuttingLayerReturnView";

export default function CuttingLayerReturnPage() {
  return (
    <Suspense fallback={null}>
      <CuttingLayerReturnView />
    </Suspense>
  );
}
