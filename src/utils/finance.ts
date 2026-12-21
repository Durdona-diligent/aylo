import type {
  Campaign,
  DealMode,
  DealValidationSummary,
  DiscountTier,
  HealthStatus,
  PickupReservation,
  ScenarioDatum,
  TierValidationResult,
} from '../types/aylo';

export const DEFAULT_CASH_GOAL = 6_000_000;
export const DEFAULT_MIN_MARGIN_PCT = 20;
export const CASH_RESCUE_MULTIPLIER = 0.95;
export const FAST_MOVING_MAX_DAYS = 20;
export const FROZEN_MIN_DAYS = 45;

/**
 * Formats integer numbers with thin space separators (Uzbek style): 4 800 000
 */
export function formatNumber(value: number): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return rounded < 0 ? `-${formatted}` : formatted;
}

/**
 * Formats UZS amounts: 4 800 000 so'm
 */
export function formatSom(value: number): string {
  return `${formatNumber(value)} so'm`;
}

/**
 * Formats signed profit/loss values: +600 000 so'm, -80 000 so'm, 0 so'm
 */
export function formatSignedSom(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatNumber(rounded)} so'm`;
  return formatSom(rounded);
}

/**
 * Compact formatter for chart axes (e.g. 2.2 mln, -80 ming)
 */
export function formatCompactSom(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const mln = abs / 1_000_000;
    const str = Number.isInteger(mln) ? mln.toString() : mln.toFixed(1);
    return `${sign}${str} mln`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} ming`;
  }
  return `${sign}${abs}`;
}

/**
 * Product aging classification:
 * - 0-20 kun: fast (green)
 * - 21-44 kun: slow (amber)
 * - 45+ kun: frozen (red)
 */
export function getHealthStatus(yotganKun: number): HealthStatus {
  if (yotganKun <= FAST_MOVING_MAX_DAYS) return 'fast';
  if (yotganKun < FROZEN_MIN_DAYS) return 'slow';
  return 'frozen';
}

export interface HealthMeta {
  status: HealthStatus;
  badgeText: string;
  shortLabel: string;
  recommendedMode: DealMode;
}

export function getHealthMeta(yotganKun: number): HealthMeta {
  const status = getHealthStatus(yotganKun);
  if (status === 'fast') {
    return {
      status,
      badgeText: 'Tez sotilyapti — chegirma shart emas',
      shortLabel: 'Tez sotilyapti',
      recommendedMode: 'foyda',
    };
  }
  if (status === 'slow') {
    return {
      status,
      badgeText: 'Sekinlashgan — Foyda rejimi',
      shortLabel: 'Sekinlashgan',
      recommendedMode: 'foyda',
    };
  }
  return {
    status,
    badgeText: 'Muzlagan tovar — Naqd pul ochish',
    shortLabel: 'Muzlagan tovar',
    recommendedMode: 'naqd',
  };
}

export function calcFrozenCash(qoldiqSoni: number, tannarx: number): number {
  return Math.max(0, Math.round(qoldiqSoni)) * Math.max(0, Math.round(tannarx));
}

export function calcReservationProfit(price: number, tannarx: number): number {
  return Math.round(price) - Math.round(tannarx);
}

/**
 * Minimum allowed price under "Foyda rejimi": tannarx * (1 + minMarginPct / 100)
 */
export function calcProfitFloorPrice(tannarx: number, minMarginPct: number): number {
  if (tannarx <= 0) return 0;
  return Math.round(tannarx * (1 + Math.max(0, minMarginPct) / 100));
}

/**
 * Minimum allowed price under "Naqd pul ochish rejimi": tannarx * 0.95
 */
export function calcCashRescueFloorPrice(tannarx: number): number {
  if (tannarx <= 0) return 0;
  return Math.round(tannarx * CASH_RESCUE_MULTIPLIER);
}

/**
 * Ustama foizi (markup) = (narx - tannarx) / tannarx * 100.
 * Bu YALPI FOYDA MARJASI emas — marja sotuv narxiga nisbatan olinadi (calcGrossMarginPct).
 */
export function calcMarkupPct(price: number, tannarx: number): number {
  if (tannarx <= 0) return 0;
  return Math.round(((price - tannarx) / tannarx) * 1000) / 10;
}

/** Eski nom (ustama foizi) — orqaga moslik uchun saqlangan. */
export const calcMarginPct = calcMarkupPct;

/**
 * Yalpi foyda marjasi = (narx - tannarx) / narx * 100 (sotuv tushumiga nisbatan).
 */
export function calcGrossMarginPct(price: number, tannarx: number): number {
  if (price <= 0) return 0;
  return Math.round(((price - tannarx) / price) * 1000) / 10;
}

export interface LiquidationTierLoss {
  minBuyers: number;
  price: number;
  lossPerUnit: number;
  lossPct: number;
}

export interface LiquidationSummary {
  hasLoss: boolean;
  tierLosses: LiquidationTierLoss[];
  /** Eng past narxli bosqich (maqsadli guruh) bo'yicha */
  worstPrice: number;
  worstLossPerUnit: number;
  targetQty: number;
  expectedGrossLoss: number;
  /** Zaxiraning hammasi shu narxda sotilsa */
  fullStockLoss: number;
}

/**
 * Tannarxdan past narxli bosqichlar bo'yicha aniq zarar hisobi (deterministik).
 * Misol: tannarx 160 000, narx 152 000, 20 dona -> birlikka 8 000, jami 160 000 zarar.
 */
export function calcLiquidationLoss(params: {
  tannarx: number;
  qoldiqSoni: number;
  tiers: DiscountTier[];
}): LiquidationSummary {
  const { tannarx, qoldiqSoni } = params;
  const valid = sortTiers(params.tiers).filter((t) => t.minBuyers > 0 && t.price > 0);
  const tierLosses: LiquidationTierLoss[] = valid
    .filter((t) => tannarx > 0 && t.price < tannarx)
    .map((t) => ({
      minBuyers: t.minBuyers,
      price: t.price,
      lossPerUnit: Math.round(tannarx) - Math.round(t.price),
      lossPct: Math.round(((tannarx - t.price) / tannarx) * 1000) / 10,
    }));

  const top = valid[valid.length - 1];
  const topLoss = top && tannarx > 0 ? Math.max(0, Math.round(tannarx) - Math.round(top.price)) : 0;
  const targetQty = top ? Math.max(0, Math.min(top.minBuyers, Math.round(qoldiqSoni))) : 0;
  const worstPrice = valid.length ? Math.min(...valid.map((t) => t.price)) : 0;
  const worstLossPerUnit = tannarx > 0 ? Math.max(0, Math.round(tannarx) - Math.round(worstPrice)) : 0;

  return {
    hasLoss: tierLosses.length > 0,
    tierLosses,
    worstPrice,
    worstLossPerUnit,
    targetQty,
    expectedGrossLoss: topLoss * targetQty,
    fullStockLoss: worstLossPerUnit * Math.max(0, Math.round(qoldiqSoni)),
  };
}

export function calcDiscountPct(price: number, oddiyNarx: number): number {
  if (oddiyNarx <= 0 || price >= oddiyNarx) return 0;
  return Math.round(((oddiyNarx - price) / oddiyNarx) * 100);
}

export function sortTiers(tiers: DiscountTier[]): DiscountTier[] {
  return [...tiers].sort((a, b) => a.minBuyers - b.minBuyers);
}

/**
 * Deterministic Profit Floor Guard validation for Deal Creator screen.
 */
export function validateDealTiers(params: {
  tannarx: number;
  oddiyNarx: number;
  yotganKun: number;
  minMarginPct: number;
  mode: DealMode;
  tiers: DiscountTier[];
}): DealValidationSummary {
  const { tannarx, oddiyNarx, yotganKun, minMarginPct, mode, tiers } = params;
  const profitFloor = calcProfitFloorPrice(tannarx, minMarginPct);
  const cashRescueFloor = calcCashRescueFloorPrice(tannarx);
  const isFastMovingWarning = yotganKun <= FAST_MOVING_MAX_DAYS;
  const isCashModeRecommended = yotganKun >= FROZEN_MIN_DAYS;
  const isCashModeBlockedByAge = mode === 'naqd' && yotganKun < FROZEN_MIN_DAYS;

  const tierResults: TierValidationResult[] = tiers.map((tier, index) => {
    const notPositive = tier.price <= 0 || tier.minBuyers <= 0;
    const aboveRegularPrice = oddiyNarx > 0 && tier.price > oddiyNarx;
    const belowProfitFloor = tannarx > 0 && tier.price < profitFloor;
    const belowCashRescueFloor = tannarx > 0 && tier.price < cashRescueFloor;
    const marginPct = calcMarkupPct(tier.price, tannarx);

    let errorMessage: string | null = null;
    let cautionMessage: string | null = null;

    if (notPositive) {
      errorMessage = "Xaridor soni va narx 0 dan katta bo'lishi kerak";
    } else if (aboveRegularPrice) {
      errorMessage = `Guruh narxi oddiy narxdan (${formatSom(oddiyNarx)}) oshmasligi kerak`;
    } else if (mode === 'foyda' && belowProfitFloor) {
      errorMessage = `Foyda chegarasidan past! Minimal narx: ${formatSom(profitFloor)} (+${minMarginPct}% ustama)`;
    } else if (mode === 'naqd') {
      if (belowCashRescueFloor) {
        errorMessage = `Naqd pul ochish chegarasidan past! Minimal narx: ${formatSom(cashRescueFloor)} (tannarxning 95% qismi)`;
      } else if (belowProfitFloor) {
        cautionMessage = 'Eski zaxiradan naqd pul qutqarish rejimi';
      }
    }

    return {
      index,
      minBuyers: tier.minBuyers,
      price: tier.price,
      marginPct,
      belowProfitFloor,
      belowCashRescueFloor,
      aboveRegularPrice,
      notPositive,
      errorMessage,
      cautionMessage,
    };
  });

  const hasBlockingErrors =
    tannarx <= 0 ||
    oddiyNarx <= 0 ||
    oddiyNarx < tannarx ||
    tiers.length === 0 ||
    tierResults.some((t) => t.errorMessage !== null);

  const hasAmberCaution =
    mode === 'naqd' ||
    isFastMovingWarning ||
    tierResults.some((t) => t.cautionMessage !== null);

  return {
    mode,
    profitFloor,
    cashRescueFloor,
    isFastMovingWarning,
    isCashModeRecommended,
    isCashModeBlockedByAge,
    hasBlockingErrors,
    hasAmberCaution,
    tierResults,
  };
}

export interface CurrentTierInfo {
  currentPrice: number;
  activeTier: DiscountTier | null;
  nextTier: DiscountTier | null;
  maxTargetBuyers: number;
  progressPct: number;
  unlockedDiscountPct: number;
  remainingForNext: number;
  isFullTargetReached: boolean;
}

export function getCurrentTierInfo(campaign: Campaign): CurrentTierInfo {
  const sorted = sortTiers(campaign.tiers);
  let activeTier: DiscountTier | null = null;
  let nextTier: DiscountTier | null = null;

  for (const tier of sorted) {
    if (campaign.joinedBuyers >= tier.minBuyers) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }

  const currentPrice = activeTier ? activeTier.price : campaign.oddiyNarx;
  const maxTargetBuyers =
    sorted.length > 0 ? sorted[sorted.length - 1].minBuyers : Math.max(1, campaign.qoldiqSoni);
  const progressPct = Math.min(100, Math.round((campaign.joinedBuyers / maxTargetBuyers) * 100));
  const unlockedDiscountPct = calcDiscountPct(currentPrice, campaign.oddiyNarx);
  const remainingForNext = nextTier ? Math.max(0, nextTier.minBuyers - campaign.joinedBuyers) : 0;
  const isFullTargetReached = sorted.length > 0 && campaign.joinedBuyers >= maxTargetBuyers;

  return {
    currentPrice,
    activeTier,
    nextTier,
    maxTargetBuyers,
    progressPct,
    unlockedDiscountPct,
    remainingForNext,
    isFullTargetReached,
  };
}

export interface DealProjection {
  targetQty: number;
  targetPrice: number;
  projectedCashBack: number;
  projectedProfit: number;
  frozenCashUnlocked: number;
  unlockedPct: number;
  remainingStockAfter: number;
}

/**
 * Live preview projection when the selected target tier fills.
 */
export function calcDealProjection(params: {
  tannarx: number;
  qoldiqSoni: number;
  tiers: DiscountTier[];
}): DealProjection {
  const { tannarx, qoldiqSoni, tiers } = params;
  const sorted = sortTiers(tiers).filter((t) => t.minBuyers > 0 && t.price > 0);
  if (sorted.length === 0 || qoldiqSoni <= 0 || tannarx <= 0) {
    return {
      targetQty: 0,
      targetPrice: 0,
      projectedCashBack: 0,
      projectedProfit: 0,
      frozenCashUnlocked: 0,
      unlockedPct: 0,
      remainingStockAfter: Math.max(0, qoldiqSoni),
    };
  }

  const topTier = sorted[sorted.length - 1];
  const targetQty = Math.min(topTier.minBuyers, qoldiqSoni);
  const targetPrice = topTier.price;
  const projectedCashBack = targetQty * targetPrice;
  const projectedProfit = targetQty * (targetPrice - tannarx);
  const frozenCashUnlocked = targetQty * tannarx;
  const unlockedPct = Math.min(100, Math.round((targetQty / qoldiqSoni) * 100));

  return {
    targetQty,
    targetPrice,
    projectedCashBack,
    projectedProfit,
    frozenCashUnlocked,
    unlockedPct,
    remainingStockAfter: Math.max(0, qoldiqSoni - targetQty),
  };
}

export interface DashboardKPIs {
  muzlaganPul: number;
  qaytganNaqd: number;
  yalpiFoyda: number;
  /** Yalpi foyda marjasi = yalpi foyda / sotuv tushumi * 100 (sotuv bo'lmasa null) */
  yalpiMarjaPct: number | null;
  reklamaXarajati: number;
  totalUnitsLeft: number;
  soldCount: number;
  pendingCount: number;
  cancelledCount: number;
  frozenItemsCount: number;
}

export function calcDashboardKPIs(
  campaigns: Campaign[],
  reservations: PickupReservation[]
): DashboardKPIs {
  const muzlaganPul = campaigns.reduce(
    (sum, item) => sum + calcFrozenCash(item.qoldiqSoni, item.tannarx),
    0
  );
  const totalUnitsLeft = campaigns.reduce((sum, item) => sum + Math.max(0, item.qoldiqSoni), 0);
  const frozenItemsCount = campaigns.filter(
    (item) => getHealthStatus(item.yotganKun) === 'frozen' && item.qoldiqSoni > 0
  ).length;

  let qaytganNaqd = 0;
  let yalpiFoyda = 0;
  let soldCount = 0;
  let pendingCount = 0;
  let cancelledCount = 0;

  for (const res of reservations) {
    if (res.status === 'sotildi') {
      qaytganNaqd += res.price;
      yalpiFoyda += calcReservationProfit(res.price, res.tannarx);
      soldCount += 1;
    } else if (res.status === 'kutilmoqda') {
      pendingCount += 1;
    } else {
      cancelledCount += 1;
    }
  }

  return {
    muzlaganPul,
    qaytganNaqd,
    yalpiFoyda,
    yalpiMarjaPct: qaytganNaqd > 0 ? Math.round((yalpiFoyda / qaytganNaqd) * 1000) / 10 : null,
    reklamaXarajati: 0, // AYLO charges zero upfront ad spend
    totalUnitsLeft,
    soldCount,
    pendingCount,
    cancelledCount,
    frozenItemsCount,
  };
}

export function calcGoalProgressPct(recoveredCash: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(100, Math.round((Math.max(0, recoveredCash) / goal) * 100));
}

/**
 * DEMO jacket scenario constants (30 jackets, 160 000 tannarx, 300 000 regular price = 4 800 000 frozen)
 */
export const DEMO_SCENARIO_BASE = {
  itemName: 'Qishki Kurtka',
  qty: 30,
  tannarx: 160_000,
  oddiyNarx: 300_000,
  frozenCash: 30 * 160_000,
};

export function getDemoScenarioComparison(): ScenarioDatum[] {
  const { tannarx } = DEMO_SCENARIO_BASE;

  // Instagram Ads: 500 000 ad spend, 3 sold at 300 000
  const igSold = 3;
  const igPrice = 300_000;
  const igSpend = 500_000;
  const igCashBack = igSold * igPrice - igSpend; // 400 000
  const igProfit = igSold * (igPrice - tannarx) - igSpend; // -80 000

  // AYLO Foyda rejimi: 10 sold at 220 000
  const foydaSold = 10;
  const foydaPrice = 220_000;
  const foydaCashBack = foydaSold * foydaPrice; // 2 200 000
  const foydaProfit = foydaSold * (foydaPrice - tannarx); // +600 000

  // AYLO Naqd pul ochish: 20 sold at 160 000
  const naqdSold = 20;
  const naqdPrice = 160_000;
  const naqdCashBack = naqdSold * naqdPrice; // 3 200 000
  const naqdProfit = naqdSold * (naqdPrice - tannarx); // 0

  return [
    {
      key: 'instagram',
      name: 'Instagram Ads',
      shortName: 'Instagram Ads',
      subtitle: '500 000 reklama, 3 ta × 300 000',
      soldQty: igSold,
      salePrice: igPrice,
      adSpend: igSpend,
      cashBack: igCashBack,
      profit: igProfit,
    },
    {
      key: 'foyda',
      name: 'AYLO Foyda rejimi',
      shortName: 'AYLO Foyda',
      subtitle: '10 ta × 220 000',
      soldQty: foydaSold,
      salePrice: foydaPrice,
      adSpend: 0,
      cashBack: foydaCashBack,
      profit: foydaProfit,
    },
    {
      key: 'naqd',
      name: 'AYLO Naqd pul ochish',
      shortName: 'AYLO Naqd',
      subtitle: '20 ta × 160 000',
      soldQty: naqdSold,
      salePrice: naqdPrice,
      adSpend: 0,
      cashBack: naqdCashBack,
      profit: naqdProfit,
    },
  ];
}

export function buildTelegramPromoText(campaign: Campaign): string {
  const info = getCurrentTierInfo(campaign);
  const tierLines = sortTiers(campaign.tiers)
    .map(
      (t) =>
        `• ${t.minBuyers}+ xaridor → ${formatSom(t.price)} (-${calcDiscountPct(t.price, campaign.oddiyNarx)}%)`
    )
    .join('\n');

  const nextLine = info.nextTier
    ? `Keyingi chegirmagacha atigi ${info.remainingForNext} ta xaridor qoldi!`
    : `Maksimal chegirma ochildi!`;

  return [
    `GURUH AKSIYASI — ${campaign.name} (${campaign.location})`,
    `${campaign.shopName} do'konida birgalikda olsangiz arzonroq!`,
    '',
    `Oddiy narx: ${formatSom(campaign.oddiyNarx)}`,
    `Hozirgi narx: ${formatSom(info.currentPrice)} (${campaign.joinedBuyers} kishi qo'shildi)`,
    '',
    'Chegirma bosqichlari:',
    tierLines,
    '',
    nextLine,
    `Qolgan soni: ${campaign.qoldiqSoni} dona`,
    `Olib ketish muddati: 24 soat`,
    `To'lov do'kon kassasida — onlayn to'lov yo'q.`,
  ].join('\n');
}

export function generateUniqueCode(existingCodes: string[]): string {
  const used = new Set(existingCodes);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = Math.floor(1000 + Math.random() * 9000).toString();
    if (!used.has(candidate)) return candidate;
  }
  return Date.now().toString().slice(-4);
}
