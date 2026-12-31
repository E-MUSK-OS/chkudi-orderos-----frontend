"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import Button from "@/components/ui/Button";

import MarketplaceAccountCard from "./MarketplaceAccountCard";
import MarketplaceAccountModal from "./MarketplaceAccountModal";
import MarketplaceAccountTable from "./MarketplaceAccountTable";

import useMarketplaceAccount from "./hooks/useMarketplaceAccount";

import type {
  MarketplaceAccount,
  MarketplaceAccountPayload,
} from "@/services/marketplaceAccount/marketplaceAccount.types";
import { disconnectMarketplace } from "@/services/marketplaceAccount/marketplaceAccount.service";
import DeleteConfirmModal from "./DeleteConfirmModal";
import MarketplaceConnectionModal from "./marketplaceConnection/MarketplaceConnectionModal";

export default function MarketplaceAccounts() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("snapdeal");
    if (!outcome) return;
    url.searchParams.delete("snapdeal");
    window.history.replaceState(window.history.state, "", url);
    document.getElementById("marketplace-accounts")?.scrollIntoView();
    if (outcome === "verified") toast.success("Snapdeal authorization complete. Check the seller row for status.");
    else if (outcome === "mismatch") toast.error("The authorized seller email did not match.");
    else if (outcome === "denied") toast.error("Snapdeal denied access. Check partner credentials and consent.");
    else if (outcome === "duplicate") toast.error("This Snapdeal seller is already connected.");
    else if (outcome === "session") toast.error("Sign in again and restart Snapdeal authorization.");
    else toast.error("Snapdeal authorization failed or expired. Please try again.");
  }, []);

  const {
    marketplaces,
    accounts,
    loading,

    addMarketplaceAccount,
    editMarketplaceAccount,
    deleteMarketplaceAccount,
    toggleStatus,
    refresh,
  } = useMarketplaceAccount();

  // ======================================================
  // State
  // ======================================================

  const [modalOpen, setModalOpen] = useState(false);

  const [selectedAccount, setSelectedAccount] =
    useState<MarketplaceAccount | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);

  const [deleteLoading, setDeleteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [connectionOpen, setConnectionOpen] = useState(false);

  // ======================================================
  // Create / Update
  // ======================================================

  const handleSubmit = async (data: MarketplaceAccountPayload) => {
    try {
      setSubmitting(true);

      let success = false;

      if (selectedAccount) {
        success = await editMarketplaceAccount(selectedAccount.id, data);
      } else {
        success = await addMarketplaceAccount(data);
      }

      if (success) {
        toast.success(
          selectedAccount
            ? "Marketplace account updated successfully."
            : "Marketplace account created successfully.",
        );

        setModalOpen(false);

        setSelectedAccount(null);
      }

      return success;
    } catch {
      toast.error("Something went wrong.");

      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedAccount) {
      return;
    }

    try {
      setDeleteLoading(true);

      const success = await deleteMarketplaceAccount(selectedAccount.id);

      if (success) {
        toast.success("Marketplace account deleted successfully.");

        setDeleteOpen(false);

        setSelectedAccount(null);
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleToggleStatus = async (account: MarketplaceAccount) => {
    const success = await toggleStatus(account.id);

    if (!success) {
      return;
    }

    toast.success(
      account.isActive
        ? "Marketplace account deactivated successfully."
        : "Marketplace account activated successfully.",
    );
  };

  const handleConnect = (account: MarketplaceAccount) => {
    setSelectedAccount(account);

    setConnectionOpen(true);
  };

  const handleDisconnect = async (account: MarketplaceAccount) => {
    try {
      await disconnectMarketplace(account.id);
      if (typeof window !== "undefined") {
        localStorage.removeItem("myntra_Access_token");
        localStorage.removeItem("myntra_Refresh_token");
        localStorage.removeItem("tenantKey");
        localStorage.removeItem("myntra_access_token");
        localStorage.removeItem("myntra_refresh_token");
      }
      toast.success("Marketplace account disconnected successfully.");
      await refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to disconnect marketplace.",
      );
    }
  };

  return (
    <>
      <section id="marketplace-accounts" className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white p-5 sm:p-6 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
        {/* Header */}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-[#0A0E1A] dark:text-white">
              Marketplace Accounts
            </h3>

            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Connect and manage your marketplace seller accounts.
            </p>
          </div>

          <Button
            fullWidth={false}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-[44px] h-11 px-5 sm:px-6 rounded-2xl text-xs sm:text-sm font-bold active:scale-[0.98] shrink-0"
            leftIcon={<Plus size={18} />}
            onClick={() => {
              setSelectedAccount(null);

              setModalOpen(true);
            }}
          >
            Add Marketplace
          </Button>
        </div>

        {/* Body */}

        <div className="mt-6">
          {loading && <p className="text-sm text-slate-500 dark:text-slate-400">Loading...</p>}

          {!loading && accounts.length === 0 && (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#E7E0D2] bg-[#FAF8F5] dark:border-white/[0.1] dark:bg-white/[0.02] p-6 text-center">
              <h4 className="text-base sm:text-lg font-semibold text-[#0A0E1A] dark:text-white">
                No Marketplace Connected
              </h4>

              <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                Connect your first marketplace account to start syncing orders.
              </p>

              <div className="mt-4 w-full sm:w-auto flex justify-center">
                <Button
                  fullWidth={false}
                  className="w-full max-w-xs sm:w-auto min-h-[40px] sm:min-h-[44px] h-11 px-5 rounded-2xl text-xs sm:text-sm font-bold active:scale-[0.98]"
                  leftIcon={<Plus size={18} />}
                  onClick={() => {
                    setSelectedAccount(null);
                    setModalOpen(true);
                  }}
                >
                  Add Marketplace
                </Button>
              </div>
            </div>
          )}

          {!loading && accounts.length > 0 && (
            <MarketplaceAccountTable
              accounts={accounts}
              onEdit={(account) => {
                setSelectedAccount(account);

                setModalOpen(true);
              }}
              onDelete={(account) => {
                setSelectedAccount(account);

                setDeleteOpen(true);
              }}
              onToggleStatus={handleToggleStatus}
              onConnect={handleConnect}
              onDisconnect={handleConnect}
            />
          )}
        </div>
      </section>

      {/* Modal */}

      <MarketplaceAccountModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);

          setSelectedAccount(null);
        }}
        marketplaces={marketplaces}
        account={selectedAccount}
        loading={submitting}
        onSubmit={handleSubmit}
      />

      <MarketplaceConnectionModal
        open={connectionOpen}
        onClose={() => {
          setConnectionOpen(false);
          setSelectedAccount(null);
        }}
        account={selectedAccount}
        onSuccess={refresh}
      />

      <DeleteConfirmModal
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);

          setSelectedAccount(null);
        }}
        loading={deleteLoading}
        onConfirm={handleDelete}
        title="Delete Marketplace Account"
        description="Are you sure you want to delete this marketplace account?"
      />
    </>
  );
}
