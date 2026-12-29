import { Suspense } from "react";
import CreateFinishingDiscountDebitNoteView from "@/components/Dashboard/Production/CreateFinishingDiscountDebitNoteView";

export default function CreateFinishingDiscountDebitNotePage() {
  return (
    <Suspense fallback={null}>
      <CreateFinishingDiscountDebitNoteView />
    </Suspense>
  );
}
