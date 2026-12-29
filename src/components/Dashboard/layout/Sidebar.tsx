"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { Barcode } from "lucide-react";
import { ScanBarcode } from "lucide-react";
import Image from "next/image";

import {
  Home,
  Video,
  X,
  Folder,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Package,
  FileSpreadsheet,
  ShoppingBag,
  Settings,
  ArrowLeftRight,
  Users,
} from "lucide-react";
import { useEffect, useLayoutEffect, useState, useMemo, useRef } from "react";
import { getCurrentUser, filterNavItemsForUser, type UserPermissions } from "@/utils/pagePermissions";
import { AnimatePresence, motion } from "framer-motion";
import { operatorLogout } from "@/services/operatorAuth.service";
import { toast } from "sonner";

interface SidebarProps {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

import { navItems, type NavItem } from "@/constants/navigation";

// Strips /dashboard prefix for uniform comparison with base URL routes
export const normalizeRoute = (p?: string): string => {
  if (!p) return "";
  const clean = p.split("?")[0].replace(/\/+$/, "") || "/";
  if (clean === "/dashboard" || clean === "/dashboard/") return "/dashboard";
  if (clean.startsWith("/dashboard/")) return clean.slice("/dashboard".length);
  return clean;
};

// Canonical route standardizing /setting/ and /settings/ uniformly
export const canonicalRoute = (p?: string): string => {
  if (!p) return "";
  let clean = p.split("?")[0].replace(/\/+$/, "") || "/";
  if (clean === "/dashboard" || clean === "/dashboard/") return "/dashboard";
  if (clean.startsWith("/dashboard/")) clean = clean.slice("/dashboard".length);
  if (clean.startsWith("/setting/")) {
    clean = "/settings/" + clean.slice("/setting/".length);
  } else if (clean === "/setting") {
    clean = "/settings";
  }
  return clean;
};

// Deep route matcher for both exact match and nested sub-pages (create, edit, view)
export const isItemActive = (item: NavItem, path: string): boolean => {
  const currentNorm = normalizeRoute(path);
  const currCanon = canonicalRoute(path);

  if (item.href) {
    const itemNorm = normalizeRoute(item.href);
    const itemCanon = canonicalRoute(item.href);

    // 1. Root Dashboard item: ONLY active if current path is /dashboard or root /
    if (itemNorm === "/dashboard") {
      return currentNorm === "/dashboard" || currentNorm === "/";
    }

    // 2. Exact match
    if (currentNorm === itemNorm || currCanon === itemCanon) {
      return true;
    }

    // 3. Manage Company items: match root, edit, view, create/new, and aliases
    if (
      item.label === "Company Profile" ||
      itemCanon === "/settings/company-profile" ||
      itemCanon === "/settings/manage-company/company-profile"
    ) {
      if (
        currCanon === "/settings/company-profile" ||
        currCanon.startsWith("/settings/company-profile/") ||
        currCanon === "/settings/manage-company/company-profile" ||
        currCanon.startsWith("/settings/manage-company/company-profile/")
      ) {
        return true;
      }
    }

    if (
      item.label === "Ledger Book" ||
      itemCanon === "/settings/manage-company/ledger-book" ||
      itemCanon === "/settings/ledger-book"
    ) {
      if (
        currCanon === "/settings/manage-company/ledger-book" ||
        currCanon.startsWith("/settings/manage-company/ledger-book/") ||
        currCanon === "/settings/ledger-book" ||
        currCanon.startsWith("/settings/ledger-book/")
      ) {
        return true;
      }
    }

    if (
      item.label === "Employee Profile" ||
      itemCanon === "/settings/manage-company/employee-profile" ||
      itemCanon === "/settings/employee-profile"
    ) {
      if (
        currCanon === "/settings/manage-company/employee-profile" ||
        currCanon.startsWith("/settings/manage-company/employee-profile/") ||
        currCanon === "/settings/employee-profile" ||
        currCanon.startsWith("/settings/employee-profile/")
      ) {
        return true;
      }
    }

    if (
      item.label === "Salaried Employee" ||
      itemCanon === "/settings/manage-company/salaried-employee" ||
      itemCanon === "/settings/salaried-employee"
    ) {
      if (
        currCanon === "/settings/manage-company/salaried-employee" ||
        currCanon.startsWith("/settings/manage-company/salaried-employee/") ||
        currCanon === "/settings/salaried-employee" ||
        currCanon.startsWith("/settings/salaried-employee/")
      ) {
        return true;
      }
    }

    if (
      item.label === "Upload Excel" ||
      itemCanon === "/settings/upload-excel"
    ) {
      if (
        currCanon === "/settings/upload-excel" ||
        currCanon.startsWith("/settings/upload-excel/") ||
        currCanon.startsWith("/settings/upload-excel")
      ) {
        return true;
      }
    }

    // Purchase & Sales aliases
    if (
      (itemNorm === "/purchase/finish-goods/order" || itemNorm === "/purchase-order") &&
      (currentNorm === "/purchase/finish-goods/order" || currentNorm === "/purchase-order" || currentNorm.startsWith("/purchase-order/") || currentNorm.startsWith("/purchase/finish-goods/order"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/purchase/finish-goods/invoice" || itemNorm === "/purchase-invoice") &&
      (currentNorm === "/purchase/finish-goods/invoice" || currentNorm === "/purchase-invoice" || currentNorm.startsWith("/purchase-invoice/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/purchase/finish-goods/challan" || itemNorm === "/purchase-challan") &&
      (currentNorm === "/purchase/finish-goods/challan" || currentNorm === "/purchase-challan" || currentNorm.startsWith("/purchase-challan/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/sales/product-gallery" || itemNorm === "/product-gallery") &&
      (currentNorm === "/sales/product-gallery" || currentNorm === "/product-gallery" || currentNorm.startsWith("/product-gallery/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/sales/sales-invoice" || itemNorm === "/sales-invoice") &&
      (currentNorm === "/sales/sales-invoice" || currentNorm === "/sales-invoice" || currentNorm.startsWith("/sales-invoice/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/sales/sales-challan" || itemNorm === "/sales-challan") &&
      (currentNorm === "/sales/sales-challan" || currentNorm === "/sales-challan" || currentNorm.startsWith("/sales-challan/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/offline-sales/credit-note" || itemNorm === "/credit-note") &&
      (currentNorm === "/offline-sales/credit-note" ||
        currentNorm.startsWith("/offline-sales/credit-note/") ||
        currentNorm === "/credit-note" ||
        currentNorm.startsWith("/credit-note/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/purchase/finish-goods/debit-note" || itemNorm === "/debit-note") &&
      (currentNorm === "/purchase/finish-goods/debit-note" ||
        currentNorm.startsWith("/purchase/finish-goods/debit-note/") ||
        currentNorm === "/debit-note" ||
        currentNorm.startsWith("/debit-note/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/offline-sales/sales-order" || itemNorm === "/sales-order") &&
      (currentNorm === "/offline-sales/sales-order" ||
        currentNorm.startsWith("/offline-sales/sales-order/") ||
        currentNorm === "/sales-order" ||
        currentNorm.startsWith("/sales-order/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/offline-sales/fulfillment-planning" || itemNorm === "/fulfillment-planning") &&
      (currentNorm === "/offline-sales/fulfillment-planning" ||
        currentNorm.startsWith("/offline-sales/fulfillment-planning/") ||
        currentNorm === "/fulfillment-planning" ||
        currentNorm.startsWith("/fulfillment-planning/"))
    ) {
      return true;
    }
    if (
      (itemNorm === "/offline-sales/sales-challan" || itemNorm === "/sales-challan") &&
      (currentNorm === "/offline-sales/sales-challan" || currentNorm === "/sales-challan" || currentNorm.startsWith("/sales-challan/"))
    ) {
      return true;
    }

    // Settings sub-modules
    if (
      itemCanon === "/settings/manage-product/master-product-profile" &&
      currCanon.startsWith("/settings/manage-product/master-product-profile")
    ) {
      return true;
    }
    if (
      (itemCanon === "/settings/manage-product" || itemCanon === "/settings/manage-product/product-profile") &&
      currCanon.startsWith("/settings/manage-product") &&
      !currCanon.startsWith("/settings/manage-product/master-product-profile") &&
      !currCanon.startsWith("/settings/manage-product/rack-structure") &&
      !currCanon.startsWith("/settings/manage-product/upload-mapping")
    ) {
      return true;
    }
    if (
      itemCanon === "/settings/manage-material/master-material-profile" &&
      currCanon.startsWith("/settings/manage-material/master-material-profile")
    ) {
      return true;
    }
    if (
      (itemCanon === "/settings/manage-material" || itemCanon === "/settings/manage-material/material-profile") &&
      currCanon.startsWith("/settings/manage-material") &&
      !currCanon.startsWith("/settings/manage-material/master-material-profile")
    ) {
      return true;
    }
    if (
      itemCanon === "/settings/labels/label-config" &&
      currCanon.startsWith("/settings/labels/label-config")
    ) {
      return true;
    }
    if (
      itemCanon === "/settings/labels/label-print" &&
      currCanon === "/settings/labels/label-print"
    ) {
      return true;
    }
    if (
      itemCanon &&
      itemCanon.startsWith("/settings/manage-users") &&
      currCanon.startsWith("/settings/manage-users")
    ) {
      return true;
    }

    // 4. Sub-path match for nested sub-routes (e.g. /result, /create, /edit, /view)
    if (
      itemNorm !== "/dashboard" &&
      itemNorm !== "/order-process" &&
      itemNorm !== "/vms" &&
      item.label !== "Dashboard" &&
      (currentNorm.startsWith(itemNorm + "/") || currCanon.startsWith(itemCanon + "/"))
    ) {
      return true;
    }

    // 5. Parent with children sub-path match
    if (item.children && item.children.length > 0 && (currentNorm.startsWith(itemNorm + "/") || currCanon.startsWith(itemCanon + "/"))) {
      return true;
    }
  }

  // 5. If item is "Manage Company" without href, check if current path is under manage-company
  if (item.label === "Manage Company") {
    if (
      currCanon.startsWith("/settings/manage-company") ||
      currCanon.startsWith("/settings/company-profile")
    ) {
      return true;
    }
  }

  // 6. If item has children, check if any child is active
  if (item.children && item.children.length > 0) {
    return item.children.some((child) => isItemActive(child, path));
  }

  return false;
};

const SIDEBAR_SCROLL_KEY = "orderos-sidebar-scroll-top";

export default function Sidebar({
  sidebarOpen,
  sidebarCollapsed,
  setSidebarOpen,
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const hasRestoredScrollRef = useRef(false);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [currentUser, setCurrentUser] = useState<UserPermissions | null>(null);

  useEffect(() => {
    setCurrentUser(getCurrentUser());

    const handleStorage = () => {
      setCurrentUser(getCurrentUser());
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("client_configuration_updated", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("client_configuration_updated", handleStorage);
    };
  }, []);

  const visibleNavItems = useMemo(() => {
    return filterNavItemsForUser(navItems, currentUser);
  }, [currentUser]);

  const handleNavigation = async (href: string) => {
    if (navRef.current) {
      sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(navRef.current.scrollTop));
    }
    const token = localStorage.getItem("operatorAccessToken");

    if (token) {
      try {
        await operatorLogout(token);
      } catch (error) {
        console.error(error);
      } finally {
        localStorage.removeItem("operatorAccessToken");
        localStorage.removeItem("operator");
        localStorage.removeItem("selectedAccount");
        sessionStorage.removeItem("operatorTabActive");
      }
    }

    if (typeof window !== "undefined") {
      sessionStorage.removeItem("vms_from_order_process");
      sessionStorage.removeItem("vms_source");
      localStorage.removeItem("vms_source");
      localStorage.removeItem("vms_from_order_process");
    }

    setSidebarOpen(false);

    router.push(normalizeRoute(href));
  };

  useLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;

    const raw = sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
    if (raw !== null) {
      const savedTop = Number(raw);
      if (Number.isFinite(savedTop)) {
        navEl.scrollTop = savedTop;
        const rafId = requestAnimationFrame(() => {
          if (navRef.current) {
            navRef.current.scrollTop = savedTop;
          }
          hasRestoredScrollRef.current = true;
        });
        return () => cancelAnimationFrame(rafId);
      }
    }

    hasRestoredScrollRef.current = true;
  }, [visibleNavItems, pathname]);

  const handleNavScroll = () => {
    if (!hasRestoredScrollRef.current || !navRef.current) return;
    sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(navRef.current.scrollTop));
  };

  const isMenuActive = (item: NavItem): boolean => {
    return isItemActive(item, pathname);
  };

  const findActivePath = (
    items: NavItem[],
    path: string,
    trail: string[] = [],
    parentKey = "",
  ): string[] | null => {
    for (const item of items) {
      const menuKey = parentKey ? `${parentKey} > ${item.label}` : item.label;
      const nextTrail = [...trail, menuKey];

      // 1. Traverse children first to locate deepest match
      if (item.children && item.children.length > 0) {
        const found = findActivePath(item.children, path, nextTrail, menuKey);
        if (found) return found;
      }

      // 2. Check if this item is active for current path
      if (isItemActive(item, path)) {
        return trail;
      }
    }
    return null;
  };

  const getAllExpandableKeys = (items: NavItem[], parentKey = ""): string[] => {
    const keys: string[] = [];
    for (const item of items) {
      const key = parentKey ? `${parentKey} > ${item.label}` : item.label;
      if (item.children?.length) {
        keys.push(key);
        keys.push(...getAllExpandableKeys(item.children, key));
      }
    }
    return keys;
  };

  useEffect(() => {
    const activeTrail = findActivePath(visibleNavItems, pathname);
    if (activeTrail && activeTrail.length > 0) {
      const next: Record<string, boolean> = {};
      for (const k of getAllExpandableKeys(visibleNavItems)) {
        next[k] = false;
      }
      activeTrail.forEach((menuKey) => {
        next[menuKey] = true;
      });
      setOpenMenus(next);
    }
  }, [pathname, visibleNavItems]);

  const isMenuOpen = (item: NavItem, menuKey: string) => {
    return openMenus[menuKey] ?? isMenuActive(item);
  };

  const toggleMenu = (item: NavItem, menuKey: string) => {
    setOpenMenus((prev) => {
      const currentlyOpen = prev[menuKey] ?? isMenuActive(item);
      if (currentlyOpen) {
        const next = { ...prev, [menuKey]: false };
        Object.keys(next).forEach((k) => {
          if (k.startsWith(`${menuKey} > `)) {
            next[k] = false;
          }
        });
        return next;
      }

      const next: Record<string, boolean> = {};
      for (const k of getAllExpandableKeys(visibleNavItems)) {
        next[k] = false;
      }
      const parts = menuKey.split(" > ");
      parts.forEach((_, idx) => {
        next[parts.slice(0, idx + 1).join(" > ")] = true;
      });
      return next;
    });
  };

  const renderMenu = (items: NavItem[], level = 0, parentKey = "") => {
    const isLevel0 = level === 0;
    const itemHeight = "h-10";
    const itemFontSize = "text-[14px]";
    const iconSize = isLevel0 ? 18 : 16;

    return items.map((item) => {
      const menuKey = parentKey ? `${parentKey} > ${item.label}` : item.label;
      const active = isMenuActive(item);
      const isOpen = isMenuOpen(item, menuKey);
      const hasChildren = !!item.children?.length;
      if (hasChildren) {
        const isSelfActive = sidebarCollapsed
          ? isMenuActive(item)
          : !!item.href && normalizeRoute(pathname) === normalizeRoute(item.href) && !isOpen;

        return (
          <div key={menuKey}>
            <button
              type="button"
              onClick={() => {
                if (sidebarCollapsed && item.href) {
                  void handleNavigation(item.href);
                } else {
                  toggleMenu(item, menuKey);
                }
              }}
              className={`group flex ${itemHeight} w-full items-center justify-between cursor-pointer transition-all duration-300 ease-out ${itemFontSize}
              ${isSelfActive
                  ? "bg-gradient-to-r from-[#F5C451]/20 via-[#F5C451]/5 to-transparent text-white border-l-2 border-[#F5C451] font-semibold shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]"
                  : active
                    ? "text-white bg-white/[0.06] font-medium"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200 font-normal"
                }`}
              style={{
                paddingLeft: `${sidebarCollapsed ? 16 : 10 + level * 14}px`,
                paddingRight: "10px",
              }}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {item.icon && (
                  <item.icon
                    size={iconSize}
                    className={`shrink-0 transition-colors ${isSelfActive || active
                        ? "text-[#F5C451]"
                        : "text-slate-400 group-hover:text-slate-200"
                      }`}
                  />
                )}

                {!sidebarCollapsed && (
                  <span title={item.label} className={`truncate ${itemFontSize}`}>
                    {item.label}
                  </span>
                )}
              </div>

              {!sidebarCollapsed &&
                (isOpen ? (
                  <ChevronUp
                    size={15}
                    className={
                      isSelfActive || active
                        ? "text-[#F5C451]"
                        : "text-slate-400 group-hover:text-slate-200"
                    }
                  />
                ) : (
                  <ChevronDown
                    size={15}
                    className={
                      isSelfActive || active
                        ? "text-[#F5C451]"
                        : "text-slate-400 group-hover:text-slate-200"
                    }
                  />
                ))}
            </button>

            <AnimatePresence initial={false}>
              {!sidebarCollapsed && isOpen && (
                <motion.div
                  initial={{
                    height: 0,
                    opacity: 0,
                    y: -6,
                  }}
                  animate={{
                    height: "auto",
                    opacity: 1,
                    y: 0,
                  }}
                  exit={{
                    height: 0,
                    opacity: 0,
                    y: -6,
                  }}
                  transition={{
                    duration: 0.3,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="overflow-hidden"
                >
                  {renderMenu(item.children!, level + 1, menuKey)}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      }

      return (
        <button
          key={menuKey}
          type="button"
          onClick={() => handleNavigation(item.href!)}
          className={`group flex ${itemHeight} w-full items-center cursor-pointer transition-all duration-300 ease-out ${itemFontSize}
  ${active
              ? "bg-gradient-to-r from-[#F5C451]/20 via-[#F5C451]/5 to-transparent text-white border-l-2 border-[#F5C451] font-semibold shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]"
              : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200 font-normal"
            }`}
          style={{
            paddingLeft: `${sidebarCollapsed ? 16 : 10 + level * 14}px`,
            paddingRight: "10px",
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {item.icon && (
              <item.icon
                size={iconSize}
                className={`shrink-0 transition-colors ${active
                    ? "text-[#F5C451]"
                    : "text-slate-400 group-hover:text-slate-200"
                  }`}
              />
            )}

            {!sidebarCollapsed && (
              <span title={item.label} className={`truncate ${itemFontSize}`}>
                {item.label}
              </span>
            )}
          </div>
        </button>
      );
    });
  };

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close Sidebar Overlay"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 h-[100dvh] border-r border-white/[0.08] bg-[#080B11] text-white transition-all duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
  ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
  ${sidebarCollapsed ? "w-[264px] lg:w-[88px]" : "w-[264px]"}`}
      >
        <div
          className={`relative flex h-full flex-col overflow-hidden py-6 transition-all duration-300
  ${sidebarCollapsed ? "px-5 lg:px-4" : "pl-3.5 pr-4"}`}
        >
          {/* Logo */}
          <div
            className={`flex items-center gap-3
          ${sidebarCollapsed ? "lg:justify-center" : "justify-between px-3"}`}
          >
            <div
              className={`flex min-w-0 flex-1 items-center ${
                sidebarCollapsed ? "lg:justify-center justify-start" : "justify-start"
              }`}
            >
              {sidebarCollapsed ? (
                <>
                  <img
                    src="/images/logos/netuorderos-icon.png"
                    alt="NetuOrderOS"
                    className="hidden lg:block h-10 w-10 object-contain shrink-0"
                  />
                  <img
                    src="/images/logos/netuorderos-dark.png"
                    alt="NetuOrderOS"
                    className="block lg:hidden h-10 w-auto max-w-[200px] object-contain object-left"
                  />
                </>
              ) : (
                <img
                  src="/images/logos/netuorderos-dark.png"
                  alt="NetuOrderOS"
                  className="h-10 sm:h-11 w-auto max-w-[205px] object-contain object-left"
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl text-slate-400 hover:bg-white/[0.08] hover:text-white lg:hidden cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          <nav
            ref={navRef}
            onScroll={handleNavScroll}
            className="custom-scroll mt-6 flex-1 space-y-1 overflow-y-auto pr-1"
          >
            {visibleNavItems.length > 0 ? (
              renderMenu(visibleNavItems)
            ) : (
              <div className="py-6 px-3 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                No accessible pages assigned.
              </div>
            )}
          </nav>

          <style jsx>{`
            @supports (-moz-appearance: none) {
              .custom-scroll {
                scrollbar-width: thin;
                scrollbar-color: rgba(245, 196, 81, 0.35) transparent;
              }
            }
            .custom-scroll::-webkit-scrollbar {
              width: 4px;
            }
            .custom-scroll::-webkit-scrollbar-button,
            .custom-scroll::-webkit-scrollbar-button:single-button,
            .custom-scroll::-webkit-scrollbar-button:vertical:decrement,
            .custom-scroll::-webkit-scrollbar-button:vertical:increment,
            .custom-scroll::-webkit-scrollbar-button:start:decrement,
            .custom-scroll::-webkit-scrollbar-button:end:increment {
              display: none !important;
              width: 0 !important;
              height: 0 !important;
            }
            .custom-scroll::-webkit-scrollbar-track {
              background: transparent;
            }
            .custom-scroll::-webkit-scrollbar-thumb {
              background: rgba(245, 196, 81, 0.35);
              border-radius: 9999px;
            }
            .custom-scroll::-webkit-scrollbar-thumb:hover {
              background: rgba(245, 196, 81, 0.55);
            }
          `}</style>

          <div
            className={`mt-auto border-t border-white/[0.08] pt-5 text-sm text-slate-400
  ${sidebarCollapsed ? "lg:text-center lg:text-xs" : ""}`}
          >
            <span
              className={`block overflow-hidden whitespace-nowrap transition-all duration-300 text-[#F5C451]/80 hover:text-[#F5C451] uppercase font-semibold text-xs tracking-wider
    ${sidebarCollapsed ? "lg:w-0 lg:opacity-0" : "w-auto opacity-100"}`}
            >
              Developed by : NetuTechno
            </span>

            {sidebarCollapsed && (
              <div className="hidden lg:flex h-10 w-10 sm:h-11 sm:w-11 mx-auto items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.02]">
                <img
                  src="/image/netu-logo.jpeg"
                  alt="NetuTechno"
                  className="h-10 w-10 sm:h-11 sm:w-11 object-contain"
                />
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
