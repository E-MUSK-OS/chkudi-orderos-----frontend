"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PlusCircle, Truck } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { type ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { showDeleteConfirmation } from "@/utils/deleteConfirmation";
import CourierExpenseFilters from "./components/CourierExpenseFilters";
import CourierExpenseTable, { type CourierPinnedSide } from "./components/CourierExpenseTable";
import {
  CourierExpenseRecord,
  courierExpenseService,
} from "./services/courierExpense.service";

const BASE_ROUTE = "/dashboard/account/vouchers/courier-expense";

export default function CourierExpensePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  const [records, setRecords] = useState<CourierExpenseRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalWeight, setTotalWeight] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);
  const [courierPartners, setCourierPartners] = useState<string[]>([]);

  // Filters, Table Options & Pagination (default 10 rows per page)
  const [search, setSearch] = useState("");
  const [filterPartner, setFilterPartner] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({});
  const [pinnedColumns, setPinnedColumns] = useState<Record<string, CourierPinnedSide>>({});
  const [showAggregations, setShowAggregations] = useState(true);
  const [sortField, setSortField] = useState("");
  const [sortAsc, setSortAsc] = useState(false);

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const data = await courierExpenseService.getAll({
        search,
        courierPartner: filterPartner,
        startDate,
        endDate,
        page,
        limit: pageSize,
      });
      setRecords(data.records || []);
      setTotalRecords(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setTotalWeight(data.totalWeight || 0);
      setTotalAmount(data.totalAmount || 0);
      setCourierPartners(data.courierPartners || []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load courier expenses");
    } finally {
      setLoading(false);
    }
  }, [search, filterPartner, startDate, endDate, page, pageSize]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const partnerOptions: ThemeSelectOption[] = useMemo(
    () => courierPartners.map((name) => ({ value: name, label: name })),
    [courierPartners]
  );

  const handleDelete = async (rec: CourierExpenseRecord) => {
    const confirmation = await showDeleteConfirmation({
      title: "Delete Courier Expense?",
      text: `Are you sure you want to delete expense for Order No "${rec.orderNo}"?`,
    });
    if (!confirmation.isConfirmed) return;

    try {
      await courierExpenseService.remove(rec.id);
      toast.success("Courier expense deleted.");
      await fetchExpenses();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete courier expense");
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setFilterPartner("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const handleToggleColumn = (key: string) => {
    setVisibleColumns((prev) => ({
      ...prev,
      [key]: prev[key] === false,
    }));
  };

  const handleHideColumn = (key: string) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: false }));
  };

  const handleSortChange = (field: string, asc?: boolean) => {
    if (typeof asc === "boolean") {
      setSortField(field);
      setSortAsc(asc);
    } else if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handlePinColumn = (colKey: string, side: CourierPinnedSide | null) => {
    setPinnedColumns((prev) => {
      const next = { ...prev };
      if (!side) {
        delete next[colKey];
      } else {
        next[colKey] = side;
      }
      return next;
    });
  };

  return (
    <DashboardLayout title="Courier Expense">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Page Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Truck className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Courier Expense
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Track and manage seller shipping courier expenses.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => router.push(`${BASE_ROUTE}/new`)}
              className="inline-flex w-full md:w-auto min-h-[40px] sm:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-6 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all cursor-pointer shadow-sm shrink-0 whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4 shrink-0 stroke-[2.5]" />
              <span>Create</span>
            </button>
          </div>
        </section>

        <CourierExpenseFilters
          search={search}
          courierPartner={filterPartner}
          startDate={startDate}
          endDate={endDate}
          partnerOptions={partnerOptions}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          onPartnerChange={(val) => {
            setFilterPartner(val);
            setPage(1);
          }}
          onDateRangeChange={(s, e) => {
            setStartDate(s);
            setEndDate(e);
            setPage(1);
          }}
          onReset={handleResetFilters}
          visibleColumns={visibleColumns}
          onToggleColumn={handleToggleColumn}
          onClearSorting={() => {
            setSortField("");
            setSortAsc(false);
          }}
          onResetPinning={() => setPinnedColumns({})}
          onToggleAggregations={() => setShowAggregations((prev) => !prev)}
          showAggregations={showAggregations}
        />

        <CourierExpenseTable
          records={records}
          loading={loading}
          page={page}
          limit={pageSize}
          total={totalRecords}
          totalPages={totalPages}
          totalWeight={totalWeight}
          totalAmount={totalAmount}
          visibleColumns={visibleColumns}
          pinnedColumns={pinnedColumns}
          showAggregations={showAggregations}
          sortField={sortField}
          sortAsc={sortAsc}
          onSortChange={handleSortChange}
          onClearSort={() => {
            setSortField("");
            setSortAsc(false);
          }}
          onPinColumn={handlePinColumn}
          onHideColumn={handleHideColumn}
          onPageChange={setPage}
          onLimitChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          onEdit={(rec) => router.push(`${BASE_ROUTE}/edit/${rec.id}`)}
          onDelete={handleDelete}
        />
      </div>
    </DashboardLayout>
  );
}
