"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, UserPlus, X, Check, Building, Phone, Mail, MapPin } from "lucide-react";
import { Party } from "../types/purchaseChallan.types";
import { purchaseChallanService } from "../services/purchaseChallan.service";

interface SupplierDetailsSectionProps {
  selectedSupplier: Party | null;
  onSelectSupplier: (supplier: Party | null) => void;
  onOpenLedgerModal: () => void;
}

export default function SupplierDetailsSection({
  selectedSupplier,
  onSelectSupplier,
  onOpenLedgerModal,
}: SupplierDetailsSectionProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [supplierList, setSupplierList] = useState<Party[]>([]);
  const [loading, setLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Search parties on input change (same database & logic as Sales Challan)
  useEffect(() => {
    let active = true;
    const fetchSuppliers = async () => {
      try {
        setLoading(true);
        const data = await purchaseChallanService.getSuppliers(searchTerm);
        if (active) setSupplierList(data);
      } catch (err) {
        console.error("Failed to load suppliers", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    const timer = setTimeout(fetchSuppliers, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 h-full flex flex-col shadow-sm">
      {/* Title */}
      <h3 className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white mb-3">
        Supplier Details [Creditor]
      </h3>

      {/* Search Bar + Add Creditor Button */}
      <div className="relative mb-3" ref={containerRef}>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
              <Search className="w-3.5 h-3.5" />
            </span>
            <input aria-label="Search Party [Sundry Creditor]"
              type="text"
              value={searchTerm}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Search Party [Sundry Creditor]"
              className="w-full h-9 sm:h-10 pl-9 pr-7 text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-[#080B11] border border-slate-200 dark:border-white/[0.08] rounded-xl sm:rounded-2xl focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30 focus:outline-none transition-all shadow-xs"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Add Creditor Button */}
          <button
            type="button"
            onClick={onOpenLedgerModal}
            title="Create New Supplier (Ledger Book)"
            className="h-9 w-9 sm:h-10 sm:w-10 border border-[#E8C16D]/60 bg-[#FEFAEE] text-[#6A4D1D] hover:border-[#E8C16D] hover:bg-[#FDF2D1] hover:text-[#4A3514] ring-1 ring-[#E8C16D]/20 dark:ring-0 dark:bg-[#080B11] dark:border dark:border-white/[0.15] dark:text-[#E8C16D] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 shadow-xs transition-all cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>

        {/* Dropdown Suggestions */}
        {dropdownOpen && (
          <div className="absolute z-20 top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] rounded-2xl shadow-xl max-h-56 overflow-y-auto text-xs p-1.5 animate-in fade-in zoom-in-95 duration-100">
            {loading ? (
              <div className="py-3 px-4 text-center text-slate-500 dark:text-slate-400">
                Searching suppliers...
              </div>
            ) : supplierList.length === 0 ? (
              <div className="py-3 px-4 text-center text-slate-500 dark:text-slate-400">
                <p>No supplier party found.</p>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onOpenLedgerModal();
                  }}
                  className="mt-1 text-[#B88728] dark:text-[#E8C16D] hover:underline font-semibold"
                >
                  + Add New Supplier
                </button>
              </div>
            ) : (
              supplierList.map((party) => {
                const isSelected = selectedSupplier?.id === party.id;
                return (
                  <button
                    key={party.id}
                    type="button"
                    onClick={() => {
                      onSelectSupplier(party);
                      setDropdownOpen(false);
                      setSearchTerm("");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl border-b border-slate-100 dark:border-white/[0.04] last:border-none flex items-center justify-between hover:bg-[#FFF9EC]/60 dark:hover:bg-white/[0.04] transition-colors cursor-pointer ${
                      isSelected ? "bg-[#FFF9EC] dark:bg-white/[0.08]" : ""
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {party.partyName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                        {party.accountCode && <span>Code: {party.accountCode}</span>}
                        {party.phone && <span>Ph: {party.phone}</span>}
                        {party.city && <span>City: {party.city}</span>}
                      </div>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Selected Supplier Summary Card */}
      {selectedSupplier ? (
        <div className="border border-[#E8C16D]/40 bg-[#FFF9EC]/50 dark:border-[#E8C16D]/20 dark:bg-[#1A160E]/50 rounded-2xl p-4 text-xs space-y-2.5 flex-1">
          <div className="flex items-start justify-between">
            <div>
              <div className="font-bold text-slate-900 dark:text-white text-sm">
                {selectedSupplier.partyName}
              </div>
              <div className="text-[11px] text-[#B88728] dark:text-[#E8C16D] font-semibold mt-0.5">
                {selectedSupplier.accountHead || "Sundry Creditors"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectSupplier(null)}
              title="Remove supplier selection"
              className="text-slate-400 hover:text-rose-500 p-1 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5 text-slate-600 dark:text-slate-300 pt-2 border-t border-[#E8C16D]/20">
            {selectedSupplier.contactPerson && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-slate-500 dark:text-slate-400">Contact:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedSupplier.contactPerson}</span>
              </div>
            )}
            {selectedSupplier.phone && (
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{selectedSupplier.phone}</span>
              </div>
            )}
            {selectedSupplier.email && (
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{selectedSupplier.email}</span>
              </div>
            )}
            {(selectedSupplier.addressLine1 || selectedSupplier.city || selectedSupplier.area) && (
              <div className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  {[
                    selectedSupplier.addressLine1,
                    selectedSupplier.addressLine2,
                    selectedSupplier.addressLine3,
                    selectedSupplier.area,
                    selectedSupplier.city,
                    selectedSupplier.state,
                    selectedSupplier.pincode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </div>
            )}
            {selectedSupplier.gstin && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-slate-500 dark:text-slate-400">GSTIN:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{selectedSupplier.gstin}</span>
              </div>
            )}
            {selectedSupplier.pan && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-slate-500 dark:text-slate-400">PAN:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{selectedSupplier.pan}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 pt-2 border-t border-[#E8C16D]/20">
              <span className="font-medium text-slate-500 dark:text-slate-400">Balance:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                ₹{selectedSupplier.openingBalance?.toFixed(2) || "0.00"}{" "}
                <span className="text-[10px] text-slate-500 font-normal">
                  ({selectedSupplier.balanceType || "Credit"})
                </span>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="border border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-slate-50/40 dark:bg-white/[0.01] rounded-2xl p-6 text-center text-xs text-slate-400 dark:text-slate-500 flex-1 flex flex-col items-center justify-center">
          <Building className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">No supplier selected.</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Search from existing suppliers or click the <span className="font-bold text-[#0A0E1A] dark:text-white">+ button</span> above to add.
          </p>
        </div>
      )}
    </div>
  );
}
