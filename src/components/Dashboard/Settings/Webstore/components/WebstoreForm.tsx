"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Save,
  ArrowLeft,
  Eye,
  EyeOff,
  Store,
  Building2,
  CreditCard,
  Settings as SettingsIcon,
  Key,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Zap,
  Camera,
} from "lucide-react";
import { toast } from "sonner";
import {
  Webstore,
  MarketPlaceAllInfo,
  MARKETPLACE_CHANNELS,
} from "../types/webstore.types";
import { MarketplaceLogo } from "../utils/marketplaceLogos";
import { webstoreService } from "../services/webstore.service";
import { ledgerService } from "@/components/Dashboard/Settings/ManageCompany/LedgerBook/services/ledger.service";
import type { Ledger } from "@/components/Dashboard/Settings/ManageCompany/LedgerBook/types/ledger.types";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import DatePicker from "@/components/ui/DatePicker";

const defaultMarketplaceOptions: ThemeSelectOption[] = MARKETPLACE_CHANNELS.map(
  (ch) => ({
    value: ch,
    label: ch,
  })
);

const parentOrChildOptions: ThemeSelectOption[] = [
  { value: "Parent", label: "Parent" },
  { value: "Child", label: "Child" },
];

const yesNoOptions: ThemeSelectOption[] = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

const noYesOptions: ThemeSelectOption[] = [
  { value: "No", label: "No" },
  { value: "Yes", label: "Yes" },
];

interface WebstoreFormProps {
  initialData?: Webstore | null;
  nextCode?: number;
  onSave: (payload: Partial<Webstore> & Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
  isSaving: boolean;
}

export default function WebstoreForm({
  initialData,
  nextCode = 1,
  onSave,
  onCancel,
  isSaving,
}: WebstoreFormProps) {
  const isEdit = Boolean(initialData?.id);

  // 1. Basic Fields
  const [code, setCode] = useState<number>(initialData?.code ?? nextCode);
  const [marketplaceName, setMarketplaceName] = useState<string>(
    initialData?.marketplaceName || ""
  );
  const [marketplaceLogo, setMarketplaceLogo] = useState<string>(
    initialData?.marketplaceLogo || ""
  );
  const [marketplaceAvtar, setMarketplaceAvtar] = useState<string>(
    initialData?.marketplaceAvtar || ""
  );
  const [storeName, setStoreName] = useState<string>(
    initialData?.storeName || ""
  );
  const [parentOrChild, setParentOrChild] = useState<string>(
    initialData?.parentOrChild || "Parent"
  );
  const [parentWebstoreId, setParentWebstoreId] = useState<string>(
    initialData?.parentWebstoreId || ""
  );
  const [parentWebstores, setParentWebstores] = useState<Array<{
    id: string;
    storeName: string;
    marketplaceName: string;
    code: number;
  }>>([]);
  const [loadingParents, setLoadingParents] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string>(
    initialData?.registeredEmail || ""
  );
  const [contactUsEmail, setContactUsEmail] = useState<string>(
    initialData?.contactUsEmail || ""
  );
  const [registeredPhone, setRegisteredPhone] = useState<string>(
    initialData?.registeredPhone || ""
  );
  const [contactUsPhone, setContactUsPhone] = useState<string>(
    initialData?.contactUsPhone || ""
  );
  const [registrationDate, setRegistrationDate] = useState<string>(
    initialData?.registrationDate
      ? new Date(initialData.registrationDate).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0]
  );

  // 2. Address Fields
  const [billTo, setBillTo] = useState<string>(
    initialData?.billTo || ""
  );
  const [address1, setAddress1] = useState<string>(
    initialData?.address1 || ""
  );
  const [address2, setAddress2] = useState<string>(
    initialData?.address2 || ""
  );
  const [city, setCity] = useState<string>(initialData?.city || "");
  const [pincode, setPincode] = useState<string>(
    initialData?.pincode || ""
  );
  const [state, setState] = useState<string>(
    initialData?.state || ""
  );
  const [gstNo, setGstNo] = useState<string>(
    initialData?.gstNo || ""
  );

  // 3. Account Fields
  const [bankAccount, setBankAccount] = useState<string>(
    initialData?.bankAccount || ""
  );
  const [bankIfscCode, setBankIfscCode] = useState<string>(
    initialData?.bankIfscCode || ""
  );
  const [lastPaymentDate, setLastPaymentDate] = useState<string>(
    initialData?.lastPaymentDate
      ? new Date(initialData.lastPaymentDate).toISOString().split("T")[0]
      : ""
  );

  // 4. Configuration Fields
  const [isActive, setIsActive] = useState<boolean>(
    initialData?.isActive ?? true
  );
  const [returnActive, setReturnActive] = useState<boolean>(
    initialData?.returnActive ?? true
  );
  const [isOnTpBased, setIsOnTpBased] = useState<boolean>(
    initialData?.isOnTpBased ?? false
  );
  const [isOnResellerBased, setIsOnResellerBased] = useState<boolean>(
    initialData?.isOnResellerBased ?? false
  );
  const [validateStoreBeforeUploading, setValidateStoreBeforeUploading] =
    useState<boolean>(initialData?.validateStoreBeforeUploading ?? false);
  const [isManifestBasedSalesInvoice, setIsManifestBasedSalesInvoice] =
    useState<boolean>(initialData?.isManifestBasedSalesInvoice ?? false);
  const [warehouseCode, setWarehouseCode] = useState<string>(
    initialData?.warehouseCode || ""
  );

  // 5. Legacy API Configuration
  const [sellerId, setSellerId] = useState<string>(initialData?.sellerId || "");
  const [secretKey, setSecretKey] = useState<string>(
    initialData?.secretKey || ""
  );
  const [marketplaceId, setMarketplaceId] = useState<string>(
    initialData?.marketplaceId || ""
  );
  const [authToken, setAuthToken] = useState<string>(
    initialData?.authToken || ""
  );
  const [awsAccessKey, setAwsAccessKey] = useState<string>(
    initialData?.awsAccessKey || ""
  );
  const [endPoints, setEndPoints] = useState<string>(
    initialData?.endPoints || (initialData ? "" : "https://mws.amazonservices.in")
  );

  // 6. SP-API Configuration
  const [spapiOauthCode, setSpapiOauthCode] = useState<string>(
    initialData?.spapiOauthCode || ""
  );
  const [sellingPartnerId, setSellingPartnerId] = useState<string>(
    initialData?.sellingPartnerId || ""
  );
  const [mwsAuthToken, setMwsAuthToken] = useState<string>(
    initialData?.mwsAuthToken || ""
  );
  const [refreshToken, setRefreshToken] = useState<string>(
    initialData?.refreshToken || ""
  );
  const [accessToken, setAccessToken] = useState<string>(
    initialData?.accessToken || ""
  );
  const [spMarketplaceId, setSpMarketplaceId] = useState<string>(
    initialData?.spMarketplaceId || ""
  );
  const [spClientId, setSpClientId] = useState<string>(
    initialData?.spClientId || ""
  );
  const [spClientSecret, setSpClientSecret] = useState<string>(
    initialData?.spClientSecret || ""
  );
  const [spAwsAccessKey, setSpAwsAccessKey] = useState<string>(
    initialData?.spAwsAccessKey || ""
  );
  const [spAwsSecretKey, setSpAwsSecretKey] = useState<string>(
    initialData?.spAwsSecretKey || ""
  );

  // Visibility toggles for keys
  const [showSpClientSecret, setShowSpClientSecret] = useState(false);
  const [showSpAwsSecretKey, setShowSpAwsSecretKey] = useState(false);
  const [showLegacySecretKey, setShowLegacySecretKey] = useState(false);

  // MarketPlaceAllInfo list from DB
  const [marketPlaceInfoList, setMarketPlaceInfoList] = useState<MarketPlaceAllInfo[]>([]);
  const [bankLedgers, setBankLedgers] = useState<Ledger[]>([]);

  useEffect(() => {
    let active = true;
    ledgerService
      .getLedgers({ accountHead: "Bank A/c", pageSize: 500 })
      .then((res) => {
        if (!active) return;
        setBankLedgers(res.data || []);
      })
      .catch(() => {
        // Keep empty list if ledger fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const bankAccountOptions: ThemeSelectOption[] = React.useMemo(() => {
    const opts: ThemeSelectOption[] = [];
    const seen = new Set<string>();

    for (const ledger of bankLedgers) {
      const name = (ledger.partyName || "").trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const labelParts = [name];
      if (ledger.accountNumber) labelParts.push(`(${ledger.accountNumber})`);
      opts.push({
        value: name,
        label: labelParts.join(" "),
      });
    }

    if (bankAccount && !seen.has(bankAccount.trim().toLowerCase())) {
      opts.unshift({
        value: bankAccount,
        label: bankAccount,
      });
    }

    return opts;
  }, [bankLedgers, bankAccount]);

  const handleBankAccountChange = (val: string) => {
    setBankAccount(val);
    const matched = bankLedgers.find(
      (l) => (l.partyName || "").trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched?.ifsc) {
      setBankIfscCode(matched.ifsc);
    }
  };

  useEffect(() => {
    let active = true;
    webstoreService.getMarketPlaceAllInfoList().then((list) => {
      if (!active || list.length === 0) return;
      setMarketPlaceInfoList(list);

      if (!initialData) {
        const matched = list.find(
          (item) => item.marketplacename.toLowerCase() === marketplaceName.toLowerCase()
        );
        if (
          matched &&
          (matched.logoUrl ||
            matched.logo ||
            matched.avtarUrl ||
            matched.avtar ||
            matched.billTo ||
            matched.address1 ||
            matched.address2 ||
            matched.city ||
            matched.pincode ||
            matched.state ||
            matched.gst)
        ) {
          setMarketplaceLogo(matched.logoUrl || matched.logo || "");
          setMarketplaceAvtar(matched.avtarUrl || matched.avtar || "");
          setBillTo(matched.billTo || "");
          setAddress1(matched.address1 || "");
          setAddress2(matched.address2 || "");
          setCity(matched.city || "");
          setPincode(matched.pincode || "");
          setState(matched.state || "");
          setGstNo(matched.gst || "");
        }
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const marketplaceOptions: ThemeSelectOption[] =
    marketPlaceInfoList.length > 0
      ? marketPlaceInfoList.map((item) => ({
          value: item.marketplacename,
          label: item.marketplacename,
        }))
      : defaultMarketplaceOptions;

  const applyMarketPlaceInfo = (info: MarketPlaceAllInfo | null) => {
    if (!info) return;
    setMarketplaceLogo(info.logoUrl || info.logo || "");
    setMarketplaceAvtar(info.avtarUrl || info.avtar || "");
    setBillTo(info.billTo || "");
    setAddress1(info.address1 || "");
    setAddress2(info.address2 || "");
    setCity(info.city || "");
    setPincode(info.pincode || "");
    setState(info.state || "");
    setGstNo(info.gst || "");
  };

  const handleMarketplaceChange = async (val: string) => {
    setMarketplaceName(val);
    if (!val || !val.trim()) {
      return;
    }
    try {
      const fetched = await webstoreService.getMarketPlaceAllInfoByName(val);
      if (fetched) {
        applyMarketPlaceInfo(fetched);
        setMarketPlaceInfoList((prev) => {
          const exists = prev.some(
            (item) => item.marketplacename.toLowerCase() === fetched.marketplacename.toLowerCase()
          );
          return exists
            ? prev.map((item) =>
                item.marketplacename.toLowerCase() === fetched.marketplacename.toLowerCase()
                  ? fetched
                  : item
              )
            : [...prev, fetched];
        });
        return;
      }
    } catch (err) {
      console.warn("Failed to fetch marketplace info:", err);
    }

    const cached = marketPlaceInfoList.find(
      (item) => item.marketplacename.toLowerCase() === val.toLowerCase()
    );
    if (cached) {
      applyMarketPlaceInfo(cached);
    }
  };

  // SP-API Test Connection state
  const [isTestingSpapi, setIsTestingSpapi] = useState(false);
  const [spapiTestResult, setSpapiTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  // Keep state synchronized with initialData (e.g. when modify fetches fresh data or user switches stores)
  useEffect(() => {
    if (initialData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCode(initialData.code ?? nextCode);
      setMarketplaceName(initialData.marketplaceName || "");
      setMarketplaceLogo(initialData.marketplaceLogo || "");
      setMarketplaceAvtar(initialData.marketplaceAvtar || "");
      setStoreName(initialData.storeName || "");
      setParentOrChild(initialData.parentOrChild || "Parent");
      setParentWebstoreId(initialData.parentWebstoreId || "");
      setRegisteredEmail(initialData.registeredEmail || "");
      setContactUsEmail(initialData.contactUsEmail || "");
      setRegisteredPhone(initialData.registeredPhone || "");
      setContactUsPhone(initialData.contactUsPhone || "");
      setRegistrationDate(
        initialData.registrationDate
          ? new Date(initialData.registrationDate).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0]
      );
      setBillTo(initialData.billTo || "");
      setAddress1(initialData.address1 || "");
      setAddress2(initialData.address2 || "");
      setCity(initialData.city || "");
      setPincode(initialData.pincode || "");
      setState(initialData.state || "");
      setGstNo(initialData.gstNo || "");
      setBankAccount(initialData.bankAccount || "");
      setBankIfscCode(initialData.bankIfscCode || "");
      setLastPaymentDate(
        initialData.lastPaymentDate
          ? new Date(initialData.lastPaymentDate).toISOString().split("T")[0]
          : ""
      );
      setIsActive(initialData.isActive ?? true);
      setReturnActive(initialData.returnActive ?? true);
      setIsOnTpBased(initialData.isOnTpBased ?? false);
      setIsOnResellerBased(initialData.isOnResellerBased ?? false);
      setValidateStoreBeforeUploading(
        initialData.validateStoreBeforeUploading ?? false
      );
      setIsManifestBasedSalesInvoice(
        initialData.isManifestBasedSalesInvoice ?? false
      );
      setWarehouseCode(initialData.warehouseCode || "");
      setSellerId(initialData.sellerId || "");
      setSecretKey(initialData.secretKey || "");
      setMarketplaceId(initialData.marketplaceId || "");
      setAuthToken(initialData.authToken || "");
      setAwsAccessKey(initialData.awsAccessKey || "");
      setEndPoints(initialData.endPoints || "");
      setSpapiOauthCode(initialData.spapiOauthCode || "");
      setSellingPartnerId(initialData.sellingPartnerId || "");
      setMwsAuthToken(initialData.mwsAuthToken || "");
      setRefreshToken(initialData.refreshToken || "");
      setAccessToken(initialData.accessToken || "");
      setSpMarketplaceId(initialData.spMarketplaceId || "");
      setSpClientId(initialData.spClientId || "");
      setSpClientSecret(initialData.spClientSecret || "");
      setSpAwsAccessKey(initialData.spAwsAccessKey || "");
      setSpAwsSecretKey(initialData.spAwsSecretKey || "");
    } else {
      setCode(nextCode);
      setMarketplaceName("");
      setMarketplaceLogo("");
      setMarketplaceAvtar("");
      setStoreName("");
      setParentOrChild("Parent");
      setParentWebstoreId("");
      setRegisteredEmail("");
      setContactUsEmail("");
      setRegisteredPhone("");
      setContactUsPhone("");
      setRegistrationDate(new Date().toISOString().split("T")[0]);
      setBillTo("");
      setAddress1("");
      setAddress2("");
      setCity("");
      setPincode("");
      setState("");
      setGstNo("");
      setBankAccount("");
      setBankIfscCode("");
      setLastPaymentDate("");
      setIsActive(true);
      setReturnActive(true);
      setIsOnTpBased(false);
      setIsOnResellerBased(false);
      setValidateStoreBeforeUploading(false);
      setIsManifestBasedSalesInvoice(false);
      setWarehouseCode("");
      setSellerId("");
      setSecretKey("");
      setMarketplaceId("");
      setAuthToken("");
      setAwsAccessKey("");
      setEndPoints("https://mws.amazonservices.in");
      setSpapiOauthCode("");
      setSellingPartnerId("");
      setMwsAuthToken("");
      setRefreshToken("");
      setAccessToken("");
      setSpMarketplaceId("");
      setSpClientId("");
      setSpClientSecret("");
      setSpAwsAccessKey("");
      setSpAwsSecretKey("");
    }
    setSpapiTestResult(null);
  }, [initialData, nextCode]);

  // Fetch parent webstores when Child is selected and marketplace changes
  useEffect(() => {
    let active = true;
    if (parentOrChild === "Child" && marketplaceName && marketplaceName.trim()) {
      setLoadingParents(true);
      webstoreService
        .getParentWebstores(marketplaceName)
        .then((parents) => {
          if (!active) return;
          setParentWebstores(parents);
          
          // If no parent stores exist for this marketplace, show error
          if (parents.length === 0) {
            toast.error(`No Parent webstore exists for marketplace "${marketplaceName}". Please create a Parent webstore first.`);
          }
        })
        .catch((err) => {
          if (!active) return;
          console.error("Failed to fetch parent webstores:", err);
          toast.error("Failed to load parent webstores.");
        })
        .finally(() => {
          if (!active) return;
          setLoadingParents(false);
        });
    } else {
      setParentWebstores([]);
      setParentWebstoreId("");
    }
    return () => {
      active = false;
    };
  }, [parentOrChild, marketplaceName]);

  // Logo & Avtar upload state
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingAvtar, setIsUploadingAvtar] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const avtarInputRef = useRef<HTMLInputElement>(null);

  const openMediaPicker = (type: "logo" | "avtar") => {
    if (!marketplaceName || !marketplaceName.trim()) {
      toast.error("Please select marketplace first.");
      return;
    }
    if (type === "avtar") {
      avtarInputRef.current?.click();
    } else {
      logoInputRef.current?.click();
    }
  };

  const handleMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "logo" | "avtar"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const resetInput = () => {
      if (type === "avtar" && avtarInputRef.current) {
        avtarInputRef.current.value = "";
      } else if (type === "logo" && logoInputRef.current) {
        logoInputRef.current.value = "";
      }
    };

    if (!marketplaceName || !marketplaceName.trim()) {
      toast.error("Please select marketplace first.");
      resetInput();
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload a valid image file (PNG, JPG, SVG, WebP).");
      resetInput();
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image file size should not exceed 5MB.");
      resetInput();
      return;
    }

    const setMediaUrl = type === "avtar" ? setMarketplaceAvtar : setMarketplaceLogo;
    const setUploading = type === "avtar" ? setIsUploadingAvtar : setIsUploadingLogo;
    const label = type === "avtar" ? "Avtar" : "Logo";

    // Upload to NAS company-media/marketplace/(marketplace-logo|marketplace-avtar)/<marketplacename>
    try {
      setUploading(true);
      const uploadedUrl = await webstoreService.uploadMarketplaceLogo(
        file,
        marketplaceName,
        type
      );
      if (uploadedUrl) {
        setMediaUrl(uploadedUrl);
        toast.success(`${label} uploaded successfully.`);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : `Failed to upload ${label.toLowerCase()}.`;
      toast.error(msg);
    } finally {
      setUploading(false);
      resetInput();
    }
  };

  const handleTestSpapiConnection = async () => {
    if (!spClientId.trim() || !spClientSecret.trim() || !refreshToken.trim()) {
      toast.error(
        "Please enter Client ID, Client Secret, and Refresh Token to test connection."
      );
      return;
    }
    try {
      setIsTestingSpapi(true);
      setSpapiTestResult(null);
      const res = await webstoreService.testSpapiConnection({
        spClientId: spClientId.trim(),
        spClientSecret: spClientSecret.trim(),
        refreshToken: refreshToken.trim(),
      });
      setSpapiTestResult({ success: true, message: res.message });
      toast.success(res.message);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to verify SP-API connection.";
      setSpapiTestResult({
        success: false,
        message,
      });
      toast.error(message);
    } finally {
      setIsTestingSpapi(false);
    }
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!storeName.trim()) {
      toast.error("Please enter a Web Store name.");
      return;
    }
    if (!marketplaceName.trim()) {
      toast.error("Please select a Marketplace channel.");
      return;
    }

    // Validate parent-child relationship
    if (parentOrChild === "Child") {
      if (!parentWebstoreId || !parentWebstoreId.trim()) {
        toast.error("Please select a Parent webstore for this Child webstore.");
        return;
      }
      if (parentWebstores.length === 0) {
        toast.error(`No Parent webstore exists for marketplace "${marketplaceName}". Please create a Parent webstore first.`);
        return;
      }
    }

    const payload = {
      code: Number(code) || 0,
      marketplaceName: marketplaceName.trim(),
      marketplaceLogo: marketplaceLogo.trim() || undefined,
      marketplaceAvtar: marketplaceAvtar.trim() || undefined,
      storeName: storeName.trim(),
      parentOrChild,
      parentWebstoreId: parentOrChild === "Child" && parentWebstoreId ? parentWebstoreId.trim() : undefined,
      registeredEmail: registeredEmail.trim() || undefined,
      contactUsEmail: contactUsEmail.trim() || undefined,
      registeredPhone: registeredPhone.trim() || undefined,
      contactUsPhone: contactUsPhone.trim() || undefined,
      registrationDate: registrationDate ? new Date(registrationDate).toISOString() : undefined,

      billTo: billTo.trim() || undefined,
      address1: address1.trim() || undefined,
      address2: address2.trim() || undefined,
      city: city.trim() || undefined,
      pincode: pincode.trim() || undefined,
      state: state.trim() || undefined,
      gstNo: gstNo.trim() || undefined,

      bankAccount: bankAccount.trim() || undefined,
      bankIfscCode: bankIfscCode.trim() || undefined,
      lastPaymentDate: lastPaymentDate ? new Date(lastPaymentDate).toISOString() : undefined,

      isActive,
      returnActive,
      isOnTpBased,
      isOnResellerBased,
      validateStoreBeforeUploading,
      isManifestBasedSalesInvoice,
      warehouseCode: warehouseCode.trim() || undefined,

      sellerId: sellerId.trim() || undefined,
      secretKey: secretKey.trim() || undefined,
      marketplaceId: marketplaceId.trim() || undefined,
      authToken: authToken.trim() || undefined,
      awsAccessKey: awsAccessKey.trim() || undefined,
      endPoints: endPoints.trim() || undefined,

      spapiOauthCode: spapiOauthCode.trim() || undefined,
      sellingPartnerId: sellingPartnerId.trim() || undefined,
      mwsAuthToken: mwsAuthToken.trim() || undefined,
      refreshToken: refreshToken.trim() || undefined,
      accessToken: accessToken.trim() || undefined,
      spMarketplaceId: spMarketplaceId.trim() || undefined,
      spClientId: spClientId.trim() || undefined,
      spClientSecret: spClientSecret.trim() || undefined,
      spAwsAccessKey: spAwsAccessKey.trim() || undefined,
      spAwsSecretKey: spAwsSecretKey.trim() || undefined,
    };

    await onSave(payload);
  };

  const inputClass =
    "w-full h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30 dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100 dark:focus:border-[#E8C16D] dark:focus:ring-[#E8C16D]/30 transition-all";

  const labelClass =
    "text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap text-right pr-2 min-w-[140px]";

  const fieldsetClass =
    "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white p-4 sm:p-5 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]";

  const legendClass =
    "px-2.5 py-0.5 rounded-full text-xs font-bold text-[#B88728] dark:text-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 inline-flex items-center gap-1.5";

  return (
    <form name="webstore-form" id="webstore-form" onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
      {/* 2-Column Top Layout matching Screenshot 3 & 4 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ===================== LEFT COLUMN ===================== */}
        <div className="space-y-4">
          {/* 1. Basic Fieldset */}
          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>
              <Store className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Basic:</span>
            </legend>

            <div className="space-y-2.5 mt-1">
              {/* Code */}
              <div className="flex items-center">
                <label className={labelClass}>Code</label>
                <input aria-label="Code"
                  type="text"
                  value={code}
                  readOnly
                  disabled
                  tabIndex={-1}
                  className="w-full h-9 px-3 text-xs font-semibold rounded-xl border border-[#E7E0D2] bg-slate-100/80 text-slate-600 opacity-75 cursor-not-allowed select-none dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300 transition-all"
                />
              </div>

              {/* Marketplace Name */}
              <div className="flex items-center">
                <label className={labelClass}>Marketplace Name *</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={marketplaceName}
                    onChange={handleMarketplaceChange}
                    options={marketplaceOptions}
                    placeholder="Select Channel"
                    searchable
                    searchPlaceholder="Search marketplace..."
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[220px]"
                  />
                </div>
              </div>

              {/* Marketplace Logo & Avtar Preview (side-by-side, hover/click to upload) */}
              <div className="flex items-center">
                <label className={labelClass}>Marketplace Logo</label>
                <div className="flex-1 flex items-center gap-3">
                  <input
                    aria-label="Marketplace Logo"
                    type="file"
                    ref={logoInputRef}
                    accept="image/*"
                    onChange={(e) => handleMediaUpload(e, "logo")}
                    className="hidden"
                  />
                  <input
                    aria-label="Marketplace Avtar"
                    type="file"
                    ref={avtarInputRef}
                    accept="image/*"
                    onChange={(e) => handleMediaUpload(e, "avtar")}
                    className="hidden"
                  />

                  {/* Clickable Logo Box (takes remaining width + taller height) */}
                  <div className="relative group flex-1 min-w-0">
                    <div
                      onClick={() => openMediaPicker("logo")}
                      title={marketplaceLogo ? "Click to change Marketplace Logo" : "Click to upload Marketplace Logo"}
                      className="relative cursor-pointer p-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-slate-50 dark:bg-white hover:border-[#E8C16D] dark:hover:border-[#E8C16D] transition-all shadow-xs"
                    >
                      <MarketplaceLogo
                        name={marketplaceName}
                        logoUrl={marketplaceLogo}
                        className="w-full h-20 !rounded-xl"
                      />

                      {/* Hover Overlay */}
                      <div className="absolute inset-0 rounded-2xl bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white">
                        {isUploadingLogo ? (
                          <Loader2 className="w-5 h-5 animate-spin text-[#E8C16D]" />
                        ) : (
                          <Camera className="w-5 h-5 text-[#E8C16D]" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Clickable Avtar Box */}
                  <div className="relative group shrink-0">
                    <div
                      onClick={() => openMediaPicker("avtar")}
                      title={marketplaceAvtar ? "Click to change Marketplace Avtar" : "Click to upload Marketplace Avtar"}
                      className="relative cursor-pointer p-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-slate-50 dark:bg-white hover:border-[#E8C16D] dark:hover:border-[#E8C16D] transition-all shadow-xs"
                    >
                      <MarketplaceLogo
                        name={marketplaceName}
                        logoUrl={marketplaceAvtar}
                        className="w-20 h-20"
                      />

                      {/* Hover Overlay */}
                      <div className="absolute inset-0 rounded-2xl bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white">
                        {isUploadingAvtar ? (
                          <Loader2 className="w-5 h-5 animate-spin text-[#E8C16D]" />
                        ) : (
                          <Camera className="w-5 h-5 text-[#E8C16D]" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Web Store Name */}
              <div className="flex items-center">
                <label className={labelClass}>Web Store *</label>
                <input aria-label="Web Store"
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g. NetuFashion-DROPSHIP"
                  required
                  className={inputClass}
                />
              </div>

              {/* Parent Or Child */}
              <div className="flex items-center">
                <label className={labelClass}>Parent Or Child</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={parentOrChild}
                    onChange={(val) => {
                      setParentOrChild(val);
                      if (val === "Parent") {
                        setParentWebstoreId("");
                      }
                    }}
                    options={parentOrChildOptions}
                    placeholder="Select..."
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[160px]"
                  />
                </div>
              </div>

              {/* Select Parent Webstore — only when Child is selected */}
              {parentOrChild === "Child" && (
                <div className="flex items-center">
                  <label className={labelClass}>Select Parent *</label>
                  <div className="flex-1 w-full">
                    {!marketplaceName || !marketplaceName.trim() ? (
                      <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 py-2 px-3 rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/20">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Select Marketplace first to see available parents
                      </div>
                    ) : loadingParents ? (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 py-2 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.02]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        Loading parent webstores…
                      </div>
                    ) : parentWebstores.length === 0 ? (
                      <div className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 py-2 px-3 rounded-xl border border-red-200 dark:border-red-900/30 bg-red-50 dark:bg-red-950/20">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        No Parent webstore found for &ldquo;{marketplaceName}&rdquo;. Create a Parent first.
                      </div>
                    ) : (
                      <ThemeSelectDropdown
                        value={parentWebstoreId}
                        onChange={(val) => setParentWebstoreId(val)}
                        options={parentWebstores.map((p) => ({
                          value: p.id,
                          label: `${p.storeName} (Code: ${p.code})`,
                        }))}
                        placeholder="Select Parent Webstore"
                        searchable
                        searchPlaceholder="Search parent webstore…"
                        className="w-full"
                        buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                        menuClassName="w-full min-w-[220px]"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Registered Email */}
              <div className="flex items-center">
                <label className={labelClass}>Registered Email</label>
                <input aria-label="Registered Email"
                  type="email"
                  value={registeredEmail}
                  onChange={(e) => setRegisteredEmail(e.target.value)}
                  placeholder="seller@domain.com"
                  className={inputClass}
                />
              </div>

              {/* Contact Us Email */}
              <div className="flex items-center">
                <label className={labelClass}>Contactus Email</label>
                <input aria-label="Contactus Email"
                  type="email"
                  value={contactUsEmail}
                  onChange={(e) => setContactUsEmail(e.target.value)}
                  placeholder="support@domain.com"
                  className={inputClass}
                />
              </div>

             {/* Registered Contact No */}
<div className="flex items-center">
  <label className={labelClass}>Registered Contact No</label>
  <input
    aria-label="Registered Contact No"
    type="tel"
    inputMode="numeric"
    pattern="[0-9]{10}"
    maxLength={10}
    value={registeredPhone}
    onChange={(e) =>
      setRegisteredPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
    }
    placeholder="9876543210"
    className={inputClass}
    required
  />
</div>

{/* Contact Us Contact No */}
<div className="flex items-center">
  <label className={labelClass}>Contactus Contact No</label>
  <input
    aria-label="Contactus Contact No"
    type="tel"
    inputMode="numeric"
    pattern="[0-9]{10}"
    maxLength={10}
    value={contactUsPhone}
    onChange={(e) =>
      setContactUsPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
    }
    placeholder="9876543210"
    className={inputClass}
    required
  />
</div>

              {/* Date of Registration */}
              <div className="flex items-center">
                <label className={labelClass}>Date of Registration</label>
                <div className="flex-1 w-full">
                  <DatePicker
                    allowInput
                    value={registrationDate}
                    onChange={(_, dateStr) => setRegistrationDate(dateStr || "")}
                    placeholder="YYYY-MM-DD"
                    dateFormat="yyyy-MM-dd"
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </fieldset>

          {/* 3. Account Fieldset */}
          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>
              <CreditCard className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Account:</span>
            </legend>

            <div className="space-y-2.5 mt-1">
              {/* Bank Account */}
              <div className="flex items-center">
                <label className={labelClass}>Bank Account</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={bankAccount}
                    onChange={handleBankAccountChange}
                    options={bankAccountOptions}
                    placeholder={
                      bankAccountOptions.length > 0
                        ? "Select Bank Account"
                        : "No Bank A/c found in Ledger Book"
                    }
                    disabled={bankAccountOptions.length === 0}
                    className="w-full"
                    buttonClassName="w-full h-9 px-3 rounded-xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[220px]"
                    ariaLabel="Bank Account"
                  />
                </div>
              </div>

              {/* Bank IFSC Code */}
              <div className="flex items-center">
                <label className={labelClass}>Bank IFSC Code</label>
                <input aria-label="Bank IFSC Code"
                  type="text"
                  value={bankIfscCode}
                  onChange={(e) => setBankIfscCode(e.target.value)}
                  placeholder="BKID0007199"
                  className={inputClass}
                />
              </div>

              {/* Last Payment Date */}
              <div className="flex items-center">
                <label className={labelClass}>Last Payment Date</label>
                <div className="flex-1 w-full">
                  <DatePicker
                    allowInput
                    value={lastPaymentDate}
                    onChange={(_, dateStr) => setLastPaymentDate(dateStr || "")}
                    placeholder="YYYY-MM-DD"
                    dateFormat="yyyy-MM-dd"
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </fieldset>
        </div>

        {/* ===================== RIGHT COLUMN ===================== */}
        <div className="space-y-4">
          {/* 2. Address Fieldset */}
          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>
              <Building2 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Address:</span>
            </legend>

            <div className="space-y-2.5 mt-1">
              {/* Bill To */}
              <div className="flex items-center">
                <label className={labelClass}>Bill To.</label>
                <input aria-label="Bill To."
                  type="text"
                  value={billTo}
                  onChange={(e) => setBillTo(e.target.value)}
                  placeholder="Company Billing Name"
                  className={inputClass}
                />
              </div>

              {/* Address 1 */}
              <div className="flex items-center">
                <label className={labelClass}>Address 1</label>
                <input aria-label="Address 1"
                  type="text"
                  value={address1}
                  onChange={(e) => setAddress1(e.target.value)}
                  placeholder="Flat/Premises No."
                  className={inputClass}
                />
              </div>

              {/* Address 2 */}
              <div className="flex items-center">
                <label className={labelClass}>Address 2</label>
                <input aria-label="Address 2"
                  type="text"
                  value={address2}
                  onChange={(e) => setAddress2(e.target.value)}
                  placeholder="Street / Landmark"
                  className={inputClass}
                />
              </div>

              {/* City */}
              <div className="flex items-center">
                <label className={labelClass}>City</label>
                <input aria-label="City"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Surat"
                  className={inputClass}
                />
              </div>

              {/* Pincode */}
              <div className="flex items-center">
                <label className={labelClass}>Pincode</label>
                <input aria-label="Pincode"
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="395002"
                  className={inputClass}
                />
              </div>

              {/* State */}
              <div className="flex items-center">
                <label className={labelClass}>State</label>
                <input aria-label="State"
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Gujarat"
                  className={inputClass}
                />
              </div>

              {/* GST No */}
              <div className="flex items-center">
                <label className={labelClass}>GST No.</label>
                <input aria-label="GST No."
                  type="text"
                  value={gstNo}
                  onChange={(e) => setGstNo(e.target.value)}
                  placeholder="24AAAAA0000A1Z5"
                  className={inputClass}
                />
              </div>
            </div>
          </fieldset>

          {/* 4. Configuration Fieldset */}
          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>
              <SettingsIcon className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Configuration:</span>
            </legend>

            <div className="space-y-2.5 mt-1">
              {/* Active */}
              <div className="flex items-center">
                <label className={labelClass}>Active</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={isActive ? "Yes" : "No"}
                    onChange={(val) => setIsActive(val === "Yes")}
                    options={yesNoOptions}
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[140px]"
                  />
                </div>
              </div>

              {/* Return Active */}
              <div className="flex items-center">
                <label className={labelClass}>Return Active</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={returnActive ? "Yes" : "No"}
                    onChange={(val) => setReturnActive(val === "Yes")}
                    options={yesNoOptions}
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[140px]"
                  />
                </div>
              </div>

              {/* Is On TP based */}
              <div className="flex items-center">
                <label className={labelClass}>Is On TP based</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={isOnTpBased ? "Yes" : "No"}
                    onChange={(val) => setIsOnTpBased(val === "Yes")}
                    options={noYesOptions}
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[140px]"
                  />
                </div>
              </div>

              {/* Is On Re-seller based */}
              <div className="flex items-center">
                <label className={labelClass}>Is On Re-seller based</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={isOnResellerBased ? "Yes" : "No"}
                    onChange={(val) => setIsOnResellerBased(val === "Yes")}
                    options={noYesOptions}
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[140px]"
                  />
                </div>
              </div>

              {/* Validate Store before Uploading */}
              <div className="flex items-center">
                <label className={labelClass}>Validate Store before Uploading</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={validateStoreBeforeUploading ? "Yes" : "No"}
                    onChange={(val) =>
                      setValidateStoreBeforeUploading(val === "Yes")
                    }
                    options={noYesOptions}
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[140px]"
                  />
                </div>
              </div>

              {/* Is Manifest Based Sales Invoice */}
              <div className="flex items-center">
                <label className={labelClass}>Is Manifest Based Sales Invoice.</label>
                <div className="flex-1 w-full">
                  <ThemeSelectDropdown
                    value={isManifestBasedSalesInvoice ? "Yes" : "No"}
                    onChange={(val) =>
                      setIsManifestBasedSalesInvoice(val === "Yes")
                    }
                    options={noYesOptions}
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl text-xs font-normal justify-between border-[#E7E0D2] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100"
                    menuClassName="w-full min-w-[140px]"
                  />
                </div>
              </div>

              {/* Warehouse Code */}
              <div className="flex items-center">
                <label className={labelClass}>Warehouse Code.</label>
                <input aria-label="Warehouse Code."
                  type="text"
                  value={warehouseCode}
                  onChange={(e) => setWarehouseCode(e.target.value)}
                  placeholder="WH-001"
                  className={inputClass}
                />
              </div>
            </div>
          </fieldset>
        </div>
      </div>

      {/* ===================== 5. API CONFIGURATION (FULL WIDTH) ===================== */}
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>
          <Key className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
          <span>API Configuration:</span>
        </legend>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 mt-1">
          {/* Seller ID */}
          <div className="flex items-center">
            <label className={labelClass}>Seller ID.</label>
            <input aria-label="Seller ID."
              name="webstore-seller-id"
              type="text"
              autoComplete="off"
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Secret Key */}
          <div className="flex items-center">
            <label className={labelClass}>Secret Key.</label>
            <div className="relative w-full">
              <input aria-label="Secret Key."
                name="webstore-secret-key"
                type={showLegacySecretKey ? "text" : "password"}
                autoComplete="new-password"
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                className={`${inputClass} pr-8`}
              />
              <button
                type="button"
                onClick={() => setShowLegacySecretKey(!showLegacySecretKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showLegacySecretKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Marketplace ID */}
          <div className="flex items-center">
            <label className={labelClass}>Marketplace ID.</label>
            <input aria-label="Marketplace ID."
              type="text"
              value={marketplaceId}
              onChange={(e) => setMarketplaceId(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Auth Token */}
          <div className="flex items-center">
            <label className={labelClass}>Auth Token.</label>
            <input aria-label="Auth Token."
              type="text"
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* AWS Access Key */}
          <div className="flex items-center">
            <label className={labelClass}>AWS Access Key.</label>
            <input aria-label="AWS Access Key."
              type="text"
              value={awsAccessKey}
              onChange={(e) => setAwsAccessKey(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* End Points */}
          <div className="flex items-center">
            <label className={labelClass}>End Points</label>
            <input aria-label="End Points"
              type="text"
              value={endPoints}
              onChange={(e) => setEndPoints(e.target.value)}
              placeholder="https://mws.amazonservices.in"
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {/* ===================== 6. SP-API CONFIGURATION (FULL WIDTH) ===================== */}
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>
          <ShieldCheck className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
          <span>Selling Partner API Configuration:</span>
        </legend>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 mt-1">
          {/* Spapi Oauth Code */}
          <div className="flex items-center">
            <label className={labelClass}>Spapi Oauth Code</label>
            <input aria-label="Spapi Oauth Code"
              type="text"
              value={spapiOauthCode}
              onChange={(e) => setSpapiOauthCode(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Marketplace ID */}
          <div className="flex items-center">
            <label className={labelClass}>Marketplace ID</label>
            <input aria-label="Marketplace ID"
              type="text"
              value={spMarketplaceId}
              onChange={(e) => setSpMarketplaceId(e.target.value)}
              placeholder="A21TJRUUN4KGV"
              className={inputClass}
            />
          </div>

          {/* Selling Partner ID */}
          <div className="flex items-center">
            <label className={labelClass}>Selling Partner ID</label>
            <input aria-label="Selling Partner ID"
              type="text"
              value={sellingPartnerId}
              onChange={(e) => setSellingPartnerId(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Client ID */}
          <div className="flex items-center">
            <label className={labelClass}>Client ID</label>
            <input aria-label="Client ID"
              type="text"
              value={spClientId}
              onChange={(e) => setSpClientId(e.target.value)}
              placeholder="amzn1.application-oa2-client..."
              className={inputClass}
            />
          </div>

          {/* MWS Auth Token */}
          <div className="flex items-center">
            <label className={labelClass}>MWS Auth Token</label>
            <input aria-label="MWS Auth Token"
              type="text"
              value={mwsAuthToken}
              onChange={(e) => setMwsAuthToken(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Client Secret */}
          <div className="flex items-center">
            <label className={labelClass}>Client Secret</label>
            <div className="relative w-full">
              <input aria-label="Client Secret"
                name="webstore-sp-client-secret"
                type={showSpClientSecret ? "text" : "password"}
                autoComplete="new-password"
                value={spClientSecret}
                onChange={(e) => setSpClientSecret(e.target.value)}
                className={`${inputClass} pr-8`}
              />
              <button
                type="button"
                onClick={() => setShowSpClientSecret(!showSpClientSecret)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showSpClientSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Refresh Token */}
          <div className="flex items-center">
            <label className={labelClass}>Refresh Token</label>
            <input aria-label="Refresh Token"
              type="text"
              value={refreshToken}
              onChange={(e) => setRefreshToken(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* AWS Access Key */}
          <div className="flex items-center">
            <label className={labelClass}>AWS Access Key</label>
            <input aria-label="AWS Access Key"
              type="text"
              value={spAwsAccessKey}
              onChange={(e) => setSpAwsAccessKey(e.target.value)}
              placeholder="AKIA5MFMHRH3OFIGYNET"
              className={inputClass}
            />
          </div>

          {/* Access Token */}
          <div className="flex items-center">
            <label className={labelClass}>Access Token</label>
            <input aria-label="Access Token"
              type="text"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* AWS Secret Key */}
          <div className="flex items-center">
            <label className={labelClass}>AWS Secret Key</label>
            <div className="relative w-full">
              <input aria-label="AWS Secret Key"
                name="webstore-sp-aws-secret-key"
                type={showSpAwsSecretKey ? "text" : "password"}
                autoComplete="new-password"
                value={spAwsSecretKey}
                onChange={(e) => setSpAwsSecretKey(e.target.value)}
                className={`${inputClass} pr-8`}
              />
              <button
                type="button"
                onClick={() => setShowSpAwsSecretKey(!showSpAwsSecretKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showSpAwsSecretKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* SP-API Test Connection & Validation Bar */}
        <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTestSpapiConnection}
              disabled={isTestingSpapi}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl text-xs font-bold text-[#B88728] bg-[#FFF9EC] hover:bg-[#FDF3DC] border border-[#E8C16D]/40 transition-all cursor-pointer dark:text-[#E8C16D] dark:bg-[#1A160E] dark:border-[#E8C16D]/30 disabled:opacity-60"
            >
              {isTestingSpapi ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Connecting with Amazon Auth...</span>
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5" />
                  <span>Test SP-API Connection</span>
                </>
              )}
            </button>
            <span className="text-[11px] text-slate-400">
              Validates LWA Token with Amazon OAuth
            </span>
          </div>

          {/* Test Result Message */}
          {spapiTestResult && (
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold ${spapiTestResult.success
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/40"
                  : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800/40"
                }`}
            >
              {spapiTestResult.success ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span className="truncate max-w-sm">{spapiTestResult.message}</span>
            </div>
          )}
        </div>
      </fieldset>

      {/* Form Bottom Actions */}
      <div className="flex items-center justify-end gap-3 pt-6 border-t border-[#E7E0D2] dark:border-white/[0.08]">
        <button
          type="button"


          onClick={onCancel}
          disabled={isSaving}
          className="inline-flex h-11 items-center justify-center px-6 rounded-2xl text-xs sm:text-sm font-bold border border-[#E7E0D2] bg-white text-slate-800 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Cancel</span>
        </button>

        <button
          type="submit"


          disabled={isSaving}
          className="inline-flex h-11 items-center justify-center gap-2 px-7 rounded-2xl text-xs sm:text-sm font-bold bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] text-[#0A0E1A] transition-all cursor-pointer shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{isSaving ? "Saving..." : isEdit ? "Update Webstore" : "Create Webstore"}</span>
        </button>
      </div>
    </form>
  );
}
