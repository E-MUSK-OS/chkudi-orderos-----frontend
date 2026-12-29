import { Suspense } from "react";
import CreatePreStitchingDiscountDebitNoteView from "@/components/Dashboard/Production/CreatePreStitchingDiscountDebitNoteView";

export default function CreatePreStitchingDiscountDebitNotePage() {
  return (
    <Suspense fallback={null}>
      <CreatePreStitchingDiscountDebitNoteView />
    </Suspense>
  );
}
