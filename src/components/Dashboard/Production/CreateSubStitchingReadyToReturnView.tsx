"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Search,
  User,
  UserPlus,
  Save,
  Trash2,
  X,
  SlidersHorizontal,
  ClipboardList,
  Shirt,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '@/components/Dashboard/layout/DashboardLayout';
import DatePicker from '@/components/ui/DatePicker';
import ThemeSelectDropdown from '@/components/ui/ThemeSelectDropdown';
import LedgerBookModal from '@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal';
import { Party } from '@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types';
import {
  subStitchingReadyToReturnService,
  SubStitchingReadyToReturnRecord,
  SaveSubStitchingReadyToReturnPayload,
} from './services/subStitchingReadyToReturn.service';

const RETURN_LIST_PATH =
  '/dashboard/production/in-house/stitching/sub-stitching/ready-to-return';

const PROCESS_OPTIONS = [
  'Sub Stitching',
  'Thread Cutting',
  'Kaj / Button',
  'Button Hole',
  'Overlock',
  'Bartack',
  'Labeling',
  'Checking',
  'Press / Iron',
];

const todayIso = () => new Date().toISOString().slice(0, 10);

interface ReturnableLotItem {
  key: string;
  lotId: string;
  lotNo: string;
  productSku: string;
  category: string;
  refParty: string;
  brand: string;
  imageUrl: string;
  partyId: string;
  partyName: string;
  totalQty: number;
  bundles: Array<{
    bundleNo: string;
    size: string;
    bundleQty: number;
    pendingQty: number;
  }>;
}

interface EditableBundleRow {
  rowKey: string;
  lotKey: string;
  lotNo: string;
  productSku: string;
  selected: boolean;
  bundleNo: string;
  size: string;
  bundleQty: number;
  pendingQty: number;
  receivedQty: number;
  shortQty: number;
  remark: string;
}

const formatPartyAddress = (party?: Partial<Party> | null): string => {
  if (!party) return '—';
  const parts = [
    party.addressLine1,
    party.addressLine2,
    party.city,
    party.state,
  ]
    .map((v) => (v ? String(v).trim() : ''))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : '—';
};

export const CreateSubStitchingReadyToReturnView: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('id') || searchParams.get('edit');
  const [editRecord, setEditRecord] = useState<SubStitchingReadyToReturnRecord | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [srNo, setSrNo] = useState('');
  const [entryDate, setEntryDate] = useState(todayIso());
  const [processName, setProcessName] = useState('');
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [preparedBy, setPreparedBy] = useState('');
  const [remarks, setRemarks] = useState('');

  const [parties, setParties] = useState<any[]>([]);
  const [lotsCatalog, setLotsCatalog] = useState<any[]>([]);
  const [stitchingIssues, setStitchingIssues] = useState<any[]>([]);
  const [subStitchingRecords, setSubStitchingRecords] = useState<any[]>([]);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [lotSearch, setLotSearch] = useState('');
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const [selectedLotKeys, setSelectedLotKeys] = useState<string[]>([]);
  const [bundleRows, setBundleRows] = useState<EditableBundleRow[]>([]);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await subStitchingReadyToReturnService.getAll();
      setParties(Array.isArray(res.parties) ? res.parties : []);
      setLotsCatalog(Array.isArray(res.lots) ? res.lots : []);
      setStitchingIssues(Array.isArray(res.stitchingIssues) ? res.stitchingIssues : []);
      setSubStitchingRecords(
        Array.isArray(res.subStitchingRecords) ? res.subStitchingRecords : []
      );
      setPreparedBy(res.preparedBy || '');

      const matchedEdit = editId
        ? (res.records || []).find((r) => String(r.id) === String(editId)) || null
        : null;
      setEditRecord(matchedEdit);

      if (matchedEdit) {
        setSrNo(matchedEdit.srNo || res.nextSrNo || '');
        setEntryDate(
          matchedEdit.entryDate ? String(matchedEdit.entryDate).slice(0, 10) : todayIso()
        );
        setProcessName(matchedEdit.processName || '');
        setSelectedPartyId(matchedEdit.masterId ? String(matchedEdit.masterId) : '');
        setRemarks(matchedEdit.remarks || '');

        const existingLots = Array.isArray(matchedEdit.lots) ? matchedEdit.lots : [];
        const lotKeys = existingLots
          .map((l: any) => String(l.lotNo || l.lotId || ''))
          .filter(Boolean);
        setSelectedLotKeys(lotKeys);

        const existingBundles = Array.isArray(matchedEdit.bundles)
          ? matchedEdit.bundles
          : [];
        setBundleRows(
          existingBundles.map((b: any, idx: number) => {
            const bLotNo = String(b.lotNo || matchedEdit.lotNo || '');
            const bundleQty = Number(b.bundleQty ?? b.pendingQty ?? 0);
            const receivedQty = Number(b.receivedQty ?? 0);
            const shortQty = Number(
              b.shortQty ?? Math.max(0, bundleQty - receivedQty)
            );
            return {
              rowKey: `${bLotNo}::${b.bundleNo || idx}::${idx}`,
              lotKey: bLotNo,
              lotNo: bLotNo,
              productSku: String(b.productSku || ''),
              selected: b.selected !== false,
              bundleNo: String(b.bundleNo || `B-${idx + 1}`),
              size: String(b.size || '-'),
              bundleQty,
              pendingQty: Number(b.pendingQty ?? bundleQty),
              receivedQty,
              shortQty,
              remark: String(b.remark || ''),
            };
          })
        );
      } else {
        setSrNo(res.nextSrNo || '');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load Ready To Return data');
    } finally {
      setLoading(false);
    }
  }, [editId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (!editId) {
      const timer = setTimeout(() => setIsDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
    setIsDrawerOpen(false);
  }, [editId]);

  const selectedParty = useMemo(
    () => parties.find((p) => String(p.id) === String(selectedPartyId)) || null,
    [parties, selectedPartyId]
  );

  const selectedPartyName = String(
    selectedParty?.partyName || selectedParty?.name || ''
  ).trim();
  const selectedPartyMobile = String(
    selectedParty?.mobile || selectedParty?.phone || ''
  ).trim();
  const selectedPartyAddress =
    String(selectedParty?.address || '').trim() ||
    formatPartyAddress(selectedParty);

  const partyOptions = useMemo(
    () =>
      parties
        .map((p) => ({
          value: String(p.id),
          label: String(p.partyName || p.name || '').trim(),
        }))
        .filter((o) => o.label),
    [parties]
  );

  const processOptions = useMemo(
    () => PROCESS_OPTIONS.map((p) => ({ value: p, label: p })),
    []
  );

  // Build returnable lots ONLY for the currently selected party
  const returnableLotsForParty = useMemo<ReturnableLotItem[]>(() => {
    if (!selectedPartyId) return [];

    const selectedIdStr = String(selectedPartyId);
    const selectedNameLower = selectedPartyName.toLowerCase();

    const lotMetaMap = new Map<string, any>();
    lotsCatalog.forEach((lot: any) => {
      const key = String(lot.lotNo || lot.id || '');
      if (key) lotMetaMap.set(key, lot);
    });

    const grouped = new Map<string, ReturnableLotItem>();

    const matchesParty = (rec: any) => {
      const recMasterId = rec.masterId ? String(rec.masterId) : '';
      const recMasterName = String(rec.masterName || '')
        .trim()
        .toLowerCase();
      if (recMasterId && recMasterId === selectedIdStr) return true;
      if (selectedNameLower && recMasterName && recMasterName === selectedNameLower) {
        return true;
      }
      return false;
    };

    const addSourceRecord = (rec: any) => {
      if (!matchesParty(rec)) return;
      const recBundles = Array.isArray(rec.bundles) ? rec.bundles : [];
      const recLots = Array.isArray(rec.lots) ? rec.lots : [];
      const fallbackLotNo = String(
        rec.lotNo || (recLots[0]?.lotNo ?? '') || ''
      ).trim();

      if (recBundles.length > 0) {
        recBundles.forEach((b: any, idx: number) => {
          const lotNo = String(b.lotNo || fallbackLotNo || '').trim();
          if (!lotNo) return;
          const meta = lotMetaMap.get(lotNo) || {};
          const existing = grouped.get(lotNo) || {
            key: lotNo,
            lotId: String(meta.id || rec.lotId || lotNo),
            lotNo,
            productSku: String(
              b.productSku || meta.productSku || recLots[0]?.productSku || ''
            ),
            category: String(meta.category || ''),
            refParty: String(meta.partyName || meta.refParty || ''),
            brand: String(meta.brand || ''),
            imageUrl: String(meta.imageUrl || meta.productImage || ''),
            partyId: selectedIdStr,
            partyName: String(selectedPartyName || rec.masterName || ''),
            totalQty: 0,
            bundles: [],
          };

          const qty = Number(
            b.issueQty ?? b.bundleQty ?? b.pendingQty ?? b.qty ?? 0
          );
          if (qty > 0) {
            const bundleNo = String(b.bundleNo || `B-${idx + 1}`);
            if (!existing.bundles.some((eb) => eb.bundleNo === bundleNo)) {
              existing.bundles.push({
                bundleNo,
                size: String(b.size || '-'),
                bundleQty: qty,
                pendingQty: qty,
              });
              existing.totalQty += qty;
            }
          }
          grouped.set(lotNo, existing);
        });
      } else if (fallbackLotNo) {
        const meta = lotMetaMap.get(fallbackLotNo) || {};
        const qty = Number(rec.issueQty ?? rec.totalQty ?? recLots[0]?.qty ?? 0);
        if (qty > 0 && !grouped.has(fallbackLotNo)) {
          grouped.set(fallbackLotNo, {
            key: fallbackLotNo,
            lotId: String(meta.id || fallbackLotNo),
            lotNo: fallbackLotNo,
            productSku: String(meta.productSku || recLots[0]?.productSku || ''),
            category: String(meta.category || ''),
            refParty: String(meta.partyName || meta.refParty || ''),
            brand: String(meta.brand || ''),
            imageUrl: String(meta.imageUrl || meta.productImage || ''),
            partyId: selectedIdStr,
            partyName: String(selectedPartyName || rec.masterName || ''),
            totalQty: qty,
            bundles: [
              {
                bundleNo: 'B-1',
                size: '-',
                bundleQty: qty,
                pendingQty: qty,
              },
            ],
          });
        }
      }
    };

    // Prioritize sub-stitching issue records, then main stitching issues
    subStitchingRecords.forEach((rec) => {
      const rType = String(rec.recordType || 'Issue').toLowerCase();
      if (rType === 'issue' || rType === 'return & issue') {
        addSourceRecord(rec);
      }
    });
    stitchingIssues.forEach(addSourceRecord);

    return Array.from(grouped.values()).filter((item) => item.bundles.length > 0);
  }, [
    selectedPartyId,
    selectedParty,
    lotsCatalog,
    subStitchingRecords,
    stitchingIssues,
  ]);

  const filteredDrawerLots = useMemo(() => {
    const q = lotSearch.trim().toLowerCase();
    if (!q) return returnableLotsForParty;
    return returnableLotsForParty.filter(
      (lot) =>
        lot.lotNo.toLowerCase().includes(q) ||
        lot.productSku.toLowerCase().includes(q)
    );
  }, [returnableLotsForParty, lotSearch]);

  const handlePartyChange = (nextPartyId: string) => {
    setSelectedPartyId(nextPartyId);
    if (!editRecord) {
      setSelectedLotKeys([]);
      setBundleRows([]);
    }
  };

  const toggleLotSelection = (lot: ReturnableLotItem) => {
    const isSelected = selectedLotKeys.includes(lot.key);
    if (isSelected) {
      setSelectedLotKeys((prev) => prev.filter((k) => k !== lot.key));
      setBundleRows((prev) => prev.filter((row) => row.lotKey !== lot.key));
    } else {
      setSelectedLotKeys((prev) => [...prev, lot.key]);
      setBundleRows((prev) => [
        ...prev,
        ...lot.bundles.map((b, idx) => ({
          rowKey: `${lot.key}::${b.bundleNo}::${idx}`,
          lotKey: lot.key,
          lotNo: lot.lotNo,
          productSku: lot.productSku,
          selected: true,
          bundleNo: b.bundleNo,
          size: b.size,
          bundleQty: b.bundleQty,
          pendingQty: b.pendingQty,
          receivedQty: b.pendingQty,
          shortQty: 0,
          remark: '',
        })),
      ]);
    }
  };

  const updateBundleRow = (
    rowKey: string,
    patch: Partial<EditableBundleRow>
  ) => {
    setBundleRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;
        const next = { ...row, ...patch };
        if (patch.receivedQty !== undefined) {
          const clamped = Math.max(
            0,
            Math.min(next.bundleQty, Number(patch.receivedQty) || 0)
          );
          next.receivedQty = clamped;
          next.shortQty = Math.max(0, next.bundleQty - clamped);
        } else if (patch.shortQty !== undefined) {
          const clampedShort = Math.max(
            0,
            Math.min(next.bundleQty, Number(patch.shortQty) || 0)
          );
          next.shortQty = clampedShort;
          next.receivedQty = Math.max(0, next.bundleQty - clampedShort);
        }
        return next;
      })
    );
  };

  const toggleAllBundles = (checked: boolean) => {
    setBundleRows((prev) => prev.map((row) => ({ ...row, selected: checked })));
  };

  const activeSummaryLot = useMemo(() => {
    if (selectedLotKeys.length === 0) return null;
    const firstKey = selectedLotKeys[0];
    return (
      returnableLotsForParty.find((l) => l.key === firstKey) ||
      lotsCatalog.find(
        (l: any) => String(l.lotNo || l.id || '') === firstKey
      ) ||
      null
    );
  }, [selectedLotKeys, returnableLotsForParty, lotsCatalog]);

  const totals = useMemo(() => {
    const active = bundleRows.filter((b) => b.selected);
    return {
      bundleQty: active.reduce((s, b) => s + (Number(b.bundleQty) || 0), 0),
      receivedQty: active.reduce((s, b) => s + (Number(b.receivedQty) || 0), 0),
      shortQty: active.reduce((s, b) => s + (Number(b.shortQty) || 0), 0),
    };
  }, [bundleRows]);

  const handleSave = async () => {
    setErrorMsg(null);
    if (!selectedPartyId) {
      setErrorMsg('Please select a Party before saving.');
      setIsDrawerOpen(true);
      return;
    }
    const selectedBundles = bundleRows.filter((b) => b.selected);
    if (selectedBundles.length === 0) {
      setErrorMsg('Please select at least one Lot and Bundle.');
      setIsDrawerOpen(true);
      return;
    }

    setSaving(true);
    try {
      const lotMap = new Map<
        string,
        { lotId: string; lotNo: string; productSku: string; qty: number }
      >();
      selectedBundles.forEach((b) => {
        const cur = lotMap.get(b.lotNo) || {
          lotId: b.lotKey,
          lotNo: b.lotNo,
          productSku: b.productSku,
          qty: 0,
        };
        cur.qty += Number(b.receivedQty) || 0;
        lotMap.set(b.lotNo, cur);
      });

      const lotsList = Array.from(lotMap.values());
      const payload: SaveSubStitchingReadyToReturnPayload = {
        srNo: srNo || undefined,
        entryDate,
        masterId: selectedPartyId,
        masterName: selectedPartyName || editRecord?.masterName || '',
        processName: processName || 'Sub Stitching',
        recordType: 'Return',
        entryMode: 'Manual',
        lotNo: lotsList.map((l) => l.lotNo).join(', '),
        lots: lotsList,
        bundles: selectedBundles.map((b) => ({
          selected: b.selected,
          bundleNo: b.bundleNo,
          lotNo: b.lotNo,
          productSku: b.productSku,
          size: b.size,
          bundleQty: b.bundleQty,
          mainReturnQty: 0,
          pendingQty: b.pendingQty,
          issueQty: 0,
          receivedQty: b.receivedQty,
          shortQty: b.shortQty,
          remark: b.remark,
        })),
        receivedQty: totals.receivedQty,
        shortQty: totals.shortQty,
        status: totals.shortQty > 0 ? 'Partial' : 'Completed',
        remarks,
        preparedBy,
      };

      if (editId) {
        await subStitchingReadyToReturnService.update(editId, payload);
        toast.success('Ready To Return updated successfully');
      } else {
        await subStitchingReadyToReturnService.create(payload);
        toast.success('Ready To Return saved successfully');
      }
      router.push(RETURN_LIST_PATH);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save Ready To Return entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editId) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await subStitchingReadyToReturnService.remove(editId);
      toast.success('Ready To Return deleted');
      router.push(RETURN_LIST_PATH);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete entry.');
    } finally {
      setDeleting(false);
    }
  };

  const allChecked =
    bundleRows.length > 0 && bundleRows.every((row) => row.selected);

  return (
    <DashboardLayout title="Ready To Return [ Sub Stitching ]">
      <div className="min-h-[calc(100vh-5rem)] flex flex-col gap-3.5">
        {/* Top Header — OrderOS Standard */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight uppercase text-[#0A0E1A] dark:text-white truncate">
                  READY TO RETURN [ Sub Stitching ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sub Stitching • Ready to Return
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <button
                type="button"
                onClick={() => router.push(RETURN_LIST_PATH)}
                className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-4 py-2 text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer min-h-[40px]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to List</span>
              </button>

              <div className="h-10 px-3.5 rounded-xl sm:rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs sm:text-sm flex items-center justify-center whitespace-nowrap select-all">
                {srNo || 'SSRTR/2026-2027/1'}
              </div>
            </div>
          </div>
        </section>

        {/* Sub-header Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-2.5">
          <div className="w-full sm:w-56">
            <ThemeSelectDropdown
              value={processName}
              onChange={(val: string) => setProcessName(val)}
              options={processOptions}
              placeholder="Select Process"
              searchable
              usePortal
              className="w-full"
              buttonClassName="w-full h-9 rounded-full"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 ml-auto max-w-full">
            <div className="w-36 shrink-0">
              <DatePicker
                allowInput
                value={entryDate}
                onChange={(_: unknown, str?: string) => setEntryDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
                buttonClassName="h-9 px-3 rounded-full text-xs font-semibold border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            {/* Right Summary Chip — toggles Select Lot Drawer */}
            <button
              type="button"
              onClick={() => setIsDrawerOpen((prev) => !prev)}
              className="flex items-center gap-3 px-3 py-1.5 rounded-2xl border border-[#E8C16D]/45 bg-[#FFF9EC]/70 dark:bg-[#080B11] hover:border-[#E8C16D] transition-colors text-left overflow-x-auto max-w-full cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-white dark:bg-white/10 border border-[#E7E0D2] dark:border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                {activeSummaryLot?.imageUrl ? (
                  <img
                    src={activeSummaryLot.imageUrl}
                    alt="Product"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Shirt className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                )}
              </div>

              <div className="flex items-center gap-3 sm:gap-4 text-[11px] divide-x divide-[#E7E0D2] dark:divide-white/10">
                <div className="pr-1">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    SKU
                  </div>
                  <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    {activeSummaryLot?.productSku || '—'}
                  </div>
                </div>
                <div className="pl-3 pr-1">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Category
                  </div>
                  <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    {activeSummaryLot?.category || '—'}
                  </div>
                </div>
                <div className="pl-3 pr-1">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Ref. Party
                  </div>
                  <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    {activeSummaryLot?.refParty ||
                      activeSummaryLot?.partyName ||
                      '—'}
                  </div>
                </div>
                <div className="pl-3 pr-1">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Brand
                  </div>
                  <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    {activeSummaryLot?.brand || '—'}
                  </div>
                </div>
                <div className="pl-3 pr-1">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Worksite
                  </div>
                  <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    In House
                  </div>
                </div>
                <div className="pl-3">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Party
                  </div>
                  <div className="font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2 whitespace-nowrap">
                    {selectedPartyName || editRecord?.masterName || 'Select Party'}
                  </div>
                </div>
              </div>
            </button>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="opacity-75 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Workspace + Slide-over Drawer */}
        <div
          className={`relative flex-1 min-w-0 w-full overflow-x-clip flex ${
            isDrawerOpen ? 'min-h-[calc(100vh-235px)] sm:min-h-[580px]' : 'min-h-[460px]'
          }`}
        >
          <div className="flex-1 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm overflow-hidden flex flex-col">
            {/* Left / Main Area */}
            {loading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Loading...
              </div>
            ) : bundleRows.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-6 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Select a Lot to begin.
              </div>
            ) : (
              <div className="flex-1 overflow-auto p-3 sm:p-4">
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/10 overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                        <th className="px-3 py-2.5 w-12">No.</th>
                        <th className="px-3 py-2.5 w-10">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            onChange={(e) => toggleAllBundles(e.target.checked)}
                            className="rounded border-slate-400 accent-[#E8C16D] cursor-pointer"
                          />
                        </th>
                        <th className="px-3 py-2.5">Bundle No.</th>
                        <th className="px-3 py-2.5">Size</th>
                        <th className="px-3 py-2.5 text-right">Bundle Qty.</th>
                        <th className="px-3 py-2.5 text-right">Received Qty.</th>
                        <th className="px-3 py-2.5 text-right">Short Qty.</th>
                        <th className="px-3 py-2.5">Remark.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/10 text-xs">
                      {bundleRows.map((row, index) => (
                        <tr
                          key={row.rowKey}
                          className="hover:bg-[#FAF7F2]/60 dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                            {index + 1}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) =>
                                updateBundleRow(row.rowKey, {
                                  selected: e.target.checked,
                                })
                              }
                              className="rounded border-slate-400 accent-[#E8C16D] cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                            <div>{row.bundleNo}</div>
                            <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              {row.lotNo}
                              {row.productSku ? ` • ${row.productSku}` : ''}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                            {row.size}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-900 dark:text-white">
                            {row.bundleQty}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              max={row.bundleQty}
                              value={row.receivedQty}
                              onChange={(e) =>
                                updateBundleRow(row.rowKey, {
                                  receivedQty: Number(e.target.value),
                                })
                              }
                              className="w-20 px-2.5 py-1 rounded-full text-right text-xs bg-[#FAF7F2] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              max={row.bundleQty}
                              value={row.shortQty}
                              onChange={(e) =>
                                updateBundleRow(row.rowKey, {
                                  shortQty: Number(e.target.value),
                                })
                              }
                              className="w-20 px-2.5 py-1 rounded-full text-right text-xs bg-[#FAF7F2] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={row.remark}
                              onChange={(e) =>
                                updateBundleRow(row.rowKey, {
                                  remark: e.target.value,
                                })
                              }
                              placeholder="Enter remark"
                              className="w-full min-w-[140px] px-3 py-1 rounded-full text-xs bg-[#FAF7F2] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white">
                        <td colSpan={4} className="px-3 py-2.5">
                          Total ({bundleRows.filter((b) => b.selected).length})
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {totals.bundleQty.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {totals.receivedQty.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {totals.shortQty.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Drawer Backdrop */}
          <div
            onClick={() => setIsDrawerOpen(false)}
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
              isDrawerOpen
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
            }`}
          />

          {/* Right Slide-Over Drawer — OrderOS Floating Card Style */}
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out overflow-hidden ${
              isDrawerOpen
                ? 'translate-x-0 pointer-events-auto'
                : 'translate-x-full pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Select Lot — Ready to Return
              </h2>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {/* Select Party */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    Select Party
                  </span>
                  <ThemeSelectDropdown
                    value={selectedPartyId}
                    onChange={handlePartyChange}
                    options={partyOptions}
                    placeholder="Select..."
                    searchable
                    searchPlaceholder="Search party..."
                    usePortal
                    className="flex-1 min-w-0"
                    buttonClassName="w-full justify-between h-8 px-3 text-xs font-semibold rounded-xl border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setLedgerModalOpen(true)}
                    className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] cursor-pointer shrink-0"
                    title="Add New Party"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Party Summary */}
                <div className="flex items-stretch gap-3">
                  <div className="w-20 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                  <div className="flex-1 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Name</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {selectedPartyName || '—'}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {selectedPartyMobile || '—'}
                      </div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">
                        {selectedPartyAddress || '—'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Returnable Lots Card */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3 space-y-2.5">
                <div className="flex items-center justify-end gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={lotSearch}
                      onChange={(e) => setLotSearch(e.target.value)}
                      placeholder="Global search..."
                      className="w-full h-8 pl-8 pr-3 text-xs rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setLotSearch('')}
                    className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 hover:text-[#E8C16D] cursor-pointer shrink-0"
                    title="Reset search"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden">
                  <div className="max-h-60 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-slate-200 dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
                          <th className="py-2 px-2.5 text-center w-10">No.</th>
                          <th className="py-2 px-2 text-center w-10" />
                          <th className="py-2 px-2.5">Lot No / Product SKU</th>
                          <th className="py-2 px-2.5 text-right">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {filteredDrawerLots.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-10 text-center">
                              <div className="flex flex-col items-center gap-2 text-slate-400">
                                <div className="w-9 h-9 rounded-full bg-[#E8C16D]/15 text-[#E8C16D] flex items-center justify-center">
                                  <ClipboardList className="w-4 h-4" />
                                </div>
                                <span className="text-xs font-medium">
                                  No returnable lots found.
                                </span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredDrawerLots.map((lot, idx) => {
                            const checked = selectedLotKeys.includes(lot.key);
                            return (
                              <tr
                                key={lot.key}
                                onClick={() => toggleLotSelection(lot)}
                                className="cursor-pointer hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.03] transition-colors"
                              >
                                <td className="py-2 px-2.5 text-center text-slate-500 dark:text-slate-400">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-2 text-center">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {}}
                                    className="rounded border-slate-400 accent-[#E8C16D] cursor-pointer"
                                  />
                                </td>
                                <td className="py-2 px-2.5">
                                  <div className="font-semibold text-slate-900 dark:text-white">
                                    {lot.lotNo}
                                  </div>
                                  {lot.productSku && (
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                      {lot.productSku}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-2.5 text-right font-semibold text-slate-900 dark:text-white">
                                  {lot.totalQty}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer Bar — OrderOS Standard */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              Prepared By
            </span>
            <span className="h-8 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#080B11] text-[#0A0E1A] dark:text-white font-medium inline-flex items-center">
              {preparedBy || '—'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            {editId && (
              <button
                type="button"
                disabled={deleting || saving}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl sm:rounded-2xl text-xs font-bold border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            )}
            <button
              type="button"
              disabled={saving || deleting}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl sm:rounded-2xl text-xs font-bold bg-[#E8C16D] text-[#0A0E1A] hover:bg-[#dfb55a] disabled:opacity-50 shadow-sm transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : editId ? 'Update' : 'Save'}
            </button>
          </div>
        </section>
      </div>

      <LedgerBookModal
        isOpen={ledgerModalOpen}
        onClose={() => setLedgerModalOpen(false)}
        onPartyCreated={(newParty: Party) => {
          const normalized = {
            ...newParty,
            partyName: newParty.partyName || (newParty as any).name || '',
            mobile: (newParty as any).mobile || newParty.phone || '',
            address: (newParty as any).address || formatPartyAddress(newParty),
          };
          setParties((prev) => [normalized, ...prev]);
          setSelectedPartyId(String(newParty.id));
          setLedgerModalOpen(false);
        }}
      />
    </DashboardLayout>
  );
};

export default CreateSubStitchingReadyToReturnView;
