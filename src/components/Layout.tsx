import React from 'react';
import {
  BarChart3,
  Package,
  Tag,
  Megaphone,
  Settings,
  History,
  Upload,
  BrainCircuit,
  CheckCircle2,
  LayoutDashboard,
  PlusCircle,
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
  { id: 'products', label: 'Tovarlar', shortLabel: 'Tovar', icon: Package },
  { id: 'ai', label: 'AI tahlil', shortLabel: 'AI', icon: BrainCircuit },
  { id: 'create', label: 'Aksiya yaratish', shortLabel: 'Aksiya', icon: PlusCircle },
  { id: 'group', label: 'Guruh savdosi', shortLabel: 'Guruh', icon: Users },
  { id: 'codes', label: 'Buyurtmalar', shortLabel: 'Buyurtma', icon: TicketCheck },
  { id: 'prices', label: 'Narx tavsiyalari', shortLabel: 'Narx', icon: Tag },
  { id: 'sales', label: 'Sotuv tarixi', shortLabel: 'Sotuv', icon: History },
  { id: 'import', label: 'Import qilish', shortLabel: 'Import', icon: Upload },
  { id: 'ads', label: 'Reklama matni', shortLabel: 'Reklama', icon: Megaphone },
  { id: 'settings', label: 'Do‘kon sozlamalari', shortLabel: 'Sozlama', icon: Settings },
  { id: 'reports', label: 'Hisobotlar', shortLabel: 'Hisobot', icon: BarChart3 },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { store, activeTab, setActiveTab, toast, dismissToast } = useAylo();
  const kpis = calcDashboardKPIs(store.campaigns, store.reservations);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-[#0F172A] text-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/15">
            <img src="/brand/aylo-symbol.png" alt="" className="h-full w-full object-contain p-1" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <img src="/brand/aylo-word-dark-bg.png" alt="Aylo" className="h-5 w-auto" />
            </div>
            <p className="truncate text-[11px] text-slate-400">Team Fynora • Xorazm</p>
          </div>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto space-y-1 px-3 py-3">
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

      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#0F172A] lg:hidden">
              <img src="/brand/aylo-symbol.png" alt="" className="h-full w-full object-contain p-1" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <img src="/brand/aylo-word-light-bg.png" alt="Aylo" className="h-4 w-auto lg:hidden" />
                <span className="hidden text-sm font-semibold text-slate-500 lg:inline">
                  {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Muzlagan pulni naqdga aylantiring • Xonqa & Urganch
              </p>
            </div>
          </div>

        </header>

        {/* Page Container */}
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="flex overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showPendingBadge = item.id === 'codes' && kpis.pendingCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex min-w-16 shrink-0 flex-col items-center justify-center gap-1 py-2.5 text-[9px] sm:text-[11px] font-semibold transition-colors ${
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
