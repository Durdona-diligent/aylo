import { calcCashRescueFloorPrice, calcProfitFloorPrice } from './finance';
import type { Campaign, PickupReservation } from '../types/aylo';

export function priceOptions(c: Pick<Campaign, 'tannarx' | 'oddiyNarx' | 'minMarginPct' | 'yotganKun'>) {
  const floor = calcProfitFloorPrice(c.tannarx, c.minMarginPct);
  const protect = Math.max(c.oddiyNarx, floor);
  const rows = [
    { name: 'Foydani himoya qilish', price: protect },
    { name: 'Muvozanatli savdo', price: Math.round((protect + floor) / 2) },
    { name: 'Tezkor sotuv', price: calcCashRescueFloorPrice(c.tannarx) },
  ].map((r) => ({ ...r, profit: r.price - c.tannarx, margin: ((r.price - c.tannarx) / r.price) * 100, markup: ((r.price - c.tannarx) / c.tannarx) * 100 }));
  // Tavsiya hech qachon himoyalangan narxdan past bo‘lmaydi
  return { floor, rows, recommended: rows[c.yotganKun > 60 ? 1 : 0] };
}

export const salesOf = (list: PickupReservation[]) =>
  list.filter((r) => r.status === 'sotildi').map((r) => ({ ...r, date: new Date(r.soldAt ?? r.createdAt).toLocaleDateString('sv-SE'), profit: r.price - r.tannarx }));

export const COLUMNS = ['Tovar nomi', 'Kategoriya', 'Tannarx', 'Sotuv narxi', 'Qoldiq', 'Kelgan sana'];

export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, '');
  const d = t.split('\n')[0].includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (t[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === d) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (quoted) throw new Error('Faylda yopilmagan qo‘shtirnoq bor');
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export const productKey = (name: string, category: string) => `${name.trim().toLowerCase()}|${category.trim().toLowerCase()}`;

function isoDate(v: unknown): string | null {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v ?? '').trim().replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, '$3-$2-$1');
  const t = Date.parse(s);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s && t <= Date.now() ? s : null;
}

export function checkRows(rows: unknown[][], map: number[], existing: Campaign[]) {
  const seen = new Set(existing.map((c) => productKey(c.name, c.category)));
  return rows.map((row, i) => {
    const [name, category, cost, price, qty, date] = map.map((col) => row[col] ?? '');
    const num = (v: unknown) => (String(v).trim() === '' ? NaN : Number(String(v).replace(/\s/g, '').replace(',', '.')));
    const p = { name: String(name).trim(), category: String(category).trim(), tannarx: num(cost), oddiyNarx: num(price), qoldiqSoni: num(qty), kelganSana: isoDate(date) };
    const errors = [
      !p.name && 'nom bo‘sh', !p.category && 'kategoriya bo‘sh', !(p.tannarx > 0) && 'tannarx musbat son bo‘lishi kerak',
      !(p.oddiyNarx > 0) && 'sotuv narxi musbat son bo‘lishi kerak', !(Number.isInteger(p.qoldiqSoni) && p.qoldiqSoni >= 0) && 'qoldiq manfiy bo‘lmagan butun son bo‘lishi kerak',
      !p.kelganSana && 'sana noto‘g‘ri (YYYY-MM-DD yoki KK.OO.YYYY)',
    ].filter(Boolean) as string[];
    const key = productKey(p.name, p.category);
    const duplicate = !errors.length && seen.has(key);
    if (!errors.length) seen.add(key);
    return { line: i + 2, ...p, errors, duplicate };
  });
}

export function toCampaign(r: ReturnType<typeof checkRows>[number], id: string): Campaign {
  const { name, category, tannarx, oddiyNarx, qoldiqSoni } = r;
  return { id, name, category, tannarx, oddiyNarx, qoldiqSoni, kelganSana: r.kelganSana!, yotganKun: Math.max(0, Math.floor((Date.now() - Date.parse(r.kelganSana!)) / 864e5)),
    location: 'Xonqa', shopName: 'AYLO do‘koni', minMarginPct: 10, mode: 'foyda', joinedBuyers: 0, isActive: false, createdAt: new Date().toISOString(),
    tiers: [[1, 1], [5, 0.95], [10, 0.9]].map(([minBuyers, k]) => ({ minBuyers, price: Math.round(Math.max(tannarx, oddiyNarx * k)) })) };
}
