"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import Button from "@/components/ui/Button";

import {
  useNotifications,
  useMarkAllNotificationsRead,
} from "../hooks/useNotifications";
import { Notification } from "../types/notification";

import NotificationCard from "./NotificationCard";
import EmptyNotification from "./EmptyNotification";
import NotificationModal from "./NotificationModal";
import NotificationDialog from "./NotificationDialog";

export default function NotificationList() {
  const [selectedNotification, setSelectedNotification] =
    useState<Notification | null>(null);
  const { data, isLoading } = useNotifications();

  const { mutate: markAllRead } = useMarkAllNotificationsRead();

  const notifications = data?.data ?? [];

  if (isLoading) {
    return <div className="py-20 text-center text-slate-500 dark:text-slate-400">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-[#E7E0D2] bg-white p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-2xl">
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <Bell className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Notifications
            </h1>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Stay updated with all activities.
            </p>
          </div>
        </div>
      </section>

      {notifications.length === 0 ? (
        <EmptyNotification />
      ) : (
        <div className="space-y-4">
          {notifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onClick={() => setSelectedNotification(notification)}
            />
          ))}
        </div>
      )}
      <NotificationDialog
        notification={selectedNotification}
        open={!!selectedNotification}
        onClose={() => setSelectedNotification(null)}
      />
    </div>
  );
}
