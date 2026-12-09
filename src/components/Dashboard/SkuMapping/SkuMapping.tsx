"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Barcode } from "lucide-react";
import { coordinateTableWheelScroll } from "@/utils/tableScrollCoordinator";

import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { SkuMapping } from "./types/skuMapping.types";

import Toolbar from "./components/Toolbar";
import SkuMappingTable from "./components/SkuMappingTable";
import ImportSkuMappingModal from "./components/ImportModal";
import SkuMappingModal from "./components/SkuMappingModal";
import DeleteSkuMappingModal from "./components/DeleteSkuMappingModal";
import { useSkuMappings } from "./hooks/useSkuMappings";
import GenerateSheetModal from "./components/GenerateSheetModal";

export default function SkuMappingPage() {
  const [importOpen, setImportOpen] = useState(false);
  const [generateSheetOpen, setGenerateSheetOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [selectedSku, setSelectedSku] = useState<SkuMapping | null>(null);
  const [search, setSearch] = useState("");

  const [page] = useState(1);
  const [pageSize] = useState(10);

  const { data } = useSkuMappings({
    page,
    limit: pageSize,
    search,
  });

  // Scroll & Height coordinator refs & state
  const containerRef = useRef<HTMLDivElement>(null);
  const headerCardRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const [tableMaxHeight, setTableMaxHeight] = useState<number | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkDesktop = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    checkDesktop();
    window.addEventListener("resize", checkDesktop);
    return () => window.removeEventListener("resize", checkDesktop);
  }, []);

  // Calculate available height inside the scroll container so that the
  // Header Card and Toolbar stay fixed at the top, and the table takes
  // the remaining viewport height and scrolls internally.
  const calculateHeight = useCallback(() => {
    if (typeof window === "undefined" || window.innerWidth < 1024) {
      setTableMaxHeight(null);
      return;
    }
    if (!containerRef.current) return;
    const scrollContainer = containerRef.current.closest(".overflow-y-auto") as HTMLElement | null;
    if (!scrollContainer) return;

    const style = window.getComputedStyle(scrollContainer);
    const paddingTop = parseFloat(style.paddingTop) || 0;
    const paddingBottom = parseFloat(style.paddingBottom) || 0;

    const available = scrollContainer.clientHeight - paddingTop - paddingBottom;
    if (available > 320) {
      const headerHeight = headerCardRef.current?.offsetHeight || 88;
      const toolbarHeight = toolbarRef.current?.offsetHeight || 60;
      const gap = 48; // 2x gap-6 = 48px
      const maxForTable = available - headerHeight - toolbarHeight - gap;
      if (maxForTable > 160) {
        setTableMaxHeight(Math.floor(maxForTable));
      }
    }
  }, []);

  useEffect(() => {
    calculateHeight();

    const timer = setTimeout(calculateHeight, 150);

    const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
    window.addEventListener("resize", calculateHeight);

    let resizeObserver: ResizeObserver | null = null;
    if (scrollContainer && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        calculateHeight();
      });
      resizeObserver.observe(scrollContainer);
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", calculateHeight);
      resizeObserver?.disconnect();
    };
  }, [calculateHeight]);

  useEffect(() => {
    calculateHeight();
  }, [data?.pagination.total, search, calculateHeight]);

  // Seamless scroll coordinator:
  // 1. Table scrolls internally when scrolling down/up.
  // 2. If table finishes scrolling or reaches top, page scrolls smoothly up or down.
  // 3. Wheel events outside table (over header card / toolbar) forward to table.
  useEffect(() => {
    const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
    if (!scrollContainer) return;

    const onWheel = (e: WheelEvent) => {
      coordinateTableWheelScroll({
        e,
        scrollContainer,
        tableContainer: tableContainerRef.current,
      });
    };

    scrollContainer.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      scrollContainer.removeEventListener("wheel", onWheel);
    };
  }, []);

  return (
    <DashboardLayout title="Godown Inventory Sheet">
      <div ref={containerRef} className="flex flex-col gap-4 sm:gap-6 font-sans text-slate-900 dark:text-slate-100">
        {/* Top Header Card (locked at top) */}
        <div
          ref={headerCardRef}
          className="shrink-0 rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Barcode className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Manage Label Printing and SKU Mappings
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
                  Manage SKU barcode mappings and generate godown inventory sheets for warehouse operations.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div ref={toolbarRef} className="shrink-0">
          <Toolbar
            search={search}
            total={data?.pagination.total ?? 0}
            onSearchChange={setSearch}
            onImport={() => setImportOpen(true)}
            onGenerateSheet={() => setGenerateSheetOpen(true)}
          />
        </div>

        {/* Table Container (takes remaining height and scrolls internally) */}
        <div
          className="flex flex-col min-h-0 flex-1"
          style={{
            maxHeight: isDesktop && tableMaxHeight ? `${tableMaxHeight}px` : undefined,
          }}
        >
          <SkuMappingTable
            search={search}
            tableContainerRef={tableContainerRef}
            onEdit={(row) => {
              setSelectedSku(row);
              setEditOpen(true);
            }}
            onDelete={(row) => {
              setSelectedSku(row);
              setDeleteOpen(true);
            }}
          />
        </div>
      </div>

      <ImportSkuMappingModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
      />

      <SkuMappingModal
        open={editOpen}
        skuMapping={selectedSku}
        onClose={() => setEditOpen(false)}
      />

      <DeleteSkuMappingModal
        open={deleteOpen}
        skuMapping={selectedSku}
        onClose={() => setDeleteOpen(false)}
      />

      <GenerateSheetModal
        open={generateSheetOpen}
        onClose={() => setGenerateSheetOpen(false)}
      />
    </DashboardLayout>
  );
}
