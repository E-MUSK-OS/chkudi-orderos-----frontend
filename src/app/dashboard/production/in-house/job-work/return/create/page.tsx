import { Suspense } from "react";
import CreateInHouseJobWorkReturnView from "@/components/Dashboard/Production/CreateInHouseJobWorkReturnView";

export default function CreateInHouseJobWorkReturnPage() {
  return (
    <Suspense fallback={null}>
      <CreateInHouseJobWorkReturnView />
    </Suspense>
  );
}
