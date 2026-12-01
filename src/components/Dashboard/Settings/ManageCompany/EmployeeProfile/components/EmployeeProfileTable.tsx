"use client";

import React, { useRef, useEffect } from "react";
import Link from "next/link";
import {
  Eye,
  Edit3,
  Trash2,
  Printer,
  User,
  Calendar,
  PenTool,
  Loader2,
} from "lucide-react";
import {
  Employee,
  EmployeeColumnConfig,
} from "../types/employee.types";
import { getMediaUrl } from "@/lib/utils";

interface EmployeeProfileTableProps {
  employees: Employee[];
  isLoading: boolean;
  page: number;
  pageSize: number;
  columns: EmployeeColumnConfig[];
  onPrintIdCard: (employee: Employee) => void;
  onDeleteEmployee: (employee: Employee) => void;
  pagination?: React.ReactNode;
  tableContainerRef?: React.RefObject<HTMLDivElement | null>;
}

function formatDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch (_) {
    return null;
  }
}

export default function EmployeeProfileTable({
  employees,
  isLoading,
  page,
  pageSize,
  columns,
  onPrintIdCard,
  onDeleteEmployee,
  pagination,
  tableContainerRef,
}: EmployeeProfileTableProps) {
  const internalRef = useRef<HTMLDivElement>(null);
  const resolvedRef = tableContainerRef || internalRef;

  useEffect(() => {
    if (resolvedRef.current) {
      resolvedRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [page, pageSize, resolvedRef]);

  const isVisible = (key: string) => {
    const col = columns.find((c) => c.key === key);
    return col ? col.visible : true;
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 max-h-full overflow-hidden w-full rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm relative font-sans">
      <div
        ref={resolvedRef}
        className="w-full overflow-x-auto min-h-0 overflow-y-auto custom-scrollbar overscroll-contain rounded-t-2xl sm:rounded-t-3xl"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <table className="w-full min-w-[1100px] text-left border-collapse">
          {/* Table Header matching OrderOS standard & Ledger Book */}
          <thead className="lg:sticky lg:top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] select-none shadow-xs">
            <tr>
              {isVisible("no") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 text-center font-semibold text-[#6A4D1D] dark:text-[#E8C16D] w-12">No.</th>
              )}
              {isVisible("name") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Name.</th>
              )}
              {isVisible("employeeId") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Employee Id.</th>
              )}
              {isVisible("designation") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Designation.</th>
              )}
              {isVisible("departments") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Departments.</th>
              )}
              {isVisible("machineCode") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Machine Code.</th>
              )}
              {isVisible("contactNo") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Contact No.</th>
              )}
              {isVisible("aadhaarNo") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Aadhaar No.</th>
              )}
              {isVisible("status") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Status.</th>
              )}
              {isVisible("addedEditedBy") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">Added / Edited By</th>
              )}
              {isVisible("actions") && (
                <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 text-center font-semibold text-[#6A4D1D] dark:text-[#E8C16D] w-36">Actions</th>
              )}
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs font-sans">
            {isLoading ? (
              <tr>
                <td colSpan={11} className="py-12 sm:py-16 text-center text-slate-500 dark:text-slate-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Loader2 size={24} className="animate-spin text-[#F5C451]" />
                    <span className="text-xs font-medium">Loading employee records...</span>
                  </div>
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-12 sm:py-16 text-center text-slate-500 dark:text-slate-400 font-semibold text-xs sm:text-sm">
                  No Employee Records Found
                </td>
              </tr>
            ) : (
              employees.map((emp, index) => {
                const rowNumber = (page - 1) * pageSize + index + 1;
                const creatorName = emp.updatedByName || emp.createdByName || null;
                const dateFormatted = formatDate(emp.updatedAt || emp.createdAt);
                const isEdited = Boolean(emp.updatedByName);

                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-[#FFFDF8] dark:hover:bg-white/[0.02] transition-colors group"
                  >
                    {/* Row Number */}
                    {isVisible("no") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-center text-slate-500 dark:text-slate-400 text-xs font-mono font-medium">
                        {rowNumber}
                      </td>
                    )}

                    {/* Name + Logo Avatar */}
                    {isVisible("name") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className="w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-full bg-slate-100 border border-[#E7E0D2] dark:bg-slate-800/80 dark:border-white/[0.1] flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                            {emp.photoUrl ? (
                              <img
                                src={getMediaUrl(emp.photoUrl)}
                                alt={emp.fullName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <User size={16} className="text-slate-400" />
                            )}
                          </div>
                          <div>
                            <Link
                              href={`/dashboard/setting/manage-company/employee-profile/view/${emp.id}`}
                              className="font-semibold text-slate-900 dark:text-white tracking-wide hover:text-[#B88728] dark:hover:text-[#F5C451] transition-colors cursor-pointer"
                            >
                              {emp.fullName}
                            </Link>
                          </div>
                        </div>
                      </td>
                    )}

                    {/* Employee ID */}
                    {isVisible("employeeId") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 font-mono font-medium text-slate-800 dark:text-slate-200 text-[11px]">
                        {emp.employeeId}
                      </td>
                    )}

                    {/* Designation */}
                    {isVisible("designation") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-slate-800 dark:text-slate-300 font-medium text-xs">
                        {emp.designation}
                      </td>
                    )}

                    {/* Department */}
                    {isVisible("departments") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-slate-800 dark:text-slate-300 font-medium text-xs">
                        {emp.department}
                      </td>
                    )}

                    {/* Machine Code */}
                    {isVisible("machineCode") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                        {emp.machineCode || "—"}
                      </td>
                    )}

                    {/* Contact No */}
                    {isVisible("contactNo") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                        {emp.contactNo}
                      </td>
                    )}

                    {/* Aadhaar No */}
                    {isVisible("aadhaarNo") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                        {emp.aadhaarNo || "—"}
                      </td>
                    )}

                    {/* Status */}
                    {isVisible("status") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4">
                        {emp.isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] font-semibold bg-[#EAFBF3] text-emerald-600 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/50 shadow-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/[0.04] dark:text-slate-400 dark:border-white/[0.08] shadow-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                            Inactive
                          </span>
                        )}
                      </td>
                    )}

                    {/* Added / Edited By */}
                    {isVisible("addedEditedBy") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-slate-700 dark:text-slate-300">
                        {creatorName || dateFormatted ? (
                          <div className="space-y-1 text-[11px]">
                            {creatorName && (
                              <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-300 font-medium">
                                {isEdited ? (
                                  <PenTool size={11} className="text-slate-400 shrink-0" />
                                ) : (
                                  <User size={11} className="text-slate-400 shrink-0" />
                                )}
                                <span className="truncate max-w-[140px]">{creatorName}</span>
                              </div>
                            )}
                            {dateFormatted && (
                              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-mono text-[10px]">
                                <Calendar size={11} className="text-slate-400 dark:text-slate-500 shrink-0" />
                                <span>{dateFormatted}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                    )}

                    {/* Actions (View, Edit, Print ID Card, Delete) matching Ledger Book */}
                    {isVisible("actions") && (
                      <td className="whitespace-nowrap py-2.5 sm:py-3.5 px-3 sm:px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* View Button */}
                          <Link
                            href={`/dashboard/setting/manage-company/employee-profile/view/${emp.id}`}
                            className="w-7.5 h-7.5 sm:w-8 sm:h-8 rounded-full border border-slate-200 dark:border-white/[0.08] hover:border-[#E8C16D] hover:bg-[#FFF9EC] text-slate-500 hover:text-[#B88728] dark:hover:bg-[#1A160E] dark:hover:text-[#E8C16D] flex items-center justify-center transition-all cursor-pointer shadow-xs"
                            title="View Employee Profile"
                          >
                            <Eye size={14} />
                          </Link>

                          {/* Edit Button */}
                          <Link
                            href={`/dashboard/setting/manage-company/employee-profile/edit/${emp.id}`}
                            className="w-7.5 h-7.5 sm:w-8 sm:h-8 rounded-full border border-slate-200 dark:border-white/[0.08] hover:border-[#E8C16D] hover:bg-[#FFF9EC] text-slate-500 hover:text-[#B88728] dark:hover:bg-[#1A160E] dark:hover:text-[#E8C16D] flex items-center justify-center transition-all cursor-pointer shadow-xs"
                            title="Edit Employee"
                          >
                            <Edit3 size={14} />
                          </Link>

                          {/* Print ID Card Button */}
                          <button
                            type="button"
                            onClick={() => onPrintIdCard(emp)}
                            className="w-7.5 h-7.5 sm:w-8 sm:h-8 rounded-full border border-slate-200 dark:border-white/[0.08] hover:border-[#E8C16D] hover:bg-[#FFF9EC] text-slate-500 hover:text-[#B88728] dark:hover:bg-[#1A160E] dark:hover:text-[#E8C16D] flex items-center justify-center transition-all cursor-pointer shadow-xs"
                            title="Print ID Card"
                          >
                            <Printer size={14} />
                          </button>

                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={() => onDeleteEmployee(emp)}
                            className="w-7.5 h-7.5 sm:w-8 sm:h-8 rounded-full border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 text-rose-500 hover:text-rose-600 dark:hover:bg-rose-950/30 flex items-center justify-center transition-all cursor-pointer shadow-xs"
                            title="Delete Employee"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {pagination && <div className="shrink-0">{pagination}</div>}
    </div>
  );
}
