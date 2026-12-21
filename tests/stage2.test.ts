import test from 'node:test';
import assert from 'node:assert/strict';
import { priceOptions, salesOf, parseCsv, checkRows, toCampaign } from '../src/utils/stage2';
import { calcDashboardKPIs } from '../src/utils/finance';

const rows = parseCsv('a;b;c;d;e;f\nKoylak;Kiyim;100;150;3;2026-01-01\nkoylak;kiyim;100;150;3;2026-01-01\nX;Y;-1;0;-2;2026-02-30');
const res = checkRows(rows.slice(1), [0, 1, 2, 3, 4, 5], []);
test('import: xato va takror', () => {
  assert.equal(res[0].errors.length, 0);
  assert.equal(res[1].duplicate, true);
  assert.equal(res[2].errors.length, 4);
  assert.throws(() => parseCsv('"abc'));
});
test('narx, marja va ustama', () => {
  const o = priceOptions({ tannarx: 100, oddiyNarx: 150, minMarginPct: 10, yotganKun: 1 });
  assert.equal(o.floor, 110);
  assert.equal(o.rows[0].markup, 50);
  assert.ok(Math.abs(o.rows[0].margin - 33.333) < 0.01);
});
test('sotuv jami va dashboard', () => {
  const base = { id: '1', code: '1', campaignId: 'c', itemName: 'K', buyerName: 'A', price: 150, tannarx: 100, createdAt: '2026-01-01', expiresLabel: '' };
  const list = [{ ...base, status: 'sotildi' as const }, { ...base, id: '2', status: 'kutilmoqda' as const }];
  assert.deepEqual(salesOf(list).map((s) => s.profit), [50]);
  const k = calcDashboardKPIs([toCampaign(res[0], 'c')], list);
  assert.equal(k.muzlaganPul, 300);
});
