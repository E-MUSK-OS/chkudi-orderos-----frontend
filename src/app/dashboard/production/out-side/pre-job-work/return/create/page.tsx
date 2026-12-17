import { Suspense } from "react";
import CreatePreJobWorkReturnView from "@/components/Dashboard/Production/CreatePreJobWorkReturnView";

export default function CreatePreJobWorkReturnPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading...</div>}>
      <CreatePreJobWorkReturnView />
    </Suspense>
  );
}
