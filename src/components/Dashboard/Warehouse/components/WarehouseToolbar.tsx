"use client";

import { RotateCw } from "lucide-react";

import Button from "@/components/ui/Button";
import SearchBar from "@/components/ui/SearchBar";
import FilterDropdown from "@/components/ui/FilterDropdown";

interface Props {
  search: string;
  onSearchChange: (value: string) => void;

  status: string;
  onStatusChange: (value: string) => void;

  country: string;
  onCountryChange: (value: string) => void;

  isDefault: string;
  onIsDefaultChange: (value: string) => void;

  countryOptions: {
    label: string;
    value: string;
  }[];

  onDownload: () => void;
  onRefresh: () => void;
}

const statusOptions = [
  {
    label: "All Status",
    value: "",
  },
  {
    label: "Active",
    value: "true",
  },
  {
    label: "Inactive",
    value: "false",
  },
];

const defaultOptions = [
  {
    label: "All Warehouses",
    value: "",
  },
  {
    label: "Default",
    value: "true",
  },
  {
    label: "Non Default",
    value: "false",
  },
];

export default function WarehouseToolbar({
  search,
  onSearchChange,

  status,
  onStatusChange,

  country,
  onCountryChange,

  isDefault,
  onIsDefaultChange,

  countryOptions,

  onDownload,
  onRefresh,
}: Props) {
  return (
    <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-[#E7E0D2] bg-white p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
      {/* Left */}

      <div className="flex flex-1 flex-col gap-3.5 sm:gap-4 lg:flex-row">
        {/* Search */}
        <SearchBar
          value={search}
          onChange={onSearchChange}
          placeholder="Search Warehouse..."
          ariaLabel="Search Warehouse"
          className="lg:max-w-sm"
        />

        {/* Status */}
        <FilterDropdown
          className="w-full lg:w-52"
          options={statusOptions}
          value={status}
          onChange={onStatusChange}
          placeholder="Status"
        />

        <FilterDropdown
          className="w-full lg:w-56"
          options={defaultOptions}
          value={isDefault}
          onChange={onIsDefaultChange}
          placeholder="Default"
        />
      </div>

      <div className="flex items-center justify-stretch sm:justify-end gap-3 w-full lg:w-auto">
        <Button
          variant="secondary"
          fullWidth={false}
          className="w-full sm:w-auto rounded-2xl active:scale-[0.98]"
          leftIcon={<RotateCw size={18} />}
          onClick={onRefresh}
        >
          Refresh
        </Button>
      </div>
    </div>
  );
}