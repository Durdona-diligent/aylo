import React from 'react';
import { Clock, Flame, ShieldCheck, Snowflake, TrendingUp } from 'lucide-react';
import type { DealMode, ReservationStatus } from '../types/aylo';
import { getHealthMeta } from '../utils/finance';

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

/**
 * Clean empty badge placeholder reserved for the upcoming Python ML API.
 */
export const FreezeRiskPlaceholder: React.FC = () => {
  return (
    <div
      className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 px-3.5 py-2.5"
      title="Keyingi bosqichda Python ML API bilan ulanadi"
    >
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-slate-300" />
        <span className="text-xs font-semibold tracking-wide text-slate-700">Muzlash xavfi</span>
      </div>
      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
        —
      </span>
    </div>
  );
};
