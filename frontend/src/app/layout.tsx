import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "BetaAtlas — 市場情緒、板塊輪動與組合風險實驗室",
  description:
    "公開股票市場分析與投資組合壓力測試平台：整合 CNN 恐慌貪婪情緒、11 大板塊 RRG 輪動圖與瀏覽器端風險模擬。",
};

const THEME_INIT_SCRIPT = `(function(){try{var k="beta-atlas-theme";var t=localStorage.getItem(k);var r=document.documentElement;if(t==="light"||t==="dark"){r.classList.remove("light","dark");r.classList.add(t);}else{r.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant" className={`dark ${inter.variable}`} suppressHydrationWarning>
      <body
        className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-150"
        style={{
          fontFamily:
            'var(--font-inter), "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", "PingFang SC", "Microsoft YaHei", sans-serif',
        }}
      >
        <Script id="beta-atlas-theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        {children}
        {/* Cloudflare Web Analytics */}
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          strategy="afterInteractive"
          data-cf-beacon='{"token": "afe1449cbe3f471c9a6a04fc9c25cfef"}'
        />
      </body>
    </html>
  );
}
