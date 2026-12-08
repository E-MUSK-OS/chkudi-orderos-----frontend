import React, { Suspense } from "react";
import CreatePreStitchingReturnView from "@/components/Dashboard/Production/CreatePreStitchingReturnView";

export default function CreatePreStitchingReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreatePreStitchingReturnView />
    </Suspense>
  );
}
