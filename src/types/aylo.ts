export type DealMode = 'foyda' | 'naqd';

export type HealthStatus = 'fast' | 'slow' | 'frozen';

export type ReservationStatus = 'kutilmoqda' | 'sotildi' | 'kelmadi';

export type NavTab = 'dashboard' | 'products' | 'prices' | 'sales' | 'import' | 'settings' | 'ads' | 'ai' | 'create' | 'group' | 'codes' | 'reports';

export interface DiscountTier {
  minBuyers: number;
  price: number;
}

export interface Campaign {
  id: string;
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
  joinedBuyers: number;
  isActive: boolean;
  createdAt: string;
  kelganSana?: string;
  tavsif?: string;
}

export interface PickupReservation {
  id: string;
  code: string;
  campaignId: string;
  itemName: string;
  buyerName: string;
  price: number;
  tannarx: number;
  status: ReservationStatus;
  createdAt: string;
  expiresLabel: string;
  soldAt?: string;
  expiresAt?: string;
}

export interface ShopSettings {
  name: string; address: string; category: string; minMarkup: number; hours: number; cashTarget: number; currency: 'UZS';
}

export interface AyloStore {
  settings?: ShopSettings;
  cashGoal: number;
  campaigns: Campaign[];
  reservations: PickupReservation[];
}

export interface TierValidationResult {
  index: number;
  minBuyers: number;
  price: number;
  marginPct: number;
  belowProfitFloor: boolean;
  belowCashRescueFloor: boolean;
  aboveRegularPrice: boolean;
  notPositive: boolean;
  errorMessage: string | null;
  cautionMessage: string | null;
}

export interface DealValidationSummary {
  mode: DealMode;
  profitFloor: number;
  cashRescueFloor: number;
  isFastMovingWarning: boolean;
  isCashModeRecommended: boolean;
  isCashModeBlockedByAge: boolean;
  hasBlockingErrors: boolean;
  hasAmberCaution: boolean;
  tierResults: TierValidationResult[];
}

export interface ScenarioDatum {
  key: 'instagram' | 'foyda' | 'naqd';
  name: string;
  shortName: string;
  subtitle: string;
  soldQty: number;
  salePrice: number;
  adSpend: number;
  cashBack: number;
  profit: number;
}
