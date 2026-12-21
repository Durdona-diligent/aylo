import { jsPDF } from 'jspdf';
import { getCurrentTierInfo } from './finance';
import type { AyloStore, Campaign, PickupReservation, ShopSettings } from '../types/aylo';

export const DEFAULTS: ShopSettings = { name: 'AYLO do‘koni', address: '', category: 'Kiyim', minMarkup: 10, hours: 24, cashTarget: 5_000_000, currency: 'UZS' };

export const settingsError = (s: ShopSettings) =>
  !s.name.trim() ? 'Do‘kon nomini kiriting' : !(s.minMarkup >= 0 && s.minMarkup <= 100) ? 'Ustama 0–100% bo‘lsin'
  : !(s.hours >= 1 && s.hours <= 168) ? 'Muddat 1–168 soat bo‘lsin' : !(s.cashTarget >= 100_000) ? 'Kassa maqsadi kamida 100 000 so‘m' : null;

// Faqat tovarlar va maqsad yangilanadi; buyurtma va sotuvlar o‘zgarmaydi
export const applySettings = (store: AyloStore, s: ShopSettings): AyloStore => ({
  ...store, settings: s, cashGoal: s.cashTarget,
  campaigns: store.campaigns.map((c) => ({ ...c, minMarginPct: s.minMarkup, shopName: s.name })),
});

export function expire(list: PickupReservation[], now = Date.now()) {
  let changed = false;
  const next = list.map((r) => {
    if (r.status !== 'kutilmoqda' || !r.expiresAt || Date.parse(r.expiresAt) > now) return r;
    changed = true;
    return { ...r, status: 'kelmadi' as const, expiresLabel: 'Muddati tugadi' };
  });
  return changed ? next : list;
}

const som = (n: number) => `${Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ')} so‘m`;

export function adTexts(c: Campaign, shop: ShopSettings) {
  const now = getCurrentTierInfo(c).currentPrice;
  const next = [...c.tiers].sort((a, b) => a.minBuyers - b.minBuyers).find((t) => t.minBuyers > c.joinedBuyers && t.price < now);
  const more = next ? `Yana ${next.minBuyers - c.joinedBuyers} ta xaridor qo‘shilsa, narx ${som(next.price)} bo‘ladi.` : '';
  const levels = c.tiers.map((t) => `${t.minBuyers} xaridor: ${som(t.price)}`).join('\n');
  const where = [shop.name, shop.address].filter(Boolean).join(', ');
  return [
    ['Qisqa reklama', `${c.name}: hozirgi narx ${som(now)}. ${more}\n${where}`],
    ['Samimiy reklama', `Assalomu alaykum! ${where}da “${c.name}” uchun guruh xaridi ochiq. Hozir ${c.joinedBuyers} kishi qo‘shilgan, narx ${som(now)}.\n${levels}\n${more}`],
    ['Shoshilinch aksiya e’loni', `Diqqat, aksiya! ${c.name}: ${som(now)}. Omborda ${c.qoldiqSoni} dona bor. ${more}\n${where}`],
  ];
}

export function buildReport(store: AyloStore, from: string, to: string) {
  const inRange = (iso: string) => { const d = new Date(iso).toLocaleDateString('sv-SE'); return (!from || d >= from) && (!to || d <= to); };
  const sold = store.reservations.filter((r) => r.status === 'sotildi' && inRange(r.soldAt ?? r.createdAt));
  const made = store.reservations.filter((r) => inRange(r.createdAt));
  const sum = (l: PickupReservation[], k: 'price' | 'tannarx') => l.reduce((a, r) => a + r[k], 0);
  const revenue = sum(sold, 'price'), cogs = sum(sold, 'tannarx');
  const converted = made.filter((r) => r.status === 'sotildi').length;
  const summary: [string, string | number][] = [
    ['Hisobot davri', `${from || 'boshidan'} — ${to || 'bugungacha'}`], ['Tasdiqlangan sotuvlar (dona)', sold.length], ['Tushum (so‘m)', revenue],
    ['Sotilgan tovar tannarxi (so‘m)', cogs], ['Yalpi foyda (so‘m)', revenue - cogs], ['Muzlagan kapital, hozirgi holat (so‘m)', store.campaigns.reduce((a, c) => a + c.tannarx * c.qoldiqSoni, 0)],
    ['Buyurtma konversiyasi', `${converted}/${made.length} (${made.length ? Math.round((converted / made.length) * 100) : 0}%)`],
  ];
  const ids = [...new Set([...store.campaigns.map((c) => c.id), ...sold.map((r) => r.campaignId), ...made.map((r) => r.campaignId)])];
  const products = ids.map((id) => {
    const c = store.campaigns.find((x) => x.id === id), s = sold.filter((r) => r.campaignId === id), m = made.filter((r) => r.campaignId === id);
    return [c?.name ?? (s[0] ?? m[0]).itemName, s.length, sum(s, 'price'), sum(s, 'price') - sum(s, 'tannarx'), `${m.filter((r) => r.status === 'sotildi').length}/${m.length}`, c?.qoldiqSoni ?? 0];
  });
  return { summary, products };
}
export const HEAD = ['Tovar / aksiya', 'Sotildi', 'Tushum', 'Yalpi foyda', 'Konversiya', 'Qoldiq'];
export const NOTE = 'Yalpi foyda sof foyda emas: ijara, soliq va boshqa operatsion xarajatlar ayirilmagan.';

export const excelRows = (r: ReturnType<typeof buildReport>) => {
  const bold = (v: string) => ({ value: v, fontWeight: 'bold' as const });
  const cell = (v: string | number) => (typeof v === 'number' ? { type: Number, value: v, format: '#,##0' } : { type: String, value: v });
  return [[bold('AYLO moliyaviy hisoboti')], ...r.summary.map((row) => row.map(cell)), [cell(NOTE)], [], HEAD.map(bold), ...r.products.map((row) => row.map(cell))];
};

export function buildPdf(r: ReturnType<typeof buildReport>) {
  const doc = new jsPDF();
  let y = 18;
  const line = (text: string, size = 10) => {
    doc.setFontSize(size);
    for (const part of doc.splitTextToSize(text.replace(/[ʻʼ]/g, '‘').replace(/[^\x20-\x7E‘’“”—–]/g, ' '), 180)) {
      if (y > 280) { doc.addPage(); y = 18; }
      doc.text(part, 15, y); y += size * 0.55;
    }
  };
  line('AYLO moliyaviy hisoboti', 16);
  r.summary.forEach(([k, v]) => line(`${k}: ${v}`));
  line(NOTE, 9); y += 4;
  line('Tovar va aksiya natijalari', 13);
  r.products.forEach((p) => line(p.map((v, i) => `${HEAD[i]}: ${v}`).join(' | '), 9));
  return doc;
}
