import type { Metadata } from "next";
import VariationApprovalsPage from "@/components/Dashboard/Settings/UpdateInventory/VariationApprovalsPage";

export const metadata: Metadata = {
  title: "Variation Approvals | OrderOS",
  description: "Review and approve stock count variations before updating inventory.",
};

export default function Page() {
  return <VariationApprovalsPage />;
}
