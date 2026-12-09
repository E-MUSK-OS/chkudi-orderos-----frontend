import { Suspense } from "react";
import CreateSubStitchingReadyToReturnView from "@/components/Dashboard/Production/CreateSubStitchingReadyToReturnView";

export default function CreateSubStitchingReadyToReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateSubStitchingReadyToReturnView />
    </Suspense>
  );
}
