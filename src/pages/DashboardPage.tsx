import React, { useState } from 'react';
import {
  ArrowRight,
  Banknote,
  BrainCircuit,
  Check,
  MegaphoneOff,
  Pencil,
  Snowflake,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAylo } from '../context/AyloContext';
import {
  calcDashboardKPIs,
  calcFrozenCash,
  calcGoalProgressPct,
  formatSignedSom,
  formatSom,
} from '../utils/finance';
import { HealthBadge } from '../components/StatusBadge';
import { getTopRecommendation, RISK_LABEL } from '../utils/aiAnalysis';
import { ScenarioChart } from '../components/ScenarioChart';

export const DashboardPage: React.FC = () => {
  const { store, setCashGoal, openCreateWithCampaign, setActiveTab } = useAylo();
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(store.cashGoal.toString());

  const kpis = calcDashboardKPIs(store.campaigns, store.reservations);
  const goalPct = calcGoalProgressPct(kpis.qaytganNaqd, store.cashGoal);
  const remainingGoal = Math.max(0, store.cashGoal - kpis.qaytganNaqd);

  const handleOpenEdit = () => {
    setGoalInput(store.cashGoal.toString());
    setEditingGoal(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(goalInput.replace(/\s+/g, ''));
    if (!Number.isFinite(numeric) || numeric < 100_000) return;
    setCashGoal(numeric);
    setEditingGoal(false);
  };

  const topRec = getTopRecommendation(store.campaigns);

  const sortedCampaigns = [...store.campaigns].sort((a, b) => b.yotganKun - a.yotganKun);

  return (
    <div className="space-y-6">
      {/* Header + Cash Goal Hero Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
                <Target className="h-4.5 w-4.5" />
              </span>
              <h1 className="text-lg font-bold text-[#0F172A] sm:text-xl">Kassa maqsadi</h1>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
              Ijara va yangi yuk uchun kerak
            </p>
          </div>

          {!editingGoal ? (
            <button
              type="button"
              onClick={handleOpenEdit}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
            >
              <Pencil className="h-3.5 w-3.5" />
              Maqsadni o'zgartirish
            </button>
          ) : (
            <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
              <input
                type="number"
                min={100000}
                step={100000}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="w-40 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#0F172A] tabular-nums focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/10"
                autoFocus
              />
              <button
                type="submit"
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-[#0F172A] text-white transition hover:bg-[#1E293B]"
                aria-label="Saqlash"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingGoal(false)}
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50"
                aria-label="Bekor qilish"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-2xl font-extrabold tracking-tight text-[#0F172A] tabular-nums sm:text-3xl">
              {formatSom(kpis.qaytganNaqd)}
              <span className="ml-2 text-sm font-medium text-slate-400">
                / {formatSom(store.cashGoal)}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {remainingGoal > 0 ? (
                <>
                  Maqsadgacha yana{' '}
                  <span className="font-semibold text-[#0F172A] tabular-nums">
                    {formatSom(remainingGoal)}
                  </span>{' '}
                  qoldi
                </>
              ) : (
                <span className="font-semibold text-emerald-700">
                  Tabriklaymiz! Kassa maqsadi to'liq bajarildi.
                </span>
              )}
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700 tabular-nums">
            {goalPct}%
          </span>
        </div>

        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#10B981] transition-all duration-500"
            style={{ width: `${goalPct}%` }}
          />
        </div>

        {kpis.pendingCount > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-amber-50/60 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-amber-900">
              Do'kon kassasida <strong className="tabular-nums">{kpis.pendingCount} ta</strong>{' '}
              kutilayotgan band kodi bor (#7314 va boshqalar).
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('codes')}
              className="inline-flex items-center gap-1 font-bold text-[#0F172A] hover:text-emerald-700"
            >
              Kodlarni tasdiqlash
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* AYLO tavsiyasi: faqat haqiqiy tovar yozuvlaridan */}
      <section
        className={`rounded-2xl border p-5 shadow-xs ${
          topRec?.tone === 'red'
            ? 'border-red-200 bg-red-50/50'
            : topRec
            ? 'border-amber-200 bg-amber-50/50'
            : 'border-emerald-200 bg-emerald-50/50'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F172A] ring-1 ring-slate-200">
              <BrainCircuit className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                AYLO tavsiyasi
                {topRec && (
                  <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold normal-case text-slate-700 ring-1 ring-slate-200">
                    {RISK_LABEL[topRec.tone]}
                  </span>
                )}
              </p>
              {topRec ? (
                <>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A]">{topRec.sentence}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Muzlagan mablag‘: {formatSom(topRec.frozenCash)}. {topRec.recommendation.detail}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Omborda yotgan kunlar bo‘yicha qoida asosida. Batafsil sabablar «AI tahlil»
                    sahifasida.
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm font-semibold text-emerald-800">
                  Hozircha shoshilinch tavsiya yo‘q: qoldig‘i bor tovarlar tez aylanyapti.
                </p>
              )}
            </div>
          </div>
          {topRec && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openCreateWithCampaign(topRec.campaign.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1E293B]"
              >
                Aksiya sozlash
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ai')}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
              >
                AI tahlil
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4 Sharp KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Muzlagan pul
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#EF4444]">
              <Snowflake className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 text-xl font-extrabold tracking-tight text-[#0F172A] tabular-nums sm:text-2xl">
            {formatSom(kpis.muzlaganPul)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            <span className="font-semibold text-slate-700 tabular-nums">{kpis.totalUnitsLeft}</span>{' '}
            dona qoldiq •{' '}
            <span className="font-semibold text-red-600 tabular-nums">
              {kpis.frozenItemsCount} ta
            </span>{' '}
            muzlagan tovar
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Kassaga qaytgan naqd pul
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
              <Banknote className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 text-xl font-extrabold tracking-tight text-emerald-700 tabular-nums sm:text-2xl">
            {formatSom(kpis.qaytganNaqd)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Tasdiqlangan sotuvlar:{' '}
            <span className="font-semibold text-slate-700 tabular-nums">{kpis.soldCount} ta</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Yalpi foyda
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
              <TrendingUp className="h-4.5 w-4.5" />
            </span>
          </div>
          <p
            className={`mt-3 text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl ${
              kpis.yalpiFoyda < 0 ? 'text-red-600' : 'text-[#0F172A]'
            }`}
          >
            {formatSignedSom(kpis.yalpiFoyda)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Sotuv tushumi − tannarx
            {kpis.yalpiMarjaPct !== null && (
              <>
                {' '}
                • marja{' '}
                <span className="font-semibold text-slate-700 tabular-nums">
                  {kpis.yalpiMarjaPct}%
                </span>
              </>
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Ijara, soliq va boshqa xarajatlar ayirilmagan
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Oldindan reklama xarajati
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#0F172A]">
              <MegaphoneOff className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 text-xl font-extrabold tracking-tight text-[#0F172A] tabular-nums sm:text-2xl">
            {formatSom(kpis.reklamaXarajati)}
          </p>
          <p className="mt-1.5 text-xs text-emerald-700 font-medium">
            Targetga oldindan pul tikilmaydi
          </p>
        </div>
      </section>

      {/* Comparison Bar Chart */}
      <ScenarioChart />

      {/* Product Health Table (Desktop) / Cards (Mobile) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">Tovarlar holati</h2>
            <p className="text-xs text-slate-500">
              Omborda yotgan kuniga qarab avtomatik tavsiya beriladi
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className="inline-flex items-center gap-1.5 self-start rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1E293B]"
          >
            Yangi aksiya yaratish
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-6 py-3">Tovar</th>
                <th className="px-4 py-3 text-right">Yotgan kun</th>
                <th className="px-4 py-3 text-right">Qoldiq</th>
                <th className="px-4 py-3 text-right">Tannarx</th>
                <th className="px-4 py-3 text-right">Muzlagan pul</th>
                <th className="px-4 py-3">Holati</th>
                <th className="px-6 py-3 text-right">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedCampaigns.map((item) => {
                const frozen = calcFrozenCash(item.qoldiqSoni, item.tannarx);
                return (
                  <tr key={item.id} className="transition hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-[#0F172A]">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.shopName} • {item.location}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-right font-semibold text-slate-700 tabular-nums">
                      {item.yotganKun} kun
                    </td>
                    <td className="px-4 py-4 text-right font-semibold text-slate-700 tabular-nums">
                      {item.qoldiqSoni} dona
                    </td>
                    <td className="px-4 py-4 text-right text-slate-600 tabular-nums">
                      {formatSom(item.tannarx)}
                    </td>
                    <td className="px-4 py-4 text-right font-bold text-[#0F172A] tabular-nums">
                      {formatSom(frozen)}
                    </td>
                    <td className="px-4 py-4">
                      <HealthBadge yotganKun={item.yotganKun} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCreateWithCampaign(item.id)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#0F172A] hover:bg-slate-50"
                      >
                        Sozlash
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {sortedCampaigns.map((item) => {
            const frozen = calcFrozenCash(item.qoldiqSoni, item.tannarx);
            return (
              <div key={item.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#0F172A]">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.shopName} • {item.location}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700 tabular-nums">
                    {item.yotganKun} kun
                  </span>
                </div>

                <HealthBadge yotganKun={item.yotganKun} />

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                  <div>
                    <p className="text-slate-500">Qoldiq</p>
                    <p className="font-bold text-[#0F172A] tabular-nums">{item.qoldiqSoni} dona</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Tannarx</p>
                    <p className="font-semibold text-slate-700 tabular-nums">
                      {formatSom(item.tannarx)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500">Muzlagan</p>
                    <p className="font-bold text-[#0F172A] tabular-nums">{formatSom(frozen)}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openCreateWithCampaign(item.id)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
                >
                  Aksiya sozlash
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
