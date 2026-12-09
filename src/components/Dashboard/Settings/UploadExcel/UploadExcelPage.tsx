"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import DashboardLayout from "../../layout/DashboardLayout";
import ProfileTabSelector from "./components/ProfileTabSelector";
import ExcelAccordionSection from "./components/ExcelAccordionSection";
import {
  PROFILES_LIST,
  PROFILE_SECTIONS,
  type ProfileKey,
} from "./constants/uploadExcel.constants";

export default function UploadExcelPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Read initial tab from URL query params (e.g. ?tab=product)
  const initialTab = (searchParams.get("tab") as ProfileKey) || "product";
  const [activeTab, setActiveTab] = useState<ProfileKey>(() => {
    return PROFILES_LIST.some((p) => p.key === initialTab) ? initialTab : "product";
  });

  // Keep state synced if URL changes
  useEffect(() => {
    const tabParam = searchParams.get("tab") as ProfileKey;
    if (tabParam && PROFILES_LIST.some((p) => p.key === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (key: ProfileKey) => {
    setActiveTab(key);
    router.replace(`/dashboard/settings/upload-excel?tab=${key}`);
  };

  const activeMeta = PROFILES_LIST.find((p) => p.key === activeTab) || PROFILES_LIST[0];
  const activeSections = PROFILE_SECTIONS[activeTab] || [];

  return (
    <DashboardLayout title="Upload Excel">
      <div className="flex flex-col gap-4 sm:gap-5 w-full font-sans lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Header Banner matching Client, Profile & Wallet pages */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-2xl">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <FileSpreadsheet className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1 sm:space-y-1.5 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Upload Excel
                </h1>

                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {activeMeta.description}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Profile Tabs matching WalletTabs */}
        <div className="shrink-0">
          <ProfileTabSelector activeTab={activeTab} onTabChange={handleTabChange} />
        </div>

        {/* Sections List matching ClientConfigSectionCard */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-3 sm:space-y-3.5 pt-1 sm:pt-2 pr-1">
          {activeSections.map((section, idx) => (
            <ExcelAccordionSection
              key={`${activeTab}-${section.id}`}
              profile={activeTab}
              section={section}
              defaultOpen={idx === 0}
            />
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
