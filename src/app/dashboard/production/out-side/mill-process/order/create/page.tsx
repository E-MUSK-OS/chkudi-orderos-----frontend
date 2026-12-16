import { Suspense } from "react";
import CreateMillProcessOrderView from "@/components/Dashboard/Production/CreateMillProcessOrderView";

export default function CreateMillProcessOrderPage() {
  return (
    <Suspense fallback={null}>
      <CreateMillProcessOrderView />
    </Suspense>
  );
}
