import { Suspense } from "react";
import CreateMillProcessDebitNoteView from "@/components/Dashboard/Production/CreateMillProcessDebitNoteView";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CreateMillProcessDebitNoteView />
    </Suspense>
  );
}
