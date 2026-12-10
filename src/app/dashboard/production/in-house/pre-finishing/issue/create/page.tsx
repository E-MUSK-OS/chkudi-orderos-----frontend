import React, { Suspense } from "react";
import CreatePreFinishingIssueView from "@/components/Dashboard/Production/CreatePreFinishingIssueView";

export default function CreatePreFinishingIssuePage() {
  return (
    <Suspense fallback={null}>
      <CreatePreFinishingIssueView />
    </Suspense>
  );
}
