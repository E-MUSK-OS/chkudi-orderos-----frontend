import { Suspense } from "react";
import CreateMaterialIssueOrderView from "@/components/Dashboard/Production/CreateMaterialIssueOrderView";

export default function CreateMaterialIssueOrderPage() {
  return (
    <Suspense fallback={null}>
      <CreateMaterialIssueOrderView />
    </Suspense>
  );
}
