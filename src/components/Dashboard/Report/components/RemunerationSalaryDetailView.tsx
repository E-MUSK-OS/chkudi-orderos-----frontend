"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import {
  RemunerationSalaryItem,
  RemunerationSalaryRun,
  reportService,
} from "../services/report.service";

function fmtMoney(val: number, dashIfZero = false): string {
  const num = Number(val || 0);
  if (dashIfZero && num === 0) return "—";
  return `₹ ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getInitials(name: string): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function RemunerationSalaryDetailView({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [run, setRun] = useState<RemunerationSalaryRun | null>(null);
  const [activeTab, setActiveTab] = useState<"remuneration" | "salaried">("remuneration");
  const [selectedParty, setSelectedParty] = useState("__all__");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const fetchDetail = useCallback(async () => {
    try {
      setLoading(true);
      const data = await reportService.getRemunerationSalaryById(id);
      setRun(data);
      const items = data.items || [];
      const hasRem = items.some((it) => it.type === "remuneration");
      const hasSal = items.some((it) => it.type === "salaried");
      if (!hasRem && hasSal) {
        setActiveTab("salaried");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load salary report");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const tabItems = useMemo(() => {
    const all = run?.items || [];
    return all.filter((it) => it.type === activeTab);
  }, [run, activeTab]);

  const partyOptions: ThemeSelectOption[] = useMemo(() => {
    return [
      { value: "__all__", label: "All Parties" },
      ...tabItems.map((it) => ({
        value: it.id,
        label: it.fullName,
      })),
    ];
  }, [tabItems]);

  const filteredItems = useMemo(() => {
    if (!selectedParty || selectedParty === "__all__") return tabItems;
    return tabItems.filter((it) => it.id === selectedParty);
  }, [tabItems, selectedParty]);

  const totals = useMemo(() => {
    const sum = (f: keyof RemunerationSalaryItem) =>
      filteredItems.reduce((acc, it) => acc + Number(it[f] || 0), 0);
    return {
      earning: sum("earning"),
      deduction: sum("deduction"),
      netSalary: sum("netSalary"),
      advancePayment: sum("advancePayment"),
      netPayable: sum("netPayable"),
    };
  }, [filteredItems]);

  const toggleExpand = (empId: string) => {
    setExpandedIds((prev) => ({ ...prev, [empId]: !prev[empId] }));
  };

  const handleToggleStatus = async () => {
    if (!run) return;
    const nextStatus = run.status === "Confirmed" ? "Pending" : "Confirmed";
    try {
      const updated = await reportService.updateRemunerationSalaryStatus(
        run.id,
        nextStatus
      );
      setRun((prev) => (prev ? { ...prev, status: updated.status } : prev));
      toast.success(`Report marked as ${nextStatus}.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const handleDelete = async () => {
    if (!run) return;
    try {
      await reportService.deleteRemunerationSalary(run.id);
      toast.success("Salary report deleted.");
      router.push("/dashboard/report/account/remuneration-salary");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete report");
    }
  };

  const getEntriesForItem = (it: RemunerationSalaryItem) => {
    if (it.entries && it.entries.length > 0) return it.entries;
    return [
      {
        date: run?.periodLabel || "-",
        lotNo: "-",
        sku: it.designation || it.salaryType || "Salary",
        department: it.department || "-",
        processName: it.workerProcess || "Basic + Allowances",
        qty: 1,
        unit: "PERIOD",
        rate: it.earning,
        amount: it.earning,
      },
    ];
  };

  const handleExportExcel = async (
    targetItems: RemunerationSalaryItem[],
    filePrefix: string,
    useSalariedFormat = activeTab === "salaried"
  ) => {
    if (targetItems.length === 0) {
      toast.info("No records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Salary Report");
      const currencyFmt = '"₹"#,##,##0.00';
      const qtyFmt = "#,##0.##";

      if (useSalariedFormat) {
        const headers = ["NO", "PARTICULAR", "HOURS", "RATE", "AMOUNT"];
        const headerRow = ws.addRow(headers);
        headerRow.font = { bold: true, size: 10 };
        headerRow.height = 22;
        headerRow.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFE5E7EB" },
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FF9CA3AF" } },
            bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
            left: { style: "thin", color: { argb: "FF9CA3AF" } },
            right: { style: "thin", color: { argb: "FF9CA3AF" } },
          };
          cell.alignment = { vertical: "middle", horizontal: "center" };
        });

        targetItems.forEach((it) => {
          const sb = it.salariedBreakdown;
          const regHrs = sb?.regularHours ?? 0;
          const regRate = sb?.hourlyRate ?? 0;
          const regPay = sb?.regularPay ?? Number(it.earning || 0);
          const otHrs = sb?.otHours ?? 0;
          const otRate = sb?.otRate ?? 0;
          const otPay = sb?.otPay ?? 0;

          const titleLabel = [it.fullName, it.designation, it.department]
            .filter(Boolean)
            .join("  |  ");
          const nameRow = ws.addRow([titleLabel, "", "", "", ""]);
          nameRow.font = { bold: true, size: 10 };
          nameRow.height = 20;
          ws.mergeCells(nameRow.number, 1, nameRow.number, 5);
          nameRow.eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFE5E7EB" },
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FF9CA3AF" } },
              bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
              left: { style: "thin", color: { argb: "FF9CA3AF" } },
              right: { style: "thin", color: { argb: "FF9CA3AF" } },
            };
            cell.alignment = { vertical: "middle", horizontal: "left" };
          });

          const earnRow = ws.addRow(["Earning", "", "", "", Number(it.earning || 0)]);
          earnRow.font = { bold: true, size: 10 };
          earnRow.eachCell((cell, colNumber) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFECFDF5" },
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FF9CA3AF" } },
              bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
              left: { style: "thin", color: { argb: "FF9CA3AF" } },
              right: { style: "thin", color: { argb: "FF9CA3AF" } },
            };
            if (colNumber === 5) {
              cell.numFmt = currencyFmt;
              cell.alignment = { vertical: "middle", horizontal: "right" };
            }
          });

          const addPartRow = (no: number, label: string, hrs: number, rate: number, amt: number) => {
            const r = ws.addRow([no, label, hrs, rate, amt]);
            r.eachCell((cell, colNumber) => {
              cell.border = {
                top: { style: "thin", color: { argb: "FFD1D5DB" } },
                bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
                left: { style: "thin", color: { argb: "FFD1D5DB" } },
                right: { style: "thin", color: { argb: "FFD1D5DB" } },
              };
              if (colNumber === 1) {
                cell.alignment = { vertical: "middle", horizontal: "center" };
              } else if (colNumber === 3) {
                cell.numFmt = qtyFmt;
                cell.alignment = { vertical: "middle", horizontal: "right" };
              } else if (colNumber === 4 || colNumber === 5) {
                cell.numFmt = currencyFmt;
                cell.alignment = { vertical: "middle", horizontal: "right" };
              } else {
                cell.alignment = { vertical: "middle", horizontal: "left" };
              }
            });
          };

          addPartRow(1, "Regular Pay", regHrs, regRate, regPay);
          if (otHrs > 0 || otPay > 0) {
            addPartRow(2, "Base OT Pay", otHrs, otRate, otPay);
          }

          const addSummaryRow = (label: string, amt: number) => {
            const sr = ws.addRow(["", label, "", "", amt]);
            sr.font = { bold: true, size: 10 };
            sr.eachCell((cell, colNumber) => {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FFD1D5DB" },
              };
              cell.border = {
                top: { style: "thin", color: { argb: "FF6B7280" } },
                bottom: { style: "thin", color: { argb: "FF6B7280" } },
                left: { style: "thin", color: { argb: "FF9CA3AF" } },
                right: { style: "thin", color: { argb: "FF9CA3AF" } },
              };
              if (colNumber === 5) {
                cell.numFmt = currencyFmt;
                cell.alignment = { vertical: "middle", horizontal: "right" };
              }
            });
          };

          if (Number(it.deduction || 0) > 0) {
            addSummaryRow("Deduction", -Number(it.deduction || 0));
          }
          addSummaryRow("Final Salary", Number(it.netSalary || 0));
          addSummaryRow("Net Payable", Number(it.netPayable || 0));
        });

        const sWidths = [10, 28, 14, 14, 18];
        ws.columns.forEach((col, i) => {
          col.width = sWidths[i] || 16;
        });
      } else {
        const headers = [
          "REMUNERATION NO",
          "WORKER CODE",
          "DATE",
          "LOT NO",
          "SKU",
          "PROCESS NAME",
          "QUANTITY",
          "RATE",
          "AMOUNT",
        ];
        const headerRow = ws.addRow(headers);
        headerRow.font = { bold: true, size: 10 };
        headerRow.height = 22;
        headerRow.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFE5E7EB" },
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FF9CA3AF" } },
            bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
            left: { style: "thin", color: { argb: "FF9CA3AF" } },
            right: { style: "thin", color: { argb: "FF9CA3AF" } },
          };
          cell.alignment = { vertical: "middle", horizontal: "center" };
        });

        targetItems.forEach((it) => {
          const entries = getEntriesForItem(it);
          const nameRow = ws.addRow([it.fullName, "", "", "", "", "", "", "", ""]);
          nameRow.font = { bold: true, size: 10 };
          nameRow.height = 20;
          ws.mergeCells(nameRow.number, 1, nameRow.number, 9);
          nameRow.eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFE5E7EB" },
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FF9CA3AF" } },
              bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
              left: { style: "thin", color: { argb: "FF9CA3AF" } },
              right: { style: "thin", color: { argb: "FF9CA3AF" } },
            };
            cell.alignment = { vertical: "middle", horizontal: "left" };
          });

          let sumQty = 0;
          entries.forEach((e) => {
            const qtyVal = Number(e.qty || 0);
            sumQty += qtyVal;
            const r = ws.addRow([
              "",
              it.employeeId || "",
              e.date || "",
              e.lotNo || "",
              e.sku || "",
              e.processName || "",
              qtyVal,
              Number(e.rate || 0),
              Number(e.amount || 0),
            ]);
            r.eachCell((cell, colNumber) => {
              cell.border = {
                top: { style: "thin", color: { argb: "FFD1D5DB" } },
                bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
                left: { style: "thin", color: { argb: "FFD1D5DB" } },
                right: { style: "thin", color: { argb: "FFD1D5DB" } },
              };
              if (colNumber === 7) {
                cell.numFmt = qtyFmt;
                cell.alignment = { vertical: "middle", horizontal: "right" };
              } else if (colNumber === 8 || colNumber === 9) {
                cell.numFmt = currencyFmt;
                cell.alignment = { vertical: "middle", horizontal: "right" };
              } else {
                cell.alignment = { vertical: "middle", horizontal: "left" };
              }
            });
          });

          const totalRow = ws.addRow([
            "",
            "",
            "",
            "",
            "",
            "Total",
            sumQty,
            "",
            Number(it.earning || 0),
          ]);
          totalRow.font = { bold: true, size: 10 };
          totalRow.eachCell((cell, colNumber) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFD1D5DB" },
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FF6B7280" } },
              bottom: { style: "thin", color: { argb: "FF6B7280" } },
              left: { style: "thin", color: { argb: "FF9CA3AF" } },
              right: { style: "thin", color: { argb: "FF9CA3AF" } },
            };
            if (colNumber === 7) {
              cell.numFmt = qtyFmt;
              cell.alignment = { vertical: "middle", horizontal: "right" };
            } else if (colNumber === 9) {
              cell.numFmt = currencyFmt;
              cell.alignment = { vertical: "middle", horizontal: "right" };
            }
          });

          const netRow = ws.addRow([
            "",
            "",
            "",
            "",
            "",
            "Net Payable",
            "",
            "",
            Number(it.netPayable || 0),
          ]);
          netRow.font = { bold: true, size: 10 };
          netRow.eachCell((cell, colNumber) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFD1D5DB" },
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FF6B7280" } },
              bottom: { style: "thin", color: { argb: "FF6B7280" } },
              left: { style: "thin", color: { argb: "FF9CA3AF" } },
              right: { style: "thin", color: { argb: "FF9CA3AF" } },
            };
            if (colNumber === 9) {
              cell.numFmt = currencyFmt;
              cell.alignment = { vertical: "middle", horizontal: "right" };
            }
          });
        });

        const widths = [16, 14, 14, 18, 28, 18, 12, 14, 16];
        ws.columns.forEach((col, i) => {
          col.width = widths[i] || 15;
        });
      }

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${filePrefix}-${(run?.periodLabel || "report").replace(/\s+/g, "")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Excel");
    }
  };

  const handlePrintSlip = (targetItems: RemunerationSalaryItem[]) => {
    if (targetItems.length === 0) {
      toast.info("No records to print.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    let companyName = "ORDEROS";
    try {
      const rawUser = localStorage.getItem("user");
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        companyName = (
          parsed?.companyName ||
          parsed?.businessName ||
          parsed?.name ||
          "ORDEROS"
        ).toUpperCase();
      }
    } catch {
      // fallback
    }

    const printedStr = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const pagesHtml = targetItems
      .map((it, idx) => {
        const totalDeductions = Number(it.deduction || 0) + Number(it.advancePayment || 0);
        if (activeTab === "salaried") {
          const sb = it.salariedBreakdown;
          const regHrs = sb?.regularHours ?? 0;
          const regRate = sb?.hourlyRate ?? 0;
          const regPay = sb?.regularPay ?? Number(it.earning || 0);
          const otHrs = sb?.otHours ?? 0;
          const otRate = sb?.otRate ?? 0;
          const otPay = sb?.otPay ?? 0;

          return `<div class="slip-page" style="${
            idx < targetItems.length - 1 ? "page-break-after: always;" : ""
          }">
            <div class="slip-hdr">
              <div>
                <div class="comp">${esc(companyName)}</div>
                <div class="sub-lbl">Salary Slip</div>
              </div>
              <div style="text-align:right;">
                <div class="slip-tag">SALARY SLIP</div>
                <div class="meta">Period: ${esc(run?.periodLabel || "")}</div>
                <div class="meta">Printed: ${esc(printedStr)}</div>
              </div>
            </div>

            <div class="worker-card" style="margin-bottom:10px;">
              <div class="worker-left">
                <div class="avatar">${esc(getInitials(it.fullName))}</div>
                <div>
                  <div class="w-name">${esc(it.fullName)}</div>
                  <div class="w-code">Ledger Code: ${esc(it.employeeId || "-")} · ${esc(it.designation || "-")} · ${esc(it.department || "-")}</div>
                </div>
              </div>
            </div>

            <div class="kpi-row" style="margin-bottom:12px;">
              <div class="kpi kpi-green">
                <div class="kpi-lbl">GROSS EARNINGS</div>
                <div class="kpi-val">${fmtMoney(it.earning)}</div>
              </div>
              <div class="kpi kpi-red">
                <div class="kpi-lbl">TOTAL DEDUCTIONS</div>
                <div class="kpi-val">${fmtMoney(totalDeductions)}</div>
              </div>
              <div class="kpi kpi-blue">
                <div class="kpi-lbl">NET PAYABLE</div>
                <div class="kpi-val">${fmtMoney(it.netPayable)}</div>
              </div>
            </div>

            <div class="earn-box">
              <div class="earn-hdr">
                <span>EARNINGS</span>
                <span>${fmtMoney(it.earning)}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Particular</th>
                    <th>Formula</th>
                    <th class="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Regular Pay</td>
                    <td style="color:#475569;">${regHrs} hrs &times; &#8377;${regRate}/hr</td>
                    <td class="num" style="color:#059669;font-weight:600;">${fmtMoney(regPay)}</td>
                  </tr>
                  ${
                    otHrs > 0 || otPay > 0
                      ? `<tr>
                          <td>Base OT Pay</td>
                          <td style="color:#475569;">${otHrs} hrs &times; &#8377;${otRate}/hr</td>
                          <td class="num" style="color:#059669;font-weight:600;">${fmtMoney(otPay)}</td>
                        </tr>`
                      : ""
                  }
                </tbody>
              </table>
            </div>

            <div class="summary-wrap">
              <div class="summary-box">
                <div class="s-row"><span>Gross Earnings</span><span style="font-weight:600;">${fmtMoney(it.earning)}</span></div>
                <div class="s-row"><span>Total Deductions</span><span style="font-weight:600;">${fmtMoney(totalDeductions)}</span></div>
                <div class="s-div"></div>
                <div class="s-row s-net"><span>Net Payable</span><span>${fmtMoney(it.netPayable)}</span></div>
              </div>
            </div>
          </div>`;
        }

        const entries = getEntriesForItem(it);
        const entryRows = entries
          .map(
            (e) => `<tr>
              <td style="white-space:nowrap;">${esc(e.date)}</td>
              <td style="font-weight:600;">${esc(e.lotNo)}</td>
              <td>${esc(e.sku)}</td>
              <td>${esc(e.department)}</td>
              <td>${esc(e.processName)}</td>
              <td class="num">${Number(e.qty || 0)}</td>
              <td class="num">${fmtMoney(e.rate)}</td>
              <td class="num" style="color:#059669;font-weight:600;">${fmtMoney(e.amount)}</td>
            </tr>`
          )
          .join("");

        return `<div class="slip-page" style="${
          idx < targetItems.length - 1 ? "page-break-after: always;" : ""
        }">
          <div class="slip-hdr">
            <div>
              <div class="comp">${esc(companyName)}</div>
              <div class="sub-lbl">Salary Slip</div>
            </div>
            <div style="text-align:right;">
              <div class="slip-tag">SALARY SLIP</div>
              <div class="meta">Period: ${esc(run?.periodLabel || "")}</div>
              <div class="meta">Printed: ${esc(printedStr)}</div>
            </div>
          </div>

          <div class="worker-card">
            <div class="worker-left">
              <div class="avatar">${esc(getInitials(it.fullName))}</div>
              <div>
                <div class="w-name">${esc(it.fullName)}</div>
                <div class="w-code">Party Code: ${esc(it.employeeId || "-")}</div>
              </div>
            </div>
            <div class="kpi-row">
              <div class="kpi kpi-green">
                <div class="kpi-lbl">GROSS EARNINGS</div>
                <div class="kpi-val">${fmtMoney(it.earning)}</div>
              </div>
              <div class="kpi kpi-red">
                <div class="kpi-lbl">TOTAL DEDUCTIONS</div>
                <div class="kpi-val">${fmtMoney(totalDeductions)}</div>
              </div>
              <div class="kpi kpi-blue">
                <div class="kpi-lbl">NET PAYABLE</div>
                <div class="kpi-val">${fmtMoney(it.netPayable)}</div>
              </div>
            </div>
          </div>

          <div class="dept-summary">
            <div class="dept-lbl">EARNINGS BY DEPARTMENT</div>
            <div class="dept-chip">${esc(it.department || it.type)}: <strong>${fmtMoney(it.earning)}</strong></div>
          </div>

          <div class="earn-box">
            <div class="earn-hdr">
              <span>&#9650; EARNINGS (${entries.length} ENTRIES)</span>
              <span>${fmtMoney(it.earning)}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Lot No</th>
                  <th>Product SKU</th>
                  <th>Department</th>
                  <th>Process</th>
                  <th class="num">Qty</th>
                  <th class="num">Rate</th>
                  <th class="num">Amount</th>
                </tr>
              </thead>
              <tbody>${entryRows}</tbody>
            </table>
          </div>

          <div class="summary-wrap">
            <div class="summary-box">
              <div class="s-row"><span>Gross Earnings</span><span style="color:#059669;font-weight:600;">${fmtMoney(it.earning)}</span></div>
              <div class="s-row"><span>Total Deductions</span><span style="color:#dc2626;font-weight:600;">- ${fmtMoney(totalDeductions)}</span></div>
              <div class="s-row"><span>Net Salary</span><span>${fmtMoney(it.netSalary)}</span></div>
              <div class="s-div"></div>
              <div class="s-row s-net"><span>Net Payable</span><span>${fmtMoney(it.netPayable)}</span></div>
            </div>
          </div>

          <div class="sig-row">
            <div class="sig-col"><div class="sig-line"></div>Worker Signature</div>
            <div class="sig-col"><div class="sig-line"></div>Authorised Signatory</div>
          </div>
          <div class="slip-note">This is a system generated salary slip. For any queries, please contact the HR/Accounts department.</div>
        </div>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Salary Slip</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * {
      box-sizing: border-box;
      font-family: Arial, Helvetica, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body { margin: 0; padding: 14mm 12mm; color: #111827; font-size: 9.5px; background: #ffffff; }
    .slip-hdr { display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 8px; border-bottom: 2px solid #2563eb; margin-bottom: 12px; }
    .comp { font-size: 16px; font-weight: 800; color: #1d4ed8; }
    .sub-lbl { font-size: 9px; color: #6b7280; margin-top: 2px; }
    .slip-tag { font-size: 11px; font-weight: 700; color: #374151; letter-spacing: 0.4px; }
    .meta { font-size: 8.5px; color: #6b7280; margin-top: 1px; }
    .worker-card { display: flex; justify-content: space-between; align-items: center; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; margin-bottom: 12px; }
    .worker-left { display: flex; align-items: center; gap: 10px; }
    .avatar { width: 32px; height: 32px; border-radius: 50%; background: #eff6ff; color: #1d4ed8; font-weight: 700; display: flex; align-items: center; justify-content: center; font-size: 12px; }
    .w-name { font-size: 12px; font-weight: 700; color: #0f172a; }
    .w-code { font-size: 8.5px; color: #64748b; margin-top: 2px; }
    .kpi-row { display: flex; gap: 8px; }
    .kpi { border-radius: 8px; padding: 6px 10px; text-align: center; min-width: 88px; border: 1px solid transparent; }
    .kpi-green { background: #ecfdf5; border-color: #a7f3d0; color: #047857; }
    .kpi-red { background: #fef2f2; border-color: #fecaca; color: #dc2626; }
    .kpi-blue { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
    .kpi-lbl { font-size: 7px; font-weight: 700; letter-spacing: 0.3px; }
    .kpi-val { font-size: 10.5px; font-weight: 800; margin-top: 2px; }
    .dept-summary { margin-bottom: 12px; }
    .dept-lbl { font-size: 8px; font-weight: 700; color: #64748b; margin-bottom: 4px; }
    .dept-chip { font-size: 9px; color: #334155; }
    .earn-box { border: 1px solid #d1fae5; border-left: 3px solid #059669; border-radius: 8px; overflow: hidden; margin-bottom: 14px; }
    .earn-hdr { display: flex; justify-content: space-between; background: #ecfdf5; color: #047857; font-weight: 700; font-size: 9px; padding: 6px 10px; border-bottom: 1px solid #d1fae5; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 6px 8px; border-bottom: 1px solid #f1f5f9; text-align: left; font-size: 8.5px; }
    th { color: #64748b; font-weight: 700; background: #ffffff; border-bottom: 1px solid #e2e8f0; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    .summary-wrap { display: flex; justify-content: flex-end; margin-bottom: 26px; }
    .summary-box { width: 210px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 8px; padding: 10px 12px; }
    .s-row { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 9px; color: #334155; }
    .s-div { border-top: 1px dashed #93c5fd; margin: 6px 0; }
    .s-net { font-size: 11px; font-weight: 800; color: #1d4ed8; margin-bottom: 0; }
    .sig-row { display: flex; justify-content: space-between; margin-top: 28px; padding-top: 12px; border-top: 1px solid #e2e8f0; }
    .sig-col { width: 140px; text-align: center; font-size: 8.5px; color: #64748b; }
    .sig-line { border-top: 1px solid #94a3b8; margin-bottom: 4px; }
    .slip-note { text-align: center; font-size: 7.5px; color: #94a3b8; margin-top: 12px; }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 1000);
    }, 200);
  };

  return (
    <DashboardLayout title="Remuneration & Salary Report">
      <div className="p-4 sm:p-6 space-y-4">
        {/* Top Header Card */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] p-4 sm:px-6 sm:py-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/report/account/remuneration-salary")
              }
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] cursor-pointer transition shrink-0"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="w-10 h-10 rounded-full bg-[#FEFAEE] dark:bg-[#E8C16D]/10 border border-[#E8C16D]/30 flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Wallet className="w-5 h-5" />
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#0A0E1A] dark:text-white">
                Remuneration &amp; Salary Report
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Remuneration &amp; Salary Report
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {run && (
              <span className="inline-flex items-center h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-xs font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                {run.periodLabel}
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                handleExportExcel(run?.items || [], "bank-salary-report", false)
              }
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] cursor-pointer transition"
            >
              <Banknote className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Bank Report</span>
            </button>

            <button
              type="button"
              onClick={handleToggleStatus}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-[#0A0E1A] text-xs font-bold shadow-xs cursor-pointer transition"
            >
              {run?.status === "Confirmed" ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Confirmed</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-xs font-bold cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>

            <div className="flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] p-0.5 ml-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("remuneration");
                  setSelectedParty("__all__");
                }}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition ${
                  activeTab === "remuneration"
                    ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                    : "text-slate-500 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Remuneration</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("salaried");
                  setSelectedParty("__all__");
                }}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition ${
                  activeTab === "salaried"
                    ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                    : "text-slate-500 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Salaried</span>
              </button>
            </div>
          </div>
        </div>

        {/* Party Filter */}
        <div className="flex items-center justify-between gap-3">
          <ThemeSelectDropdown
            value={selectedParty}
            onChange={(v) => setSelectedParty(v || "__all__")}
            options={partyOptions}
            placeholder="Select Party"
            searchable
            searchPlaceholder="Search party..."
            className="w-56"
            buttonClassName="w-full justify-between h-9 px-3.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] text-[#0A0E1A] dark:text-slate-200"
          />
        </div>

        {/* Main Worker Table Card */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] shadow-xs overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11] text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                  <th className="py-3 px-4">Worker (Party)</th>
                  <th className="py-3 px-4 text-right">Earning</th>
                  <th className="py-3 px-4 text-right">Deduction</th>
                  <th className="py-3 px-4 text-right">Net Salary</th>
                  <th className="py-3 px-4 text-right">Advance Payment</th>
                  <th className="py-3 px-4 text-right">Net Payable</th>
                  <th className="py-3 px-4 text-center w-24">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePrintSlip(filteredItems)}
                        className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                        title="Print / PDF"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleExportExcel(filteredItems, `salary-${activeTab}`)
                        }
                        className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                        title="Export Excel"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-slate-400">
                      Loading salary breakdown...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-slate-400">
                      No {activeTab} records found in this period.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((it) => {
                    const isOpen = !!expandedIds[it.id];
                    const entries =
                      it.entries && it.entries.length > 0
                        ? it.entries
                        : [
                            {
                              date: run?.periodLabel || "-",
                              lotNo: "-",
                              sku: it.designation || it.salaryType || "Salary",
                              department: it.department || "-",
                              processName: it.workerProcess || "Basic + Allowances",
                              qty: 1,
                              unit: "PERIOD",
                              rate: it.earning,
                              amount: it.earning,
                            },
                          ];

                    return (
                      <React.Fragment key={it.id}>
                        <tr className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => toggleExpand(it.id)}
                                className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                              >
                                {isOpen ? (
                                  <ChevronDown className="w-4 h-4" />
                                ) : (
                                  <ChevronRight className="w-4 h-4" />
                                )}
                              </button>

                              <div className="w-8 h-8 rounded-full bg-[#FEFAEE] dark:bg-white/[0.07] border border-[#E8C16D]/30 flex items-center justify-center text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
                                {getInitials(it.fullName)}
                              </div>

                              <div>
                                <div className="font-semibold text-[#0A0E1A] dark:text-white">
                                  {it.fullName}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-400">
                                  <span># {it.employeeId}</span>
                                  <span>·</span>
                                  <span>{it.designation || it.salaryType}</span>
                                  {it.department && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-500 border border-sky-500/20">
                                      {it.department}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {fmtMoney(it.earning)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-rose-500 dark:text-rose-400 whitespace-nowrap">
                            {fmtMoney(it.deduction, true)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                            {fmtMoney(it.netSalary)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                            {fmtMoney(it.advancePayment, true)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                            {fmtMoney(it.netPayable)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handlePrintSlip([it])}
                                className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                                title="Print slip"
                              >
                                <FileText className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleExportExcel([it], `salary-${it.employeeId}`)
                                }
                                className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                                title="Download Excel"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isOpen && (
                          <tr>
                            <td colSpan={7} className="p-3 bg-[#FAF8F4] dark:bg-[#080B11]">
                              {activeTab === "salaried" ? (
                                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] overflow-hidden">
                                  <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                      <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#0D1322] text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                                        <th className="py-2.5 px-4 w-12">No</th>
                                        <th className="py-2.5 px-4">Particular</th>
                                        <th className="py-2.5 px-4 text-right">Hours</th>
                                        <th className="py-2.5 px-4 text-right">Rate</th>
                                        <th className="py-2.5 px-4 text-right">Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                                      <tr className="bg-[#FEFAEE]/40 dark:bg-[#0D1322] font-bold">
                                        <td colSpan={4} className="py-2 px-4 text-[#6A4D1D] dark:text-[#E8C16D]">
                                          Earning
                                        </td>
                                        <td className="py-2 px-4 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                                          {fmtMoney(it.earning)}
                                        </td>
                                      </tr>
                                      <tr className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]">
                                        <td className="py-2 px-4 font-mono text-slate-400">1</td>
                                        <td className="py-2 px-4 text-[#0A0E1A] dark:text-white">
                                          Regular Pay
                                        </td>
                                        <td className="py-2 px-4 text-right font-mono text-slate-500 dark:text-slate-300">
                                          {it.salariedBreakdown?.regularHours ?? it.entries?.[0]?.qty ?? 0}
                                        </td>
                                        <td className="py-2 px-4 text-right font-mono text-slate-500 dark:text-slate-300">
                                          {fmtMoney(it.salariedBreakdown?.hourlyRate ?? it.entries?.[0]?.rate ?? 0)}
                                        </td>
                                        <td className="py-2 px-4 text-right font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                          {fmtMoney(it.salariedBreakdown?.regularPay ?? it.earning)}
                                        </td>
                                      </tr>
                                      {(it.salariedBreakdown?.otHours ?? 0) > 0 ||
                                      (it.salariedBreakdown?.otPay ?? 0) > 0 ? (
                                        <tr className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]">
                                          <td className="py-2 px-4 font-mono text-slate-400">2</td>
                                          <td className="py-2 px-4 text-[#0A0E1A] dark:text-white">
                                            Base OT Pay
                                          </td>
                                          <td className="py-2 px-4 text-right font-mono text-slate-500 dark:text-slate-300">
                                            {it.salariedBreakdown?.otHours ?? 0}
                                          </td>
                                          <td className="py-2 px-4 text-right font-mono text-slate-500 dark:text-slate-300">
                                            {fmtMoney(it.salariedBreakdown?.otRate ?? 0)}
                                          </td>
                                          <td className="py-2 px-4 text-right font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                            {fmtMoney(it.salariedBreakdown?.otPay ?? 0)}
                                          </td>
                                        </tr>
                                      ) : null}
                                      <tr className="bg-[#FAF8F4] dark:bg-[#0D1322]/70 font-bold">
                                        <td colSpan={4} className="py-2 px-4 text-slate-600 dark:text-slate-300">
                                          Deduction
                                        </td>
                                        <td className="py-2 px-4 text-right font-mono text-rose-500 dark:text-rose-400">
                                          - {fmtMoney(it.deduction)}
                                        </td>
                                      </tr>
                                      <tr className="bg-[#FAF8F4]/70 dark:bg-[#0B0F1A] font-bold">
                                        <td colSpan={4} className="py-2 px-4 text-[#0A0E1A] dark:text-slate-200">
                                          Final Salary
                                        </td>
                                        <td className="py-2 px-4 text-right font-mono text-[#0A0E1A] dark:text-white">
                                          {fmtMoney(it.netSalary)}
                                        </td>
                                      </tr>
                                      <tr className="bg-[#FEFAEE]/60 dark:bg-[#E8C16D]/[0.08] font-bold">
                                        <td colSpan={4} className="py-2 px-4 text-[#B88728] dark:text-[#E8C16D]">
                                          Net Payable
                                        </td>
                                        <td className="py-2 px-4 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                                          {fmtMoney(it.netPayable)}
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] overflow-hidden">
                                  <div className="px-4 py-2 border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#0D1322] flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                                      <TrendingUp className="w-3.5 h-3.5" />
                                      <span>Earning</span>
                                      <span className="text-[11px] font-normal text-slate-400">
                                        ({entries.length} entries)
                                      </span>
                                    </div>
                                    <div className="font-mono text-xs font-bold text-[#B88728] dark:text-[#E8C16D]">
                                      {fmtMoney(it.earning)}
                                    </div>
                                  </div>

                                  <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                      <tr className="border-b border-[#E7E0D2] dark:border-white/[0.06] text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D]/80 dark:text-[#E8C16D]/80">
                                        <th className="py-2 px-4">Date</th>
                                        <th className="py-2 px-4">Lot No</th>
                                        <th className="py-2 px-4">Product SKU</th>
                                        <th className="py-2 px-4">Department</th>
                                        <th className="py-2 px-4">Process Name</th>
                                        <th className="py-2 px-4 text-right">Qty</th>
                                        <th className="py-2 px-4 text-right">Rate</th>
                                        <th className="py-2 px-4 text-right">Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                                      {entries.map((e, eIdx) => (
                                        <tr key={eIdx} className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]">
                                          <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-300">
                                            {e.date}
                                          </td>
                                          <td className="py-2 px-4 font-mono text-[#0A0E1A] dark:text-slate-200">
                                            {e.lotNo}
                                          </td>
                                          <td className="py-2 px-4 text-[#0A0E1A] dark:text-white">
                                            {e.sku}
                                          </td>
                                          <td className="py-2 px-4">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border border-[#E8C16D]/30 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#6A4D1D] dark:text-[#E8C16D]">
                                              {e.department}
                                            </span>
                                          </td>
                                          <td className="py-2 px-4 text-slate-500 dark:text-slate-300">
                                            {e.processName}
                                          </td>
                                          <td className="py-2 px-4 text-right font-mono">
                                            <div className="font-semibold text-[#0A0E1A] dark:text-white">
                                              {e.qty}
                                            </div>
                                            <div className="text-[9px] text-slate-400">
                                              {e.unit}
                                            </div>
                                          </td>
                                          <td className="py-2 px-4 text-right font-mono text-slate-500 dark:text-slate-300">
                                            {fmtMoney(e.rate)}
                                          </td>
                                          <td className="py-2 px-4 text-right font-mono font-semibold text-[#B88728] dark:text-[#E8C16D]">
                                            {fmtMoney(e.amount)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>

              {/* Grand Total Footer Row */}
              {filteredItems.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold">
                    <td className="py-3 px-4 uppercase tracking-wider text-slate-500 dark:text-slate-300">
                      GRAND TOTAL ({filteredItems.length} PARTIES)
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      <div className="text-[10px] font-normal text-slate-400">
                        Earnings
                      </div>
                      <div className="text-emerald-600 dark:text-emerald-400">
                        {fmtMoney(totals.earning)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      <div className="text-[10px] font-normal text-slate-400">
                        Deductions
                      </div>
                      <div className="text-rose-500 dark:text-rose-400">
                        {fmtMoney(totals.deduction, true)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      <div className="text-[10px] font-normal text-slate-400">
                        Net Salary
                      </div>
                      <div className="text-sky-600 dark:text-sky-400">
                        {fmtMoney(totals.netSalary)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      <div className="text-[10px] font-normal text-slate-400">
                        Advance Payment
                      </div>
                      <div className="text-amber-600 dark:text-amber-400">
                        {fmtMoney(totals.advancePayment, true)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      <div className="text-[10px] font-normal text-slate-400">
                        Net Payable
                      </div>
                      <div className="text-[#B88728] dark:text-[#E8C16D]">
                        {fmtMoney(totals.netPayable)}
                      </div>
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
