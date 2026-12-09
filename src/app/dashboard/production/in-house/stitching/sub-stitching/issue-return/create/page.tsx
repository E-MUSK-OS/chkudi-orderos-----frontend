import { Suspense } from "react";
import CreateSubStitchingIssueReturnView from "@/components/Dashboard/Production/CreateSubStitchingIssueReturnView";

export default function CreateSubStitchingIssueReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateSubStitchingIssueReturnView />
    </Suspense>
  );
}
