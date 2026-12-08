import React, { Suspense } from "react";
import CreatePreStitchingIssueView from "@/components/Dashboard/Production/CreatePreStitchingIssueView";

export default function CreatePreStitchingIssuePage() {
  return (
    <Suspense fallback={null}>
      <CreatePreStitchingIssueView />
    </Suspense>
  );
}
