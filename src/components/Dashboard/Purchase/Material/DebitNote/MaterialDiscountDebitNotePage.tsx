"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileMinus2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { materialOrderService } from "../Order/services/materialOrder.service";
import MaterialDebitNoteFilters, {
  MaterialDebitNoteColumnOption,
} from "./components/MaterialDebitNoteFilters";
import MaterialDebitNoteTable from "./components/MaterialDebitNoteTable";
import { MaterialPurchaseDebitNote } from "./types/materialDebitNote.types";
import { materialDebitNoteService } from "./services/materialDebitNote.service";

export default function MaterialDiscountDebitNotePage() {
  const router = useRouter();
  const [debitNotes, setDebitNotes] = useState<MaterialPurchaseDebitNote[]>([]);
  const [loading, setLoading] = useState(true);

  const [total, setTotal] = useState(0);
  const [sumTotalQty, setSumTotalQty] = useState(0);
  const [sumNetAmount, setSumNetAmount] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [showSumRow, setShowSumRow] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [supplier, setSupplier] = useState("");
  const [debitNoteNo, setDebitNoteNo] = useState("");
  const [invoiceType, setInvoiceType] = useState("");
  const [material, setMaterial] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");

  const [materialOptions, setMaterialOptions] = useState<ThemeSelectOption[]>([]);

  const [columns, setColumns] = useState<MaterialDebitNoteColumnOption[]>([
    { id: "no", label: "No.", visible: true },
    { id: "checkbox", label: "Checkbox", visible: true },
    { id: "debitNoteNo", label: "DDN No.", visible: true },
    { id: "date", label: "Date.", visible: true },
    { id: "partyName", label: "Party Name.", visible: true },
    { id: "qty", label: "Quantity.", visible: true },
    { id: "netAmount", label: "Net Amount.", visible: true },
    { id: "invoiceType", label: "Invoice Type.", visible: true },
    { id: "preparedBy", label: "Prepared By.", visible: true },
  ]);

  useEffect(() => {
    materialOrderService
      .getMaterials()
      .then((list) => {
        const opts: ThemeSelectOption[] = list.map((m) => ({
          value: m.sku || m.masterSku || m.materialName,
          label: m.materialName || m.sku || m.masterSku,
        }));
        setMaterialOptions(opts);
      })
      .catch(() => {});
  }, []);

  const fetchDebitNotes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await materialDebitNoteService.getDebitNotes({
        search,
        supplier,
        debitNoteNo,
        debitNoteType: "Discount",
        invoiceType,
        material,
        startDate,
        endDate,
        page,
        limit,
      });
      if (res?.data) {
        setDebitNotes(res.data.debitNotes || []);
        setTotal(res.data.total || 0);
        setSumTotalQty(res.data.sumTotalQty || 0);
        setSumNetAmount(res.data.sumNetAmount || 0);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load discount debit notes");
    } finally {
      setLoading(false);
    }
  }, [
    search,
    supplier,
    debitNoteNo,
    invoiceType,
    material,
    startDate,
    endDate,
    page,
    limit,
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchDebitNotes();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchDebitNotes]);

  const handleToggleColumn = (colId: string) => {
    setColumns((prev) =>
      prev.map((c) => (c.id === colId ? { ...c, visible: !c.visible } : c))
    );
  };

  const handleClearFilters = () => {
    setSupplier("");
    setDebitNoteNo("");
    setInvoiceType("");
    setMaterial("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setPage(1);
  };

  const handleDelete = async (dn: MaterialPurchaseDebitNote) => {
    if (!window.confirm(`Delete Discount Debit Note "${dn.debitNoteNo}"?`)) return;
    try {
      await materialDebitNoteService.deleteDebitNote(dn.id);
      toast.success("Discount Debit Note deleted.");
      setSelectedIds((prev) => prev.filter((id) => id !== dn.id));
      fetchDebitNotes();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete discount debit note");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected discount debit note(s)?`))
      return;
    try {
      await Promise.all(
        selectedIds.map((id) => materialDebitNoteService.deleteDebitNote(id))
      );
      toast.success(`${selectedIds.length} discount debit note(s) deleted.`);
      setSelectedIds([]);
      fetchDebitNotes();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete selected discount debit notes");
    }
  };

  const handleExport = async (idsToExport?: string[]) => {
    try {
      await materialDebitNoteService.exportExcel({
        ids: idsToExport && idsToExport.length > 0 ? idsToExport : undefined,
        search,
        supplier,
        debitNoteNo,
        debitNoteType: "Discount",
        invoiceType,
        material,
        startDate,
        endDate,
      });
      toast.success("Exported Discount Debit Notes to Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Excel");
    }
  };

  const headerSubtitle = useMemo(() => {
    return "Manage Purchase Material & Service discount debit Note";
  }, []);

  return (
    <DashboardLayout title="Discount Debit Note [ Material & Service ]">
      <div className="space-y-4">
        {/* Header Card */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 md:flex-1">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
              <FileMinus2 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                Discount Debit Note [ Material &amp; Service ]
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {headerSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:flex md:flex-wrap items-center gap-2 w-full md:w-auto shrink-0 whitespace-nowrap md:ml-auto">
            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl text-xs font-semibold border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete ({selectedIds.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport(selectedIds)}
                  className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl text-xs font-semibold border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download ({selectedIds.length})</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handleExport()}
              className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 h-10 sm:h-11 px-3.5 sm:px-4 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Download</span>
            </button>

            <button
              type="button"
              onClick={() => router.push("/dashboard/purchase/material/debit-note/discount/new")}
              className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 h-10 sm:h-11 px-3.5 sm:px-4 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Create</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <MaterialDebitNoteFilters
          supplier={supplier}
          onSupplierChange={(v) => {
            setSupplier(v);
            setPage(1);
          }}
          debitNoteNo={debitNoteNo}
          onDebitNoteNoChange={(v) => {
            setDebitNoteNo(v);
            setPage(1);
          }}
          invoiceType={invoiceType}
          onInvoiceTypeChange={(v) => {
            setInvoiceType(v);
            setPage(1);
          }}
          material={material}
          onMaterialChange={(v) => {
            setMaterial(v);
            setPage(1);
          }}
          materialOptions={materialOptions}
          startDate={startDate}
          endDate={endDate}
          onDateRangeChange={(s, e) => {
            setStartDate(s);
            setEndDate(e);
            setPage(1);
          }}
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          columns={columns}
          onToggleColumn={handleToggleColumn}
          onClearFilters={handleClearFilters}
          onToggleAggregations={() => setShowSumRow((p) => !p)}
          isDiscount={true}
        />

        {/* Table */}
        <MaterialDebitNoteTable
          debitNotes={debitNotes}
          loading={loading}
          columns={columns}
          showSumRow={showSumRow}
          page={page}
          limit={limit}
          total={total}
          sumTotalQty={sumTotalQty}
          sumNetAmount={sumNetAmount}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onPageChange={setPage}
          onLimitChange={(l) => {
            setLimit(l);
            setPage(1);
          }}
          onView={(dn) => {
            router.push(`/dashboard/purchase/material/debit-note/discount/view/${dn.id}`);
          }}
          onEdit={(dn) => {
            router.push(`/dashboard/purchase/material/debit-note/discount/${dn.id}/edit`);
          }}
          onDelete={handleDelete}
          isDiscount={true}
        />
      </div>
    </DashboardLayout>
  );
}
