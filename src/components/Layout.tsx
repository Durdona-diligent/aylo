import React from 'react';
import {
  CheckCircle2,
  LayoutDashboard,
  PlusCircle,
  RotateCcw,
  TicketCheck,
  Users,
  X,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { NavTab } from '../types/aylo';
import { useAylo } from '../context/AyloContext';
import { calcDashboardKPIs } from '../utils/finance';

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Bosh sahifa', shortLabel: 'Bosh', icon: LayoutDashboard },
  { id: 'create', label: 'Aksiya yaratish', shortLabel: 'Aksiya', icon: PlusCircle },
  { id: 'group', label: 'Guruh sahifasi', shortLabel: 'Guruh', icon: Users },
  { id: 'codes', label: 'Kodlar va yakun', shortLabel: 'Kodlar', icon: TicketCheck },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { store, activeTab, setActiveTab, resetDemoData, toast, dismissToast } = useAylo();
  const kpis = calcDashboardKPIs(store.campaigns, store.reservations);

  const handleReset = () => {
    const confirmed = window.confirm(
      "Barcha o'zgarishlar o'chiriladi va DEMO namuna ma'lumotlari qayta yuklanadi. Davom etasizmi?"
    );
    if (confirmed) resetDemoData();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-[#0F172A] text-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black ring-1 ring-white/15">
            <img src="/logo.jpg" alt="AYLO logotipi" className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-extrabold tracking-tight text-white">AYLO</span>
              <span className="rounded bg-[#10B981]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#10B981]">
                DEMO
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">Team Fynora • Xorazm</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showPendingBadge = item.id === 'codes' && kpis.pendingCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white/12 text-white shadow-xs ring-1 ring-white/15'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4.5 w-4.5 ${active ? 'text-[#10B981]' : 'text-slate-400'}`}
                  />
                  {item.label}
                </span>
                {showPendingBadge && (
                  <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[11px] font-bold text-[#0F172A] tabular-nums">
                    {kpis.pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="rounded-xl bg-white/5 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-300">DEMO ma'lumotlar</span>
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Barcha ma'lumotlar brauzerda saqlanadi. Onlayn to'lov yo'q.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Namuna ma'lumotlarga qaytarish
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black lg:hidden">
              <img src="/logo.jpg" alt="AYLO logotipi" className="h-full w-full object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-[#0F172A] lg:hidden">
                  AYLO
                </span>
                <span className="hidden text-sm font-semibold text-slate-500 lg:inline">
                  {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  DEMO ma'lumotlar
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Muzlagan pulni naqdga aylantiring • Xonqa & Urganch
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">Namuna ma'lumotlarga qaytarish</span>
            <span className="sm:hidden">Qaytarish</span>
          </button>
        </header>

        {/* Page Container */}
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showPendingBadge = item.id === 'codes' && kpis.pendingCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-[#0F172A]' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-10 rounded-full bg-[#10B981]" />
                )}
                <div className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'text-[#10B981]' : 'text-slate-400'}`} />
                  {showPendingBadge && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-bold text-[#0F172A]">
                      {kpis.pendingCount}
                    </span>
                  )}
                </div>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 bottom-20 z-50 max-w-sm lg:bottom-6 lg:right-6">
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
              toast.tone === 'success'
                ? 'border-emerald-200 bg-white text-emerald-900'
                : toast.tone === 'warning'
                ? 'border-amber-200 bg-white text-amber-900'
                : toast.tone === 'danger'
                ? 'border-red-200 bg-white text-red-900'
                : 'border-slate-200 bg-white text-[#0F172A]'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#10B981]" />
            ) : toast.tone === 'warning' || toast.tone === 'danger' ? (
              <AlertTriangle
                className={`h-4.5 w-4.5 shrink-0 ${
                  toast.tone === 'danger' ? 'text-[#EF4444]' : 'text-[#F59E0B]'
                }`}
              />
            ) : (
              <Info className="h-4.5 w-4.5 shrink-0 text-[#0F172A]" />
            )}
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={dismissToast}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Yopish"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
