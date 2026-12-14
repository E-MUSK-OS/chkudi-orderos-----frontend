"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, ClipboardList, FileText, List, Plus, Save, ScanLine, Search, Shirt, SlidersHorizontal, Trash2, User, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import DatePicker from "@/components/ui/DatePicker";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import { finishingReturnService, type FinishingReturnDetail, type FinishingReturnExpense, type FinishingReturnRecord, type FinishingReturnSource } from "./services/finishingReturn.service";

const EXPENSE_PARTICULARS = [
  "Freight / Transport",
  "Hamali / Loading",
  "Packing",
  "Ironing",
  "Washing",
  "Thread / Material",
  "Repairing",
  "Misc / Other",
];

const panel = "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const field = "h-9 w-full rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";
const today = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };
const moneyQty = (value: number) => Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plainQty = (value: number) => {
  const n = Number(value || 0);
  return Number.isInteger(n) ? String(n) : n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
};
type ReturnRow = FinishingReturnDetail & { rowId: string; pastQty: number; pastShortQty: number; stockIn: boolean; stockInQty: number };
type PartyOption = { id: string; partyName: string; mobile: string; address: string };

export default function CreateFinishingReturnView() {
  const router = useRouter();
  const params = useSearchParams();
  const scanMode = params.get("mode") === "scan";
  const editId = params.get("id");
  const isEditing = Boolean(editId);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fprNo, setFprNo] = useState("");
  const [returnDate, setReturnDate] = useState(today());
  const [sources, setSources] = useState<FinishingReturnSource[]>([]);
  const [parties, setParties] = useState<PartyOption[]>([]);
  const [users, setUsers] = useState<Array<{ id: string; name: string }>>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");
  const [repairingBy, setRepairingBy] = useState("");
  const [repairingModalOpen, setRepairingModalOpen] = useState(false);
  const [shortDetailRowId, setShortDetailRowId] = useState<string | null>(null);
  const [partyChallanNo, setPartyChallanNo] = useState("");
  const [additionalExpenses, setAdditionalExpenses] = useState<FinishingReturnExpense[]>([]);
  const [expenseDraft, setExpenseDraft] = useState<FinishingReturnExpense[]>([]);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [ledgerTarget, setLedgerTarget] = useState<"party" | "expense">("party");
  const [source, setSource] = useState<FinishingReturnSource | null>(null);
  const [existingRecord, setExistingRecord] = useState<FinishingReturnRecord | null>(null);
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
      if (editId) {
        const record = data.returns.find((item) => item.id === editId);
        if (!record) {
          toast.error("Finishing Return not found.");
          return;
        }
        setExistingRecord(record);
        setFprNo(record.fprNo);
        const date = new Date(record.returnDate);
        setReturnDate(Number.isNaN(date.getTime()) ? today() : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`);
        setPartyId(record.partyId || "");
        setPartyName(record.partyName || "");
        setPartyChallanNo(record.partyChallanNo || "");
        setAdditionalExpenses(Array.isArray(record.additionalExpenses) ? record.additionalExpenses : []);
        setRepairingBy(record.repairingBy || "");
        setWorksiteType(record.worksiteType || "In House");
        setProcessName(record.processName || "Finishing");
        setProcessRate(Number(record.processRate) || 0);
        setLotNo(record.lotNo || "");
        setProductSku(record.productSku || "");
        setPreparedBy(record.preparedBy || "");
        setCheckedBy(record.checkedBy || "");
        const selectedSource = data.sources.find((item) => item.id === record.issueId) || null;
        setSource(selectedSource);
        setRows((record.pcsDetails || []).map((detail, index) => {
          const returnQtyVal = Number(detail.returnQty) || 0;
          const stockIn = detail.stockIn === undefined ? true : Boolean(detail.stockIn);
          const stockInQtyVal = stockIn
            ? (detail.stockInQty === undefined || detail.stockInQty === null ? returnQtyVal : Number(detail.stockInQty) || 0)
            : 0;
          return {
            ...detail,
            rowId: `edit-${record.id}-${index}`,
            pastQty: Number(detail.pastQty) || 0,
            pastShortQty: Number(detail.pastShortQty) || 0,
            stockIn,
            stockInQty: stockInQtyVal,
          };
        }));
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load finishing return details."); }
    finally { setLoading(false); }
  }, [editId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load finishing issues and masters after mounting.
    void load();
  }, [load]);
  useEffect(() => {
    if (editId) return;
    const frame = window.requestAnimationFrame(() => setDrawerOpen(true));
    return () => window.cancelAnimationFrame(frame);
  }, [editId]);

  const selectedParty = parties.find((item) => item.id === partyId);
  const totalIssue = useMemo(() => rows.reduce((sum, row) => sum + Number(row.issuedQty || 0), 0), [rows]);
  const totalPast = useMemo(() => rows.reduce((sum, row) => sum + Number(row.pastQty || 0), 0), [rows]);
  const totalPastShort = useMemo(() => rows.reduce((sum, row) => sum + Number(row.pastShortQty || 0), 0), [rows]);
  const totalPending = useMemo(() => rows.reduce((sum, row) => sum + Math.max(0, Number(row.issuedQty || 0) - Number(row.pastQty || 0) - Number(row.pastShortQty || 0)), 0), [rows]);
  const totalReturn = useMemo(() => rows.reduce((sum, row) => sum + Number(row.returnQty || 0), 0), [rows]);
  const totalShort = useMemo(() => rows.reduce((sum, row) => sum + Number(row.shortQty || 0), 0), [rows]);
  const totalStockIn = useMemo(() => rows.reduce((sum, row) => sum + (row.stockIn ? Number(row.stockInQty || 0) : 0), 0), [rows]);
  const totalAdditionalExpense = useMemo(() => additionalExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0), [additionalExpenses]);
  const activeShortDetailRow = useMemo(() => rows.find((row) => row.rowId === shortDetailRowId) || null, [rows, shortDetailRowId]);

  const openExpenseModal = () => {
    setExpenseDraft(additionalExpenses.map((item) => ({ ...item })));
    setExpenseModalOpen(true);
  };

  const addExpenseRow = () => {
    setExpenseDraft((current) => [
      ...current,
      {
        id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `exp-${Date.now()}-${current.length}`,
        particular: "",
        serviceProviderId: null,
        serviceProviderName: "",
        lrNo: "",
        amount: 0,
      },
    ]);
  };

  const updateExpenseRow = (id: string, patch: Partial<FinishingReturnExpense>) => {
    setExpenseDraft((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeExpenseRow = (id: string) => {
    setExpenseDraft((current) => current.filter((item) => item.id !== id));
  };

  const saveExpenseModal = () => {
    setAdditionalExpenses(expenseDraft);
    setExpenseModalOpen(false);
  };
  const pendingFor = (row: ReturnRow) => Math.max(0, Number(row.issuedQty || 0) - Number(row.pastQty || 0) - Number(row.pastShortQty || 0));
  const drawerSources = useMemo(() => sources.filter((item) => {
    if (partyId && item.partyId && item.partyId !== partyId) return false;
    if (partyId && !item.partyId && item.partyName !== partyName) return false;
    const query = sourceSearch.trim().toLowerCase();
    return !query || [item.fpiNo, item.lotNo, item.productSku, item.partyName, item.processName].join(" ").toLowerCase().includes(query);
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
      stockIn: true,
      stockInQty: 0,
      shortDetail: "",
      remarks: "",
    })));
  };

  const updateRow = (rowId: string, key: "size" | "issuedQty" | "returnQty" | "shortQty" | "stockInQty" | "shortDetail" | "remarks", value: string) => {
    setRows((current) => current.map((row) => {
      if (row.rowId !== rowId) return row;
      if (key === "size" || key === "shortDetail" || key === "remarks") {
        return { ...row, [key]: value };
      }
      const nextNum = Math.max(0, Number(value) || 0);
      if (key === "returnQty") {
        return { ...row, returnQty: nextNum, stockInQty: row.stockIn ? nextNum : 0 };
      }
      return { ...row, [key]: nextNum };
    }));
  };

  const toggleStockIn = (rowId: string, checked: boolean) => {
    setRows((current) => current.map((row) => row.rowId !== rowId ? row : ({
      ...row,
      stockIn: checked,
      stockInQty: checked ? Number(row.returnQty || 0) : 0,
    })));
  };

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
      const payload = {
        fprNo, returnDate, issueId: source?.id || null, issueNo: source?.fpiNo || existingRecord?.issueNo || "",
        worksiteType, processName, processRate, sourceType: existingRecord?.sourceType || (scanMode ? "Scan" : "Manual"), lotNo, productSku,
        partyId: partyId || null, partyName: partyName.trim(), partyChallanNo: partyChallanNo.trim(),
        additionalExpense: totalAdditionalExpense,
        additionalExpenses,
        pcsDetails: rows.map((row) => ({
          sourceDetailId: row.sourceDetailId,
          size: row.size,
          issuedQty: row.issuedQty,
          pastQty: row.pastQty,
          pastShortQty: row.pastShortQty,
          returnQty: row.returnQty,
          shortQty: row.shortQty,
          stockIn: row.stockIn,
          stockInQty: row.stockIn ? row.stockInQty : 0,
          shortDetail: row.shortDetail,
          remarks: row.remarks,
        })),
        remarks: existingRecord?.remarks || "", preparedBy: preparedBy.trim(), issueBy: existingRecord?.issueBy || "", checkedBy, repairingBy: repairingBy.trim(),
        expectedRequiredDate: existingRecord?.expectedRequiredDate || null, status: existingRecord?.status || "Open",
      };
      const record = isEditing && editId
        ? await finishingReturnService.update(editId, payload)
        : await finishingReturnService.create(payload);
      toast.success(`${isEditing ? "Updated" : "Saved"} ${record.fprNo}`);
      router.push("/dashboard/production/in-house/finishing/return");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save finishing return."); }
    finally { setSaving(false); }
  };

  const partyOptions = [{ value: "", label: "Select party..." }, ...parties.map((party) => ({ value: party.id, label: party.partyName }))];
  const providerOptions = [{ value: "", label: "Select Particular" }, ...parties.map((party) => ({ value: party.id, label: party.partyName }))];
  const particularOptions = [{ value: "", label: "Select Particular" }, ...EXPENSE_PARTICULARS.map((item) => ({ value: item, label: item }))];
  const userOptions = [{ value: "", label: "Select..." }, ...users.map((user) => ({ value: user.name, label: user.name }))];
  const summaryItems = [
    { label: "LOT NO.", value: lotNo || "—" },
    { label: "SKU", value: productSku || "—" },
    { label: "Category", value: "—" },
    { label: "Ref. Party", value: partyName || "—" },
    { label: "Brand", value: "—" },
    { label: "Process Name", value: processName || "—" },
    { label: "Worksite", value: worksiteType },
  ];

  return <DashboardLayout title="Return [ Finishing ]">
    <main className="w-full min-w-0 space-y-3.5 font-sans text-[#0A0E1A] dark:text-white">
      <section className={`${panel} min-w-0 w-full p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <FileText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="min-w-0 space-y-1">
              <h1 className="truncate text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">{isEditing ? "Edit Return [ Finishing ]" : "Return [ Finishing ]"}</h1>
              <p className="truncate text-xs sm:text-sm text-slate-500 dark:text-slate-400">{isEditing ? "Update a finishing return" : `${worksiteType} • Finishing Return`}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto lg:ml-auto shrink-0">
            <button
              type="button"
              onClick={() => router.push("/dashboard/production/in-house/finishing/return")}
              className="inline-flex min-h-[40px] sm:h-11 w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#B88728] transition-all hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Back to List</span>
            </button>
            <button
              type="button"
              onClick={() => setRepairingModalOpen(true)}
              className={`inline-flex min-h-[40px] sm:h-11 w-full sm:w-auto items-center justify-center gap-1.5 rounded-2xl border px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                repairingBy
                  ? "border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                  : "border-[#E7E0D2] bg-white text-slate-700 hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-slate-200"
              }`}
              title={repairingBy ? `Repairing By: ${repairingBy}` : "Set Repairing By"}
            >
              <span className="truncate max-w-[120px]">{repairingBy ? `Repairing: ${repairingBy}` : "Repairing By"}</span>
              <ScanLine className="h-3.5 w-3.5 shrink-0 opacity-75" />
            </button>
            <span className="flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] px-2.5 sm:px-3.5 font-mono text-[11px] sm:text-sm font-bold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] whitespace-nowrap select-all">{fprNo || "FPR/—"}</span>
            <div className="col-span-2 sm:col-span-1 w-full sm:w-40">
              <DatePicker allowInput value={returnDate} onChange={(_, value) => setReturnDate(value || today())} placeholder="dd-MMM-yyyy" dateFormat="dd-MMM-yyyy" className="w-full" buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white" />
            </div>
          </div>
        </div>
      </section>

      <section className={`${panel} min-w-0 w-full p-3.5 sm:p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">Issue Process
              <input value={processName} onChange={(event) => setProcessName(event.target.value)} placeholder="Select process" className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" />
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">Rate
              <input type="number" min="0" step="any" value={processRate} onChange={(event) => setProcessRate(Math.max(0, Number(event.target.value) || 0))} className="h-9 w-24 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-right font-mono text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" />
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Party Challan No
              <input value={partyChallanNo} onChange={(event) => setPartyChallanNo(event.target.value)} placeholder="Challan No" className="h-9 w-36 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" />
            </label>
          </div>
          <button type="button" onClick={() => setDrawerOpen(true)} className="ml-auto flex max-w-full shrink-0 items-center justify-between gap-2 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC]/80 px-3 py-1.5 text-left transition-colors hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:hover:bg-[#262014] cursor-pointer md:min-w-[540px] xl:min-w-[620px]">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]"><Shirt className="h-4 w-4" /></span>
            {summaryItems.map((item) => <span key={item.label} className={`hidden min-w-0 flex-1 leading-tight sm:block ${["LOT NO.", "SKU"].includes(item.label) ? "sm:min-w-[68px]" : ["Ref. Party", "Process Name"].includes(item.label) ? "sm:min-w-[64px]" : "sm:min-w-[46px]"}`}><span className="block text-[9px] text-slate-500">{item.label}</span><span className="block truncate text-[10px] font-bold">{item.value}</span></span>)}
            <span className="min-w-0 flex-1 leading-tight"><span className="block text-[9px] text-slate-500">Party</span><span className="block max-w-32 truncate text-[11px] font-bold text-[#B88728] underline underline-offset-2 dark:text-[#E8C16D]">{partyName || "Select Party"}</span></span>
          </button>
        </div>
      </section>

      <div className={`relative min-w-0 w-full overflow-x-clip ${drawerOpen ? "min-h-[calc(100vh-235px)] sm:min-h-[580px]" : ""}`}>
        <div className="space-y-3.5">
          <section className={`${panel} min-w-0 p-4 sm:p-5`}>
            <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Pcs Detail.</h2>
              </div>
            </header>
            <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full min-w-[1260px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="w-16 px-3 py-2.5 text-center">No.</th>
                    <th className="w-24 px-3 py-2.5">Size.</th>
                    <th className="w-28 px-3 py-2.5 text-right">Issue Qty.</th>
                    <th className="w-24 px-3 py-2.5 text-right">Past Qty.</th>
                    <th className="w-28 px-3 py-2.5 text-right">Past Short Qty.</th>
                    <th className="w-28 px-3 py-2.5 text-right">Pending Qty.</th>
                    <th className="w-40 px-3 py-2.5 text-right">Short Qty.</th>
                    <th className="w-24 px-3 py-2.5 text-center">Short Detail.</th>
                    <th className="w-40 px-3 py-2.5 text-right">Received Qty.</th>
                    <th className="w-20 px-3 py-2.5 text-center">Stock In.</th>
                    <th className="w-40 px-3 py-2.5 text-right">Stock In Qty.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {loading ? <tr><td colSpan={11} className="h-64 text-center text-slate-400">Loading finishing issues…</td></tr> : rows.length === 0 ? <tr><td colSpan={11} className="h-64 text-center text-slate-400"><div className="flex flex-col items-center justify-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5" /></span><span className="text-xs font-semibold">Select a finishing issue from Party Details.</span></div></td></tr> : rows.map((row, index) => {
                    const pending = pendingFor(row);
                    const hasShortDetail = Boolean((row.shortDetail || "").trim());
                    return <tr key={row.rowId} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]">
                      <td className="px-3 py-2 text-center text-slate-500 font-mono">{index + 1}</td>
                      <td className="px-3 py-2">{source ? <span className="font-bold">{row.size}</span> : <input value={row.size} onChange={(event) => updateRow(row.rowId, "size", event.target.value)} placeholder="Size" className={`${field} h-8 min-w-20`} />}</td>
                      <td className="px-3 py-2 text-right">{source ? <div className="leading-tight"><span className="block font-mono font-bold">{plainQty(row.issuedQty)}</span><span className="block text-[9px] font-semibold text-slate-400">PCS</span></div> : <input type="number" min="0" step="any" value={row.issuedQty} onChange={(event) => updateRow(row.rowId, "issuedQty", event.target.value)} className={`${field} h-8 w-24 text-right font-mono`} />}</td>
                      <td className="px-3 py-2 text-right"><div className="leading-tight"><span className="block font-mono font-semibold text-slate-600 dark:text-slate-300">{plainQty(row.pastQty)}</span><span className="block text-[9px] font-semibold text-slate-400">PCS</span></div></td>
                      <td className="px-3 py-2 text-right"><div className="leading-tight"><span className="block font-mono font-semibold text-slate-600 dark:text-slate-300">{plainQty(row.pastShortQty)}</span><span className="block text-[9px] font-semibold text-slate-400">PCS</span></div></td>
                      <td className="px-3 py-2 text-right"><div className="leading-tight"><span className="block font-mono font-bold text-[#0A0E1A] dark:text-white">{plainQty(pending)}</span><span className="block text-[9px] font-semibold text-slate-400">PCS</span></div></td>
                      <td className="px-3 py-2"><div className="flex items-center justify-end gap-1.5"><input type="number" min="0" max={Math.max(0, pending - row.returnQty)} step="any" value={row.shortQty} onChange={(event) => updateRow(row.rowId, "shortQty", event.target.value)} className={`${field} h-8 w-24 text-right font-mono`} /><span className="text-[10px] font-semibold text-slate-400">PCS</span></div></td>
                      <td className="px-3 py-2 text-center"><button type="button" onClick={() => setShortDetailRowId(row.rowId)} title={hasShortDetail ? row.shortDetail : "Add short detail"} className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${hasShortDetail ? "border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]" : row.shortQty > 0 ? "border-rose-400 bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400" : "border-[#E7E0D2] bg-white text-slate-500 hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-slate-400"}`}><List className="h-3.5 w-3.5" /></button></td>
                      <td className="px-3 py-2"><div className="flex items-center justify-end gap-1.5"><input type="number" min="0" max={Math.max(0, pending - row.shortQty)} step="any" value={row.returnQty} onChange={(event) => updateRow(row.rowId, "returnQty", event.target.value)} className={`${field} h-8 w-24 text-right font-mono`} /><span className="text-[10px] font-semibold text-slate-400">PCS</span></div></td>
                      <td className="px-3 py-2 text-center"><input type="checkbox" checked={row.stockIn} onChange={(event) => toggleStockIn(row.rowId, event.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-[#E8C16D] cursor-pointer" /></td>
                      <td className="px-3 py-2"><div className="flex items-center justify-end gap-1.5"><input type="number" min="0" max={row.returnQty} step="any" disabled={!row.stockIn} value={row.stockIn ? row.stockInQty : 0} onChange={(event) => updateRow(row.rowId, "stockInQty", event.target.value)} className={`${field} h-8 w-24 text-right font-mono disabled:opacity-45 disabled:cursor-not-allowed`} /><span className="text-[10px] font-semibold text-slate-400">PCS</span></div></td>
                    </tr>;
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-[11px] font-bold dark:border-white/[0.08] dark:bg-[#080B11] whitespace-nowrap">
                    <td className="px-3 py-3 text-center text-slate-700 dark:text-slate-300">Total. {rows.length}</td>
                    <td className="px-3 py-3" />
                    <td className="px-3 py-3 text-right font-mono"><span className="mr-1 font-sans text-slate-400 font-semibold">Sum.</span>{moneyQty(totalIssue)}</td>
                    <td className="px-3 py-3 text-right font-mono"><span className="mr-1 font-sans text-slate-400 font-semibold">Sum.</span>{moneyQty(totalPast)}</td>
                    <td className="px-3 py-3 text-right font-mono"><span className="mr-1 font-sans text-slate-400 font-semibold">Sum.</span>{moneyQty(totalPastShort)}</td>
                    <td className="px-3 py-3 text-right font-mono"><span className="mr-1 font-sans text-slate-400 font-semibold">Sum.</span>{moneyQty(totalPending)}</td>
                    <td className="px-3 py-3 text-right font-mono text-rose-600 dark:text-rose-400"><span className="mr-1 font-sans text-slate-400 font-semibold">Sum.</span>{moneyQty(totalShort)}</td>
                    <td className="px-3 py-3" />
                    <td className="px-3 py-3 text-right font-mono"><span className="mr-1 font-sans text-slate-400 font-semibold">Sum.</span>{moneyQty(totalReturn)}</td>
                    <td className="px-3 py-3" />
                    <td className="px-3 py-3 text-right font-mono"><span className="mr-1 font-sans text-slate-400 font-semibold">Sum.</span>{moneyQty(totalStockIn)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="mt-3.5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={openExpenseModal}
                className="flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer group"
              >
                <span className="group-hover:text-[#B88728] dark:group-hover:text-[#E8C16D] transition-colors">Additional Expense</span>
                <span className="inline-flex h-9 w-36 items-center justify-end rounded-full border border-[#E7E0D2] bg-white px-3.5 font-mono text-xs font-semibold text-[#0A0E1A] transition-colors group-hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white">
                  {totalAdditionalExpense > 0 ? moneyQty(totalAdditionalExpense) : "0"}
                </span>
              </button>
            </div>
          </section>

          <section className={`${panel} flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3`}>
            <label className="flex shrink-0 items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300"><span className="whitespace-nowrap">Prepared By.</span><input value={preparedBy} onChange={(event) => setPreparedBy(event.target.value)} className={`${field} w-44`} /></label>
            <label className="flex shrink-0 items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300"><span className="whitespace-nowrap">Checked By.</span><ThemeSelectDropdown value={checkedBy} onChange={setCheckedBy} options={userOptions} placeholder="Select..." searchable usePortal className="w-32 shrink-0" buttonClassName="h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" /></label>
            <button type="button" disabled={saving || loading} onClick={() => void save()} className="ml-auto inline-flex shrink-0 items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-md transition-all hover:bg-[#d4af5a] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"><Save className="h-4 w-4" />{saving ? (isEditing ? "Updating…" : "Saving…") : (isEditing ? "Update" : "Save")}</button>
          </section>
        </div>

        <div className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/10 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/60 ${drawerOpen ? "opacity-100 pointer-events-auto" : "pointer-events-none opacity-0"}`} onMouseDown={() => setDrawerOpen(false)} />
        <aside className={`absolute right-0 top-0 bottom-0 z-40 flex w-full max-w-lg sm:max-w-xl flex-col overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl transition-transform duration-300 ease-in-out dark:border-white/[0.08] dark:bg-[#0B0E14] ${drawerOpen ? "translate-x-0 pointer-events-auto" : "pointer-events-none translate-x-full"}`} aria-hidden={!drawerOpen}>
          <header className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
            <h2 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">Party Details</h2>
            <div className="flex items-center gap-2"><span className="whitespace-nowrap text-xs font-semibold text-slate-500 dark:text-slate-400">Worksite Type</span><ThemeSelectDropdown value={worksiteType} onChange={setWorksiteType} options={[{ value: "In House", label: "In House" }, { value: "Out Side", label: "Out Side" }]} usePortal className="w-32" buttonClassName="h-8 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" /><button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close party details" className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer"><X className="h-4 w-4" /></button></div>
          </header>
          <div className="flex-1 space-y-4 overflow-y-auto px-3 sm:px-6 pb-5 custom-scrollbar">
            <section className="space-y-3.5 rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] p-3 sm:p-4 dark:border-white/[0.08] dark:bg-[#121620]">
              <div className="flex items-center gap-2"><span className="whitespace-nowrap text-xs font-bold text-[#0A0E1A] dark:text-white">Select Master</span><ThemeSelectDropdown value={partyId} onChange={changeParty} options={partyOptions} placeholder="Select party..." searchable searchPlaceholder="Search party..." usePortal className="min-w-0 flex-1" buttonClassName="h-9 w-full justify-between rounded-xl sm:rounded-full border-[#E7E0D2] bg-white px-3 sm:px-4 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white" /><button type="button" onClick={() => { setLedgerTarget("party"); setLedgerModalOpen(true); }} title="Add party" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl sm:rounded-full border border-[#E7E0D2] bg-white text-[#B88728] hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-[#E8C16D] cursor-pointer"><UserPlus className="h-4 w-4" /></button></div>
              <div className="flex items-stretch gap-2.5"><div className="grid min-h-[92px] w-20 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]"><User className="h-6 w-6" /></div><div className="grid min-w-0 flex-1 grid-cols-2 gap-2 text-xs"><div className="rounded-xl border border-[#E7E0D2] bg-white px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#080B11]"><span className="text-[10px] text-slate-400">Name</span><p className="truncate font-bold">{selectedParty?.partyName || partyName || "—"}</p></div><div className="rounded-xl border border-[#E7E0D2] bg-white px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#080B11]"><span className="text-[10px] text-slate-400">Mobile</span><p className="truncate font-bold">{selectedParty?.mobile || "—"}</p></div><div className="col-span-2 rounded-xl border border-[#E7E0D2] bg-white px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#080B11]"><span className="text-[10px] text-slate-400">Address</span><p className="line-clamp-2 font-semibold">{selectedParty?.address || "—"}</p></div></div></div>
            </section>
            {partyId && <section className="space-y-2.5 rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] p-3 dark:border-white/[0.08] dark:bg-[#121620]"><div className="flex items-center gap-2"><label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input value={sourceSearch} onChange={(event) => setSourceSearch(event.target.value)} placeholder="Global search..." className="h-8 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11]" /></label><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#E7E0D2] bg-white text-slate-400 dark:border-white/[0.1] dark:bg-[#080B11]"><SlidersHorizontal className="h-3.5 w-3.5" /></span></div>
              <div className="overflow-hidden rounded-xl border border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"><div className="max-h-[45vh] overflow-auto custom-scrollbar"><table className="w-full min-w-[430px] border-collapse text-left text-xs"><thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#0F1626] dark:text-[#E8C16D]"><tr><th className="w-10 px-2.5 py-2.5 text-center">No.</th><th className="w-14 px-2 py-2.5 text-center">Select.</th><th className="px-2.5 py-2.5">Return No.</th><th className="px-2.5 py-2.5">Source.</th><th className="px-2.5 py-2.5 text-right">Pending PCS.</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">{loading ? <tr><td colSpan={5} className="py-8 text-center text-slate-400">Loading issues…</td></tr> : drawerSources.length === 0 ? <tr><td colSpan={5} className="py-10 text-center text-slate-400">No pending finishing issues</td></tr> : drawerSources.map((item, index) => { const selected = source?.id === item.id; const pending = item.pcsDetails.reduce((sum, detail) => sum + Number(detail.pendingQty || 0), 0); return <tr key={item.id} onClick={() => selectSource(item)} className={`cursor-pointer transition-colors ${selected ? "bg-[#FFF9EC] dark:bg-[#1A160E]" : "hover:bg-[#FFF9EC]/60 dark:hover:bg-white/[0.03]"}`}><td className="px-2.5 py-2.5 text-center text-slate-500">{index + 1}</td><td className="px-2 py-2.5 text-center"><span className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${selected ? "border-[#E8C16D] bg-[#E8C16D] text-[#0A0E1A]" : "border-[#E7E0D2] text-slate-400 dark:border-white/[0.2]"}`}>{selected && <Check className="h-3 w-3" />}</span></td><td className="px-2.5 py-2.5"><span className="font-semibold">{item.lotNo || "—"}</span><span className="mt-0.5 block text-[10px] text-slate-400">{item.fpiNo}</span></td><td className="px-2.5 py-2.5 text-slate-500 dark:text-slate-400">{item.processName || "Finishing"}</td><td className="px-2.5 py-2.5 text-right font-mono font-bold">{moneyQty(pending)}</td></tr>; })}</tbody></table></div></div>
              {source && <p className="text-[11px] text-slate-500 dark:text-slate-400">Selected issue: <span className="font-semibold text-[#0A0E1A] dark:text-white">{source.fpiNo}</span>. Its pending size quantities are loaded in Pcs Detail.</p>}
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
        if (ledgerTarget === "party") {
          setPartyId(formatted.id);
          setPartyName(formatted.partyName);
        }
        setLedgerModalOpen(false);
      }}
    />

    {expenseModalOpen && (
      <div className="fixed inset-0 z-[115] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onMouseDown={() => setExpenseModalOpen(false)}>
        <div
          className="w-full max-w-4xl rounded-2xl border border-[#E7E0D2] bg-white p-5 sm:p-6 shadow-2xl dark:border-white/[0.1] dark:bg-[#111318]"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white">Additional Expenses</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Manage additional expenses for this finishing return</p>
            </div>
            <button
              type="button"
              onClick={() => setExpenseModalOpen(false)}
              aria-label="Close additional expenses"
              className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#171A21] dark:text-slate-200 whitespace-nowrap">
                  <th className="w-12 px-3 py-2.5 text-center border-r border-[#F5E6BE]/70 dark:border-white/[0.06]">No.</th>
                  <th className="w-44 px-3 py-2.5 border-r border-[#F5E6BE]/70 dark:border-white/[0.06]">Particulars.</th>
                  <th className="px-3 py-2.5 border-r border-[#F5E6BE]/70 dark:border-white/[0.06]">
                    <div className="flex items-center gap-2">
                      <span>Service Provider Name</span>
                      <button
                        type="button"
                        onClick={() => { setLedgerTarget("expense"); setLedgerModalOpen(true); }}
                        title="Add service provider"
                        className="grid h-6 w-6 place-items-center rounded-md border border-[#E7E0D2] bg-white text-slate-600 hover:border-[#E8C16D] hover:text-[#B88728] dark:border-white/[0.14] dark:bg-[#0B0E14] dark:text-slate-300 dark:hover:text-[#E8C16D] cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                  <th className="w-36 px-3 py-2.5 border-r border-[#F5E6BE]/70 dark:border-white/[0.06]">LR No.</th>
                  <th className="w-36 px-3 py-2.5 border-r border-[#F5E6BE]/70 dark:border-white/[0.06]">Amount.</th>
                  <th className="w-20 px-3 py-2.5 text-center">Actions.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {expenseDraft.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                          <ClipboardList className="h-6 w-6" />
                        </span>
                        <span className="text-xs font-semibold">No data available</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  expenseDraft.map((item, index) => (
                    <tr key={item.id} className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]">
                      <td className="px-3 py-2 text-center font-mono text-slate-500 border-r border-slate-100 dark:border-white/[0.05]">{index + 1}</td>
                      <td className="px-2.5 py-2 border-r border-slate-100 dark:border-white/[0.05]">
                        <ThemeSelectDropdown
                          value={item.particular}
                          onChange={(value) => updateExpenseRow(item.id, { particular: value })}
                          options={particularOptions}
                          placeholder="Select Particular"
                          searchable
                          usePortal
                          className="w-full"
                          buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2.5 text-xs font-medium text-[#0A0E1A] dark:border-white/[0.12] dark:bg-[#0B0E14] dark:text-white"
                        />
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-100 dark:border-white/[0.05]">
                        <ThemeSelectDropdown
                          value={item.serviceProviderId || ""}
                          onChange={(value) => {
                            const matched = parties.find((p) => p.id === value);
                            updateExpenseRow(item.id, {
                              serviceProviderId: value || null,
                              serviceProviderName: matched?.partyName || "",
                            });
                          }}
                          options={providerOptions}
                          placeholder="Select Particular"
                          searchable
                          searchPlaceholder="Search provider..."
                          usePortal
                          className="w-full"
                          buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2.5 text-xs font-medium text-[#0A0E1A] dark:border-white/[0.12] dark:bg-[#0B0E14] dark:text-white"
                        />
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-100 dark:border-white/[0.05]">
                        <input
                          value={item.lrNo}
                          onChange={(event) => updateExpenseRow(item.id, { lrNo: event.target.value })}
                          placeholder="Challan No"
                          className="h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2.5 text-xs text-[#0A0E1A] outline-none placeholder:text-slate-400 focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#0B0E14] dark:text-white"
                        />
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-100 dark:border-white/[0.05]">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.amount || ""}
                          onChange={(event) => updateExpenseRow(item.id, { amount: Math.max(0, Number(event.target.value) || 0) })}
                          placeholder="Amount"
                          className="h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2.5 text-right font-mono text-xs text-[#0A0E1A] outline-none placeholder:text-slate-400 focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#0B0E14] dark:text-white"
                        />
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeExpenseRow(item.id)}
                          aria-label="Remove expense row"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={addExpenseRow}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E7E0D2] bg-slate-100 px-4 text-xs font-bold text-[#0A0E1A] hover:bg-slate-200 dark:border-white/[0.12] dark:bg-white dark:text-[#0A0E1A] dark:hover:bg-slate-200 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
            <button
              type="button"
              onClick={saveExpenseModal}
              className="inline-flex h-9 items-center justify-center rounded-xl bg-[#E8C16D] px-5 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    )}

    {activeShortDetailRow && (
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs" onMouseDown={() => setShortDetailRowId(null)}>
        <div className="w-full max-w-md rounded-2xl border border-[#E7E0D2] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#0F1626]" onMouseDown={(event) => event.stopPropagation()}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Short Detail — Size {activeShortDetailRow.size || "—"}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Short Qty: {plainQty(activeShortDetailRow.shortQty)} PCS</p>
            </div>
            <button type="button" onClick={() => setShortDetailRowId(null)} className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
          <textarea
            rows={3}
            autoFocus
            value={activeShortDetailRow.shortDetail || ""}
            onChange={(event) => updateRow(activeShortDetailRow.rowId, "shortDetail", event.target.value)}
            placeholder={activeShortDetailRow.shortQty > 0 ? "Enter short reason / detail (required)" : "Enter short detail notes..."}
            className="w-full resize-none rounded-xl border border-[#E7E0D2] bg-white px-3.5 py-2.5 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
          />
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setShortDetailRowId(null)} className="inline-flex h-9 items-center justify-center rounded-xl bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] cursor-pointer">Done</button>
          </div>
        </div>
      </div>
    )}

    {repairingModalOpen && (
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs" onMouseDown={() => setRepairingModalOpen(false)}>
        <div className="w-full max-w-md rounded-2xl border border-[#E7E0D2] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#0F1626]" onMouseDown={(event) => event.stopPropagation()}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Repairing By</h3>
            <button type="button" onClick={() => setRepairingModalOpen(false)} className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
          <label className="block space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Person / Repairer Name</span>
            <input
              autoFocus
              value={repairingBy}
              onChange={(event) => setRepairingBy(event.target.value)}
              placeholder="Enter repairing person name..."
              className={`${field} h-9 w-full`}
            />
          </label>
          <div className="mt-4 flex items-center justify-end gap-2">
            {repairingBy && (
              <button type="button" onClick={() => setRepairingBy("")} className="inline-flex h-9 items-center justify-center rounded-xl border border-[#E7E0D2] px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.05] cursor-pointer">Clear</button>
            )}
            <button type="button" onClick={() => setRepairingModalOpen(false)} className="inline-flex h-9 items-center justify-center rounded-xl bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] cursor-pointer">Done</button>
          </div>
        </div>
      </div>
    )}
  </DashboardLayout>;
}
