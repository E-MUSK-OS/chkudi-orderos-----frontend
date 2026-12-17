import * as XLSX from "xlsx";

export interface SendThankyouCampaignResult {
  sheetId: string;
  sheetName: string;
  totalProcessed: number;
  asinProcessedCount: number;
  asinTemplatesCreated: number;
  autoDispatchedCampaigns: number;
  autoDispatchedRecipients: number;
}

export interface QueueThankyouCampaignResult {
  jobId: string;
  sheetName: string;
  totalContacts: number;
}

export interface WhatsAppMessagingUser {
  id: string;
  phone?: string | null;
  email?: string | null;
  username?: string | null;
  fullName: string;
  businessName?: string | null;
  role: string;
}

const OAUTH_STATE_KEY = "wa_oauth_state";
const SESSION_EVENT_NAME = "wa-user-changed";
const inFlightCodeExchanges = new Map<string, Promise<WhatsAppMessagingUser>>();

export const WHATSAPP_APP_URL =
  process.env.NEXT_PUBLIC_WHATSAPP_APP_URL || "https://netutechno.tech";

export const WHATSAPP_API_URL = `${(
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "")}/whatsapp-messaging`;

function notifyUserChanged(user: WhatsAppMessagingUser | null) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SESSION_EVENT_NAME, { detail: user }));
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel("wa_auth_channel");
      ch.postMessage(user);
      ch.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

function getOrderOsAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token = localStorage.getItem("accessToken") || "";
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseApiJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      json?.message || json?.error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return json as T;
}

export const whatsappMessagingService = {
  subscribeUser(
    listener: (user: WhatsAppMessagingUser | null) => void
  ): () => void {
    if (typeof window === "undefined") return () => {};

    const handleCustom = (e: Event) => {
      listener((e as CustomEvent<WhatsAppMessagingUser | null>).detail ?? null);
    };

    window.addEventListener(SESSION_EVENT_NAME, handleCustom);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel("wa_auth_channel");
        channel.onmessage = (e) => {
          listener((e.data as WhatsAppMessagingUser | null) ?? null);
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener(SESSION_EVENT_NAME, handleCustom);
      channel?.close();
    };
  },

  async verifySession(): Promise<WhatsAppMessagingUser | null> {
    const pendingExchange = inFlightCodeExchanges.values().next().value;
    if (pendingExchange) {
      try {
        return await pendingExchange;
      } catch {
        return null;
      }
    }

    const res = await fetch(`${WHATSAPP_API_URL}/auth/me`, {
      method: "GET",
      credentials: "include",
      headers: {
        ...getOrderOsAuthHeaders(),
      },
    });
    if (res.status === 401 || res.status === 404) {
      return null;
    }
    const payload = await parseApiJson<{
      success: boolean;
      data: WhatsAppMessagingUser;
    }>(res);
    notifyUserChanged(payload.data);
    return payload.data;
  },

  async logoutSession(): Promise<void> {
    await fetch(`${WHATSAPP_API_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: {
        ...getOrderOsAuthHeaders(),
      },
    }).catch(() => {});
    notifyUserChanged(null);
  },

  redirectToWhatsAppLogin(): void {
    if (typeof window === "undefined") return;
    const state =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2)}`;

    sessionStorage.setItem(OAUTH_STATE_KEY, state);

    const returnUrl = new URL(window.location.href);
    returnUrl.searchParams.delete("wa_code");
    returnUrl.searchParams.delete("msa_code");
    returnUrl.searchParams.delete("state");

    const target = new URL(`${WHATSAPP_APP_URL}/login`);
    target.searchParams.set("returnUrl", returnUrl.toString());
    target.searchParams.set("state", state);
    target.searchParams.set("prompt", "login");

    window.location.href = target.toString();
  },

  async exchangeAuthCode(
    code: string,
    returnedState: string | null
  ): Promise<WhatsAppMessagingUser> {
    const existing = inFlightCodeExchanges.get(code);
    if (existing) return existing;

    const promise = (async () => {
      if (typeof window !== "undefined") {
        const expectedState = sessionStorage.getItem(OAUTH_STATE_KEY);
        if (expectedState && returnedState !== expectedState) {
          throw new Error(
            "Security state mismatch. Please try authenticating again."
          );
        }
        sessionStorage.removeItem(OAUTH_STATE_KEY);
      }

      const res = await fetch(`${WHATSAPP_API_URL}/auth/exchange-code`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getOrderOsAuthHeaders(),
        },
        body: JSON.stringify({ code }),
      });

      const payload = await parseApiJson<{
        success: boolean;
        data: { user: WhatsAppMessagingUser };
      }>(res);

      const user = payload.data.user;
      notifyUserChanged(user);
      return user;
    })().finally(() => {
      inFlightCodeExchanges.delete(code);
    });

    inFlightCodeExchanges.set(code, promise);
    return promise;
  },

  async createContactSheet(
    name: string,
    description?: string
  ): Promise<{ id: string; name: string }> {
    const res = await fetch(`${WHATSAPP_API_URL}/contact-sheets`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...getOrderOsAuthHeaders(),
      },
      body: JSON.stringify({ name, description: description || "" }),
    });
    const payload = await parseApiJson<{ data: { id: string; name: string } }>(
      res
    );
    return payload.data;
  },

  async uploadContactFileToSheet(
    sheetId: string,
    file: File
  ): Promise<{
    totalProcessed?: number;
    createdCount?: number;
    replacedCount?: number;
    asinProcessedCount?: number;
    asinTemplatesCreated?: number;
    autoDispatchedCampaigns?: number;
    autoDispatchedRecipients?: number;
  }> {
    const formData = new FormData();
    formData.append("sheetId", sheetId);
    formData.append("file", file);

    const res = await fetch(`${WHATSAPP_API_URL}/contacts/upload`, {
      method: "POST",
      credentials: "include",
      headers: {
        ...getOrderOsAuthHeaders(),
      },
      body: formData,
    });
    return parseApiJson(res);
  },

  async queueThankyouCampaign(params: {
    username: string;
    batchLabel: string;
    contacts: Array<{ name?: string; phone: string; asin?: string | null }>;
  }): Promise<QueueThankyouCampaignResult> {
    if (!params.contacts.length) {
      throw new Error("No valid customer contacts with phone numbers found.");
    }

    const res = await fetch(`${WHATSAPP_API_URL}/thankyou-campaign`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...getOrderOsAuthHeaders(),
      },
      body: JSON.stringify({
        username: params.username,
        batchLabel: params.batchLabel,
        contacts: params.contacts,
      }),
    });

    const payload = await parseApiJson<{
      success: boolean;
      queued: boolean;
      data: QueueThankyouCampaignResult;
    }>(res);
    return payload.data;
  },

  async sendThankyouCampaign(params: {
    username: string;
    batchLabel: string;
    contacts: Array<{ name?: string; phone: string; asin?: string | null }>;
  }): Promise<SendThankyouCampaignResult> {
    if (!params.contacts.length) {
      throw new Error("No valid customer contacts with phone numbers found.");
    }

    // 1. Build sheet name: OrderOS logged-in full name + current date + timestamp
    const now = new Date();
    const dateLabel = now.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const timeSuffix = now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const baseName = `${params.username.trim() || "OrderOS"}_${dateLabel}`.slice(
      0,
      86
    );
    const sheetName = `${baseName} (${timeSuffix})`.slice(0, 100);

    const sheet = await this.createContactSheet(
      sheetName,
      `Thankyou Message (${params.batchLabel})`
    );

    // 2. Build Excel file with Name, Phone, ASIN and upload to WhatsApp Clone's native /contacts/upload
    // so WhatsApp Clone's built-in ASIN template & campaign auto-dispatch automation runs unchanged.
    const sheetRows = params.contacts.map((c) => ({
      Name: (c.name || "").trim() || "Customer",
      Phone: c.phone.trim(),
      ASIN: (c.asin || "").trim(),
    }));
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Contacts");
    const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const uploadFile = new File([buffer], `${sheet.name}.xlsx`, {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const uploadRes = await this.uploadContactFileToSheet(sheet.id, uploadFile);

    return {
      sheetId: sheet.id,
      sheetName: sheet.name,
      totalProcessed:
        Number(uploadRes?.totalProcessed || 0) || params.contacts.length,
      asinProcessedCount: Number(uploadRes?.asinProcessedCount || 0),
      asinTemplatesCreated: Number(uploadRes?.asinTemplatesCreated || 0),
      autoDispatchedCampaigns: Number(uploadRes?.autoDispatchedCampaigns || 0),
      autoDispatchedRecipients: Number(uploadRes?.autoDispatchedRecipients || 0),
    };
  },
};
