import { Suspense } from "react";
import CreateRepairingReturnView from "@/components/Dashboard/Production/CreateRepairingReturnView";

export default function CreateRepairingReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateRepairingReturnView />
    </Suspense>
  );
}
