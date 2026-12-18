import { Suspense } from "react";
import CreateOutSideJobWorkChallanView from "@/components/Dashboard/Production/CreateOutSideJobWorkChallanView";

export default function CreateOutSideJobWorkChallanPage() {
  return (
    <Suspense fallback={null}>
      <CreateOutSideJobWorkChallanView />
    </Suspense>
  );
}
