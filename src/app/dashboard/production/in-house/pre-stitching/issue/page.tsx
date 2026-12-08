import React, { Suspense } from "react";
import PreStitchingIssueView from "@/components/Dashboard/Production/PreStitchingIssueView";

export default function PreStitchingIssuePage() {
  return (
    <Suspense fallback={null}>
      <PreStitchingIssueView />
    </Suspense>
  );
}
