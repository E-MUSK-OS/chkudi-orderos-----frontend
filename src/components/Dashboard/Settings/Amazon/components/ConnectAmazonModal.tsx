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
      title="Amazon India setup"
      description={account ? account.displayName || account.sellerName : "Private seller access for NetuOrderOS"}
    >
      <AmazonSetup accountId={account?.id} onRefresh={onRefresh} />
    </Modal>
  );
}
