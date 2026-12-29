import { Suspense } from "react";
import CreatePreFinishingDiscountDebitNoteView from "@/components/Dashboard/Production/CreatePreFinishingDiscountDebitNoteView";

export default function CreatePreFinishingDiscountDebitNotePage() {
  return (
    <Suspense fallback={null}>
      <CreatePreFinishingDiscountDebitNoteView />
    </Suspense>
  );
}
