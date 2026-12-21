import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, BrainCircuit, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { useAylo } from '../context/AyloContext';
import { calcFrozenCash, formatSom } from '../utils/finance';
import {
  buildRecommendation,
  buildRiskReasons,
  calcPortfolioTotals,
  RISK_LABEL,
  riskToneFromDays,
  type RiskTone,
} from '../utils/aiAnalysis';
import {
  fetchFreezeRisk,
  getFallbackFreezeRisk,
  type FreezeRiskResult,
} from '../services/freezeRiskApi';
import type { Campaign } from '../types/aylo';

const TONE_STYLES: Record<RiskTone, { card: string; pill: string; dot: string }> = {
  green: {
    card: 'border-emerald-200',
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-[#10B981]',
  },
  yellow: {
    card: 'border-amber-200',
    pill: 'bg-amber-50 text-amber-800 ring-amber-200',
    dot: 'bg-[#F59E0B]',
  },
  red: {
    card: 'border-red-200',
    pill: 'bg-red-50 text-red-700 ring-red-200',
    dot: 'bg-[#EF4444]',
  },
};

/** Har bir tovar uchun model bahosini oladi; API yo'q bo'lsa kunlar bo'yicha qoidaga qaytadi. */
function useRiskResults(campaigns: Campaign[]) {
  const key = campaigns.map((c) => `${c.id}:${c.category}:${c.oddiyNarx}:${c.yotganKun}`).join('|');
  const [results, setResults] = useState<Record<string, FreezeRiskResult>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setResults(
      Object.fromEntries(campaigns.map((c) => [c.id, getFallbackFreezeRisk(c.yotganKun)]))
    );
    void Promise.all(
      campaigns.map(async (c) => {
        const r = await fetchFreezeRisk({
          category: c.category || c.name,
          oddiyNarx: c.oddiyNarx,
          yotganKun: c.yotganKun,
        });
        return [c.id, r] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      setResults(Object.fromEntries(entries));
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { results, loading };
}

export const AiAnalysisPage: React.FC = () => {
  const { store, openCreateWithCampaign } = useAylo();
  const { results, loading } = useRiskResults(store.campaigns);
  const totals = useMemo(() => calcPortfolioTotals(store.campaigns), [store.campaigns]);

  const rows = useMemo(() => {
    return store.campaigns
      .map((c) => {
        const result = results[c.id] ?? getFallbackFreezeRisk(c.yotganKun);
        // Model ishlamasa — kunlar bo'yicha qoida; ishlasa — model tavsiyasi
        const tone: RiskTone = result.source === 'ml' ? result.riskTone : riskToneFromDays(c.yotganKun);
        return {
          campaign: c,
          result,
          tone,
          frozen: calcFrozenCash(c.qoldiqSoni, c.tannarx),
          reasons: buildRiskReasons(c, store.reservations, totals),
          recommendation: buildRecommendation(c, tone),
        };
      })
      .sort((a, b) => {
        const order: Record<RiskTone, number> = { red: 0, yellow: 1, green: 2 };
        if (order[a.tone] !== order[b.tone]) return order[a.tone] - order[b.tone];
        return b.frozen - a.frozen;
      });
  }, [store.campaigns, store.reservations, results, totals]);

  const summary = (['red', 'yellow', 'green'] as RiskTone[]).map((tone) => {
    const items = rows.filter((r) => r.tone === tone);
    return {
      tone,
      count: items.length,
      frozen: items.reduce((s, r) => s + r.frozen, 0),
    };
  });

  const usingModel = rows.some((r) => r.result.source === 'ml');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-[#0F172A]">
              <BrainCircuit className="h-4.5 w-4.5" />
            </span>
            <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
              AI tahlil
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Har bir tovar uchun muzlash xavfi, sabablari va tavsiya etiladigan keyingi qadam
          </p>
        </div>
      </div>

      {/* Halol belgilash */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-xs">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <div className="space-y-1">
          <p className="font-semibold text-[#0F172A]">
            {usingModel
              ? 'Muzlash xavfi bahosi — DEMO model natijasi'
              : 'Model ulanmagan: xavf omborda yotgan kunlar bo‘yicha qoida asosida baholandi'}
          </p>
          <p>
            Baho 0–100 oralig‘idagi model ko‘rsatkichi bo‘lib, kalibrlangan ehtimollik emas. DEMO
            model Retail_sales.csv (tashqi ma'lumot, USD) asosida o‘qitilgan; mahalliy do‘kon
            ma'lumotida tekshirilmagan. 14 kunlik sotuv tezligi hozircha omborda yotgan kundan
            taxminan olinadi, haqiqiy kassa tarixi ulanmagan.
          </p>
          <p>
            Moliyaviy hisob-kitoblar (muzlagan mablag‘, minimal narx) modeldan emas, qat'iy
            formulalardan olinadi.
          </p>
        </div>
      </div>

      {/* Xulosa */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {summary.map((item) => (
          <div
            key={item.tone}
            className={`rounded-2xl border bg-white p-4 shadow-xs ${TONE_STYLES[item.tone].card}`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span className={`h-2 w-2 rounded-full ${TONE_STYLES[item.tone].dot}`} />
              {RISK_LABEL[item.tone]}
            </div>
            <p className="mt-2 text-xl font-extrabold text-[#0F172A] tabular-nums">
              {item.count} ta tovar
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              Muzlagan mablag‘: {formatSom(item.frozen)}
            </p>
          </div>
        ))}
      </section>

      {loading && (
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Model bahosi yuklanmoqda...
        </p>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Tahlil qilish uchun tovar yo‘q. Avval «Aksiya yaratish» bo‘limida tovar qo‘shing.
        </div>
      ) : (
        <section className="space-y-4">
          {rows.map(({ campaign: c, result, tone, frozen, reasons, recommendation }) => (
            <article
              key={c.id}
              className={`rounded-2xl border bg-white p-5 shadow-xs ${TONE_STYLES[tone].card}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">{c.name}</h2>
                  <p className="text-xs text-slate-500">
                    {c.shopName} • {c.location}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${TONE_STYLES[tone].pill}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${TONE_STYLES[tone].dot}`} />
                    {RISK_LABEL[tone]}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 tabular-nums">
                    {result.source === 'ml' && result.freezeRiskPct !== null
                      ? `Muzlash xavfi bahosi: ${result.freezeRiskPct.toFixed(1)}/100`
                      : 'Qoida asosida (model bahosi yo‘q)'}
                  </span>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-slate-500">Omborda yotgan</dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums">{c.yotganKun} kun</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Qoldiq</dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums">{c.qoldiqSoni} dona</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Tannarx (birlik)</dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums">{formatSom(c.tannarx)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Muzlagan mablag‘</dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums">{formatSom(frozen)}</dd>
                </div>
              </dl>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Nima uchun?
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                    {reasons.map((reason, i) => (
                      <li key={i} className="flex items-start gap-2">
                        {reason.kind === 'warn' ? (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                        ) : reason.kind === 'ok' ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                        ) : (
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        )}
                        <span>{reason.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Tavsiya
                  </h3>
                  <p className="mt-1.5 text-sm font-bold text-[#0F172A]">{recommendation.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {recommendation.detail}
                  </p>
                  {recommendation.action !== 'keep' && (
                    <button
                      type="button"
                      onClick={() => openCreateWithCampaign(c.id)}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1E293B]"
                    >
                      Aksiya sozlash
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
};
