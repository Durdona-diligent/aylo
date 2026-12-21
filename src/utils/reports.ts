import type { Campaign, PickupReservation } from '../types/aylo';
import { calcFrozenCash, calcReservationProfit } from './finance';
import { riskToneFromDays, RISK_LABEL, type RiskTone } from './aiAnalysis';

export interface FunnelStep {
  key: 'joined' | 'reserved' | 'sold' | 'noshow' | 'waiting';
  label: string;
  count: number;
  /** Oldingi bosqichga nisbatan foiz (hisoblab bo'lmasa null) */
  pctOfPrev: number | null;
  prevLabel: string | null;
}

function pct(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 1000) / 10;
}

/**
 * Funnel faqat haqiqiy yozuvlardan: aksiyaga qo'shilganlar (campaign.joinedBuyers),
 * band qilinganlar (barcha band kodlari), sotib olganlar (status «sotildi»),
 * kelmaganlar (status «kelmadi»), kutilayotganlar. «Do'konga kelish» alohida qayd
 * etilmaydi: kassada tasdiqlangan sotuv = do'konga kelib sotib olgan.
 */
export function buildFunnel(campaigns: Campaign[], reservations: PickupReservation[]): FunnelStep[] {
  const joined = campaigns.reduce((s, c) => s + Math.max(0, c.joinedBuyers), 0);
  const reserved = reservations.length;
  const sold = reservations.filter((r) => r.status === 'sotildi').length;
  const noshow = reservations.filter((r) => r.status === 'kelmadi').length;
  const waiting = reservations.filter((r) => r.status === 'kutilmoqda').length;

  return [
    { key: 'joined', label: 'Aksiyaga qo‘shilganlar', count: joined, pctOfPrev: null, prevLabel: null },
    {
      key: 'reserved',
      label: 'Band qilinganlar',
      count: reserved,
      pctOfPrev: pct(reserved, joined),
      prevLabel: 'qo‘shilganlardan',
    },
    {
      key: 'sold',
      label: 'Do‘konga kelib sotib olganlar',
      count: sold,
      pctOfPrev: pct(sold, reserved),
      prevLabel: 'band qilinganlardan',
    },
    {
      key: 'noshow',
      label: 'Kelmaganlar',
      count: noshow,
      pctOfPrev: pct(noshow, reserved),
      prevLabel: 'band qilinganlardan',
    },
    {
      key: 'waiting',
      label: 'Kutilmoqda',
      count: waiting,
      pctOfPrev: pct(waiting, reserved),
      prevLabel: 'band qilinganlardan',
    },
  ];
}

export interface CampaignPerformance {
  id: string;
  name: string;
  joined: number;
  reserved: number;
  sold: number;
  noshow: number;
  revenue: number;
  grossProfit: number;
  conversionPct: number | null;
}

export function buildCampaignPerformance(
  campaigns: Campaign[],
  reservations: PickupReservation[]
): CampaignPerformance[] {
  return campaigns.map((c) => {
    const mine = reservations.filter((r) => r.campaignId === c.id);
    const sold = mine.filter((r) => r.status === 'sotildi');
    return {
      id: c.id,
      name: c.name,
      joined: c.joinedBuyers,
      reserved: mine.length,
      sold: sold.length,
      noshow: mine.filter((r) => r.status === 'kelmadi').length,
      revenue: sold.reduce((s, r) => s + r.price, 0),
      grossProfit: sold.reduce((s, r) => s + calcReservationProfit(r.price, r.tannarx), 0),
      conversionPct: pct(sold.length, mine.length),
    };
  });
}

export interface FrozenGroup {
  label: string;
  products: number;
  frozen: number;
}

export function frozenByRisk(campaigns: Campaign[]): (FrozenGroup & { tone: RiskTone })[] {
  return (['red', 'yellow', 'green'] as RiskTone[]).map((tone) => {
    const items = campaigns.filter((c) => riskToneFromDays(c.yotganKun) === tone);
    return {
      tone,
      label: RISK_LABEL[tone],
      products: items.length,
      frozen: items.reduce((s, c) => s + calcFrozenCash(c.qoldiqSoni, c.tannarx), 0),
    };
  });
}

export function frozenByCategory(campaigns: Campaign[]): FrozenGroup[] {
  const map = new Map<string, FrozenGroup>();
  for (const c of campaigns) {
    const key = c.category.trim() || 'Boshqa';
    const g = map.get(key) ?? { label: key, products: 0, frozen: 0 };
    g.products += 1;
    g.frozen += calcFrozenCash(c.qoldiqSoni, c.tannarx);
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.frozen - a.frozen);
}

const STATUS_LABEL: Record<PickupReservation['status'], string> = {
  kutilmoqda: 'Kutilmoqda',
  sotildi: 'Sotildi',
  kelmadi: 'Kelmadi',
};

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Band kodlari CSV (UTF-8 BOM bilan, Excel'da o'zbekcha harflar to'g'ri ochiladi). */
export function buildReservationsCsv(reservations: PickupReservation[]): string {
  const header = [
    'Kod',
    'Xaridor',
    'Tovar',
    'Band narxi (so\'m)',
    'Tannarx (so\'m)',
    'Yalpi foyda (so\'m)',
    'Holat',
    'Band qilingan vaqt',
    'Amal qilish muddati (24 soat)',
  ];
  const rows = reservations.map((r) => {
    const created = new Date(r.createdAt);
    const expires = new Date(created.getTime() + 24 * 60 * 60 * 1000);
    return [
      r.code,
      r.buyerName,
      r.itemName,
      r.price,
      r.tannarx,
      calcReservationProfit(r.price, r.tannarx),
      STATUS_LABEL[r.status],
      created.toISOString(),
      expires.toISOString(),
    ];
  });
  return '\uFEFF' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}
