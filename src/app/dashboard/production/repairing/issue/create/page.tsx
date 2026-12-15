import { Suspense } from "react";
import CreateRepairingIssueView from "@/components/Dashboard/Production/CreateRepairingIssueView";

export default function CreateRepairingIssuePage() {
  return (
    <Suspense fallback={null}>
      <CreateRepairingIssueView />
    </Suspense>
  );
}
