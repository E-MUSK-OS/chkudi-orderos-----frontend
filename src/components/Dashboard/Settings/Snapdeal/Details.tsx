import { BookOpen, ExternalLink, History } from "lucide-react";
import { date, name, type Issue, type Seller } from "./settings";
import { muted, panel } from "./SellerCard";

export function SyncHistory({
  accounts,
  show,
}: {
  accounts: Seller[];
  show: (label: string, issue: Issue) => void;
}) {
  const rows = accounts
    .flatMap((s) =>
      s.activity && !s.activity.blocked ? s.activity.logs.map((log) => ({ seller: s, log })) : [],
    )
    .sort((a, b) => b.log.startedAt.localeCompare(a.log.startedAt));
  return (
    <section className={panel + " p-4 sm:p-6"}>
      <h2 className="flex items-center gap-2 font-bold">
        <History size={18} />
        Sync history
      </h2>
      <p className={"my-2 text-sm " + muted}>
        Latest 30 runs per connected seller. Times are local to your browser.
      </p>
      {accounts.some((s) => s.connection && (!s.activity || s.activity.blocked)) && (
        <p role="alert" className="py-3 text-sm">
          Some seller histories are unavailable. Check the affected account cards.
        </p>
      )}
      {!rows.length ? (
        <p className={"py-10 text-center text-sm " + muted}>No sync runs to display.</p>
      ) : (
        <ul className="divide-y divide-[#BAAA93]/30">
          {rows.map(({ seller, log }, i) => (
            <li
              key={i}
              className="grid grid-cols-2 items-center gap-3 py-4 text-sm lg:grid-cols-[1.4fr_1fr_1.4fr_1fr_1.3fr]"
            >
              <div className="min-w-0 break-words">
                <strong>{name(seller)}</strong>
                <p className={"text-xs " + muted}>
                  {seller.sellerCode} · {seller.connection?.environment}
                </p>
              </div>
              <span className="capitalize">{log.operation}</span>
              <time dateTime={log.startedAt}>{date(log.startedAt)}</time>
              <span className="font-semibold capitalize">{log.state.toLowerCase()}</span>
              <div className="col-span-2 lg:col-span-1">
                {log.processed} checked
                {log.orderProgress && <details className="mt-1 text-xs"><summary className="cursor-pointer underline">Run details</summary>
                  <p>{log.orderProgress.trigger} / {log.orderProgress.pages} pages / {log.orderProgress.created} created / {log.orderProgress.items} item writes / {log.orderProgress.retries} retries</p>
                  {Object.entries(log.orderProgress.streams || {}).map(([stream,v])=><p key={stream}>{stream} page {v.page} {v.error || (v.pending ? "more remaining" : "")}</p>)}
                </details>}
                {log.unlinked > 0 && <span> · {log.unlinked} unlinked</span>}
                {log.failed > 0 && <span> · {log.failed} failed</span>}
                {log.errorCode && (
                  <button
                    onClick={() => show(name(seller), log)}
                    className="ml-2 font-semibold text-red-700 underline dark:text-red-300"
                  >
                    Error details
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const guides = [
  [
    "Seller authorization",
    "api-authorization",
    "Use the primary seller email. Choose the capabilities on Snapdeal. To change permissions, disconnect and authorize again.",
  ],
  [
    "Order management",
    "description-2",
    "Order sync imports open packages, in-transit and fulfilled packages, and recent cancellations. Manage orders lets you set up polling, backfill cancellations and take seller actions.",
  ],
  [
    "Inventory",
    "description-4",
    "Inventory sync reads available stock for mapped SUPCs. Warehouse quantities stay unchanged.",
  ],
  [
    "Pricing",
    "description-5",
    "Pricing sync saves the latest Snapdeal MRP and selling price for mapped SUPCs. It does not publish prices.",
  ],
];
export function Help() {
  return (
    <section className="grid gap-4 md:grid-cols-2">
      {guides.map(([label, slug, text]) => (
        <article key={slug} className={panel + " flex flex-col gap-3 p-5"}>
          <h3 className="flex items-center gap-2 font-bold">
            <BookOpen size={18} />
            {label}
          </h3>
          <p className={"text-sm leading-6 " + muted}>{text}</p>
          <a
            href={"https://sellerapis.snapdeal.com/reference/" + slug}
            target="_blank"
            rel="noreferrer"
            className="mt-auto inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4"
          >
            Snapdeal documentation <ExternalLink size={14} />
          </a>
        </article>
      ))}
    </section>
  );
}
