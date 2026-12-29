import { Suspense } from "react";
import CreateStitchingDiscountDebitNoteView from "@/components/Dashboard/Production/CreateStitchingDiscountDebitNoteView";

export default function CreateStitchingDiscountDebitNotePage() {
  return (
    <Suspense fallback={null}>
      <CreateStitchingDiscountDebitNoteView />
    </Suspense>
  );
}
