import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Netu OrderOS — Multi-Channel Order, Inventory & Warehouse OS";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#080B11",
          color: "#F7F5F0",
          padding: "64px",
          fontFamily: "sans-serif",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(232, 193, 112, 0.18), transparent 45%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              backgroundColor: "#E8C170",
              color: "#080B11",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "26px",
              fontWeight: 800,
            }}
          >
            N
          </div>
          <span
            style={{
              fontSize: "28px",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "#E8C170",
            }}
          >
            NETU ORDEROS
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
            }}
          >
            One Terminal for Multi-Channel Orders, Inventory & Dispatch
          </div>
          <div style={{ fontSize: "26px", color: "#94A3B8", lineHeight: 1.4 }}>
            Unify Amazon, Flipkart, Myntra, and offline B2B/B2C workflows with real-time warehouse analytics and GST accounting.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: "20px",
            color: "#CBD5E1",
          }}
        >
          <span>• Order Processing</span>
          <span>• Inventory & SKU Mapping</span>
          <span>• Sales & Stock Forecasting</span>
          <span>• Accounting & Vouchers</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
