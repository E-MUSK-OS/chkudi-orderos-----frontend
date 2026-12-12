"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, FileText, Plus, Search, Save, Shirt, SlidersHorizontal, User, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import DatePicker from "@/components/ui/DatePicker";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import { finishingReturnService, type FinishingReturnDetail, type FinishingReturnSource } from "./services/finishingReturn.service";

const panel = "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const field = "h-9 w-full rounded-xl border border-[#E7E0D2] bg-white px-3 text-sm text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";
const today = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; };
const moneyQty = (value: number) => Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type ReturnRow = FinishingReturnDetail & { rowId: string; pastQty: number; pastShortQty: number };
type PartyOption = { id: string; partyName: string; mobile: string; address: string };

export default function CreateFinishingReturnView() {
  const router = useRouter();
  const params = useSearchParams();
  const scanMode = params.get("mode") === "scan";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fprNo, setFprNo] = useState("");
  const [returnDate, setReturnDate] = useState(today());
  const [sources, setSources] = useState<FinishingReturnSource[]>([]);
  const [parties, setParties] = useState<PartyOption[]>([]);
  const [users, setUsers] = useState<Array<{id:string;name:string}>>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [issueBy, setIssueBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");
  const [expectedRequiredDate, setExpectedRequiredDate] = useState("");
  const [source, setSource] = useState<FinishingReturnSource | null>(null);
  const [rows, setRows] = useState<ReturnRow[]>([]);
  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [worksiteType, setWorksiteType] = useState("In House");
  const [processName, setProcessName] = useState("Finishing");
  const [processRate, setProcessRate] = useState(0);
  const [lotNo, setLotNo] = useState("");
  const [productSku, setProductSku] = useState("");
  const [sourceSearch, setSourceSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await finishingReturnService.getAll();
      setFprNo(data.nextFprNo || "");
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setParties(Array.isArray(data.parties) ? data.parties : []);
      setUsers(Array.isArray(data.users) ? data.users : []);
      setPreparedBy(data.preparedBy || "");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load finishing return details."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load finishing issues and masters after mounting.
    void load();
  }, [load]);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setDrawerOpen(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const selectedParty = parties.find((item) => item.id === partyId);
  const totalReturn = useMemo(() => rows.reduce((sum, row) => sum + Number(row.returnQty || 0), 0), [rows]);
  const totalShort = useMemo(() => rows.reduce((sum, row) => sum + Number(row.shortQty || 0), 0), [rows]);
  const pendingFor = (row: ReturnRow) => Math.max(0, Number(row.issuedQty || 0) - Number(row.pastQty || 0) - Number(row.pastShortQty || 0));
  const drawerSources = useMemo(() => sources.filter((item) => {
    if (partyId && item.partyId && item.partyId !== partyId) return false;
    if (partyId && !item.partyId && item.partyName !== partyName) return false;
    const query = sourceSearch.trim().toLowerCase();
    return !query || [item.fpiNo,item.lotNo,item.productSku,item.partyName,item.processName].join(" ").toLowerCase().includes(query);
  }), [sources, partyId, partyName, sourceSearch]);

  const clearSource = () => {
    setSource(null);
    setRows([]);
    setProcessName("Finishing");
    setLotNo("");
    setProductSku("");
  };

  const selectSource = (item: FinishingReturnSource) => {
    setSource(item);
    setWorksiteType(item.worksiteType || "In House");
    setProcessName(item.processName || "Finishing");
    setLotNo(item.lotNo || "");
    setProductSku(item.productSku || "");
    const party = parties.find((entry) => entry.id === item.partyId) || parties.find((entry) => entry.partyName === item.partyName);
    setPartyId(party?.id || item.partyId || "");
    setPartyName(item.partyName || party?.partyName || "");
    setRows(item.pcsDetails.filter((detail) => detail.pendingQty > 0).map((detail) => ({
      sourceDetailId: detail.sourceDetailId,
      rowId: `${item.id}-${detail.sourceDetailId}`,
      size: detail.size,
      issuedQty: detail.issuedQty,
      pastQty: detail.pastQty,
      pastShortQty: detail.pastShortQty,
      returnQty: 0,
      shortQty: 0,
      shortDetail: "",
      remarks: "",
    })));
  };

  const updateRow = (rowId: string, key: "size" | "issuedQty" | "returnQty" | "shortQty" | "shortDetail" | "remarks", value: string) => {
    setRows((current) => current.map((row) => row.rowId !== rowId ? row : ({
      ...row,
      [key]: key === "size" || key === "shortDetail" || key === "remarks" ? value : Math.max(0, Number(value) || 0),
    })));
  };

  const addManualRow = () => setRows((current) => [...current, {
    rowId: crypto.randomUUID(), sourceDetailId: "", size: "", issuedQty: 0, pastQty: 0, pastShortQty: 0,
    returnQty: 0, shortQty: 0, shortDetail: "", remarks: "",
  }]);

  const changeParty = (id: string) => {
    const party = parties.find((item) => item.id === id);
    if (source && source.partyId && source.partyId !== id) clearSource();
    setPartyId(id);
    setPartyName(party?.partyName || "");
  };

  const save = async () => {
    if (!partyName.trim()) { setDrawerOpen(true); return toast.error("Select or enter a party before saving."); }
    if (scanMode && !source) { setDrawerOpen(true); return toast.error("Select a finishing issue for the scanned return."); }
    if (!rows.length) return toast.error("Add at least one size detail before saving.");
    if (rows.some((row) => !row.size.trim())) return toast.error("Enter a size for every row.");
    if (rows.some((row) => row.returnQty + row.shortQty > pendingFor(row) + 0.00001)) return toast.error("Return and short quantities cannot exceed the pending quantity.");
    if (rows.some((row) => row.shortQty > 0 && !(row.shortDetail || "").trim())) return toast.error("Enter a short detail for each short quantity.");
    if (totalReturn + totalShort <= 0) return toast.error("Enter a return quantity or short quantity.");
    setSaving(true);
    try {
      const record = await finishingReturnService.create({
        fprNo, returnDate, issueId: source?.id || null, issueNo: source?.fpiNo || "",
        worksiteType, processName, processRate, sourceType: scanMode ? "Scan" : "Manual", lotNo, productSku,
        partyId: partyId || null, partyName: partyName.trim(),
        pcsDetails: rows.map((row) => ({
          sourceDetailId: row.sourceDetailId,
          size: row.size,
          issuedQty: row.issuedQty,
          pastQty: row.pastQty,
          pastShortQty: row.pastShortQty,
          returnQty: row.returnQty,
          shortQty: row.shortQty,
          shortDetail: row.shortDetail,
          remarks: row.remarks,
        })),
        remarks: "", preparedBy: preparedBy.trim(), issueBy, checkedBy,
        expectedRequiredDate: expectedRequiredDate || null, status: "Open",
      });
      toast.success(`Saved ${record.fprNo}`);
      router.push("/dashboard/production/in-house/finishing/return");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save finishing return."); }
    finally { setSaving(false); }
  };

  const partyOptions = [{value:"",label:"Select party..."}, ...parties.map((party)=>({value:party.id,label:party.partyName}))];
  const userOptions = [{value:"",label:"Select..."}, ...users.map((user)=>({value:user.name,label:user.name}))];
  const summaryItems = [
    { label: "SKU", value: productSku || "—" },
    { label: "Category", value: "—" },
    { label: "Ref. Party", value: partyName || "—" },
    { label: "Brand", value: "—" },
    { label: "Process Name", value: processName || "—" },
    { label: "Worksite", value: worksiteType },
  ];

  return <DashboardLayout title="Return [ Finishing ]">
    <main className="w-full min-w-0 space-y-3 font-sans text-[#0A0E1A] dark:text-white">
      <header className={`${panel} p-3.5 sm:p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={()=>router.push("/dashboard/production/in-house/finishing/return")} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] hover:bg-[#FFF3D6] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D]" aria-label="Back to list"><ArrowLeft className="h-4 w-4"/></button>
            <div className="min-w-0"><h1 className="truncate text-lg font-black tracking-tight sm:text-xl">Return [ Finishing ]</h1><p className="truncate text-xs text-slate-500 dark:text-slate-400">{scanMode?"Create a finishing return by scan":"Create a finishing return manually"}</p></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-xl border border-[#E8C16D] bg-[#FFF9EC] px-3 py-2 font-mono text-xs font-bold text-[#B88728] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D]">{fprNo||"FPR/—"}</span>
            <DatePicker allowInput value={returnDate} onChange={(_,value)=>setReturnDate(value||today())} placeholder="dd-MMM-yyyy" dateFormat="dd-MMM-yyyy" className="w-40" buttonClassName="h-10 rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"/>
          </div>
        </div>
      </header>

      <section className={`${panel} p-3 sm:p-3.5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">Issue Process
              <input value={processName} onChange={(event)=>setProcessName(event.target.value)} placeholder="Select process" className="h-9 w-40 rounded-xl border border-[#E7E0D2] bg-white px-3 text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">Rate
              <input type="number" min="0" step="any" value={processRate} onChange={(event)=>setProcessRate(Math.max(0,Number(event.target.value)||0))} className="h-9 w-24 rounded-xl border border-[#E7E0D2] bg-white px-3 text-right font-mono text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/>
            </label>
            {source&&<button type="button" onClick={clearSource} className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-300">Clear issue</button>}
          </div>
          <button type="button" onClick={()=>setDrawerOpen(true)} className="ml-auto flex max-w-full items-center gap-2 rounded-2xl border border-[#E8C16D]/45 bg-[#FFF9EC]/70 px-2.5 py-1.5 text-left hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:hover:bg-[#262014]">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]"><Shirt className="h-4 w-4"/></span>
            {summaryItems.map((item)=><span key={item.label} className="hidden max-w-24 min-w-0 leading-tight sm:block"><span className="block text-[9px] text-slate-500">{item.label}</span><span className="block truncate text-[10px] font-bold">{item.value}</span></span>)}
            <span className="min-w-0 leading-tight"><span className="block text-[9px] text-slate-500">Party</span><span className="block max-w-28 truncate text-[11px] font-bold text-[#B88728] underline underline-offset-2 dark:text-[#E8C16D]">{partyName||"Select Party"}</span></span>
          </button>
        </div>
      </section>

      <div className="relative min-h-[calc(100dvh-290px)] overflow-hidden rounded-2xl">
      <section className={`${panel} min-w-0 overflow-hidden`}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E0D2] px-4 py-3 dark:border-white/[0.08]">
          <div><h2 className="text-sm font-bold">Pcs Detail.</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Record returned and short pieces against the finishing issue.</p></div>
          {!source&&<button type="button" onClick={addManualRow} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E8C16D] px-3 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a]"><Plus className="h-4 w-4"/>Add size</button>}
        </header>
        <div className="custom-scrollbar overflow-x-auto">
          <table className="w-full min-w-[1260px] border-collapse text-left text-xs">
            <thead className="bg-[#FEFAEE] text-[11px] font-bold uppercase tracking-wide text-[#6A4D1D] dark:bg-[#080B11] dark:text-[#E8C16D]"><tr>
              {["No.","Size.","Issue Qty.","Past Qty.","Past Short Qty.","Pending Qty.","Short Qty.","Short Detail.","Received Qty."].map((label,index)=><th key={label} className={`px-3 py-3 ${index===0?"w-14 text-center":index>=2&&index<=6?"text-right":""}`}>{label}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {loading?<tr><td colSpan={9} className="h-64 text-center text-slate-400">Loading finishing issues…</td></tr>:rows.length===0?<tr><td colSpan={9} className="h-64 text-center text-slate-400"><div className="flex flex-col items-center justify-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></span><span>{scanMode?"Select a finishing issue from Party Details.":"Add a size row or select a finishing issue."}</span></div></td></tr>:rows.map((row,index)=>{
                const pending = pendingFor(row);
                return <tr key={row.rowId} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]">
                  <td className="px-3 py-2.5 text-center text-slate-500">{index+1}</td>
                  <td className="px-3 py-2.5">{source?<span className="font-semibold">{row.size}</span>:<input value={row.size} onChange={(event)=>updateRow(row.rowId,"size",event.target.value)} placeholder="Size" className={`${field} h-8 min-w-24`}/>}</td>
                  <td className="px-3 py-2.5 text-right">{source?<span className="font-mono">{moneyQty(row.issuedQty)}</span>:<input type="number" min="0" step="any" value={row.issuedQty} onChange={(event)=>updateRow(row.rowId,"issuedQty",event.target.value)} className={`${field} h-8 w-28 text-right font-mono`}/>}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-500">{moneyQty(row.pastQty)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-500">{moneyQty(row.pastShortQty)}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold">{moneyQty(pending)}</td>
                  <td className="px-3 py-2.5"><input type="number" min="0" max={Math.max(0,pending-row.returnQty)} step="any" value={row.shortQty} onChange={(event)=>updateRow(row.rowId,"shortQty",event.target.value)} className={`${field} h-8 w-28 text-right font-mono`}/></td>
                  <td className="px-3 py-2.5"><input value={row.shortDetail||""} onChange={(event)=>updateRow(row.rowId,"shortDetail",event.target.value)} placeholder={row.shortQty>0?"Required for short qty":"Short detail"} className={`${field} h-8 min-w-40`}/></td>
                  <td className="px-3 py-2.5"><input type="number" min="0" max={Math.max(0,pending-row.shortQty)} step="any" value={row.returnQty} onChange={(event)=>updateRow(row.rowId,"returnQty",event.target.value)} className={`${field} h-8 w-28 text-right font-mono`}/></td>
                </tr>;
              })}
            </tbody>
            <tfoot><tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-xs font-bold dark:border-white/[0.08] dark:bg-[#080B11]">
              <td colSpan={6} className="px-3 py-3 text-right">Totals</td><td className="px-3 py-3 text-right font-mono text-rose-600">{moneyQty(totalShort)}</td><td/><td className="px-3 py-3 text-right font-mono">{moneyQty(totalReturn)}</td>
            </tr></tfoot>
          </table>
        </div>
      </section>

      <section className="sticky bottom-0 z-20 -mx-3 border-t border-[#E7E0D2] bg-[#F7F5EF] px-4 py-2.5 dark:border-white/[0.08] dark:bg-[#242427] sm:-mx-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex min-w-[210px] flex-1 items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300"><span className="whitespace-nowrap">Prepared By.</span><input value={preparedBy} onChange={(event)=>setPreparedBy(event.target.value)} className={`${field} max-w-56`}/></label>
          <label className="flex min-w-[205px] flex-1 items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300"><span className="whitespace-nowrap">Issue By.</span><ThemeSelectDropdown value={issueBy} onChange={setIssueBy} options={userOptions} placeholder="Select..." searchable usePortal className="min-w-0 flex-1" buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-sm text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/></label>
          <label className="flex min-w-[205px] flex-1 items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300"><span className="whitespace-nowrap">Checked By.</span><ThemeSelectDropdown value={checkedBy} onChange={setCheckedBy} options={userOptions} placeholder="Select..." searchable usePortal className="min-w-0 flex-1" buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-sm text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/></label>
          <label className="flex min-w-[205px] flex-1 items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300"><span className="whitespace-nowrap">Exp. Required Date.</span><DatePicker allowInput value={expectedRequiredDate} onChange={(_,value)=>setExpectedRequiredDate(value||"")} placeholder="Date" dateFormat="dd-MMM-yyyy" className="min-w-0 flex-1" buttonClassName="h-9 w-full rounded-xl border-[#E7E0D2] bg-white px-3 text-xs text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/></label>
          <button type="button" disabled={saving||loading} onClick={()=>void save()} className="ml-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#E8C16D] px-5 text-sm font-bold text-[#0A0E1A] shadow-sm hover:bg-[#d4af5a] disabled:cursor-not-allowed disabled:opacity-60"><Save className="h-4 w-4"/>{saving?"Saving…":"Save"}</button>
        </div>
      </section>
      <div className={`absolute inset-0 z-[90] rounded-2xl bg-black/25 backdrop-blur-sm transition-opacity dark:bg-black/55 ${drawerOpen?"opacity-100":"pointer-events-none opacity-0"}`} onMouseDown={()=>setDrawerOpen(false)}/>
      <aside className={`absolute right-0 top-0 z-[91] flex h-full w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white shadow-2xl transition-transform duration-300 dark:border-white/[0.08] dark:bg-[#0F1626] lg:w-[36vw] ${drawerOpen?"translate-x-0":"pointer-events-none translate-x-full"}`} aria-hidden={!drawerOpen}>
        <header className="flex items-center justify-between gap-3 border-b border-[#E7E0D2] px-5 py-4 dark:border-white/[0.08]">
          <h2 className="text-lg font-black text-[#0A0E1A] dark:text-white">Party Details</h2>
          <div className="flex items-center gap-2"><span className="whitespace-nowrap text-xs font-semibold text-slate-500 dark:text-slate-400">Worksite Type</span><ThemeSelectDropdown value={worksiteType} onChange={setWorksiteType} options={[{value:"In House",label:"In House"},{value:"Out Side",label:"Out Side"}]} usePortal className="w-32" buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/><button type="button" onClick={()=>setDrawerOpen(false)} aria-label="Close party details" className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><X className="h-4 w-4"/></button></div>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <section className="space-y-3 rounded-2xl border border-[#DCE5F1] bg-slate-50/60 p-3.5 dark:border-white/[0.08] dark:bg-[#121620]">
            <div className="flex items-center gap-2"><span className="whitespace-nowrap text-xs font-bold">Select Master</span><ThemeSelectDropdown value={partyId} onChange={changeParty} options={partyOptions} placeholder="Select party..." searchable searchPlaceholder="Search party..." usePortal className="min-w-0 flex-1" buttonClassName="h-10 w-full justify-between rounded-xl border-[#DCE5F1] bg-white px-3 text-sm font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"/><button type="button" onClick={()=>setLedgerModalOpen(true)} title="Add party" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#DCE5F1] bg-white text-[#B88728] hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-[#E8C16D]"><UserPlus className="h-4 w-4"/></button></div>
            <div className="flex items-stretch gap-2.5"><div className="grid min-h-[92px] w-20 shrink-0 place-items-center rounded-xl border border-[#DCE5F1] bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]"><User className="h-6 w-6"/></div><div className="grid min-w-0 flex-1 grid-cols-2 gap-2 text-xs"><div className="rounded-xl border border-[#DCE5F1] bg-white px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#080B11]"><span className="text-[10px] text-slate-400">Name</span><p className="truncate font-bold">{selectedParty?.partyName||partyName||"—"}</p></div><div className="rounded-xl border border-[#DCE5F1] bg-white px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#080B11]"><span className="text-[10px] text-slate-400">Mobile</span><p className="truncate font-bold">{selectedParty?.mobile||"—"}</p></div><div className="col-span-2 rounded-xl border border-[#DCE5F1] bg-white px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#080B11]"><span className="text-[10px] text-slate-400">Address</span><p className="line-clamp-2 font-semibold">{selectedParty?.address||"—"}</p></div></div></div>
          </section>
          {partyId&&<section className="space-y-2.5 rounded-2xl border border-[#DCE5F1] bg-slate-50/60 p-3 dark:border-white/[0.08] dark:bg-[#121620]"><div className="flex items-center gap-2"><label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"/><input value={sourceSearch} onChange={(event)=>setSourceSearch(event.target.value)} placeholder="Global search..." className="h-9 w-full rounded-full border border-[#DCE5F1] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11]"/></label><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#DCE5F1] bg-white text-slate-400 dark:border-white/[0.1] dark:bg-[#080B11]"><SlidersHorizontal className="h-4 w-4"/></span></div>
            <div className="overflow-hidden rounded-xl border border-[#DCE5F1] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"><div className="max-h-[45vh] overflow-auto custom-scrollbar"><table className="w-full min-w-[430px] border-collapse text-left text-xs"><thead className="sticky top-0 z-10 border-b border-[#E7E0D2] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#0F1626] dark:text-[#E8C16D]"><tr><th className="w-10 px-2.5 py-2.5 text-center">No.</th><th className="w-14 px-2 py-2.5 text-center">Select.</th><th className="px-2.5 py-2.5">Return No.</th><th className="px-2.5 py-2.5">Source.</th><th className="px-2.5 py-2.5 text-right">Pending PCS.</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">{loading?<tr><td colSpan={5} className="py-8 text-center text-slate-400">Loading issues…</td></tr>:drawerSources.length===0?<tr><td colSpan={5} className="py-10 text-center text-slate-400">No pending finishing issues</td></tr>:drawerSources.map((item,index)=>{const selected=source?.id===item.id;const pending=item.pcsDetails.reduce((sum,detail)=>sum+Number(detail.pendingQty||0),0);return <tr key={item.id} onClick={()=>selectSource(item)} className={`cursor-pointer transition-colors ${selected?"bg-[#FFF9EC] dark:bg-[#1A160E]":"hover:bg-[#FFF9EC]/60 dark:hover:bg-white/[0.03]"}`}><td className="px-2.5 py-2.5 text-center text-slate-500">{index+1}</td><td className="px-2 py-2.5 text-center"><span className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${selected?"border-[#AFC4DF] bg-white text-[#5576A3]":"border-[#B9C7D8] text-slate-400 dark:border-white/[0.2]"}`}>{selected&&<Check className="h-3 w-3"/>}</span></td><td className="px-2.5 py-2.5"><span className="font-semibold">{item.lotNo||"—"}</span><span className="mt-0.5 block text-[10px] text-slate-400">{item.fpiNo}</span></td><td className="px-2.5 py-2.5 text-slate-500 dark:text-slate-400">{item.processName||"Finishing"}</td><td className="px-2.5 py-2.5 text-right font-mono font-bold">{moneyQty(pending)}</td></tr>;})}</tbody></table></div></div>
            {source&&<p className="text-[11px] text-slate-500 dark:text-slate-400">Selected issue: <span className="font-semibold text-[#0A0E1A] dark:text-white">{source.fpiNo}</span>. Its pending size quantities are loaded in Pcs Detail.</p>}
          </section>}
        </div>
      </aside>
      </div>
    </main>
    <LedgerBookModal
      isOpen={ledgerModalOpen}
      onClose={() => setLedgerModalOpen(false)}
      onPartyCreated={(newParty: Party) => {
        const formatted: PartyOption = {
          id: newParty.id,
          partyName: newParty.partyName,
          mobile: newParty.phone || "",
          address: [newParty.addressLine1, newParty.addressLine2, newParty.city, newParty.state].filter(Boolean).join(", "),
        };
        setParties((current) => [...current, formatted]);
        setPartyId(formatted.id);
        setPartyName(formatted.partyName);
        setLedgerModalOpen(false);
      }}
    />
  </DashboardLayout>;
}
