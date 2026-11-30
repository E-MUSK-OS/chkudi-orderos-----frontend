import { api } from "@/services/api";
import type { ClientConfigurationData } from "../types/clientConfiguration.types";

const BASE_URL = "/client-configuration";
export const CLIENT_CONFIG_STORAGE_KEY = "client_configuration";

export interface ClientConfigApiResponse {
  success: boolean;
  message: string;
  data: ClientConfigurationData;
}

export const DEFAULT_CLIENT_CONFIG: ClientConfigurationData = {
  clientName: "Enterprise Plus",
  subscriptionPlan: "Enterprise Plus",
  hasSeparateInventoryDept: false,
  dropdownManagementMode: "FORM_OTHER",
  enabledSections: [
    "dashboard",
    "vms",
    "products",
    "order-process",
    "products-analytics",
    "transaction",
    "sales",
    "purchase",
    "settings",
    "account",
  ],
  enabledRoutes: [],
  configurationData: null,
  isDefault: true,
};

let inFlightPromise: Promise<ClientConfigurationData> | null = null;
let inMemoryClientConfig: ClientConfigurationData | null = null;

function setInMemoryClientConfig(config: ClientConfigurationData | null) {
  inMemoryClientConfig = config;
  if (typeof window !== "undefined") {
    try {
      // Remove any legacy localStorage copy
      localStorage.removeItem(CLIENT_CONFIG_STORAGE_KEY);
    } catch {
      // ignore storage error
    }
    window.dispatchEvent(new Event("client_configuration_updated"));
  }
}

export const clientConfigurationService = {
  async getClientConfig(): Promise<ClientConfigurationData> {
    if (inFlightPromise) {
      return inFlightPromise;
    }

    inFlightPromise = (async () => {
      try {
        const response = await api.get<ClientConfigApiResponse>(BASE_URL);
        if (response?.data) {
          setInMemoryClientConfig(response.data);
          return response.data;
        }
      } catch (err: any) {
        // Silently handle if offline or endpoint unavailable
        const errMsg = String(err?.message || "");
        if (!errMsg.includes("404")) {
          console.debug("Notice fetching client configuration:", err?.message || err);
        }
      }

      if (inMemoryClientConfig) {
        return inMemoryClientConfig;
      }

      setInMemoryClientConfig(DEFAULT_CLIENT_CONFIG);
      return DEFAULT_CLIENT_CONFIG;
    })().finally(() => {
      inFlightPromise = null;
    });

    return inFlightPromise;
  },

  async updateClientConfig(data: Partial<ClientConfigurationData>): Promise<ClientConfigurationData> {
    try {
      const response = await api.put<ClientConfigApiResponse>(BASE_URL, data);
      if (response?.data) {
        setInMemoryClientConfig(response.data);
        return response.data;
      }
    } catch {
      const current = inMemoryClientConfig || DEFAULT_CLIENT_CONFIG;
      const updated = { ...current, ...data, updatedAt: new Date().toISOString() };
      setInMemoryClientConfig(updated);
      return updated;
    }

    const current = inMemoryClientConfig || DEFAULT_CLIENT_CONFIG;
    const updated = { ...current, ...data, updatedAt: new Date().toISOString() };
    setInMemoryClientConfig(updated);
    return updated;
  },

  getLocalCachedConfig(): ClientConfigurationData | null {
    return inMemoryClientConfig;
  },
};

export function getLocalDropdownManagementMode(): "SETTING_MASTERS" | "FORM_OTHER" {
  const cached = clientConfigurationService.getLocalCachedConfig();
  if (cached?.dropdownManagementMode) return cached.dropdownManagementMode;
  if (cached?.configurationData && typeof cached.configurationData === "object") {
    if (cached.configurationData.dropdownManagementMode) {
      return cached.configurationData.dropdownManagementMode;
    }
  }
  return "FORM_OTHER";
}
