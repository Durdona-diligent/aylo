import { ExportPanel } from './Stage3';
import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, Info } from 'lucide-react';
import { useAylo } from '../context/AyloContext';
import {
  calcDashboardKPIs,
  formatCompactSom,
  formatSignedSom,
  formatSom,
} from '../utils/finance';
import {
  buildCampaignPerformance,
  buildFunnel,
  buildReservationsCsv,
  frozenByCategory,
  frozenByRisk,
} from '../utils/reports';

const TONE_COLOR = { red: '#EF4444', yellow: '#F59E0B', green: '#10B981' } as const;

const ChartTooltip: React.FC<{
  active?: boolean;
  payload?: { payload: { label: string; frozen: number; products: number } }[];
}> = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-bold text-[#0F172A]">{d.label}</p>
      <p className="mt-1 text-slate-600 tabular-nums">Muzlagan mablag‘: {formatSom(d.frozen)}</p>
      <p className="text-slate-600 tabular-nums">Tovar soni: {d.products} ta</p>
    </div>
  );
};

export const ReportsPage: React.FC = () => {
  const { store, showToast } = useAylo();
  const kpis = calcDashboardKPIs(store.campaigns, store.reservations);
  const funnel = useMemo(
    () => buildFunnel(store.campaigns, store.reservations),
    [store.campaigns, store.reservations]
  );
  const performance = useMemo(
    () => buildCampaignPerformance(store.campaigns, store.reservations),
    [store.campaigns, store.reservations]
  );
  const byRisk = useMemo(() => frozenByRisk(store.campaigns), [store.campaigns]);
  const byCategory = useMemo(() => frozenByCategory(store.campaigns), [store.campaigns]);
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.count));

  const handleExport = () => {
    if (store.reservations.length === 0) {
      showToast('Eksport qilish uchun band yozuvlari yo‘q', 'warning');
      return;
    }
    try {
      const blob = new Blob([buildReservationsCsv(store.reservations)], {
        type: 'text/csv;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aylo_band_kodlari_DEMO.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('CSV fayl yuklab olindi', 'success');
    } catch {
      showToast('CSV faylni yaratib bo‘lmadi', 'danger');
    }
  };

  return (
    <div className="space-y-6">
      <ExportPanel />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-[#0F172A]">
              <BarChart3 className="h-4.5 w-4.5" />
            </span>
            <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
              Hisobotlar
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Savdo natijalari, aksiya funnel’i va muzlagan mablag‘ taqsimoti
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1E293B]"
        >
          <Download className="h-3.5 w-3.5" />
          Band kodlarini CSV yuklash
        </button>
      </div>

      {/* Savdo natijalari */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: 'Tasdiqlangan sotuvlar', value: `${kpis.soldCount} ta`, tone: 'text-[#0F172A]' },
          { label: 'Band qilingan (kutilmoqda)', value: `${kpis.pendingCount} ta`, tone: 'text-amber-700' },
          { label: 'Kelmaganlar', value: `${kpis.cancelledCount} ta`, tone: 'text-slate-700' },
          { label: 'Kassaga qaytgan naqd pul', value: formatSom(kpis.qaytganNaqd), tone: 'text-emerald-700' },
          {
            label: 'Yalpi foyda',
            value: formatSignedSom(kpis.yalpiFoyda),
            tone: kpis.yalpiFoyda < 0 ? 'text-red-600' : 'text-[#0F172A]',
          },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {item.label}
            </p>
            <p className={`mt-1.5 text-lg font-extrabold tabular-nums ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </section>
      <p className="-mt-3 text-[11px] text-slate-400">
        Yalpi foyda = sotuv tushumi − tannarx
        {kpis.yalpiMarjaPct !== null && ` (marja ${kpis.yalpiMarjaPct}%)`}. Ijara, soliq va boshqa
        xarajatlar ayirilmagan.
      </p>

      {/* Funnel */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold text-[#0F172A]">Aksiya funnel’i</h2>
        <p className="text-xs text-slate-500">Foizlar haqiqiy band va sotuv yozuvlaridan hisoblanadi</p>

        {store.reservations.length === 0 && store.campaigns.every((c) => c.joinedBuyers === 0) ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Hozircha aksiyaga qo‘shilgan xaridor yoki band kodi yo‘q. Guruh sahifasida xaridor
            qo‘shilgach funnel to‘ladi.
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {funnel.map((step) => (
              <li key={step.key}>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="font-semibold text-slate-700">{step.label}</span>
                  <span className="tabular-nums text-slate-500">
                    <strong className="text-sm text-[#0F172A]">{step.count}</strong>
                    {step.pctOfPrev !== null && (
                      <>
                        {' '}
                        • {step.pctOfPrev}% {step.prevLabel}
                      </>
                    )}
                  </span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      step.key === 'noshow'
                        ? 'bg-[#EF4444]'
                        : step.key === 'waiting'
                        ? 'bg-[#F59E0B]'
                        : step.key === 'sold'
                        ? 'bg-[#10B981]'
                        : 'bg-[#0F172A]'
                    }`}
                    style={{ width: `${Math.round((step.count / maxFunnel) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 flex items-start gap-1.5 text-[11px] text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          «Qo‘shilganlar» soni DEMO xaridorlarni ham o‘z ichiga oladi. «Do‘konga kelish» alohida
          qayd etilmaydi: kassada tasdiqlangan sotuv do‘konga kelib sotib olgan deb hisoblanadi.
        </p>
      </section>

      {/* Mahsulotlar holati */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-[#0F172A]">Xavf darajasi bo‘yicha muzlagan mablag‘</h2>
          <p className="text-xs text-slate-500">Omborda yotgan kunlar qoidasi asosida</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byRisk} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} tickFormatter={formatCompactSom} width={62} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F1F5F9' }} />
                <Bar dataKey="frozen" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {byRisk.map((d) => (
                    <Cell key={d.tone} fill={TONE_COLOR[d.tone]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            {byRisk.map((d) => `${d.label}: ${d.products} ta`).join(' • ')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-[#0F172A]">Toifa bo‘yicha muzlagan mablag‘</h2>
          <p className="text-xs text-slate-500">Qoldiq × tannarx</p>
          {byCategory.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              Tovar ma’lumoti yo‘q.
            </div>
          ) : (
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} tickFormatter={formatCompactSom} width={62} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F1F5F9' }} />
                  <Bar dataKey="frozen" fill="#0F172A" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Aksiyalar samaradorligi */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="text-base font-bold text-[#0F172A]">Aksiyalar samaradorligi</h2>
          <p className="text-xs text-slate-500">Har bir aksiya bo‘yicha band, sotuv va yalpi foyda</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Aksiya</th>
                <th className="px-3 py-3 text-right">Qo‘shilgan</th>
                <th className="px-3 py-3 text-right">Band</th>
                <th className="px-3 py-3 text-right">Sotildi</th>
                <th className="px-3 py-3 text-right">Kelmadi</th>
                <th className="px-3 py-3 text-right">Konversiya</th>
                <th className="px-3 py-3 text-right">Tushum</th>
                <th className="px-5 py-3 text-right">Yalpi foyda</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {performance.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-semibold text-[#0F172A]">{p.name}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{p.joined}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{p.reserved}</td>
                  <td className="px-3 py-3 text-right font-semibold text-emerald-700">{p.sold}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{p.noshow}</td>
                  <td className="px-3 py-3 text-right text-slate-600">
                    {p.conversionPct === null ? '—' : `${p.conversionPct}%`}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">{formatSom(p.revenue)}</td>
                  <td
                    className={`px-5 py-3 text-right font-bold ${
                      p.grossProfit < 0 ? 'text-red-600' : 'text-[#0F172A]'
                    }`}
                  >
                    {formatSignedSom(p.grossProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-500">
        Muzlagan mablag‘ va foyda dinamikasi grafigi hozircha ko‘rsatilmaydi: tarixiy kunlik
        ma’lumot saqlanmaydi va AYLO uni o‘ylab topmaydi. Sotuvlar yig‘ilgani sayin bu bo‘lim
        qo‘shiladi.
      </p>
    </div>
  );
};
