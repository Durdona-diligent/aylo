export type RecommendedMode = 'keep_price' | 'profit_mode' | 'cash_unlock';

export interface FreezeRiskRequest {
  category: string;
  month: number;
  base_price: number;
  sold_past_14d: number;
  low_sales_days_14d: number;
}

export interface FreezeRiskResult {
  source: 'ml' | 'fallback';
  freezeRiskPct: number | null;
  riskTone: 'green' | 'yellow' | 'red';
  recommendedMode: RecommendedMode;
  note: string;
}

export const OFFLINE_FALLBACK_NOTE = "ML API ulanmagan — kunlar bo'yicha qoida rejimi";

// DEMO conversion rate (UZS -> USD) since Retail_sales.csv prices are in USD.
const DEMO_UZS_PER_USD = 12_800;
const REQUEST_TIMEOUT_MS = 2500;

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

// Cache successful ML responses by payload key so cards don't spam the API.
const responseCache = new Map<string, FreezeRiskResult>();
const inFlightRequests = new Map<string, Promise<FreezeRiskResult>>();

/**
 * Deterministic days-sitting fallback when the FastAPI ML server is unreachable.
 * Matches existing aging boundaries in finance.ts (0-20 green, 21-44 yellow, 45+ red)
 * without importing or modifying finance.ts math.
 */
export function getFallbackFreezeRisk(yotganKun: number): FreezeRiskResult {
  const days = Math.max(0, yotganKun);
  if (days <= 20) {
    return {
      source: 'fallback',
      freezeRiskPct: null,
      riskTone: 'green',
      recommendedMode: 'keep_price',
      note: OFFLINE_FALLBACK_NOTE,
    };
  }
  if (days < 45) {
    return {
      source: 'fallback',
      freezeRiskPct: null,
      riskTone: 'yellow',
      recommendedMode: 'profit_mode',
      note: OFFLINE_FALLBACK_NOTE,
    };
  }
  return {
    source: 'fallback',
    freezeRiskPct: null,
    riskTone: 'red',
    recommendedMode: 'cash_unlock',
    note: OFFLINE_FALLBACK_NOTE,
  };
}

/**
 * Build a DEMO /predict payload from campaign/form inputs.
 * Since campaigns do not yet store 14-day daily POS history, sold_past_14d and
 * low_sales_days_14d are estimated from yotganKun (days sitting in stock).
 */
export function buildFreezeRiskPayload(params: {
  category: string;
  oddiyNarx: number;
  yotganKun: number;
  month?: number;
}): FreezeRiskRequest {
  const days = Math.max(0, Math.round(params.yotganKun));
  const month = params.month ?? new Date().getMonth() + 1;
  const base_price = Math.max(1, Math.round((Math.max(1000, params.oddiyNarx) / DEMO_UZS_PER_USD) * 100) / 100);

  let sold_past_14d: number;
  let low_sales_days_14d: number;

  if (days <= 20) {
    sold_past_14d = Math.round(105 - days * 0.7);
    low_sales_days_14d = Math.min(2, Math.floor(days / 10));
  } else if (days < 45) {
    sold_past_14d = Math.round(86 - (days - 20) * 0.55);
    low_sales_days_14d = Math.min(5, 2 + Math.floor((days - 20) / 8));
  } else {
    sold_past_14d = Math.max(4, Math.round(35 - Math.min(30, days - 45)));
    low_sales_days_14d = Math.min(14, 10 + Math.floor((days - 45) / 10));
  }

  return {
    category: params.category.trim() || 'Clothing',
    month,
    base_price,
    sold_past_14d,
    low_sales_days_14d,
  };
}

function toneFromMode(mode: RecommendedMode): 'green' | 'yellow' | 'red' {
  if (mode === 'keep_price') return 'green';
  if (mode === 'profit_mode') return 'yellow';
  return 'red';
}

function isValidMode(value: unknown): value is RecommendedMode {
  return value === 'keep_price' || value === 'profit_mode' || value === 'cash_unlock';
}

export async function fetchFreezeRisk(params: {
  category: string;
  oddiyNarx: number;
  yotganKun: number;
  month?: number;
}): Promise<FreezeRiskResult> {
  const payload = buildFreezeRiskPayload(params);
  const cacheKey = JSON.stringify(payload);

  const cached = responseCache.get(cacheKey);
  if (cached) return cached;

  const existing = inFlightRequests.get(cacheKey);
  if (existing) return existing;

  const requestPromise = (async (): Promise<FreezeRiskResult> => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        return getFallbackFreezeRisk(params.yotganKun);
      }

      const data = (await response.json()) as {
        freeze_risk_pct?: unknown;
        recommended_mode?: unknown;
        model_note?: unknown;
      };

      const pct = Number(data.freeze_risk_pct);
      if (!Number.isFinite(pct) || !isValidMode(data.recommended_mode)) {
        return getFallbackFreezeRisk(params.yotganKun);
      }

      const clampedPct = Math.round(Math.max(0, Math.min(100, pct)) * 10) / 10;
      const result: FreezeRiskResult = {
        source: 'ml',
        freezeRiskPct: clampedPct,
        riskTone: toneFromMode(data.recommended_mode),
        recommendedMode: data.recommended_mode,
        note:
          typeof data.model_note === 'string' && data.model_note.trim()
            ? data.model_note
            : 'DEMO: Retail_sales.csv 2022->2023 RandomForest, 0.934 Clothing ROC-AUC',
      };

      responseCache.set(cacheKey, result);
      return result;
    } catch {
      return getFallbackFreezeRisk(params.yotganKun);
    } finally {
      window.clearTimeout(timeoutId);
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

export function clearFreezeRiskCache(): void {
  responseCache.clear();
}

export function getRecommendedModeLabel(mode: RecommendedMode): string {
  if (mode === 'keep_price') return 'Narxni saqlash';
  if (mode === 'profit_mode') return 'Foyda rejimi';
  return 'Naqd pul ochish';
}
