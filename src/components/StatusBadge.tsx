import React, { useEffect, useState } from 'react';
import { Clock, Flame, ShieldCheck, Snowflake, TrendingUp } from 'lucide-react';
import type { DealMode, ReservationStatus } from '../types/aylo';
import { getHealthMeta } from '../utils/finance';
import {
  fetchFreezeRisk,
  getFallbackFreezeRisk,
  getRecommendedModeLabel,
  type FreezeRiskResult,
} from '../services/freezeRiskApi';

interface HealthBadgeProps {
  yotganKun: number;
  compact?: boolean;
}

export const HealthBadge: React.FC<HealthBadgeProps> = ({ yotganKun, compact = false }) => {
  const meta = getHealthMeta(yotganKun);

  if (meta.status === 'fast') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
        <TrendingUp className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? meta.shortLabel : meta.badgeText}</span>
      </span>
    );
  }

  if (meta.status === 'slow') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? meta.shortLabel : meta.badgeText}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
      <Snowflake className="h-3.5 w-3.5 shrink-0" />
      <span>{compact ? meta.shortLabel : meta.badgeText}</span>
    </span>
  );
};

export const ModeBadge: React.FC<{ mode: DealMode }> = ({ mode }) => {
  if (mode === 'foyda') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
        <ShieldCheck className="h-3 w-3" />
        Foyda rejimi
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
      <Flame className="h-3 w-3" />
      Naqd pul ochish
    </span>
  );
};

export const ReservationStatusBadge: React.FC<{ status: ReservationStatus }> = ({ status }) => {
  if (status === 'sotildi') {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
        Sotildi
      </span>
    );
  }
  if (status === 'kelmadi') {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
        Kelmadi
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
      Kutilmoqda
    </span>
  );
};

interface FreezeRiskBadgeProps {
  category: string;
  oddiyNarx: number;
  yotganKun: number;
  compact?: boolean;
  debounceMs?: number;
}

/**
 * Live "Muzlash xavfi" badge connected to FastAPI POST /predict.
 * Gracefully falls back to deterministic days-sitting rules if the API is unreachable.
 */
export const FreezeRiskBadge: React.FC<FreezeRiskBadgeProps> = ({
  category,
  oddiyNarx,
  yotganKun,
  compact = false,
  debounceMs = 0,
}) => {
  const [result, setResult] = useState<FreezeRiskResult>(() => getFallbackFreezeRisk(yotganKun));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setResult(getFallbackFreezeRisk(yotganKun));

    const timer = window.setTimeout(() => {
      void fetchFreezeRisk({ category, oddiyNarx, yotganKun }).then((next) => {
        if (cancelled) return;
        setResult(next);
        setLoading(false);
      });
    }, debounceMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [category, oddiyNarx, yotganKun, debounceMs]);

  const toneStyles =
    result.riskTone === 'green'
      ? {
          container: 'border-emerald-200 bg-emerald-50/70',
          dot: 'bg-[#10B981]',
          pill: 'border-emerald-200 bg-white text-emerald-700',
          label: 'Past xavf',
        }
      : result.riskTone === 'yellow'
      ? {
          container: 'border-amber-200 bg-amber-50/70',
          dot: 'bg-[#F59E0B]',
          pill: 'border-amber-200 bg-white text-amber-800',
          label: 'O‘rta xavf',
        }
      : {
          container: 'border-red-200 bg-red-50/70',
          dot: 'bg-[#EF4444]',
          pill: 'border-red-200 bg-white text-red-700',
          label: 'Yuqori xavf',
        };

  const pillText =
    result.source === 'ml' && result.freezeRiskPct !== null
      ? `Baho ${result.freezeRiskPct.toFixed(1)}/100 • ${getRecommendedModeLabel(result.recommendedMode)}`
      : `${toneStyles.label} (${yotganKun} kun)`;

  if (compact) {
    return (
      <div className="space-y-1">
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 ${toneStyles.container}`}
          title={result.note}
        >
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${toneStyles.dot}`} />
            <span className="text-[11px] font-semibold text-slate-700">Muzlash xavfi bahosi</span>
          </div>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tabular-nums ${toneStyles.pill}`}
          >
            {loading ? '...' : pillText}
          </span>
        </div>
        {!loading && result.source === 'fallback' && (
          <p className="px-1 text-[10px] font-medium text-slate-500">{result.note}</p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 transition ${toneStyles.container}`}
      title={result.note}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${toneStyles.dot}`} />
          <span className="text-xs font-semibold tracking-wide text-slate-800">
            Muzlash xavfi bahosi
          </span>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${toneStyles.pill}`}
        >
          {loading ? 'Yuklanmoqda...' : pillText}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="truncate">{result.note}</span>
      </div>
      {!loading && result.source === 'ml' && (
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          Bu model bahosi (0–100), kalibrlangan ehtimollik emas. DEMO model tashqi ma'lumotda
          o‘qitilgan va mahalliy do‘kon ma'lumotida hali tekshirilmagan.
        </p>
      )}
    </div>
  );
};
