"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { clientConfigurationService } from "@/components/Dashboard/Settings/Configuration/services/clientConfiguration.service";

export interface UserPermissions {
  id?: string;
  fullName?: string;
  email?: string;
  role?: string;
  allowedPages?: string[];
  rights?: string | null;
  avatar?: string;
}

export interface NavItem {
  label: string;
  href?: string;
  icon?: any;
  children?: NavItem[];
  external?: boolean;
}

let inMemoryPermissionsUser: UserPermissions | null = null;

/**
 * Stores the server-verified user & permissions in memory (never in localStorage)
 * and notifies all active permission hooks and layout guards.
 */
export function setCurrentUserPermissions(user: UserPermissions | null): void {
  inMemoryPermissionsUser = user;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("user_permissions_updated"));
    window.dispatchEvent(new Event("storage"));
  }
}

/**
 * Safely retrieves the current logged-in user's server-verified permissions from memory.
 */
export function getCurrentUser(): UserPermissions | null {
  if (typeof window === "undefined") return null;
  return inMemoryPermissionsUser;
}

function normalizePermissionTarget(value?: string | null): string {
  if (!value) return "";
  return value.replace(/^\/dashboard\/?/, "").replace(/\/+$/, "").toLowerCase();
}

function getPermissionCandidates(p: any): string[] {
  if (!p || !p.id) return [];
  const raw = [
    normalizePermissionTarget(p.id),
    normalizePermissionTarget(p.path),
    normalizePermissionTarget(PERMISSION_ID_TO_PAGE_SLUG[p.id]),
  ];
  return Array.from(new Set(raw.filter(Boolean)));
}

/**
 * Checks whether a particular path or page module ID is permitted for the given user.
 */
export function isRouteAllowed(
  pathname: string,
  user?: UserPermissions | null
): boolean {
  if (!user) return true; // Let auth guard handle unauthenticated state

  const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";

  // User History is strictly restricted to SUPERADMIN and ADMIN only
  if (cleanPath === "/dashboard/user-history" || cleanPath.startsWith("/dashboard/user-history/")) {
    return user.role === "SUPERADMIN" || user.role === "ADMIN";
  }

  // Super Admin has unrestricted access to all pages
  if (user.role === "SUPERADMIN" || user.role === "MASTER_ADMIN") return true;

  // Extract relative subPath under /dashboard
  let subPath = cleanPath;
  if (cleanPath.startsWith("/dashboard/")) {
    subPath = cleanPath.slice("/dashboard/".length);
  } else if (cleanPath === "/dashboard") {
    subPath = "dashboard";
  } else if (cleanPath.startsWith("/")) {
    subPath = cleanPath.slice(1);
  }

  // 0. Workspace-level Client Configuration enforcement (SuperAdmin is exempt)
  if (typeof window !== "undefined") {
    try {
      const clientConfig = clientConfigurationService.getLocalCachedConfig();
      if (clientConfig) {
        const configData: Record<string, boolean> | null = (clientConfig.configurationData as Record<string, boolean> | null) || null;
        const enabledSections: string[] = clientConfig.enabledSections || [];

        // Never lock SuperAdmin or Admin out of Client Configuration page
        const isClientConfigRoute =
          subPath === "settings/configuration" ||
          subPath.startsWith("settings/configuration/");

        if (!isClientConfigRoute) {
          // Check granular route suppression if configurationData map exists
          if (configData && typeof configData === "object") {
            const routeNodeId = cleanPath
              .replace(/^\/dashboard\/?/, "")
              .replace(/[^a-zA-Z0-9]+/g, "_")
              .replace(/_+$/, "")
              .toLowerCase() || "dashboard";

            if (configData[routeNodeId] === false) {
              return false;
            }
            if (configData[`account_${routeNodeId}`] === false) {
              return false;
            }
          }

          // Check root section suppression only if user does NOT have explicit granular rights
          if (!user.rights && Array.isArray(enabledSections) && enabledSections.length > 0) {
            const lowerSections = enabledSections.map((s: string) =>
              s.toLowerCase().replace(/_/g, "-")
            );
            const firstSegment = subPath.split("/")[0].toLowerCase().replace(/_/g, "-");

            let mappedSegment = firstSegment;
            if (firstSegment === "setting") mappedSegment = "settings";

            if (["profile", "warehouse", "wallet", "notification"].includes(firstSegment)) {
              mappedSegment = "account";
              if (!lowerSections.includes("account") && (!configData || configData["account"] === undefined)) {
                mappedSegment = "";
              }
            }

            if (firstSegment === "quick-search" && !lowerSections.includes("quick-search") && (!configData || configData["quick_search"] !== false)) {
              mappedSegment = "";
            }

            if (firstSegment === "inventory" && !lowerSections.includes("inventory") && (!configData || configData["inventory"] !== false)) {
              mappedSegment = "";
            }

            if (mappedSegment && !lowerSections.includes(mappedSegment)) {
              return false;
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // 1. Primary source of truth: granular rights JSON matrix
  if (user.rights) {
    try {
      const rightsList = typeof user.rights === "string" ? JSON.parse(user.rights) : user.rights;
      if (Array.isArray(rightsList) && rightsList.length > 0) {
        const cleanQuery = subPath.toLowerCase();

        // Exact match first
        const exactMatch = rightsList.find((p: any) =>
          getPermissionCandidates(p).includes(cleanQuery)
        );
        if (exactMatch) {
          return Boolean(exactMatch.read);
        }

        // Longest ancestor match (e.g. "order-process/amazon/order-process" for ".../result")
        let bestAncestor: { perm: any; len: number } | null = null;
        for (const p of rightsList) {
          for (const candidate of getPermissionCandidates(p)) {
            if (cleanQuery.startsWith(candidate + "/")) {
              if (!bestAncestor || candidate.length > bestAncestor.len) {
                bestAncestor = { perm: p, len: candidate.length };
              }
            }
          }
        }
        if (bestAncestor) {
          return Boolean(bestAncestor.perm.read);
        }

        // Descendant match (e.g. parent route when a child route is granted)
        const descendantMatches = rightsList.filter((p: any) =>
          getPermissionCandidates(p).some((candidate) =>
            candidate.startsWith(cleanQuery + "/")
          )
        );
        if (descendantMatches.length > 0) {
          return descendantMatches.some((p: any) => Boolean(p.read));
        }
      }
    } catch (e) {
      console.error("Failed to parse user rights in isRouteAllowed:", e);
    }
  }

  const allowed = user.allowedPages || [];

  // "ALL" grants full access if not explicitly restricted in rights
  if (allowed.includes("ALL")) return true;

  // For ADMIN with empty allowedPages (legacy / unconfigured), default to allow all.
  // If Super Admin has assigned specific pages to this Admin (non-empty), strictly enforce them.
  if (user.role === "ADMIN" && allowed.length === 0) {
    return true;
  }

  // Standard USER with no allowed pages assigned has 0 access
  if (user.role === "USER" && allowed.length === 0) {
    return false;
  }

  // Dashboard root
  if (cleanPath === "/dashboard" || cleanPath === "") {
    return allowed.includes("dashboard") || allowed.includes("ALL");
  }

  // 1. Exact or prefix match against any allowed page
  for (const page of allowed) {
    if (page === "ALL") return true;
    if (subPath === page) return true;
    if (subPath.startsWith(page + "/")) return true;
    if (page.startsWith(subPath + "/")) return true;
  }

  // 2. Legacy alias compatibility
  if (subPath.startsWith("vms")) {
    if (allowed.includes("vms")) return true;
    if (subPath.startsWith("vms/operator") && allowed.includes("vms/operator")) return true;
    if (subPath.startsWith("vms/admin") && allowed.includes("vms/admin")) return true;
    if (subPath.startsWith("vms/scans") && (allowed.includes("vms/scans") || allowed.includes("vms_tracking"))) return true;
  }

  if (subPath.startsWith("products") || subPath.startsWith("inventory")) {
    if (
      allowed.includes("products") ||
      allowed.includes("inventory") ||
      allowed.includes("products/inventory") ||
      allowed.includes("inventory/product") ||
      allowed.includes("inventory/product/product-inventory") ||
      allowed.includes("inventory/material") ||
      allowed.includes("inventory/material/min") ||
      allowed.includes("inventory/material/material-inventory")
    ) {
      return true;
    }
  }

  if (subPath.startsWith("order-process")) {
    if (allowed.includes("orderprocess") || allowed.includes("order-process")) return true;
  }

  if (subPath.startsWith("products-analytics")) {
    if (allowed.includes("products-analytics") || allowed.includes("products")) return true;
  }

  if (subPath.startsWith("quick-search")) {
    if (allowed.includes("quick-search")) return true;
  }

  if (subPath.startsWith("transaction")) {
    if (allowed.includes("transaction")) return true;
  }

  if (subPath.startsWith("sales") || subPath.startsWith("sales-")) {
    if (subPath.includes("gallery") && (allowed.includes("product-gallery") || allowed.includes("sales/product-gallery") || allowed.includes("sales"))) return true;
    if (subPath.includes("challan") && (allowed.includes("challan") || allowed.includes("sales/sales-challan") || allowed.includes("sales-challan"))) return true;
    if (subPath.includes("invoice") && (allowed.includes("invoice") || allowed.includes("sales/sales-invoice") || allowed.includes("sales-invoice"))) return true;
    if (allowed.includes("sales")) return true;
  }

  if (subPath.startsWith("offline-sales") || subPath.startsWith("sales-")) {
    if (subPath.includes("gallery") && (allowed.includes("product-gallery") || allowed.includes("offline-sales/product-gallery") || allowed.includes("offline-sales"))) return true;
    if (subPath.includes("order") && (allowed.includes("sales-order") || allowed.includes("offline-sales/sales-order") || allowed.includes("challan") || allowed.includes("offline-sales/sales-challan"))) return true;
    if (subPath.includes("fulfillment-planning") && (allowed.includes("fulfillment-planning") || allowed.includes("offline-sales/fulfillment-planning") || allowed.includes("sales-order") || allowed.includes("offline-sales/sales-order"))) return true;
    if (subPath.includes("challan") && (allowed.includes("challan") || allowed.includes("offline-sales/sales-challan") || allowed.includes("sales-challan"))) return true;
    if (subPath.includes("invoice") && (allowed.includes("invoice") || allowed.includes("offline-sales/sales-invoice") || allowed.includes("sales-invoice"))) return true;
    if (subPath.includes("credit-note") && (allowed.includes("sales-credit-note") || allowed.includes("offline-sales/credit-note") || allowed.includes("invoice") || allowed.includes("offline-sales/sales-invoice"))) return true;
    if (allowed.includes("offline-sales")) return true;
  }

  if (subPath.startsWith("purchase")) {
    if (subPath.includes("order-desk") && (allowed.includes("order_desk_purchase_mat") || allowed.includes("purchase/material/order-desk") || allowed.includes("purchase-challan") || allowed.includes("purchase/finish-goods/challan"))) return true;
    if (subPath.includes("order") && (allowed.includes("purchase-order") || allowed.includes("purchase/finish-goods/order") || allowed.includes("purchase/material/order") || allowed.includes("order_purchase_mat") || allowed.includes("purchase-challan") || allowed.includes("purchase/finish-goods/challan"))) return true;
    if (subPath.includes("challan") && (allowed.includes("purchase-challan") || allowed.includes("purchase/finish-goods/challan") || allowed.includes("purchase/material/challan") || allowed.includes("challan_purchase_mat"))) return true;
    if (subPath.includes("invoice") && (allowed.includes("purchase-invoice") || allowed.includes("purchase/finish-goods/invoice") || allowed.includes("purchase/material/invoice") || allowed.includes("invoice_purchase_mat"))) return true;
    if (subPath.includes("debit-note") && (allowed.includes("purchase-debit-note") || allowed.includes("purchase/finish-goods/debit-note") || allowed.includes("purchase/material/debit-note") || allowed.includes("purchase/material/debit-note/return") || allowed.includes("purchase/material/debit-note/discount") || allowed.includes("debit_note_mat") || allowed.includes("purchase-invoice") || allowed.includes("purchase/finish-goods/invoice"))) return true;
    if (allowed.includes("purchase")) return true;
  }

  if (subPath.startsWith("account")) {
    if (subPath.startsWith("account/vouchers/bank-vouchers") && (allowed.includes("account/vouchers/bank-vouchers") || allowed.includes("account/vouchers") || allowed.includes("account"))) return true;
    if (subPath.startsWith("account/vouchers/cash-vouchers") && (allowed.includes("account/vouchers/cash-vouchers") || allowed.includes("account/vouchers") || allowed.includes("account"))) return true;
    if (subPath.startsWith("account/vouchers/journal-vouchers") && (allowed.includes("account/vouchers/journal-vouchers") || allowed.includes("account/vouchers") || allowed.includes("account"))) return true;
    if (allowed.includes("account")) return true;
  }

  if (subPath.startsWith("settings")) {
    if (subPath.startsWith("settings/configuration")) {
      if (user.role === "ADMIN" || user.role === "SUPERADMIN") return true;
      return allowed.includes("settings/configuration") || allowed.includes("configuration") || allowed.includes("settings");
    }
    if (subPath.startsWith("settings/manage-users")) {
      return (
        allowed.includes("manage-users") ||
        allowed.includes("settings/manage-users") ||
        allowed.includes("settings") ||
        allowed.some((p) => p.includes("manage-users") || p.includes("user-profile"))
      );
    }
    if (subPath.startsWith("settings/labels")) {
      return allowed.includes("labels") || allowed.includes("settings/labels") || allowed.includes("settings");
    }
    if (subPath.startsWith("settings/manage-product/rack-structure")) {
      return (
        allowed.includes("settings/manage-product/rack-structure") ||
        allowed.includes("settings/manage-product") ||
        allowed.includes("products") ||
        allowed.includes("settings")
      );
    }
    if (subPath.startsWith("settings/manage-product")) {
      return allowed.includes("products") || allowed.includes("settings/manage-product") || allowed.includes("settings");
    }
    if (subPath.startsWith("settings/webstore")) {
      return allowed.includes("webstore") || allowed.includes("settings/webstore") || allowed.includes("settings");
    }
    if (subPath.startsWith("settings/courier-partner")) {
      return allowed.includes("courier-partner") || allowed.includes("settings/courier-partner") || allowed.includes("settings");
    }
    if (subPath.startsWith("settings/tax-class/product-tax-class")) {
      return (
        allowed.includes("settings/tax-class/product-tax-class") ||
        allowed.includes("settings/tax-class") ||
        allowed.includes("tax-class") ||
        allowed.includes("settings")
      );
    }
    if (subPath.startsWith("settings/tax-class/services-tds")) {
      return (
        allowed.includes("settings/tax-class/services-tds") ||
        allowed.includes("settings/tax-class") ||
        allowed.includes("tax-class") ||
        allowed.includes("settings")
      );
    }
    if (subPath.startsWith("settings/tax-class")) {
      return (
        allowed.includes("tax-class") ||
        allowed.includes("settings/tax-class") ||
        allowed.includes("settings/tax-class/product-tax-class") ||
        allowed.includes("settings/tax-class/services-tds") ||
        allowed.includes("settings")
      );
    }
    return allowed.includes("settings");
  }

  // Account section routes
  if (subPath.startsWith("profile")) {
    if (allowed.includes("profile") || allowed.includes("account") || allowed.includes("account/profile")) return true;
    if (user.role === "USER" && (!user.allowedPages || user.allowedPages.length === 0)) return false;
    return true;
  }

  if (subPath.startsWith("warehouse")) {
    if (allowed.includes("warehouse") || allowed.includes("account") || allowed.includes("account/warehouse")) return true;
    return false;
  }

  if (subPath.startsWith("wallet")) {
    if (allowed.includes("wallet") || allowed.includes("account") || allowed.includes("account/wallet")) return true;
    return false;
  }

  if (subPath.startsWith("notification")) {
    if (allowed.includes("notification") || allowed.includes("account") || allowed.includes("account/notification")) return true;
    return true;
  }

  return false;
}

/**
 * Checks if a specific sidebar NavItem is permitted for the given user.
 */
export function isNavItemAllowed(
  item: NavItem,
  user?: UserPermissions | null
): boolean {
  if (!user) return true;
  if (item.href === "/dashboard/user-history") {
    return user.role === "SUPERADMIN" || user.role === "ADMIN";
  }
  if (user.role === "SUPERADMIN" || user.role === "MASTER_ADMIN") return true;

  // Check based on href first if present
  if (item.href) {
    return isRouteAllowed(item.href, user);
  }

  const allowed = user.allowedPages || [];
  if (allowed.includes("ALL")) return true;

  if (user.role === "ADMIN" && allowed.length === 0) {
    return true;
  }

  if (user.role === "USER" && allowed.length === 0) {
    return false;
  }

  // Label-based fallback for parent groups without direct href
  const label = item.label.toLowerCase();
  if (label.includes("dashboard")) return allowed.includes("dashboard") || allowed.some((p) => p.startsWith("dashboard"));
  if (label.includes("vms")) return allowed.some((p) => p.startsWith("vms"));
  if (label.includes("products analytics")) return allowed.some((p) => p.startsWith("products-analytics"));
  if (label.includes("inventory")) return allowed.some((p) => p.startsWith("inventory") || p.startsWith("products"));
  if (label.includes("product")) return allowed.some((p) => p.startsWith("products") || p.startsWith("settings/manage-product") || p.startsWith("inventory"));
  if (label.includes("order process")) return allowed.some((p) => p.startsWith("order-process") || p === "orderprocess");
  if (label.includes("transaction")) return allowed.some((p) => p.startsWith("transaction"));
  if (label === "sales" || label.includes("offline sales")) return allowed.some((p) => p.startsWith("sales") || p === "challan");
  if (label.includes("purchase")) return allowed.some((p) => p.startsWith("purchase"));
  if (label.includes("manage users")) {
    if (user.role === "SUPERADMIN" || user.role === "MASTER_ADMIN") return true;
    if (allowed.includes("ALL")) return true;
    if (user.rights) {
      try {
        const rightsList = typeof user.rights === "string" ? JSON.parse(user.rights) : user.rights;
        if (Array.isArray(rightsList)) {
          const hasRight = rightsList.some((p: any) => {
            if (!p || (!p.read && !p.create && !p.update && !p.delete)) return false;
            const id = (p.id || "").toLowerCase();
            const path = (p.path || "").toLowerCase();
            return id.includes("manage-users") || path.includes("manage-users") || id.includes("user-profile");
          });
          if (hasRight) return true;
        }
      } catch {
        // ignore
      }
    }
    return allowed.some((p) => p.includes("manage-users") || p === "settings" || p.includes("user-profile"));
  }
  if (label.includes("barcode") || label.includes("labels")) return allowed.some((p) => p.includes("labels") || p === "settings");
  if (label.includes("configuration")) {
    if (user.role === "ADMIN" || user.role === "SUPERADMIN") return true;
    return allowed.some((p) => p.includes("configuration") || p === "settings");
  }
  if (label.includes("account")) return allowed.some((p) => p.startsWith("account") || p === "profile" || p === "warehouse" || p === "wallet" || p === "notification");
  if (label.includes("profile")) return allowed.some((p) => p.includes("profile") || p.startsWith("account"));
  if (label.includes("warehouse")) return allowed.some((p) => p.includes("warehouse") || p.startsWith("account"));
  if (label.includes("wallet")) return allowed.some((p) => p.includes("wallet") || p.startsWith("account"));
  if (label.includes("notification")) return allowed.some((p) => p.includes("notification") || p.startsWith("account"));
  if (label.includes("settings")) return allowed.some((p) => p.startsWith("settings") || p.includes("labels") || p.includes("manage-users"));

  return false;
}

/**
 * Recursively filters navigation items based on user permissions.
 * If a parent node has children, it will only be included if at least one of its children is allowed.
 */
export function filterNavItemsForUser(
  items: NavItem[],
  user?: UserPermissions | null,
  isRoot = true
): NavItem[] {
  if (!user) return items;
  if (user.role === "SUPERADMIN") return items;

  const isPrivilegedRole = user.role === "SUPERADMIN" || user.role === "ADMIN";
  const roleScopedItems = isPrivilegedRole
    ? items
    : items.filter((item) => item.href !== "/dashboard/user-history");

  const allowed = user.allowedPages || [];
  if (!user.rights) {
    if (allowed.includes("ALL")) return roleScopedItems;
    if (user.role === "ADMIN" && allowed.length === 0) return roleScopedItems;
  }

  // Workspace-level Client Configuration check for non-SuperAdmins
  let clientEnabledSections: string[] | null = null;
  let clientConfigData: Record<string, boolean> | null = null;

  if (typeof window !== "undefined") {
    try {
      const parsed = clientConfigurationService.getLocalCachedConfig();
      if (parsed) {
        if (Array.isArray(parsed.enabledSections)) {
          clientEnabledSections = parsed.enabledSections.map((s: string) =>
            s.toLowerCase().replace(/_/g, "-")
          );
        }
        if (parsed.configurationData && typeof parsed.configurationData === "object") {
          clientConfigData = parsed.configurationData as unknown as Record<string, boolean>;
        }
      }
    } catch {
      // ignore
    }
  }

  return roleScopedItems
    .map((item) => {
      if (item.href === "/dashboard/user-history") {
        return isPrivilegedRole ? item : null;
      }

      const isClientConfigItem =
        item.label.toLowerCase().includes("configuration") ||
        (item.href && item.href.includes("settings/configuration"));

      const labelKey = item.label.toLowerCase().replace(/\s+/g, "-");
      const nodeId = item.href
        ? item.href
          .replace(/^\/dashboard\/?/, "")
          .replace(/[^a-zA-Z0-9]+/g, "_")
          .replace(/_+$/, "")
          .toLowerCase() || "dashboard"
        : labelKey.replace(/-/g, "_");

      if (!isClientConfigItem) {
        // Top-level section suppression applies ONLY to root navigation items when user has no granular rights
        const hasExplicitRights = Boolean(user?.rights);
        const isLegacyExemptSection =
          ((labelKey === "quick-search" || nodeId === "quick_search") &&
            (!clientConfigData || clientConfigData["quick_search"] !== false)) ||
          ((labelKey === "inventory" || nodeId === "inventory") &&
            (!clientConfigData || clientConfigData["inventory"] !== false));

        if (!hasExplicitRights && !isLegacyExemptSection && isRoot && clientEnabledSections && clientEnabledSections.length > 0) {
          if (!clientEnabledSections.includes(labelKey) && !clientEnabledSections.includes(nodeId.replace(/_/g, "-"))) {
            return null;
          }
        }
      }

      // If item has children, recursively filter them first
      if (item.children && item.children.length > 0) {
        const filteredChildren = filterNavItemsForUser(item.children, user, false);
        if (filteredChildren.length > 0) {
          return {
            ...item,
            children: filteredChildren,
          };
        }
        // If no children survived, check if parent itself has a valid accessible href
        if (item.href && isRouteAllowed(item.href, user)) {
          const { children, ...rest } = item;
          return rest;
        }
        return null;
      }

      // Leaf item suppression check: only check clientConfigData for leaf items!
      if (!isClientConfigItem && clientConfigData && clientConfigData[nodeId] === false) {
        return null;
      }

      // Leaf item permission check
      if (isNavItemAllowed(item, user)) {
        return item;
      }

      return null;
    })
    .filter(Boolean) as NavItem[];
}

/**
 * Returns the first accessible route for this user.
 * Dynamically resolves candidate routes in priority order against isRouteAllowed,
 * ensuring users and admins are never redirected to a route blocked by client configuration.
 */
export function getFirstAllowedRoute(user?: UserPermissions | null): string {
  if (!user || user.role === "SUPERADMIN") return "/dashboard";

  const candidateRoutes = [
    "/dashboard",
    "/dashboard/vms",
    "/dashboard/inventory/product",
    "/dashboard/order-process",
    "/dashboard/products-analytics/amazon",
    "/dashboard/transaction/sales/po-based/upload-requested-po",
    "/dashboard/offline-sales/sales-challan",
    "/dashboard/purchase/finish-goods/order",
    "/dashboard/purchase/finish-goods/challan",
    "/dashboard/settings/configuration/client",
    "/dashboard/settings/manage-users/user-profile",
    "/dashboard/settings/manage-product/product-profile",
    "/dashboard/settings/webstore",
  ];

  for (const route of candidateRoutes) {
    if (isRouteAllowed(route, user)) {
      return route;
    }
  }

  // Safe fallback for Admin and SuperAdmin is the Configuration page
  if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
    return "/dashboard/settings/configuration/client";
  }

  return "/dashboard";
}

/**
 * =========================================================================
 * GRANULAR CRUD PERMISSIONS (Create, Read, Update, Delete)
 * =========================================================================
 */

export interface PageCrudPermission {
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
}

const PERMISSION_ID_TO_PAGE_SLUG: Record<string, string> = {
  dashboard: "dashboard",
  vms: "vms",
  "vms/scans": "vms/scans",
  "vms/scans/trackingid-scan": "vms/scans/trackingid-scan",
  "vms/operator": "vms/operator",
  "vms/admin": "vms/admin",
  "vms/admin/users": "vms/admin/users",
  "vms/admin/account": "vms/admin/account",
  "inventory/material": "inventory/material",
  "inventory/product": "inventory/product",
  "inventory/product/product-inventory": "inventory/product",
  "products/inventory": "inventory/product",
  "settings/update-inventory": "settings/update-inventory",
  "/dashboard/settings/update-inventory": "settings/update-inventory",
  settings_update_inventory: "settings/update-inventory",
  "settings/variation-approvals": "settings/update-inventory",
  "/dashboard/settings/variation-approvals": "settings/update-inventory",
  "settings/manage-product": "settings/manage-product",
  "settings/manage-product/rack-structure": "settings/manage-product/rack-structure",
  "order-process": "order-process",
  "order-process/myntra/manage-tag-loop": "order-process/myntra/manage-tag-loop",
  "order-process/myntra/myntra-order": "order-process/myntra/myntra-order",
  "order-process/myntra/myntra-picklist": "order-process/myntra/myntra-picklist",
  "order-process/myntra/stock-analysis": "order-process/myntra/stock-analysis",
  "order-process/myntra/invoice-formatter": "order-process/myntra/invoice-formatter",
  "order-process/amazon/order-process": "order-process/amazon/order-process",
  "order-process/amazon/awb-scan": "order-process/amazon/awb-scan",
  "order-process/amazon/missing-orders": "order-process/amazon/missing-orders",
  "order-process/amazon/thankyou-message": "order-process/amazon/thankyou-message",
  "order-process/flipkart/order-process": "order-process/flipkart/order-process",
  "order-process/flipkart/awb-scan": "order-process/flipkart/awb-scan",
  "products-analytics/amazon": "products-analytics/amazon",
  "transaction/sales/po-based": "transaction/sales/po-based",
  "sales/product-gallery": "sales/product-gallery",
  "sales/sales-challan": "sales/sales-challan",
  "sales/sales-invoice": "sales/sales-invoice",
  "offline-sales/product-gallery": "offline-sales/product-gallery",
  "offline-sales/sales-order": "offline-sales/sales-order",
  "offline-sales/fulfillment-planning": "offline-sales/fulfillment-planning",
  "offline-sales/sales-challan": "offline-sales/sales-challan",
  "offline-sales/sales-invoice": "offline-sales/sales-invoice",
  "offline-sales/credit-note": "offline-sales/credit-note",
  "purchase/finish-goods/order": "purchase/finish-goods/order",
  "purchase/finish-goods/challan": "purchase/finish-goods/challan",
  "purchase/finish-goods/invoice": "purchase/finish-goods/invoice",
  "purchase/finish-goods/debit-note": "purchase/finish-goods/debit-note",
  "purchase/material/order": "purchase/material/order",
  "purchase/material/challan": "purchase/material/challan",
  "purchase/material/invoice": "purchase/material/invoice",
  "purchase/material/debit-note/return": "purchase/material/debit-note/return",
  "purchase/material/debit-note/discount": "purchase/material/debit-note/discount",
  "purchase/material/order-desk": "purchase/material/order-desk",
  "settings/webstore": "settings/webstore",
  "settings/myntra": "settings/myntra",
  "settings/labels/label-config": "settings/labels/label-config",
  "settings/labels/label-print": "settings/labels/label-print",
  "settings/manage-users": "settings/manage-users",
  "/dashboard/settings/manage-users/user-profile": "settings/manage-users",
  "/dashboard/settings/manage-users/user-profile/create-user": "settings/manage-users",
  "settings/manage-users/user-profile": "settings/manage-users",
  "settings/manage-users/user-profile/create-user": "settings/manage-users",
  "manage-users": "settings/manage-users",
  profile: "profile",
  warehouse: "warehouse",
  wallet: "wallet",
  notification: "notification",
  "account/profile": "profile",
  "account/warehouse": "warehouse",
  "account/wallet": "wallet",
  "account/notification": "notification",
  vms_tracking: "vms/scans/trackingid-scan",
  products_profile: "settings/manage-product",
  order_process_amazon: "order-process/amazon/order-process",
  order_process_flipkart: "order-process/flipkart/order-process",
  order_process_myntra: "order-process/myntra/myntra-picklist",
  warehouse_inventory: "inventory/product",
  sku_mapping: "settings/labels/label-print",
  barcode_labels: "settings/labels/label-config",
  settings_manage_users: "settings/manage-users",
  order_purchase_mat: "purchase/finish-goods/order",
  challan_purchase_mat: "purchase/finish-goods/challan",
  invoice_purchase_mat: "purchase/finish-goods/invoice",
  debit_note_mat: "sales/sales-invoice",
  order_desk_purchase_mat: "purchase/finish-goods/challan",
};

/**
 * Evaluates the user's specific CRUD rights for a given page/resource.
 */
export function getPagePermission(
  pageSlug: string,
  user?: UserPermissions | null
): PageCrudPermission {
  if (!user) {
    return { create: true, read: true, update: true, delete: true };
  }

  // Super Admin has unrestricted CRUD access to all resources
  if (user.role === "SUPERADMIN") {
    return { create: true, read: true, update: true, delete: true };
  }

  // 1. If user has rights JSON matrix stored, it is the PRIMARY source of truth!
  if (user.rights) {
    try {
      const rightsList = typeof user.rights === "string" ? JSON.parse(user.rights) : user.rights;
      if (Array.isArray(rightsList) && rightsList.length > 0) {
        const cleanQuery = normalizePermissionTarget(pageSlug) || "dashboard";

        const exactMatches = rightsList.filter((p: any) =>
          getPermissionCandidates(p).includes(cleanQuery)
        );
        let matchingPerms = exactMatches;

        if (matchingPerms.length === 0) {
          // Prefer the most specific ancestor resource (e.g. ".../order-process" for ".../order-process/result")
          let bestLen = 0;
          let bestAncestors: any[] = [];
          for (const p of rightsList) {
            for (const candidate of getPermissionCandidates(p)) {
              if (cleanQuery.startsWith(candidate + "/")) {
                if (candidate.length > bestLen) {
                  bestLen = candidate.length;
                  bestAncestors = [p];
                } else if (candidate.length === bestLen) {
                  bestAncestors.push(p);
                }
              }
            }
          }
          matchingPerms = bestAncestors;
        }

        if (matchingPerms.length === 0) {
          matchingPerms = rightsList.filter((p: any) =>
            getPermissionCandidates(p).some((candidate) =>
              candidate.startsWith(cleanQuery + "/")
            )
          );
        }

        if (matchingPerms.length > 0) {
          return {
            create: matchingPerms.some((p: any) => Boolean(p.create)),
            read: matchingPerms.some((p: any) => Boolean(p.read)),
            update: matchingPerms.some((p: any) => Boolean(p.update)),
            delete: matchingPerms.some((p: any) => Boolean(p.delete)),
          };
        }
      }
    } catch (e) {
      console.error("Failed to parse user rights:", e);
    }
  }

  // 2. Fallback: "ALL" page access grants full permissions if no specific rights entry exists
  const allowed = user.allowedPages || [];
  if (allowed.includes("ALL")) {
    return { create: true, read: true, update: true, delete: true };
  }

  // Fallback: If no granular rights matrix exists, fall back to route-level access
  const routeAllowed = isRouteAllowed(pageSlug, user);
  return {
    create: routeAllowed,
    read: routeAllowed,
    update: routeAllowed,
    delete: routeAllowed,
  };
}

export function canUserCreate(pageSlug: string, user?: UserPermissions | null): boolean {
  return getPagePermission(pageSlug, user).create;
}

export function canUserRead(pageSlug: string, user?: UserPermissions | null): boolean {
  return getPagePermission(pageSlug, user).read;
}

export function canUserUpdate(pageSlug: string, user?: UserPermissions | null): boolean {
  return getPagePermission(pageSlug, user).update;
}

export function canUserDelete(pageSlug: string, user?: UserPermissions | null): boolean {
  return getPagePermission(pageSlug, user).delete;
}

/**
 * React hook to reactively retrieve Create, Read, Update, Delete rights
 * for the current logged-in user on a specific page/resource.
 */
export function usePagePermissions(pageSlug: string) {
  const [currentUser, setCurrentUser] = useState<UserPermissions | null>(null);

  useEffect(() => {
    setCurrentUser(getCurrentUser());

    const handleUpdate = () => {
      setCurrentUser(getCurrentUser());
    };
    window.addEventListener("user_permissions_updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener("user_permissions_updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const perms = getPagePermission(pageSlug, currentUser);
  const isAllowed = isRouteAllowed(pageSlug, currentUser);

  return {
    ...perms,
    canCreate: perms.create,
    canRead: perms.read,
    canUpdate: perms.update,
    canDelete: perms.delete,
    isAllowed,
    user: currentUser,
  };
}

/**
 * Normalizes any dashboard pathname into a canonical page slug.
 */
export function getSlugFromPathname(pathname: string): string {
  if (!pathname) return "dashboard";
  let clean = pathname.split("?")[0].replace(/\/+$/, "");
  if (clean.startsWith("/dashboard/")) {
    clean = clean.slice("/dashboard/".length);
  } else if (clean === "/dashboard" || clean === "") {
    return "dashboard";
  } else if (clean.startsWith("/")) {
    clean = clean.slice(1);
  }

  // Normalize sub-action routes to their parent resource IDs
  if (clean.startsWith("settings/manage-users")) {
    return "settings/manage-users";
  }
  if (clean.startsWith("settings/manage-product/rack-structure")) {
    return "settings/manage-product/rack-structure";
  }
  if (clean.startsWith("settings/manage-product")) {
    return "settings/manage-product";
  }
  if (clean.startsWith("settings/manage-material")) {
    return "settings/manage-material";
  }
  if (clean.startsWith("order-process/amazon/order-process")) {
    return "order-process/amazon/order-process";
  }
  if (clean.startsWith("order-process/amazon/awb-scan")) {
    return "order-process/amazon/awb-scan";
  }
  if (clean.startsWith("order-process/amazon/missing-orders")) {
    return "order-process/amazon/missing-orders";
  }
  if (clean.startsWith("order-process/amazon/thankyou-message")) {
    return "order-process/amazon/thankyou-message";
  }
  if (clean.startsWith("order-process/flipkart/order-process")) {
    return "order-process/flipkart/order-process";
  }
  if (clean.startsWith("order-process/flipkart/awb-scan")) {
    return "order-process/flipkart/awb-scan";
  }
  if (clean.startsWith("inventory/product") || clean.startsWith("products/inventory")) {
    return "inventory/product/product-inventory";
  }
  if (clean.startsWith("inventory/material/min")) {
    return "inventory/material/min";
  }
  if (clean.startsWith("inventory/material")) {
    return "inventory/material/material-inventory";
  }
  if (clean.startsWith("vms/scans")) {
    return clean.includes("trackingid") ? "vms/scans/trackingid-scan" : "vms/scans";
  }
  if (clean.startsWith("vms/operator")) {
    return "vms/operator";
  }
  if (clean.startsWith("vms/admin")) {
    if (clean.includes("users")) return "vms/admin/users";
    if (clean.includes("account")) return "vms/admin/account";
    return "vms/admin";
  }

  return clean;
}

/**
 * React hook that automatically detects the current active route via Next.js usePathname()
 * and dynamically retrieves Create, Read, Update, Delete rights for the active page
 * with zero manual configuration required!
 */
export function useCurrentPagePermissions(overrideSlug?: string) {
  const pathname = usePathname();
  const slug = overrideSlug || getSlugFromPathname(pathname || "");
  const perms = usePagePermissions(slug);
  return {
    ...perms,
    slug,
  };
}
