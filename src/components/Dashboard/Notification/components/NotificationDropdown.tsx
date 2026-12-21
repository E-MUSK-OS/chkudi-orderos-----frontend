"use client";

import { useMarkAllNotificationsRead, useNotifications } from "../hooks/useNotifications";
import { timeAgo } from "@/utils/timeAgo";
import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface Props {
  onClose: () => void;
}

export default function NotificationDropdown({ onClose }: Props) {
  const { data, isLoading } = useNotifications();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.data ?? [];
  const hasUnread = notifications.some((n) => n.status === "UNREAD");

  return (
    <div
      className="
        absolute
        right-0
        top-12
        z-50
        w-[calc(100vw-1.5rem)]
        sm:w-[420px]
        max-w-sm
        sm:max-w-md
        rounded-2xl
        overflow-hidden
        border
        border-[#E7E0D2]
        bg-white
        shadow-[0_15px_50px_rgba(0,0,0,0.12)]
        dark:border-white/[0.1]
        dark:bg-[#0F1626]
        dark:shadow-2xl
      "
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E7E0D2] bg-[#0A0E1A] px-5 py-3.5 dark:border-white/[0.08] dark:bg-[#080B11]/80">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-amber-100 text-[#C89B3C] dark:border dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-[#F5C451] dark:shadow-[0_0_12px_rgba(245,196,81,0.15)]">
            <Bell size={16} />
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#E8C16D] dark:text-white">Notifications</h3>
            <p className="text-[11px] text-white dark:text-slate-400">Latest Updates</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasUnread && (
            <button
              type="button"
              disabled={markAllRead.isPending}
              onClick={() =>
                markAllRead.mutate(undefined, {
                  onSuccess: () => toast.success("All notifications marked as read."),
                  onError: (err: any) =>
                    toast.error(err?.message || "Failed to mark all notifications as read."),
                })
              }
              className="inline-flex items-center gap-1 rounded-full border border-[#E8C16D]/40 bg-[#E8C16D]/15 px-2.5 py-1 text-[11px] font-bold text-[#E8C16D] hover:bg-[#E8C16D]/25 cursor-pointer disabled:opacity-50 transition"
              title="Mark all notifications as read"
            >
              <CheckCheck size={12} />
              <span>{markAllRead.isPending ? "Reading..." : "Read All"}</span>
            </button>
          )}
          <span className="rounded-full bg-[#E8C16D]/20 px-2.5 py-0.5 text-xs font-bold text-[#C89B3C] dark:border dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#F5C451]">
            {notifications.length}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="max-h-[380px] overflow-y-auto custom-scrollbar">
        {isLoading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Loading...
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10">
            <Bell size={30} className="text-gray-300 dark:text-slate-600" />
            <p className="text-xs text-gray-500 dark:text-slate-400">No notifications</p>
          </div>
        ) : (
          notifications.map((notification) => (
            <Link
              key={notification.id}
              href="/dashboard/notification"
              onClick={onClose}
              className="
                group
                flex
                cursor-pointer
                gap-3.5
                border-b
                border-gray-100
                px-4
                py-3.5
                transition-all
                hover:bg-gray-50
                dark:border-white/[0.04]
                dark:hover:bg-white/[0.04]
              "
            >
              {/* Icon */}
              <div className="relative mt-0.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-[#C89B3C] dark:border dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-[#F5C451]">
                  <Bell size={15} />
                </div>

                {notification.status === "UNREAD" && (
                  <span className="absolute right-0 top-0 h-2 w-2 rounded-full bg-red-500 dark:bg-amber-400 dark:ring-2 dark:ring-[#0F1626]" />
                )}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <h4 className="truncate text-xs font-bold text-gray-900 dark:text-white">
                  {notification.title}
                </h4>

                <p className="mt-0.5 line-clamp-2 text-xs text-gray-500 dark:text-slate-400">
                  {notification.message}
                </p>

                <span className="mt-1 block text-[10px] text-gray-400 font-mono dark:text-slate-500">
                  {timeAgo(notification.createdAt)}
                </span>
              </div>

              <ChevronRight
                size={16}
                className="
                  mt-1.5
                  text-gray-300
                  transition-transform
                  group-hover:translate-x-1
                  group-hover:text-[#C89B3C]
                  dark:text-slate-500
                  dark:group-hover:text-[#F5C451]
                "
              />
            </Link>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-[#E7E0D2] bg-gray-50 p-3 dark:border-white/[0.08] dark:bg-[#080B11]/80">
        <Link
          href="/dashboard/notification"
          onClick={onClose}
          className="
            flex
            w-full
            items-center
            justify-center
            gap-2
            rounded-xl
            border
            border-[#E8C16D]/60
            bg-[#FEFAEE]
            px-4
            py-2.5
            text-xs
            font-bold
            text-[#6A4D1D]
            transition-all
            hover:border-[#E8C16D]
            hover:bg-[#FDF2D1]
            hover:text-[#4A3514]
            ring-1
            ring-[#E8C16D]/20
            dark:ring-0
            dark:border-transparent
            dark:bg-gradient-to-r
            dark:from-[#F5C451]
            dark:to-[#E5A827]
            dark:text-[#080B11]
            dark:shadow-[0_0_15px_rgba(245,196,81,0.25)]
            dark:hover:brightness-105
          "
        >
          View All Notifications
          <ChevronRight size={15} />
        </Link>
      </div>
    </div>
  );
}
