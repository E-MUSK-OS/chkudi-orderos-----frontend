import { Suspense } from "react";
import CreateSetMakingView from "@/components/Dashboard/Production/CreateSetMakingView";

export default function CreateSetMakingPage() {
  return (
    <Suspense fallback={null}>
      <CreateSetMakingView />
    </Suspense>
  );
}
