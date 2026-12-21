import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Flame,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  ArrowRight,
  X,
} from 'lucide-react';
import { useAylo } from '../context/AyloContext';
import type { DealMode, DiscountTier } from '../types/aylo';
import {
  calcDealProjection,
  calcDiscountPct,
  calcFrozenCash,
  calcGrossMarginPct,
  calcMarkupPct,
  calcLiquidationLoss,
  sortTiers,
  DEFAULT_MIN_MARGIN_PCT,
  formatSignedSom,
  formatSom,
  validateDealTiers,
} from '../utils/finance';
import { FreezeRiskBadge, HealthBadge } from '../components/StatusBadge';

const DEFAULT_NEW_TIERS: DiscountTier[] = [
  { minBuyers: 5, price: 220_000 },
  { minBuyers: 10, price: 195_000 },
  { minBuyers: 15, price: 192_000 },
];

export const CreateDealPage: React.FC = () => {
  const {
    store,
    selectedCampaignIdForCreate,
    clearCreateSelection,
    saveCampaign,
    setActiveTab,
  } = useAylo();

  const [selectedId, setSelectedId] = useState<string>('qishki-kurtka');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Ustki kiyim');
  const [location, setLocation] = useState('Xonqa');
  const [shopName, setShopName] = useState('Xonqa Style');
  const [tannarx, setTannarx] = useState(160_000);
  const [oddiyNarx, setOddiyNarx] = useState(300_000);
  const [qoldiqSoni, setQoldiqSoni] = useState(30);
  const [yotganKun, setYotganKun] = useState(45);
  const [minMarginPct, setMinMarginPct] = useState(useAylo().store.settings?.minMarkup ?? DEFAULT_MIN_MARGIN_PCT);
  const [mode, setMode] = useState<DealMode>('foyda');
  const [tiers, setTiers] = useState<DiscountTier[]>(DEFAULT_NEW_TIERS);
  const [isActive, setIsActive] = useState(true);
  const [showLossConfirm, setShowLossConfirm] = useState(false);
  const [lossAcknowledged, setLossAcknowledged] = useState(false);

  const loadCampaignIntoForm = (campaignId: string) => {
    setSelectedId(campaignId);
    if (campaignId === 'new') {
      setName('');
      setCategory('Ustki kiyim');
      setLocation('Urganch');
      setShopName('Urganch Moda');
      setTannarx(160_000);
      setOddiyNarx(300_000);
      setQoldiqSoni(20);
      setYotganKun(45);
      setMinMarginPct(store.settings?.minMarkup ?? DEFAULT_MIN_MARGIN_PCT);
      setMode('foyda');
      setTiers([
        { minBuyers: 5, price: 240_000 },
        { minBuyers: 10, price: 215_000 },
        { minBuyers: 15, price: 195_000 },
      ]);
      setIsActive(true);
      return;
    }
    const found = store.campaigns.find((c) => c.id === campaignId);
    if (!found) return;
    setName(found.name);
    setCategory(found.category);
    setLocation(found.location);
    setShopName(found.shopName);
    setTannarx(found.tannarx);
    setOddiyNarx(found.oddiyNarx);
    setQoldiqSoni(found.qoldiqSoni);
    setYotganKun(found.yotganKun);
    setMinMarginPct(found.minMarginPct);
    setMode(found.mode);
    setTiers(found.tiers.map((t) => ({ ...t })));
    setIsActive(true);
  };

  // Sync if user navigated here via "Sozlash" from Dashboard
  useEffect(() => {
    if (selectedCampaignIdForCreate) {
      loadCampaignIntoForm(selectedCampaignIdForCreate);
      clearCreateSelection();
    } else if (!name && store.campaigns.length > 0 && selectedId !== 'new') {
      const initial =
        store.campaigns.find((c) => c.id === selectedId) ?? store.campaigns[0];
      loadCampaignIntoForm(initial.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCampaignIdForCreate]);

  const validation = useMemo(
    () =>
      validateDealTiers({
        tannarx,
        oddiyNarx,
        yotganKun,
        minMarginPct,
        mode,
        tiers,
      }),
    [tannarx, oddiyNarx, yotganKun, minMarginPct, mode, tiers]
  );

  const projection = useMemo(
    () => calcDealProjection({ tannarx, qoldiqSoni, tiers }),
    [tannarx, qoldiqSoni, tiers]
  );

  const liquidation = useMemo(
    () => calcLiquidationLoss({ tannarx, qoldiqSoni, tiers }),
    [tannarx, qoldiqSoni, tiers]
  );

  const topTier = useMemo(() => {
    const valid = sortTiers(tiers).filter((t) => t.minBuyers > 0 && t.price > 0);
    return valid.length ? valid[valid.length - 1] : null;
  }, [tiers]);
  const topPricePerUnitProfit = topTier ? topTier.price - tannarx : 0;

  const frozenTotal = calcFrozenCash(qoldiqSoni, tannarx);
  const currentFloor =
    mode === 'foyda' ? validation.profitFloor : validation.cashRescueFloor;

  const handleTierChange = (index: number, field: keyof DiscountTier, raw: string) => {
    const value = Math.max(0, Number(raw) || 0);
    setTiers((prev) =>
      prev.map((tier, idx) => (idx === index ? { ...tier, [field]: value } : tier))
    );
  };

  const handleAddTier = () => {
    const last = tiers[tiers.length - 1];
    const nextMin = last ? last.minBuyers + 5 : 5;
    const nextPrice = last
      ? Math.max(currentFloor, last.price - 15_000)
      : Math.max(currentFloor, Math.round(oddiyNarx * 0.8));
    setTiers((prev) => [...prev, { minBuyers: nextMin, price: nextPrice }]);
  };

  const handleRemoveTier = (index: number) => {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validation.hasBlockingErrors || !name.trim()) return;

    // Zarar bilan sotish jimgina ruxsat etilmaydi: avval aniq tasdiq so'raladi.
    if (liquidation.hasLoss) {
      setLossAcknowledged(false);
      setShowLossConfirm(true);
      return;
    }
    persistCampaign();
  };

  const persistCampaign = () => {
    setShowLossConfirm(false);
    saveCampaign({
      existingId: selectedId !== 'new' ? selectedId : undefined,
      name,
      category,
      location,
      shopName,
      tannarx,
      oddiyNarx,
      qoldiqSoni,
      yotganKun,
      minMarginPct,
      mode,
      tiers,
      isActive,
    });
    setActiveTab('group');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            Aksiya yaratish va Foyda himoyasi
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Minimal foyda chegarasi zarar bilan sotishdan avtomatik himoya qiladi
          </p>
        </div>
        <HealthBadge yotganKun={yotganKun} />
      </div>

      {/* Fast-moving item yellow caution */}
      {validation.isFastMovingWarning && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
          <div className="text-sm">
            <p className="font-bold">Bu tovar yaxshi sotilyapti — odatda chegirma shart emas!</p>
            <p className="mt-0.5 text-xs text-amber-800">
              Omborda atigi {yotganKun} kun yotgan tovarlar odatda oddiy narxda ham tez ketadi.
              Chegirma faqat foyda marjangizni kamaytirishi mumkin.
            </p>
          </div>
        </div>
      )}

      {/* Cash rescue mode amber notice */}
      {mode === 'naqd' && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <Flame className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
          <div className="text-sm">
            <p className="font-bold">Eski zaxiradan naqd pul qutqarish rejimi</p>
            <p className="mt-0.5 text-xs text-amber-800">
              {validation.isCashModeBlockedByAge
                ? `Eslatma: bu tovar ${yotganKun} kun yotgan. Naqd pul ochish rejimi odatda 45+ kunlik muzlagan tovarlar uchun tavsiya etiladi.`
                : `45+ kunlik muzlagan tovar uchun narxni tannarxning 95% qismigacha (${formatSom(
                    validation.cashRescueFloor
                  )}) tushirishga ruxsat beriladi.`}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Form */}
        <div className="space-y-5 lg:col-span-7">
          {/* Item Selector & Basics */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                1. Tovar ma'lumotlari
              </h2>
              <button
                type="button"
                onClick={() => loadCampaignIntoForm('new')}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Yangi tovar
              </button>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-600">
                Mavjud tovarni tanlang
              </label>
              <select
                value={selectedId}
                onChange={(e) => loadCampaignIntoForm(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F172A] focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/10"
              >
                {store.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.qoldiqSoni} dona • {c.yotganKun} kun ({c.location})
                  </option>
                ))}
                <option value="new">+ Yangi tovar yaratish...</option>
              </select>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600">Tovar nomi</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masalan: Qishki Kurtka"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/10"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Do'kon / Hudud
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Xonqa Style"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                  />
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                  >
                    <option value="Xonqa">Xonqa</option>
                    <option value="Urganch">Urganch</option>
                    <option value="Xiva">Xiva</option>
                    <option value="Shovot">Shovot</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">Kategoriya</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ustki kiyim"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Tannarx (so'm)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={tannarx}
                  onChange={(e) => setTannarx(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Oddiy narx (so'm)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={oddiyNarx}
                  onChange={(e) => setOddiyNarx(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Qoldiq soni (dona)
                </label>
                <input
                  type="number"
                  min={1}
                  value={qoldiqSoni}
                  onChange={(e) => setQoldiqSoni(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Omborda yotgan kun
                </label>
                <input
                  type="number"
                  min={0}
                  value={yotganKun}
                  onChange={(e) => setYotganKun(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                />
              </div>
            </div>

            {oddiyNarx > 0 && oddiyNarx < tannarx && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                Oddiy narx tannarxdan ({formatSom(tannarx)}) kam bo'lmasligi kerak.
              </p>
            )}
          </div>

          {/* Mode Toggle & Profit Floor */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              2. Narx rejimi va Foyda himoyasi
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('foyda')}
                className={`rounded-xl border p-4 text-left transition ${
                  mode === 'foyda'
                    ? 'border-[#10B981] bg-emerald-50/70 ring-2 ring-[#10B981]/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className={`h-4.5 w-4.5 ${
                      mode === 'foyda' ? 'text-[#10B981]' : 'text-slate-400'
                    }`}
                  />
                  <span className="text-sm font-bold text-[#0F172A]">Foyda rejimi</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  Minimal narx:{' '}
                  <span className="font-bold text-[#0F172A] tabular-nums">
                    {formatSom(validation.profitFloor)}
                  </span>{' '}
                  (+{minMarginPct}%)
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('naqd')}
                className={`rounded-xl border p-4 text-left transition ${
                  mode === 'naqd'
                    ? 'border-[#F59E0B] bg-amber-50/70 ring-2 ring-[#F59E0B]/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Flame
                    className={`h-4.5 w-4.5 ${
                      mode === 'naqd' ? 'text-[#F59E0B]' : 'text-slate-400'
                    }`}
                  />
                  <span className="text-sm font-bold text-[#0F172A]">
                    Naqd pul ochish rejimi
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  45+ kunlik tovar uchun min:{' '}
                  <span className="font-bold text-[#0F172A] tabular-nums">
                    {formatSom(validation.cashRescueFloor)}
                  </span>{' '}
                  (95%)
                </p>
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Minimal ustama foizi (tannarxga nisbatan)
                </label>
                <p className="text-[11px] text-slate-500">
                  Foyda rejimida narx bundan pastga tusha olmaydi
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={minMarginPct}
                  onChange={(e) =>
                    setMinMarginPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="w-20 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-right text-sm font-bold tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                />
                <span className="text-sm font-bold text-slate-600">%</span>
              </div>
            </div>
          </div>

          {/* Group Discount Tiers */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                3. Guruh chegirma bosqichlari
              </h2>
              <button
                type="button"
                onClick={handleAddTier}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Bosqich qo'shish
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {tiers.map((tier, index) => {
                const tierVal = validation.tierResults[index];
                const hasError = Boolean(tierVal?.errorMessage);
                const hasCaution = Boolean(tierVal?.cautionMessage) && !hasError;
                const discountPct = calcDiscountPct(tier.price, oddiyNarx);

                return (
                  <div
                    key={index}
                    className={`rounded-xl border p-3.5 transition ${
                      hasError
                        ? 'border-red-300 bg-red-50/60'
                        : hasCaution
                        ? 'border-amber-300 bg-amber-50/50'
                        : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="w-28">
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Xaridor soni (+)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={tier.minBuyers}
                          onChange={(e) =>
                            handleTierChange(index, 'minBuyers', e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                        />
                      </div>

                      <div className="min-w-36 flex-1">
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Guruh narxi (so'm)
                        </label>
                        <input
                          type="number"
                          min={1000}
                          step={1000}
                          value={tier.price}
                          onChange={(e) => handleTierChange(index, 'price', e.target.value)}
                          className={`mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums focus:outline-none ${
                            hasError
                              ? 'border-red-400 text-red-700'
                              : 'border-slate-300 text-[#0F172A] focus:border-[#0F172A]'
                          }`}
                        />
                      </div>

                      <div className="flex items-center gap-2 pb-1">
                        <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 tabular-nums">
                          -{discountPct}%
                        </span>
                        <span
                          title="Ustama foizi: (narx − tannarx) / tannarx"
                          className={`rounded-lg px-2 py-1 text-xs font-bold tabular-nums ${
                            tierVal.marginPct < 0
                              ? 'bg-red-100 text-red-700'
                              : tierVal.marginPct < minMarginPct
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {tierVal.marginPct >= 0 ? '+' : ''}
                          {tierVal.marginPct}% ustama
                        </span>
                        {tiers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTier(index)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            aria-label="O'chirish"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {hasError && (
                      <div className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-red-700">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>{tierVal.errorMessage}</span>
                      </div>
                    )}

                    {hasCaution && (
                      <div className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-amber-800">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                        <span>{tierVal.cautionMessage}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Live Preview Panel */}
        <div className="space-y-4 lg:col-span-5">
          <div className="sticky top-22 space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F172A]">Jonli prognoz</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {mode === 'foyda' ? 'Foyda rejimi' : 'Naqd pul ochish'}
              </span>
            </div>

            {/* Live ML Freeze Risk Badge (with offline days-sitting fallback) */}
            <FreezeRiskBadge
              category={category || name}
              oddiyNarx={oddiyNarx}
              yotganKun={yotganKun}
              debounceMs={300}
            />

            <div className="space-y-3 rounded-xl bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Jami muzlagan pul</span>
                <span className="font-bold text-[#0F172A] tabular-nums">
                  {formatSom(frozenTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Minimal ruxsat etilgan narx</span>
                <span className="font-bold text-[#0F172A] tabular-nums">
                  {formatSom(currentFloor)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Maqsadli guruh hajmi</span>
                <span className="font-bold text-[#0F172A] tabular-nums">
                  {projection.targetQty} dona ({formatSom(projection.targetPrice)})
                </span>
              </div>
            </div>

            {/* Narx himoyasi paneli */}
            <div
              className={`rounded-xl border p-4 ${
                liquidation.hasLoss ? 'border-red-300 bg-red-50/60' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className={`h-4 w-4 ${liquidation.hasLoss ? 'text-red-600' : 'text-[#10B981]'}`}
                />
                <h3 className="text-sm font-bold text-[#0F172A]">Narx himoyasi</h3>
              </div>
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Tovar tannarxi</dt>
                  <dd className="font-bold tabular-nums text-[#0F172A]">{formatSom(tannarx)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">
                    Minimal himoyalangan narx (+{minMarginPct}% ustama)
                  </dt>
                  <dd className="font-bold tabular-nums text-[#0F172A]">
                    {formatSom(validation.profitFloor)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Tavsiya etilgan aksiya narxi (maqsad)</dt>
                  <dd className="font-bold tabular-nums text-[#0F172A]">
                    {topTier ? formatSom(topTier.price) : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Birlikka yalpi foyda</dt>
                  <dd
                    className={`font-bold tabular-nums ${
                      topPricePerUnitProfit < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {topTier ? formatSignedSom(topPricePerUnitProfit) : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Kutilayotgan jami yalpi foyda</dt>
                  <dd
                    className={`font-bold tabular-nums ${
                      projection.projectedProfit < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatSignedSom(projection.projectedProfit)}
                  </dd>
                </div>
                {topTier && (
                  <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5 text-[11px]">
                    <dt className="text-slate-400">Ustama / yalpi foyda marjasi</dt>
                    <dd className="tabular-nums text-slate-500">
                      {calcMarkupPct(topTier.price, tannarx)}% /{' '}
                      {calcGrossMarginPct(topTier.price, tannarx)}%
                    </dd>
                  </div>
                )}
              </dl>

              {liquidation.hasLoss && (
                <div className="mt-3 rounded-lg border border-red-200 bg-white p-3 text-xs text-red-800">
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Diqqat: narx tannarxdan past — bu zarar bilan sotish!
                  </p>
                  <ul className="mt-2 space-y-1 tabular-nums">
                    {liquidation.tierLosses.map((t) => (
                      <li key={t.minBuyers}>
                        {t.minBuyers}+ xaridor: {formatSom(t.price)} → birlikka{' '}
                        <strong>−{formatSom(t.lossPerUnit)}</strong> ({t.lossPct}% zarar)
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 font-semibold tabular-nums">
                    Maqsadli guruh ({liquidation.targetQty} dona) bo'yicha kutilayotgan yalpi zarar:{' '}
                    {formatSom(liquidation.expectedGrossLoss)}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="text-xs font-medium text-emerald-800">
                  Kassaga qaytadigan naqd pul
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#0F172A] tabular-nums">
                  {formatSom(projection.projectedCashBack)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">
                  Kutilayotgan yalpi foyda / zarar
                </p>
                <p
                  className={`mt-1 text-2xl font-extrabold tabular-nums ${
                    projection.projectedProfit < 0
                      ? 'text-red-600'
                      : projection.projectedProfit > 0
                      ? 'text-emerald-700'
                      : 'text-[#0F172A]'
                  }`}
                >
                  {formatSignedSom(projection.projectedProfit)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-500">Ochiladigan muzlagan pul</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {projection.unlockedPct}%
                  </span>
                </div>
                <p className="mt-1 text-lg font-extrabold text-[#0F172A] tabular-nums">
                  {formatSom(projection.frozenCashUnlocked)}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                    style={{ width: `${projection.unlockedPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Maqsad to'lganda omborda{' '}
                  <strong className="tabular-nums">{projection.remainingStockAfter} dona</strong>{' '}
                  qoladi
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-[#10B981]"
              />
              Guruh sahifasida faol aksiya sifatida ko'rsatish
            </label>

            {validation.hasBlockingErrors ? (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Saqlash bloklangan: narx bosqichlari{' '}
                  {mode === 'foyda' ? 'minimal foyda' : 'naqd pul ochish'} chegarasidan past
                  yoki qiymatlar noto'g'ri.
                </span>
              </div>
            ) : liquidation.hasLoss ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                <span>
                  Narx ruxsat etilgan chegara ichida, lekin tannarxdan past. Saqlashdan oldin zarar
                  tasdiqlanadi.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                <span>Foyda himoyasi tekshiruvidan o'tdi. Saqlashga tayyor!</span>
              </div>
            )}

            <button
              type="submit"
              disabled={validation.hasBlockingErrors || !name.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              <span>
                {liquidation.hasLoss
                  ? 'Zarar bilan saqlash (tasdiq so‘raladi)'
                  : 'Aksiyani saqlash va Guruhga chiqarish'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {showLossConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/60 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="loss-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <h2 id="loss-confirm-title" className="text-base font-extrabold text-[#0F172A]">
                  Zarar bilan sotishni tasdiqlang
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLossConfirm(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Yopish"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-600">
              Bu aksiya narxi tannarxdan past. Har bir sotuvda do'kon pul yo'qotadi, lekin muzlagan
              mablag' naqd pulga aylanadi.
            </p>

            <dl className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm tabular-nums">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Tannarx</dt>
                <dd className="font-bold text-[#0F172A]">{formatSom(tannarx)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Eng past aksiya narxi</dt>
                <dd className="font-bold text-[#0F172A]">{formatSom(liquidation.worstPrice)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Birlikka zarar</dt>
                <dd className="font-bold text-red-600">
                  −{formatSom(liquidation.worstLossPerUnit)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Maqsadli guruh</dt>
                <dd className="font-bold text-[#0F172A]">{liquidation.targetQty} dona</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
                <dt className="font-semibold text-slate-700">Kutilayotgan yalpi zarar</dt>
                <dd className="font-extrabold text-red-600">
                  −{formatSom(liquidation.expectedGrossLoss)}
                </dd>
              </div>
            </dl>

            <label className="mt-4 flex items-start gap-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={lossAcknowledged}
                onChange={(e) => setLossAcknowledged(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#EF4444]"
              />
              <span>
                Tushundim: bu ongli ravishda zarar bilan sotiladigan aksiya. Zarar miqdorini
                ko'rdim va rozi bo'ldim.
              </span>
            </label>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowLossConfirm(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Narxni tuzatish
              </button>
              <button
                type="button"
                disabled={!lossAcknowledged}
                onClick={persistCampaign}
                className="rounded-xl bg-[#EF4444] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                Zarar bilan saqlash
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
