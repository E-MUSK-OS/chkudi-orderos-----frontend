import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";

export default function MaterialStockRemnantPage() {
  return (
    <DashboardLayout title="Material Stock - [ Remnant ]">
      <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-5 py-4 shadow-sm">
        <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
          Material Stock - [ Remnant ]
        </h1>
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
          Material Stock Report - [ Remnant ]
        </p>
      </div>
    </DashboardLayout>
  );
}
