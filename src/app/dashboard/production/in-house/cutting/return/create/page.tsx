import React, { Suspense } from "react";
import CreateCuttingReturnView from "@/components/Dashboard/Production/CreateCuttingReturnView";

export default function CreateCuttingReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateCuttingReturnView />
    </Suspense>
  );
}
