"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  Box,
  Columns3,
  Download,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import {
  departmentStatusService,
  type DepartmentStatusResponse,
  type LotCuttingDetailResponse,
  type LotPlanningResponse,
  type LotStageDetailResponse,
} from "./services/departmentStatus.service";
import {
  appendDepartmentSheet,
  downloadWorkbook,
  exportDepartmentExcel,
  getDeptIcon,
} from "./components/departmentStatus/departmentStatusUtils";
import {
  BoardLotCard,
  CuttingTable,
  PipelineMatrixView,
  ProductionTable,
  StageTable,
} from "./components/departmentStatus/DepartmentBoardAndTables";
import {
  CuttingDetailModal,
  PlanningModal,
  StageDetailModal,
} from "./components/departmentStatus/DepartmentModals";

type ViewMode = "board" | "table" | "pipeline";

export default function DepartmentStatusView() {
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DepartmentStatusResponse | null>(null);

  const [department, setDepartment] = useState("");
  const [masterSku, setMasterSku] = useState("");
  const [productSku, setProductSku] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [maxPendingQty, setMaxPendingQty] = useState("");

  // Production Card -> Planning Modal state
  const [planningOpen, setPlanningOpen] = useState(false);
  const [planningLoading, setPlanningLoading] = useState(false);
  const [planningData, setPlanningData] = useState<LotPlanningResponse | null>(null);
  const [selectedFabrics, setSelectedFabrics] = useState<string[]>([]);
  const [selectedTrims, setSelectedTrims] = useState<string[]>([]);
  const [fabricUserId, setFabricUserId] = useState("");
  const [trimUserId, setTrimUserId] = useState("");
  const [sendingSection, setSendingSection] = useState<"Fabric" | "Trim" | null>(null);
  const [togglingComplete, setTogglingComplete] = useState(false);

  // Cutting Card -> Cutting Detail Modal state
  const [cuttingOpen, setCuttingOpen] = useState(false);
  const [cuttingLoading, setCuttingLoading] = useState(false);
  const [cuttingData, setCuttingData] = useState<LotCuttingDetailResponse | null>(null);

  // Pre Stitching / Stitching / Pre Finishing / Finishing Card -> Stage Detail Modal state
  const [stageOpen, setStageOpen] = useState(false);
  const [stageLoading, setStageLoading] = useState(false);
  const [stageTitle, setStageTitle] = useState("Stage Details");
  const [stageData, setStageData] = useState<LotStageDetailResponse | null>(null);

  const openCuttingModal = useCallback(async (targetLotNo: string) => {
    setCuttingOpen(true);
    setCuttingData(null);
    setCuttingLoading(true);
    try {
      const res = await departmentStatusService.getLotCuttingDetail(targetLotNo);
      setCuttingData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load cutting details.");
    } finally {
      setCuttingLoading(false);
    }
  }, []);

  const openStageModal = useCallback(async (deptName: string, targetLotNo: string) => {
    setStageOpen(true);
    setStageTitle(deptName.replace(/\s+/g, ""));
    setStageData(null);
    setStageLoading(true);
    try {
      const res = await departmentStatusService.getLotStageDetail(deptName, targetLotNo);
      setStageData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to load ${deptName} details.`);
    } finally {
      setStageLoading(false);
    }
  }, []);

  const openPlanningModal = useCallback(async (targetLotNo: string) => {
    setPlanningOpen(true);
    setPlanningData(null);
    setPlanningLoading(true);
    setSelectedFabrics([]);
    setSelectedTrims([]);
    setFabricUserId("");
    setTrimUserId("");
    try {
      const res = await departmentStatusService.getLotPlanning(targetLotNo);
      setPlanningData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load planning details.");
    } finally {
      setPlanningLoading(false);
    }
  }, []);

  const handleRePlanning = async () => {
    if (!planningData?.lotNo) return;
    setPlanningLoading(true);
    try {
      const res = await departmentStatusService.getLotPlanning(planningData.lotNo);
      setPlanningData(res);
      toast.success("Planning refreshed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to refresh planning.");
    } finally {
      setPlanningLoading(false);
    }
  };

  const handleTogglePlanningComplete = async () => {
    if (!planningData || togglingComplete) return;
    const nextVal = !planningData.isPlanningComplete;
    setTogglingComplete(true);
    try {
      await departmentStatusService.togglePlanningComplete(planningData.lotNo, nextVal);
      setPlanningData((prev) => (prev ? { ...prev, isPlanningComplete: nextVal } : prev));
      toast.success(nextVal ? "Planning marked as complete." : "Planning marked as incomplete.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update planning status.");
    } finally {
      setTogglingComplete(false);
    }
  };

  const handleSendPlanningNotify = async (section: "Fabric" | "Trim") => {
    if (!planningData) return;
    const targetUserId = section === "Fabric" ? fabricUserId : trimUserId;
    const skus = section === "Fabric" ? selectedFabrics : selectedTrims;
    if (!targetUserId) {
      toast.error("Please select a user.");
      return;
    }
    if (skus.length === 0) {
      toast.error(`Please select at least one ${section.toLowerCase()} item.`);
      return;
    }
    setSendingSection(section);
    try {
      await departmentStatusService.notifyPlanningUser(planningData.lotNo, {
        targetUserId,
        section,
        skus,
      });
      toast.success(`Notification sent for ${skus.length} ${section.toLowerCase()} item(s).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send notification.");
    } finally {
      setSendingSection(null);
    }
  };

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await departmentStatusService.getStatus({
        department,
        masterSku,
        productSku,
        lotNo,
        maxPendingQty,
      });
      setData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load department status.");
    } finally {
      setLoading(false);
    }
  }, [department, masterSku, productSku, lotNo, maxPendingQty]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleReset = () => {
    setDepartment("");
    setMasterSku("");
    setProductSku("");
    setLotNo("");
    setMaxPendingQty("");
  };

  const handleDownloadAll = async () => {
    const depts = data?.departments || [];
    if (depts.length === 0) {
      toast.error("No data to download.");
      return;
    }
    const wb = new ExcelJS.Workbook();
    for (const d of depts) {
      if (d.items.length > 0 || depts.length === 1) {
        appendDepartmentSheet(wb, d);
      }
    }
    if (wb.worksheets.length === 0 && depts[0]) {
      appendDepartmentSheet(wb, depts[0]);
    }
    await downloadWorkbook(wb, "department-status-report.xlsx");
  };

  const filteredProductSkus = useMemo(() => {
    const all = data?.filterOptions.productSkus || [];
    if (!masterSku) return all;
    const prefix = masterSku.toLowerCase();
    return all.filter((s) => s.toLowerCase().startsWith(prefix));
  }, [data, masterSku]);

  const departments = data?.departments || [];
  const pipelineLots = data?.pipelineLots || [];
  const pipelineStages = ["Cutting", "Pre Stitching", "Stitching", "Pre Finishing", "Finishing"];

  return (
    <DashboardLayout title="Department Status">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden">
        {/* Top Header + Filter Bar (OrderOS Card Style) */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                Department Status
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Detailed department status reports.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="w-[190px]">
                <label className="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Department</span>
                </label>
                <ThemeSelectDropdown
                  value={department}
                  onChange={setDepartment}
                  options={[
                    { value: "", label: "All Departments" },
                    ...(data?.filterOptions.departments || []).map((d) => ({ value: d, label: d })),
                  ]}
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <div className="w-[215px]">
                <label className="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <Tag className="w-3.5 h-3.5" />
                  <span>Master SKU</span>
                </label>
                <ThemeSelectDropdown
                  value={masterSku}
                  onChange={(v) => {
                    setMasterSku(v);
                    setProductSku("");
                  }}
                  options={[
                    { value: "", label: "All Master SKUs" },
                    ...(data?.filterOptions.masterSkus || []).map((m) => ({ value: m, label: m })),
                  ]}
                  searchable
                  searchPlaceholder="Search master SKU..."
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <div className="w-[235px]">
                <label className="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <Package className="w-3.5 h-3.5" />
                  <span>Product SKU</span>
                </label>
                <ThemeSelectDropdown
                  value={productSku}
                  onChange={setProductSku}
                  options={[
                    { value: "", label: "All Product SKUs" },
                    ...filteredProductSkus.map((s) => ({ value: s, label: s })),
                  ]}
                  searchable
                  searchPlaceholder="Search product SKU..."
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <div className="w-[190px]">
                <label className="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <Box className="w-3.5 h-3.5" />
                  <span>Lot No</span>
                </label>
                <ThemeSelectDropdown
                  value={lotNo}
                  onChange={setLotNo}
                  options={[
                    { value: "", label: "All Lot Numbers" },
                    ...(data?.filterOptions.lotNos || []).map((l) => ({ value: l, label: l })),
                  ]}
                  searchable
                  searchPlaceholder="Search lot No..."
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <div className="w-[140px]">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Pending Qty (≤)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPendingQty}
                  onChange={(e) => setMaxPendingQty(e.target.value)}
                  placeholder="Max qty"
                  className="w-full h-11 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                />
              </div>

              <button
                type="button"
                onClick={fetchStatus}
                title="Refresh"
                className="grid h-11 w-11 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="h-11 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadAll}
                className="h-11 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </section>

        {/* Main Content */}
        {loading && !data ? (
          <div className="py-24 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading department status...</span>
          </div>
        ) : departments.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-400">
            No department records found for the selected filters.
          </div>
        ) : viewMode === "board" ? (
          <div className="flex-1 min-h-0 flex gap-4 overflow-x-auto pb-1 items-stretch custom-scrollbar">
            {departments.map((dept) => (
              <div
                key={dept.name}
                className="w-[500px] shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex flex-col h-full max-h-full"
              >
                <div className="p-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {getDeptIcon(dept.name)}
                      <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                        {dept.name}
                      </h2>
                    </div>
                    <span className="px-2 py-0.5 rounded-md border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#14171F] text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200">
                      {dept.lotCount} Lots
                    </span>
                  </div>

                  {dept.name !== "Production" && (
                    <>
                      <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                        <div>
                          <div className="text-slate-600 dark:text-slate-400 font-bold">Issue</div>
                          <div className="font-black text-[#0A0E1A] dark:text-white">
                            {dept.summary.issued}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-600 dark:text-slate-400 font-bold">
                            In-Process
                          </div>
                          <div className="font-black text-[#0A0E1A] dark:text-white">
                            {dept.summary.inProcess}
                          </div>
                        </div>
                        <div>
                          <div className="text-emerald-600 dark:text-emerald-500 font-bold">
                            Completed
                          </div>
                          <div className="font-black text-emerald-600 dark:text-emerald-500">
                            {dept.summary.completed}
                          </div>
                        </div>
                        <div>
                          <div className="text-rose-600 dark:text-rose-500 font-bold">Short</div>
                          <div className="font-black text-rose-600 dark:text-rose-500">
                            {dept.summary.short} ({dept.summary.shortPct}%)
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#E8C16D] rounded-full"
                            style={{ width: `${Math.min(100, dept.summary.completionPct)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          {dept.summary.completionPct}%
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1 custom-scrollbar">
                  {dept.items.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      No lots in this stage
                    </div>
                  ) : (
                    dept.items.map((item) => (
                      <BoardLotCard
                        key={`${dept.name}-${item.lotNo}`}
                        deptName={dept.name}
                        item={item}
                        onClick={
                          dept.name === "Production"
                            ? () => openPlanningModal(item.lotNo)
                            : dept.name === "Cutting"
                            ? () => openCuttingModal(item.lotNo)
                            : ["Pre Stitching", "Stitching", "Pre Finishing", "Finishing"].includes(
                                dept.name
                              )
                            ? () => openStageModal(dept.name, item.lotNo)
                            : undefined
                        }
                      />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : viewMode === "table" ? (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1 pb-12 custom-scrollbar">
            {departments.map((dept) => (
              <div
                key={dept.name}
                className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {getDeptIcon(dept.name)}
                    <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                      {dept.name}
                    </h2>
                    <span className="px-2 py-0.5 rounded-md border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#14171F] text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200">
                      {dept.lotCount} Lots
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => exportDepartmentExcel(dept)}
                    className="h-8 px-3 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#14171F] text-xs font-bold text-[#0A0E1A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>

                <div className="overflow-auto max-h-[360px] custom-scrollbar">
                  {dept.name === "Production" ? (
                    <ProductionTable items={dept.items} />
                  ) : dept.name === "Cutting" ? (
                    <CuttingTable items={dept.items} />
                  ) : (
                    <StageTable deptName={dept.name} items={dept.items} />
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <PipelineMatrixView
            pipelineLots={pipelineLots}
            pipelineStages={pipelineStages}
            onClickProduction={openPlanningModal}
            onClickCutting={openCuttingModal}
            onClickStage={openStageModal}
          />
        )}

        {/* Bottom-right Floating 3-Mode View Switcher */}
        <div className="fixed bottom-5 right-6 z-40 inline-flex items-center gap-1 p-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.14] bg-white/95 dark:bg-[#14171F]/95 shadow-xl backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setViewMode("board")}
            title="Board View"
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              viewMode === "board"
                ? "bg-[#E8C16D] text-[#0A0E1A]"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            title="Table View"
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              viewMode === "table"
                ? "bg-[#E8C16D] text-[#0A0E1A]"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("pipeline")}
            title="Pipeline View"
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              viewMode === "pipeline"
                ? "bg-[#E8C16D] text-[#0A0E1A]"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <Columns3 className="w-4 h-4" />
          </button>
        </div>

        <PlanningModal
          open={planningOpen}
          loading={planningLoading}
          data={planningData}
          selectedFabrics={selectedFabrics}
          setSelectedFabrics={setSelectedFabrics}
          selectedTrims={selectedTrims}
          setSelectedTrims={setSelectedTrims}
          fabricUserId={fabricUserId}
          setFabricUserId={setFabricUserId}
          trimUserId={trimUserId}
          setTrimUserId={setTrimUserId}
          sendingSection={sendingSection}
          togglingComplete={togglingComplete}
          onClose={() => setPlanningOpen(false)}
          onRePlanning={handleRePlanning}
          onToggleComplete={handleTogglePlanningComplete}
          onSendNotify={handleSendPlanningNotify}
        />

        <CuttingDetailModal
          open={cuttingOpen}
          loading={cuttingLoading}
          data={cuttingData}
          onClose={() => setCuttingOpen(false)}
        />

        <StageDetailModal
          open={stageOpen}
          loading={stageLoading}
          stageTitle={stageTitle}
          data={stageData}
          onClose={() => setStageOpen(false)}
        />
      </div>
    </DashboardLayout>
  );
}
