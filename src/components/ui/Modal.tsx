"use client";

import * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type ModalSize = "sm" | "md" | "lg" | "xl" | "2xl" | "4xl" | "full";

interface ModalProps {
  open: boolean;
  onClose: () => void;

  title?: string;
  description?: string;
  icon?: React.ReactNode;

  children: React.ReactNode;

  size?: ModalSize;

  showHeader?: boolean;

  footer?: React.ReactNode;

  bodyClassName?: string;
  contentClassName?: string;
}

const sizeClasses: Record<ModalSize, string> = {
  sm: "w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-md",
  md: "w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-lg",
  lg: "w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-2xl",
  xl: "w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-4xl",
  "2xl": "w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-5xl",
  "4xl": "w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-6xl",
  full: "w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-[94vw]",
};

export default function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  children,
  size = "lg",
  showHeader = true,
  footer,
  bodyClassName,
  contentClassName,
}: ModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent
        className={`
    ${sizeClasses[size]}
    p-0
    overflow-hidden
    !rounded-2xl sm:!rounded-[32px]
    border border-[#E7E0D2] dark:border-white/[0.1]
    bg-white dark:bg-[#0F1626]
    text-[#0A0E1A] dark:text-slate-100
    shadow-2xl
    max-h-[92dvh] sm:max-h-[90vh]
    flex
    flex-col
    ${contentClassName || ""}
  `}
      >
        {showHeader && (
          <DialogHeader
            className="
    sticky
    top-0
    z-10
    border-b border-[#E7E0D2] dark:border-white/[0.08]
    bg-[#FEFAEE] dark:bg-[#080B11]
    px-4 sm:px-6
    py-3.5 sm:py-5
  "
          >
            <div className="flex items-center gap-3">
              {icon && (
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D] shrink-0">
                  {icon}
                </div>
              )}
              <div className="space-y-0.5 min-w-0 pr-8">
                {title && (
                  <DialogTitle className="text-base sm:text-xl font-bold text-[#0A0E1A] dark:text-[#F5C451] truncate">
                    {title}
                  </DialogTitle>
                )}

                {description && (
                  <DialogDescription className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {description}
                  </DialogDescription>
                )}
              </div>
            </div>
          </DialogHeader>
        )}

        <div
          className={`
    custom-scrollbar
    overflow-y-auto
    flex-1
    min-h-0
    px-3.5 sm:px-6
    py-3.5 sm:py-6
    ${bodyClassName || ""}
  `}
        >
          {children}
        </div>

        {footer && (
          <div
            className="
      sticky
      bottom-0
      z-10
      border-t border-[#E7E0D2] dark:border-white/[0.08]
      bg-white/95 dark:bg-[#0F1626]/95
      backdrop-blur-xs
      px-3.5 sm:px-6
      py-3 sm:py-4
    "
          >
            {footer}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
