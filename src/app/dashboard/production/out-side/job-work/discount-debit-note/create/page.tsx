import { Suspense } from "react";
import CreateOutSideJobWorkDiscountDebitNoteView from "@/components/Dashboard/Production/CreateOutSideJobWorkDiscountDebitNoteView";

export default function CreateOutSideJobWorkDiscountDebitNotePage() {
  return (
    <Suspense fallback={null}>
      <CreateOutSideJobWorkDiscountDebitNoteView />
    </Suspense>
  );
}
