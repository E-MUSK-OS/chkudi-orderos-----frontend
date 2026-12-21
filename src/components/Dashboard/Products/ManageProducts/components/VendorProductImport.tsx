"use client";

import { useRef, useState } from "react";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudDownload, LoaderCircle, ListPlus, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import { getCurrentUser } from "@/utils/pagePermissions";

import { parseMasterSkus, runVendorImport, type ImportRequest, type Page, type Source } from "../utils/vendorImport";

const endpoint = "/products/import-amazon";
const token = () => localStorage.getItem("accessToken") ?? "";
const loadSources = () => api.get<{ sources: Source[] }>(endpoint, token());

async function importListings(input: ImportRequest) {
  const notice = toast.loading("Reading Amazon listings. Keep this tab open.");
  try {
    const result = await runVendorImport(input,
      body => api.post<Page>(input.skus ? endpoint + "/masters" : endpoint, body, token()),
      message => toast.loading(message, { id: notice }),
    );
    const show = result.incomplete ? toast.warning : toast.success;
    show(result.incomplete ? "Amazon import incomplete" : "Amazon import complete", {
      id: notice, description: result.description, duration: 12000,
    });
  } catch {
    toast.error("Amazon import interrupted. Please retry.", { id: notice });
  }
}
export default function VendorProductImport() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [input, setInput] = useState("");
  const [searchOlder, setSearchOlder] = useState(false);
  const skus = parseMasterSkus(input);
  const invalid = skus.length > 1000 || skus.some(sku => sku.length > 100);
  const client = useQueryClient();
  const key = ["vendor-product-import", getCurrentUser()?.id];
  const { data } = useQuery({ queryKey: key, queryFn: loadSources, retry: false, refetchOnMount: "always" });
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const mutation = useMutation({
    mutationKey: key,
    gcTime: 0,
    mutationFn: importListings,
    retry: false,
    onSettled: () => {
      for (const name of ["products", "product-stats", "asin-imports", "product-dropdown-options",
        "product-gallery", "product-images", "product-variants"]) {
        void client.invalidateQueries({ queryKey: [name] });
      }
    },
  });
  if (!data?.sources.length) return null;
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => mutation.mutate({ sources: data.sources })}
        title="Add listings from all connected Amazon Vendor accounts"
        className="inline-flex min-h-10 sm:min-h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] hover:bg-[#FFF1CE] px-4 py-2 text-xs sm:text-sm font-bold text-[#794E03] shadow-xs cursor-pointer disabled:cursor-wait dark:bg-[#1A160E] dark:text-[#E8C16D]"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <CloudDownload className="size-4" />}
        {busy ? "Importing..." : "Import from Amazon"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => dialog.current?.showModal()}
        className="inline-flex min-h-10 sm:min-h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#794E03] shadow-xs hover:bg-[#FFF9EC] cursor-pointer disabled:cursor-wait dark:bg-[#080B11] dark:text-[#E8C16D]"
      >
        <ListPlus className="size-4" /> Import by Master SKU
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="amazon-master-title"
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/50 dark:bg-[#0F1626] dark:text-white"
      >
        <form onSubmit={event => {
          event.preventDefault();
          if (busy || invalid || !skus.length) return;
          mutation.mutate({ sources: data.sources, skus, searchOlder });
          setSearchOlder(false);
          dialog.current?.close();
        }}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="amazon-master-title" className="text-lg font-bold">Import Amazon products by Master SKU</h2>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="p-1 cursor-pointer">
              <X className="size-5" />
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Enter full Master SKUs or unique style numbers. Separate them with commas or new lines to import all matching variants.
          </p>
          <label className="mt-5 block text-sm font-semibold" htmlFor="amazon-master-skus">Master SKUs</label>
          <textarea
            id="amazon-master-skus"
            rows={5}
            value={input}
            onChange={event => setInput(event.target.value)}
            placeholder={"Button-Pant-5192\nSugar-Shirt-5182"}
            spellCheck={false}
            className="mt-2 block w-full resize-y rounded-xl border border-slate-300 p-3 text-sm focus:outline-[#B88728] dark:border-white/20"
          />
          <p aria-live="polite" className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {invalid ? "Enter up to 1,000 SKUs with up to 100 characters each." : `${skus.length} unique SKUs. Existing variants will be skipped.`}
          </p>
          <label className="mt-4 flex gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
            <input type="checkbox" className="mt-0.5 self-start accent-[#B88728]"
              checked={searchOlder} onChange={e => setSearchOlder(e.target.checked)} />
            <span>
              <strong className="mb-1 block">Search older listings</strong>
              If an exact SKU is missing, search the full Amazon catalog. This can take several minutes.
            </span>
          </label>
          {skus.some(s => /^\d+$/.test(s)) && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              Style numbers may trigger a full search. Use the complete Master SKU for faster results.
            </p>
          )}
          <div className="mt-6 flex justify-end gap-3 text-sm font-semibold">
            <button type="button" className="cursor-pointer px-4" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" disabled={!skus.length || invalid || busy}
              className="rounded-xl bg-[#E8C16D] px-5 py-3 text-slate-950 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
              Submit
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
