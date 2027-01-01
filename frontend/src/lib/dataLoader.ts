import type {
  MetaPayload,
  ScannerAndCorrPayload,
  SectorsRrgPayload,
  SentimentPayload,
  UniversePricesPayload,
} from "./types";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function dataUrl(filename: string): string {
  const clean = filename.replace(/^\/+/, "");
  return `${BASE_PATH}/data/${clean}`;
}

async function fetchJson<T>(filename: string): Promise<T> {
  const res = await fetch(dataUrl(filename), { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to load ${filename}: HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

let cachedUniverse: UniversePricesPayload | null = null;
let inflightUniverse: Promise<UniversePricesPayload> | null = null;

export interface CoreDashboardData {
  meta: MetaPayload;
  sentiment: SentimentPayload;
  sectors: SectorsRrgPayload;
  scannerAndCorr: ScannerAndCorrPayload;
}

export async function loadCoreData(): Promise<CoreDashboardData> {
  const [meta, sentiment, sectors, scannerAndCorr] = await Promise.all([
    fetchJson<MetaPayload>("meta.json"),
    fetchJson<SentimentPayload>("sentiment.json"),
    fetchJson<SectorsRrgPayload>("sectors_rrg.json"),
    fetchJson<ScannerAndCorrPayload>("scanner_and_corr.json"),
  ]);
  return { meta, sentiment, sectors, scannerAndCorr };
}

export async function loadUniversePrices(): Promise<UniversePricesPayload> {
  if (cachedUniverse) return cachedUniverse;
  if (!inflightUniverse) {
    inflightUniverse = fetchJson<UniversePricesPayload>("universe_prices.json")
      .then((payload) => {
        cachedUniverse = payload;
        inflightUniverse = null;
        return payload;
      })
      .catch((err: unknown) => {
        inflightUniverse = null;
        throw err;
      });
  }
  return inflightUniverse;
}
