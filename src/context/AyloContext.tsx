import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AyloStore, Campaign, DealMode, DiscountTier, NavTab, PickupReservation } from '../types/aylo';
import { createSeedStore, STORAGE_KEY } from '../data/seedData';
import { generateUniqueCode, getCurrentTierInfo, sortTiers } from '../utils/finance';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export interface SaveCampaignPayload {
  existingId?: string;
  name: string;
  category: string;
  location: string;
  shopName: string;
  tannarx: number;
  oddiyNarx: number;
  qoldiqSoni: number;
  yotganKun: number;
  minMarginPct: number;
  mode: DealMode;
  tiers: DiscountTier[];
  isActive: boolean;
}

interface AyloContextValue {
  store: AyloStore;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedCampaignIdForCreate: string | null;
  openCreateWithCampaign: (campaignId: string) => void;
  clearCreateSelection: () => void;
  setCashGoal: (amount: number) => void;
  saveCampaign: (payload: SaveCampaignPayload) => Campaign;
  addDemoBuyer: (campaignId: string) => void;
  createReservation: (campaignId: string, buyerName: string) => PickupReservation | null;
  markReservationSold: (reservationId: string) => boolean;
  markReservationCancelled: (reservationId: string) => void;
  resetDemoData: () => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;
}

const AyloContext = createContext<AyloContextValue | null>(null);

function loadInitialStore(): AyloStore {
  if (typeof window === 'undefined') return createSeedStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedStore();
    const parsed = JSON.parse(raw) as Partial<AyloStore>;
    if (
      typeof parsed.cashGoal !== 'number' ||
      !Array.isArray(parsed.campaigns) ||
      !Array.isArray(parsed.reservations)
    ) {
      return createSeedStore();
    }
    return {
      cashGoal: parsed.cashGoal,
      campaigns: parsed.campaigns,
      reservations: parsed.reservations,
    };
  } catch {
    return createSeedStore();
  }
}

export const AyloProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<AyloStore>(() => loadInitialStore());
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedCampaignIdForCreate, setSelectedCampaignIdForCreate] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore quota/storage errors in demo mode
    }
  }, [store]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: `${Date.now()}-${Math.random()}`, text, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const openCreateWithCampaign = useCallback((campaignId: string) => {
    setSelectedCampaignIdForCreate(campaignId);
    setActiveTab('create');
  }, []);

  const clearCreateSelection = useCallback(() => {
    setSelectedCampaignIdForCreate(null);
  }, []);

  const setCashGoal = useCallback(
    (amount: number) => {
      const safeAmount = Math.max(100_000, Math.round(amount));
      setStore((prev) => ({ ...prev, cashGoal: safeAmount }));
      showToast('Kassa maqsadi yangilandi', 'info');
    },
    [showToast]
  );

  const saveCampaign = useCallback(
    (payload: SaveCampaignPayload): Campaign => {
      const sortedTiers = sortTiers(payload.tiers);
      let savedCampaign!: Campaign;

      setStore((prev) => {
        if (payload.existingId) {
          const existing = prev.campaigns.find((c) => c.id === payload.existingId);
          if (existing) {
            savedCampaign = {
              ...existing,
              name: payload.name.trim(),
              category: payload.category.trim() || 'Kiyim',
              location: payload.location.trim() || 'Xonqa',
              shopName: payload.shopName.trim() || 'AYLO do‘koni',
              tannarx: Math.round(payload.tannarx),
              oddiyNarx: Math.round(payload.oddiyNarx),
              qoldiqSoni: Math.max(0, Math.round(payload.qoldiqSoni)),
              yotganKun: Math.max(0, Math.round(payload.yotganKun)),
              minMarginPct: Math.max(0, Math.round(payload.minMarginPct)),
              mode: payload.mode,
              tiers: sortedTiers,
              isActive: payload.isActive,
            };
            return {
              ...prev,
              campaigns: prev.campaigns.map((c) => (c.id === existing.id ? savedCampaign : c)),
            };
          }
        }

        const newId = `cmp-${Date.now()}`;
        savedCampaign = {
          id: newId,
          name: payload.name.trim(),
          category: payload.category.trim() || 'Kiyim',
          location: payload.location.trim() || 'Xonqa',
          shopName: payload.shopName.trim() || 'AYLO do‘koni',
          tannarx: Math.round(payload.tannarx),
          oddiyNarx: Math.round(payload.oddiyNarx),
          qoldiqSoni: Math.max(0, Math.round(payload.qoldiqSoni)),
          yotganKun: Math.max(0, Math.round(payload.yotganKun)),
          minMarginPct: Math.max(0, Math.round(payload.minMarginPct)),
          mode: payload.mode,
          tiers: sortedTiers,
          joinedBuyers: 0,
          isActive: payload.isActive,
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          campaigns: [savedCampaign, ...prev.campaigns],
        };
      });

      showToast(
        payload.existingId ? "Aksiya muvaffaqiyatli yangilandi" : "Yangi aksiya Guruh sahifasiga qo'shildi",
        'success'
      );
      return savedCampaign;
    },
    [showToast]
  );

  const addDemoBuyer = useCallback(
    (campaignId: string) => {
      setStore((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) => {
          if (c.id !== campaignId) return c;
          return { ...c, joinedBuyers: c.joinedBuyers + 1 };
        }),
      }));
      showToast('+1 DEMO xaridor qo‘shildi', 'info');
    },
    [showToast]
  );

  const createReservation = useCallback(
    (campaignId: string, buyerName: string): PickupReservation | null => {
      const target = store.campaigns.find((c) => c.id === campaignId);
      if (!target || target.qoldiqSoni <= 0) {
        showToast("Afsuski, bu tovar zaxirasi tugagan", 'warning');
        return null;
      }

      const trimmedName = buyerName.trim();
      if (!trimmedName) {
        showToast("Iltimos, xaridor ismini kiriting", 'warning');
        return null;
      }

      const tierInfo = getCurrentTierInfo(target);
      const code = generateUniqueCode(store.reservations.map((r) => r.code));
      const newRes: PickupReservation = {
        id: `res-${Date.now()}`,
        code,
        campaignId: target.id,
        itemName: target.name,
        buyerName: trimmedName,
        price: tierInfo.currentPrice,
        tannarx: target.tannarx,
        status: 'kutilmoqda',
        createdAt: new Date().toISOString(),
        expiresLabel: 'Muddat: 24 soat',
      };

      setStore((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) =>
          c.id === campaignId ? { ...c, joinedBuyers: c.joinedBuyers + 1 } : c
        ),
        reservations: [newRes, ...prev.reservations],
      }));

      showToast(`#${code} raqamli band kodi yaratildi`, 'success');
      return newRes;
    },
    [showToast, store.campaigns, store.reservations]
  );

  const markReservationSold = useCallback(
    (reservationId: string): boolean => {
      const targetRes = store.reservations.find((r) => r.id === reservationId);
      if (!targetRes || targetRes.status !== 'kutilmoqda') return false;

      const targetCampaign = store.campaigns.find((c) => c.id === targetRes.campaignId);
      if (targetCampaign && targetCampaign.qoldiqSoni <= 0) {
        showToast("Bu tovar omborda qolmagan (qoldiq: 0)", 'warning');
        return false;
      }

      setStore((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) =>
          c.id === targetRes.campaignId
            ? { ...c, qoldiqSoni: Math.max(0, c.qoldiqSoni - 1) }
            : c
        ),
        reservations: prev.reservations.map((r) =>
          r.id === reservationId ? { ...r, status: 'sotildi' } : r
        ),
      }));

      showToast(`#${targetRes.code} sotildi — kassa va foyda yangilandi!`, 'success');
      return true;
    },
    [showToast, store.campaigns, store.reservations]
  );

  const markReservationCancelled = useCallback(
    (reservationId: string) => {
      const targetRes = store.reservations.find((r) => r.id === reservationId);
      if (!targetRes || targetRes.status !== 'kutilmoqda') return;

      setStore((prev) => ({
        ...prev,
        reservations: prev.reservations.map((r) =>
          r.id === reservationId ? { ...r, status: 'kelmadi' } : r
        ),
      }));

      showToast(`#${targetRes.code} bekor qilindi (qoldiq o‘zgarmadi)`, 'info');
    },
    [showToast, store.reservations]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedStore();
    setStore(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage error
    }
    setSelectedCampaignIdForCreate(null);
    showToast("Namuna ma'lumotlarga qaytarildi", 'info');
  }, [showToast]);

  const value = useMemo(
    () => ({
      store,
      activeTab,
      setActiveTab,
      selectedCampaignIdForCreate,
      openCreateWithCampaign,
      clearCreateSelection,
      setCashGoal,
      saveCampaign,
      addDemoBuyer,
      createReservation,
      markReservationSold,
      markReservationCancelled,
      resetDemoData,
      toast,
      showToast,
      dismissToast,
    }),
    [
      store,
      activeTab,
      selectedCampaignIdForCreate,
      openCreateWithCampaign,
      clearCreateSelection,
      setCashGoal,
      saveCampaign,
      addDemoBuyer,
      createReservation,
      markReservationSold,
      markReservationCancelled,
      resetDemoData,
      toast,
      showToast,
      dismissToast,
    ]
  );

  return <AyloContext.Provider value={value}>{children}</AyloContext.Provider>;
};

export function useAylo(): AyloContextValue {
  const ctx = useContext(AyloContext);
  if (!ctx) throw new Error('useAylo must be used inside AyloProvider');
  return ctx;
}
