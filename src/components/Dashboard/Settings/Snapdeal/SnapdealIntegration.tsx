"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, CircleAlert, History, Plus, RefreshCw, Store, Unlink } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "../../layout/DashboardLayout";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ConnectSeller from "./ConnectSeller";
import { Help, SyncHistory } from "./Details";
import SellerCard, { gold, muted, panel } from "./SellerCard";
import {
  api,
  date,
  describe,
  issueText,
  name,
  verified,
  type Issue,
  type Operation,
  type Seller,
  type Settings,
} from "./settings";

import OrderManager from "./OrderManager";

type Dialog =
  | { kind: "orders"; seller:Seller }
  | { kind: "connect"; seller?: Seller }
  | { kind: "disconnect"; seller: Seller }
  | { kind: "issue"; label: string; issue: Issue };
const sections = [
  { title: "Seller accounts", icon: Store },
  { title: "Sync history", icon: History },
  { title: "Help", icon: BookOpen },
];

function Skeletons() {
  return (
    <div role="status" className="space-y-5 motion-safe:animate-pulse">
      <span className="sr-only">Loading Snapdeal accounts</span>
      <div className="h-24 rounded-3xl bg-[#BAAA93]/20" />
      <div className="grid gap-4 xl:grid-cols-2">
        {[0, 1].map((key) => (
          <div key={key} className={panel + " space-y-5 p-6"}>
            {[40, 80, 60, 70].map((width) => (
              <div key={width} className="h-5 rounded-lg bg-[#BAAA93]/20" style={{ width: width + "%" }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SnapdealIntegration() {
  const [data, setData] = useState<Settings>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [section, setSection] = useState(0);
  const [dialog, setDialog] = useState<Dialog>();
  const [pending, setPending] = useState<Record<string, string>>({});
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const key = ++request.current;
    setLoading(true);
    try {
      const result = await api.settings();
      if (key === request.current) {
        setData(result);
        setFailed(false);
      }
      return result;
    } catch {
      if (key === request.current) {
        setFailed(true);
        toast.error("Could not refresh Snapdeal accounts.");
      }
    } finally {
      if (key === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      const result = url.searchParams.get("snapdeal");
      if (result) {
        url.searchParams.delete("snapdeal");
        window.history.replaceState(window.history.state, "", url);
        if (result === "verified")
          toast.success("Authorization complete. Review the seller connection below.");
        else toast.error(issueText.get(result) || "Authorization was unsuccessful. Please try again.");
      }
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function act(seller: Seller, operation: Operation | "verify" | "disconnect") {
    const id = seller.id;
    if (pending[id]) return;
    setPending((prev) => ({ ...prev, [id]: operation }));
    try {
      if (operation === "disconnect") {
        await api.disconnect(id);
        setDialog(undefined);
        toast.success(name(seller) + " disconnected.");
      } else if (operation === "verify") {
        await api.verify(id);
        const updated = await refresh();
        const current = updated?.accounts.find((a) => a.id === id);
        if (current && verified(current)) toast.success("Seller profile verified.");
        else if (updated) toast.error("Could not verify this seller. Review the account details.");
        return;
      } else {
        const result = await api.sync(id, operation);
        toast.success(
          name(seller) +
            " · " +
            result.processed +
            (operation === "orders" ? " packages" : " listings") +
            " checked" + (result.created !== undefined ? ", " + result.created + " imported" : "") + (result.pending ? ". More pages remain. Sync again to resume." : "") +
            (result.unlinked ? " · " + result.unlinked + " unlinked" : ""),
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Request failed. Please try again.");
    } finally {
      if (operation !== "verify") await refresh();
      setPending((prev) => ({ ...prev, [id]: "" }));
    }
  }

  const sellers = data?.accounts || [];
  const connected = sellers.filter((s) => s.isActive && verified(s));
  const close = () => setDialog(undefined);
  const show = (label: string, issue: Issue) => setDialog({ kind: "issue", label, issue });
  return (
    <DashboardLayout title="Snapdeal seller accounts">
      <div className="min-w-0 space-y-6 text-[#273138] dark:text-white">
        <header className={panel + " flex flex-wrap items-center justify-between gap-5 p-4 sm:p-6"}>
          <div className="flex min-w-0 items-center gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#CEA668]/20 text-[#785520] dark:text-[#CEA668]">
              <Store size={24} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#805821] dark:text-[#CEA668]">
                Seller API · India
              </p>
              <h1 className="mt-1 text-xl font-bold sm:text-2xl">Snapdeal Marketplace</h1>
              <p className={"mt-1 text-sm " + muted}>Manage seller access and sync activity.</p>
            </div>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button
              size="icon"
              fullWidth={false}
              variant="outline"
              aria-label="Refresh seller accounts"
              disabled={loading}
              onClick={() => void refresh()}
            >
              <RefreshCw size={17} className={loading ? "motion-safe:animate-spin" : ""} />
            </Button>
            <Button
              size="sm"
              fullWidth={false}
              disabled={!data || failed}
              className={gold + " min-w-36 whitespace-nowrap"}
              onClick={() => setDialog({ kind: "connect" })}
            >
              <Plus size={17} />
              Connect Seller
            </Button>
          </div>
        </header>
        {failed && (
          <div
            role="alert"
            className={panel + " flex flex-wrap items-center justify-between gap-3 p-5 text-sm"}
          >
            <span>Seller data unavailable. Check your session and retry.</span>
            <Button
              variant="outline"
              size="sm"
              fullWidth={false}
              onClick={() => void refresh()}
              disabled={loading}
            >
              Retry
            </Button>
          </div>
        )}
        {!data && loading && <Skeletons />}
        {data && !failed && (
          <>
            <dl
              aria-label="Marketplace overview"
              className="grid grid-cols-2 gap-4 rounded-3xl bg-[#273138] px-5 py-5 text-white sm:grid-cols-4 sm:px-7"
            >
              {[
                ["Seller accounts", sellers.length],
                ["Active connections", connected.length],
                ["Production", connected.filter((s) => s.connection?.environment === "production").length],
                ["Sandbox", connected.filter((s) => s.connection?.environment === "sandbox").length],
              ].map(([title, value]) => (
                <div
                  key={title}
                  className="sm:border-l sm:border-[#BAAA93]/40 sm:pl-5 sm:first:border-0 sm:first:pl-0"
                >
                  <dt className="text-xs font-medium text-white/85 sm:text-sm">{title}</dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums text-[#CEA668]">{value}</dd>
                </div>
              ))}
            </dl>
            {!data.enabled.length && (
              <p className="rounded-2xl border border-[#CEA668]/60 bg-[#CEA668]/10 p-4 text-sm">
                Partner credentials are not configured. Ask your administrator to enable sandbox or production
                access.
              </p>
            )}
          </>
        )}
        <nav aria-label="Snapdeal settings" className="flex flex-wrap gap-1 border-b border-[#BAAA93]/40">
          {sections.map(({ title, icon: Icon }, index) => (
            <button
              key={title}
              type="button"
              aria-pressed={section === index}
              onClick={() => setSection(index)}
              className={
                "flex items-center gap-2 border-b-2 px-2 py-3 text-xs font-semibold sm:px-4 sm:text-sm " +
                (section === index
                  ? "border-[#CEA668] text-[#79531a] dark:text-[#CEA668]"
                  : "border-transparent " + muted)
              }
            >
              <Icon size={16} className="hidden sm:block" />
              {title}
            </button>
          ))}
        </nav>
        {section === 2 ? (
          <Help />
        ) : (
          data &&
          !failed &&
          (section === 1 ? (
            <SyncHistory accounts={sellers} show={show} />
          ) : sellers.length ? (
            <section aria-label="Seller accounts" className="grid min-w-0 gap-5 xl:grid-cols-2">
              {sellers.map((s) => (
                <SellerCard
                  key={s.id}
                  seller={s}
                  enabled={data.enabled}
                  pending={pending[s.id]}
                  onOrders={() => setDialog({kind:"orders",seller:s})}
                  onConnect={() => setDialog({ kind: "connect", seller: s })}
                  onDisconnect={() => setDialog({ kind: "disconnect", seller: s })}
                  onAction={(op) => void act(s, op)}
                  onIssue={(issue) => show(name(s), issue)}
                />
              ))}
            </section>
          ) : (
            <section className={panel + " flex flex-col items-center gap-3 px-5 py-12 text-center"}>
              <Store className="text-[#CEA668]" size={32} />
              <h2 className="text-lg font-bold">No Snapdeal sellers yet</h2>
              <p className={"max-w-md text-sm " + muted}>
                Add a Marketplace Account and authorize access on Snapdeal to see seller activity here.
              </p>
              <Button
                size="sm"
                fullWidth={false}
                className={gold + " mt-2"}
                onClick={() => setDialog({ kind: "connect" })}
              >
                Connect Seller
              </Button>
            </section>
          ))
        )}
      </div>
      {dialog?.kind === "connect" && data && (
        <ConnectSeller data={data} seller={dialog.seller} close={close} refresh={refresh} />
      )}
      {dialog?.kind === "orders" && <OrderManager seller={dialog.seller} close={()=>{close(); void refresh();}} />}
      {dialog?.kind === "disconnect" && (
        <Modal
          open
          size="sm"
          title="Disconnect seller?"
          icon={<Unlink />}
          onClose={() => {
            if (!pending[dialog.seller.id]) close();
          }}
          description={name(dialog.seller) + " · " + dialog.seller.sellerCode}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                fullWidth={false}
                disabled={!!pending[dialog.seller.id]}
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="danger"
                fullWidth={false}
                loading={!!pending[dialog.seller.id]}
                onClick={() => void act(dialog.seller, "disconnect")}
              >
                Disconnect
              </Button>
            </div>
          }
        >
          <p className="p-5 text-sm leading-6">
            This removes the saved authorization and stops sync for this seller. Your Marketplace Account
            stays in NetuOrderOS. Permissions may remain active on Snapdeal.
          </p>
        </Modal>
      )}
      {dialog?.kind === "issue" && (
        <Modal
          open
          size="md"
          title="Error details"
          icon={<CircleAlert />}
          onClose={close}
          description={dialog.label}
        >
          <div className="space-y-4 p-5 text-sm">
            <p className="font-semibold capitalize">
              {dialog.issue.operation} · {date(dialog.issue.startedAt)}
            </p>
            <p>{describe(dialog.issue)}</p>
            <Button variant="outline" size="sm" onClick={close}>
              Close
            </Button>
          </div>
        </Modal>
      )}
    </DashboardLayout>
  );
}
