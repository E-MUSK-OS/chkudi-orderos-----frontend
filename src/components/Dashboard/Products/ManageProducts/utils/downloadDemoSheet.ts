import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { ImportType } from "../components/ProductToolbar";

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
        { header: "ASIN", key: "asin", width: 18 },
        { header: "Myntra SKU", key: "myntraSku", width: 22 },
        { header: "FSN Code", key: "fsnCode", width: 20 },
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
          variantSku: "Cargo-5292-Blue-28",
          category: "Bottomwear",
          subCategory: "Cargo",
          brand: "OrderOS",
          unit: "PCS",
          color: "Blue",
          size: "28",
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
          asin: "B08F9V7XYZ",
          myntraSku: "MYN-CARGO-BLU-28",
          fsnCode: "FSN-CRG-BLU-28",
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
          asin: "B08F9V7XYL",
          myntraSku: "MYN-CARGO-BLU-30",
          fsnCode: "FSN-CRG-BLU-30",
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
          asin: "B09G1H2JKL",
          myntraSku: "MYN-CARGO-BLK-30",
          fsnCode: "FSN-CRG-BLK-30",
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
