"use client";

import { useState, useRef, useEffect } from "react";
import {
  Download,
  RotateCcw,
  Search,
  Upload,
  ArrowRightLeft,
  X,
  Warehouse,
  Boxes,
  Columns3,
  Check,
  RefreshCw,
} from "lucide-react";
import type { MyntraInventoryToolMode } from "./MyntraInventoryToolsModal";

import type { InventoryFilters } from "../types/inventory.types";
import { useWarehouses } from "@/components/Dashboard/Warehouse/hooks/useWarehouse";
import ImportInventoryModal from "./ImportInventoryModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import CreateTransferModal from "../../Transfer/components/CreateTransferModal";
import { usePagePermissions } from "@/utils/pagePermissions";

import SearchBar from "@/components/ui/SearchBar";
const INVENTORY_COLUMNS = [
  { key: "product", label: "Product" },
  { key: "variantSku", label: "Variant SKU" },
  { key: "warehouse", label: "Warehouse" },
  { key: "available", label: "Available" },
  { key: "reserved", label: "Reserved" },
  { key: "incoming", label: "Incoming" },
  { key: "damaged", label: "Damaged" },
  { key: "reorder", label: "Reorder" },
  { key: "status", label: "Status" },
  { key: "myntra", label: "Myntra" },
  { key: "amazon", label: "Amazon" },
  { key: "flipkart", label: "Flipkart" },
  { key: "action", label: "Action" },
];

interface Props {
  filters: InventoryFilters;
  setFilters: React.Dispatch<React.SetStateAction<InventoryFilters>>;
  onRefresh: () => void;
  onExport: () => void;
  isExporting: boolean;
  visibleCols: Record<string, boolean>;
  setVisibleCols: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onMyntraAsyncSync?: () => void;
  isMyntraAsyncSyncing?: boolean;
  onOpenMyntraTool?: (mode: Exclude<MyntraInventoryToolMode, null>) => void;
}

const InventoryToolbar = ({
  filters,
  setFilters,
  onRefresh,
  onExport,
  isExporting,
  visibleCols,
  setVisibleCols,
  onMyntraAsyncSync,
  isMyntraAsyncSyncing,
  onOpenMyntraTool,
}: Props) => {
  const [importOpen, setImportOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [colsMenuOpen, setColsMenuOpen] = useState(false);
  const [myntraMenuOpen, setMyntraMenuOpen] = useState(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement)?.closest("[data-inv-cols]")) {
        setColsMenuOpen(false);
      }
      if (!(e.target as HTMLElement)?.closest("[data-inv-myntra]")) {
        setMyntraMenuOpen(false);
      }
    };
    if (colsMenuOpen || myntraMenuOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [colsMenuOpen, myntraMenuOpen]);
  const { canCreate } = usePagePermissions("inventory/product");
  const { data: warehouseResponse } = useWarehouses();

  const warehouseOptions = [
    {
      label: "All Warehouses",
      value: "",
    },
    ...(warehouseResponse?.data?.map((warehouse) => ({
      label: warehouse.warehouseName,
      value: warehouse.id,
    })) ?? []),
  ];

  const statusOptions = [
    {
      label: "All Status",
      value: "",
    },
    {
      label: "In Stock",
      value: "IN_STOCK",
    },
    {
      label: "Low Stock",
      value: "LOW_STOCK",
    },
    {
      label: "Out of Stock",
      value: "OUT_OF_STOCK",
    },
  ];

  const renderSearch = (className = "w-full transition-all") => (
    <div className={className}>
      <div className="group flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 sm:px-4 py-2 sm:py-2.5 shadow-xs transition-all hover:border-[#E8C16D] hover:bg-slate-50/50 focus-within:border-[#E8C16D] focus-within:ring-2 focus-within:ring-[#E8C16D]/30 focus-within:bg-white dark:border-white/[0.08] dark:bg-[#0B0F17] dark:hover:border-[#F5C451]/50 dark:focus-within:border-[#F5C451] dark:focus-within:ring-[#F5C451]/30 dark:focus-within:bg-[#0B0F17]">
        <div className="grid h-6 w-6 place-items-center rounded-md bg-[#FFF9EC] text-[#B88728] shrink-0 border border-[#E8C16D]/30 dark:bg-[#F5C451]/15 dark:text-[#F5C451] dark:border-[#F5C451]/30">
          <Search className="h-3.5 w-3.5" />
        </div>
        <input aria-label="Search Product / SKU"
          type="text"
          placeholder="Search Product / SKU..."
          value={filters.search ?? ""}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              page: 1,
              search: e.target.value,
            }))
          }
          className="w-full bg-transparent text-xs sm:text-sm font-semibold text-[#0A0E1A] placeholder:font-normal placeholder:text-slate-400 outline-none dark:text-white dark:placeholder:text-slate-500"
        />
        {filters.search && (
          <button
            type="button"
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                page: 1,
                search: "",
              }))
            }
            className="grid h-5 w-5 place-items-center rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer shrink-0 dark:text-slate-500 dark:hover:bg-red-500/15 dark:hover:text-red-400"
            title="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  const renderWarehouse = (className = "shrink-0", fullWidthMobile = false) => (
    <div className={className}>
      <ThemeSelectDropdown
        ariaLabel="Filter by Warehouse"
        value={filters.warehouseId ?? ""}
        onChange={(val) =>
          setFilters((prev) => ({
            ...prev,
            page: 1,
            warehouseId: val,
          }))
        }
        options={warehouseOptions}
        icon={<Warehouse className="h-3.5 w-3.5" />}
        className={fullWidthMobile ? "w-full sm:w-[175px]" : "w-[175px]"}
        buttonClassName="w-full justify-between"
      />
    </div>
  );

  const renderStatus = (className = "shrink-0", fullWidthMobile = false) => (
    <div className={className}>
      <ThemeSelectDropdown
        ariaLabel="Filter by Status"
        value={filters.status ?? ""}
        onChange={(val) =>
          setFilters((prev) => ({
            ...prev,
            page: 1,
            status: val,
          }))
        }
        options={statusOptions}
        icon={<Boxes className="h-3.5 w-3.5" />}
        className={fullWidthMobile ? "w-full sm:w-[175px]" : "w-[175px]"}
        buttonClassName="w-full justify-between"
      />
    </div>
  );

  const renderActions = (
    className = "flex items-center gap-1.5 sm:gap-2 shrink-0",
    responsive = false
  ) => (
    <div className={className}>
      {/* Top pair on <375px (Transfer + Import) */}
      <div
        className={
          responsive
            ? "grid grid-cols-2 min-[375px]:contents gap-2"
            : "contents"
        }
      >
        {/* Transfer Button */}
        <button
          type="button"
          onClick={() => setTransferOpen(true)}
          title="Transfer"
          className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 xl:px-3.5 py-2 sm:py-2.5 text-xs xl:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs cursor-pointer hover:border-[#E8C16D] hover:bg-slate-50 focus-within:border-[#E8C16D] active:scale-[0.98] shrink-0 dark:border-white/[0.08] dark:bg-[#0B0F17] dark:text-white dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] ${
            responsive ? "w-full min-[375px]:w-10 min-[425px]:w-auto md:flex-1 xl:flex-none min-[375px]:px-0 min-[425px]:px-2.5 md:px-3.5" : ""
          }`}
        >
          <div className="grid h-4.5 w-4.5 sm:h-5 sm:w-5 place-items-center rounded-md bg-[#FFF9EC] text-[#B88728] shrink-0 dark:bg-[#F5C451]/15 dark:text-[#F5C451]">
            <ArrowRightLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </div>
          <span className={responsive ? "inline min-[375px]:hidden min-[425px]:inline" : ""}>
            Transfer
          </span>
        </button>

        {/* Import Button */}
        {canCreate && (
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            title="Import"
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 xl:px-3.5 py-2 sm:py-2.5 text-xs xl:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs cursor-pointer hover:border-[#E8C16D] hover:bg-slate-50 focus-within:border-[#E8C16D] active:scale-[0.98] shrink-0 dark:border-white/[0.08] dark:bg-[#0B0F17] dark:text-white dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] ${
              responsive ? "w-full min-[375px]:w-10 min-[425px]:w-auto md:flex-1 xl:flex-none min-[375px]:px-0 min-[425px]:px-2.5 md:px-3.5" : ""
            }`}
          >
            <div className="grid h-4.5 w-4.5 sm:h-5 sm:w-5 place-items-center rounded-md bg-slate-100 text-slate-700 shrink-0 dark:bg-white/[0.06] dark:text-slate-300">
              <Upload className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </div>
            <span className={responsive ? "inline min-[375px]:hidden min-[425px]:inline" : ""}>
              Import
            </span>
          </button>
        )}
      </div>

      {/* Bottom pair on <375px (Export + Refresh) */}
      <div
        className={
          responsive
            ? "flex items-center gap-2 min-[375px]:contents"
            : "contents"
        }
      >
        {/* Export Button */}
        <button
          type="button"
          onClick={onExport}
          disabled={isExporting}
          className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] px-2.5 xl:px-3.5 py-2 sm:py-2.5 text-xs xl:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#FFF3D6] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer disabled:opacity-50 shrink-0 dark:border-[#F5C451]/50 dark:bg-[#F5C451]/15 dark:text-[#F5C451] dark:ring-[#F5C451]/20 dark:hover:bg-[#F5C451]/25 ${
            responsive ? "flex-1 xl:flex-none" : ""
          }`}
          title="Export inventory"
        >
          <div className="grid h-4.5 w-4.5 sm:h-5 sm:w-5 place-items-center rounded-md bg-[#FFF3D6] text-[#B88728] shrink-0 dark:bg-[#F5C451]/20 dark:text-[#F5C451]">
            <Download className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </div>
          <span>{isExporting ? "Exporting..." : "Export"}</span>
        </button>

        {/* Columns Dropdown (matching Production tables) */}
        <div className="relative shrink-0" data-inv-cols>
          <button
            type="button"
            onClick={() => setColsMenuOpen((o) => !o)}
            title="Columns"
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0B0F17] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer shadow-xs"
          >
            <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
            <span className="hidden sm:inline">Columns</span>
          </button>

          {colsMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-40">
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-[#E7E0D2]/60 dark:border-white/[0.06] mb-1">
                Toggle Columns
              </div>
              {INVENTORY_COLUMNS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setVisibleCols((prev) => ({
                      ...prev,
                      [key]: !prev[key],
                    }))
                  }
                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-medium text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  <span>{label}</span>
                  {visibleCols[key] !== false && (
                    <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  )}
                </button>
              ))}
              <div className="pt-1 mt-1 border-t border-[#E7E0D2]/60 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    const resetMap: Record<string, boolean> = {};
                    INVENTORY_COLUMNS.forEach((c) => {
                      resetMap[c.key] = true;
                    });
                    setVisibleCols(resetMap);
                  }}
                  className="w-full flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  Reset Columns
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Myntra API Tools Dropdown */}
        {onOpenMyntraTool && (
          <div className="relative shrink-0" data-inv-myntra>
            <button
              type="button"
              disabled={isMyntraAsyncSyncing}
              onClick={() => setMyntraMenuOpen((o) => !o)}
              title="Myntra Inventory APIs"
              className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-3 rounded-2xl border border-[#E8C16D]/60 dark:border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] cursor-pointer shadow-xs disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0 ${
                  isMyntraAsyncSyncing ? "animate-spin" : ""
                }`}
              />
              <span className="hidden sm:inline">Myntra API</span>
            </button>

            {myntraMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-40">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-[#E7E0D2]/60 dark:border-white/[0.06] mb-1">
                  Myntra Inventory APIs
                </div>
                {onMyntraAsyncSync && (
                  <button
                    type="button"
                    onClick={() => {
                      setMyntraMenuOpen(false);
                      onMyntraAsyncSync();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    Async Sync Visible Stock
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMyntraMenuOpen(false);
                    onOpenMyntraTool("discount");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  Discount Override
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMyntraMenuOpen(false);
                    onOpenMyntraTool("expiry");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  Update Expiry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMyntraMenuOpen(false);
                    onOpenMyntraTool("failureAck");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  Failure Inventory Callback
                </button>
                <div className="my-1 border-t border-[#E7E0D2]/60 dark:border-white/[0.06]" />
                <button
                  type="button"
                  onClick={() => {
                    setMyntraMenuOpen(false);
                    onOpenMyntraTool("upsertSku");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  Add / Update SKU
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMyntraMenuOpen(false);
                    onOpenMyntraTool("upsertWarehouse");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  Upsert Warehouse SKUs
                </button>
              </div>
            )}
          </div>
        )}

        {/* Refresh / Reset Button */}
        <button
          type="button"
          onClick={() => {
            setFilters((prev) => ({
              ...prev,
              page: 1,
              search: "",
              warehouseId: "",
              status: "",
            }));
            onRefresh();
          }}
          className="inline-flex items-center justify-center h-10 sm:h-11 w-10 rounded-2xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-700 transition-all shadow-xs active:scale-[0.98] cursor-pointer shrink-0 dark:border-white/[0.08] dark:bg-[#0B0F17] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
          title="Reset & Refresh Inventory"
        >
          <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="rounded-2xl border border-[#E7E0D2] bg-white p-3.5 sm:p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
        {/* Desktop View (xl: and above >= 1280px): Single Row */}
        <div className="hidden xl:flex xl:items-center xl:justify-between gap-3 sm:gap-4">
          {renderSearch("w-72 xl:w-80 2xl:w-96 transition-all")}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {renderWarehouse()}
            {renderStatus()}
            {renderActions("flex items-center gap-1.5 sm:gap-2.5 shrink-0")}
          </div>
        </div>

        {/* Mobile / Tablet / Laptop View (< xl, e.g. 1024px) */}
        <div className="xl:hidden space-y-2 sm:space-y-3">
          {/* Row 1: Search + Warehouse + Status */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 md:gap-3">
            {renderSearch("w-full md:flex-1 md:min-w-[200px]")}
            <div className="grid grid-cols-1 min-[375px]:grid-cols-2 md:flex items-center gap-2 md:gap-2.5 shrink-0">
              {renderWarehouse("w-full md:w-auto shrink-0", true)}
              {renderStatus("w-full md:w-auto shrink-0", true)}
            </div>
          </div>

          {/* Row 2: Action Buttons */}
          <div className="flex items-center justify-start w-full">
            {renderActions(
              "flex flex-col min-[375px]:flex-row items-stretch min-[375px]:items-center gap-2 md:gap-2.5 w-full xl:w-auto",
              true
            )}
          </div>
        </div>
      </div>

      <ImportInventoryModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
      />

      <CreateTransferModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
      />
    </>
  );
};

export default InventoryToolbar;
