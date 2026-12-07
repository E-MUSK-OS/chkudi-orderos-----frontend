import React, { Suspense } from "react";
import CuttingReturnView from "@/components/Dashboard/Production/CuttingReturnView";

export default function CuttingReturnPage() {
  return (
    <Suspense fallback={null}>
      <CuttingReturnView />
    </Suspense>
  );
}
