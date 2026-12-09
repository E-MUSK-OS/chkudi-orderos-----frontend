"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { PackagePlus } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import OpeningStockFilters, {
  OpeningStockColumnOption,
} from "./components/OpeningStockFilters";
import ProductOpeningStockTable, {
  ProductOpeningStockSortConfig,
} from "./components/ProductOpeningStockTable";
import ProductSetStockModal from "./components/ProductSetStockModal";
import { OpeningStockStaffUser } from "./types/openingStock.types";
import {
  ProductOpeningSizeDetail,
  ProductOpeningStockFiltersState,
  ProductOpeningStockItem,
} from "./types/productOpeningStock.types";
import { productOpeningStockService } from "./services/productOpeningStock.service";

const DEFAULT_COLUMNS: OpeningStockColumnOption[] = [
  { id: "no", label: "No.", visible: true },
  { id: "sku", label: "SKU.", visible: true },
  { id: "masterSkuName", label: "Master SKU & Name.", visible: true },
  { id: "categorySize", label: "Category & Size List.", visible: true },
  { id: "openingStock", label: "Opening Stock.", visible: true },
  { id: "openingRate", label: "Opening Rate.", visible: true },
  { id: "detail", label: "Detail.", visible: true },
];

export default function ProductOpeningStockPage() {
  const [items, setItems] = useState<ProductOpeningStockItem[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);
  const [marketplaces, setMarketplaces] = useState<string[]>([]);
  const [labels, setLabels] = useState<string[]>([]);
  const [companies, setCompanies] = useState<string[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [staffUsers, setStaffUsers] = useState<OpeningStockStaffUser[]>([]);
  const [checkedBy, setCheckedBy] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingModal, setSavingModal] = useState(false);

  const [columns, setColumns] = useState<OpeningStockColumnOption[]>(DEFAULT_COLUMNS);
  const [pinnedCols, setPinnedCols] = useState<
    Record<string, "left" | "right" | undefined>
  >({});
  const [sortConfig, setSortConfig] = useState<ProductOpeningStockSortConfig>({
    key: null,
    direction: null,
  });
  const [showSumRow, setShowSumRow] = useState(false);
  const [detailRow, setDetailRow] = useState<ProductOpeningStockItem | null>(null);

  const [filters, setFilters] = useState<ProductOpeningStockFiltersState>({
    mode: "pending",
    search: "",
    category: "All",
    page: 1,
    limit: 10,
  });

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await productOpeningStockService.getProductOpeningStocks(filters);
      setItems(res.data?.items || []);
      setTotal(res.data?.total || 0);
      if (Array.isArray(res.data?.categories)) setCategories(res.data.categories);
      if (Array.isArray(res.data?.marketplaces)) setMarketplaces(res.data.marketplaces);
      if (Array.isArray(res.data?.labels)) setLabels(res.data.labels);
      if (Array.isArray(res.data?.companies)) setCompanies(res.data.companies);
      if (Array.isArray(res.data?.brands)) setBrands(res.data.brands);
      if (Array.isArray(res.data?.staffUsers)) setStaffUsers(res.data.staffUsers);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load product opening stock");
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
        case "masterSkuName":
          va = `${a.masterSku || ""} ${a.productName || ""}`;
          vb = `${b.masterSku || ""} ${b.productName || ""}`;
          break;
        case "categorySize":
          va = `${a.category || ""} ${a.sizeList || ""}`;
          vb = `${b.category || ""} ${b.sizeList || ""}`;
          break;
        case "openingStock":
          va = Number(a.openingStock) || 0;
          vb = Number(b.openingStock) || 0;
          break;
        case "openingRate":
          va = Number(a.openingRate) || 0;
          vb = Number(b.openingRate) || 0;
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

  const handleSaveSetStock = async (payload: {
    marketplace: string;
    label: string;
    companyName: string;
    brandName: string;
    sizeDetails: ProductOpeningSizeDetail[];
  }) => {
    if (!detailRow) return;
    try {
      setSavingModal(true);
      const totalQty = payload.sizeDetails.reduce(
        (sum, d) => sum + (Number(d.receivedQty) || 0),
        0
      );
      const firstRate =
        payload.sizeDetails.find((d) => Number(d.rate) > 0)?.rate ??
        detailRow.openingRate ??
        0;

      const body: Partial<ProductOpeningStockItem> = {
        ...detailRow,
        ...payload,
        openingStock: totalQty,
        openingRate: Number(firstRate) || 0,
        checkedBy: checkedBy || detailRow.checkedBy || "",
      };

      if (filters.mode === "pending") {
        await productOpeningStockService.saveProductOpeningStock(body);
        toast.success(`Saved opening stock for ${detailRow.sku}`);
      } else {
        await productOpeningStockService.updateProductOpeningStock(detailRow.id, body);
        toast.success(`Updated opening stock for ${detailRow.sku}`);
      }
      setDetailRow(null);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save product opening stock");
    } finally {
      setSavingModal(false);
    }
  };

  const handleDeleteRow = async (row: ProductOpeningStockItem) => {
    try {
      await productOpeningStockService.deleteProductOpeningStock(row.id);
      toast.success(`Removed ${row.sku} from completed`);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete product opening stock");
    }
  };

  const staffOptions: ThemeSelectOption[] = useMemo(
    () =>
      staffUsers.map((u) => ({
        value: u.fullName || u.username,
        label: u.fullName || u.username,
      })),
    [staffUsers]
  );

  return (
    <DashboardLayout title="Set Opening Stock - Product">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full min-h-[calc(100dvh-135px)] xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <PackagePlus className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                    Set Opening Stock [ Product ]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Manage product opening stock
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#FEFAEE] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] self-start md:self-auto shrink-0">
                {(["pending", "completed"] as const).map((m) => {
                  const active = filters.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setFilters((prev) => ({ ...prev, mode: m, page: 1 }))
                      }
                      className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                        active
                          ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                          : "text-slate-600 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Filter Bar */}
        <div className="shrink-0">
          <OpeningStockFilters
          search={filters.search}
          onSearchChange={(v) =>
            setFilters((prev) => ({ ...prev, search: v, page: 1 }))
          }
          group={filters.category}
          onGroupChange={(v) =>
            setFilters((prev) => ({ ...prev, category: v, page: 1 }))
          }
          groups={categories}
          groupAllLabel="All Categories"
          groupPlaceholder="Select Category"
          columns={columns}
          onToggleColumn={(id) =>
            setColumns((prev) =>
              prev.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c))
            )
          }
          onShowAllColumns={() =>
            setColumns((prev) => prev.map((c) => ({ ...c, visible: true })))
          }
          hasActiveSorting={Boolean(sortConfig.key && sortConfig.direction)}
          onClearAllSorting={() => setSortConfig({ key: null, direction: null })}
          hasActivePinning={Object.values(pinnedCols).some(Boolean)}
          onResetAllPinning={() => setPinnedCols({})}
          showSumRow={showSumRow}
          onToggleSumRow={() => setShowSumRow((p) => !p)}
          onClearAllFilters={() => {
            setFilters((prev) => ({
              ...prev,
              search: "",
              category: "All",
              page: 1,
            }));
            setSortConfig({ key: null, direction: null });
            setPinnedCols({});
            setColumns(DEFAULT_COLUMNS);
          }}
        />
        </div>

        {/* Data Table */}
        <ProductOpeningStockTable
          mode={filters.mode}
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
          onOpenDetail={(row) => setDetailRow(row)}
          onDeleteRow={handleDeleteRow}
        />

        {/* Footer Card: Checked By */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap">
              Checked By
            </label>
            <div className="w-full sm:w-52">
              <ThemeSelectDropdown
                value={checkedBy}
                onChange={setCheckedBy}
                options={staffOptions}
                placeholder="Select ..."
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3.5 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                menuClassName="w-full min-w-[220px]"
                usePortal
              />
            </div>
          </div>
        </section>
      </div>

      {detailRow && (
        <ProductSetStockModal
          isOpen={Boolean(detailRow)}
          item={detailRow}
          marketplaces={marketplaces}
          labels={labels}
          companies={companies}
          brands={brands}
          saving={savingModal}
          onClose={() => setDetailRow(null)}
          onSave={handleSaveSetStock}
        />
      )}
    </DashboardLayout>
  );
}
