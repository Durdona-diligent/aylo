import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import writeXlsxFile from 'write-excel-file/node';
import { DEFAULTS, settingsError, applySettings, expire, adTexts, buildReport, excelRows, buildPdf } from '../src/utils/stage3';
import { createSeedStore } from '../src/data/seedData';

const seed = createSeedStore();
test('sozlama saqlanadi, tarix o‘zgarmaydi', () => {
  const next = JSON.parse(JSON.stringify(applySettings(seed, { ...DEFAULTS, minMarkup: 25, hours: 2 })));
  assert.equal(next.settings.hours, 2);
  assert.equal(next.campaigns[0].minMarginPct, 25);
  assert.deepEqual(next.reservations, seed.reservations);
  assert.ok(settingsError({ ...DEFAULTS, hours: 0 }));
});
test('muddat tugashi', () => {
  const r = { ...seed.reservations[0], status: 'kutilmoqda' as const, expiresAt: '2026-01-01T00:00:00Z' };
  assert.equal(expire([r])[0].expiresLabel, 'Muddati tugadi');
});
test('reklama, hisobot va fayllar', async () => {
  assert.ok(adTexts(seed.campaigns[0], DEFAULTS)[0][1].includes(seed.campaigns[0].name));
  const rep = buildReport(seed, '', '');
  const sold = seed.reservations.filter((r) => r.status === 'sotildi');
  assert.equal(rep.summary[2][1], sold.reduce((a, r) => a + r.price, 0));
  await writeXlsxFile(excelRows(rep) as never, { filePath: '.test-build/r.xlsx' });
  writeFileSync('.test-build/r.pdf', Buffer.from(buildPdf(rep).output('arraybuffer')));
});
