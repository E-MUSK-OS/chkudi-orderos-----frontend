"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { MarketplaceLogo } from "@/components/Dashboard/Settings/Webstore/utils/marketplaceLogos";
import {
  UploadMappingStore,
  uploadMappingService,
} from "./services/uploadMapping.service";

export default function UploadMappingView() {
  const [stores, setStores] = useState<UploadMappingStore[]>([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [selectedStoreId, setSelectedStoreId] = useState<string>("");

  const [downloadingBlank, setDownloadingBlank] = useState(false);
  const [downloadingExisting, setDownloadingExisting] = useState(false);
  const [downloadingRate, setDownloadingRate] = useState(false);
  const [uploadingNew, setUploadingNew] = useState(false);
  const [uploadingRate, setUploadingRate] = useState(false);

  const carouselRef = useRef<HTMLDivElement>(null);
  const newUploadInputRef = useRef<HTMLInputElement>(null);
  const rateUploadInputRef = useRef<HTMLInputElement>(null);

  const selectedStore = stores.find((s) => s.id === selectedStoreId) || null;

  const fetchStores = useCallback(async () => {
    try {
      setLoadingStores(true);
      const list = await uploadMappingService.getStores();
      setStores(list);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load webstores");
    } finally {
      setLoadingStores(false);
    }
  }, []);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  const scrollCarousel = (direction: "left" | "right") => {
    if (!carouselRef.current) return;
    const offset = direction === "left" ? -320 : 320;
    carouselRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  const handleDownloadBlank = async () => {
    if (!selectedStoreId) return;
    try {
      setDownloadingBlank(true);
      await uploadMappingService.downloadBlankTemplate(selectedStoreId);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to download blank template");
    } finally {
      setDownloadingBlank(false);
    }
  };

  const handleDownloadExisting = async (source: "existing" | "rate") => {
    if (!selectedStoreId) return;
    try {
      if (source === "existing") setDownloadingExisting(true);
      else setDownloadingRate(true);
      await uploadMappingService.downloadExistingListings(selectedStoreId);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to download existing listings");
    } finally {
      if (source === "existing") setDownloadingExisting(false);
      else setDownloadingRate(false);
    }
  };

  const handleNewUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedStoreId) return;
    try {
      setUploadingNew(true);
      const res = await uploadMappingService.uploadNewMappings(selectedStoreId, file);
      toast.success(
        `Uploaded ${res.processed ?? 0} mapping(s)${res.skipped ? `, ${res.skipped} skipped` : ""}.`
      );
      if (res.errors?.length) {
        toast.warning(res.errors[0]);
      }
      await fetchStores();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to upload mapping file");
    } finally {
      setUploadingNew(false);
      if (newUploadInputRef.current) newUploadInputRef.current.value = "";
    }
  };

  const handleRateUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedStoreId) return;
    try {
      setUploadingRate(true);
      const res = await uploadMappingService.uploadSalesRate(selectedStoreId, file);
      toast.success(
        `Updated ${res.updated ?? 0} listing(s)${res.skipped ? `, ${res.skipped} skipped` : ""}.`
      );
      if (res.errors?.length) {
        toast.warning(res.errors[0]);
      }
      await fetchStores();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update sales rate file");
    } finally {
      setUploadingRate(false);
      if (rateUploadInputRef.current) rateUploadInputRef.current.value = "";
    }
  };

  return (
    <DashboardLayout title="Upload Mapping">
      <div className="mx-auto flex w-full max-w-[1600px] min-h-0 flex-col gap-4 font-sans sm:gap-5">
        {/* Page Header Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Upload className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                Upload Mapping
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                In OrderOS, you can premap Marketplace Sub-SKU with OrderOS SKU.
              </p>
            </div>
          </div>
        </div>

        {/* Webstore Carousel + Action Panel Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm space-y-4">
          {loadingStores ? (
            <div className="flex items-center justify-center py-8 text-xs sm:text-sm text-slate-400 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
              <span>Loading marketplace stores...</span>
            </div>
          ) : stores.length === 0 ? (
            <div className="py-8 text-center text-xs sm:text-sm text-slate-400">
              No active webstores found. Please register a webstore under Settings → Webstore first.
            </div>
          ) : (
            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollCarousel("left")}
                aria-label="Scroll stores left"
                className="hidden md:grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-white/[0.06] cursor-pointer transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div
                ref={carouselRef}
                className="flex flex-1 items-stretch gap-2.5 sm:gap-3 overflow-x-auto custom-scrollbar py-1 px-0.5"
              >
                {stores.map((store) => {
                  const isSelected = store.id === selectedStoreId;
                  return (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => setSelectedStoreId(store.id)}
                      className={`min-w-[138px] min-[375px]:min-w-[152px] min-[425px]:min-w-[164px] md:min-w-[175px] max-w-[210px] shrink-0 flex flex-col items-center justify-between gap-2 sm:gap-2.5 rounded-2xl border p-3 sm:p-3.5 text-center transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#E8C16D] bg-[#FFF9EC] ring-2 ring-[#E8C16D]/30 shadow-sm dark:border-[#F5C451] dark:bg-[#1A160E]"
                          : "border-[#E7E0D2] bg-[#FAF8F4]/70 hover:border-[#E8C16D]/60 hover:bg-[#FFF9EC]/40 dark:border-white/[0.08] dark:bg-[#080B11] dark:hover:border-white/[0.2]"
                      }`}
                    >
                      <MarketplaceLogo
                        name={store.marketplaceName}
                        logoUrl={store.marketplaceLogo}
                        className="w-8 h-8 sm:w-9 sm:h-9 shrink-0"
                      />
                      <span className="text-xs sm:text-[13px] font-bold text-[#0A0E1A] dark:text-white line-clamp-2 leading-snug min-h-[34px] flex items-center">
                        {store.storeName}
                      </span>
                      <span className="inline-flex items-center justify-center rounded-full bg-[#E8C16D] dark:bg-[#F5C451] px-2.5 sm:px-3 py-0.5 text-[10px] sm:text-[11px] font-bold text-[#0A0E1A] whitespace-nowrap">
                        Total Listing {store.totalListing}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollCarousel("right")}
                aria-label="Scroll stores right"
                className="hidden md:grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-white/[0.06] cursor-pointer transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Action Rows shown when a store is selected */}
          {selectedStore && (
            <div className="border-t border-[#E7E0D2] dark:border-white/[0.08] pt-4">
              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,max-content)_auto_1fr] gap-y-3 gap-x-4 items-center">
                {/* Block 1: Blank Template */}
                <div className="flex flex-col gap-2.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#080B11]/60 p-3 md:contents">
                  <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 min-w-0 lg:truncate md:order-1 lg:order-1">
                    Download blank template file for uploading new mapping [listing]...
                  </span>

                  <div className="grid grid-cols-2 md:flex items-center gap-2 shrink-0 md:order-2 lg:order-2">
                    <button
                      type="button"
                      disabled={downloadingBlank}
                      onClick={handleDownloadBlank}
                      className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 md:min-w-[116px] px-3 sm:px-4 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all disabled:opacity-50"
                    >
                      {downloadingBlank ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      disabled={uploadingNew}
                      onClick={() => newUploadInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 md:min-w-[110px] px-3 sm:px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-all disabled:opacity-50"
                    >
                      {uploadingNew ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>Upload</span>
                    </button>
                  </div>
                </div>

                {/* Block 2: Existing Listings & Update Marketplace Sales Rate */}
                <div className="flex flex-col gap-2.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#080B11]/60 p-3 md:contents">
                  <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 min-w-0 lg:truncate md:order-3 lg:order-4">
                    Download existing listings &amp; Update Marketplace Sales Rate ...
                  </span>

                  <div className="grid grid-cols-2 md:flex items-center gap-2 shrink-0 md:order-4 lg:order-5">
                    <button
                      type="button"
                      disabled={downloadingRate}
                      onClick={() => handleDownloadExisting("rate")}
                      className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 md:min-w-[116px] px-3 sm:px-4 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all disabled:opacity-50"
                    >
                      {downloadingRate ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      disabled={uploadingRate}
                      onClick={() => rateUploadInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 md:min-w-[110px] px-3 sm:px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-all disabled:opacity-50"
                    >
                      {uploadingRate ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>Upload</span>
                    </button>
                  </div>
                </div>

                {/* Download Existing Listings (Full width on Mobile/Tablet, Far-right on Laptop) */}
                <div className="md:col-span-2 md:order-5 lg:col-span-1 lg:order-3 lg:justify-self-end">
                  <button
                    type="button"
                    disabled={downloadingExisting}
                    onClick={() => handleDownloadExisting("existing")}
                    className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all disabled:opacity-50 shrink-0 whitespace-nowrap"
                  >
                    {downloadingExisting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>Download Existing Listings</span>
                  </button>
                </div>
              </div>

              <input
                ref={newUploadInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleNewUploadFile}
                aria-label="Upload new mapping file"
                className="hidden"
              />
              <input
                ref={rateUploadInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleRateUploadFile}
                aria-label="Upload sales rate file"
                className="hidden"
              />
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
