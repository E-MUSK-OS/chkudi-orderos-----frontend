import {
  AlertCircle,
  BadgeCheck,
  Boxes,
  IndianRupee,
  Link2,
  RefreshCw,
  ShoppingBag,
  Unlink,
} from "lucide-react";
import Button from "@/components/ui/Button";
import {
  date,
  describe,
  lastIssue,
  name,
  operations,
  verified,
  type Issue,
  type Operation,
  type Seller,
} from "./settings";

const icons = { orders: ShoppingBag, inventory: Boxes, pricing: IndianRupee };
export const panel =
  "rounded-3xl border border-[#BAAA93]/40 bg-white shadow-sm dark:border-white/10 dark:bg-[#0F1626]";
export const muted = "text-slate-600 dark:text-slate-300";
export const gold =
  "bg-[#CEA668] text-[#273138] hover:bg-[#dbb579] dark:bg-none dark:bg-[#CEA668] dark:text-[#273138]";

export default function SellerCard({
  seller,
  enabled,
  pending,
  onOrders,
  onConnect,
  onDisconnect,
  onIssue,
  onAction,
}: {
  seller: Seller;
  enabled: string[];
  pending: string;
  onOrders: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onIssue: (error: Issue) => void;
  onAction: (operation: Operation | "verify") => void;
}) {
  const { connection, activity } = seller;
  const summary = activity && !activity.blocked ? activity : null;
  const ok = verified(seller);
  const configured = connection && enabled.includes(connection.environment);
  const issue = lastIssue(seller);
  const reason = !seller.isActive
    ? "Activate this seller in Profile to sync."
    : !connection
      ? "Connect this seller to start syncing."
      : !configured
        ? "Partner configuration is missing for this environment."
        : !ok
          ? "Verify the connection before syncing."
          : activity?.blocked
            ? "Seller identity has changed. Contact your administrator."
            : !summary
              ? "Sync storage is unavailable. Check the database migrations."
              : "";
  const status = !seller.isActive
    ? "Inactive"
    : ok
      ? "Connected"
      : connection
        ? "Check access"
        : seller.connectionStatus === "NOT_CONNECTED"
          ? "Disconnected"
          : "Check account";
  return (
    <article className={panel + " flex min-w-0 flex-col gap-5 p-4 sm:p-6"}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#273138] text-sm font-bold text-[#CEA668]"
            aria-hidden
          >
            {name(seller).slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 break-words">
            <h3 className="font-bold">{name(seller)}</h3>
            <p className={"mt-1 text-xs " + muted}>
              {seller.sellerCode}
              {connection && connection.company !== name(seller) && " · " + connection.company}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {connection && (
            <span className="rounded-full bg-[#CEA668]/15 px-3 py-1 capitalize">
              {connection.environment}
            </span>
          )}
          <span
            className={
              "rounded-full px-3 py-1 " +
              (ok && seller.isActive
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                : "bg-slate-100 dark:bg-white/10")
            }
          >
            {status}
          </span>
        </div>
      </header>
      {connection && (
        <>
          <dl className="grid gap-4 border-y border-[#BAAA93]/30 py-4 text-sm sm:grid-cols-2">
            <div>
              <dt className={muted}>Last verified</dt>
              <dd className="mt-1 font-semibold">{date(connection.verifiedAt)}</dd>
            </div>
            <div>
              <dt className={muted}>Last successful sync</dt>
              <dd className="mt-1 font-semibold">{summary ? date(summary.lastSuccess) : "Unavailable"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className={muted}>Authorized capabilities</dt>
              <dd className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {ok
                  ? ["Seller profile", ...(summary?.confirmed || [])].map((label) => (
                      <span
                        key={label}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#CEA668]/15 px-2 py-1 font-semibold capitalize"
                      >
                        <BadgeCheck size={14} aria-hidden /> {label}
                      </span>
                    ))
                  : "Access unconfirmed"}
              </dd>
              <dd className={"mt-1 text-xs " + muted}>
                Only successful reads confirm access. Snapdeal does not return a full grant list.
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className={muted}>Last API error</dt>
              <dd className="mt-1">
                {issue ? (
                  <button
                    className="flex items-start gap-2 text-left text-red-700 dark:text-red-300"
                    onClick={() => onIssue(issue)}
                  >
                    <AlertCircle className="mt-0.5 shrink-0" size={16} />
                    <span>
                      {describe(issue)} <u>Details</u>
                    </span>
                  </button>
                ) : summary ? (
                  "None recorded"
                ) : (
                  "History unavailable"
                )}
              </dd>
            </div>
          </dl>
          <div className="grid gap-2 sm:grid-cols-3">
            {operations.map((op) => {
              const Icon = icons[op];
              return (
                <Button
                  key={op}
                  variant="outline"
                  size="sm"
                  className="px-2 text-xs sm:text-xs"
                  loading={pending === op}
                  disabled={!!pending || !!reason || (op !== "orders" && !summary?.mapped)}
                  onClick={() => onAction(op)}
                >
                  <Icon size={15} />
                  Sync {op}
                </Button>
              );
            })}
          </div>
          {!reason && <Button size="sm" variant="outline" onClick={onOrders} disabled={!!pending}>Manage orders</Button>}
          {!reason && (
            <p className={"-mt-2 text-xs leading-5 " + muted}>
              {summary?.mapped
                ? summary.mapped + " mapped products. "
                : "Map SUPCs to enable inventory and pricing. "}
              Order sync imports open, completed and cancelled orders.
            </p>
          )}
        </>
      )}
      {reason && <p className={"text-sm " + muted}>{reason}</p>}
      <div className="mt-auto flex flex-wrap items-center justify-end gap-2">
        {connection ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              fullWidth={false}
              disabled={!!pending}
              onClick={onDisconnect}
              className="mr-auto px-2 text-red-700 dark:text-red-300"
            >
              <Unlink size={15} />
              Disconnect
            </Button>
            <Button
              variant="outline"
              size="sm"
              fullWidth={false}
              loading={pending === "verify"}
              disabled={!!pending || !configured}
              onClick={() => onAction("verify")}
            >
              <RefreshCw size={15} />
              Verify
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            fullWidth={false}
            className={gold}
            onClick={onConnect}
            disabled={!seller.isActive || seller.connectionStatus !== "NOT_CONNECTED"}
          >
            <Link2 size={16} />
            Connect Seller
          </Button>
        )}
      </div>
    </article>
  );
}
