"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";

import {
  CreateOperatorPayload,
  Operator,
  UpdateOperatorPayload,
} from "../types/operator";

// ======================================================
// Validation
// ======================================================

const createSchema = z.object({
  operatorName: z.string().trim().min(2, "Operator name is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const updateSchema = z.object({
  operatorName: z.string().trim().min(2, "Operator name is required"),
  isActive: z.boolean(),
});

type OperatorFormProps =
  | {
      mode: "create";
      operator?: never;
      loading?: boolean;
      onClose?: () => void;
      onSubmit: (data: CreateOperatorPayload) => void | Promise<void>;
    }
  | {
      mode: "update";
      operator: Operator | null;
      loading?: boolean;
      onClose?: () => void;
      onSubmit: (data: UpdateOperatorPayload) => void | Promise<void>;
    };

const OperatorForm: React.FC<OperatorFormProps> = ({
  mode,
  operator,
  loading = false,
  onClose,
  onSubmit,
}) => {
  const form = useForm<any>({
    resolver: zodResolver(mode === "create" ? createSchema : updateSchema),
    defaultValues:
      mode === "create"
        ? {
            operatorName: "",
            password: "",
          }
        : {
            operatorName: "",
            isActive: true,
          },
  });

  useEffect(() => {
    if (mode === "update" && operator) {
      form.reset({
        operatorName: operator.operatorName,
        isActive: operator.isActive,
      });
    }
  }, [form, mode, operator]);

  return (
    <form name="operator-form"
      onSubmit={form.handleSubmit((values) => {
        if (mode === "create") {
          onSubmit(values as CreateOperatorPayload);
        } else {
          onSubmit(values as UpdateOperatorPayload);
        }
      })}
      className="space-y-4 sm:space-y-5"
    >
      {/* Operator Name */}
      <Input
        label="Operator Name"
        placeholder="Enter operator name"
        inputClassName="h-12 sm:h-14 text-sm sm:text-[15px]"
        {...form.register("operatorName")}
        error={
          typeof form.formState.errors.operatorName?.message === "string"
            ? form.formState.errors.operatorName.message
            : undefined
        }
      />

      {/* Password (Create mode only) */}
      {mode === "create" && (
        <Input
          type="password"
          label="Password"
          placeholder="Enter password"
          inputClassName="h-12 sm:h-14 text-sm sm:text-[15px]"
          {...form.register("password")}
          error={
            typeof form.formState.errors.password?.message === "string"
              ? form.formState.errors.password.message
              : undefined
          }
        />
      )}

      {/* Status (Update mode only) */}
      {mode === "update" && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-[#FFFDF9] dark:bg-[#080B11] p-4">
          <div>
            <span className="block text-sm font-semibold text-slate-900 dark:text-white">
              Active Operator
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Allow this operator to log in and scan packages
            </span>
          </div>

          <input aria-label="Select item"
            type="checkbox"
            className="h-5 w-5 accent-[#E8C16D] cursor-pointer"
            checked={
              "isActive" in form.getValues()
                ? Boolean(form.watch("isActive"))
                : false
            }
            onChange={(e) => form.setValue("isActive", e.target.checked)}
          />
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-2 w-full">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="inline-flex w-full sm:w-auto h-10 sm:h-11 items-center justify-center px-5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-[#FEFAEE] hover:text-[#6A4D1D] hover:border-[#E8C16D] dark:hover:bg-white/[0.08] dark:hover:text-white active:scale-[0.98] transition-all cursor-pointer"
          >
            Cancel
          </button>
        )}
        <Button
          type="submit"
          size="md"
          loading={loading}
          fullWidth={false}
          rounded="rounded-2xl"
          className="w-full sm:w-auto !h-10 sm:!h-11 !py-0 px-6 rounded-2xl text-xs sm:text-sm font-bold active:scale-[0.98]"
        >
          {mode === "create" ? "Create Operator" : "Update Operator"}
        </Button>
      </div>
    </form>
  );
};

export default OperatorForm;
