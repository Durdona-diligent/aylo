import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEMO_SCENARIO_BASE,
  formatCompactSom,
  formatSignedSom,
  formatSom,
  getDemoScenarioComparison,
} from '../utils/finance';
import type { ScenarioDatum } from '../types/aylo';

interface TooltipPayloadItem {
  payload: ScenarioDatum;
}

const CustomTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const isLoss = item.profit < 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg">
      <p className="text-sm font-bold text-[#0F172A]">{item.name}</p>
      <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p>
      <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2 text-xs">
        <div className="flex items-center justify-between gap-6">
          <span className="text-slate-500">Kassaga qaytgan naqd:</span>
          <span className="font-bold tabular-nums text-[#0F172A]">{formatSom(item.cashBack)}</span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="text-slate-500">Foyda / zarar (tannarx va reklama ayirilgan):</span>
          <span
            className={`font-bold tabular-nums ${
              isLoss ? 'text-red-600' : item.profit > 0 ? 'text-emerald-600' : 'text-slate-700'
            }`}
          >
            {formatSignedSom(item.profit)}
          </span>
        </div>
        {item.adSpend > 0 && (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500">Oldindan reklama:</span>
            <span className="font-semibold tabular-nums text-red-600">
              -{formatSom(item.adSpend)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export const ScenarioChart: React.FC = () => {
  const data = getDemoScenarioComparison();

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
              Taqqoslash: Reklama vs AYLO
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              DEMO stsenariy
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {DEMO_SCENARIO_BASE.itemName}: {DEMO_SCENARIO_BASE.qty} dona • tannarx{' '}
            <span className="font-medium text-slate-700 tabular-nums">
              {formatSom(DEMO_SCENARIO_BASE.tannarx)}
            </span>{' '}
            • oddiy narx{' '}
            <span className="font-medium text-slate-700 tabular-nums">
              {formatSom(DEMO_SCENARIO_BASE.oddiyNarx)}
            </span>{' '}
            • muzlagan:{' '}
            <span className="font-semibold text-[#0F172A] tabular-nums">
              {formatSom(DEMO_SCENARIO_BASE.frozenCash)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0F172A]" />
            Kassaga qaytgan naqd
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" />
            Foyda / zarar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#EF4444]" />
            Zarar
          </span>
        </div>
      </div>

      <div className="mt-5 h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 12, right: 12, left: 0, bottom: 8 }}
            barGap={8}
            barCategoryGap="24%"
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="shortName"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748B', fontSize: 11 }}
              tickFormatter={formatCompactSom}
              width={62}
            />
            <ReferenceLine y={0} stroke="#94A3B8" strokeWidth={1} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F1F5F9', radius: 8 }} />
            <Bar
              dataKey="cashBack"
              name="Kassaga qaytgan naqd"
              radius={[8, 8, 0, 0]}
              maxBarSize={54}
              fill="#0F172A"
            />
            <Bar dataKey="profit" name="Foyda / zarar" radius={[8, 8, 0, 0]} maxBarSize={54}>
              {data.map((entry) => (
                <Cell
                  key={`profit-${entry.key}`}
                  fill={entry.profit < 0 ? '#EF4444' : entry.profit > 0 ? '#10B981' : '#94A3B8'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {data.map((item) => (
          <div
            key={item.key}
            className={`rounded-xl border px-3.5 py-2.5 ${
              item.key === 'foyda'
                ? 'border-emerald-200 bg-emerald-50/50'
                : item.key === 'naqd'
                ? 'border-slate-200 bg-slate-50/80'
                : 'border-red-200/80 bg-red-50/40'
            }`}
          >
            <p className="text-xs font-bold text-[#0F172A]">{item.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{item.subtitle}</p>
            <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-[#0F172A]">{formatSom(item.cashBack)}</span>
              <span
                className={`font-bold ${
                  item.profit < 0
                    ? 'text-red-600'
                    : item.profit > 0
                    ? 'text-emerald-700'
                    : 'text-slate-600'
                }`}
              >
                {formatSignedSom(item.profit)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
