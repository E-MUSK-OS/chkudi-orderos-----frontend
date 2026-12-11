import React, { Suspense } from "react";
import CreatePreFinishingReturnView from "@/components/Dashboard/Production/CreatePreFinishingReturnView";

export default function CreatePreFinishingReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreatePreFinishingReturnView />
    </Suspense>
  );
}
