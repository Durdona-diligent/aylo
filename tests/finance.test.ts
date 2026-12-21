import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcCashRescueFloorPrice,
  calcDashboardKPIs,
  calcFrozenCash,
  calcGrossMarginPct,
  calcLiquidationLoss,
  calcMarkupPct,
  calcProfitFloorPrice,
  validateDealTiers,
} from '../src/utils/finance';
import { buildRiskReasons, calcPortfolioTotals, getTopRecommendation } from '../src/utils/aiAnalysis';
import { createSeedStore } from '../src/data/seedData';
import { buildCampaignPerformance, buildFunnel, buildReservationsCsv, frozenByCategory, frozenByRisk } from '../src/utils/reports';

test('minimal himoyalangan narx: 160 000 × 1.20 = 192 000', () => {
  assert.equal(calcProfitFloorPrice(160_000, 20), 192_000);
});

test('naqd pul ochish chegarasi: tannarxning 95% = 152 000', () => {
  assert.equal(calcCashRescueFloorPrice(160_000), 152_000);
});

test('ustama va marja farqlanadi', () => {
  // narx 192 000, tannarx 160 000: ustama 20%, marja 16.7%
  assert.equal(calcMarkupPct(192_000, 160_000), 20);
  assert.equal(calcGrossMarginPct(192_000, 160_000), 16.7);
});

test('muzlagan mablag‘ = qoldiq × tannarx', () => {
  assert.equal(calcFrozenCash(30, 160_000), 4_800_000);
  assert.equal(calcFrozenCash(-5, 160_000), 0);
});

test('likvidatsiya zarari: 152 000 narx, 20 dona -> birlikka 8 000, jami 160 000', () => {
  const r = calcLiquidationLoss({
    tannarx: 160_000,
    qoldiqSoni: 30,
    tiers: [
      { minBuyers: 10, price: 190_000 },
      { minBuyers: 20, price: 152_000 },
    ],
  });
  assert.equal(r.hasLoss, true);
  assert.equal(r.worstLossPerUnit, 8_000);
  assert.equal(r.targetQty, 20);
  assert.equal(r.expectedGrossLoss, 160_000);
  assert.equal(r.tierLosses.length, 1);
});

test('tannarxga teng narx zarar emas', () => {
  const r = calcLiquidationLoss({
    tannarx: 160_000,
    qoldiqSoni: 30,
    tiers: [{ minBuyers: 20, price: 160_000 }],
  });
  assert.equal(r.hasLoss, false);
  assert.equal(r.expectedGrossLoss, 0);
});

test('foyda rejimida chegaradan past narx bloklanadi', () => {
  const v = validateDealTiers({
    tannarx: 160_000,
    oddiyNarx: 300_000,
    yotganKun: 30,
    minMarginPct: 20,
    mode: 'foyda',
    tiers: [{ minBuyers: 5, price: 191_999 }],
  });
  assert.equal(v.hasBlockingErrors, true);
});

test('naqd rejimida 95% dan past narx bloklanadi, 95% da ruxsat', () => {
  const base = { tannarx: 160_000, oddiyNarx: 300_000, yotganKun: 50, minMarginPct: 20, mode: 'naqd' as const };
  assert.equal(validateDealTiers({ ...base, tiers: [{ minBuyers: 5, price: 151_999 }] }).hasBlockingErrors, true);
  assert.equal(validateDealTiers({ ...base, tiers: [{ minBuyers: 5, price: 152_000 }] }).hasBlockingErrors, false);
});

test('KPI: yalpi foyda faqat sotilgan band yozuvlaridan hisoblanadi (seed bilan mos)', () => {
  const store = createSeedStore();
  const k = calcDashboardKPIs(store.campaigns, store.reservations);
  // sotildi: palto 300 000-210 000 = 90 000; kurtka 220 000-160 000 = 60 000
  assert.equal(k.qaytganNaqd, 520_000);
  assert.equal(k.yalpiFoyda, 150_000);
  assert.equal(k.yalpiMarjaPct, Math.round((150_000 / 520_000) * 1000) / 10);
  assert.equal(k.soldCount, 2);
});

test('AYLO tavsiyasi: eng ko‘p mablag‘ muzlagan 45+ kunlik tovar tanlanadi', () => {
  const store = createSeedStore();
  const top = getTopRecommendation(store.campaigns);
  assert.ok(top);
  assert.equal(top.campaign.id, 'qishki-kurtka'); // 30 × 160 000 = 4 800 000 (sviter: 22 × 95 000 = 2 090 000)
  assert.equal(top.tone, 'red');
});

test('xavf sabablari mavjud yozuvlardan olinadi', () => {
  const store = createSeedStore();
  const totals = calcPortfolioTotals(store.campaigns);
  const c = store.campaigns[0];
  const reasons = buildRiskReasons(c, store.reservations, totals);
  assert.ok(reasons.some((r) => r.text.includes(`${c.yotganKun} kun`)));
  assert.ok(reasons.length >= 3);
});

test('funnel: yozuvlardan hisoblanadi (seed: 7 band, 2 sotildi, 1 kelmadi, 4 kutilmoqda)', () => {
  const store = createSeedStore();
  const f = Object.fromEntries(buildFunnel(store.campaigns, store.reservations).map((x) => [x.key, x]));
  assert.equal(f.joined.count, 26); // 6+9+5+4+2 (DEMO)
  assert.equal(f.reserved.count, 7);
  assert.equal(f.sold.count, 2);
  assert.equal(f.noshow.count, 1);
  assert.equal(f.waiting.count, 4);
  assert.equal(f.sold.pctOfPrev, Math.round((2 / 7) * 1000) / 10);
});

test('funnel: bo‘sh ma‘lumotda foiz null (0 ga bo‘lish yo‘q)', () => {
  const f = buildFunnel([], []);
  assert.ok(f.every((x) => x.count === 0 && x.pctOfPrev === null));
});

test('aksiya samaradorligi jami KPI bilan mos keladi', () => {
  const store = createSeedStore();
  const perf = buildCampaignPerformance(store.campaigns, store.reservations);
  const k = calcDashboardKPIs(store.campaigns, store.reservations);
  assert.equal(perf.reduce((s, p) => s + p.grossProfit, 0), k.yalpiFoyda);
  assert.equal(perf.reduce((s, p) => s + p.revenue, 0), k.qaytganNaqd);
});

test('muzlagan mablag‘ xavf va toifa bo‘yicha jami muzlagan mablag‘ga teng', () => {
  const store = createSeedStore();
  const k = calcDashboardKPIs(store.campaigns, store.reservations);
  assert.equal(frozenByRisk(store.campaigns).reduce((s, g) => s + g.frozen, 0), k.muzlaganPul);
  assert.equal(frozenByCategory(store.campaigns).reduce((s, g) => s + g.frozen, 0), k.muzlaganPul);
});

test('CSV: BOM, sarlavha, qator soni va qo‘shtirnoq ekranlash', () => {
  const store = createSeedStore();
  const res = [{ ...store.reservations[0], buyerName: 'Ali "Vali", Jr' }];
  const csv = buildReservationsCsv(res);
  assert.ok(csv.startsWith('\uFEFFKod,'));
  assert.equal(csv.split('\r\n').length, 2);
  assert.ok(csv.includes('"Ali ""Vali"", Jr"'));
});
