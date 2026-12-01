"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";

import { getColumns } from "./columns";
import DataTable from "./DataTable";
import PreviewDialog from "./PreviewDialog";
import Toolbar from "./Toolbar";
import Pagination from "@/components/ui/Pagination";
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
