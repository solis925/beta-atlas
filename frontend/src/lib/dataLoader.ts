import type {
  MetaPayload,
  ScannerAndCorrPayload,
  SectorsRrgPayload,
  SentimentPayload,
  UniversePricesPayload,
} from "./types";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function dataUrl(filename: string, version?: string): string {
  const clean = filename.replace(/^\/+/, "");
  const suffix = version ? `?v=${encodeURIComponent(version)}` : "";
  return `${BASE_PATH}/data/${clean}${suffix}`;
}

async function fetchJson<T>(
  filename: string,
  options: { cache?: RequestCache; version?: string } = {}
): Promise<T> {
  const res = await fetch(dataUrl(filename, options.version), {
    cache: options.cache ?? "default",
  });
  if (!res.ok) {
    throw new Error(`Failed to load ${filename}: HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

let cachedCore: CoreDashboardData | null = null;
let inflightCore: Promise<CoreDashboardData> | null = null;
let latestDataVersion: string | undefined;
let cachedUniverse: UniversePricesPayload | null = null;
let cachedUniverseVersion: string | undefined;
let inflightUniverse: Promise<UniversePricesPayload> | null = null;

export interface CoreDashboardData {
  meta: MetaPayload;
  sentiment: SentimentPayload;
  sectors: SectorsRrgPayload;
  scannerAndCorr: ScannerAndCorrPayload;
}

export async function loadCoreData(
  options: { forceReload?: boolean } = {}
): Promise<CoreDashboardData> {
  if (options.forceReload) {
    cachedCore = null;
    inflightCore = null;
  }
  if (cachedCore) return cachedCore;
  if (!inflightCore) {
    inflightCore = (async () => {
      // Only tiny meta.json bypasses HTTP cache; heavy payloads use versioned cache-busting
      const meta = await fetchJson<MetaPayload>("meta.json", { cache: "no-store" });
      const ver = meta.generated_at_utc || undefined;
      latestDataVersion = ver;
      const [sentiment, sectors, scannerAndCorr] = await Promise.all([
        fetchJson<SentimentPayload>("sentiment.json", { version: ver, cache: "default" }),
        fetchJson<SectorsRrgPayload>("sectors_rrg.json", { version: ver, cache: "default" }),
        fetchJson<ScannerAndCorrPayload>("scanner_and_corr.json", { version: ver, cache: "default" }),
      ]);
      const data: CoreDashboardData = { meta, sentiment, sectors, scannerAndCorr };
      cachedCore = data;
      inflightCore = null;
      return data;
    })().catch((err: unknown) => {
      inflightCore = null;
      throw err;
    });
  }
  return inflightCore;
}

export async function loadUniversePrices(
  options: { forceReload?: boolean; version?: string } = {}
): Promise<UniversePricesPayload> {
  const ver = options.version ?? latestDataVersion;
  if (options.forceReload || (ver && cachedUniverseVersion && ver !== cachedUniverseVersion)) {
    cachedUniverse = null;
    inflightUniverse = null;
  }
  if (cachedUniverse) return cachedUniverse;
  if (!inflightUniverse) {
    inflightUniverse = fetchJson<UniversePricesPayload>("universe_prices.json", {
      version: ver,
      cache: ver ? "default" : "no-store",
    })
      .then((payload) => {
        cachedUniverse = payload;
        cachedUniverseVersion = ver;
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

export function clearDataLoaderCache(): void {
  cachedCore = null;
  inflightCore = null;
  cachedUniverse = null;
  cachedUniverseVersion = undefined;
  inflightUniverse = null;
}
