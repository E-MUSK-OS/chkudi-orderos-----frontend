import { Suspense } from "react";
import CreateStitchingReturnView from "@/components/Dashboard/Production/CreateStitchingReturnView";

export default function CreateStitchingReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateStitchingReturnView />
    </Suspense>
  );
}
