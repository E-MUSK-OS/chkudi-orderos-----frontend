"use client";

import { useState, type FormEvent } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { api, name, type Seller, type Settings } from "./settings";

export default function ConnectSeller({
  data,
  seller,
  close,
  refresh,
}: {
  data: Settings;
  seller?: Seller;
  close: () => void;
  refresh: () => void;
}) {
  const available = data.accounts.filter(
    (s) => s.isActive && !s.connection && s.connectionStatus === "NOT_CONNECTED",
  );
  const [selected, setSelected] = useState(seller?.id || available[0]?.id || "");
  const [created, setCreated] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !data.marketplaceId) return;
    const form = new FormData(event.currentTarget);
    const field = (key: string) => String(form.get(key) || "").trim();
    setBusy(true);
    setError("");
    try {
      let accountId = created || selected;
      if (!accountId) {
        if (field("sellerName").length < 2 || field("sellerCode").length < 2) {
          throw new Error("Enter at least two characters for both seller name and code.");
        }
        if (data.accounts.some((a) => a.sellerCode === field("sellerCode"))) {
          throw new Error("This seller code already exists. Select the existing account.");
        }
        accountId = await api.create(data.marketplaceId, field("sellerName"), field("sellerCode"));
        setCreated(accountId);
      }
      const { url } = await api.authorize(accountId, field("environment"), field("email"));
      window.location.assign(url);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to start authorization.";
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      size="md"
      title="Connect Seller"
      icon={<ShieldCheck />}
      description="Use a Marketplace Account or add a new Snapdeal seller."
      onClose={() => {
        if (!busy) {
          close();
          if (created) refresh();
        }
      }}
    >
      {!data.marketplaceId || !data.enabled.length ? (
        <div className="space-y-4 p-5 text-sm">
          <p role="status">
            {!data.marketplaceId
              ? "Snapdeal is unavailable in this workspace."
              : "No Snapdeal environment is configured. Ask your administrator to configure partner credentials and the HTTPS callback on the backend."}
          </p>
          <Button variant="outline" onClick={close}>
            Close
          </Button>
        </div>
      ) : (
        <form className="space-y-4 p-5 text-sm" onSubmit={submit} aria-busy={busy}>
          {created ? (
            <p>Account saved. Retry authorization for this seller.</p>
          ) : (
            <label className="grid gap-2 font-semibold">
              Marketplace Account
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                disabled={busy}
                className="w-full rounded-xl border border-[#BAAA93] bg-white p-3 dark:bg-[#273138]"
              >
                {available.map((s) => (
                  <option key={s.id} value={s.id}>
                    {name(s)} · {s.sellerCode}
                  </option>
                ))}
                <option value="">Add a new seller</option>
              </select>
            </label>
          )}
          {!created && !selected && (
            <>
              <Input
                label="Seller name"
                aria-label="Seller name"
                name="sellerName"
                minLength={2}
                maxLength={150}
                required
              />
              <Input
                label="Seller code"
                aria-label="Seller code"
                name="sellerCode"
                minLength={2}
                maxLength={100}
                required
              />
            </>
          )}
          <label className="grid gap-2 font-semibold">
            Environment
            <select
              name="environment"
              required
              className="w-full rounded-xl border border-[#BAAA93] bg-white p-3 capitalize dark:bg-[#273138]"
            >
              {data.enabled.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="Primary Snapdeal email"
            aria-label="Primary Snapdeal email"
            aria-describedby="email-note"
            name="email"
            type="email"
            required
            autoComplete="off"
            maxLength={254}
          />
          <p id="email-note" className="text-xs leading-5 text-slate-600 dark:text-slate-300">
            We match this email to your seller profile. Sign in and select capabilities on Snapdeal. Your
            password stays there.
          </p>
          {error && (
            <p role="alert" className="text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
          <Button
            type="submit"
            loading={busy}
            className="bg-[#CEA668] text-[#273138] dark:bg-none dark:bg-[#CEA668]"
          >
            Continue to Snapdeal <ExternalLink size={16} />
          </Button>
        </form>
      )}
    </Modal>
  );
}
