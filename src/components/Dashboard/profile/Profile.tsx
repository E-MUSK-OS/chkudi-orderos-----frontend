import DashboardLayout from "../layout/DashboardLayout";
import { User } from "lucide-react";
import ProfileForm from "./ProfileForm";
import AccountStatus from "./AccountStatus";
import MarketplaceAccounts from "./MarketplaceAccounts";
import ActiveSessions from "./ActiveSessions";

export default function Profile() {
  return (
    <DashboardLayout title="Profile">
      <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-2xl">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <User className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#C89B3C] dark:text-[#F5C451]">
                Account Profile
              </p>

              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">Profile</h1>

              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                View and manage your profile information.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <ProfileForm />
        </div>

        <AccountStatus />
      </div>
      <div className="mt-8">
        <MarketplaceAccounts />
      </div>
      <div className="mt-8">
        <ActiveSessions />
      </div>
    </DashboardLayout>
  );
}
