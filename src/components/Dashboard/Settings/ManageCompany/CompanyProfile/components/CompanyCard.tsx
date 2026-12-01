"use client";

import React, { useState } from "react";
import { User, FileText, Eye, Edit3, Trash2, Check } from "lucide-react";
import { Company } from "../types/company.types";
import { getMediaUrl, getCompanyInitials } from "@/lib/utils";

interface CompanyCardProps {
  company: Company;
  onModify: (company: Company) => void;
  onToggleStatus: (company: Company) => void;
  onDelete?: (company: Company) => void;
  onView?: (company: Company) => void;
  togglingStatus?: boolean;
}

export default function CompanyCard({
  company,
  onModify,
  onToggleStatus,
  onDelete,
  onView,
  togglingStatus = false,
}: CompanyCardProps) {
  const isDraft = company.status === "DRAFT";
  const isActive = company.status === "ACTIVE";
  const [imageError, setImageError] = useState(false);

  return (
    <div className="group relative bg-white border border-[#E7E0D2] hover:border-[#E8C16D] rounded-3xl p-4 sm:p-5 xl:p-6 shadow-sm hover:shadow-md transition-all duration-300 dark:bg-[#0F1626] dark:border-white/[0.08] dark:hover:border-[#E8C16D]/50 dark:shadow-lg dark:hover:shadow-2xl flex flex-col justify-between w-full">
      <div>
        {/* Top Header: Logo + Title + Status + Code */}
        <div className="flex items-start gap-3 sm:gap-3.5">
          {/* Logo container */}
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-50 border border-slate-200 dark:bg-[#161B26] dark:border-white/[0.1] flex items-center justify-center shrink-0 shadow-xs overflow-hidden select-none">
            {company.logoUrl && !imageError ? (
              <img
                src={getMediaUrl(company.logoUrl)}
                alt={company.companyName}
                className="w-full h-full object-contain p-1"
                onError={() => setImageError(true)}
              />
            ) : (
              <span className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 tracking-wider uppercase select-none font-sans">
                {getCompanyInitials(company.companyName)}
              </span>
            )}
          </div>

          {/* Title, Status, and Code */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-col-reverse sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-2">
              <h3
                className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white tracking-wide leading-tight break-words"
                title={company.companyName || "Untitled Company"}
              >
                {company.companyName || "Untitled Company"}
              </h3>

              {/* Status Badge */}
              <div className="shrink-0 sm:mt-0.5 flex items-center gap-1.5 flex-wrap">
                {company.isBranch && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/40">
                    Branch
                  </span>
                )}
                {isActive && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 rounded-full text-xs font-semibold bg-[#1A160E] text-[#E8C16D] border border-[#E8C16D]/30 shadow-xs">
                    <Check size={11} className="stroke-[3] text-[#E8C16D]" />
                    Active
                  </span>
                )}
                {isDraft && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    Draft
                  </span>
                )}
                {!isActive && !isDraft && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    Inactive
                  </span>
                )}
              </div>
            </div>

            <p
              className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium break-words sm:truncate"
              title={
                company.isBranch && company.parentCompanyName
                  ? `Code: ${company.companyCode || "—"} • Company: ${company.parentCompanyName}`
                  : `Code: ${company.companyCode || "—"}`
              }
            >
              <span>
                Code:{" "}
                <span className="text-slate-800 dark:text-slate-200 font-semibold">
                  {company.companyCode || "—"}
                </span>
              </span>
              {Boolean(company.isBranch) && (
                <span className="block sm:inline mt-0.5 sm:mt-0">
                  <span className="hidden sm:inline mx-1.5 text-slate-300 dark:text-slate-600 font-bold">
                    •
                  </span>
                  Company:{" "}
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">
                    {company.parentCompanyName || "—"}
                  </span>
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Middle Details: Owner & GSTN */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {/* Owner Details */}
          <div className="flex items-start gap-2 sm:gap-2.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#FFF9EC] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:border-white/[0.08] flex items-center justify-center shrink-0 text-[#B88728] dark:text-[#E8C16D] mt-0.5">
              <User size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold tracking-wider uppercase text-slate-400">
                Owner
              </p>
              <p
                className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase leading-snug break-words line-clamp-2 mt-0.5"
                title={company.ownerName || "Not Specified"}
              >
                {company.ownerName || "—"}
              </p>
            </div>
          </div>

          {/* GSTN Details */}
          <div className="flex items-start gap-2 sm:gap-2.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#FFF9EC] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:border-white/[0.08] flex items-center justify-center shrink-0 text-[#B88728] dark:text-[#E8C16D] mt-0.5">
              <FileText size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold tracking-wider uppercase text-slate-400">
                GSTN
              </p>
              <p
                className="text-xs font-semibold font-mono text-slate-800 dark:text-slate-200 mt-0.5 tracking-wider break-all"
                title={company.gstNumber}
              >
                {company.gstNumber || "—"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar: Active/Draft Switch & Delete on left, View + Edit on right */}
      <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2 min-w-0">
        {/* Left: Active/Draft Switch & Delete */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Active / Draft Status Switch matching Image 2 */}
          <label
            className={`relative inline-flex items-center select-none ${
              togglingStatus ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
            }`}
            title={
              isActive
                ? "Status: Active (Click to set as Draft)"
                : "Status: Draft (Click to set as Active)"
            }
          >
            <input
              type="checkbox"
              checked={isActive}
              disabled={togglingStatus}
              onChange={() => onToggleStatus(company)}
              className="sr-only peer"
            />
            <div className="w-8 h-4.5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-500 transition-colors"></div>
          </label>

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(company)}
              title="Delete Company"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {/* Right: View & Edit buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onView && (
            <button
              type="button"
              onClick={() => onView(company)}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 hover:text-black dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-slate-300 dark:hover:text-white transition-all cursor-pointer active:scale-95 shadow-xs shrink-0"
            >
              <Eye size={13} className="text-slate-400 shrink-0" />
              <span>View</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onModify(company)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] transition-all cursor-pointer active:scale-95 shadow-xs shrink-0"
          >
            <Edit3 size={13} className="text-[#0A0E1A] shrink-0" />
            <span>Edit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
