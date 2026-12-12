import { Suspense } from "react";
import CreateFinishingReturnView from "@/components/Dashboard/Production/CreateFinishingReturnView";

export default function CreateFinishingReturnPage() {
  return <Suspense fallback={null}><CreateFinishingReturnView /></Suspense>;
}
