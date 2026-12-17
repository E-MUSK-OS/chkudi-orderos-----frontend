import { Suspense } from "react";
import CreatePreJobWorkDebitNoteView from "@/components/Dashboard/Production/CreatePreJobWorkDebitNoteView";

export default function CreatePreJobWorkDebitNotePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading...</div>}>
      <CreatePreJobWorkDebitNoteView />
    </Suspense>
  );
}
