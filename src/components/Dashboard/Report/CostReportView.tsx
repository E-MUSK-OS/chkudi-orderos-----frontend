"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  FileText,
  Filter,
  Loader2,
  Package,
  Printer,
  RotateCcw,  
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import {
  CostFilterOption,
  CostReportItem,
  CostReportResponse,
  productionCostReportService,
} from "./services/productionCostReport.service";

export type CostReportMode = "lot" | "sku" | "set-sku";

interface CostReportViewProps {
  mode: CostReportMode;
}

const MODE_META: Record<
  CostReportMode,
  {
    title: string;
    subtitle: string;
    buttonLabel: string;
    modalTitle: string;
    modalSubtitle: string;
    emptyTitle: string;
    emptySubtitle: string;
    colLabel: string;
    itemNoun: string;
  }
> = {
  lot: {
    title: "Cost Report [ Lot Wise ]",
    subtitle: "Includes department wise fabrics, trim, process and short pcs. costs.",
    buttonLabel: "Select Lots",
    modalTitle: "Select Production Lots",
    modalSubtitle: "Filter by SKU to auto-select matching lots, or pick lots one by one.",
    emptyTitle: "No lots selected",
    emptySubtitle: "Select production lots to view cost summary and analysis",
    colLabel: "Lot No",
    itemNoun: "lots",
  },
  sku: {
    title: "Cost Report [ SKU Wise ]",
    subtitle: "Includes department wise fabrics, trim, process and short pcs. costs.",
    buttonLabel: "Select Lots",
    modalTitle: "Select Production Lots",
    modalSubtitle: "Select a SKU to pick its latest lots, then untick the ones you do not want.",
    emptyTitle: "No lots selected",
    emptySubtitle: "Select production lots to view SKU wise cost",
    colLabel: "Lot No",
    itemNoun: "lots",
  },
  "set-sku": {
    title: "Cost Report [ Set SKU Wise ]",
    subtitle: "Includes department wise fabrics, trim, process and short pcs. costs.",
    buttonLabel: "Select Lots",
    modalTitle: "Select Production Lots",
    modalSubtitle: "Select a set to pick its latest batches. Ticking or unticking a lot applies to its whole batch.",
    emptyTitle: "No lots selected",
    emptySubtitle: "Select production lots to view set wise cost",
    colLabel: "Set SKU",
    itemNoun: "lots",
  },
};

function fmtRs(val: number): string {
  return `₹ ${Number(val || 0).toFixed(2)}`;
}

function renderDeptCostCell(val: number, compareRef?: number) {
  if (!val || val <= 0) {
    return <span className="text-slate-400">-</span>;
  }
  if (compareRef && compareRef > 0) {
    if (val > compareRef * 1.05) {
      return (
        <span className="inline-flex items-center gap-0.5 font-mono font-bold text-rose-500">
          <ArrowUp className="w-3 h-3" />
          {fmtRs(val)}
        </span>
      );
    }
    if (val < compareRef * 0.95) {
      return (
        <span className="inline-flex items-center gap-0.5 font-mono font-bold text-emerald-500">
          <ArrowDown className="w-3 h-3" />
          {fmtRs(val)}
        </span>
      );
    }
  }
  return <span className="font-mono text-[#0A0E1A] dark:text-slate-200">{fmtRs(val)}</span>;
}

export default function CostReportView({ mode }: CostReportViewProps) {
  const meta = MODE_META[mode];

  const [options, setOptions] = useState<CostFilterOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedMasterSku, setSelectedMasterSku] = useState("");
  const [selectedProductSku, setSelectedProductSku] = useState("");
  const [openDropdown, setOpenDropdown] = useState<"master" | "product" | "lot" | null>(null);
  const [dropdownSearch, setDropdownSearch] = useState("");
  const [draftSelected, setDraftSelected] = useState<string[]>([]);
  const [appliedSelected, setAppliedSelected] = useState<string[]>([]);
  const [appliedMasterSku, setAppliedMasterSku] = useState("");
  const [appliedProductSku, setAppliedProductSku] = useState("");
  const [latestLotsLimit, setLatestLotsLimit] = useState<number>(5);
  const [appliedLatestLotsLimit, setAppliedLatestLotsLimit] = useState<number>(5);

  const [activeViewTab, setActiveViewTab] = useState<"summary" | "detail">("summary");
  const [sourceFilter, setSourceFilter] = useState<"In House" | "Purchase" | "Job Work">("In House");

  const [report, setReport] = useState<CostReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const [focusedItemKey, setFocusedItemKey] = useState<string | null>(null);
  const [focusedDeptTab, setFocusedDeptTab] = useState<
    "Cutting" | "Stitching" | "Finishing" | "Other" | "Summary"
  >("Cutting");
  const [hoveredDonutIdx, setHoveredDonutIdx] = useState<number>(0);
  const [openAccordionKey, setOpenAccordionKey] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const [deptModal, setDeptModal] = useState<{ item: CostReportItem; dept: string } | null>(null);
  const [deptModalExpanded, setDeptModalExpanded] = useState<Record<string, boolean>>({});
  const [deptModalDetailOpen, setDeptModalDetailOpen] = useState(false);
  const [deptModalAccKey, setDeptModalAccKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingOptions(true);
    productionCostReportService
      .getOptions()
      .then((res) => {
        if (!active) return;
        if (mode === "lot" || mode === "sku") setOptions(res.lots || []);
        else setOptions(res.setLots || []);
      })
      .catch(() => {
        if (active) toast.error("Failed to load filter options.");
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  const fetchReport = useCallback(
    async (keys: string[]) => {
      if (keys.length === 0) {
        setReport(null);
        return;
      }
      setLoadingReport(true);
      try {
        const res =
          mode === "lot"
            ? await productionCostReportService.getLotWise(keys)
            : mode === "sku"
            ? await productionCostReportService.getSkuWise([], keys)
            : await productionCostReportService.getSetSkuWise([], keys);
        setReport(res);
      } catch {
        toast.error("Failed to load cost report.");
      } finally {
        setLoadingReport(false);
      }
    },
    [mode]
  );

  const masterSkuOptions = useMemo(() => {
    const set = new Set<string>();
    options.forEach((o) => {
      if (o.masterSku) set.add(o.masterSku);
    });
    return Array.from(set).sort();
  }, [options]);

  const productSkuOptions = useMemo(() => {
    const set = new Set<string>();
    options.forEach((o) => {
      if (selectedMasterSku && o.masterSku !== selectedMasterSku) return;
      const sku =
        mode === "set-sku"
          ? o.setSku
          : mode === "lot" || mode === "sku"
          ? o.subLabel
          : o.value;
      if (sku) set.add(sku);
    });
    return Array.from(set).sort();
  }, [options, selectedMasterSku, mode]);

  const computeSkuLatestLots = useCallback(
    (master: string, product: string, limit: number) => {
      if (!master && !product) return [];
      const matching = options
        .filter((o) => {
          if (master && o.masterSku !== master) return false;
          if (product && o.subLabel !== product) return false;
          return true;
        })
        .sort((a, b) => b.label.localeCompare(a.label));

      const countsBySku = new Map<string, number>();
      const picked: CostFilterOption[] = [];
      for (const item of matching) {
        const skuKey = item.subLabel || item.value;
        const c = countsBySku.get(skuKey) || 0;
        if (c < limit) {
          picked.push(item);
          countsBySku.set(skuKey, c + 1);
        }
      }
      return picked;
    },
    [options]
  );

  const computeSetLatestBatches = useCallback(
    (master: string, setSku: string, limit: number) => {
      if (!master && !setSku) return [];
      const matching = options.filter((o) => {
        if (master && o.masterSku !== master) return false;
        if (setSku && o.setSku !== setSku) return false;
        return true;
      });
      const batchesBySet = new Map<string, Set<number>>();
      const picked: CostFilterOption[] = [];
      for (const item of matching) {
        const sKey = item.setSku || item.masterSku || "";
        const bIdx = item.batchIndex ?? 0;
        if (!batchesBySet.has(sKey)) batchesBySet.set(sKey, new Set());
        const bSet = batchesBySet.get(sKey)!;
        if (!bSet.has(bIdx)) {
          if (bSet.size >= limit) continue;
          bSet.add(bIdx);
        }
        picked.push(item);
      }
      return picked;
    },
    [options]
  );

  const visibleRows = useMemo(() => {
    if (mode === "sku") {
      return computeSkuLatestLots(selectedMasterSku, selectedProductSku, latestLotsLimit);
    }
    if (mode === "set-sku") {
      return computeSetLatestBatches(selectedMasterSku, selectedProductSku, latestLotsLimit);
    }
    return options.filter((o) => {
      if (selectedMasterSku && o.masterSku !== selectedMasterSku) return false;
      const pSku = mode === "lot" ? o.subLabel : o.value;
      if (selectedProductSku && pSku !== selectedProductSku) return false;
      return true;
    });
  }, [
    options,
    selectedMasterSku,
    selectedProductSku,
    mode,
    computeSkuLatestLots,
    computeSetLatestBatches,
    latestLotsLimit,
  ]);

  const openPicker = () => {
    setDraftSelected(appliedSelected);
    setSelectedMasterSku(appliedMasterSku);
    setSelectedProductSku(appliedProductSku);
    setLatestLotsLimit(appliedLatestLotsLimit);
    setOpenDropdown(null);
    setDropdownSearch("");
    setPickerOpen(true);
  };

  const applySkuFilterAndAutoSelect = (master: string, product: string, limitOverride?: number) => {
    setSelectedMasterSku(master);
    setSelectedProductSku(product);
    if (!master && !product) {
      setDraftSelected([]);
      return;
    }
    if (mode === "sku") {
      const lim = limitOverride ?? latestLotsLimit;
      setDraftSelected(computeSkuLatestLots(master, product, lim).map((o) => o.value));
      return;
    }
    if (mode === "set-sku") {
      const lim = limitOverride ?? latestLotsLimit;
      setDraftSelected(computeSetLatestBatches(master, product, lim).map((o) => o.value));
      return;
    }
    const matching = options
      .filter((o) => {
        if (master && o.masterSku !== master) return false;
        const pSku = mode === "lot" ? o.subLabel : o.value;
        if (product && pSku !== product) return false;
        return true;
      })
      .map((o) => o.value);
    setDraftSelected(matching);
  };

  const toggleDraft = (val: string) => {
    if (mode === "set-sku") {
      const target = options.find((o) => o.value === val);
      const batchKey = target?.batchKey;
      const groupVals = batchKey
        ? options.filter((o) => o.batchKey === batchKey).map((o) => o.value)
        : [val];
      setDraftSelected((prev) => {
        const isChecked = prev.includes(val);
        if (isChecked) {
          return prev.filter((x) => !groupVals.includes(x));
        }
        return Array.from(new Set([...prev, ...groupVals]));
      });
      return;
    }
    setDraftSelected((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
    );
  };

  const toggleSelectAllVisible = () => {
    const vals = visibleRows.map((o) => o.value);
    const allSelected = vals.length > 0 && vals.every((v) => draftSelected.includes(v));
    if (allSelected) {
      setDraftSelected((prev) => prev.filter((v) => !vals.includes(v)));
    } else {
      setDraftSelected((prev) => Array.from(new Set([...prev, ...vals])));
    }
  };

  const handleShowCost = () => {
    setAppliedSelected(draftSelected);
    setAppliedMasterSku(selectedMasterSku);
    setAppliedProductSku(selectedProductSku);
    setAppliedLatestLotsLimit(latestLotsLimit);
    setPickerOpen(false);
    setOpenDropdown(null);
    fetchReport(draftSelected);
  };

  const sourceCounts = useMemo(() => {
    const items = report?.items || [];
    return {
      "In House": items.filter((i) => (i.worksiteType || "In House") === "In House").length,
      Purchase: items.filter((i) => i.worksiteType === "Purchase").length,
      "Job Work": items.filter((i) => i.worksiteType === "Job Work").length,
    };
  }, [report]);

  const displayedItems = useMemo(() => {
    const items = report?.items || [];
    if (activeViewTab === "detail") return items;
    const filtered = items.filter((i) => (i.worksiteType || "In House") === sourceFilter);
    return filtered.length > 0 || sourceCounts[sourceFilter] === 0 ? filtered : items;
  }, [report, activeViewTab, sourceFilter, sourceCounts]);

  const avgCuttingPerUnit = useMemo(() => {
    const valid = displayedItems.filter((i) => i.cuttingCost > 0);
    if (valid.length === 0) return 0;
    return valid.reduce((s, i) => s + i.cuttingCost, 0) / valid.length;
  }, [displayedItems]);

  const avgStitchingPerUnit = useMemo(() => {
    const valid = displayedItems.filter((i) => i.stitchingCost > 0);
    if (valid.length === 0) return 0;
    return valid.reduce((s, i) => s + i.stitchingCost, 0) / valid.length;
  }, [displayedItems]);

  const focusedItem = useMemo(() => {
    if (!focusedItemKey || !report?.items) return null;
    return report.items.find((i) => i.key === focusedItemKey) || null;
  }, [focusedItemKey, report]);

  const openFocusedItem = (key: string) => {
    setFocusedItemKey(key);
    setFocusedDeptTab("Cutting");
    setHoveredDonutIdx(0);
    setOpenAccordionKey(null);
    setImgError(false);
  };

  if (focusedItem) {
    const getDept = (name: string) =>
      focusedItem.departmentBreakdown.find((d) => d.department === name) || {
        department: name,
        fabricCost: 0,
        trimCost: 0,
        processCost: 0,
        shortQty: 0,
        shortPcsCost: 0,
        totalCost: 0,
      };

    const cutting = getDept("Cutting");
    const stitching = getDept("Stitching");
    const finishing = getDept("Finishing");
    const jobWork = getDept("Job Work");
    const preStitching = getDept("Pre Stitching");
    const preFinishing = getDept("Pre Finishing");
    const repairing = getDept("Repairing");
    const otherDept = getDept("Other");

    const otherCombined = {
      department: "Other",
      fabricCost: otherDept.fabricCost + jobWork.fabricCost + preStitching.fabricCost + preFinishing.fabricCost + repairing.fabricCost,
      trimCost: otherDept.trimCost + jobWork.trimCost + preStitching.trimCost + preFinishing.trimCost + repairing.trimCost,
      processCost: otherDept.processCost + jobWork.processCost + preStitching.processCost + preFinishing.processCost + repairing.processCost,
      shortQty: otherDept.shortQty + jobWork.shortQty + preStitching.shortQty + preFinishing.shortQty + repairing.shortQty,
      shortPcsCost: otherDept.shortPcsCost + jobWork.shortPcsCost + preStitching.shortPcsCost + preFinishing.shortPcsCost + repairing.shortPcsCost,
      totalCost:
        otherDept.totalCost +
        jobWork.totalCost +
        preStitching.totalCost +
        preFinishing.totalCost +
        repairing.totalCost,
      fabricItems: [
        ...(otherDept.fabricItems || []),
        ...(jobWork.fabricItems || []),
        ...(preStitching.fabricItems || []),
        ...(preFinishing.fabricItems || []),
        ...(repairing.fabricItems || []),
      ],
      trimItems: [
        ...(otherDept.trimItems || []),
        ...(jobWork.trimItems || []),
        ...(preStitching.trimItems || []),
        ...(preFinishing.trimItems || []),
        ...(repairing.trimItems || []),
      ],
      processItems: [
        ...(otherDept.processItems || []),
        ...(jobWork.processItems || []),
        ...(preStitching.processItems || []),
        ...(preFinishing.processItems || []),
        ...(repairing.processItems || []),
      ],
      shortageItems: [
        ...(otherDept.shortageItems || []),
        ...(jobWork.shortageItems || []),
        ...(preStitching.shortageItems || []),
        ...(preFinishing.shortageItems || []),
        ...(repairing.shortageItems || []),
      ],
    };

    const baseQty = focusedItem.stockInQty || focusedItem.cutQty || focusedItem.targetQty || 0;
    const cutQtyVal = focusedItem.cutQty || focusedItem.targetQty || 0;
    const pendingQty = Math.max(0, focusedItem.targetQty - baseQty - focusedItem.shortQty);
    const shortPct =
      focusedItem.targetQty > 0
        ? Math.round((focusedItem.shortQty / focusedItem.targetQty) * 100)
        : 0;
    const lotAgeDays = (() => {
      if (!focusedItem.startDate) return 0;
      const t = new Date(focusedItem.startDate).getTime();
      if (Number.isNaN(t)) return 0;
      return Math.max(0, Math.floor((Date.now() - t) / 86400000));
    })();
    const sizeDist = (focusedItem.sizeDetails || [])
      .map((s) => ({
        size: String(s.size || s.name || "").trim(),
        qty: Number(s.qty ?? s.targetQty ?? 0),
      }))
      .filter((s) => s.size);

    const donutSegments = [
      { label: "Fabric Cost", value: focusedItem.fabricCost, color: "#3b82f6" },
      { label: "Trim Cost", value: focusedItem.trimCost, color: "#a855f7" },
      { label: "Process Cost", value: focusedItem.processCost, color: "#2dd4bf" },
      { label: "Other Cost", value: otherCombined.totalCost + focusedItem.shortPcsCost, color: "#f59e0b" },
    ];
    const donutTotal = donutSegments.reduce((s, d) => s + d.value, 0);
    const visibleDonutSegments =
      donutTotal > 0 ? donutSegments.filter((d) => d.value > 0) : donutSegments;
    const activeDonut =
      (donutTotal > 0 && donutSegments[hoveredDonutIdx]?.value > 0
        ? donutSegments[hoveredDonutIdx]
        : visibleDonutSegments[0]) || donutSegments[0];

    const allDeptTabs = [
      {
        id: "Cutting" as const,
        label: "Cutting",
        unitCost: focusedItem.cuttingCost,
        dept: cutting,
        qty: cutQtyVal,
        show: cutting.totalCost > 0 || focusedItem.cuttingCost > 0 || (stitching.totalCost === 0 && finishing.totalCost === 0 && cutQtyVal > 0),
      },
      {
        id: "Stitching" as const,
        label: "Stitching",
        unitCost: focusedItem.stitchingCost,
        dept: stitching,
        qty: baseQty,
        show: stitching.totalCost > 0 || focusedItem.stitchingCost > 0,
      },
      {
        id: "Finishing" as const,
        label: "Finishing",
        unitCost: focusedItem.finishingCost,
        dept: finishing,
        qty: baseQty,
        show: finishing.totalCost > 0 || focusedItem.finishingCost > 0,
      },
      {
        id: "Other" as const,
        label: "Other",
        unitCost: focusedItem.otherCost,
        dept: otherCombined,
        qty: baseQty,
        show: true,
      },
      {
        id: "Summary" as const,
        label: "Cost / Unit",
        unitCost: focusedItem.costPerPiece,
        dept: {
          department: "All Departments",
          fabricCost: focusedItem.fabricCost,
          trimCost: focusedItem.trimCost,
          processCost: focusedItem.processCost,
          shortQty: focusedItem.shortQty,
          shortPcsCost: focusedItem.shortPcsCost,
          totalCost: focusedItem.totalCost,
          fabricItems: focusedItem.departmentBreakdown.flatMap((d) => d.fabricItems || []),
          trimItems: focusedItem.departmentBreakdown.flatMap((d) => d.trimItems || []),
          processItems: focusedItem.departmentBreakdown.flatMap((d) => d.processItems || []),
          shortageItems: focusedItem.departmentBreakdown.flatMap((d) => d.shortageItems || []),
        },
        qty: baseQty,
        show: true,
      },
    ];
    const deptTabs = allDeptTabs.filter((t) => t.show);
    const currentTabObj = deptTabs.find((t) => t.id === focusedDeptTab) || deptTabs[0];
    const effectiveDeptTab = currentTabObj.id;
    const currentDeptUnit =
      currentTabObj.qty > 0 ? currentTabObj.dept.totalCost / currentTabObj.qty : 0;

    return (
      <DashboardLayout title={`Cost Report [ ${focusedItem.title} ]`}>
        <div className="space-y-4">
          {/* Header */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-4 sm:px-6 sm:py-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                  Cost Report [ {focusedItem.title} ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {meta.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setFocusedItemKey(null)}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-[#E8C16D]/60 dark:border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#1A160E] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D]/15 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to List</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.14] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>

                <button
                  type="button"
                  disabled
                  aria-readonly="true"
                  className="w-[240px] sm:w-[280px] h-10 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3]/70 dark:bg-[#080B11]/80 text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2 cursor-not-allowed opacity-80"
                >
                  <span className="truncate">{focusedItem.title}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>
          </section>

          {/* Top 2 Cards: Product Details + Cost Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Product Details */}
            <section className="lg:col-span-8 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                  Product Details
                </h2>
                <span className="px-2.5 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.14] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-extrabold text-[#0A0E1A] dark:text-white">
                  Lot Age. {lotAgeDays}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-24 h-24 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] overflow-hidden shrink-0 flex items-center justify-center">
                    {focusedItem.imageUrl && !imgError ? (
                      <img
                        src={focusedItem.imageUrl}
                        alt={focusedItem.title}
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FileText className="w-7 h-7 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 w-full space-y-2.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3 w-full text-xs pb-2.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.06]">
                      {mode === "sku" || mode === "set-sku" ? (
                        <div className="col-span-2 sm:col-span-3">
                          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            {mode === "set-sku" ? "Set SKU" : "Product SKU"}
                          </div>
                          <div
                            className="font-black text-[#0A0E1A] dark:text-white mt-0.5 truncate"
                            title={focusedItem.title}
                          >
                            {focusedItem.title}
                          </div>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{meta.colLabel}</div>
                            <div className="font-black text-[#0A0E1A] dark:text-white mt-0.5">
                              {focusedItem.title}
                            </div>
                          </div>
                          <div className="col-span-2">
                            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                              Product SKU
                            </div>
                            <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5 truncate">
                              {focusedItem.subTitle || "-"}
                            </div>
                          </div>
                        </>
                      )}
                      <div>
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Target</div>
                        <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                          {focusedItem.targetQty} Pcs
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Cut</div>
                        <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                          {cutQtyVal} Pcs
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Stock-In</div>
                        <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                          {baseQty} Pcs
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Short</div>
                        <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                          {focusedItem.shortQty} Pcs ({shortPct}%)
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Pending</div>
                        <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                          {pendingQty} Pcs
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <span className="text-slate-400 font-semibold">Size Distribution</span>
                      {sizeDist.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-4">
                          {sizeDist.map((sd) => (
                            <span key={sd.size} className="inline-flex items-center gap-1.5">
                              <span className="text-slate-400">{sd.size}</span>
                              <span className="font-bold text-[#0A0E1A] dark:text-white font-mono">
                                {sd.qty}
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#E7E0D2] dark:border-white/[0.08]">
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] p-3">
                  <div className="text-[11px] font-semibold text-slate-400">Batch Cost</div>
                  <div className="text-base font-black text-[#0A0E1A] dark:text-white mt-0.5 font-mono">
                    {fmtRs(focusedItem.totalCost)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] p-3">
                  <div className="text-[11px] font-semibold text-slate-400">Cost / Unit</div>
                  <div className="text-base font-black text-[#0A0E1A] dark:text-white mt-0.5 font-mono">
                    {fmtRs(focusedItem.costPerPiece)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] p-3">
                  <div className="text-[11px] font-semibold text-slate-400">
                    Dealer Rate / P &amp; L
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 font-mono">
                    <span className="text-base font-black text-[#0A0E1A] dark:text-white">
                      {focusedItem.dealerRate > 0 ? fmtRs(focusedItem.dealerRate) : "-"}
                    </span>
                    {focusedItem.dealerRate > 0 && (
                      <span
                        className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                          focusedItem.pnlAmount >= 0 ? "text-emerald-500" : "text-rose-500"
                        }`}
                      >
                        {focusedItem.pnlAmount >= 0 ? (
                          <ArrowUp className="w-3 h-3" />
                        ) : (
                          <ArrowDown className="w-3 h-3" />
                        )}
                        {fmtRs(Math.abs(focusedItem.pnlAmount))}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Cost Distribution Donut */}
            <section className="lg:col-span-4 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                  Cost Distribution
                </h2>
                <span className="px-2.5 py-1 rounded-lg border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D] font-mono">
                  Total Cost. {fmtRs(focusedItem.totalCost)}
                </span>
              </div>

              <div className="flex items-center justify-around gap-4 my-auto py-1">
                {/* SVG Donut */}
                <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="12"
                      className="text-slate-100 dark:text-white/[0.07]"
                    />
                    {(() => {
                      const circ = 2 * Math.PI * 46;
                      let offset = 0;
                      return donutSegments.map((seg, idx) => {
                        if (seg.value <= 0) return null;
                        const pct = donutTotal > 0 ? seg.value / donutTotal : 0;
                        const len = pct * circ;
                        const el = (
                          <circle
                            key={seg.label}
                            cx="60"
                            cy="60"
                            r="46"
                            fill="none"
                            stroke={seg.color}
                            strokeWidth={hoveredDonutIdx === idx ? 14 : 11}
                            strokeLinecap="round"
                            strokeDasharray={`${len} ${circ}`}
                            strokeDashoffset={-offset}
                            className="transition-all duration-300 cursor-pointer"
                            onMouseEnter={() => setHoveredDonutIdx(idx)}
                          />
                        );
                        offset += len;
                        return el;
                      });
                    })()}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
                    <span className="text-[11px] text-slate-400 leading-tight">
                      {activeDonut.label}
                    </span>
                    <span
                      className="text-sm font-black font-mono mt-0.5"
                      style={{ color: activeDonut.color }}
                    >
                      {fmtRs(activeDonut.value)}
                    </span>
                  </div>
                </div>

                {/* Legend */}
                <div className="space-y-2.5 text-xs">
                  {visibleDonutSegments.map((seg) => {
                    const origIdx = donutSegments.findIndex((d) => d.label === seg.label);
                    return (
                    <button
                      key={seg.label}
                      type="button"
                      onMouseEnter={() => setHoveredDonutIdx(origIdx)}
                      onClick={() => setHoveredDonutIdx(origIdx)}
                      className="flex items-center gap-2 text-left cursor-pointer hover:opacity-80"
                    >
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {seg.label}
                      </span>
                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        {fmtRs(seg.value)}
                      </span>
                    </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Bottom: Department - Cost Analysis */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
              Department - Cost Analysis
            </h2>

            {/* Department Sub-Tabs */}
            <div className="flex flex-wrap sm:flex-nowrap gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] p-1.5">
              {deptTabs.map((t) => {
                const active = effectiveDeptTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setFocusedDeptTab(t.id);
                      setOpenAccordionKey(null);
                    }}
                    className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                      active
                        ? "bg-white dark:bg-[#141B2D] text-[#0A0E1A] dark:text-white shadow-xs border border-[#E7E0D2] dark:border-white/[0.1]"
                        : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#FFF9EC] dark:bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D] font-mono text-[11px]">
                      {fmtRs(t.unitCost)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Analysis Content */}
            {effectiveDeptTab === "Summary" ? (() => {
              const otherAll = otherCombined.totalCost + focusedItem.shortPcsCost;
              const beforeOtherTot = Math.max(0, focusedItem.totalCost - otherAll);
              const beforeOtherUnit = baseQty > 0 ? beforeOtherTot / Math.max(1, baseQty) : 0;
              const afterOtherTot = focusedItem.totalCost;
              const afterOtherUnit = baseQty > 0 ? afterOtherTot / Math.max(1, baseQty) : 0;
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: "Total Cost (Before Other)", val: beforeOtherTot },
                    { label: "Cost / Unit (Before Other)", val: beforeOtherUnit },
                    { label: "Total Cost (After Other)", val: afterOtherTot },
                    { label: "Cost / Unit (After Other)", val: afterOtherUnit },
                  ].map((box) => (
                    <div
                      key={box.label}
                      className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] p-4"
                    >
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {box.label}
                      </div>
                      <div className="text-lg font-black text-[#0A0E1A] dark:text-white font-mono mt-1">
                        {fmtRs(box.val)}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })() : effectiveDeptTab === "Other" ? (() => {
              const otherTot = otherCombined.totalCost + focusedItem.shortPcsCost;
              const otherUnit = baseQty > 0 ? otherTot / Math.max(1, baseQty) : 0;
              const otherRows = [
                ...(otherCombined.fabricItems || []).map((it) => ({
                  name: it.sku,
                  pct: otherTot > 0 ? Number(((it.totalCost / otherTot) * 100).toFixed(2)) : 0,
                  rate: baseQty > 0 ? it.totalCost / Math.max(1, baseQty) : it.rate,
                  totalCost: it.totalCost,
                })),
                ...(otherCombined.trimItems || []).map((it) => ({
                  name: it.sku,
                  pct: otherTot > 0 ? Number(((it.totalCost / otherTot) * 100).toFixed(2)) : 0,
                  rate: baseQty > 0 ? it.totalCost / Math.max(1, baseQty) : it.rate,
                  totalCost: it.totalCost,
                })),
                ...(otherCombined.processItems || []).map((it) => ({
                  name: it.processName,
                  pct: otherTot > 0 ? Number(((it.totalCost / otherTot) * 100).toFixed(2)) : 0,
                  rate: baseQty > 0 ? it.totalCost / Math.max(1, baseQty) : it.rate,
                  totalCost: it.totalCost,
                })),
                ...(otherCombined.shortageItems || []).map((it) => ({
                  name: `${it.type} (${it.department})`,
                  pct: otherTot > 0 ? Number(((it.totalCost / otherTot) * 100).toFixed(2)) : 0,
                  rate: baseQty > 0 ? it.totalCost / Math.max(1, baseQty) : 0,
                  totalCost: it.totalCost,
                })),
              ];
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] p-4">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Total Other Cost
                      </div>
                      <div className="text-lg font-black text-[#0A0E1A] dark:text-white font-mono mt-1">
                        {fmtRs(otherTot)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] p-4">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Other / Unit
                      </div>
                      <div className="text-lg font-black text-[#0A0E1A] dark:text-white font-mono mt-1">
                        {fmtRs(otherUnit)}
                      </div>
                    </div>
                  </div>

                  <div className="max-w-4xl mx-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Other Cost Details
                    </div>
                    <div className="overflow-x-auto bg-white dark:bg-[#0F1626]/80">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                            <th className="py-2.5 px-3 w-14">No.</th>
                            <th className="py-2.5 px-3">Material SKU.</th>
                            <th className="py-2.5 px-3 text-right">Percentage %</th>
                            <th className="py-2.5 px-3 text-right">Rate</th>
                            <th className="py-2.5 px-3 text-right">Total Cost</th>
                          </tr>
                        </thead>
                        <tbody>
                          {otherRows.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-slate-400">
                                <div className="flex flex-col items-center justify-center gap-1.5">
                                  <ClipboardList className="w-7 h-7 text-slate-400/70" />
                                  <span>No data available</span>
                                </div>
                              </td>
                            </tr>
                          ) : (
                            otherRows.map((r, i) => (
                              <tr key={i} className="border-b border-slate-100 dark:border-white/[0.05]">
                                <td className="py-2.5 px-3 font-mono text-slate-400">{i + 1}</td>
                                <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white">
                                  {r.name}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                  {r.pct}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                  {fmtRs(r.rate)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                                  {fmtRs(r.totalCost)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F19] font-bold text-[#0A0E1A] dark:text-white">
                            <td className="py-2 px-3">
                              {otherRows.length > 0 ? `Total. ${otherRows.length}` : ""}
                            </td>
                            <td className="py-2 px-3" />
                            <td className="py-2 px-3" />
                            <td className="py-2 px-3 text-right font-mono">
                              <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                              {fmtRs(otherUnit)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono">
                              <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                              {fmtRs(otherTot)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })() : (() => {
              const materialCombined =
                effectiveDeptTab === "Finishing"
                  ? currentTabObj.dept.fabricCost + currentTabObj.dept.trimCost
                  : 0;
              const breakupRows =
                effectiveDeptTab === "Cutting"
                  ? [
                      { accKey: "fabric" as const, label: "Fabric Cost", val: currentTabObj.dept.fabricCost },
                      { accKey: "trim" as const, label: "Trim Cost", val: currentTabObj.dept.trimCost },
                      { accKey: "process" as const, label: "Cutting Cost", val: currentTabObj.dept.processCost },
                      { accKey: null, label: "Additional Cost", val: 0 },
                      { accKey: "shortage" as const, label: "Shortage Cost", val: currentTabObj.dept.shortPcsCost },
                    ]
                  : effectiveDeptTab === "Stitching"
                  ? [
                      { accKey: "trim" as const, label: "Trim Cost", val: currentTabObj.dept.trimCost },
                      { accKey: "process" as const, label: "Stitching Cost", val: currentTabObj.dept.processCost },
                      { accKey: null, label: "Additional Cost", val: 0 },
                      { accKey: "shortage" as const, label: "Shortage Cost", val: currentTabObj.dept.shortPcsCost },
                    ]
                  : [
                      { accKey: "material" as const, label: "Material Cost", val: materialCombined },
                      { accKey: "process" as const, label: "Finishing Cost", val: currentTabObj.dept.processCost },
                      { accKey: null, label: "Additional Cost", val: 0 },
                      { accKey: "shortage" as const, label: "Shortage Cost", val: currentTabObj.dept.shortPcsCost },
                    ];

              const accordions =
                effectiveDeptTab === "Cutting"
                  ? [
                      { key: "fabric" as const, title: "Fabric Details", kind: "material" as const },
                      { key: "trim" as const, title: "Trim Details", kind: "material" as const },
                      { key: "process" as const, title: "Cutting Details", kind: "process" as const },
                      { key: "shortage" as const, title: "Shortage Details", kind: "shortage" as const },
                    ]
                  : effectiveDeptTab === "Stitching"
                  ? [
                      { key: "trim" as const, title: "Trim Details", kind: "material" as const },
                      { key: "process" as const, title: "Stitching Details", kind: "process" as const },
                      { key: "shortage" as const, title: "Shortage Details", kind: "shortage" as const },
                    ]
                  : [
                      { key: "material" as const, title: "Material Details", kind: "material" as const },
                      { key: "process" as const, title: "Finishing Details", kind: "process" as const },
                      { key: "shortage" as const, title: "Shortage Details", kind: "shortage" as const },
                    ];

              const fabricRows = currentTabObj.dept.fabricItems || [];
              const trimRows = currentTabObj.dept.trimItems || [];
              const materialRows = [...fabricRows, ...trimRows];
              const processRows = currentTabObj.dept.processItems || [];
              const shortageRows = currentTabObj.dept.shortageItems || [];

              return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left: Product Detail + Cost Breakup */}
              <div className="lg:col-span-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#080B11] p-2.5 space-y-2.5 text-xs">
                <div className="rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]/70 p-3.5 space-y-2">
                  <div className="font-semibold text-slate-500 dark:text-slate-400">
                    {currentTabObj.label} Product Detail
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">Process Qty.</span>
                    <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                      {currentTabObj.qty} Pcs.
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">Total Cost.</span>
                    <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                      {fmtRs(currentTabObj.dept.totalCost)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">{currentTabObj.label} Cost / Unit.</span>
                    <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                      {fmtRs(currentDeptUnit)}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]/70 p-3.5 space-y-2">
                  <div className="font-semibold text-slate-500 dark:text-slate-400 pb-1">
                    Cost Breakup
                  </div>
                  {breakupRows.map((br, bi) => {
                    const isLast = bi === breakupRows.length - 1;
                    const active = br.accKey && openAccordionKey === br.accKey;
                    const rowCls = `w-full flex justify-between text-left ${
                      isLast
                        ? ""
                        : "pb-2 border-b border-[#E7E0D2]/60 dark:border-white/[0.06]"
                    } ${br.accKey ? "cursor-pointer" : ""}`;
                    return br.accKey ? (
                      <button
                        key={br.label}
                        type="button"
                        onClick={() =>
                          setOpenAccordionKey((prev) =>
                            prev === br.accKey ? null : br.accKey
                          )
                        }
                        className={rowCls}
                      >
                        <span
                          className={`font-semibold ${
                            active
                              ? "text-[#B88728] dark:text-[#E8C16D]"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {br.label}
                        </span>
                        <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtRs(br.val)}
                        </span>
                      </button>
                    ) : (
                      <div key={br.label} className={rowCls}>
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {br.label}
                        </span>
                        <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtRs(br.val)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Accordion Details (Single Open) */}
              <div className="lg:col-span-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.08] overflow-hidden">
                {accordions.map((acc) => {
                  const isOpen = openAccordionKey === acc.key;
                  return (
                    <div key={acc.key}>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenAccordionKey((prev) => (prev === acc.key ? null : acc.key))
                        }
                        className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                      >
                        <span
                          className={
                            isOpen
                              ? "text-[#B88728] dark:text-[#E8C16D]"
                              : "text-[#0A0E1A] dark:text-white"
                          }
                        >
                          {acc.title}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            key={`${acc.key}-body`}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: "easeInOut" }}
                            className="overflow-hidden"
                          >
                            <div className="px-4 pb-4 pt-1">
                              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]/80 overflow-x-auto">
                                {acc.kind === "material" ? (() => {
                                  const rows =
                                    acc.key === "fabric"
                                      ? fabricRows
                                      : acc.key === "trim"
                                      ? trimRows
                                      : materialRows;
                                  const totalRate = rows.reduce((s, r) => s + r.rate, 0);
                                  const totalAmt = rows.reduce((s, r) => s + r.totalCost, 0);
                                  return (
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                                          <th className="py-2.5 px-3 w-12">No.</th>
                                          <th className="py-2.5 px-3">Material SKU.</th>
                                          <th className="py-2.5 px-3">Process Name</th>
                                          <th className="py-2.5 px-3 text-right">Consumption Qty</th>
                                          <th className="py-2.5 px-3 text-right">Rate</th>
                                          <th className="py-2.5 px-3 text-right">Total Cost</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {rows.length === 0 ? (
                                          <tr>
                                            <td colSpan={6} className="py-8 text-center text-slate-400">
                                              <div className="flex flex-col items-center justify-center gap-1.5">
                                                <ClipboardList className="w-7 h-7 text-slate-400/70" />
                                                <span>No data available</span>
                                              </div>
                                            </td>
                                          </tr>
                                        ) : (
                                          rows.map((r, i) => (
                                            <tr
                                              key={i}
                                              className="border-b border-slate-100 dark:border-white/[0.05]"
                                            >
                                              <td className="py-2.5 px-3 font-mono text-slate-400">{i + 1}</td>
                                              <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white">
                                                {r.sku}
                                              </td>
                                              <td className="py-2.5 px-3 text-slate-500 dark:text-slate-300">
                                                {r.processName || "-"}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono">
                                                <div className="font-bold text-[#0A0E1A] dark:text-white">
                                                  {r.qty}
                                                </div>
                                                <div className="text-[10px] text-slate-400">{r.unit}</div>
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                                {fmtRs(r.rate)}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                                                {fmtRs(r.totalCost)}
                                              </td>
                                            </tr>
                                          ))
                                        )}
                                      </tbody>
                                      <tfoot>
                                        <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F19] font-bold text-[#0A0E1A] dark:text-white">
                                          <td className="py-2 px-3">
                                            {rows.length > 0 ? `Total. ${rows.length}` : ""}
                                          </td>
                                          <td className="py-2 px-3" />
                                          <td className="py-2 px-3" />
                                          <td className="py-2 px-3" />
                                          <td className="py-2 px-3 text-right font-mono">
                                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                                            {fmtRs(totalRate)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                                            {fmtRs(totalAmt)}
                                          </td>
                                        </tr>
                                      </tfoot>
                                    </table>
                                  );
                                })() : acc.kind === "process" ? (() => {
                                  const totalRate = processRows.reduce((s, r) => s + r.rate, 0);
                                  const totalAmt = processRows.reduce((s, r) => s + r.totalCost, 0);
                                  return (
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                                          <th className="py-2.5 px-3 w-12">No.</th>
                                          <th className="py-2.5 px-3">Process Name</th>
                                          <th className="py-2.5 px-3 text-right">Qty</th>
                                          <th className="py-2.5 px-3 text-right">Rate</th>
                                          <th className="py-2.5 px-3 text-right">Total Cost</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {processRows.length === 0 ? (
                                          <tr>
                                            <td colSpan={5} className="py-8 text-center text-slate-400">
                                              <div className="flex flex-col items-center justify-center gap-1.5">
                                                <ClipboardList className="w-7 h-7 text-slate-400/70" />
                                                <span>No data available</span>
                                              </div>
                                            </td>
                                          </tr>
                                        ) : (
                                          processRows.map((r, i) => (
                                            <tr
                                              key={i}
                                              className="border-b border-slate-100 dark:border-white/[0.05]"
                                            >
                                              <td className="py-2.5 px-3 font-mono text-slate-400">{i + 1}</td>
                                              <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white">
                                                {r.processName}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                                {r.qty}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                                {fmtRs(r.rate)}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                                                {fmtRs(r.totalCost)}
                                              </td>
                                            </tr>
                                          ))
                                        )}
                                      </tbody>
                                      <tfoot>
                                        <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F19] font-bold text-[#0A0E1A] dark:text-white">
                                          <td className="py-2 px-3">
                                            {processRows.length > 0 ? `Total. ${processRows.length}` : ""}
                                          </td>
                                          <td className="py-2 px-3" />
                                          <td className="py-2 px-3" />
                                          <td className="py-2 px-3 text-right font-mono">
                                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                                            {fmtRs(totalRate)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                                            {fmtRs(totalAmt)}
                                          </td>
                                        </tr>
                                      </tfoot>
                                    </table>
                                  );
                                })() : (() => {
                                  const totalAmt = shortageRows.reduce((s, r) => s + r.totalCost, 0);
                                  return (
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                                          <th className="py-2.5 px-3 w-12">No.</th>
                                          <th className="py-2.5 px-3">type</th>
                                          <th className="py-2.5 px-3 text-right">Short Qty</th>
                                          <th className="py-2.5 px-3 text-right">Department Short</th>
                                          <th className="py-2.5 px-3 text-right">Total Cost</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {shortageRows.length === 0 ? (
                                          <tr>
                                            <td colSpan={5} className="py-8 text-center text-slate-400">
                                              <div className="flex flex-col items-center justify-center gap-1.5">
                                                <ClipboardList className="w-7 h-7 text-slate-400/70" />
                                                <span>No data available</span>
                                              </div>
                                            </td>
                                          </tr>
                                        ) : (
                                          shortageRows.map((r, i) => (
                                            <tr
                                              key={i}
                                              className="border-b border-slate-100 dark:border-white/[0.05]"
                                            >
                                              <td className="py-2.5 px-3 font-mono text-slate-400">{i + 1}</td>
                                              <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white">
                                                {r.type}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                                {r.shortQty}
                                              </td>
                                              <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-300">
                                                {r.department}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-500">
                                                {fmtRs(r.totalCost)}
                                              </td>
                                            </tr>
                                          ))
                                        )}
                                      </tbody>
                                      <tfoot>
                                        <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F19] font-bold text-[#0A0E1A] dark:text-white">
                                          <td className="py-2 px-3">
                                            {shortageRows.length > 0 ? `Total. ${shortageRows.length}` : ""}
                                          </td>
                                          <td className="py-2 px-3" />
                                          <td className="py-2 px-3" />
                                          <td className="py-2 px-3 text-right font-mono">
                                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                                            {fmtRs(0)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                                            {fmtRs(totalAmt)}
                                          </td>
                                        </tr>
                                      </tfoot>
                                    </table>
                                  );
                                })()}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
              );
            })()}
          </section>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title={meta.title}>
      <div className="space-y-4">
        {/* Top Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-4 sm:px-6 sm:py-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                {meta.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {meta.subtitle}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {appliedSelected.length > 0 && (
                <button
                  type="button"
                  onClick={() => fetchReport(appliedSelected)}
                  disabled={loadingReport}
                  title="Refresh"
                  className="grid place-items-center h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.14] bg-[#FAF8F3] dark:bg-[#080B11] text-slate-600 dark:text-slate-200 hover:border-[#E8C16D] transition cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className={`w-4 h-4 ${loadingReport ? "animate-spin" : ""}`} />
                </button>
              )}

              <button
                type="button"
                onClick={openPicker}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.14] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] transition cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>{meta.buttonLabel}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Body */}
        {loadingReport ? (
          <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] min-h-[calc(100vh-245px)] flex flex-col items-center justify-center gap-2 text-xs text-slate-400 shadow-sm">
            <Loader2 className="w-6 h-6 animate-spin text-[#E8C16D]" />
            <span>Calculating cost breakdown...</span>
          </div>
        ) : appliedSelected.length === 0 || !report ? (
          <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] min-h-[calc(100vh-245px)] p-8 flex flex-col items-center justify-center gap-3 text-center shadow-sm">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FAF8F3] dark:bg-[#0B0F19] text-slate-400 border border-[#E7E0D2] dark:border-white/[0.08]">
              <Filter className="w-6 h-6" />
            </div>
            <h2 className="text-base font-black text-[#0A0E1A] dark:text-white">
              {meta.emptyTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md">
              {meta.emptySubtitle}
            </p>
            <button
              type="button"
              onClick={openPicker}
              className="mt-1 inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-extrabold hover:brightness-95 transition cursor-pointer shadow-sm"
            >
              {meta.buttonLabel}
            </button>
          </div>
        ) : (
          <section className="space-y-3">
            {/* Summary / Detail & Source Pills */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1">
                {(["summary", "detail"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveViewTab(tab)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${
                      activeViewTab === tab
                        ? "bg-[#E8C16D] text-[#0A0E1A]"
                        : "text-slate-500 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {activeViewTab === "summary" && (
                <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1">
                  {(["In House", "Purchase", "Job Work"] as const).map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setSourceFilter(src)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        sourceFilter === src
                          ? "bg-[#E8C16D] text-[#0A0E1A]"
                          : "text-slate-500 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                      }`}
                    >
                      {src} ({sourceCounts[src]})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeViewTab === "summary" ? (
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden shadow-sm min-h-[calc(100vh-305px)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[1380px] text-sm">
                    <thead>
                      <tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-[13px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                        <th className="py-3 px-3">No.</th>
                        <th className="py-3 px-3">{meta.colLabel} &amp; SKU</th>
                        <th className="py-3 px-3 text-right">Target</th>
                        <th className="py-3 px-3 text-right">Cut</th>
                        <th className="py-3 px-3 text-right">Stock-In</th>
                        <th className="py-3 px-3 text-right">Cutting</th>
                        <th className="py-3 px-3 text-right">Job Work</th>
                        <th className="py-3 px-3 text-right">Pre Stitching</th>
                        <th className="py-3 px-3 text-right">Stitching</th>
                        <th className="py-3 px-3 text-right">Pre Finishing</th>
                        <th className="py-3 px-3 text-right">Finishing</th>
                        <th className="py-3 px-3 text-right">Repairing</th>
                        <th className="py-3 px-3 text-right">Other</th>
                        <th className="py-3 px-3 text-right">Formula Cost</th>
                        <th className="py-3 px-3 text-right">Cost / Unit</th>
                        <th className="py-3 px-3 text-right">Dealer Rate / P &amp; L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                      {displayedItems.length === 0 ? (
                        <tr>
                          <td colSpan={16} className="py-10 text-center text-slate-400">
                            No {sourceFilter} records for selected {meta.itemNoun}.
                          </td>
                        </tr>
                      ) : (
                        displayedItems.map((item, idx) => (
                          <tr
                            key={item.key}
                            className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02] transition"
                          >
                            <td className="py-3 px-3 text-slate-400 font-mono">{idx + 1}</td>
                            <td
                              onClick={() => openFocusedItem(item.key)}
                              className="py-3 px-3 cursor-pointer group"
                            >
                              <div className="font-bold text-[#0A0E1A] dark:text-white group-hover:text-[#B88728] dark:group-hover:text-[#E8C16D] transition">
                                {item.title}
                              </div>
                              {item.subTitle && (
                                <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                                  {item.subTitle}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">
                                {item.targetQty}
                              </div>
                              <div className="text-[10px] text-slate-400">PCS</div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">
                                {item.cutQty}
                              </div>
                              <div className="text-[10px] text-slate-400">PCS</div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">
                                {item.stockInQty}
                              </div>
                              <div className="text-[10px] text-slate-400">PCS</div>
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Cutting" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.cuttingCost, avgCuttingPerUnit)}
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Job Work" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.jobWorkCost)}
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Pre Stitching" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.preStitchingCost)}
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Stitching" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.stitchingCost, avgStitchingPerUnit)}
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Pre Finishing" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.preFinishingCost)}
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Finishing" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.finishingCost)}
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Repairing" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.repairingCost)}
                            </td>
                            <td
                              onClick={() => {
                                setDeptModalExpanded({});
                                setDeptModal({ item, dept: "Other" });
                              }}
                              className="py-3 px-3 text-right cursor-pointer hover:opacity-80"
                            >
                              {renderDeptCostCell(item.otherCost)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono">
                              <div className="flex items-center justify-end gap-1.5">
                                <span className="px-1 py-0.2 rounded text-[9px] font-black bg-blue-500/20 text-blue-400">
                                  P
                                </span>
                                <span className="font-bold text-[#0A0E1A] dark:text-white">
                                  {fmtRs(item.formulaCostP)}
                                </span>
                              </div>
                              <div className="flex items-center justify-end gap-1.5 mt-0.5">
                                <span className="px-1 py-0.2 rounded text-[9px] font-black bg-emerald-500/20 text-emerald-400">
                                  F
                                </span>
                                <span className="font-bold text-[#0A0E1A] dark:text-white">
                                  {fmtRs(item.formulaCostF)}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono">
                              <div className="flex items-center justify-end gap-2">
                                <span className="text-[10px] text-slate-400">Based on Stock-In PCS</span>
                                <span className="font-bold text-[#0A0E1A] dark:text-white">
                                  {fmtRs(item.costPerStockInUnit)}
                                </span>
                              </div>
                              <div className="flex items-center justify-end gap-2 mt-0.5">
                                <span className="text-[10px] text-slate-400">Based on Cut PCS</span>
                                <span className="font-bold text-[#0A0E1A] dark:text-white">
                                  {fmtRs(item.costPerCutUnit)}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono">
                              {item.dealerRate > 0 ? (
                                <div className="inline-flex items-center gap-2">
                                  <span className="font-bold text-[#0A0E1A] dark:text-white">
                                    {fmtRs(item.dealerRate)}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-0.5 font-bold ${
                                      item.pnlAmount >= 0 ? "text-emerald-500" : "text-rose-500"
                                    }`}
                                  >
                                    {item.pnlAmount >= 0 ? (
                                      <ArrowUp className="w-3 h-3" />
                                    ) : (
                                      <ArrowDown className="w-3 h-3" />
                                    )}
                                    {fmtRs(Math.abs(item.pnlAmount))}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Detail View */
              <div className="space-y-4">
                {displayedItems.length === 0 ? (
                  <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-12 text-center text-xs text-slate-400">
                    No {sourceFilter} records for selected {meta.itemNoun}.
                  </div>
                ) : (
                  displayedItems.map((item, idx) => {
                    const getDept = (name: string) =>
                      item.departmentBreakdown.find((d) => d.department === name) || {
                        department: name,
                        fabricCost: 0,
                        trimCost: 0,
                        processCost: 0,
                        shortQty: 0,
                        shortPcsCost: 0,
                        totalCost: 0,
                      };

                    const cutting = getDept("Cutting");
                    const stitching = getDept("Stitching");
                    const finishing = getDept("Finishing");
                    const jobWork = getDept("Job Work");
                    const preStitching = getDept("Pre Stitching");
                    const preFinishing = getDept("Pre Finishing");
                    const repairing = getDept("Repairing");
                    const otherDept = getDept("Other");

                    const otherTotal =
                      otherDept.totalCost +
                      jobWork.totalCost +
                      preStitching.totalCost +
                      preFinishing.totalCost +
                      repairing.totalCost;

                    const baseQty = item.stockInQty || item.cutQty || item.targetQty || 0;
                    const cutQtyVal = item.cutQty || item.targetQty || 0;
                    const denomQty = Math.max(1, baseQty);
                    const cutDenom = Math.max(1, cutQtyVal);

                    const beforeOtherTotal = Math.max(0, item.totalCost - otherTotal);
                    const beforeOtherUnit = baseQty > 0 ? beforeOtherTotal / denomQty : 0;
                    const afterOtherTotal = item.totalCost;
                    const afterOtherUnit = baseQty > 0 ? afterOtherTotal / denomQty : 0;

                    const diffBefore = item.dealerRate > 0 ? item.dealerRate - beforeOtherUnit : 0;
                    const diffAfter = item.dealerRate > 0 ? item.dealerRate - afterOtherUnit : 0;

                    return (
                      <div
                        key={item.key}
                        className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 space-y-3.5 shadow-sm"
                      >
                        {/* Row Header */}
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FAF8F3] dark:bg-white/10 border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-bold text-slate-600 dark:text-slate-200">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-black text-[#0A0E1A] dark:text-white">
                            {item.title}
                          </span>
                          {item.subTitle && (
                            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              {item.subTitle}
                            </span>
                          )}
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F3] dark:bg-white/10 border border-[#E7E0D2] dark:border-white/[0.1] text-[11px] font-bold text-[#0A0E1A] dark:text-white">
                            {item.targetQty} Pcs
                          </span>
                        </div>

                        {/* 6-Card Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                          {/* 1. Cutting */}
                          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F19] overflow-hidden flex flex-col">
                            <div className="h-[3px] w-full bg-indigo-500" />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                            <div className="space-y-2">
                              <div className="flex items-center gap-1.5 font-bold text-[#0A0E1A] dark:text-white">
                                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                                <span>Cutting</span>
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Fabric Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(cutting.fabricCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Cutting Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(cutting.processCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Trim Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(cutting.trimCost)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-[#E7E0D2]/80 dark:border-white/[0.08] space-y-1">
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Total Cost.</span>
                                <span className="font-mono">{fmtRs(cutting.totalCost)}</span>
                              </div>
                              <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                <span>Qty.</span>
                                <span className="font-mono">{cutQtyVal}</span>
                              </div>
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Cost / Unit.</span>
                                <span className="font-mono">
                                  {fmtRs(cutQtyVal > 0 ? cutting.totalCost / cutDenom : 0)}
                                </span>
                              </div>
                            </div>
                            </div>
                          </div>

                          {/* 2. Stitching */}
                          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F19] overflow-hidden flex flex-col">
                            <div className="h-[3px] w-full bg-pink-500" />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                            <div className="space-y-2">
                              <div className="flex items-center gap-1.5 font-bold text-[#0A0E1A] dark:text-white">
                                <span className="w-2 h-2 rounded-full bg-pink-500" />
                                <span>Stitching</span>
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Trim Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(stitching.trimCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Stitching Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(stitching.processCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Short Pcs. Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(stitching.shortPcsCost)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-[#E7E0D2]/80 dark:border-white/[0.08] space-y-1">
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Total Cost.</span>
                                <span className="font-mono">{fmtRs(stitching.totalCost)}</span>
                              </div>
                              <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                <span>Qty.</span>
                                <span className="font-mono">{baseQty}</span>
                              </div>
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Cost / Unit.</span>
                                <span className="font-mono">
                                  {fmtRs(baseQty > 0 ? stitching.totalCost / denomQty : 0)}
                                </span>
                              </div>
                            </div>
                            </div>
                          </div>

                          {/* 3. Finishing */}
                          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F19] overflow-hidden flex flex-col">
                            <div className="h-[3px] w-full bg-emerald-500" />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                            <div className="space-y-2">
                              <div className="flex items-center gap-1.5 font-bold text-[#0A0E1A] dark:text-white">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                <span>Finishing</span>
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Material Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(finishing.fabricCost + finishing.trimCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Finishing Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(finishing.processCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Short Pcs. Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(finishing.shortPcsCost)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-[#E7E0D2]/80 dark:border-white/[0.08] space-y-1">
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Total Cost.</span>
                                <span className="font-mono">{fmtRs(finishing.totalCost)}</span>
                              </div>
                              <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                <span>Qty.</span>
                                <span className="font-mono">{baseQty}</span>
                              </div>
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Cost / Unit.</span>
                                <span className="font-mono">
                                  {fmtRs(baseQty > 0 ? finishing.totalCost / denomQty : 0)}
                                </span>
                              </div>
                            </div>
                            </div>
                          </div>

                          {/* 4. Other */}
                          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F19] overflow-hidden flex flex-col">
                            <div className="h-[3px] w-full bg-cyan-500" />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                            <div className="space-y-2">
                              <div className="flex items-center gap-1.5 font-bold text-[#0A0E1A] dark:text-white">
                                <span className="w-2 h-2 rounded-full bg-cyan-500" />
                                <span>Other</span>
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Job Work / Pre.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(
                                      jobWork.totalCost +
                                        preStitching.totalCost +
                                        preFinishing.totalCost
                                    )}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Repairing Cost.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(repairing.totalCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Other / Short.</span>
                                  <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                    {fmtRs(otherDept.totalCost)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-[#E7E0D2]/80 dark:border-white/[0.08] space-y-1">
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Total Cost.</span>
                                <span className="font-mono">{fmtRs(otherTotal)}</span>
                              </div>
                              <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                <span>Qty.</span>
                                <span className="font-mono">{baseQty}</span>
                              </div>
                              <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                <span>Cost / Unit.</span>
                                <span className="font-mono">
                                  {fmtRs(baseQty > 0 ? otherTotal / denomQty : 0)}
                                </span>
                              </div>
                            </div>
                            </div>
                          </div>

                          {/* 5. Total Cost */}
                          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F19] overflow-hidden flex flex-col">
                            <div className="h-[3px] w-full bg-slate-400 dark:bg-white" />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5 text-xs">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              Total Cost
                            </div>
                            <div className="space-y-2 flex-1 flex flex-col justify-between">
                              <div className="rounded-lg border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-white dark:bg-[#111623] p-2.5 space-y-1">
                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                  BEFORE OTHER
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Total Cost.</span>
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {fmtRs(beforeOtherTotal)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Qty.</span>
                                  <span className="font-mono">{baseQty}</span>
                                </div>
                                <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                  <span>Cost / Unit.</span>
                                  <span className="font-mono">{fmtRs(beforeOtherUnit)}</span>
                                </div>
                              </div>

                              <div className="rounded-lg border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-white dark:bg-[#111623] p-2.5 space-y-1">
                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                  AFTER OTHER
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Total Cost.</span>
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {fmtRs(afterOtherTotal)}
                                  </span>
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Qty.</span>
                                  <span className="font-mono">{baseQty}</span>
                                </div>
                                <div className="flex justify-between font-bold text-[#0A0E1A] dark:text-white">
                                  <span>Cost / Unit.</span>
                                  <span className="font-mono">{fmtRs(afterOtherUnit)}</span>
                                </div>
                              </div>
                            </div>
                            </div>
                          </div>

                          {/* 6. Dealer Rate */}
                          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F19] overflow-hidden flex flex-col">
                            <div className="h-[3px] w-full bg-slate-400 dark:bg-slate-400" />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2 font-bold text-[#0A0E1A] dark:text-white">
                              <span>Dealer Rate</span>
                              <span className="font-mono">
                                {item.dealerRate > 0 ? fmtRs(item.dealerRate) : "-"}
                              </span>
                            </div>
                            <div className="space-y-2 flex-1 flex flex-col justify-between">
                              <div className="rounded-lg border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-white dark:bg-[#111623] p-2.5 space-y-1">
                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                  BEFORE OTHER
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Cost / Unit.</span>
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {fmtRs(beforeOtherUnit)}
                                  </span>
                                </div>
                                <div className="flex justify-between items-center font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Difference</span>
                                  {item.dealerRate > 0 ? (
                                    <span
                                      className={`inline-flex items-center gap-0.5 font-mono font-bold ${
                                        diffBefore >= 0 ? "text-emerald-500" : "text-rose-500"
                                      }`}
                                    >
                                      {diffBefore >= 0 ? (
                                        <ArrowUp className="w-3 h-3" />
                                      ) : (
                                        <ArrowDown className="w-3 h-3" />
                                      )}
                                      {fmtRs(Math.abs(diffBefore))}
                                    </span>
                                  ) : (
                                    <span className="font-mono text-slate-400">-</span>
                                  )}
                                </div>
                              </div>

                              <div className="rounded-lg border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-white dark:bg-[#111623] p-2.5 space-y-1">
                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                  AFTER OTHER
                                </div>
                                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Cost / Unit.</span>
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {fmtRs(afterOtherUnit)}
                                  </span>
                                </div>
                                <div className="flex justify-between items-center font-semibold text-slate-700 dark:text-slate-300">
                                  <span>Difference</span>
                                  {item.dealerRate > 0 ? (
                                    <span
                                      className={`inline-flex items-center gap-0.5 font-mono font-bold ${
                                        diffAfter >= 0 ? "text-emerald-500" : "text-rose-500"
                                      }`}
                                    >
                                      {diffAfter >= 0 ? (
                                        <ArrowUp className="w-3 h-3" />
                                      ) : (
                                        <ArrowDown className="w-3 h-3" />
                                      )}
                                      {fmtRs(Math.abs(diffAfter))}
                                    </span>
                                  ) : (
                                    <span className="font-mono text-slate-400">-</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Select Production Lots / SKUs / Set SKUs Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            setPickerOpen(false);
            setOpenDropdown(null);
          }}
        >
          <div
            className="w-full max-w-5xl rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between px-6 pt-5 pb-3">
              <div>
                <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                  {meta.modalTitle}
                </h3>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">{meta.modalSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Filter Dropdowns */}
            <div className="px-6 pb-4">
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#181B24] p-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Master Product SKU */}
                <div className="relative">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    {mode === "set-sku" ? "Set Master SKU" : "Master Product SKU"}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownSearch("");
                      setOpenDropdown((d) => (d === "master" ? null : "master"));
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] flex items-center justify-between gap-2 text-xs text-left cursor-pointer"
                  >
                    {selectedMasterSku ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-200 dark:bg-white/10 text-[#0A0E1A] dark:text-white font-semibold truncate">
                        <span className="truncate">{selectedMasterSku}</span>
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            applySkuFilterAndAutoSelect("", "");
                          }}
                          className="hover:text-rose-500 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        {mode === "set-sku" ? "All set master SKUs" : "All master SKUs"}
                      </span>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>

                  {openDropdown === "master" && (
                    <div className="absolute left-0 right-0 mt-1 z-30 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#181B24] shadow-xl p-2 space-y-1 max-h-56 overflow-y-auto">
                      <input
                        type="text"
                        value={dropdownSearch}
                        onChange={(e) => setDropdownSearch(e.target.value)}
                        placeholder={mode === "set-sku" ? "Search..." : "Search master SKU..."}
                        className="w-full h-8 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#14171F] text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          applySkuFilterAndAutoSelect("", "");
                          setOpenDropdown(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                      >
                        {mode === "set-sku" ? "All set master SKUs" : "All master SKUs"}
                      </button>
                      {masterSkuOptions
                        .filter((m) => m.toLowerCase().includes(dropdownSearch.toLowerCase()))
                        .map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              applySkuFilterAndAutoSelect(m, "");
                              setOpenDropdown(null);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                              selectedMasterSku === m
                                ? "bg-[#E8C16D] text-[#0A0E1A] font-bold"
                                : "text-[#0A0E1A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Product SKU */}
                <div className="relative">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    {mode === "set-sku" ? "Set SKU" : "Product SKU"}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownSearch("");
                      setOpenDropdown((d) => (d === "product" ? null : "product"));
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] flex items-center justify-between gap-2 text-xs text-left cursor-pointer"
                  >
                    {selectedProductSku ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-200 dark:bg-white/10 text-[#0A0E1A] dark:text-white font-semibold truncate">
                        <span className="truncate">{selectedProductSku}</span>
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            applySkuFilterAndAutoSelect(selectedMasterSku, "");
                          }}
                          className="hover:text-rose-500 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        {mode === "set-sku" ? "All set SKUs" : "All product SKUs"}
                      </span>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>

                  {openDropdown === "product" && (
                    <div className="absolute left-0 right-0 mt-1 z-30 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#181B24] shadow-xl p-2 space-y-1 max-h-56 overflow-y-auto">
                      <input
                        type="text"
                        value={dropdownSearch}
                        onChange={(e) => setDropdownSearch(e.target.value)}
                        placeholder={mode === "set-sku" ? "Search set SKU..." : "Search product SKU..."}
                        className="w-full h-8 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#14171F] text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          applySkuFilterAndAutoSelect(selectedMasterSku, "");
                          setOpenDropdown(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                      >
                        {mode === "set-sku" ? "All set SKUs" : "All product SKUs"}
                      </button>
                      {productSkuOptions
                        .filter((p) => p.toLowerCase().includes(dropdownSearch.toLowerCase()))
                        .map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => {
                              applySkuFilterAndAutoSelect(selectedMasterSku, p);
                              setOpenDropdown(null);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                              selectedProductSku === p
                                ? "bg-[#E8C16D] text-[#0A0E1A] font-bold"
                                : "text-[#0A0E1A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Lot Number / Multi-select Chips OR Latest Lots/Batches Stepper */}
                {mode === "sku" || mode === "set-sku" ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      {mode === "set-sku"
                        ? "Latest Batches (per Set SKU)"
                        : "Latest Lots (per Product SKU)"}
                    </label>
                    <div className="flex items-center gap-1.5 h-[38px]">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(1, latestLotsLimit - 1);
                          setLatestLotsLimit(next);
                          applySkuFilterAndAutoSelect(selectedMasterSku, selectedProductSku, next);
                        }}
                        disabled={latestLotsLimit <= 1}
                        className="w-9 h-[38px] rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] flex items-center justify-center text-sm font-bold text-[#0A0E1A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={latestLotsLimit}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          const next = Number.isNaN(parsed) ? 1 : Math.min(50, Math.max(1, parsed));
                          setLatestLotsLimit(next);
                          applySkuFilterAndAutoSelect(selectedMasterSku, selectedProductSku, next);
                        }}
                        className="flex-1 min-w-0 h-[38px] px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] text-center text-xs font-bold text-[#0A0E1A] dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.min(50, latestLotsLimit + 1);
                          setLatestLotsLimit(next);
                          applySkuFilterAndAutoSelect(selectedMasterSku, selectedProductSku, next);
                        }}
                        disabled={latestLotsLimit >= 50}
                        className="w-9 h-[38px] rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] flex items-center justify-center text-sm font-bold text-[#0A0E1A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      {meta.colLabel}
                    </label>
                    <div
                      onClick={() => {
                        setDropdownSearch("");
                        setOpenDropdown((d) => (d === "lot" ? null : "lot"));
                      }}
                      className="w-full min-h-[38px] max-h-20 overflow-y-auto px-2.5 py-1.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <div className="flex flex-wrap gap-1 flex-1">
                        {draftSelected.length === 0 ? (
                          <span className="text-slate-400 px-0.5">Select {meta.itemNoun}</span>
                        ) : (
                          draftSelected.map((val) => (
                            <span
                              key={val}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 dark:bg-white/10 text-[11px] font-semibold text-[#0A0E1A] dark:text-white"
                            >
                              <span>{val}</span>
                              <span
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleDraft(val);
                                }}
                                className="hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </span>
                            </span>
                          ))
                        )}
                      </div>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>

                    {openDropdown === "lot" && (
                      <div className="absolute left-0 right-0 mt-1 z-30 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#181B24] shadow-xl p-2 space-y-1 max-h-56 overflow-y-auto">
                        <input
                          type="text"
                          value={dropdownSearch}
                          onChange={(e) => setDropdownSearch(e.target.value)}
                          placeholder={`Search ${meta.colLabel}...`}
                          className="w-full h-8 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#14171F] text-xs focus:outline-none"
                        />
                        {visibleRows
                          .filter((r) => r.label.toLowerCase().includes(dropdownSearch.toLowerCase()))
                          .map((r) => {
                            const checked = draftSelected.includes(r.value);
                            return (
                              <button
                                key={r.value}
                                type="button"
                                onClick={() => toggleDraft(r.value)}
                                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#0A0E1A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                              >
                                <span>{r.label}</span>
                                {checked && <Check className="w-3.5 h-3.5 text-[#E8C16D]" />}
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Table inside Modal */}
            <div className="flex-1 overflow-y-auto mx-6 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3]/40 dark:bg-[#181B24]">
              {loadingOptions ? (
                <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading {meta.itemNoun}...</span>
                </div>
              ) : visibleRows.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <Package className="w-5 h-5" />
                  <span>
                    {mode === "sku" && !selectedMasterSku && !selectedProductSku
                      ? "Select a Master Product SKU or Product SKU."
                      : mode === "set-sku" && !selectedMasterSku && !selectedProductSku
                      ? "Select a Set Master SKU or Set SKU."
                      : "No matching records found"}
                  </span>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#FAF8F3] dark:bg-[#1E222D] border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-800 dark:text-white font-extrabold">
                    <tr>
                      <th className="py-2.5 px-4 w-12">
                        <button
                          type="button"
                          onClick={toggleSelectAllVisible}
                          className={`w-4 h-4 rounded flex items-center justify-center border cursor-pointer ${
                            visibleRows.length > 0 &&
                            visibleRows.every((r) => draftSelected.includes(r.value))
                              ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                              : "border-slate-300 dark:border-white/25"
                          }`}
                        >
                          {visibleRows.length > 0 &&
                            visibleRows.every((r) => draftSelected.includes(r.value)) && (
                              <Check className="w-3 h-3 stroke-[3]" />
                            )}
                        </button>
                      </th>
                      <th className="py-2.5 px-4">
                        {mode === "set-sku" ? "Lot No" : meta.colLabel}
                      </th>
                      <th className="py-2.5 px-4">
                        {mode === "set-sku" ? "Set Master SKU" : "Master Product SKU"}
                      </th>
                      {mode === "set-sku" && <th className="py-2.5 px-4">Set SKU</th>}
                      <th className="py-2.5 px-4">Product SKU</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                    {visibleRows.map((opt) => {
                      const checked = draftSelected.includes(opt.value);
                      return (
                        <tr
                          key={opt.value}
                          onClick={() => toggleDraft(opt.value)}
                          className="hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03] cursor-pointer"
                        >
                          <td className="py-2.5 px-4">
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                checked
                                  ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                  : "border-slate-300 dark:border-white/25"
                              }`}
                            >
                              {checked && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                            {opt.label}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-700 dark:text-slate-200">
                            {opt.masterSku || "-"}
                          </td>
                          {mode === "set-sku" && (
                            <td className="py-2.5 px-4 font-semibold text-slate-700 dark:text-slate-200">
                              {opt.setSku || "-"}
                            </td>
                          )}
                          <td className="py-2.5 px-4 font-semibold text-slate-700 dark:text-slate-200">
                            {mode === "lot" || mode === "sku" || mode === "set-sku"
                              ? opt.subLabel || "-"
                              : opt.label}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  <strong className="font-black text-[#0A0E1A] dark:text-white">{draftSelected.length}</strong>{" "}
                  of {visibleRows.length} {meta.itemNoun} selected
                </span>
                {draftSelected.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftSelected([]);
                      setSelectedMasterSku("");
                      setSelectedProductSku("");
                    }}
                    className="text-slate-400 hover:text-rose-500 font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={draftSelected.length === 0}
                  onClick={handleShowCost}
                  className="h-9 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-extrabold hover:brightness-95 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Show Cost{draftSelected.length > 0 ? ` (${draftSelected.length})` : ""}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Department Cost Breakdown Modal */}
      {deptModal && (() => {
        const { item: mItem, dept: deptName } = deptModal;
        const getDeptObj = (name: string) =>
          mItem.departmentBreakdown.find((d) => d.department === name) || {
            department: name,
            fabricCost: 0,
            trimCost: 0,
            processCost: 0,
            shortQty: 0,
            shortPcsCost: 0,
            totalCost: 0,
            fabricItems: [],
            trimItems: [],
            processItems: [],
            shortageItems: [],
          };

        const dObj = getDeptObj(deptName);
        const qtyDenom = Math.max(
          1,
          deptName === "Cutting" || deptName === "Job Work"
            ? mItem.cutQty || mItem.targetQty
            : mItem.stockInQty || mItem.cutQty || mItem.targetQty
        );

        const jumpToDetail = () => {
          const targetTab =
            deptName === "Cutting" ||
            deptName === "Stitching" ||
            deptName === "Finishing" ||
            deptName === "Other"
              ? deptName
              : "Other";
          setDeptModal(null);
          openFocusedItem(mItem.key);
          setFocusedDeptTab(targetTab);
        };

        if (deptName === "Other") {
          const otherRows = mItem.departmentBreakdown
            .filter((d) =>
              ["Other", "Job Work", "Pre Stitching", "Pre Finishing", "Repairing"].includes(
                d.department
              )
            )
            .flatMap((d) => [
              ...(d.fabricItems || []).map((it) => ({
                name: it.sku,
                totalCost: it.totalCost,
              })),
              ...(d.trimItems || []).map((it) => ({
                name: it.sku,
                totalCost: it.totalCost,
              })),
              ...(d.processItems || []).map((it) => ({
                name: it.processName,
                totalCost: it.totalCost,
              })),
              ...(d.shortageItems || []).map((it) => ({
                name: `${it.type} (${it.department})`,
                totalCost: it.totalCost,
              })),
            ]);
          const otherTot = otherRows.reduce((s, r) => s + r.totalCost, 0);
          const otherUnit = otherTot / qtyDenom;

          return (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setDeptModal(null)}
            >
              <div
                className="w-full max-w-5xl rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <div className="text-sm font-black text-[#0A0E1A] dark:text-white">
                    Other{" "}
                    <span className="font-semibold text-slate-400">
                      · {mItem.title}
                      {mItem.subTitle ? ` · ${mItem.subTitle}` : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeptModal(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5">
                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#181B24] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Other Cost Details
                    </div>
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                          <th className="py-2.5 px-3 w-12">No.</th>
                          <th className="py-2.5 px-3">Material SKU.</th>
                          <th className="py-2.5 px-3 text-right">Percentage %</th>
                          <th className="py-2.5 px-3 text-right">Rate</th>
                          <th className="py-2.5 px-3 text-right">Total Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {otherRows.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400">
                              <div className="flex flex-col items-center justify-center gap-1.5">
                                <ClipboardList className="w-7 h-7 text-slate-400/70" />
                                <span>No data available</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          otherRows.map((r, i) => (
                            <tr key={i} className="border-b border-slate-100 dark:border-white/[0.05]">
                              <td className="py-2.5 px-3 font-mono text-slate-400">{i + 1}</td>
                              <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white">
                                {r.name}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                {otherTot > 0 ? ((r.totalCost / otherTot) * 100).toFixed(2) : "0.00"}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                {fmtRs(r.totalCost / qtyDenom)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                                {fmtRs(r.totalCost)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F19] font-bold text-[#0A0E1A] dark:text-white">
                          <td className="py-2 px-3">
                            {otherRows.length > 0 ? `Total. ${otherRows.length}` : ""}
                          </td>
                          <td className="py-2 px-3" />
                          <td className="py-2 px-3" />
                          <td className="py-2 px-3 text-right font-mono">
                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                            {fmtRs(otherUnit)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">
                            <span className="text-slate-600 dark:text-slate-400 font-bold mr-2">Total.</span>
                            {fmtRs(otherTot)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        const matCombinedCost = dObj.fabricCost + dObj.trimCost;
        const matCombinedItems = [...(dObj.fabricItems || []), ...(dObj.trimItems || [])];
        const typeRows = [
          ...(deptName === "Finishing"
            ? [
                {
                  key: "material",
                  label: "Material Cost",
                  colHeader: "Material SKU",
                  formula: matCombinedCost / qtyDenom,
                  real: matCombinedCost / qtyDenom,
                  total: matCombinedCost,
                  subRows: matCombinedItems.map((it) => ({
                    name: it.sku,
                    processName: it.processName || "-",
                    unit: it.unit || "PCS",
                    formulaRate: it.totalCost / qtyDenom,
                    realRate: it.totalCost / qtyDenom,
                    qty: it.qty,
                    rate: it.rate,
                    totalCost: it.totalCost,
                  })),
                },
              ]
            : deptName === "Stitching"
            ? [
                {
                  key: "trim",
                  label: "Trim Cost",
                  colHeader: "Material SKU",
                  formula: dObj.trimCost / qtyDenom,
                  real: dObj.trimCost / qtyDenom,
                  total: dObj.trimCost,
                  subRows: (dObj.trimItems || []).map((it) => ({
                    name: it.sku,
                    processName: it.processName || "-",
                    unit: it.unit || "PCS",
                    formulaRate: it.totalCost / qtyDenom,
                    realRate: it.totalCost / qtyDenom,
                    qty: it.qty,
                    rate: it.rate,
                    totalCost: it.totalCost,
                  })),
                },
              ]
            : [
                {
                  key: "fabric",
                  label: "Fabric Cost",
                  colHeader: "Material SKU",
                  formula: dObj.fabricCost / qtyDenom,
                  real: dObj.fabricCost / qtyDenom,
                  total: dObj.fabricCost,
                  subRows: (dObj.fabricItems || []).map((it) => ({
                    name: it.sku,
                    processName: it.processName || "-",
                    unit: it.unit || "MTR",
                    formulaRate: it.totalCost / qtyDenom,
                    realRate: it.totalCost / qtyDenom,
                    qty: it.qty,
                    rate: it.rate,
                    totalCost: it.totalCost,
                  })),
                },
                ...(dObj.trimCost > 0 || (dObj.trimItems || []).length > 0 || deptName === "Cutting"
                  ? [
                      {
                        key: "trim",
                        label: "Trim Cost",
                        colHeader: "Material SKU",
                        formula: dObj.trimCost / qtyDenom,
                        real: dObj.trimCost / qtyDenom,
                        total: dObj.trimCost,
                        subRows: (dObj.trimItems || []).map((it) => ({
                          name: it.sku,
                          processName: it.processName || "-",
                          unit: it.unit || "PCS",
                          formulaRate: it.totalCost / qtyDenom,
                          realRate: it.totalCost / qtyDenom,
                          qty: it.qty,
                          rate: it.rate,
                          totalCost: it.totalCost,
                        })),
                      },
                    ]
                  : []),
              ]),
          ...(dObj.processCost > 0 || (dObj.processItems || []).length > 0 || (dObj.fabricCost === 0 && dObj.trimCost === 0)
            ? [
                {
                  key: "process",
                  label: `${deptName} Cost`,
                  colHeader: "Process Name",
                  formula: dObj.processCost / qtyDenom,
                  real: dObj.processCost / qtyDenom,
                  total: dObj.processCost,
                  subRows: (dObj.processItems || []).map((it) => ({
                    name: it.processName,
                    processName: "",
                    unit: "PCS",
                    formulaRate: it.rate,
                    realRate: it.rate,
                    qty: it.qty,
                    rate: it.rate,
                    totalCost: it.totalCost,
                  })),
                },
              ]
            : []),
          ...(dObj.shortPcsCost > 0
            ? [
                {
                  key: "shortage",
                  label: "Shortage Cost",
                  colHeader: "Type",
                  formula: dObj.shortPcsCost / qtyDenom,
                  real: dObj.shortPcsCost / qtyDenom,
                  total: dObj.shortPcsCost,
                  subRows: (dObj.shortageItems || []).map((it) => ({
                    name: `${it.type} (${it.department})`,
                    processName: "",
                    unit: "PCS",
                    formulaRate: it.totalCost / qtyDenom,
                    realRate: it.totalCost / qtyDenom,
                    qty: it.shortQty,
                    rate: it.shortQty > 0 ? it.totalCost / it.shortQty : 0,
                    totalCost: it.totalCost,
                  })),
                },
              ]
            : []),
        ];

        const sumFormula = typeRows.reduce((s, r) => s + r.formula, 0);
        const sumReal = typeRows.reduce((s, r) => s + r.real, 0);
        const sumTotal = typeRows.reduce((s, r) => s + r.total, 0);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDeptModal(null)}
          >
            <div
              className="w-full max-w-6xl max-h-[90vh] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] shadow-2xl overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] shrink-0">
                <div className="text-sm font-black text-[#0A0E1A] dark:text-white">
                  {deptName}{" "}
                  <span className="font-semibold text-slate-400">
                    · {mItem.title}
                    {mItem.subTitle ? ` · ${mItem.subTitle}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDeptModalDetailOpen((v) => !v);
                      setDeptModalAccKey(null);
                    }}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:brightness-95 transition cursor-pointer"
                  >
                    <span>Detail</span>
                    {deptModalDetailOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeptModal(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#181B24] overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-right">As Per Formula</th>
                        <th className="py-3 px-4 text-right">Real</th>
                        <th className="py-3 px-4 text-right">Deviation</th>
                        <th className="py-3 px-4 text-right border-l border-[#E8C16D]/40 bg-[#FFF9EC]/60 dark:bg-[#1F180D]">
                          Total Cost
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                      {typeRows.map((row) => {
                        const expanded = !!deptModalExpanded[row.key];
                        const dev = row.formula - row.real;
                        return (
                          <React.Fragment key={row.key}>
                            <tr
                              onClick={() =>
                                setDeptModalExpanded((prev) => ({
                                  ...prev,
                                  [row.key]: !prev[row.key],
                                }))
                              }
                              className={`cursor-pointer transition ${
                                expanded
                                  ? "bg-[#FFF9EC]/80 dark:bg-[#24190C]"
                                  : "hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                              }`}
                            >
                              <td
                                className={`py-3 px-4 font-semibold ${
                                  expanded
                                    ? "text-[#B88728] dark:text-[#E8C16D]"
                                    : "text-[#0A0E1A] dark:text-white"
                                }`}
                              >
                                <span className="inline-flex items-center gap-2">
                                  {expanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                  )}
                                  <span>{row.label}</span>
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-[#0A0E1A] dark:text-slate-200">
                                {fmtRs(row.formula)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-[#0A0E1A] dark:text-slate-200">
                                {fmtRs(row.real)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-bold">
                                {Math.abs(dev) < 0.01 ? (
                                  <span className="text-[#0A0E1A] dark:text-slate-200">{fmtRs(0)}</span>
                                ) : dev > 0 ? (
                                  <span className="inline-flex items-center gap-0.5 text-emerald-500">
                                    <ArrowDown className="w-3 h-3" />
                                    {fmtRs(dev)}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 text-rose-500">
                                    <ArrowUp className="w-3 h-3" />
                                    {fmtRs(Math.abs(dev))}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-bold text-[#0A0E1A] dark:text-white border-l border-[#E8C16D]/40 bg-[#FFF9EC]/40 dark:bg-[#1F180D]/60">
                                {fmtRs(row.total)}
                              </td>
                            </tr>
                            <tr className="bg-white/60 dark:bg-[#12151E]">
                              <td colSpan={5} className="p-0 border-0">
                                <AnimatePresence initial={false}>
                                  {expanded && (
                                    <motion.div
                                      key={`dept-row-${row.key}`}
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: "auto", opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ duration: 0.25, ease: "easeInOut" }}
                                      className="overflow-hidden"
                                    >
                                      <div className="p-3 sm:p-4">
                                        <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#161B26] overflow-hidden">
                                          <table className="w-full text-left border-collapse text-xs">
                                            <thead>
                                              <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#1D2538] text-slate-700 dark:text-slate-200 font-bold">
                                                <th className="py-2.5 px-3">{row.colHeader}</th>
                                                <th className="py-2.5 px-3 text-right">Formula Rate</th>
                                                <th className="py-2.5 px-3 text-right">Real Rate</th>
                                                {(row.key === "fabric" || row.key === "trim" || row.key === "material") ? (
                                                  <>
                                                    <th className="py-2.5 px-3 border-l-2 border-amber-500/60 bg-[#FAF8F3] dark:bg-[#1A1A20]">
                                                      Process Name
                                                    </th>
                                                    <th className="py-2.5 px-3 text-right bg-[#FAF8F3] dark:bg-[#1A1A20]">
                                                      Consumption Qty
                                                    </th>
                                                  </>
                                                ) : (
                                                  <th className="py-2.5 px-3 text-right border-l-2 border-amber-500/60 bg-[#FAF8F3] dark:bg-[#1A1A20]">
                                                    Qty
                                                  </th>
                                                )}
                                                <th className="py-2.5 px-3 text-right bg-[#FAF8F3] dark:bg-[#1A1A20]">
                                                  Rate
                                                </th>
                                                <th className="py-2.5 px-3 text-right bg-[#FAF8F3] dark:bg-[#1A1A20]">
                                                  Total Cost
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                                              {row.subRows.length === 0 ? (
                                                <tr>
                                                  <td
                                                    colSpan={row.key === "fabric" || row.key === "trim" || row.key === "material" ? 7 : 6}
                                                    className="py-4 text-center text-slate-400"
                                                  >
                                                    No data available
                                                  </td>
                                                </tr>
                                              ) : (
                                                row.subRows.map((sr, sIdx) => (
                                                  <tr key={sIdx}>
                                                    <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white">
                                                      {sr.name}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-slate-200">
                                                      {fmtRs(sr.formulaRate)}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-slate-200">
                                                      {fmtRs(sr.realRate)}
                                                    </td>
                                                    {row.key === "fabric" || row.key === "trim" || row.key === "material" ? (
                                                      <>
                                                        <td className="py-2.5 px-3 border-l-2 border-amber-500/60 text-slate-600 dark:text-slate-300">
                                                          {sr.processName || "-"}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-slate-200">
                                                          <div className="font-bold">{sr.qty}</div>
                                                          <div className="text-[10px] text-slate-400">{sr.unit}</div>
                                                        </td>
                                                      </>
                                                    ) : (
                                                      <td className="py-2.5 px-3 text-right font-mono border-l-2 border-amber-500/60 text-[#0A0E1A] dark:text-slate-200">
                                                        {sr.qty}
                                                      </td>
                                                    )}
                                                    <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-slate-200">
                                                      {fmtRs(sr.rate)}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                                                      {fmtRs(sr.totalCost)}
                                                    </td>
                                                  </tr>
                                                ))
                                              )}
                                            </tbody>
                                            <tfoot>
                                              <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#11151E] font-bold text-[#0A0E1A] dark:text-white">
                                                <td className="py-2.5 px-3">
                                                  {row.key === "fabric" || row.key === "trim" || row.key === "material"
                                                    ? "Total"
                                                    : "Total (Sum of rates)"}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono">
                                                  {fmtRs(row.subRows.reduce((s, r) => s + r.formulaRate, 0))}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono">
                                                  {fmtRs(row.subRows.reduce((s, r) => s + r.realRate, 0))}
                                                </td>
                                                {row.key === "fabric" || row.key === "trim" || row.key === "material" ? (
                                                  <>
                                                    <td className="py-2.5 px-3 border-l-2 border-amber-500/60" />
                                                    <td className="py-2.5 px-3" />
                                                  </>
                                                ) : (
                                                  <td className="py-2.5 px-3 border-l-2 border-amber-500/60" />
                                                )}
                                                <td className="py-2.5 px-3 text-right font-mono">
                                                  {fmtRs(row.subRows.reduce((s, r) => s + r.rate, 0))}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono">
                                                  {fmtRs(row.subRows.reduce((s, r) => s + r.totalCost, 0))}
                                                </td>
                                              </tr>
                                            </tfoot>
                                          </table>
                                        </div>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F19] font-bold text-[#0A0E1A] dark:text-white">
                        <td className="py-3 px-4">Total</td>
                        <td className="py-3 px-4 text-right font-mono">{fmtRs(sumFormula)}</td>
                        <td className="py-3 px-4 text-right font-mono">{fmtRs(sumReal)}</td>
                        <td className="py-3 px-4 text-right font-mono">
                          {fmtRs(Math.abs(sumFormula - sumReal))}
                        </td>
                        <td className="py-3 px-4 text-right font-mono border-l border-[#E8C16D]/40 bg-[#FFF9EC]/60 dark:bg-[#1F180D]">
                          {fmtRs(sumTotal)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Expandable Department - Cost Analysis inside Modal */}
                <AnimatePresence initial={false}>
                  {deptModalDetailOpen && (() => {
                    const modalBreakup =
                      deptName === "Cutting"
                        ? [
                            { accKey: "fabric" as const, label: "Fabric Cost", val: dObj.fabricCost },
                            { accKey: "trim" as const, label: "Trim Cost", val: dObj.trimCost },
                            { accKey: "process" as const, label: "Cutting Cost", val: dObj.processCost },
                            { accKey: null, label: "Additional Cost", val: 0 },
                            { accKey: "shortage" as const, label: "Shortage Cost", val: dObj.shortPcsCost },
                          ]
                        : deptName === "Stitching"
                        ? [
                            { accKey: "trim" as const, label: "Trim Cost", val: dObj.trimCost },
                            { accKey: "process" as const, label: "Stitching Cost", val: dObj.processCost },
                            { accKey: null, label: "Additional Cost", val: 0 },
                            { accKey: "shortage" as const, label: "Shortage Cost", val: dObj.shortPcsCost },
                          ]
                        : [
                            { accKey: "material" as const, label: "Material Cost", val: dObj.fabricCost + dObj.trimCost },
                            { accKey: "process" as const, label: `${deptName} Cost`, val: dObj.processCost },
                            { accKey: null, label: "Additional Cost", val: 0 },
                            { accKey: "shortage" as const, label: "Shortage Cost", val: dObj.shortPcsCost },
                          ];

                    const modalAccordions =
                      deptName === "Cutting"
                        ? [
                            { key: "fabric" as const, title: "Fabric Details", kind: "material" as const },
                            { key: "trim" as const, title: "Trim Details", kind: "material" as const },
                            { key: "process" as const, title: "Cutting Details", kind: "process" as const },
                            { key: "shortage" as const, title: "Shortage Details", kind: "shortage" as const },
                          ]
                        : deptName === "Stitching"
                        ? [
                            { key: "trim" as const, title: "Trim Details", kind: "material" as const },
                            { key: "process" as const, title: "Stitching Details", kind: "process" as const },
                            { key: "shortage" as const, title: "Shortage Details", kind: "shortage" as const },
                          ]
                        : [
                            { key: "material" as const, title: "Material Details", kind: "material" as const },
                            { key: "process" as const, title: `${deptName} Details`, kind: "process" as const },
                            { key: "shortage" as const, title: "Shortage Details", kind: "shortage" as const },
                          ];

                    const mFabricRows = dObj.fabricItems || [];
                    const mTrimRows = dObj.trimItems || [];
                    const mMaterialRows = [...mFabricRows, ...mTrimRows];
                    const mProcessRows = dObj.processItems || [];
                    const mShortageRows = dObj.shortageItems || [];

                    return (
                      <motion.div
                        key="modal-dept-detail"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#181B24] p-4 space-y-3">
                          <div className="text-xs font-black text-[#0A0E1A] dark:text-white">
                            Department - Cost Analysis
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                            {/* Left: Product Detail + Cost Breakup */}
                            <div className="lg:col-span-4 space-y-2.5 text-xs">
                              <div className="rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#14171F] p-3.5 space-y-2">
                                <div className="font-semibold text-slate-500 dark:text-slate-400">
                                  {deptName} Product Detail
                                </div>
                                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                  <span className="font-semibold">Process Qty.</span>
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {qtyDenom} Pcs.
                                  </span>
                                </div>
                                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                  <span className="font-semibold">Total Cost.</span>
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {fmtRs(dObj.totalCost)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                  <span className="font-semibold">{deptName} Cost / Unit.</span>
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {fmtRs(dObj.totalCost / qtyDenom)}
                                  </span>
                                </div>
                              </div>

                              <div className="rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#14171F] p-3.5 space-y-2">
                                <div className="font-semibold text-slate-500 dark:text-slate-400 pb-1">
                                  Cost Breakup
                                </div>
                                {modalBreakup.map((br, bi) => {
                                  const isLast = bi === modalBreakup.length - 1;
                                  const active = br.accKey && deptModalAccKey === br.accKey;
                                  const rowCls = `w-full flex justify-between text-left ${
                                    isLast
                                      ? ""
                                      : "pb-2 border-b border-[#E7E0D2]/60 dark:border-white/[0.06]"
                                  } ${br.accKey ? "cursor-pointer" : ""}`;
                                  return br.accKey ? (
                                    <button
                                      key={br.label}
                                      type="button"
                                      onClick={() =>
                                        setDeptModalAccKey((prev) =>
                                          prev === br.accKey ? null : br.accKey
                                        )
                                      }
                                      className={rowCls}
                                    >
                                      <span
                                        className={`font-semibold ${
                                          active
                                            ? "text-[#B88728] dark:text-[#E8C16D]"
                                            : "text-slate-600 dark:text-slate-300"
                                        }`}
                                      >
                                        {br.label}
                                      </span>
                                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                        {fmtRs(br.val)}
                                      </span>
                                    </button>
                                  ) : (
                                    <div key={br.label} className={rowCls}>
                                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                                        {br.label}
                                      </span>
                                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                        {fmtRs(br.val)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Right: Accordions */}
                            <div className="lg:col-span-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#14171F] divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.08] overflow-hidden">
                              {modalAccordions.map((acc) => {
                                const isOpen = deptModalAccKey === acc.key;
                                return (
                                  <div key={acc.key}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeptModalAccKey((prev) =>
                                          prev === acc.key ? null : acc.key
                                        )
                                      }
                                      className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                                    >
                                      <span
                                        className={
                                          isOpen
                                            ? "text-[#B88728] dark:text-[#E8C16D]"
                                            : "text-[#0A0E1A] dark:text-white"
                                        }
                                      >
                                        {acc.title}
                                      </span>
                                      {isOpen ? (
                                        <ChevronUp className="w-4 h-4 text-slate-400" />
                                      ) : (
                                        <ChevronDown className="w-4 h-4 text-slate-400" />
                                      )}
                                    </button>

                                    <AnimatePresence initial={false}>
                                      {isOpen && (
                                        <motion.div
                                          key={`modal-${acc.key}`}
                                          initial={{ height: 0, opacity: 0 }}
                                          animate={{ height: "auto", opacity: 1 }}
                                          exit={{ height: 0, opacity: 0 }}
                                          transition={{ duration: 0.25, ease: "easeInOut" }}
                                          className="overflow-hidden"
                                        >
                                          <div className="px-3 pb-3 pt-1">
                                            <div className="rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F19] overflow-x-auto">
                                              {acc.kind === "material" ? (() => {
                                                const rows =
                                                  acc.key === "fabric"
                                                    ? mFabricRows
                                                    : acc.key === "trim"
                                                    ? mTrimRows
                                                    : mMaterialRows;
                                                const tRate = rows.reduce((s, r) => s + r.rate, 0);
                                                const tAmt = rows.reduce((s, r) => s + r.totalCost, 0);
                                                return (
                                                  <table className="w-full text-left border-collapse text-xs">
                                                    <thead>
                                                      <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                                                        <th className="py-2 px-3 w-10">No.</th>
                                                        <th className="py-2 px-3">Material SKU.</th>
                                                        <th className="py-2 px-3">Process Name</th>
                                                        <th className="py-2 px-3 text-right">Consumption Qty</th>
                                                        <th className="py-2 px-3 text-right">Rate</th>
                                                        <th className="py-2 px-3 text-right">Total Cost</th>
                                                      </tr>
                                                    </thead>
                                                    <tbody>
                                                      {rows.length === 0 ? (
                                                        <tr>
                                                          <td colSpan={6} className="py-6 text-center text-slate-400">
                                                            No data available
                                                          </td>
                                                        </tr>
                                                      ) : (
                                                        rows.map((r, i) => (
                                                          <tr key={i} className="border-b border-slate-100 dark:border-white/[0.05]">
                                                            <td className="py-2 px-3 font-mono text-slate-400">{i + 1}</td>
                                                            <td className="py-2 px-3 font-semibold text-[#0A0E1A] dark:text-white">{r.sku}</td>
                                                            <td className="py-2 px-3 text-slate-500 dark:text-slate-300">{r.processName || "-"}</td>
                                                            <td className="py-2 px-3 text-right font-mono">{r.qty} {r.unit}</td>
                                                            <td className="py-2 px-3 text-right font-mono">{fmtRs(r.rate)}</td>
                                                            <td className="py-2 px-3 text-right font-mono font-bold">{fmtRs(r.totalCost)}</td>
                                                          </tr>
                                                        ))
                                                      )}
                                                    </tbody>
                                                    <tfoot>
                                                      <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold">
                                                        <td className="py-2 px-3">{rows.length > 0 ? `Total. ${rows.length}` : ""}</td>
                                                        <td colSpan={3} />
                                                        <td className="py-2 px-3 text-right font-mono">Total. {fmtRs(tRate)}</td>
                                                        <td className="py-2 px-3 text-right font-mono">Total. {fmtRs(tAmt)}</td>
                                                      </tr>
                                                    </tfoot>
                                                  </table>
                                                );
                                              })() : acc.kind === "process" ? (() => {
                                                const tRate = mProcessRows.reduce((s, r) => s + r.rate, 0);
                                                const tAmt = mProcessRows.reduce((s, r) => s + r.totalCost, 0);
                                                return (
                                                  <table className="w-full text-left border-collapse text-xs">
                                                    <thead>
                                                      <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                                                        <th className="py-2 px-3 w-10">No.</th>
                                                        <th className="py-2 px-3">Process Name</th>
                                                        <th className="py-2 px-3 text-right">Qty</th>
                                                        <th className="py-2 px-3 text-right">Rate</th>
                                                        <th className="py-2 px-3 text-right">Total Cost</th>
                                                      </tr>
                                                    </thead>
                                                    <tbody>
                                                      {mProcessRows.length === 0 ? (
                                                        <tr>
                                                          <td colSpan={5} className="py-6 text-center text-slate-400">
                                                            No data available
                                                          </td>
                                                        </tr>
                                                      ) : (
                                                        mProcessRows.map((r, i) => (
                                                          <tr key={i} className="border-b border-slate-100 dark:border-white/[0.05]">
                                                            <td className="py-2 px-3 font-mono text-slate-400">{i + 1}</td>
                                                            <td className="py-2 px-3 font-semibold text-[#0A0E1A] dark:text-white">{r.processName}</td>
                                                            <td className="py-2 px-3 text-right font-mono">{r.qty}</td>
                                                            <td className="py-2 px-3 text-right font-mono">{fmtRs(r.rate)}</td>
                                                            <td className="py-2 px-3 text-right font-mono font-bold">{fmtRs(r.totalCost)}</td>
                                                          </tr>
                                                        ))
                                                      )}
                                                    </tbody>
                                                    <tfoot>
                                                      <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold">
                                                        <td className="py-2 px-3">{mProcessRows.length > 0 ? `Total. ${mProcessRows.length}` : ""}</td>
                                                        <td colSpan={2} />
                                                        <td className="py-2 px-3 text-right font-mono">Total. {fmtRs(tRate)}</td>
                                                        <td className="py-2 px-3 text-right font-mono">Total. {fmtRs(tAmt)}</td>
                                                      </tr>
                                                    </tfoot>
                                                  </table>
                                                );
                                              })() : (() => {
                                                const tAmt = mShortageRows.reduce((s, r) => s + r.totalCost, 0);
                                                return (
                                                  <table className="w-full text-left border-collapse text-xs">
                                                    <thead>
                                                      <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-200 font-bold">
                                                        <th className="py-2 px-3 w-10">No.</th>
                                                        <th className="py-2 px-3">type</th>
                                                        <th className="py-2 px-3 text-right">Short Qty</th>
                                                        <th className="py-2 px-3 text-right">Department Short</th>
                                                        <th className="py-2 px-3 text-right">Total Cost</th>
                                                      </tr>
                                                    </thead>
                                                    <tbody>
                                                      {mShortageRows.length === 0 ? (
                                                        <tr>
                                                          <td colSpan={5} className="py-6 text-center text-slate-400">
                                                            No data available
                                                          </td>
                                                        </tr>
                                                      ) : (
                                                        mShortageRows.map((r, i) => (
                                                          <tr key={i} className="border-b border-slate-100 dark:border-white/[0.05]">
                                                            <td className="py-2 px-3 font-mono text-slate-400">{i + 1}</td>
                                                            <td className="py-2 px-3 font-semibold text-[#0A0E1A] dark:text-white">{r.type}</td>
                                                            <td className="py-2 px-3 text-right font-mono">{r.shortQty}</td>
                                                            <td className="py-2 px-3 text-right">{r.department}</td>
                                                            <td className="py-2 px-3 text-right font-mono font-bold text-rose-500">{fmtRs(r.totalCost)}</td>
                                                          </tr>
                                                        ))
                                                      )}
                                                    </tbody>
                                                    <tfoot>
                                                      <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold">
                                                        <td className="py-2 px-3">{mShortageRows.length > 0 ? `Total. ${mShortageRows.length}` : ""}</td>
                                                        <td colSpan={2} />
                                                        <td className="py-2 px-3 text-right font-mono">Total. {fmtRs(0)}</td>
                                                        <td className="py-2 px-3 text-right font-mono">Total. {fmtRs(tAmt)}</td>
                                                      </tr>
                                                    </tfoot>
                                                  </table>
                                                );
                                              })()}
                                            </div>
                                          </div>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>
              </div>
            </div>
          </div>
        );
      })()}
    </DashboardLayout>
  );
}
