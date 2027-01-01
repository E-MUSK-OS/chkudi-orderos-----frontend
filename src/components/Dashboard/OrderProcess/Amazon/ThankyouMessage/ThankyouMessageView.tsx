"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import Swal from "sweetalert2";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import {
  MessageSquareHeart,
  Search,
  Send,
  Layers,
  Users,
  Phone,
  CheckCircle2,
  Package,
  Calendar,
  ExternalLink,
  Loader2,
  ShieldCheck,
  FilterX,
  ArrowLeft,
  ArrowRight,
  FileSpreadsheet,
  AlertCircle,
  MessageCircle,
  Megaphone,
} from "lucide-react";
import { toast } from "sonner";
import {
  amazonOrderService,
  type AmazonBatchHistoryItem,
  type GetBatchHistoryResponse,
} from "../OrderProcess/services/amazonOrder.service";
import {
  marketingSaasService,
  type MarketingSaasOrderRecord,
  type MarketingSaasUser,
} from "../OrderProcess/services/marketingSaas.service";
import {
  whatsappMessagingService,
  type WhatsAppMessagingUser,
} from "@/services/whatsappMessaging/whatsappMessaging.service";
import { authService } from "@/services/auth/auth.service";
import { socket } from "@/lib/socket";

interface BatchEnrichedSaasRow extends MarketingSaasOrderRecord {
  batchId: string;
  batchLabel: string;
  batchDate: string;
  batchSortOrder: number;
}

interface BatchGroup {
  batchId: string;
  batchLabel: string;
  batchDate: string;
  rows: BatchEnrichedSaasRow[];
}

interface DateGroup {
  dateKey: string;
  dateLabel: string;
  batches: BatchGroup[];
  rows: BatchEnrichedSaasRow[];
}

function normalizeOrderId(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toUpperCase();
}

function formatDisplayDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDisplayTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  // Backend stores batch createdAt/batchDate already shifted to IST in UTC fields
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  });
}

function formatBatchIstDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function startOfDayMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
}

function endOfDayMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
}

function getDateGroupKey(dateStr?: string | null, isAmazonBatch = true): string {
  if (!dateStr) return "__undated__";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "__undated__";
  const year = isAmazonBatch ? d.getUTCFullYear() : d.getFullYear();
  const month = String((isAmazonBatch ? d.getUTCMonth() : d.getMonth()) + 1).padStart(2, "0");
  const day = String(isAmazonBatch ? d.getUTCDate() : d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateKeyLabel(dateKey: string): string {
  if (dateKey === "__undated__") return "Other / Undated";
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function dateKeyToMs(dateKey: string): number | null {
  if (dateKey === "__undated__") return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface ThankyouPageCache {
  authToken: string;
  msaUser: MarketingSaasUser;
  waUser: WhatsAppMessagingUser;
  orderOsUsername: string;
  batches: AmazonBatchHistoryItem[];
  rows: BatchEnrichedSaasRow[];
}

let thankyouPageCache: ThankyouPageCache | null = null;

function getActiveThankyouCache(): ThankyouPageCache | null {
  if (typeof window === "undefined" || !thankyouPageCache) return null;
  const token = localStorage.getItem("accessToken") || "";
  return thankyouPageCache.authToken === token ? thankyouPageCache : null;
}

export default function ThankyouMessageView() {
  const router = useRouter();
  const initialCache = useMemo(() => getActiveThankyouCache(), []);
  const [msaUser, setMsaUser] = useState<MarketingSaasUser | null>(
    initialCache?.msaUser ?? null
  );
  const [waUser, setWaUser] = useState<WhatsAppMessagingUser | null>(
    initialCache?.waUser ?? null
  );
  const [isCheckingAuth, setIsCheckingAuth] = useState(!initialCache);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [orderOsUsername, setOrderOsUsername] = useState(
    initialCache?.orderOsUsername ?? "OrderOS"
  );

  const [batches, setBatches] = useState<AmazonBatchHistoryItem[]>(
    initialCache?.batches ?? []
  );
  const [rows, setRows] = useState<BatchEnrichedSaasRow[]>(
    initialCache?.rows ?? []
  );
  const prefetchedHistoryRef = useRef<Promise<GetBatchHistoryResponse> | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const latestAuthRef = useRef<{
    msaUser: MarketingSaasUser | null;
    waUser: WhatsAppMessagingUser | null;
    orderOsUsername: string;
  }>({
    msaUser: initialCache?.msaUser ?? null,
    waUser: initialCache?.waUser ?? null,
    orderOsUsername: initialCache?.orderOsUsername ?? "OrderOS",
  });

  // Active date & batch selection (null = show date-wise sections; string = show table for that date)
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string>("ALL");

  // Filters
  const [overviewDateRange, setOverviewDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});

  // UI-only row selection for Send Message
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  // Pagination (table view + date-wise overview cards)
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [overviewPage, setOverviewPage] = useState(1);
  const [overviewLimit, setOverviewLimit] = useState(12);

  // Sync Marketing SaaS & WhatsApp Messaging connection state across tabs/modules
  useEffect(() => {
    const unsubSaas = marketingSaasService.subscribeUser((user) => {
      setMsaUser(user);
    });
    const unsubWa = whatsappMessagingService.subscribeUser((user) => {
      setWaUser(user);
    });
    return () => {
      unsubSaas();
      unsubWa();
    };
  }, []);

  // Listen for background WhatsApp thankyou campaign completion/failure events
  useEffect(() => {
    const handleCompleted = (data: {
      jobId?: string;
      sheetName?: string;
      totalProcessed?: number;
      asinProcessedCount?: number;
      autoDispatchedCampaigns?: number;
    }) => {
      const parts = [
        `Sheet "${data?.sheetName || "Contacts"}" created (${data?.totalProcessed ?? 0} contacts)`,
      ];
      if ((data?.asinProcessedCount ?? 0) > 0) {
        parts.push(`${data.asinProcessedCount} ASINs`);
      }
      if ((data?.autoDispatchedCampaigns ?? 0) > 0) {
        parts.push(`${data.autoDispatchedCampaigns} campaign(s) launched`);
      }
      toast.success(parts.join(" • "), {
        id: data?.jobId ? `thankyou-job-${data.jobId}` : undefined,
      });
    };

    const handleFailed = (data: {
      jobId?: string;
      message?: string;
    }) => {
      toast.error(
        data?.message ||
          "Failed to create contact sheet and send WhatsApp campaign.",
        {
          id: data?.jobId ? `thankyou-job-${data.jobId}` : undefined,
        }
      );
    };

    socket.on("whatsapp:thankyouCampaignCompleted", handleCompleted);
    socket.on("whatsapp:thankyouCampaignFailed", handleFailed);
    return () => {
      socket.off("whatsapp:thankyouCampaignCompleted", handleCompleted);
      socket.off("whatsapp:thankyouCampaignFailed", handleFailed);
    };
  }, []);

  // Verify both Marketing SaaS & WhatsApp Messaging sessions on mount + OrderOS username
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const orderOsToken =
          typeof window !== "undefined"
            ? localStorage.getItem("accessToken") || ""
            : "";

        // Start fetching batch history immediately in parallel with session verification
        if (orderOsToken) {
          prefetchedHistoryRef.current = amazonOrderService
            .getBatchHistory(30, orderOsToken, { includeResults: true })
            .catch(() => ({
              success: false,
              data: [] as AmazonBatchHistoryItem[],
              count: 0,
            }));
        }

        const [verifiedSaas, verifiedWa, meRes] = await Promise.all([
          marketingSaasService.verifySession().catch(() => null),
          whatsappMessagingService.verifySession().catch(() => null),
          authService.getMe(orderOsToken).catch(() => null),
        ]);
        if (mounted) {
          const u = meRes?.data;
          const resolvedName =
            String(
              u?.fullName ||
                u?.username ||
                (typeof u?.email === "string" ? u.email.split("@")[0] : "") ||
                "OrderOS"
            ).trim() || "OrderOS";

          latestAuthRef.current = {
            msaUser: verifiedSaas,
            waUser: verifiedWa,
            orderOsUsername: resolvedName,
          };

          setMsaUser(verifiedSaas);
          setWaUser(verifiedWa);
          setOrderOsUsername(resolvedName);
        }
      } finally {
        if (mounted) setIsCheckingAuth(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const loadBatchAndSaasData = useCallback(
    async (
      user: MarketingSaasUser,
      options?: {
        silent?: boolean;
        prefetchedHistoryPromise?: Promise<GetBatchHistoryResponse> | null;
      }
    ) => {
      const silent = Boolean(options?.silent);
      fetchAbortRef.current?.abort();
      const abortController = new AbortController();
      fetchAbortRef.current = abortController;

      try {
        if (!silent) {
          setIsLoadingData(true);
        }

        const historyPromise =
          options?.prefetchedHistoryPromise ||
          amazonOrderService
            .getBatchHistory(30, undefined, { includeResults: true })
            .catch(() => ({
              success: false,
              data: [] as AmazonBatchHistoryItem[],
              count: 0,
            }));

        let cachedBatchList: AmazonBatchHistoryItem[] | null = null;
        let cachedMaps: {
          batchMetaMap: Map<string, { batchId: string; batchLabel: string; batchDate: string; batchSortOrder: number }>;
          orderToBatchMap: Map<string, { batchId: string; batchLabel: string; batchDate: string; batchSortOrder: number }>;
          orderToAsinMap: Map<string, string>;
          skuToAsinMap: Map<string, string>;
        } | null = null;

        const ensureBatchMaps = async () => {
          if (cachedMaps && cachedBatchList) return { batchList: cachedBatchList, ...cachedMaps };
          const historyRes = await historyPromise;
          const batchList = Array.isArray(historyRes?.data) ? historyRes.data : [];
          setBatches(batchList);

          const batchMetaMap = new Map<string, { batchId: string; batchLabel: string; batchDate: string; batchSortOrder: number }>();
          const orderToBatchMap = new Map<string, { batchId: string; batchLabel: string; batchDate: string; batchSortOrder: number }>();
          const orderToAsinMap = new Map<string, string>();
          const skuToAsinMap = new Map<string, string>();

          batchList.forEach((b, idx) => {
            const batchLabel =
              b.batchNumber ||
              b.pdfFileName?.replace(/\.pdf$/i, "") ||
              `Batch ${idx + 1}`;
            const batchDate = b.batchDate || b.createdAt;
            const meta = {
              batchId: b.id,
              batchLabel,
              batchDate,
              batchSortOrder: idx,
            };
            batchMetaMap.set(b.id, meta);

            if (b.results && Array.isArray(b.results)) {
              b.results.forEach((item) => {
                const ordKey = normalizeOrderId(item.orderNumber);
                const awbKey = normalizeOrderId(item.awb);
                if (ordKey && !orderToBatchMap.has(ordKey)) {
                  orderToBatchMap.set(ordKey, meta);
                }
                if (awbKey && !orderToBatchMap.has(awbKey)) {
                  orderToBatchMap.set(awbKey, meta);
                }
                const itemAsin = String(item.asin || item.items?.[0]?.asin || "").trim();
                const itemSku = normalizeOrderId(item.sellerSku || item.items?.[0]?.sku);
                if (itemAsin) {
                  if (ordKey && !orderToAsinMap.has(ordKey)) {
                    orderToAsinMap.set(ordKey, itemAsin);
                  }
                  if (awbKey && !orderToAsinMap.has(awbKey)) {
                    orderToAsinMap.set(awbKey, itemAsin);
                  }
                  if (itemSku && !skuToAsinMap.has(itemSku)) {
                    skuToAsinMap.set(itemSku, itemAsin);
                  }
                }
              });
            }
          });

          cachedBatchList = batchList;
          cachedMaps = { batchMetaMap, orderToBatchMap, orderToAsinMap, skuToAsinMap };
          return { batchList, ...cachedMaps };
        };

        const enrichOrders = (
          saasOrders: MarketingSaasOrderRecord[],
          maps: Awaited<ReturnType<typeof ensureBatchMaps>>
        ) => {
          const { batchList, batchMetaMap, orderToBatchMap, orderToAsinMap, skuToAsinMap } = maps;
          const enriched: BatchEnrichedSaasRow[] = (saasOrders || []).map((ord) => {
            const resolvedAsin =
              (ord.asin && String(ord.asin).trim()) ||
              orderToAsinMap.get(normalizeOrderId(ord.orderId)) ||
              skuToAsinMap.get(normalizeOrderId(ord.sku)) ||
              null;
            const fallbackDate = ord.orderPlacedDate || ord.orderPlaceDate || ord.uploadDate || "";

            if (ord.batchId) {
              const directMeta = batchMetaMap.get(ord.batchId);
              if (directMeta) {
                return {
                  ...ord,
                  asin: resolvedAsin,
                  ...directMeta,
                };
              }
              return {
                ...ord,
                asin: resolvedAsin,
                batchId: ord.batchId,
                batchLabel: `Batch (${ord.batchId})`,
                batchDate: fallbackDate,
                batchSortOrder: batchList.length,
              };
            }

            const match = orderToBatchMap.get(normalizeOrderId(ord.orderId));
            if (match) {
              return {
                ...ord,
                asin: resolvedAsin,
                ...match,
              };
            }
            return {
              ...ord,
              asin: resolvedAsin,
              batchId: "__unassigned__",
              batchLabel: "Direct / Other SaaS Uploads",
              batchDate: fallbackDate,
              batchSortOrder: batchList.length + 1,
            };
          });
          enriched.sort((a, b) => a.batchSortOrder - b.batchSortOrder);
          return enriched;
        };

        let firstPaintDone = false;
        const saasOrders = await marketingSaasService.fetchMyOrders(
          user.role === "ADMIN" ? user.id : undefined,
          {
            signal: abortController.signal,
            onPageChunk: async (ordersSoFar) => {
              if (abortController.signal.aborted) return;
              const maps = await ensureBatchMaps();
              if (abortController.signal.aborted) return;
              const enriched = enrichOrders(ordersSoFar, maps);
              setRows(enriched);
              if (!firstPaintDone) {
                firstPaintDone = true;
                if (!silent) {
                  setSelectedRowIds(new Set());
                  setPage(1);
                  setIsLoadingData(false);
                }
              }
            },
          }
        );

        if (abortController.signal.aborted) return;
        const maps = await ensureBatchMaps();
        const enriched = enrichOrders(saasOrders, maps);
        setRows(enriched);

        if (typeof window !== "undefined" && latestAuthRef.current.waUser) {
          const token = localStorage.getItem("accessToken") || "";
          thankyouPageCache = {
            authToken: token,
            msaUser: user,
            waUser: latestAuthRef.current.waUser,
            orderOsUsername: latestAuthRef.current.orderOsUsername,
            batches: maps.batchList,
            rows: enriched,
          };
        }
      } catch (err: unknown) {
        if (abortController.signal.aborted) return;
        if (!silent) {
          const msg =
            err instanceof Error
              ? err.message
              : "Failed to load Marketing SaaS batch details.";
          toast.error(msg);
        }
      } finally {
        if (!silent && !abortController.signal.aborted) {
          setIsLoadingData(false);
        }
      }
  }, []);

  const bothAccountsLinked = Boolean(msaUser && waUser);

  useEffect(() => {
    latestAuthRef.current.orderOsUsername = orderOsUsername;
  }, [orderOsUsername]);

  useEffect(() => {
    latestAuthRef.current.msaUser = msaUser;
    latestAuthRef.current.waUser = waUser;

    if (msaUser && waUser) {
      const prefetched = prefetchedHistoryRef.current;
      prefetchedHistoryRef.current = null;
      const hasCachedRows = Boolean(getActiveThankyouCache());
      loadBatchAndSaasData(msaUser, {
        silent: hasCachedRows,
        prefetchedHistoryPromise: prefetched,
      });
    } else {
      thankyouPageCache = null;
      setRows([]);
      setBatches([]);
    }
  }, [msaUser, waUser, loadBatchAndSaasData]);

  // Group ALL rows batch-wise
  const allBatchGroups = useMemo<BatchGroup[]>(() => {
    const groupsMap = new Map<string, BatchGroup>();
    rows.forEach((row) => {
      const existing = groupsMap.get(row.batchId);
      if (existing) {
        existing.rows.push(row);
      } else {
        groupsMap.set(row.batchId, {
          batchId: row.batchId,
          batchLabel: row.batchLabel,
          batchDate: row.batchDate,
          rows: [row],
        });
      }
    });
    return Array.from(groupsMap.values());
  }, [rows]);

  // Group ALL batches date-wise (multiple batches on the same date stay grouped under one date section)
  const allDateGroups = useMemo<DateGroup[]>(() => {
    const dateMap = new Map<string, DateGroup>();
    allBatchGroups.forEach((batch) => {
      const isAmazonBatch = batch.batchId !== "__unassigned__";
      const dateKey = getDateGroupKey(batch.batchDate, isAmazonBatch);
      const existing = dateMap.get(dateKey);
      if (existing) {
        existing.batches.push(batch);
        existing.rows.push(...batch.rows);
      } else {
        dateMap.set(dateKey, {
          dateKey,
          dateLabel: formatDateKeyLabel(dateKey),
          batches: [batch],
          rows: [...batch.rows],
        });
      }
    });

    return Array.from(dateMap.values()).sort((a, b) => {
      if (a.dateKey === "__undated__") return 1;
      if (b.dateKey === "__undated__") return -1;
      return b.dateKey.localeCompare(a.dateKey);
    });
  }, [allBatchGroups]);

  // Filtered date-wise sections on the overview screen
  const filteredDateGroups = useMemo<DateGroup[]>(() => {
    const fromMs = overviewDateRange.from ? startOfDayMs(overviewDateRange.from) : null;
    const toMs = overviewDateRange.to
      ? endOfDayMs(overviewDateRange.to)
      : overviewDateRange.from
        ? endOfDayMs(overviewDateRange.from)
        : null;

    if (fromMs === null || toMs === null) {
      return allDateGroups;
    }

    return allDateGroups.filter((group) => {
      const groupMs = dateKeyToMs(group.dateKey);
      if (groupMs === null) return false;
      return groupMs >= fromMs && groupMs <= toMs;
    });
  }, [allDateGroups, overviewDateRange]);

  useEffect(() => {
    setOverviewPage(1);
  }, [overviewDateRange]);

  const overviewTotalPages = Math.max(
    1,
    Math.ceil(filteredDateGroups.length / overviewLimit)
  );
  const paginatedDateGroups = useMemo(() => {
    const start = (overviewPage - 1) * overviewLimit;
    return filteredDateGroups.slice(start, start + overviewLimit);
  }, [filteredDateGroups, overviewPage, overviewLimit]);

  const activeDateGroup = useMemo(() => {
    if (!selectedDateKey) return null;
    return allDateGroups.find((g) => g.dateKey === selectedDateKey) ?? null;
  }, [allDateGroups, selectedDateKey]);

  // Batch dropdown options (for switching between All Batches or a specific batch inside the selected date)
  const batchOptions = useMemo(() => {
    if (!activeDateGroup) return [];
    return [
      {
        value: "ALL",
        label: `All Batches (${activeDateGroup.batches.length})`,
      },
      ...activeDateGroup.batches.map((g) => ({
        value: g.batchId,
        label: g.batchLabel,
      })),
    ];
  }, [activeDateGroup]);

  // Filtered rows for the currently selected date (and optional specific batch + Date Range + Search)
  const filteredRows = useMemo(() => {
    if (!selectedDateKey || !activeDateGroup) return [];
    const allowedBatchIds =
      selectedBatchId === "ALL"
        ? new Set(activeDateGroup.batches.map((b) => b.batchId))
        : new Set([selectedBatchId]);

    const q = searchQuery.trim().toLowerCase();
    const fromMs = dateRange.from ? startOfDayMs(dateRange.from) : null;
    const toMs = dateRange.to
      ? endOfDayMs(dateRange.to)
      : dateRange.from
        ? endOfDayMs(dateRange.from)
        : null;

    return rows.filter((row) => {
      if (!allowedBatchIds.has(row.batchId)) {
        return false;
      }

      if (fromMs !== null && toMs !== null) {
        const rawDate = row.orderPlaceDate || row.batchDate;
        if (!rawDate) return false;
        const parsed = new Date(rawDate);
        if (Number.isNaN(parsed.getTime())) return false;
        const t = parsed.getTime();
        if (t < fromMs || t > toMs) return false;
      }

      if (q) {
        const haystack = [
          row.orderId,
          row.shipToName,
          row.phoneNumber,
          row.sku,
          row.asin,
          row.warehouseCode,
          row.shipToState,
          row.batchLabel,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [rows, selectedDateKey, activeDateGroup, selectedBatchId, dateRange, searchQuery]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedDateKey, selectedBatchId, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / limit));
  const paginatedRows = useMemo(() => {
    const startIdx = (page - 1) * limit;
    return filteredRows.slice(startIdx, startIdx + limit);
  }, [filteredRows, page, limit]);

  // Stats (reflects selected date/batch when inside detail view, or filtered date groups on overview)
  const overviewFilteredRows = useMemo(
    () => filteredDateGroups.flatMap((g) => g.rows),
    [filteredDateGroups]
  );
  const statsSourceRows = selectedDateKey ? filteredRows : overviewFilteredRows;

  const uniqueCustomersWithPhone = useMemo(() => {
    const set = new Set<string>();
    statsSourceRows.forEach((r) => {
      if (r.phoneNumber && r.phoneNumber.trim()) {
        set.add(r.phoneNumber.trim());
      }
    });
    return set.size;
  }, [statsSourceRows]);

  const uniqueAsinCount = useMemo(() => {
    const set = new Set<string>();
    statsSourceRows.forEach((r) => {
      if (r.asin && r.asin.trim()) {
        set.add(r.asin.trim().toUpperCase());
      }
    });
    return set.size;
  }, [statsSourceRows]);

  const activeBatchCount = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.batchId !== "__unassigned__") set.add(r.batchId);
    });
    return Math.max(batches.length, set.size);
  }, [batches.length, rows]);

  const selectedBatchUploadedAt = useMemo(() => {
    if (!selectedDateKey || selectedBatchId === "ALL") return null;
    const batchObj = batches.find((b) => b.id === selectedBatchId);
    if (batchObj?.createdAt || batchObj?.batchDate) {
      return batchObj.createdAt || batchObj.batchDate;
    }
    const groupObj = allBatchGroups.find((g) => g.batchId === selectedBatchId);
    return groupObj?.batchDate || null;
  }, [selectedDateKey, selectedBatchId, batches, allBatchGroups]);

  const handleOpenDateGroup = (dateKey: string, batchId = "ALL") => {
    setSelectedDateKey(dateKey);
    setSelectedBatchId(batchId);
    setSelectedRowIds(new Set());
    setSearchQuery("");
    setDateRange({});
    setPage(1);
  };

  const handleBackToDates = () => {
    setSelectedDateKey(null);
    setSelectedBatchId("ALL");
    setSelectedRowIds(new Set());
    setSearchQuery("");
    setDateRange({});
    setPage(1);
  };

  // Export Helpers
  const buildExportRows = (targetRows: BatchEnrichedSaasRow[]) =>
    targetRows.map((r, index) => ({
      "Sr. No": index + 1,
      "Order ID": r.orderId,
      "Customer Name": r.shipToName || "—",
      "Phone Number": r.phoneNumber || "—",
      SKU: r.sku || "—",
      ASIN: r.asin || "—",
      Warehouse: r.warehouseCode || "—",
      State: r.shipToState || "—",
      "Order Date": formatDisplayDate(r.orderPlaceDate),
    }));

  const handleExportExcel = () => {
    const targetRows =
      selectedRowIds.size > 0
        ? filteredRows.filter((r) => selectedRowIds.has(r.id))
        : filteredRows;

    if (targetRows.length === 0) {
      toast.info("No records available to download.");
      return;
    }
    const ws = XLSX.utils.json_to_sheet(buildExportRows(targetRows));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Thankyou_Message");
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `thankyou-message-batches-${stamp}.xlsx`);
    toast.success(`Downloaded ${targetRows.length} record(s) as Excel.`);
  };

  // Selection toggles (UI-only for Send Message)
  const allOnPageSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((r) => selectedRowIds.has(r.id));

  const toggleSelectAllOnPage = () => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        paginatedRows.forEach((r) => next.delete(r.id));
      } else {
        paginatedRows.forEach((r) => next.add(r.id));
      }
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(dateRange.from) ||
    Boolean(dateRange.to);

  const handleClearFilters = () => {
    setSearchQuery("");
    setDateRange({});
  };

  const handleSendMessage = async () => {
    if (!bothAccountsLinked) {
      toast.error("Please link both Marketing SaaS and WhatsApp accounts first.");
      return;
    }

    const targetRows =
      selectedRowIds.size > 0
        ? filteredRows.filter((r) => selectedRowIds.has(r.id))
        : filteredRows;

    const contacts = targetRows
      .filter((r) => Boolean(r.phoneNumber && r.phoneNumber.trim()))
      .map((r) => ({
        name: (r.shipToName || r.orderId || "").trim(),
        phone: r.phoneNumber.trim(),
        asin: (r.asin || "").trim(),
      }));

    if (contacts.length === 0) {
      toast.error("No valid phone numbers found in the selected records.");
      return;
    }

    const activeBatch =
      selectedBatchId !== "ALL"
        ? allBatchGroups.find((g) => g.batchId === selectedBatchId)
        : null;
    const batchLabel =
      activeBatch?.batchLabel ||
      (activeDateGroup ? `${activeDateGroup.dateLabel} (All Batches)` : "Selected Batch");

    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");

    const confirmRes = await Swal.fire({
      html: `
        <div class="flex flex-col items-center text-center">
          <div class="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/40 shadow-xs dark:bg-[#1A160E] dark:text-[#E8C16D] dark:border-[#E8C16D]/30">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/>
              <path d="m21.854 2.147-10.94 10.939"/>
            </svg>
          </div>
          <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
            Send Thankyou Message?
          </h2>
          <p class="mt-2.5 text-xs sm:text-sm leading-6 text-slate-500 dark:text-slate-400 max-w-sm">
            You are about to send <span class="font-bold text-[#0A0E1A] dark:text-white">${contacts.length}</span> customer contact${contacts.length === 1 ? "" : "s"} from <span class="font-bold text-[#B88728] dark:text-[#E8C16D]">${escapeHtml(batchLabel)}</span> to WhatsApp.
          </p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Yes, Send Now",
      cancelButtonText: "Cancel",
      reverseButtons: true,
      buttonsStyling: false,
      background: isDark ? "#0F1626" : "#ffffff",
      color: isDark ? "#ffffff" : "#0A0E1A",
      customClass: {
        popup: "swal2-orderos-responsive",
        htmlContainer: "!m-0 !p-0 !overflow-visible",
        actions: "swal2-orderos-actions",
        cancelButton:
          "h-10 sm:h-11 px-5 rounded-2xl border border-[#E2E5EA] bg-white text-[#0A0E1A] font-semibold text-xs sm:text-sm hover:bg-[#F8F8F8] active:scale-[0.98] transition-all dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08] cursor-pointer",
        confirmButton:
          "swal2-orderos-gold-confirm h-10 sm:h-11 px-6 rounded-2xl font-bold text-xs sm:text-sm active:scale-[0.98] transition-all cursor-pointer",
      },
    });

    if (!confirmRes.isConfirmed) {
      return;
    }

    try {
      setIsSendingMessage(true);

      const res = await whatsappMessagingService.queueThankyouCampaign({
        username: orderOsUsername,
        batchLabel,
        contacts,
      });

      toast.success(
        `Sent ${res.totalContacts} contacts to WhatsApp ("${res.sheetName}") — dispatching in background`,
        { id: "send-thankyou-campaign" }
      );
      setSelectedRowIds(new Set());
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to create contact sheet and send WhatsApp campaign.";
      toast.error(msg, { id: "send-thankyou-campaign" });
    } finally {
      setIsSendingMessage(false);
    }
  };

  return (
    <DashboardLayout title="Thankyou Message">
      <div className="flex flex-col gap-4 sm:gap-6 font-sans max-w-[1600px] mx-auto min-h-0">
        {/* Page Header Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-3.5 min-[425px]:gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <MessageSquareHeart className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Thankyou Message
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Date-wise Marketing SaaS customer &amp; order details for thank-you messaging.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-[425px]:gap-2.5 w-full xl:w-auto xl:ml-auto xl:justify-end">
              {/* Marketing SaaS Link Status */}
              {isCheckingAuth ? (
                <div className="inline-flex h-10 sm:h-11 w-full min-[425px]:w-auto items-center justify-center min-[425px]:justify-start gap-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.04] px-3 text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  <span>SaaS: Checking...</span>
                </div>
              ) : msaUser ? (
                <div
                  className="inline-flex h-10 sm:h-11 w-full min-[425px]:w-auto sm:max-w-[220px] items-center gap-1.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300 shadow-xs min-w-0"
                  title={`Marketing SaaS Linked: ${msaUser.email}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">SaaS: {msaUser.email}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    router.push("/dashboard/settings/configuration/link-account")
                  }
                  className="inline-flex h-10 sm:h-11 w-full min-[425px]:w-auto items-center justify-center min-[425px]:justify-start gap-1.5 rounded-2xl border border-amber-200 dark:border-amber-800/40 bg-amber-50/80 dark:bg-amber-950/30 px-3 text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300 hover:border-[#E8C16D] transition cursor-pointer"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>SaaS: Not Linked</span>
                </button>
              )}

              {/* WhatsApp Messaging Link Status */}
              {isCheckingAuth ? (
                <div className="inline-flex h-10 sm:h-11 w-full min-[425px]:w-auto items-center justify-center min-[425px]:justify-start gap-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.04] px-3 text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  <span>WhatsApp: Checking...</span>
                </div>
              ) : waUser ? (
                <div
                  className="inline-flex h-10 sm:h-11 w-full min-[425px]:w-auto sm:max-w-[220px] items-center gap-1.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300 shadow-xs min-w-0"
                  title={`WhatsApp Linked: ${waUser.fullName || waUser.email || waUser.phone}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">
                    WhatsApp: {waUser.fullName || waUser.phone || waUser.email}
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    router.push("/dashboard/settings/configuration/link-account")
                  }
                  className="inline-flex h-10 sm:h-11 w-full min-[425px]:w-auto items-center justify-center min-[425px]:justify-start gap-1.5 rounded-2xl border border-amber-200 dark:border-amber-800/40 bg-amber-50/80 dark:bg-amber-950/30 px-3 text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300 hover:border-[#E8C16D] transition cursor-pointer"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>WhatsApp: Not Linked</span>
                </button>
              )}

              {bothAccountsLinked && !selectedDateKey && (
                <DateRangePicker
                  from={overviewDateRange.from}
                  to={overviewDateRange.to}
                  onChange={setOverviewDateRange}
                  onClear={() => setOverviewDateRange({})}
                  placeholder="Filter by Date or Range"
                  className="w-full sm:w-auto sm:min-w-[200px] xl:min-w-[210px]"
                  triggerClassName="w-full sm:w-auto h-10 sm:h-11 rounded-2xl text-xs sm:text-sm"
                />
              )}
            </div>
          </div>
        </div>

        {/* KPI / Status Cards */}
        <div className="grid grid-cols-1 min-[425px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 xl:gap-5">
          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-amber-300 dark:hover:border-amber-500/50 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                {selectedDateKey
                  ? selectedBatchId === "ALL"
                    ? "Selected Date"
                    : "Batch Uploaded"
                  : "Date Groups"}
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/40">
                {selectedDateKey ? (
                  <Calendar className="h-4 w-4" />
                ) : (
                  <Layers className="h-4 w-4" />
                )}
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              {selectedDateKey ? (
                <h3 className="text-lg sm:text-xl lg:text-2xl font-black text-[#0A0E1A] dark:text-white truncate">
                  {selectedBatchId === "ALL"
                    ? activeDateGroup?.dateLabel || "—"
                    : formatBatchIstDate(selectedBatchUploadedAt)}
                </h3>
              ) : (
                <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                  {filteredDateGroups.length}
                </h3>
              )}
              <span className="rounded-lg border px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 shrink-0">
                {selectedDateKey
                  ? selectedBatchId === "ALL"
                    ? `${activeDateGroup?.batches.length ?? 0} Batches`
                    : formatDisplayTime(selectedBatchUploadedAt)
                  : "Dates"}
              </span>
            </div>
          </article>

          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-500/50 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                {selectedDateKey ? "Filtered Records" : "Total SaaS Orders"}
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/40">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {selectedDateKey ? filteredRows.length : overviewFilteredRows.length}
              </h3>
              <span className="rounded-lg border px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                {selectedDateKey ? "Showing" : "Synced"}
              </span>
            </div>
          </article>

          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-purple-300 dark:hover:border-purple-500/50 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                Reachable Phones
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200/60 dark:border-purple-900/40">
                <Phone className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {uniqueCustomersWithPhone}
              </h3>
              <span className="rounded-lg border px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold border-purple-200 dark:border-purple-900/40 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300">
                Unique
              </span>
            </div>
          </article>

          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-blue-300 dark:hover:border-blue-500/50 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                Unique ASINs
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-900/40">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {uniqueAsinCount}
              </h3>
              <span className="rounded-lg border px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                Catalog
              </span>
            </div>
          </article>
        </div>

        {/* Auth Guard / Data Table */}
        {isCheckingAuth ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-8 shadow-sm text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
            <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-400">
              Checking Marketing SaaS &amp; WhatsApp Messaging connections...
            </p>
          </div>
        ) : !bothAccountsLinked ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl sm:rounded-3xl border-2 border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-6 sm:p-8 text-center shadow-sm">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-black text-[#0A0E1A] dark:text-white">
              Link Both Accounts to Continue
            </h2>
            <p className="mt-1.5 max-w-md text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Both Marketing SaaS and WhatsApp Messaging accounts must be linked to OrderOS before sending thank-you messages.
            </p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg text-left">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                      Marketing SaaS
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {msaUser ? msaUser.email : "Not linked"}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${
                    msaUser
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40"
                      : "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40"
                  }`}
                >
                  {msaUser ? "Linked" : "Not Linked"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <MessageCircle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                      WhatsApp Messaging
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {waUser
                        ? waUser.fullName || waUser.phone || waUser.email
                        : "Not linked"}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${
                    waUser
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40"
                      : "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40"
                  }`}
                >
                  {waUser ? "Linked" : "Not Linked"}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/settings/configuration/link-account")
              }
              className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition active:scale-[0.98] cursor-pointer"
            >
              <span>Go to Link Account</span>
              <ExternalLink className="h-4 w-4" />
            </button>
          </div>
        ) : !selectedDateKey ? (
          /* Date-Wise Sections View (groups all batches of the same date together) */
          <div className="space-y-4 sm:space-y-5">
            <div className="border-t border-[#E7E0D2] dark:border-white/[0.08]" />
            {isLoadingData ? (
              <div className="grid grid-cols-1 min-[425px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 xl:gap-5">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-40 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm animate-pulse"
                  />
                ))}
              </div>
            ) : filteredDateGroups.length === 0 ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl sm:rounded-3xl border-2 border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-8 text-center shadow-sm">
                <Package className="h-9 w-9 text-slate-300 dark:text-slate-600" />
                <p className="mt-3 text-sm font-bold text-[#0A0E1A] dark:text-white">
                  {overviewDateRange.from || overviewDateRange.to
                    ? "No batches or records found for the selected date"
                    : "No uploaded batches or Marketing SaaS orders found"}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {overviewDateRange.from || overviewDateRange.to
                    ? "Try clearing or choosing another date range."
                    : "Upload batches in Amazon Order Process to view date-wise records here."}
                </p>
              </div>
            ) : (
              <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
                <div className="p-3.5 sm:p-5 grid grid-cols-1 min-[425px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 xl:gap-5">
                  {paginatedDateGroups.map((dateGroup) => {
                    const datePhoneSet = new Set<string>();
                    dateGroup.rows.forEach((r) => {
                      if (r.phoneNumber && r.phoneNumber.trim()) {
                        datePhoneSet.add(r.phoneNumber.trim());
                      }
                    });
                    const batchNamesSummary = dateGroup.batches
                      .map((b) => b.batchLabel)
                      .join(", ");

                    return (
                      <button
                        key={dateGroup.dateKey}
                        type="button"
                        onClick={() => handleOpenDateGroup(dateGroup.dateKey, "ALL")}
                        className="group text-left flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5]/50 dark:bg-[#080B11]/60 p-4 sm:p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E8C16D] hover:bg-white hover:shadow-md dark:hover:border-[#F5C451]/50 dark:hover:bg-[#0B0F17] dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)] cursor-pointer"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                              <Calendar className="h-5 w-5" />
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              <Layers className="h-3 w-3 text-[#B88728] dark:text-[#E8C16D]" />
                              <span>
                                {dateGroup.batches.length} Batch
                                {dateGroup.batches.length === 1 ? "" : "es"}
                              </span>
                            </span>
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white truncate group-hover:text-[#B88728] dark:group-hover:text-[#E8C16D] transition-colors">
                              {dateGroup.dateLabel}
                            </h3>
                            <p
                              className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate"
                              title={batchNamesSummary}
                            >
                              {batchNamesSummary}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <span className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/40 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                              {dateGroup.rows.length} Orders
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 font-medium">
                              {datePhoneSet.size} Phones
                            </span>
                          </div>

                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B88728] dark:text-[#E8C16D] group-hover:translate-x-0.5 transition-transform">
                            <span>View</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Pagination Footer matching Bank Voucher */}
                <div className="shrink-0">
                  <Pagination
                    page={overviewPage}
                    totalPages={overviewTotalPages}
                    total={filteredDateGroups.length}
                    limit={overviewLimit}
                    options={[8, 12, 16, 24]}
                    itemName="dates"
                    isLoading={isLoadingData}
                    variant="theme"
                    className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
                    onPageChange={setOverviewPage}
                    onLimitChange={(newLimit) => {
                      setOverviewLimit(newLimit);
                      setOverviewPage(1);
                    }}
                  />
                </div>
              </section>
            )}
          </div>
        ) : (
          <>
            {/* Filter & Action Toolbar Card */}
            <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm">
              <div className="flex flex-col gap-3 min-[1400px]:flex-row min-[1400px]:items-center min-[1400px]:justify-between">
                {/* Left: Back + Search + Batch Switcher + Date Range */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackToDates}
                    className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3.5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] transition cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Dates</span>
                  </button>

                  {/* Search Bar */}
                  <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Order ID, Customer, Phone, SKU..."
                      className="w-full h-10 sm:h-11 rounded-2xl pl-10 pr-4 text-xs sm:text-sm bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D] transition"
                    />
                  </div>

                  {/* Batch Switcher Dropdown */}
                  <ThemeSelectDropdown
                    value={selectedBatchId}
                    onChange={(val) => {
                      setSelectedBatchId(val);
                      setSelectedRowIds(new Set());
                      setPage(1);
                    }}
                    options={batchOptions}
                    icon={<Layers className="h-4 w-4 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />}
                    placeholder="Select Batch"
                    className="w-full sm:w-56 shrink-0"
                    buttonClassName="w-full min-w-0 overflow-hidden h-10 sm:h-11 rounded-2xl text-xs sm:text-sm"
                    usePortal
                  />

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.04] px-3.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] transition cursor-pointer shrink-0"
                    >
                      <FilterX className="h-3.5 w-3.5" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                {/* Right: Download (1-click Excel) & Send Message (UI Only) */}
                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] transition-all shadow-xs active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>
                      Download
                      {selectedRowIds.size > 0 ? ` (${selectedRowIds.size})` : ""}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isSendingMessage || filteredRows.length === 0}
                    onClick={handleSendMessage}
                    className="inline-flex h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#d8b05c] dark:hover:bg-[#e0b040] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-xs transition active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSendingMessage ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>
                          Send Message
                          {selectedRowIds.size > 0 ? ` (${selectedRowIds.size})` : ""}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Batch-Wise Table Card */}
            <section className="flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
              {/* Table Scroll Container */}
              <div
                className="w-full overflow-x-auto custom-scrollbar"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                <table className="w-full min-w-[950px] border-collapse text-left font-sans relative">
                  <thead className="sticky top-0 z-10 text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    <tr>
                      <th className="w-12 px-4 py-3.5 text-center bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        <input
                          type="checkbox"
                          aria-label="Select all rows on page"
                          checked={allOnPageSelected}
                          onChange={toggleSelectAllOnPage}
                          className="h-4 w-4 rounded cursor-pointer"
                        />
                      </th>
                      <th className="w-14 px-4 py-3.5 text-center font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        No
                      </th>
                      <th className="px-4 py-3.5 text-left font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        Order ID
                      </th>
                      <th className="px-4 py-3.5 text-left font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        Customer Name
                      </th>
                      <th className="px-4 py-3.5 text-left font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        Phone Number
                      </th>
                      <th className="px-4 py-3.5 text-left font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        SKU
                      </th>
                      <th className="px-4 py-3.5 text-left font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        ASIN
                      </th>
                      <th className="px-4 py-3.5 text-center font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        Warehouse
                      </th>
                      <th className="px-4 py-3.5 text-center font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        State
                      </th>
                      <th className="px-4 py-3.5 text-center font-semibold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        Order Date
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                    {isLoadingData ? (
                      <tr>
                        <td colSpan={10} className="py-16 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                            <Loader2 className="h-6 w-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                            <span className="text-xs sm:text-sm font-medium">
                              Loading batch-wise Marketing SaaS records...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : paginatedRows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-16 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                            <Package className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                            <p className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                              No matching Marketing SaaS records found
                            </p>
                            <p className="text-xs">
                              {hasActiveFilters
                                ? "Try clearing or adjusting your search, batch, or date filters."
                                : "Upload batches in Order Process to view Marketing SaaS details here."}
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedRows.map((row, idx) => {
                        const rowNumber = (page - 1) * limit + idx + 1;
                        const isChecked = selectedRowIds.has(row.id);
                        return (
                          <tr
                            key={row.id}
                            className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.06] ${
                              isChecked ? "bg-[#FFF9EC]/40 dark:bg-[#1A160E]/30" : ""
                            }`}
                          >
                            <td className="px-4 py-3.5 text-center">
                              <input
                                type="checkbox"
                                aria-label={`Select order ${row.orderId}`}
                                checked={isChecked}
                                onChange={() => toggleRow(row.id)}
                                className="h-4 w-4 rounded cursor-pointer"
                              />
                            </td>
                            <td className="px-4 py-3.5 text-center font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {rowNumber}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-white/[0.04] rounded-lg border border-slate-200 dark:border-white/[0.08]">
                                {row.orderId}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                              {row.shipToName || "—"}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              {row.phoneNumber ? (
                                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                  <Phone className="h-3.5 w-3.5 shrink-0" />
                                  <span>{row.phoneNumber}</span>
                                </span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-700 dark:text-slate-300">
                              {row.sku || "—"}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-700 dark:text-slate-300">
                              {row.asin || "—"}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {row.warehouseCode || "—"}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">
                              {row.shipToState || "—"}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">
                              {formatDisplayDate(row.orderPlaceDate)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="shrink-0">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  total={filteredRows.length}
                  limit={limit}
                  options={[10, 20, 50, 100]}
                  itemName="records"
                  isLoading={isLoadingData}
                  variant="theme"
                  className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                />
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
