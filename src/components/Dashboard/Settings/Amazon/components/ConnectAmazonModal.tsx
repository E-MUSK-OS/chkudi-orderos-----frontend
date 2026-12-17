"use client";

import Modal from "@/components/ui/Modal";
import AmazonSetup from "./AmazonSetup";
import type { AmazonSellerAccount } from "../types/amazon.types";

interface Props {
  account?: AmazonSellerAccount;
  onClose: () => void;
  onRefresh: (accounts: AmazonSellerAccount[]) => void;
}

export default function ConnectAmazonModal({ account, onClose, onRefresh }: Props) {
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Amazon India · Private Seller setup"
      description={account ? account.displayName || account.sellerName : "Private seller access for NetuOrderOS"}
    >
      <button type="button" className="mb-3 text-sm font-semibold text-amber-700 underline dark:text-amber-300"
        onClick={() => {
          onClose();
          requestAnimationFrame(() => document.getElementById("amazon-vendor-connect")?.scrollIntoView({ block: "center" }));
        }}>
        Using Vendor Central? Go to Connect Vendor
      </button>
      <AmazonSetup accountId={account?.id} onRefresh={onRefresh} />
    </Modal>
  );
}
