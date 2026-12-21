import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Search,
  TicketCheck,
  XCircle,
} from 'lucide-react';
import { useAylo } from '../context/AyloContext';
import type { ReservationStatus } from '../types/aylo';
import {
  calcDashboardKPIs,
  calcReservationProfit,
  formatSignedSom,
  formatSom,
} from '../utils/finance';
import { ReservationStatusBadge } from '../components/StatusBadge';

type FilterValue = 'all' | ReservationStatus;

export const PickupCodesPage: React.FC = () => {
  const { store, markReservationSold, markReservationCancelled } = useAylo();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterValue>('kutilmoqda');

  const kpis = calcDashboardKPIs(store.campaigns, store.reservations);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase().replace(/^#/, '');
    return store.reservations.filter((res) => {
      if (filter !== 'all' && res.status !== filter) return false;
      if (!query) return true;
      return (
        res.code.toLowerCase().includes(query) ||
        res.buyerName.toLowerCase().includes(query) ||
        res.itemName.toLowerCase().includes(query)
      );
    });
  }, [filter, search, store.reservations]);

  const filterTabs: { id: FilterValue; label: string; count: number }[] = [
    { id: 'kutilmoqda', label: 'Kutilmoqda', count: kpis.pendingCount },
    { id: 'sotildi', label: 'Sotildi', count: kpis.soldCount },
    { id: 'kelmadi', label: 'Kelmadi', count: kpis.cancelledCount },
    { id: 'all', label: 'Barchasi', count: store.reservations.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            Kodlar va yakun
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Xaridor do'kon kassasida to'lov qilganda "Sotildi" tugmasini bosing
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
          <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
          Muddat: 24 soat
        </span>
      </div>

      {/* Live Mini Impact Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Muzlagan pul (qolgan)
          </p>
          <p className="mt-1 text-lg font-extrabold text-[#0F172A] tabular-nums">
            {formatSom(kpis.muzlaganPul)}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            Kassaga qaytgan naqd pul
          </p>
          <p className="mt-1 text-lg font-extrabold text-emerald-800 tabular-nums">
            {formatSom(kpis.qaytganNaqd)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Yalpi foyda
          </p>
          <p
            className={`mt-1 text-lg font-extrabold tabular-nums ${
              kpis.yalpiFoyda < 0 ? 'text-red-600' : 'text-[#0F172A]'
            }`}
          >
            {formatSignedSom(kpis.yalpiFoyda)}
          </p>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Kod (#7314), ism yoki tovar..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F172A] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reservations List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <TicketCheck className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-[#0F172A]">Mos kodlar topilmadi</p>
            <p className="mt-1 text-xs text-slate-500">
              Qidiruv so'zini tozalang yoki boshqa holat filtrini tanlang.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-6 py-3">Kod</th>
                    <th className="px-4 py-3">Xaridor</th>
                    <th className="px-4 py-3">Tovar</th>
                    <th className="px-4 py-3 text-right">Narx</th>
                    <th className="px-4 py-3 text-right">Foyda</th>
                    <th className="px-4 py-3">Muddat / Holat</th>
                    <th className="px-6 py-3 text-right">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((res) => {
                    const profit = calcReservationProfit(res.price, res.tannarx);
                    return (
                      <tr key={res.id} className="transition hover:bg-slate-50/60">
                        <td className="px-6 py-4">
                          <span className="inline-flex rounded-lg bg-[#0F172A] px-2.5 py-1 text-xs font-extrabold tracking-wider text-white tabular-nums">
                            #{res.code}
                          </span>
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#0F172A]">
                          {res.buyerName}
                        </td>
                        <td className="px-4 py-4 text-slate-600">{res.itemName}</td>
                        <td className="px-4 py-4 text-right font-bold text-[#0F172A] tabular-nums">
                          {formatSom(res.price)}
                        </td>
                        <td
                          className={`px-4 py-4 text-right font-bold tabular-nums ${
                            profit > 0
                              ? 'text-emerald-700'
                              : profit < 0
                              ? 'text-red-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {formatSignedSom(profit)}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <ReservationStatusBadge status={res.status} />
                            {res.status === 'kutilmoqda' && (
                              <span className="text-[11px] font-medium text-slate-500">
                                {res.expiresLabel}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {res.status === 'kutilmoqda' ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => markReservationSold(res.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-600"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Sotildi
                              </button>
                              <button
                                type="button"
                                onClick={() => markReservationCancelled(res.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Kelmadi
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-medium text-slate-400">Yakunlangan</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filtered.map((res) => {
                const profit = calcReservationProfit(res.price, res.tannarx);
                return (
                  <div key={res.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex rounded-lg bg-[#0F172A] px-2.5 py-1 text-xs font-extrabold text-white tabular-nums">
                          #{res.code}
                        </span>
                        <div>
                          <p className="font-bold text-[#0F172A]">{res.buyerName}</p>
                          <p className="text-xs text-slate-500">{res.itemName}</p>
                        </div>
                      </div>
                      <ReservationStatusBadge status={res.status} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <p className="text-slate-500">Narx</p>
                        <p className="font-bold text-[#0F172A] tabular-nums">
                          {formatSom(res.price)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Foyda</p>
                        <p
                          className={`font-bold tabular-nums ${
                            profit > 0
                              ? 'text-emerald-700'
                              : profit < 0
                              ? 'text-red-600'
                              : 'text-slate-600'
                          }`}
                        >
                          {formatSignedSom(profit)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-slate-500">Muddat</p>
                        <p className="font-semibold text-amber-800">24 soat</p>
                      </div>
                    </div>

                    {res.status === 'kutilmoqda' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => markReservationSold(res.id)}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#10B981] py-2 text-xs font-bold text-white"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Sotildi
                        </button>
                        <button
                          type="button"
                          onClick={() => markReservationCancelled(res.id)}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700"
                        >
                          <XCircle className="h-4 w-4" />
                          Kelmadi
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
