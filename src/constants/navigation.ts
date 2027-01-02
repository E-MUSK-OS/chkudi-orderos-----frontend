"use client";

import React from "react";
import {
  Home,
  Video,
  Package,
  ClipboardCheck,
  FileSpreadsheet,
  ShoppingBag,
  Settings,
  ArrowLeftRight,
  Users,
  ScanBarcode,
  Barcode,
  Tag,
  Warehouse,
  PlusCircle,
  BarChart2,
  BarChart3,
  FileText,
  Truck,
  Layers,
  Bell,
  Wallet,
  Store,
  User,
  UserPlus,
  ClipboardList,
  CheckCircle,
  Sliders,
  SlidersHorizontal,
  BookOpen,
  Landmark,
  Search,
  Factory,
  Target,
  History,
  Link2,
  RotateCcw,
} from "lucide-react";
import { canUserCreate, isRouteAllowed, type UserPermissions } from "@/utils/pagePermissions";

export interface NavItem {
  label: string;
  href?: string;
  icon?: React.ElementType;
  children?: NavItem[];
  external?: boolean;
  keywords?: string[];
  defaultTimeAgo?: string;
  isCore?: boolean;
}

export interface SearchPageItem {
  id: string;
  title: string;
  path: string;
  href: string;
  icon: React.ElementType;
  defaultTimeAgo: string;
  keywords?: string[];
  priority?: number;
}

/**
 * =========================================================================
 * 1. PRIMARY SITE NAVIGATION (SINGLE SOURCE OF TRUTH)
 * =========================================================================
 * Whenever you add a new page or section to the site, add it here in `navItems`.
 * It will AUTOMATICALLY appear in:
 *   1. The Sidebar navigation menu
 *   2. The Global Search (Ctrl + K) command palette with auto breadcrumb path!
 */
export const navItems: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: Home,
    defaultTimeAgo: "1w ago",
  },
  {
    label: "VMS",
    href: "/dashboard/vms",
    icon: Video,
    children: [
      {
        label: "Dashboard",
        href: "/dashboard/vms",
        defaultTimeAgo: "4d ago",
      },
      {
        label: "Scans",
        href: "/dashboard/vms/scans",
        children: [
          {
            label: "VMS",
            href: "/dashboard/vms/scans/vms",
            defaultTimeAgo: "4d ago",
          },
          {
            label: "TrackingID Scan",
            href: "/dashboard/vms/scans/trackingid-scan",
            defaultTimeAgo: "5d ago",
          },
        ],
      },
      {
        label: "Operator",
        href: "/dashboard/vms/operator",
        children: [
          {
            label: "VMS",
            href: "/dashboard/vms/operator/vms",
            defaultTimeAgo: "5d ago",
          },
        ],
      },
      {
        label: "Admin",
        href: "/dashboard/vms/admin",
        children: [
          {
            label: "Users",
            href: "/dashboard/vms/admin/users",
            defaultTimeAgo: "6d ago",
          },
          {
            label: "Accounts Name",
            href: "/dashboard/vms/admin/account",
            defaultTimeAgo: "6d ago",
          },
        ],
      },
    ],
  },
  {
    label: "Inventory",
    href: "/dashboard/inventory/product/product-inventory",
    icon: Package,
    children: [
      {
        label: "Material",
        children: [
          {
            label: "Quality Check",
            children: [
              {
                label: "Pending",
                href: "/dashboard/inventory/material/quality-check/pending",
                defaultTimeAgo: "Just now",
              },
              {
                label: "Completed",
                href: "/dashboard/inventory/material/quality-check/completed",
                defaultTimeAgo: "Just now",
              },
            ],
          },
          {
            label: "MIN",
            href: "/dashboard/inventory/material/min",
            defaultTimeAgo: "Just now",
          },
          {
            label: "MRN",
            href: "/dashboard/inventory/material/mrn",
            defaultTimeAgo: "Just now",
          },
          {
            label: "Stock Management",
            children: [
              {
                label: "Set Opening Stock",
                children: [
                  {
                    label: "Material",
                    href: "/dashboard/inventory/material/stock-management/set-opening-stock/material",
                    defaultTimeAgo: "Just now",
                  },
                  {
                    label: "Product",
                    href: "/dashboard/inventory/material/stock-management/set-opening-stock/product",
                    defaultTimeAgo: "Just now",
                  },
                ],
              },
              {
                label: "Stock Assessment",
                href: "/dashboard/inventory/material/stock-management/stock-assessment",
                defaultTimeAgo: "Just now",
              },
            ],
          },
          {
            label: "Remnant Management",
            children: [
              {
                label: "Inward",
                href: "/dashboard/inventory/material/remnant-management/inward",
                defaultTimeAgo: "Just now",
              },
              {
                label: "Outward",
                href: "/dashboard/inventory/material/remnant-management/outward",
                defaultTimeAgo: "Just now",
              },
            ],
          },
          {
            label: "Material Inventory",
            href: "/dashboard/inventory/material/material-inventory",
            defaultTimeAgo: "25m ago",
          },
        ],
      },
      {
        label: "Product",
        children: [
          {
            label: "Product Inventory",
            href: "/dashboard/inventory/product/product-inventory",
            defaultTimeAgo: "25m ago",
            isCore: true,
          },
        ],
      },
      {
        label: "Amazon Inventory",
        children: [
          {
            label: "Vendor Inventory",
            href: "/dashboard/inventory/amazon/vendor-inventory",
            defaultTimeAgo: "Just now",
            keywords: ["amazon", "vendor", "inventory", "stock", "asin", "report"],
          },
        ],
      },
    ],
  },
  {
    label: "Production",
    icon: Factory,
    children: [
      {
        label: "Production Target (PT)",
        href: "/dashboard/production/production-target",
        defaultTimeAgo: "Just now",
        keywords: ["production", "production target", "pt", "target"],
      },
      {
        label: "Out Side",
        children: [
          {
            label: "Mill Process",
            children: [
              {
                label: "Order",
                href: "/dashboard/production/out-side/mill-process/order",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "mill process", "order", "mpo", "production"],
              },
              {
                label: "Return",
                href: "/dashboard/production/out-side/mill-process/return",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "mill process", "return", "mpr", "production"],
              },
              {
                label: "Invoice",
                href: "/dashboard/production/out-side/mill-process/invoice",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "mill process", "invoice", "mpiv", "production"],
              },
              {
                label: "Discount Debit Note",
                href: "/dashboard/production/out-side/mill-process/debit-note",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "mill process", "debit note", "mpdn", "production"],
              },
              {
                label: "Report",
                href: "/dashboard/production/out-side/mill-process/report",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "mill process", "report", "production"],
              },
            ],
          },
          {
            label: "Pre Job Work",
            children: [
              {
                label: "Order",
                href: "/dashboard/production/out-side/pre-job-work/order",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "pre job work", "order", "pjwo", "production"],
              },
              {
                label: "Return",
                href: "/dashboard/production/out-side/pre-job-work/return",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "pre job work", "return", "pjwr", "production"],
              },
              {
                label: "Invoice",
                href: "/dashboard/production/out-side/pre-job-work/invoice",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "pre job work", "invoice", "pjwi", "production"],
              },
              {
                label: "Discount Debit Note",
                href: "/dashboard/production/out-side/pre-job-work/debit-note",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "pre job work", "debit note", "pjwdn", "production"],
              },
              {
                label: "Report",
                href: "/dashboard/production/out-side/pre-job-work/report",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "pre job work", "report", "production"],
              },
            ],
          },
          {
            label: "Job Work",
            children: [
              {
                label: "Order",
                href: "/dashboard/production/out-side/job-work/order",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "job work", "order", "jwo", "production"],
              },
              {
                label: "Challan",
                href: "/dashboard/production/out-side/job-work/challan",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "job work", "challan", "jwc", "production"],
              },
              {
                label: "Invoice",
                href: "/dashboard/production/out-side/job-work/invoice",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "job work", "invoice", "jwi", "production"],
              },
              {
                label: "Discount Debit Note",
                href: "/dashboard/production/out-side/job-work/discount-debit-note",
                defaultTimeAgo: "Just now",
                keywords: [
                  "out side",
                  "job work",
                  "discount debit note",
                  "debit note",
                  "jwdn",
                  "production",
                ],
              },
              {
                label: "Report",
                href: "/dashboard/production/out-side/job-work/report",
                defaultTimeAgo: "Just now",
                keywords: ["out side", "job work", "report", "production"],
              },
            ],
          },
        ],
      },
      {
        label: "In House",
        children: [
          {
            label: "Cutting",
            children: [
              {
                label: "Order",
                href: "/dashboard/production/in-house/cutting/order",
                defaultTimeAgo: "Just now",
                keywords: ["cutting", "cutting order", "in house", "production"],
              },
              {
                label: "Layer & Return",
                href: "/dashboard/production/in-house/cutting/layer-return",
                defaultTimeAgo: "Just now",
                keywords: [
                  "layer",
                  "return",
                  "layer & return",
                  "cplr",
                  "cutting",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Return",
                href: "/dashboard/production/in-house/cutting/return",
                defaultTimeAgo: "Just now",
                keywords: [
                  "return",
                  "cutting return",
                  "cpr",
                  "cutting",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Status",
                href: "/dashboard/production/in-house/cutting/status",
                defaultTimeAgo: "Just now",
                keywords: [
                  "status",
                  "cutting status",
                  "lot wise",
                  "master wise",
                  "cutting",
                  "in house",
                  "production",
                ],
              },
            ],
          },
          {
            label: "Pre Stitching",
            children: [
              {
                label: "Issue",
                href: "/dashboard/production/in-house/pre-stitching/issue",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre stitching",
                  "issue",
                  "pre stitching issue",
                  "psi",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Return",
                href: "/dashboard/production/in-house/pre-stitching/return",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre stitching",
                  "return",
                  "pre stitching return",
                  "psr",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Invoice",
                href: "/dashboard/production/in-house/pre-stitching/invoice",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre stitching",
                  "invoice",
                  "pre stitching invoice",
                  "psiv",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Discount Debit Note",
                href: "/dashboard/production/in-house/pre-stitching/discount-debit-note",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre stitching",
                  "discount debit note",
                  "debit note",
                  "psddn",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Status",
                href: "/dashboard/production/in-house/pre-stitching/status",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre stitching",
                  "status",
                  "pre stitching status",
                  "lot status",
                  "in house",
                  "production",
                ],
              },
            ],
          },
          {
            label: "Stitching",
            children: [
              {
                label: "Issue",
                href: "/dashboard/production/in-house/stitching/issue",
                defaultTimeAgo: "Just now",
                keywords: [
                  "stitching",
                  "issue",
                  "stitching issue",
                  "spi",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Sub Stitching",
                children: [
                  {
                    label: "Issue & Return",
                    href: "/dashboard/production/in-house/stitching/sub-stitching/issue-return",
                    defaultTimeAgo: "Just now",
                    keywords: [
                      "sub stitching",
                      "issue & return",
                      "issue and return",
                      "stitching",
                      "in house",
                      "production",
                    ],
                  },
                  {
                    label: "Ready To Return",
                    href: "/dashboard/production/in-house/stitching/sub-stitching/ready-to-return",
                    defaultTimeAgo: "Just now",
                    keywords: [
                      "sub stitching",
                      "ready to return",
                      "stitching",
                      "in house",
                      "production",
                    ],
                  },
                  {
                    label: "Status",
                    href: "/dashboard/production/in-house/stitching/sub-stitching/status",
                    defaultTimeAgo: "Just now",
                    keywords: [
                      "sub stitching",
                      "status",
                      "stitching",
                      "in house",
                      "production",
                    ],
                  },
                ],
              },
              {
                label: "Return",
                href: "/dashboard/production/in-house/stitching/return",
                defaultTimeAgo: "Just now",
                keywords: [
                  "stitching return",
                  "return",
                  "spr",
                  "stitching",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Invoice",
                href: "/dashboard/production/in-house/stitching/invoice",
                defaultTimeAgo: "Just now",
                keywords: [
                  "stitching invoice",
                  "invoice",
                  "siv",
                  "stitching",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Discount Debit Note",
                href: "/dashboard/production/in-house/stitching/discount-debit-note",
                defaultTimeAgo: "Just now",
                keywords: [
                  "stitching",
                  "discount debit note",
                  "debit note",
                  "sddn",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Return Desk",
                href: "/dashboard/production/in-house/stitching/return-desk",
                defaultTimeAgo: "Just now",
                keywords: [
                  "return desk",
                  "scan",
                  "barcode",
                  "stitching",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Status",
                href: "/dashboard/production/in-house/stitching/status",
                defaultTimeAgo: "Just now",
                keywords: [
                  "stitching status",
                  "status",
                  "lot wise",
                  "party wise",
                  "stitching",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Worker Remuneration",
                href: "/dashboard/production/in-house/stitching/worker-remuneration",
                defaultTimeAgo: "Just now",
                keywords: [
                  "worker remuneration",
                  "remuneration",
                  "stitching",
                  "worker",
                  "salary",
                  "payout",
                  "in house",
                  "production",
                ],
              },
            ],
          },
          {
            label: "Pre Finishing",
            children: [
              {
                label: "Issue",
                href: "/dashboard/production/in-house/pre-finishing/issue",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre finishing",
                  "issue",
                  "pre finishing issue",
                  "pfi",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Return",
                href: "/dashboard/production/in-house/pre-finishing/return",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre finishing",
                  "return",
                  "pre finishing return",
                  "pfr",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Invoice",
                href: "/dashboard/production/in-house/pre-finishing/invoice",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre finishing",
                  "invoice",
                  "pre finishing invoice",
                  "pfiv",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Discount Debit Note",
                href: "/dashboard/production/in-house/pre-finishing/discount-debit-note",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre finishing",
                  "discount debit note",
                  "debit note",
                  "ddn",
                  "pfddn",
                  "in house",
                  "production",
                ],
              },
              {
                label: "Status",
                href: "/dashboard/production/in-house/pre-finishing/status",
                defaultTimeAgo: "Just now",
                keywords: [
                  "pre finishing",
                  "status",
                  "pre finishing status",
                  "lot status",
                  "in house",
                  "production",
                ],
              },
            ],
          },
          {
            label: "Finishing",
            children: [
              { label: "Issue (Bundle Wise)", href: "/dashboard/production/in-house/finishing/issue/bundle-wise", defaultTimeAgo: "Just now", keywords: ["finishing", "issue", "bundle", "bundle wise", "production"] },
              { label: "Issue (Pcs Wise)", href: "/dashboard/production/in-house/finishing/issue/pcs-wise", defaultTimeAgo: "Just now", keywords: ["finishing", "issue", "pcs", "pieces", "pcs wise", "production"] },
              { label: "Return", href: "/dashboard/production/in-house/finishing/return", defaultTimeAgo: "Just now", keywords: ["finishing", "return", "production"] },
              { label: "Invoice", href: "/dashboard/production/in-house/finishing/invoice", defaultTimeAgo: "Just now", keywords: ["finishing", "invoice", "production"] },
              { label: "Discount Debit Note", href: "/dashboard/production/in-house/finishing/discount-debit-note", defaultTimeAgo: "Just now", keywords: ["finishing", "discount debit note", "debit note", "fpddn", "production"] },
              { label: "Return Desk", href: "/dashboard/production/in-house/finishing/return-desk", defaultTimeAgo: "Just now", keywords: ["finishing", "return desk", "scan", "barcode", "production"] },
              { label: "Status", href: "/dashboard/production/in-house/finishing/status", defaultTimeAgo: "Just now", keywords: ["finishing", "status", "lot wise", "party wise", "production"] },
              { label: "Set Making", href: "/dashboard/production/in-house/finishing/set-making", defaultTimeAgo: "Just now", keywords: ["finishing", "set making", "sets", "production"] },
            ],
          },
          {
            label: "Ready to Dispatch",
            href: "/dashboard/production/in-house/ready-to-dispatch",
            defaultTimeAgo: "Just now",
            keywords: ["ready to dispatch", "dispatch", "finishing", "production", "in house"],
          },
          {
            label: "Quick Transfer",
            href: "/dashboard/production/in-house/quick-transfer",
            defaultTimeAgo: "Just now",
            keywords: ["quick transfer", "transfer", "scan", "return", "issue", "production", "in house"],
          },
          {
            label: "Job Work",
            children: [
              {
                label: "Order",
                href: "/dashboard/production/in-house/job-work/order",
                defaultTimeAgo: "Just now",
                keywords: ["job work", "order", "production", "in house"],
              },
              {
                label: "Layer & Return",
                href: "/dashboard/production/in-house/job-work/layer-return",
                defaultTimeAgo: "Just now",
                keywords: ["job work", "layer", "return", "production", "in house"],
              },
              {
                label: "Return",
                href: "/dashboard/production/in-house/job-work/return",
                defaultTimeAgo: "Just now",
                keywords: ["job work", "return", "production", "in house"],
              },
            ],
          },
        ],
      },
      {
        label: "Stock Transfer Order",
        href: "/dashboard/production/stock-transfer-order",
        defaultTimeAgo: "Just now",
        keywords: ["stock transfer", "stock transfer order", "stn", "production"],
      },
      {
        label: "Material Issue Order",
        href: "/dashboard/production/material-issue-order",
        defaultTimeAgo: "Just now",
        keywords: ["material issue", "material issue order", "mio", "production"],
      },
      {
        label: "Repairing",
        children: [
          {
            label: "Issue",
            href: "/dashboard/production/repairing/issue",
            defaultTimeAgo: "Just now",
            keywords: ["repairing", "issue", "production"],
          },
          {
            label: "Return",
            href: "/dashboard/production/repairing/return",
            defaultTimeAgo: "Just now",
            keywords: ["repairing", "return", "production"],
          },
          {
            label: "Remuneration",
            href: "/dashboard/production/repairing/remuneration",
            defaultTimeAgo: "Just now",
            keywords: ["repairing", "remuneration", "production"],
          },
          {
            label: "Penalty",
            href: "/dashboard/production/repairing/penalty",
            defaultTimeAgo: "Just now",
            keywords: ["repairing", "penalty", "production"],
          },
        ],
      },
    ],
  },
  {
    label: "Order Process",
    href: "/dashboard/order-process",
    icon: ClipboardCheck,
    children: [
      {
        label: "Dashboard",
        href: "/dashboard/order-process",
        defaultTimeAgo: "1d ago",
      },
      {
        label: "Myntra",
        children: [
          {
            label: "Manage Tag Loop",
            href: "/dashboard/order-process/myntra/manage-tag-loop",
            defaultTimeAgo: "2d ago",
          },
          {
            label: "Myntra Order",
            href: "/dashboard/order-process/myntra/myntra-order",
            defaultTimeAgo: "6h ago",
            isCore: true,
          },
          {
            label: "Myntra Picklist",
            href: "/dashboard/order-process/myntra/myntra-picklist",
            defaultTimeAgo: "1d ago",
          },
          {
            label: "Stock Analysis",
            href: "/dashboard/order-process/myntra/stock-analysis",
            defaultTimeAgo: "2d ago",
          },
          {
            label: "Invoice Formatter",
            href: "/dashboard/order-process/myntra/invoice-formatter",
            defaultTimeAgo: "2d ago",
          },
          {
            label: "Discount",
            href: "/dashboard/order-process/myntra/discount",
            defaultTimeAgo: "Just now",
            keywords: ["myntra", "discount", "override", "flatpercent", "offer"],
          },
        ],
      },
      {
        label: "Amazon",
        children: [
          {
            label: "Dashboard",
            href: "/dashboard/order-process/amazon/dashboard",
            defaultTimeAgo: "Just now",
            keywords: ["amazon", "vendor", "dashboard", "sales", "po", "direct fulfillment"],
          },
          {
            label: "Order Process",
            href: "/dashboard/order-process/amazon/order-process",
            defaultTimeAgo: "1d ago",
          },
          {
            label: "AWB Scan",
            href: "/dashboard/order-process/amazon/awb-scan",
            defaultTimeAgo: "1d ago",
          },
          {
            label: "Missing Orders",
            href: "/dashboard/order-process/amazon/missing-orders",
            defaultTimeAgo: "1d ago",
          },
          {
            label: "Thankyou Message",
            href: "/dashboard/order-process/amazon/thankyou-message",
            defaultTimeAgo: "Just now",
          },
        ],
      },
      {
        label: "Flipkart",
        children: [
          {
            label: "Order Process",
            href: "/dashboard/order-process/flipkart/order-process",
            defaultTimeAgo: "1d ago",
            keywords: ["flipkart", "flipkart", "pdf", "order process", "shipping label"],
          },
          {
            label: "AWB Scan",
            href: "/dashboard/order-process/flipkart/awb-scan",
            defaultTimeAgo: "1d ago",
            keywords: ["flipkart", "flipkart", "awb scan", "barcode", "packing scan"],
          },
        ],
      },
    ],
  },
  {
    label: "Return",
    icon: RotateCcw,
    children: [
      {
        label: "Myntra",
        href: "/dashboard/return/myntra",
        defaultTimeAgo: "Just now",
        keywords: ["return", "myntra", "rto", "rtv"],
      },
      {
        label: "Amazon",
        href: "/dashboard/return/amazon",
        defaultTimeAgo: "Just now",
        keywords: ["return", "amazon", "rto", "refund"],
      },
      {
        label: "Flipkart",
        href: "/dashboard/return/flipkart",
        defaultTimeAgo: "Just now",
        keywords: ["return", "flipkart", "rto", "spf"],
      },
    ],
  },
  {
    label: "Products Analytics",
    icon: Package,
    children: [
      {
        label: "Amazon",
        href: "/dashboard/products-analytics/amazon",
        defaultTimeAgo: "4d ago",
      },
    ],
  },
  {
    label: "Transaction",
    icon: ArrowLeftRight,
    children: [
      {
        label: "Sales",
        children: [
          {
            label: "PO Based",
            children: [
              {
                label: "Upload Requested PO",
                href: "/dashboard/transaction/sales/po-based/upload-requested-po",
                defaultTimeAgo: "3d ago",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    label: "Sales",
    icon: FileSpreadsheet,
    children: [
      {
        label: "Sales Order",
        href: "/dashboard/offline-sales/sales-order",
        defaultTimeAgo: "1h ago",
        isCore: true,
      },
      {
        label: "Fulfillment Planning",
        href: "/dashboard/offline-sales/fulfillment-planning",
        defaultTimeAgo: "1h ago",
      },
      {
        label: "Ready to Dispatch",
        href: "/dashboard/sales/ready-to-dispatch",
        defaultTimeAgo: "Just now",
        isCore: true,
        keywords: ["ready to dispatch", "dispatch", "sales", "stock"],
      },
      {
        label: "Sales Challan",
        href: "/dashboard/sales/sales-challan",
        defaultTimeAgo: "4h ago",
        isCore: true,
      },
      {
        label: "Sales Invoice",
        href: "/dashboard/sales/sales-invoice",
        defaultTimeAgo: "2h ago",
        isCore: true,
      },
      {
        label: "Credit Note",
        href: "/dashboard/offline-sales/credit-note",
        defaultTimeAgo: "1h ago",
      },
      {
        label: "Product Gallery",
        href: "/dashboard/sales/product-gallery",
        defaultTimeAgo: "1h ago",
        isCore: true,
        keywords: ["product gallery", "gallery", "sales", "cart", "cards"],
      },
    ],
  },
  {
    label: "Purchase",
    icon: ShoppingBag,
    children: [
      {
        label: "Indent",
        href: "/dashboard/purchase/indent",
        defaultTimeAgo: "Just now",
        keywords: ["purchase", "indent", "reorder", "stock", "low stock"],
      },
      {
        label: "Material",
        children: [
          {
            label: "Order",
            href: "/dashboard/purchase/material/order",
            defaultTimeAgo: "1h ago",
            keywords: ["material order", "purchase material", "material", "order"],
          },
          {
            label: "Challan",
            href: "/dashboard/purchase/material/challan",
            defaultTimeAgo: "1h ago",
            keywords: ["material challan", "purchase material challan", "challan"],
          },
          {
            label: "Invoice",
            href: "/dashboard/purchase/material/invoice",
            defaultTimeAgo: "1h ago",
            keywords: ["material invoice", "purchase material invoice", "invoice"],
          },
          {
            label: "Debit Note",
            children: [
              {
                label: "Return DN",
                href: "/dashboard/purchase/material/debit-note/return",
                defaultTimeAgo: "1h ago",
                keywords: ["material debit note", "return dn", "debit note"],
              },
              {
                label: "Discount DN",
                href: "/dashboard/purchase/material/debit-note/discount",
                defaultTimeAgo: "1h ago",
                keywords: ["material debit note", "discount dn", "debit note"],
              },
            ],
          },
          {
            label: "Order Desk",
            href: "/dashboard/purchase/material/order-desk",
            defaultTimeAgo: "1h ago",
            keywords: ["material order desk", "order desk", "purchase material"],
          },
        ],
      },
      {
        label: "Product",
        children: [
          {
            label: "Order",
            href: "/dashboard/purchase/finish-goods/order",
            defaultTimeAgo: "1h ago",
          },
          {
            label: "Indraft",
            href: "/dashboard/purchase/finish-goods/indraft",
            defaultTimeAgo: "Just now",
            keywords: ["purchase", "finish goods", "indraft", "pfid", "product"],
          },
          {
            label: "Challan",
            href: "/dashboard/purchase/finish-goods/challan",
            defaultTimeAgo: "20h ago",
          },
          {
            label: "Invoice",
            href: "/dashboard/purchase/finish-goods/invoice",
            defaultTimeAgo: "8h ago",
            isCore: true,
          },
          {
            label: "Debit Note",
            href: "/dashboard/purchase/finish-goods/debit-note",
            defaultTimeAgo: "1h ago",
          },
          {
            label: "Purchase Analysis",
            href: "/dashboard/purchase/finish-goods/purchase-analysis",
            defaultTimeAgo: "Just now",
            keywords: ["purchase", "analysis", "finish goods", "party", "month", "sku", "challan"],
          },
          {
            label: "Product Mapping Details",
            href: "/dashboard/purchase/finish-goods/product-mapping-details",
            defaultTimeAgo: "Just now",
            keywords: ["product", "mapping", "details", "party", "sku", "finish goods"],
          },
        ],
      },
    ],
  },
  {
    label: "Account",
    icon: Landmark,
    children: [
      {
        label: "Vouchers",
        children: [
          {
            label: "Bank Vouchers",
            href: "/dashboard/account/vouchers/bank-vouchers",
            defaultTimeAgo: "Just now",
            keywords: ["bank voucher", "bank", "payment", "receipt", "cheque", "salary report", "vouchers"],
          },
          {
            label: "Cash Vouchers",
            href: "/dashboard/account/vouchers/cash-vouchers",
            defaultTimeAgo: "Just now",
            keywords: ["cash voucher", "cash", "payment", "receipt", "vouchers"],
          },
          {
            label: "Journal Vouchers",
            href: "/dashboard/account/vouchers/journal-vouchers",
            defaultTimeAgo: "Just now",
            keywords: ["journal voucher", "journal", "adjustment", "vouchers"],
          },
          {
            label: "Courier Expense",
            href: "/dashboard/account/vouchers/courier-expense",
            defaultTimeAgo: "Just now",
            keywords: ["courier expense", "courier", "shipping expense", "vouchers"],
          },
        ],
      },
    ],
  },
  {
    label: "Report",
    icon: BarChart3,
    children: [
      {
        label: "Inventory",
        children: [
          {
            label: "Material Stock",
            children: [
              {
                label: "Fresh",
                href: "/dashboard/report/inventory/material-stock/fresh",
                defaultTimeAgo: "Just now",
                keywords: ["report", "inventory", "material stock", "fresh"],
              },
              {
                label: "Remnant",
                href: "/dashboard/report/inventory/material-stock/remnant",
                defaultTimeAgo: "Just now",
                keywords: ["report", "inventory", "material stock", "remnant"],
              },
              {
                label: "Party",
                href: "/dashboard/report/inventory/material-stock/party",
                defaultTimeAgo: "Just now",
                keywords: ["report", "inventory", "material stock", "party"],
              },
            ],
          },
          {
            label: "Party Stock",
            href: "/dashboard/report/inventory/party-stock",
            defaultTimeAgo: "Just now",
            keywords: ["report", "inventory", "party stock"],
          },
        ],
      },
      {
        label: "Production",
        children: [
          {
            label: "Lot Status",
            href: "/dashboard/report/production/lot-status",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "lot status", "pipeline", "cutting", "stitching", "finishing"],
          },
          {
            label: "Cost Report",
            children: [
              {
                label: "Lot Wise",
                href: "/dashboard/report/production/cost-report/lot-wise",
                defaultTimeAgo: "Just now",
                keywords: ["report", "production", "cost report", "lot wise", "fabric", "trim", "process"],
              },
              {
                label: "SKU Wise",
                href: "/dashboard/report/production/cost-report/sku-wise",
                defaultTimeAgo: "Just now",
                keywords: ["report", "production", "cost report", "sku wise", "fabric", "trim", "process"],
              },
              {
                label: "Set SKU Wise",
                href: "/dashboard/report/production/cost-report/set-sku-wise",
                defaultTimeAgo: "Just now",
                keywords: ["report", "production", "cost report", "set sku wise", "set making"],
              },
            ],
          },
          {
            label: "Department Status",
            href: "/dashboard/report/production/department-status",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "department status", "cutting", "pre stitching", "stitching", "finishing"],
          },
          {
            label: "Barcode List",
            href: "/dashboard/report/production/barcode-list",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "barcode list", "bundle barcode", "product barcode", "missing barcode"],
          },
          {
            label: "Production History",
            href: "/dashboard/report/production/production-history",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "production history", "barcode", "canvas", "timeline", "bundle"],
          },
          {
            label: "Lot Report",
            href: "/dashboard/report/production/lot-report",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "lot report", "cutting", "stitching", "finishing", "stock in"],
          },
          {
            label: "Production Report",
            href: "/dashboard/report/production/production-report",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "production report", "category", "master sku", "lot", "size"],
          },
          {
            label: "Lot Life Cycle",
            href: "/dashboard/report/production/lot-life-cycle",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "lot life cycle", "cutting", "layering", "bundling", "stitching", "finishing"],
          },
          {
            label: "Cutting Balance Fabrics",
            href: "/dashboard/report/production/cutting-balance-fabrics",
            defaultTimeAgo: "Just now",
            keywords: ["report", "production", "cutting", "balance", "fabrics", "material", "lot"],
          },
        ],
      },
      {
        label: "Amazon",
        href: "/dashboard/report/amazon",
        defaultTimeAgo: "1h ago",
        keywords: ["report", "amazon", "dispatch", "sku", "sales", "vms"],
      },
      {
        label: "Sales",
        icon: ShoppingBag,
        children: [
          {
            label: "Sales & Stock Forecasting Report",
            href: "/dashboard/report/sales/stock-forecasting",
            defaultTimeAgo: "Just now",
            keywords: ["sales", "stock", "forecasting", "report", "sku", "inventory", "required"],
          },
          {
            label: "Product Sales Rate",
            href: "/dashboard/report/sales/product-sales-rate",
            defaultTimeAgo: "Just now",
            keywords: ["product", "sales", "rate", "mrp", "cost", "dealer", "retail", "margin", "report"],
          },
        ],
      },
      {
        label: "Account",
        icon: Wallet,
        children: [
          {
            label: "Remuneration & Salary",
            href: "/dashboard/report/account/remuneration-salary",
            defaultTimeAgo: "1h ago",
            keywords: ["remuneration", "salary", "payroll", "employee", "account"],
          },
          {
            label: "Tally Export",
            href: "/dashboard/report/account/tally-export",
            defaultTimeAgo: "1h ago",
            keywords: ["tally", "export", "voucher", "gst", "account"],
          },
          {
            label: "Profit & Loss Analysis",
            href: "/dashboard/report/account/profit-loss",
            defaultTimeAgo: "1h ago",
            keywords: ["profit", "loss", "p&l", "margin", "account"],
          },
          {
            label: "Purchase Report",
            href: "/dashboard/report/account/purchase-report",
            defaultTimeAgo: "1h ago",
            keywords: ["purchase", "report", "bills", "gst", "account"],
          },
          {
            label: "Sales Reports",
            href: "/dashboard/report/account/sales-report",
            defaultTimeAgo: "1h ago",
            keywords: ["sales", "report", "invoice", "gst", "account"],
          },
        ],
      },
      {
        label: "Return",
        icon: RotateCcw,
        children: [
          {
            label: "Return Summary",
            href: "/dashboard/report/return/return-summary",
            defaultTimeAgo: "Just now",
            keywords: ["return", "summary", "marketplace", "webstore", "report"],
          },
          {
            label: "Return Analysis",
            href: "/dashboard/report/return/return-analysis",
            defaultTimeAgo: "Just now",
            keywords: ["return", "analysis", "sku", "reason", "month", "state", "claim", "report"],
          },
        ],
      },
      {
        label: "Promotion",
        icon: Tag,
        children: [
          {
            label: "PLA Analysis",
            href: "/dashboard/report/promotion/pla-analysis",
            defaultTimeAgo: "Just now",
            keywords: [
              "promotion",
              "pla",
              "analysis",
              "pla analysis",
              "marketplace advertisements",
              "advertisement",
              "ads",
            ],
          },
        ],
      },
      {
        label: "Custom Reports",
        href: "/dashboard/report/custom-reports",
        icon: FileSpreadsheet,
        defaultTimeAgo: "Just now",
        keywords: ["custom", "reports", "ledger", "payable", "receivable", "collection", "indirect expense"],
      },
      {
        label: "Order Processing Report",
        href: "/dashboard/report/order-processing",
        icon: FileSpreadsheet,
        defaultTimeAgo: "Just now",
        keywords: ["amazon", "orders", "processing", "packing", "awb", "scan", "time"],
      },
      {
        label: "Stock Count Report",
        href: "/dashboard/report/stock-count",
        icon: FileSpreadsheet,
        defaultTimeAgo: "Just now",
        keywords: ["stock", "count", "inventory", "time", "duration", "user", "report"],
      },
    ],
  },
  {
    label: "Settings",
    icon: Settings,
    children: [
      {
        label: "Manage Company",
        icon: Store,
        children: [
          {
            label: "Company Profile",
            href: "/dashboard/setting/company-profile",
            defaultTimeAgo: "1d ago",
          },
          {
            label: "Ledger Book",
            href: "/dashboard/setting/manage-company/ledger-book",
            defaultTimeAgo: "1d ago",
          },
          {
            label: "Employee Profile",
            href: "/dashboard/setting/manage-company/employee-profile",
            defaultTimeAgo: "1d ago",
          },
          {
            label: "Salaried Employee",
            href: "/dashboard/setting/manage-company/salaried-employee",
            defaultTimeAgo: "1d ago",
          },
        ],
      },
      {
        label: "Manage Material",
        icon: Layers,
        href: "/dashboard/settings/manage-material/material-profile",
        children: [
          {
            label: "Master Material Profile",
            href: "/dashboard/settings/manage-material/master-material-profile",
            defaultTimeAgo: "10m ago",
          },
          {
            label: "Material Profile",
            href: "/dashboard/settings/manage-material/material-profile",
            defaultTimeAgo: "1d ago",
          },
        ],
      },
      {
        label: "Manage Users",
        icon: Users,
        children: [
          {
            label: "User Profile",
            href: "/dashboard/settings/manage-users/user-profile",
            defaultTimeAgo: "1h ago",
            isCore: true,
          },
        ],
      },
      {
        label: "Manage Product",
        icon: Package,
        href: "/dashboard/settings/manage-product/product-profile",
        children: [
          {
            label: "Master Product Profile",
            href: "/dashboard/settings/manage-product/master-product-profile",
            defaultTimeAgo: "10m ago",
          },
          {
            label: "Product Profile",
            href: "/dashboard/settings/manage-product/product-profile",
            defaultTimeAgo: "10m ago",
            isCore: true,
          },
          {
            label: "Upload Mapping",
            href: "/dashboard/settings/manage-product/upload-mapping",
            defaultTimeAgo: "Just now",
          },
          {
            label: "Rack Structure",
            href: "/dashboard/settings/manage-product/rack-structure",
            defaultTimeAgo: "10m ago",
          },
        ],
      },
      {
        label: "Barcode/Labels",
        icon: ScanBarcode,
        children: [
          {
            label: "Label Config",
            href: "/dashboard/settings/labels/label-config",
            defaultTimeAgo: "3d ago",
          },
          {
            label: "Label Print",
            href: "/dashboard/settings/labels/label-print",
            defaultTimeAgo: "2d ago",
          },
        ],
      },
      {
        label: "Tax Class",
        icon: FileText,
        children: [
          {
            label: "Product Tax Class",
            href: "/dashboard/settings/tax-class/product-tax-class",
            defaultTimeAgo: "Just now",
            keywords: ["tax class", "product tax class", "gst", "vat", "cst", "additional tax", "state"],
          },
          {
            label: "Service & TDS",
            href: "/dashboard/settings/tax-class/services-tds",
            defaultTimeAgo: "Just now",
            keywords: ["service", "services", "tds", "tds rate", "tds section", "tax class"],
          },
        ],
      },
      {
        label: "Configuration",
        icon: Sliders,
        children: [
          {
            label: "Client",
            href: "/dashboard/settings/configuration/client",
            defaultTimeAgo: "Just now",
            isCore: true,
          },
          {
            label: "Link Account",
            href: "/dashboard/settings/configuration/link-account",
            defaultTimeAgo: "Just now",
            isCore: true,
          },
        ],
      },
      {
        label: "Courier Partner",
        icon: Truck,
        href: "/dashboard/settings/courier-partner",
        defaultTimeAgo: "Just now",
        keywords: ["courier", "courier partner", "tracking", "service priority", "dor", "shipping"],
      },
      {
        label: "Marketplace Policy",
        icon: ClipboardCheck,
        children: [
          {
            label: "Marketplace",
            href: "/dashboard/settings/marketplace-policy/marketplace",
            defaultTimeAgo: "Just now",
          },
          {
            label: "Seller Discount",
            href: "/dashboard/settings/marketplace-policy/seller-discount",
            defaultTimeAgo: "Just now",
          },
          {
            label: "Marketplace - Product Category",
            href: "/dashboard/settings/marketplace-policy/product-category",
            defaultTimeAgo: "Just now",
          },
        ],
      },
      {
        label: "Dictionary",
        icon: BookOpen,
        href: "/dashboard/settings/dictionary",
        defaultTimeAgo: "Just now",
      },
      {
        label: "Update Inventory",
        icon: Warehouse,
        href: "/dashboard/settings/update-inventory",
        defaultTimeAgo: "Just now",
      },
      {
        label: "Variation Approvals",
        icon: CheckCircle,
        href: "/dashboard/settings/variation-approvals",
        defaultTimeAgo: "Just now",
      },
      {
        label: "Setting Masters",
        icon: SlidersHorizontal,
        href: "/dashboard/settings/setting-masters",
        defaultTimeAgo: "Just now",
      },
      {
        label: "Upload Excel",
        icon: FileSpreadsheet,
        href: "/dashboard/settings/upload-excel",
        defaultTimeAgo: "Just now",
      },
      {
        label: "Webstore",
        icon: Store,
        href: "/dashboard/settings/webstore",
        defaultTimeAgo: "3d ago",
      },
      {
        label: "Amazon SP-API",
        icon: Store,
        href: "/dashboard/settings/amazon",
        defaultTimeAgo: "Just now",
        isCore: true,
      },
      {
        label: "Snapdeal",
        icon: Store,
        href: "/dashboard/settings/snapdeal",
        isCore: true,
      },
      {
        label: "Myntra SP-API",
        icon: Store,
        href: "/dashboard/settings/myntra",
        defaultTimeAgo: "Just now",
        isCore: true,
      },
    ],
  },
  {
    label: "User History",
    href: "/dashboard/user-history",
    icon: History,
    defaultTimeAgo: "Just now",
    keywords: ["user history", "activity log", "audit log", "history", "tracking", "actions"],
  },
  {
    label: "Quick Search",
    href: "/dashboard/quick-search",
    icon: Search,
    defaultTimeAgo: "Just now",
    keywords: ["quick search", "product", "material", "barcode", "sku", "lookup"],
  },
];

/**
 * =========================================================================
 * 2. STANDALONE & SECONDARY PAGES (NOT DIRECTLY IN SIDEBAR MENU)
 * =========================================================================
 * Direct links, action forms, and user account pages that are accessible
 * by search or URL but aren't parent items in the sidebar.
 */
export const standalonePages: SearchPageItem[] = [
  {
    id: "create-bank-voucher",
    title: "Create Bank Voucher",
    path: "Account > Vouchers > Bank Vouchers > New",
    href: "/dashboard/account/vouchers/bank-vouchers/new",
    icon: PlusCircle,
    defaultTimeAgo: "Just now",
    keywords: ["create bank voucher", "new bank voucher", "bank voucher", "payment", "receipt"],
  },
  {
    id: "snapdeal-integration",
    defaultTimeAgo: "",
    title: "Snapdeal seller accounts",
    path: "Settings > Snapdeal",
    href: "/dashboard/settings/snapdeal",
    icon: Store,
    keywords: ["snapdeal", "marketplace", "connect seller", "inventory", "pricing", "sync history"],
  },
  {
    id: "amazon-integration",
    title: "Amazon SP-API Integration",
    path: "Settings > Amazon SP-API",
    href: "/dashboard/settings/amazon",
    icon: Store,
    defaultTimeAgo: "Just now",
    keywords: ["amazon", "sp-api", "seller central", "marketplace", "lwa", "oauth", "orders sync", "amazon store"],
  },
  {
    id: "myntra-integration",
    title: "Myntra SP-API Integration",
    path: "Settings > Myntra SP-API",
    href: "/dashboard/settings/myntra",
    icon: Store,
    defaultTimeAgo: "Just now",
    keywords: ["myntra", "sp-api", "ppmp", "partner api", "marketplace", "orders sync", "myntra store"],
  },
  {
    id: "link-account",
    title: "Link Account",
    path: "Settings > Configuration > Link Account",
    href: "/dashboard/settings/configuration/link-account",
    icon: Link2,
    defaultTimeAgo: "Just now",
    keywords: ["link account", "marketing saas", "whatsapp", "messaging", "connect account", "integrations"],
  },
  {
    id: "add-product",
    title: "Add Product",
    path: "Setting > Manage Product > Add Product",
    href: "/dashboard/settings/manage-product/product-profile/add-product",
    icon: PlusCircle,
    defaultTimeAgo: "12h ago",
    keywords: ["add product", "create product", "new product", "new sku"],
  },
  {
    id: "rack-structure",
    title: "Rack Structure",
    path: "Setting > Manage Product > Rack Structure",
    href: "/dashboard/settings/manage-product/rack-structure",
    icon: Package,
    defaultTimeAgo: "10m ago",
    keywords: ["rack", "rack structure", "bin", "rack address", "capacity", "warehouse rack", "storage"],
  },
  {
    id: "create-user",
    title: "Create User",
    path: "Setting > Manage Users > Create User",
    href: "/dashboard/settings/manage-users/user-profile/create-user",
    icon: UserPlus,
    defaultTimeAgo: "1w ago",
    keywords: ["create user", "add user", "new staff", "new user"],
  },
  {
    id: "notifications",
    title: "Notifications",
    path: "Account > Notifications",
    href: "/dashboard/notification",
    icon: Bell,
    defaultTimeAgo: "1w ago",
    keywords: ["notifications", "alerts", "inbox", "updates"],
  },
  {
    id: "my-profile",
    title: "My Profile",
    path: "Account > Profile",
    href: "/dashboard/profile",
    icon: User,
    defaultTimeAgo: "1w ago",
    keywords: ["profile", "my profile", "settings", "password", "my account"],
  },
  {
    id: "wallet",
    title: "Wallet",
    path: "Account > Wallet",
    href: "/dashboard/wallet",
    icon: Wallet,
    defaultTimeAgo: "1w ago",
    keywords: ["wallet", "balance", "recharge", "credits", "payment"],
  },
  {
    id: "vms-admin-logistics-partners",
    title: "Logistics Partners",
    path: "VMS > Admin > Logistics Partners",
    href: "/dashboard/vms/admin/logistics-partners",
    icon: Video,
    defaultTimeAgo: "6d ago",
    keywords: ["logistics", "partners", "vms"],
  },
  {
    id: "vms-reports",
    title: "Reports",
    path: "VMS > Reports",
    href: "/dashboard/vms/reports",
    icon: Video,
    defaultTimeAgo: "5d ago",
    keywords: ["reports", "vms reports", "analytics"],
  },
  {
    id: "product-variants",
    title: "Product Variants",
    path: "Products > Product Variants",
    href: "/dashboard/products/product-variants",
    icon: Package,
    defaultTimeAgo: "1w ago",
    keywords: ["variants", "product variants", "color", "size"],
  },
  {
    id: "sku-mapping",
    title: "SKU Mapping",
    path: "Products > SKU Mapping",
    href: "/dashboard/sku-mapping",
    icon: Barcode,
    defaultTimeAgo: "1w ago",
    keywords: ["sku mapping", "mapping", "channel sku"],
  },
  {
    id: "warehouse",
    title: "Warehouse",
    path: "Account > Warehouse",
    href: "/dashboard/warehouse",
    icon: Warehouse,
    defaultTimeAgo: "1d ago",
    keywords: ["warehouse", "storage", "location"],
  },
];

/**
 * =========================================================================
 * 3. DYNAMIC SEARCH EXTRACTOR
 * =========================================================================
 * Recursively extracts all searchable pages from the navItems tree.
 * Automatically generates IDs, breadcrumb paths, search keywords, and inherits icons.
 */
export function extractPagesFromNav(
  items: NavItem[],
  parentPath: string[] = [],
  inheritedIcon?: React.ElementType
): SearchPageItem[] {
  const result: SearchPageItem[] = [];

  for (const item of items) {
    const currentPath = [...parentPath, item.label];
    const icon = item.icon || inheritedIcon || FileText;

    if (item.children && item.children.length > 0) {
      const childPages = extractPagesFromNav(item.children, currentPath, item.icon || inheritedIcon);
      result.push(...childPages);

      // If parent has a unique href not matching any child, also include it
      if (item.href && !childPages.some((c) => c.href === item.href)) {
        const slugId = item.href.replace(/^\//, "").replace(/[\/\?#]+/g, "-") || "dashboard";
        result.push({
          id: slugId,
          title: item.label,
          path: currentPath.join(" > "),
          href: item.href,
          icon: icon,
          defaultTimeAgo: item.defaultTimeAgo || "1d ago",
          priority: item.isCore ? 10 : 0,
          keywords: [
            ...item.label.toLowerCase().split(/\s+/),
            ...currentPath.map((p) => p.toLowerCase()),
            ...item.href.split("/").filter(Boolean),
            ...(item.keywords || []),
          ],
        });
      }
    } else if (item.href) {
      const slugId = item.href.replace(/^\//, "").replace(/[\/\?#]+/g, "-") || "dashboard";
      result.push({
        id: slugId,
        title: item.label,
        path: currentPath.join(" > "),
        href: item.href,
        icon: icon,
        defaultTimeAgo: item.defaultTimeAgo || "1d ago",
        priority: item.isCore ? 10 : 0,
        keywords: [
          ...item.label.toLowerCase().split(/\s+/),
          ...currentPath.map((p) => p.toLowerCase()),
          ...item.href.split("/").filter(Boolean),
          ...(item.keywords || []),
        ],
      });
    }
  }

  return result;
}

/**
 * =========================================================================
 * 4. GET ALL DYNAMIC SEARCHABLE PAGES
 * =========================================================================
 * Merges pages extracted dynamically from `navItems` with `standalonePages`.
 * Deduplicates by href and filters by user permissions if a user is passed.
 */
export function getDynamicSearchablePages(user?: UserPermissions | null): SearchPageItem[] {
  const navPages = extractPagesFromNav(navItems);
  const map = new Map<string, SearchPageItem>();

  // 1. Add nav pages
  for (const page of navPages) {
    map.set(page.href, page);
  }

  // 2. Add standalone pages (if not already present)
  for (const page of standalonePages) {
    if (!map.has(page.href)) {
      map.set(page.href, page);
    }
  }

  // These VMS headings expand menus but have no page of their own.
  for (const group of ["scans", "operator", "admin"]) {
    map.delete("/dashboard/vms/" + group);
  }

  // Search-only destinations should not create additional permission rows.
  for (const [slug, title, section] of [
    ["products", "Products", "Products"],
    ["settings/manage-product", "Manage Product", "Settings"],
    ["settings/manage-material", "Manage Material", "Settings"],
  ]) {
    const href = "/dashboard/" + slug;
    if (!map.has(href)) {
      map.set(href, {
        id: href.slice(1).replaceAll("/", "-"), href, title,
        path: section === title ? title : section + " > " + title,
        icon: Package, defaultTimeAgo: "",
      });
    }
  }

  const forms: string[] = JSON.parse(process.env.DASHBOARD_FORM_ROUTES || "[]");
  const actions: [string, string, string?][] = [
    ...forms.map((href): [string, string] => [href, href.endsWith("/new") ? "New" : "Create"]),
    ["/dashboard/settings/manage-material/material-profile/add-material", "Add", "Add Material"],
    ["/dashboard/production/repairing/return/scan", "Scan", "Repairing Return Scan"],
    ["/dashboard/production/in-house/finishing/set-making/stock-in", "Stock In", "Set Making Stock In"],
  ];
  for (const [href, action, title] of actions) {
    const parent = map.get(href.slice(0, href.lastIndexOf("/")));
    if (!parent || map.has(href)) continue;
    if (user && (!isRouteAllowed(parent.href, user) || !canUserCreate(parent.href, user))) continue;
    map.set(href, {
      id: href.slice(1).replaceAll("/", "-"),
      href,
      title: title || action + " " + parent.title,
      path: parent.path + " > " + action,
      icon: parent.icon, defaultTimeAgo: "",
      keywords: [...(parent.keywords || []), "new", "create", "add"],
    });
  }

  let list = Array.from(map.values());

  // 3. Filter by user permissions if provided
  if (user) {
    list = list.filter((p) => isRouteAllowed(p.href, user));
  }

  // 4. Default sort order: Core pages first, then natural order
  // Core pages defined in default view:
  const CORE_ORDER = [
    "/dashboard/settings/manage-product/product-profile",
    "/dashboard/inventory/product",
    "/dashboard/settings/manage-users/user-profile",
    "/dashboard/sales/sales-invoice",
    "/dashboard/sales/sales-challan",
    "/dashboard/order-process/myntra/myntra-order",
    "/dashboard/purchase/finish-goods/invoice",
  ];

  list.sort((a, b) => {
    const aCoreIdx = CORE_ORDER.indexOf(a.href);
    const bCoreIdx = CORE_ORDER.indexOf(b.href);

    if (aCoreIdx !== -1 && bCoreIdx !== -1) return aCoreIdx - bCoreIdx;
    if (aCoreIdx !== -1) return -1;
    if (bCoreIdx !== -1) return 1;

    return (b.priority || 0) - (a.priority || 0);
  });

  return list;
}

/**
 * =========================================================================
 * 5. RUNTIME REGISTRATION HELPER
 * =========================================================================
 * Allows any custom component, feature, or plugin to dynamically register
 * a searchable page at runtime.
 */
export function registerSearchPage(page: SearchPageItem) {
  if (!standalonePages.some((p) => p.href === page.href)) {
    standalonePages.push(page);
  }
}

/**
 * =========================================================================
 * 6. DYNAMIC PERMISSION DEFINITIONS GENERATOR
 * =========================================================================
 * Automatically converts all existing and newly created pages into
 * full-featured CRUD permission rows for the User Profile Rights table.
 */
export interface PagePermission {
  id: string;
  name: string;
  description: string;
  category: "dashboard";
  path: string;
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
}

export function getDynamicPermissionDefinitions(): PagePermission[] {
  // Keep sidebar pages in exact navItems order first, then append non-sidebar standalone pages at the end
  const navPages = extractPagesFromNav(navItems);
  const seenHrefs = new Set<string>();
  const orderedPages: SearchPageItem[] = [];

  for (const page of navPages) {
    if (!seenHrefs.has(page.href)) {
      seenHrefs.add(page.href);
      orderedPages.push(page);
    }
  }

  for (const page of standalonePages) {
    if (!seenHrefs.has(page.href)) {
      seenHrefs.add(page.href);
      orderedPages.push(page);
    }
  }

  const seenIds = new Set<string>();
  const result: PagePermission[] = [];

  for (const page of orderedPages) {
    const cleanId =
      page.href.replace(/^\/dashboard\/?/, "").replace(/\/+$/, "") || "dashboard";

    // User History is strictly restricted to SUPERADMIN & ADMIN and must not appear in Permission Management
    if (cleanId === "user-history" || cleanId.startsWith("user-history/")) continue;

    if (seenIds.has(cleanId)) continue;
    seenIds.add(cleanId);

    const name = page.path ? page.path.replace(/ > /g, " - ") : page.title;

    result.push({
      id: cleanId,
      name,
      description: `Access, create, edit and delete permissions for ${page.title}`,
      category: "dashboard" as const,
      path: page.href,
      create: false,
      read: false,
      update: false,
      delete: false,
    });
  }

  return result;
}

