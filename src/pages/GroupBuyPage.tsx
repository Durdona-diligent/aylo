import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  MapPin,
  Share2,
  TicketCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAylo } from '../context/AyloContext';
import type { Campaign, PickupReservation } from '../types/aylo';
import {
  buildTelegramPromoText,
  calcDiscountPct,
  formatSom,
  getCurrentTierInfo,
  sortTiers,
} from '../utils/finance';
import { FreezeRiskBadge, ModeBadge } from '../components/StatusBadge';

export const GroupBuyPage: React.FC = () => {
  const { store, addDemoBuyer, createReservation, setActiveTab, showToast } = useAylo();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedPromoId, setExpandedPromoId] = useState<string | null>(null);
  const [bookingCampaign, setBookingCampaign] = useState<Campaign | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [createdTicket, setCreatedTicket] = useState<PickupReservation | null>(null);

  const activeCampaigns = store.campaigns.filter((c) => c.isActive);

  const handleCopyPromo = async (campaign: Campaign) => {
    const text = buildTelegramPromoText(campaign);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(campaign.id);
    showToast("Telegram matni nusxalandi!", 'success');
    window.setTimeout(() => setCopiedId((prev) => (prev === campaign.id ? null : prev)), 2200);
  };

  const openBooking = (campaign: Campaign) => {
    setBookingCampaign(campaign);
    setBuyerName('');
    setCreatedTicket(null);
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingCampaign || !buyerName.trim()) return;
    const ticket = createReservation(bookingCampaign.id, buyerName);
    if (ticket) {
      setCreatedTicket(ticket);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            Guruh sahifasi
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Xaridorlar ko'radigan sahifa — qancha ko'p odam qo'shilsa, narx shuncha pasayadi
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          To'lov do'kon kassasida — onlayn to'lov yo'q
        </span>
      </div>

      {activeCampaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-base font-bold text-[#0F172A]">Hozircha faol aksiya yo'q</p>
          <p className="mt-1 text-xs text-slate-500">
            "Aksiya yaratish" bo'limidan yangi guruh aksiyasini ishga tushiring.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className="mt-4 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white"
          >
            Aksiya yaratish
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {activeCampaigns.map((campaign) => {
            const info = getCurrentTierInfo(campaign);
            const sortedTiers = sortTiers(campaign.tiers);
            const isCopied = copiedId === campaign.id;
            const isPromoOpen = expandedPromoId === campaign.id;
            const soldOut = campaign.qoldiqSoni <= 0;

            return (
              <article
                key={campaign.id}
                className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 sm:p-6"
              >
                {/* Top row */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ModeBadge mode={campaign.mode} />
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <MapPin className="h-3.5 w-3.5" />
                        {campaign.location} • {campaign.shopName}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-extrabold text-[#0F172A]">{campaign.name}</h2>
                  </div>

                  {info.unlockedDiscountPct > 0 && (
                    <span className="shrink-0 rounded-xl bg-[#10B981] px-2.5 py-1 text-xs font-extrabold text-white tabular-nums">
                      -{info.unlockedDiscountPct}%
                    </span>
                  )}
                </div>

                {/* Live ML Freeze Risk Badge (with offline days-sitting fallback) */}
                <div className="mt-3">
                  <FreezeRiskBadge
                    category={campaign.category || campaign.name}
                    oddiyNarx={campaign.oddiyNarx}
                    yotganKun={campaign.yotganKun}
                    compact
                  />
                </div>

                {/* Price Block */}
                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Hozirgi guruh narxi
                    </p>
                    <div className="mt-0.5 flex items-baseline gap-2.5">
                      <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                        {formatSom(info.currentPrice)}
                      </span>
                      {info.currentPrice < campaign.oddiyNarx && (
                        <span className="text-sm font-medium text-slate-400 line-through tabular-nums">
                          {formatSom(campaign.oddiyNarx)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-500">Qolgan soni</p>
                    <p
                      className={`text-sm font-bold tabular-nums ${
                        soldOut ? 'text-red-600' : 'text-[#0F172A]'
                      }`}
                    >
                      {soldOut ? 'Tugagan' : `${campaign.qoldiqSoni} dona`}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A]">
                      <span className="tabular-nums">{campaign.joinedBuyers}</span> /{' '}
                      <span className="tabular-nums">{info.maxTargetBuyers}</span> xaridor qo'shildi
                    </span>
                    <span className="font-bold text-emerald-700 tabular-nums">
                      {info.progressPct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                      style={{ width: `${info.progressPct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {info.nextTier ? (
                      <>
                        Keyingi bosqichga ({formatSom(info.nextTier.price)}){' '}
                        <strong className="text-[#0F172A] tabular-nums">
                          {info.remainingForNext} ta
                        </strong>{' '}
                        xaridor qoldi
                      </>
                    ) : (
                      <span className="font-semibold text-emerald-700">
                        Eng arzon guruh narxi ochildi!
                      </span>
                    )}
                  </p>
                </div>

                {/* Tier chips */}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {sortedTiers.map((tier, idx) => {
                    const unlocked = campaign.joinedBuyers >= tier.minBuyers;
                    const isCurrent = info.activeTier?.minBuyers === tier.minBuyers;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border px-2.5 py-2 text-center transition ${
                          isCurrent
                            ? 'border-[#10B981] bg-emerald-50 ring-1 ring-[#10B981]'
                            : unlocked
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase text-slate-500 tabular-nums">
                          {tier.minBuyers}+ kishi
                        </p>
                        <p
                          className={`mt-0.5 text-xs font-extrabold tabular-nums ${
                            unlocked ? 'text-emerald-700' : 'text-[#0F172A]'
                          }`}
                        >
                          {formatSom(tier.price)}
                        </p>
                        <p className="text-[10px] font-medium text-slate-400 tabular-nums">
                          -{calcDiscountPct(tier.price, campaign.oddiyNarx)}%
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Primary Actions */}
                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={soldOut}
                    onClick={() => openBooking(campaign)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <TicketCheck className="h-4 w-4 text-[#10B981]" />
                    Band qilish
                  </button>

                  <button
                    type="button"
                    onClick={() => addDemoBuyer(campaign.id)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                  >
                    <UserPlus className="h-4 w-4 text-[#F59E0B]" />
                    DEMO: +1 xaridor qo'shish
                  </button>
                </div>

                {/* Telegram Promo Share Row */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <button
                    type="button"
                    onClick={() => setExpandedPromoId(isPromoOpen ? null : campaign.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-[#0F172A]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {isPromoOpen ? 'Telegram matnini yashirish' : 'Telegram matnini ko‘rish'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyPromo(campaign)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      isCopied
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-[#0F172A] hover:bg-slate-200'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Nusxalandi
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Nusxalash
                      </>
                    )}
                  </button>
                </div>

                {isPromoOpen && (
                  <pre className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700">
                    {buildTelegramPromoText(campaign)}
                  </pre>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Booking Modal */}
      {bookingCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
          onClick={() => setBookingCampaign(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">
                  {createdTicket ? 'Band kodi tayyor!' : 'Tovarni band qilish'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {bookingCampaign.name} • {bookingCampaign.shopName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingCampaign(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Yopish"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!createdTicket ? (
              <form onSubmit={handleConfirmBooking} className="mt-5 space-y-4">
                <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Band qilinadigan narx:</span>
                    <span className="text-base font-extrabold text-[#0F172A] tabular-nums">
                      {formatSom(getCurrentTierInfo(bookingCampaign).currentPrice)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-amber-800">
                    <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span className="font-semibold">Muddat: 24 soat</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Ismingiz
                  </label>
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Masalan: Nilufar Karimova"
                    autoFocus
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/10"
                  />
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                  To'lov do'kon kassasida — onlayn to'lov yo'q
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setBookingCampaign(null)}
                    className="flex-1 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-[#10B981] py-2.5 text-sm font-bold text-white transition hover:bg-emerald-600"
                  >
                    Kod olish
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 space-y-4 text-center">
                <div className="rounded-2xl border-2 border-dashed border-[#10B981] bg-emerald-50/60 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Olib ketish kodi
                  </p>
                  <p className="mt-1 text-4xl font-extrabold tracking-widest text-[#0F172A] tabular-nums">
                    #{createdTicket.code}
                  </p>
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                    <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
                    Muddat: 24 soat
                  </div>
                </div>

                <div className="space-y-1 text-xs text-slate-600">
                  <p>
                    Xaridor: <strong className="text-[#0F172A]">{createdTicket.buyerName}</strong>
                  </p>
                  <p>
                    Summa:{' '}
                    <strong className="text-[#0F172A] tabular-nums">
                      {formatSom(createdTicket.price)}
                    </strong>
                  </p>
                  <p className="pt-1 font-semibold text-emerald-800">
                    To'lov do'kon kassasida — onlayn to'lov yo'q
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setBookingCampaign(null)}
                    className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Yopish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingCampaign(null);
                      setActiveTab('codes');
                    }}
                    className="flex-1 rounded-xl bg-[#0F172A] py-2.5 text-xs font-bold text-white hover:bg-[#1E293B]"
                  >
                    Kodlar va yakun
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
