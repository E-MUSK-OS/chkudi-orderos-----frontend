"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { socket } from "@/lib/socket";
import { notificationKeys } from "./useNotifications";
import { getCurrentUser } from "@/utils/pagePermissions";

export const useNotificationSocket = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SOCKET_URL && !process.env.NEXT_PUBLIC_API_URL) {
      return;
    }

    const handleConnect = () => {
      const userId = getCurrentUser()?.id;
      if (!userId) return;

      console.log(
        "🟢 Notification Socket Connected:",
        socket.id,
      );

      socket.emit("join:user", userId);

      console.log(
        `👤 Joined notification room: user:${userId}`,
      );
    };

    const handleNewNotification = (notification: unknown) => {
      console.log(
        "🔔 NEW NOTIFICATION RECEIVED:",
        notification,
      );

      // Refresh notification list
      queryClient.invalidateQueries({
        queryKey: notificationKeys.all,
      });

      // Refresh unread count
      queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount,
      });
    };

    socket.on("connect", handleConnect);
    window.addEventListener("user_permissions_updated", handleConnect);

    socket.on(
      "notification:new",
      handleNewNotification,
    );

    if (!socket.connected) {
      socket.connect();
    } else {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      window.removeEventListener("user_permissions_updated", handleConnect);

      socket.off(
        "notification:new",
        handleNewNotification,
      );
    };
  }, [queryClient]);
};