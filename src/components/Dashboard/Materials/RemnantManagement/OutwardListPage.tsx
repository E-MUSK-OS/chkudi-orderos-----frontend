"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Calculator,
  Check,
  ChevronDown,
  Columns3,
  Eye,
  PinOff,
  Plus,
  RotateCw,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import SearchBar from "@/components/ui/SearchBar";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { OpeningStockColumnOption } from "../StockManagement/components/OpeningStockFilters";
import InwardTable, { InwardSortConfig } from "./components/InwardTable";
import {
  DeleteInwardModal,
  UpdateInwardQtyModal,
} from "./components/InwardModals";
import {
  RemnantInwardFiltersState,
  RemnantInwardRecord,
} from "./types/remnantManagement.types";
import { remnantManagementService } from "./services/remnantManagement.service";

const DEFAULT_COLUMNS: OpeningStockColumnOption[] = [
  { id: "no", label: "No.", visible: true },
  { id: "sku", label: "Material SKU.", visible: true },
  { id: "basketName", label: "Basket.", visible: true },
  { id: "basketGroup", label: "Basket group.", visible: true },
  { id: "source", label: "Source.", visible: true },
  { id: "refNo", label: "Ref. No.", visible: true },
  { id: "qty", label: "Qty.", visible: true },
  { id: "actions", label: "", visible: true },
];

const DEFAULT_SOURCES = [
  "Direct",
  "MRN",
  "MIN",
  "CPR",
  "CPRL",
  "STN",
  "RSTN",
  "Sales",
  "IHJWLR",
  "IHJWR",
];

export default function OutwardListPage() {
  const [items, setItems] = useState<RemnantInwardRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [sources, setSources] = useState<string[]>(DEFAULT_SOURCES);
  const [loading, setLoading] = useState(true);

  const [columns, setColumns] = useState<OpeningStockColumnOption[]>(DEFAULT_COLUMNS);
  const [pinnedCols, setPinnedCols] = useState<
    Record<string, "left" | "right" | undefined>
  >({});
  const [sortConfig, setSortConfig] = useState<InwardSortConfig>({
    key: null,
    direction: null,
  });
  const [showSumRow, setShowSumRow] = useState(false);

  const [editRow, setEditRow] = useState<RemnantInwardRecord | null>(null);
  const [deleteRow, setDeleteRow] = useState<RemnantInwardRecord | null>(null);
  const [modalSaving, setModalSaving] = useState(false);

  const [columnsOpen, setColumnsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  const [filters, setFilters] = useState<RemnantInwardFiltersState>({
    search: "",
    source: "All",
    page: 1,
    limit: 10,
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) {
        setColumnsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await remnantManagementService.getOutwards(filters);
      setItems(res.data?.items || []);
      setTotal(res.data?.total || 0);
      if (Array.isArray(res.data?.sources) && res.data.sources.length > 0) {
        setSources(res.data.sources);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load remnant outward entries");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const sortedItems = useMemo(() => {
    if (!sortConfig.key || !sortConfig.direction) return items;
    const dir = sortConfig.direction === "asc" ? 1 : -1;
    const key = sortConfig.key;
    return [...items].sort((a, b) => {
      let va: string | number = "";
      let vb: string | number = "";
      switch (key) {
        case "sku":
          va = a.sku || "";
          vb = b.sku || "";
          break;
        case "basketName":
          va = a.basketName || "";
          vb = b.basketName || "";
          break;
        case "basketGroup":
          va = a.basketGroup || "";
          vb = b.basketGroup || "";
          break;
        case "source":
          va = a.source || "";
          vb = b.source || "";
          break;
        case "refNo":
          va = a.refNo || "";
          vb = b.refNo || "";
          break;
        case "qty":
          va = Number(a.qty) || 0;
          vb = Number(b.qty) || 0;
          break;
        default:
          return 0;
      }
      if (typeof va === "number" && typeof vb === "number") {
        return (va - vb) * dir;
      }
      return String(va).localeCompare(String(vb)) * dir;
    });
  }, [items, sortConfig]);

  const handleToggleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: null, direction: null };
    });
  };

  const handleSaveQty = async (id: string, qty: number) => {
    try {
      setModalSaving(true);
      await remnantManagementService.updateOutwardQty(id, qty);
      toast.success("Outward quantity updated");
      setEditRow(null);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update quantity");
    } finally {
      setModalSaving(false);
    }
  };

  const handleConfirmDelete = async (row: RemnantInwardRecord) => {
    try {
      setModalSaving(true);
      await remnantManagementService.deleteOutward(row.id);
      toast.success(`Deleted outward entry for ${row.sku}`);
      setDeleteRow(null);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete entry");
    } finally {
      setModalSaving(false);
    }
  };

  const hasActiveFilters = Boolean(
    filters.search.trim() || filters.source !== "All"
  );
  const hasHiddenColumns = columns.some((c) => !c.visible);
  const hasActiveSorting = Boolean(sortConfig.key && sortConfig.direction);
  const hasActivePinning = Object.values(pinnedCols).some(Boolean);
  const hasResettable =
    hasActiveFilters || hasActiveSorting || hasActivePinning || hasHiddenColumns;

  return (
    <DashboardLayout title="Remnant Management - Outward">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full min-h-[calc(100dvh-135px)] xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0">
          <section className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <ShoppingBasket className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                    Outward [ Basket ]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Basket Management - Outward
                  </p>
                </div>
              </div>

              <Link
                href="/dashboard/inventory/material/remnant-management/outward/create"
                className="w-full sm:w-auto inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Create</span>
              </Link>
            </div>
          </section>
        </div>

        {/* Filter Bar */}
        <div className="relative shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
          <SearchBar
            name="remnant-outward-global-search"
            value={filters.search}
            onChange={(val) =>
              setFilters((p) => ({ ...p, search: val, page: 1 }))
            }
            placeholder="Global search..."
            ariaLabel="Global search"
            className="w-full md:w-52 lg:w-72 min-w-0 flex-initial"
          />

          <div className="flex flex-col min-[375px]:flex-row min-[375px]:items-center gap-2 w-full md:flex-1 min-w-0">
            <div className="w-full min-[375px]:flex-1 md:flex-none md:w-36 lg:w-40 min-w-0">
              <ThemeSelectDropdown
                value={filters.source}
                onChange={(v) =>
                  setFilters((p) => ({ ...p, source: v, page: 1 }))
                }
                options={[
                  { value: "All", label: "All Sources" },
                  ...sources.map((s) => ({ value: s, label: s })),
                ]}
                placeholder="Source"
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>

            <div className="grid grid-cols-2 min-[375px]:flex items-center gap-2 shrink-0 md:ml-auto">
              <div ref={columnsRef} className="static sm:relative w-full min-[375px]:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setColumnsOpen((o) => !o);
                    setSettingsOpen(false);
                  }}
                  title="Columns"
                  className="w-full min-[375px]:w-10 min-[425px]:w-auto inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 min-[425px]:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FEFAEE] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  <Columns3 className="h-4 w-4 min-[425px]:h-3.5 min-[425px]:w-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                  <span className="inline min-[375px]:hidden min-[425px]:inline">Columns</span>
                  <ChevronDown className="hidden min-[425px]:block h-3.5 w-3.5 opacity-60" />
                </button>

              {columnsOpen && (
                <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-2 shadow-xl z-40 space-y-1">
                  <div className="flex items-center justify-between px-2 py-1 border-b border-[#F0EAE0] dark:border-white/[0.08]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Visible Columns
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setColumns((p) => p.map((c) => ({ ...c, visible: true })))
                      }
                      className="text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="h-3 w-3" /> All
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-0.5 pt-1">
                    {columns
                      .filter((c) => c.id !== "no" && c.id !== "actions")
                      .map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() =>
                            setColumns((prev) =>
                              prev.map((c) =>
                                c.id === col.id ? { ...c, visible: !c.visible } : c
                              )
                            )
                          }
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <span>{col.label}</span>
                          {col.visible && (
                            <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                          )}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>

            <div ref={settingsRef} className="static sm:relative w-full min-[375px]:w-auto">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((o) => !o);
                  setColumnsOpen(false);
                }}
                className="relative w-full min-[375px]:w-10 sm:min-[375px]:w-11 inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-3 min-[375px]:px-0 rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] transition-colors shadow-xs cursor-pointer"
                title="Table Options"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451] shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
                {(hasActiveSorting || hasActivePinning || showSumRow || hasResettable) && (
                  <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#B88728] dark:bg-[#E8C16D]" />
                )}
              </button>

              {settingsOpen && (
                <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-xl dark:shadow-black/50 p-1.5 z-50">
                  {[
                    {
                      key: "sort",
                      active: hasActiveSorting,
                      disabled: !hasActiveSorting,
                      icon: (
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                      ),
                      label: "Clear Sorting",
                      onClick: () => {
                        setSortConfig({ key: null, direction: null });
                        setSettingsOpen(false);
                      },
                    },
                    {
                      key: "pin",
                      active: hasActivePinning,
                      disabled: !hasActivePinning,
                      icon: (
                        <PinOff className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                      ),
                      label: "Clear Pinning",
                      onClick: () => {
                        setPinnedCols({});
                        setSettingsOpen(false);
                      },
                    },
                    {
                      key: "reset",
                      active: hasResettable,
                      disabled: !hasResettable,
                      icon: (
                        <RotateCw className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                      ),
                      label: "Reset Filters",
                      onClick: () => {
                        setFilters((p) => ({
                          ...p,
                          search: "",
                          source: "All",
                          page: 1,
                        }));
                        setSortConfig({ key: null, direction: null });
                        setPinnedCols({});
                        setColumns(DEFAULT_COLUMNS);
                        setSettingsOpen(false);
                      },
                    },
                    {
                      key: "summary",
                      active: showSumRow,
                      alwaysEnabled: true,
                      disabled: false,
                      icon: (
                        <Calculator className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                      ),
                      label: showSumRow ? "Hide Summary Row" : "Show Summary Row",
                      onClick: () => {
                        setShowSumRow((p) => !p);
                        setSettingsOpen(false);
                      },
                    },
                  ]
                    .sort((a, b) => {
                      const rank = (item: { key: string; active: boolean }) =>
                        item.key === "summary" ? 2 : item.active ? 0 : 1;
                      return rank(a) - rank(b);
                    })
                    .map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        disabled={item.disabled}
                        onClick={item.onClick}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                      >
                        {item.icon}
                        {item.label}
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
          </div>
        </div>

        {/* Data Table */}
        <InwardTable
          items={sortedItems}
          loading={loading}
          columns={columns}
          showSumRow={showSumRow}
          sortConfig={sortConfig}
          onSortChange={(key, direction) => setSortConfig({ key, direction })}
          onToggleSort={handleToggleSort}
          pinnedCols={pinnedCols}
          onPinColumn={(key, side) =>
            setPinnedCols((prev) => ({ ...prev, [key]: side }))
          }
          onHideColumn={(key) =>
            setColumns((prev) =>
              prev.map((c) => (c.id === key ? { ...c, visible: false } : c))
            )
          }
          page={filters.page}
          limit={filters.limit}
          total={total}
          onPageChange={(p) => setFilters((prev) => ({ ...prev, page: p }))}
          onLimitChange={(l) =>
            setFilters((prev) => ({ ...prev, limit: l, page: 1 }))
          }
          onEditRow={(row) => setEditRow(row)}
          onRequestDelete={(row) => setDeleteRow(row)}
        />
      </div>

      {editRow && (
        <UpdateInwardQtyModal
          row={editRow}
          title="Update Outward Qty"
          saving={modalSaving}
          onClose={() => setEditRow(null)}
          onSave={handleSaveQty}
        />
      )}

      {deleteRow && (
        <DeleteInwardModal
          row={deleteRow}
          title="Delete Outward Entry"
          description="Are you sure you want to delete this remnant outward record?"
          deleting={modalSaving}
          onClose={() => setDeleteRow(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </DashboardLayout>
  );
}
