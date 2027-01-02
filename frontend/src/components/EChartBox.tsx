"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";
import { Download } from "lucide-react";
import { CHART_FONT_FAMILY, getChartPalette, type ThemeMode } from "@/lib/theme";

export interface EChartBoxProps {
  option: EChartsOption;
  height?: number | string;
  className?: string;
  onPointClick?: (params: unknown) => void;
  theme?: ThemeMode;
  exportName?: string;
  exportLabel?: string;
}

export default function EChartBox({
  option,
  height = 340,
  className = "",
  onPointClick,
  theme = "dark",
  exportName,
  exportLabel = "Download chart PNG",
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const clickHandlerRef = useRef(onPointClick);
  clickHandlerRef.current = onPointClick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = instance;

    const handleClick = (params: unknown) => {
      clickHandlerRef.current?.(params);
    };
    instance.on("click", handleClick);

    let rafId: number | null = null;
    const observer = new ResizeObserver(() => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        instance.resize();
      });
    });
    observer.observe(el);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      instance.off("click", handleClick);
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  const mergedOption = useMemo<EChartsOption>(() => {
    const baseTextStyle =
      option.textStyle && !Array.isArray(option.textStyle) ? option.textStyle : {};
    return {
      ...option,
      textStyle: {
        fontFamily: CHART_FONT_FAMILY,
        ...baseTextStyle,
      },
    };
  }, [option]);

  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.setOption(mergedOption, { notMerge: true, lazyUpdate: true });
  }, [mergedOption]);

  const handleExportPng = useCallback(() => {
    const instance = chartRef.current;
    if (!instance) return;
    const palette = getChartPalette(theme);
    const dataUrl = instance.getDataURL({
      type: "png",
      pixelRatio: 2,
      backgroundColor: palette.surface,
    });
    const safeName = (exportName || "beta-atlas-chart")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${safeName || "beta-atlas-chart"}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [exportName, theme]);

  return (
    <div className={`group relative w-full ${className}`}>
      <div
        ref={containerRef}
        className="w-full"
        style={{ height: typeof height === "number" ? `${height}px` : height }}
      />
      <button
        type="button"
        onClick={handleExportPng}
        aria-label={exportLabel}
        title={exportLabel}
        className="atlas-chart-export absolute right-1.5 top-1.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/90 text-[var(--text-secondary)] backdrop-blur-sm transition-opacity duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
      >
        <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
      </button>
    </div>
  );
}
