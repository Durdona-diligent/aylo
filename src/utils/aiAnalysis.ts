import type { Campaign, PickupReservation } from '../types/aylo';
import {
  calcCashRescueFloorPrice,
  calcFrozenCash,
  calcProfitFloorPrice,
  formatSom,
  getCurrentTierInfo,
  getHealthStatus,
} from './finance';

export type RiskTone = 'green' | 'yellow' | 'red';

export const RISK_LABEL: Record<RiskTone, string> = {
  green: 'Past xavf',
  yellow: 'O‘rta xavf',
  red: 'Yuqori xavf',
};

export function riskToneFromDays(yotganKun: number): RiskTone {
  const status = getHealthStatus(yotganKun);
  if (status === 'fast') return 'green';
  if (status === 'slow') return 'yellow';
  return 'red';
}

export interface RiskReason {
  text: string;
  /** Sabab xavfni oshiradimi (warn) yoki faqat ma'lumot (info) */
  kind: 'warn' | 'ok' | 'info';
}

export interface PortfolioTotals {
  totalFrozen: number;
  totalUnits: number;
}

export function calcPortfolioTotals(campaigns: Campaign[]): PortfolioTotals {
  return {
    totalFrozen: campaigns.reduce((s, c) => s + calcFrozenCash(c.qoldiqSoni, c.tannarx), 0),
    totalUnits: campaigns.reduce((s, c) => s + Math.max(0, c.qoldiqSoni), 0),
  };
}

/**
 * Xavf sabablari faqat mavjud yozuvlardan hisoblanadi (omborda yotgan kun, qoldiq,
 * muzlagan mablag', tasdiqlangan sotuvlar). 14 kunlik sotuv tezligi tarixi hali
 * ulanmagan, shuning uchun u haqda raqam o'ylab topilmaydi.
 */
export function buildRiskReasons(
  campaign: Campaign,
  reservations: PickupReservation[],
  totals: PortfolioTotals
): RiskReason[] {
  const reasons: RiskReason[] = [];
  const days = campaign.yotganKun;
  const frozen = calcFrozenCash(campaign.qoldiqSoni, campaign.tannarx);

  if (days >= 45) {
    reasons.push({
      kind: 'warn',
      text: `Omborda uzoq yotgan: ${days} kun (45+ kun — muzlagan tovar chegarasi).`,
    });
  } else if (days > 20) {
    reasons.push({
      kind: 'warn',
      text: `Sotuv sekinlashgan: ${days} kun omborda (21–44 kun oralig‘i).`,
    });
  } else {
    reasons.push({ kind: 'ok', text: `Omborda atigi ${days} kun — tez aylanyapti.` });
  }

  if (totals.totalUnits > 0 && campaign.qoldiqSoni > 0) {
    const unitShare = Math.round((campaign.qoldiqSoni / totals.totalUnits) * 100);
    if (unitShare >= 25) {
      reasons.push({
        kind: 'warn',
        text: `Qoldiq katta: ${campaign.qoldiqSoni} dona (ombordagi jami qoldiqning ${unitShare}%).`,
      });
    } else {
      reasons.push({
        kind: 'info',
        text: `Qoldiq: ${campaign.qoldiqSoni} dona (jami qoldiqning ${unitShare}%).`,
      });
    }
  }

  if (totals.totalFrozen > 0 && frozen > 0) {
    const moneyShare = Math.round((frozen / totals.totalFrozen) * 100);
    reasons.push({
      kind: moneyShare >= 25 ? 'warn' : 'info',
      text: `Muzlagan mablag‘: ${formatSom(frozen)} (jami muzlagan mablag‘ning ${moneyShare}%).`,
    });
  }

  const sold = reservations.filter(
    (r) => r.campaignId === campaign.id && r.status === 'sotildi'
  ).length;
  const waiting = reservations.filter(
    (r) => r.campaignId === campaign.id && r.status === 'kutilmoqda'
  ).length;
  reasons.push({
    kind: 'info',
    text:
      sold + waiting > 0
        ? `AYLO orqali: ${sold} ta tasdiqlangan sotuv, ${waiting} ta kutilayotgan band.`
        : 'AYLO orqali hali sotuv yoki band yozuvi yo‘q.',
  });

  return reasons;
}

export interface Recommendation {
  title: string;
  detail: string;
  /** keep: narxni saqlash, profit: foyda rejimi, cash: naqd pul ochish */
  action: 'keep' | 'profit' | 'cash';
}

export function buildRecommendation(campaign: Campaign, tone: RiskTone): Recommendation {
  const profitFloor = calcProfitFloorPrice(campaign.tannarx, campaign.minMarginPct);
  const cashFloor = calcCashRescueFloorPrice(campaign.tannarx);
  const tier = getCurrentTierInfo(campaign);

  if (tone === 'green') {
    return {
      action: 'keep',
      title: 'Narxni saqlang',
      detail: `${campaign.name} tez sotilyapti. Chegirma foyda marjasini kamaytirishi mumkin, hozircha aksiya shart emas.`,
    };
  }

  const campaignState = campaign.isActive
    ? campaign.joinedBuyers > 0
      ? ` Aksiya faol: ${campaign.joinedBuyers} ta xaridor qo‘shilgan${
          tier.nextTier ? `, keyingi chegirmagacha ${tier.remainingForNext} ta qoldi` : ', maksimal chegirma ochilgan'
        }.`
      : ' Aksiya faol, ammo hali xaridor qo‘shilmagan.'
    : ' Faol aksiya yo‘q.';

  if (tone === 'yellow') {
    return {
      action: 'profit',
      title: 'Foyda rejimida guruh aksiyasi',
      detail: `Narx ${formatSom(profitFloor)} dan (+${campaign.minMarginPct}% ustama) past tushmasin.${campaignState}`,
    };
  }

  return {
    action: 'cash',
    title: 'Guruhli savdo aksiyasi (Naqd pul ochish)',
    detail:
      `Avval foyda himoyasi narxini (${formatSom(profitFloor)}) sinab ko‘ring. Sotilmasa, narxni ` +
      `${formatSom(cashFloor)} gacha (tannarxning 95%) tushirish mumkin — bu tannarxdan past, ya’ni zarar bilan sotish.` +
      campaignState,
  };
}

export interface TopRecommendation {
  campaign: Campaign;
  tone: RiskTone;
  frozenCash: number;
  recommendation: Recommendation;
  sentence: string;
}

/**
 * Bosh sahifa uchun eng muhim tavsiya: qoldig'i bor, eng ko'p mablag' muzlagan tovar
 * (avval 45+ kun, keyin 21–44 kun). Faqat haqiqiy tovar yozuvlaridan hisoblanadi.
 */
export function getTopRecommendation(campaigns: Campaign[]): TopRecommendation | null {
  const candidates = campaigns
    .filter((c) => c.qoldiqSoni > 0 && riskToneFromDays(c.yotganKun) !== 'green')
    .map((c) => ({
      campaign: c,
      tone: riskToneFromDays(c.yotganKun),
      frozenCash: calcFrozenCash(c.qoldiqSoni, c.tannarx),
    }))
    .sort((a, b) => {
      if (a.tone !== b.tone) return a.tone === 'red' ? -1 : 1;
      return b.frozenCash - a.frozenCash;
    });

  const top = candidates[0];
  if (!top) return null;

  const recommendation = buildRecommendation(top.campaign, top.tone);
  const riskWord = top.tone === 'red' ? 'yuqori' : 'o‘rta';
  const sentence =
    `${top.campaign.name} ${top.campaign.yotganKun} kundan beri omborda. ` +
    `Muzlash xavfi ${riskWord}. ${
      top.tone === 'red'
        ? 'Guruhli savdo aksiyasini yaratishni tavsiya qilamiz.'
        : 'Foyda rejimida guruh aksiyasini ko‘rib chiqing.'
    }`;

  return { ...top, recommendation, sentence };
}
