import React, { Suspense } from "react";
import PreStitchingReturnView from "@/components/Dashboard/Production/PreStitchingReturnView";

export default function PreStitchingReturnPage() {
  return (
    <Suspense fallback={null}>
      <PreStitchingReturnView />
    </Suspense>
  );
}
