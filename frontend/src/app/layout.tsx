import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BetaAtlas — 市場情緒、板塊輪動與組合風險實驗室",
  description:
    "公開股票市場分析與投資組合壓力測試平台：整合 CNN 恐慌貪婪情緒、11 大板塊 RRG 輪動圖與瀏覽器端風險模擬。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant" className="dark">
      <body className={`${plusJakarta.className} min-h-screen bg-[#0B0F17] text-[#F3F4F6]`}>
        {children}
      </body>
    </html>
  );
}
