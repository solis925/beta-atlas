"use client";

interface BrandLogoProps {
  className?: string;
}

/**
 * BetaAtlas F2 訂製品牌標誌：Atlas 經緯外環 × 雙色幾何 β × 冷藍焦點（#75A4F5 / #1D4ED8）
 * 自動跟隨 globals.css 深／淺主題語意變數，與 icon.svg / DESIGN.md 單一事實來源對齊。
 */
export default function BrandLogo({ className = "h-7 w-7" }: BrandLogoProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`block ${className}`}
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="7"
        fill="var(--bg-elevated)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <circle
        cx="16"
        cy="16"
        r="10.2"
        stroke="var(--text-muted)"
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />
      <path
        d="M6.4 16H25.6"
        stroke="var(--text-muted)"
        strokeOpacity="0.24"
        strokeWidth="1.1"
      />
      <path
        d="M12.2 25.2V10.2C12.2 8.7 13.4 7.7 15.2 7.7H17.4C19.2 7.7 20.4 8.7 20.4 10.3C20.4 11.8 19.3 12.8 17.5 13.1"
        stroke="var(--text-primary)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 13.5H17.9C20.2 13.5 21.6 14.9 21.6 17.1C21.6 19.3 20.1 20.8 17.7 20.8H14.8"
        stroke="var(--accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.4" cy="9.2" r="2.2" fill="var(--accent)" />
    </svg>
  );
}
