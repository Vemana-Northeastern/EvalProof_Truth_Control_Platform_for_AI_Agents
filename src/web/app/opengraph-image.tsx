import { ImageResponse } from "next/og";

export const alt = "EvalProof: truth control for AI agents";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 80,
        background: "linear-gradient(135deg, #0b1020 0%, #121933 60%, #0f2a22 100%)",
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 700 }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 14,
            background: "linear-gradient(135deg,#7c8cff,#4ed39a)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#0b1020",
          }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24">
            <path
              d="M5 12.5l4.5 4.5L19 7"
              fill="none"
              stroke="#0b1020"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        EvalProof
      </div>
      <div
        style={{
          marginTop: 48,
          fontSize: 68,
          fontWeight: 800,
          lineHeight: 1.05,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <span>Your chatbot says it&apos;s done.</span>
        <span style={{ color: "#4ed39a" }}>EvalProof checks first.</span>
      </div>
      <div style={{ marginTop: 36, fontSize: 28, color: "#9aa3bf" }}>
        Every reply and action checked against the records before a customer sees it.
      </div>
    </div>,
    size,
  );
}
