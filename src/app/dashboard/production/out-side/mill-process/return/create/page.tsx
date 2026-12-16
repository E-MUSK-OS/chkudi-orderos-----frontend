import { Suspense } from "react";
import CreateMillProcessReturnView from "@/components/Dashboard/Production/CreateMillProcessReturnView";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CreateMillProcessReturnView />
    </Suspense>
  );
}
