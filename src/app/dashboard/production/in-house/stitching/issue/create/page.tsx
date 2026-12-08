import { Suspense } from "react";
import CreateStitchingIssueView from "@/components/Dashboard/Production/CreateStitchingIssueView";

export default function CreateStitchingIssuePage() {
  return (
    <Suspense fallback={null}>
      <CreateStitchingIssueView />
    </Suspense>
  );
}
