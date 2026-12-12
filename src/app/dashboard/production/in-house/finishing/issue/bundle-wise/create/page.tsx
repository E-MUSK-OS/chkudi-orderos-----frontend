import React, { Suspense } from "react";
import CreateFinishingBundleIssueView from "@/components/Dashboard/Production/CreateFinishingBundleIssueView";

export default function CreateFinishingBundleIssuePage() {
  return (
    <Suspense fallback={null}>
      <CreateFinishingBundleIssueView />
    </Suspense>
  );
}
