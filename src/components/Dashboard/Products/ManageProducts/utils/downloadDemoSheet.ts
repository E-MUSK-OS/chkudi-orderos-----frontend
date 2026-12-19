import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { ImportType } from "../components/ProductToolbar";
import { productService } from "../services/product.service";
import { defaultColorPresets } from "../constants/product.constants";
import { buildMergedOptions } from "@/utils/dropdownOptions.utils";

export const downloadDemoSheet = async (type: ImportType) => {
  try {
    const workbook = new ExcelJS.Workbook();

    if (type === "myntra") {
      const worksheet = workbook.addWorksheet("Myntra Import");

      worksheet.columns = [
        { header: "Rack Address", key: "rackAddress", width: 20 },
        { header: "Myntra SKU", key: "myntraSku", width: 25 },
        { header: "Seller SKU", key: "sellerSku", width: 25 },
        { header: "Generate Barcode", key: "generateBarcode", width: 22 },
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0A0E1A" },
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 28;

      const sampleRows = [
        {
          rackAddress: "A-01-01",
          myntraSku: "MYN-TSHIRT-BLK-M",
          sellerSku: "TS-BLK-M",
          generateBarcode: "TS-BLK-M",
        },
        {
          rackAddress: "A-01-02",
          myntraSku: "MYN-TSHIRT-BLK-L",
          sellerSku: "TS-BLK-L",
          generateBarcode: "TS-BLK-L",
        },
        {
          rackAddress: "B-03-04",
          myntraSku: "MYN-JEANS-BLU-32",
          sellerSku: "JN-BLU-32",
          generateBarcode: "JN-BLU-32",
        },
        {
          rackAddress: "C-02-08",
          myntraSku: "MYN-KURTI-RED-S",
          sellerSku: "KT-RED-S",
          generateBarcode: "KT-RED-S",
        },
      ];

      sampleRows.forEach((item) => {
        const r = worksheet.addRow(item);
        r.height = 22;
        r.alignment = { vertical: "middle" };
      });

      // Fetch SaaS master Color dropdown options and attach Excel Data Validation on Color column (col 8)
      let dd: any = null;
      try {
        const ddRes = await productService.getDropdownOptions();
        dd = ddRes?.data || null;
      } catch (_) {}

      const colorOpts = buildMergedOptions(
        ["color", "colour"],
        defaultColorPresets.map((c) => ({ label: c.name, value: c.name })),
        dd?.savedOptions,
        dd?.distinctFromProducts?.colors
      );
      const isHexColor = (val: string) => /^#[0-9A-Fa-f]{3,8}$/.test(val.trim());
      const colorValues = Array.from(
        new Set(
          colorOpts
            .map((c) => {
              const v = String(c.value || "").trim();
              const l = String(c.label || "").trim();
              if (v && !isHexColor(v)) return v;
              if (l && !isHexColor(l)) return l;
              return "";
            })
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b));

      if (colorValues.length > 0) {
        const refSheet = workbook.addWorksheet("DropdownOptions", { state: "hidden" });
        for (let i = 0; i < colorValues.length; i++) {
          refSheet.getRow(i + 1).values = [colorValues[i]];
        }
        for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
          worksheet.getCell(rowIdx, 8).dataValidation = {
            type: "list",
            allowBlank: true,
            showErrorMessage: false,
            errorStyle: "information",
            formulae: [`DropdownOptions!$A$1:$A$${colorValues.length}`],
          };
        }
      }

      // Attach Yes/No dropdowns on Amazon (col 21), Myntra (col 22), Flipkart (col 23)
      for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
        for (const colIdx of [21, 22, 23]) {
          worksheet.getCell(rowIdx, colIdx).dataValidation = {
            type: "list",
            allowBlank: true,
            formulae: ['"Yes,No"'],
          };
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        "myntra-import-demo-sheet.xlsx"
      );
      toast.success("Myntra Import demo sheet downloaded successfully!");
    } else if (type === "asin") {
      const worksheet = workbook.addWorksheet("ASIN Import");

      worksheet.columns = [
        { header: "ASIN", key: "asin", width: 22 },
        { header: "SKU", key: "sku", width: 25 },
        { header: "Generate Barcode", key: "generateBarcode", width: 20 },
        { header: "Rack Address", key: "rackAddress", width: 20 },
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0A0E1A" },
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 28;

      const sampleRows = [
        {
          asin: "B0DK9HFD2S",
          sku: "TOPLOT-002",
          generateBarcode: "Yes",
          rackAddress: "RACK002",
        },
        {
          asin: "B0GGYM3WFR",
          sku: "TOPLOT-003",
          generateBarcode: "No",
          rackAddress: "RACK003",
        },
        {
          asin: "B0GGYDT9KN",
          sku: "TOPLOT-004",
          generateBarcode: "Yes",
          rackAddress: "RACK004",
        },
        {
          asin: "B0H395B1TY",
          sku: "TOPLOT-005",
          generateBarcode: "No",
          rackAddress: "RACK005",
        },
        {
          asin: "B0H9YBXF6W",
          sku: "TOPLOT-006",
          generateBarcode: "Yes",
          rackAddress: "RACK006",
        },
      ];

      sampleRows.forEach((item) => {
        const r = worksheet.addRow(item);
        r.height = 22;
        r.alignment = { vertical: "middle" };
      });

      // Fetch SaaS master Color dropdown options and attach Excel Data Validation on Color column (col 8)
      let dd: any = null;
      try {
        const ddRes = await productService.getDropdownOptions();
        dd = ddRes?.data || null;
      } catch (_) {}

      const colorOpts = buildMergedOptions(
        ["color", "colour"],
        defaultColorPresets.map((c) => ({ label: c.name, value: c.name })),
        dd?.savedOptions,
        dd?.distinctFromProducts?.colors
      );
      const isHexColor = (val: string) => /^#[0-9A-Fa-f]{3,8}$/.test(val.trim());
      const colorValues = Array.from(
        new Set(
          colorOpts
            .map((c) => {
              const v = String(c.value || "").trim();
              const l = String(c.label || "").trim();
              if (v && !isHexColor(v)) return v;
              if (l && !isHexColor(l)) return l;
              return "";
            })
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b));

      if (colorValues.length > 0) {
        const refSheet = workbook.addWorksheet("DropdownOptions", { state: "hidden" });
        for (let i = 0; i < colorValues.length; i++) {
          refSheet.getRow(i + 1).values = [colorValues[i]];
        }
        for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
          worksheet.getCell(rowIdx, 8).dataValidation = {
            type: "list",
            allowBlank: true,
            showErrorMessage: false,
            errorStyle: "information",
            formulae: [`DropdownOptions!$A$1:$A$${colorValues.length}`],
          };
        }
      }

      // Attach Yes/No dropdowns on Amazon (col 21), Myntra (col 22), Flipkart (col 23)
      for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
        for (const colIdx of [21, 22, 23]) {
          worksheet.getCell(rowIdx, colIdx).dataValidation = {
            type: "list",
            allowBlank: true,
            formulae: ['"Yes,No"'],
          };
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        "asin-import-demo-sheet.xlsx"
      );
      toast.success("ASIN Import demo sheet downloaded successfully!");
    } else if (type === "flipkart") {
      const worksheet = workbook.addWorksheet("Flipkart Import");

      worksheet.columns = [
        { header: "FSN Code", key: "fsn", width: 22 },
        { header: "SKU", key: "sku", width: 25 },
        { header: "Rack Address", key: "rackAddress", width: 20 },
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0A0E1A" },
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 28;

      const sampleRows = [
        {
          fsn: "FSN0DK9HFD2S",
          sku: "TOPLOT-002",
          rackAddress: "RACK002",
        },
        {
          fsn: "FSN0GGYM3WFR",
          sku: "TOPLOT-003",
          rackAddress: "RACK003",
        },
        {
          fsn: "FSN0GGYDT9KN",
          sku: "TOPLOT-004",
          rackAddress: "RACK004",
        },
        {
          fsn: "FSN0H395B1TY",
          sku: "TOPLOT-005",
          rackAddress: "RACK005",
        },
      ];

      sampleRows.forEach((item) => {
        const r = worksheet.addRow(item);
        r.height = 22;
        r.alignment = { vertical: "middle" };
      });

      // Fetch SaaS master Color dropdown options and attach Excel Data Validation on Color column (col 8)
      let dd: any = null;
      try {
        const ddRes = await productService.getDropdownOptions();
        dd = ddRes?.data || null;
      } catch (_) {}

      const colorOpts = buildMergedOptions(
        ["color", "colour"],
        defaultColorPresets.map((c) => ({ label: c.name, value: c.name })),
        dd?.savedOptions,
        dd?.distinctFromProducts?.colors
      );
      const isHexColor = (val: string) => /^#[0-9A-Fa-f]{3,8}$/.test(val.trim());
      const colorValues = Array.from(
        new Set(
          colorOpts
            .map((c) => {
              const v = String(c.value || "").trim();
              const l = String(c.label || "").trim();
              if (v && !isHexColor(v)) return v;
              if (l && !isHexColor(l)) return l;
              return "";
            })
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b));

      if (colorValues.length > 0) {
        const refSheet = workbook.addWorksheet("DropdownOptions", { state: "hidden" });
        for (let i = 0; i < colorValues.length; i++) {
          refSheet.getRow(i + 1).values = [colorValues[i]];
        }
        for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
          worksheet.getCell(rowIdx, 8).dataValidation = {
            type: "list",
            allowBlank: true,
            showErrorMessage: false,
            errorStyle: "information",
            formulae: [`DropdownOptions!$A$1:$A$${colorValues.length}`],
          };
        }
      }

      // Attach Yes/No dropdowns on Amazon (col 21), Myntra (col 22), Flipkart (col 23)
      for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
        for (const colIdx of [21, 22, 23]) {
          worksheet.getCell(rowIdx, colIdx).dataValidation = {
            type: "list",
            allowBlank: true,
            formulae: ['"Yes,No"'],
          };
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        "flipkart-import-demo-sheet.xlsx"
      );
      toast.success("Flipkart Import demo sheet downloaded successfully!");
    } else {
      const worksheet = workbook.addWorksheet("Product Import");

      worksheet.columns = [
        { header: "Master SKU", key: "masterSku", width: 20 },
        { header: "Product Name", key: "productName", width: 28 },
        { header: "Variant SKU", key: "variantSku", width: 26 },
        { header: "Category", key: "category", width: 16 },
        { header: "Sub Category", key: "subCategory", width: 16 },
        { header: "Brand", key: "brand", width: 16 },
        { header: "Unit", key: "unit", width: 12 },
        { header: "Color", key: "color", width: 14 },
        { header: "Size", key: "size", width: 12 },
        { header: "Gender", key: "gender", width: 12 },
        { header: "HSN Code", key: "hsnCode", width: 14 },
        { header: "GST Rate", key: "gstRate", width: 12 },
        { header: "Cost", key: "cost", width: 12 },
        { header: "Dealer Rate", key: "dealerRate", width: 14 },
        { header: "Retail Rate", key: "retailRate", width: 14 },
        { header: "MRP", key: "mrp", width: 12 },
        { header: "Opening Stock", key: "openingStock", width: 15 },
        { header: "Minimum Stock", key: "minimumStock", width: 15 },
        { header: "Reorder Stock", key: "reorderStock", width: 15 },
        { header: "Rack Address", key: "rackAddress", width: 16 },
        { header: "Amazon", key: "amazon", width: 14 },
        { header: "Myntra", key: "myntra", width: 14 },
        { header: "Flipkart", key: "flipkart", width: 14 },
        { header: "Active", key: "active", width: 12 },
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0A0E1A" },
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 28;

      const sampleRows = [
        {
          masterSku: "Cargo-5292",
          productName: "Men Cotton Cargo Pant",
          variantSku: "",
          category: "Bottomwear",
          subCategory: "Cargo",
          brand: "OrderOS",
          unit: "PCS",
          color: "Blue",
          size: "28, 30, 32",
          gender: "Men",
          hsnCode: "62034200",
          gstRate: 12,
          cost: 450,
          dealerRate: 650,
          retailRate: 899,
          mrp: 1499,
          openingStock: 50,
          minimumStock: 10,
          reorderStock: 20,
          rackAddress: "A-01-01",
          amazon: "Yes",
          myntra: "No",
          flipkart: "No",
          active: "Yes",
        },
        {
          masterSku: "Cargo-5292",
          productName: "Men Cotton Cargo Pant",
          variantSku: "Cargo-5292-Blue-30",
          category: "Bottomwear",
          subCategory: "Cargo",
          brand: "OrderOS",
          unit: "PCS",
          color: "Blue",
          size: "30",
          gender: "Men",
          hsnCode: "62034200",
          gstRate: 12,
          cost: 450,
          dealerRate: 650,
          retailRate: 899,
          mrp: 1499,
          openingStock: 40,
          minimumStock: 10,
          reorderStock: 20,
          rackAddress: "A-01-02",
          amazon: "Yes",
          myntra: "No",
          flipkart: "No",
          active: "Yes",
        },
        {
          masterSku: "Cargo-5292",
          productName: "Men Cotton Cargo Pant",
          variantSku: "Cargo-5292-Black-30",
          category: "Bottomwear",
          subCategory: "Cargo",
          brand: "OrderOS",
          unit: "PCS",
          color: "Black",
          size: "30",
          gender: "Men",
          hsnCode: "62034200",
          gstRate: 12,
          cost: 450,
          dealerRate: 650,
          retailRate: 899,
          mrp: 1499,
          openingStock: 35,
          minimumStock: 10,
          reorderStock: 20,
          rackAddress: "A-01-03",
          amazon: "Yes",
          myntra: "Yes",
          flipkart: "No",
          active: "Yes",
        },
      ];

      sampleRows.forEach((item) => {
        const r = worksheet.addRow(item);
        r.height = 22;
        r.alignment = { vertical: "middle" };
        r.eachCell((cell) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          cell.font = { name: "Calibri", size: 10 };
        });
      });

      // Fetch SaaS master Color dropdown options and attach Excel Data Validation on Color column (col 8)
      let dd: any = null;
      try {
        const ddRes = await productService.getDropdownOptions();
        dd = ddRes?.data || null;
      } catch (_) {}

      const colorOpts = buildMergedOptions(
        ["color", "colour"],
        defaultColorPresets.map((c) => ({ label: c.name, value: c.name })),
        dd?.savedOptions,
        dd?.distinctFromProducts?.colors
      );
      const isHexColor = (val: string) => /^#[0-9A-Fa-f]{3,8}$/.test(val.trim());
      const colorValues = Array.from(
        new Set(
          colorOpts
            .map((c) => {
              const v = String(c.value || "").trim();
              const l = String(c.label || "").trim();
              if (v && !isHexColor(v)) return v;
              if (l && !isHexColor(l)) return l;
              return "";
            })
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b));

      if (colorValues.length > 0) {
        const refSheet = workbook.addWorksheet("DropdownOptions", { state: "hidden" });
        for (let i = 0; i < colorValues.length; i++) {
          refSheet.getRow(i + 1).values = [colorValues[i]];
        }
        for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
          worksheet.getCell(rowIdx, 8).dataValidation = {
            type: "list",
            allowBlank: true,
            showErrorMessage: false,
            errorStyle: "information",
            formulae: [`DropdownOptions!$A$1:$A$${colorValues.length}`],
          };
        }
      }

      // Attach Yes/No dropdowns on Amazon (col 21), Myntra (col 22), Flipkart (col 23)
      for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
        for (const colIdx of [21, 22, 23]) {
          worksheet.getCell(rowIdx, colIdx).dataValidation = {
            type: "list",
            allowBlank: true,
            formulae: ['"Yes,No"'],
          };
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        "product-import-demo-sheet.xlsx"
      );
      toast.success("Product Import demo sheet downloaded successfully!");
    }
  } catch (err) {
    console.error(err);
    toast.error("Failed to generate demo sheet");
  }
};
