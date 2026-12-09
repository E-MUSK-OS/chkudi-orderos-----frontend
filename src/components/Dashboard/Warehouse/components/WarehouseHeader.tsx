"use client";

import Button from "@/components/ui/Button";
import { Plus, Warehouse } from "lucide-react";

interface Props {
  onAddWarehouse: () => void;
}

export default function WarehouseHeader({ onAddWarehouse }: Props) {
  return (
    <section className="rounded-3xl border border-[#E7E0D2] bg-white p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-2xl">
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <Warehouse className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Warehouse Management
            </h1>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Manage all your warehouses used for inventory, stock movement and
              order fulfillment from one place.
            </p>
          </div>
        </div>

        <Button
          fullWidth={false}
          className="w-full sm:w-auto min-h-[42px] sm:min-h-[44px] h-11 px-5 sm:px-6 rounded-2xl text-xs sm:text-sm font-bold active:scale-[0.98] shrink-0"
          leftIcon={<Plus size={18} />}
          onClick={onAddWarehouse}
        >
          Add Warehouse
        </Button>
      </div>
    </section>
  );
}
