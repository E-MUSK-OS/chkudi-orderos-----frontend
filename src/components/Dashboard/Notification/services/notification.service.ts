import {
  DismissNotificationResponse,
  GetNotificationsResponse,
  MarkNotificationReadResponse,
  UnreadNotificationCountResponse,
} from "../types/notification";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

// =====================================
// Get Notifications
// =====================================

export const getNotifications = async (): Promise<GetNotificationsResponse> => {
  const response = await fetchWithAuth(`${BASE_URL}/notifications`);

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch notifications.");
  }

  return data;
};

// =====================================
// Get Unread Count
// =====================================

export const getUnreadNotificationCount =
  async (): Promise<UnreadNotificationCountResponse> => {
    const response = await fetchWithAuth(
      `${BASE_URL}/notifications/unread-count`,
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Failed to fetch unread count.",
      );
    }

    return data;
  };

// =====================================
// Mark Read
// =====================================

export const markNotificationRead = async (
  notificationId: string,
): Promise<MarkNotificationReadResponse> => {
  const response = await fetchWithAuth(
    `${BASE_URL}/notifications/${notificationId}/read`,
    {
      method: "PATCH",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to mark notification as read.",
    );
  }

  return data;
};

// =====================================
// Dismiss Notification
// =====================================

export const dismissNotification = async (
  notificationId: string,
): Promise<DismissNotificationResponse> => {
  const response = await fetchWithAuth(
    `${BASE_URL}/notifications/${notificationId}/dismiss`,
    {
      method: "PATCH",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to dismiss notification.",
    );
  }

  return data;
};

// =====================================
// Mark All Read
// =====================================

export const markAllNotificationsRead = async (): Promise<void> => {
  const response = await fetchWithAuth(
    `${BASE_URL}/notifications/read-all`,
    {
      method: "PATCH",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to mark all notifications as read.",
    );
  }
};