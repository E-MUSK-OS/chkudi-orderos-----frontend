"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { Download, Eye, Image as ImageIcon, Trash2, User } from "lucide-react";

import { getColumns } from "./columns";
import DataTable from "./DataTable";
import PreviewDialog from "./PreviewDialog";
import Toolbar from "./Toolbar";
import Pagination from "@/components/ui/Pagination";
import CopyButton from "@/components/ui/CopyButton";
import DeleteModal from "./DeleteModal";

import { useVMS } from "../hooks/useVMS";
import { useOperators } from "@/components/Dashboard/vms/Admin/User/operator/hooks/useOperators";
import { useAccounts } from "@/components/Dashboard/vms/Admin/Account/hooks/useAccounts";
import type { VMSItem } from "../types";
import { API_BASE_URL } from "@/lib/config";

const getFullUrl = (url?: string | null) => {
  if (!url) return undefined;

  if (url.startsWith("http")) {
    return url;
  }

  return `${API_BASE_URL}${url}`;
};

interface VMSListProps {
  tableContainerRef?: React.RefObject<HTMLDivElement | null>;
}

const VMSList: React.FC<VMSListProps> = ({ tableContainerRef }) => {
  // ===========================
  // API
  // ===========================

  const { data, loading, refetch, deleteVMS } = useVMS();

  const { operators, fetchOperators } = useOperators();
  const { accounts, fetchAccounts } = useAccounts();

  // ===========================
  // State
  // ===========================

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [selectedItem, setSelectedItem] = useState<VMSItem | null>(null);

  const [fromDate, setFromDate] = useState<Date | undefined>();
  const [toDate, setToDate] = useState<Date | undefined>();

  const [operator, setOperator] = useState("");
  const [account, setAccount] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const [previewOpen, setPreviewOpen] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);

  // ===========================
  // Preview
  // ===========================

  const handlePreview = (item: VMSItem) => {
    setSelectedItem(item);
    setPreviewOpen(true);
  };

  // ===========================
  // Operator Options
  // ===========================

  const operatorOptions = useMemo(() => {
    return [
      {
        label: "All Operators",
        value: "",
      },
      ...operators.map((item) => ({
        label: item.operatorName,
        value: item.id,
      })),
    ];
  }, [operators]);

  // ===========================
  // Account Options
  // ===========================

  const accountOptions = useMemo(() => {
    return [
      {
        label: "All Accounts",
        value: "",
      },
      ...accounts.map((item) => ({
        label: item.accountName,
        value: item.id,
      })),
    ];
  }, [accounts]);

  // ===========================
  // Filter Data
  // ===========================

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const matchSearch = item.trackingId
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchStatus = !status || item.status === status;

      const matchOperator =
        !operator || String(item.operatorId) === String(operator);

      const matchAccount =
        !account || String(item.accountId) === String(account);

      const itemDate = new Date(item.createdAt);

      let matchDate = true;

      if (fromDate) {
        const start = new Date(fromDate);
        start.setHours(0, 0, 0, 0);

        matchDate = matchDate && itemDate >= start;
      }

      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);

        matchDate = matchDate && itemDate <= end;
      }

      return (
        matchSearch &&
        matchStatus &&
        matchOperator &&
        matchAccount &&
        matchDate
      );
    });
  }, [
    data,
    search,
    status,
    operator,
    account,
    fromDate,
    toDate,
  ]);

  // ===========================
  // Excel Download
  // ===========================
  const exportToExcel = (items: VMSItem[], filename: string) => {
    const exportData = items.map((item) => {
      let durationStr = "-";
      if (item.duration !== null && item.duration !== undefined) {
        durationStr = `${item.duration}s`;
      }

      let sizeStr = "-";
      if (item.fileSize) {
        sizeStr = `${(Number(item.fileSize) / (1024 * 1024)).toFixed(2)} MB`;
      }

      return {
        "Tracking ID": item.trackingId,
        Status: item.status ?? "-",
        Account: item.account?.accountName ?? "-",
        Operator: item.operator?.operatorName ?? "-",
        "Created At": item.createdAt ? new Date(item.createdAt).toLocaleString() : "-",
        Duration: durationStr,
        Size: sizeStr,
        "Video URL": item.videoUrl ? "View Video" : "-",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);

    items.forEach((item, index) => {
      const row = index + 2; // Row 1 = Header
      const cell = `H${row}`; // Column H = "Video URL" column

      if (item.videoUrl) {
        worksheet[cell] = {
          t: "s",
          v: "View Video",
          l: {
            Target: getFullUrl(item.videoUrl),
            Tooltip: item.trackingId,
          },
        };
      }
    });

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "VMS Scans");
    XLSX.writeFile(workbook, filename);
  };

  const handleDownload = () => {
    exportToExcel(filteredData, "vms-scans.xlsx");
  };

  // ===========================
  // Single Video / Item Download
  // ===========================

  const handleSingleDownload = async (item: VMSItem) => {
    if (item.videoUrl) {
      try {
        const response = await fetch(getFullUrl(item.videoUrl)!, {
          credentials: "include",
          headers: {
            "ngrok-skip-browser-warning": "true",
          },
        });
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${item.trackingId}.mp4`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      } catch (error) {
        console.error("Download failed:", error);
        exportToExcel([item], `${item.trackingId}.xlsx`);
      }
    } else {
      exportToExcel([item], `${item.trackingId}.xlsx`);
    }
  };

  // ===========================
  // Delete
  // ===========================

  const handleDelete = (item: VMSItem) => {
    setSelectedItem(item);
    setOpenDelete(true);
  };

  // ===========================
  // Refresh
  // ===========================

  const handleRefresh = () => {
    refetch();
  };

  // ===========================
  // Table Columns
  // ===========================
  const columns = useMemo(
    () =>
      getColumns({
        onPreview: handlePreview,
        onDelete: handleDelete,
        onDownload: handleSingleDownload,
      }),
    [],
  );

  // ===========================
  // Pagination
  // ===========================

  const totalRecords = filteredData.length;

  const totalPages = Math.ceil(totalRecords / limit);

  const paginatedData = useMemo(() => {
    const start = (page - 1) * limit;

    return filteredData.slice(start, start + limit);
  }, [filteredData, page, limit]);

  // ===========================
  // Reset Page On Filter Change
  // ===========================

  useEffect(() => {
    setPage(1);
  }, [
    search,
    status,
    operator,
    account,
    fromDate,
    toDate,
    limit,
  ]);

  // ===========================
  // Fetch Operators & Accounts
  // ===========================

  useEffect(() => {
    fetchOperators();
    fetchAccounts();
  }, []);

  // ===========================
  // Render
  // ===========================

  return (
    <div className="lg:h-full flex flex-col gap-6">
      <Toolbar
        search={search}
        onSearchChange={setSearch}
        status={status}
        operator={operator}
        onOperatorChange={setOperator}
        operatorOptions={operatorOptions}
        onStatusChange={setStatus}
        account={account}
        onAccountChange={setAccount}
        accountOptions={accountOptions}
        fromDate={fromDate}
        toDate={toDate}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onRefresh={handleRefresh}
        onDownload={handleDownload}
      />

      <div className="lg:flex-1 lg:min-h-0 flex flex-col">
        <DataTable
          columns={columns}
          data={paginatedData}
          loading={loading}
          tableContainerRef={tableContainerRef}
          renderMobileCard={(item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 min-[375px]:p-3.5 min-[425px]:p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="h-14 w-14 min-[375px]:h-16 min-[375px]:w-16 min-[425px]:h-20 min-[425px]:w-20 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.03] shrink-0 overflow-hidden flex items-center justify-center">
                  {item.thumbnailUrl ? (
                    <img
                      src={getFullUrl(item.thumbnailUrl)}
                      alt={item.trackingId}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-slate-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-mono font-bold text-xs min-[375px]:text-[13px] text-[#0A0E1A] dark:text-white truncate">
                        {item.trackingId}
                      </span>
                      <CopyButton text={item.trackingId} />
                    </div>
                    <span className="shrink-0 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FEFAEE] dark:bg-white/[0.05] px-2.5 py-0.5 text-[10px] min-[375px]:text-[11px] font-semibold text-[#6A4D1D] dark:text-slate-200">
                      {item.account?.accountName ?? "-"}
                    </span>
                  </div>

                  {/* Mobile S & M */}
                  <div className="min-[425px]:hidden space-y-1">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {format(new Date(item.createdAt), "dd MMM yyyy")} •{" "}
                      {format(new Date(item.createdAt), "hh:mm:ss aa")}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-[#0A0E1A] dark:text-slate-200 truncate">
                      <User className="h-3 w-3 text-slate-400 shrink-0" />
                      <span className="truncate">{item.operator?.operatorName ?? "-"}</span>
                    </p>
                  </div>

                  {/* Mobile L */}
                  <div className="hidden min-[425px]:grid grid-cols-2 gap-x-3 gap-y-1.5">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400">Date</p>
                      <p className="text-xs font-semibold text-[#0A0E1A] dark:text-white truncate">
                        {format(new Date(item.createdAt), "dd MMM yyyy")}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400">Time</p>
                      <p className="text-xs font-semibold text-[#0A0E1A] dark:text-white truncate">
                        {format(new Date(item.createdAt), "hh:mm:ss aa")}
                      </p>
                    </div>
                    <div className="col-span-2 min-w-0">
                      <p className="text-[10px] text-slate-400">Operator</p>
                      <p className="text-xs font-semibold text-[#0A0E1A] dark:text-white truncate">
                        {item.operator?.operatorName ?? "-"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePreview(item)}
                  className="flex-1 h-9 min-[375px]:h-10 rounded-xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D]/20 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSingleDownload(item)}
                  aria-label="Download"
                  title="Download"
                  className="h-9 w-9 min-[375px]:h-10 min-[375px]:w-10 rounded-xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D]/20 inline-flex items-center justify-center shrink-0 cursor-pointer transition"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  aria-label="Delete"
                  title="Delete"
                  className="h-9 w-9 min-[375px]:h-10 min-[375px]:w-10 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 inline-flex items-center justify-center shrink-0 cursor-pointer transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          pagination={
            <Pagination
              page={page}
              totalPages={totalPages}
              totalRecords={totalRecords}
              total={totalRecords}
              limit={limit}
              pageSize={limit}
              itemName="records"
              variant="light"
              className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
              onPageChange={setPage}
              onPageSizeChange={setLimit}
              onLimitChange={setLimit}
            />
          }
        />
      </div>

      <PreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        item={selectedItem}
      />

      <DeleteModal
        open={openDelete}
        loading={loading}
        title="Delete VMS"
        description={`Are you sure you want to delete "${selectedItem?.trackingId}"? This action cannot be undone.`}
        onClose={() => {
          setOpenDelete(false);
          setSelectedItem(null);
        }}
        onDelete={async () => {
          if (!selectedItem) return;

          await deleteVMS(selectedItem.id);

          setOpenDelete(false);
          setSelectedItem(null);
        }}
      />
    </div>
  );
};

export default VMSList;
