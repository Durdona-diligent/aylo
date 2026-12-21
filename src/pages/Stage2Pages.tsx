import React, { useState } from 'react';
import { useAylo } from '../context/AyloContext';
import { priceOptions, salesOf, COLUMNS, parseCsv, checkRows, toCampaign, productKey } from '../utils/stage2';

const som = (n: number) => `${Math.round(n).toLocaleString('ru-RU')} so‘m`;
const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm';
const card = 'rounded-2xl border border-slate-200 bg-white p-4 text-sm';
const main = 'rounded-xl bg-[#10B981] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';

export const PricesPage: React.FC = () => {
  const { store, setCampaigns } = useAylo();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Narx tavsiyalari</h1>
      <p className="text-sm text-slate-500">Narxlar formula asosida hisoblanadi. 60 kundan ortiq turgan tovarga muvozanatli, qolganiga foydani himoya qiluvchi narx tavsiya etiladi.</p>
      {!store.campaigns.length && <p>Hali tovar yo‘q. Avval tovar qo‘shing.</p>}
      {store.campaigns.filter((c) => c.tannarx > 0).map((c) => {
        const o = priceOptions(c);
        return (
          <section key={c.id} className={card}>
            <h2 className="font-bold">{c.name}</h2>
            <p>Tannarx: {som(c.tannarx)}. Joriy narx: {som(c.oddiyNarx)}. Himoyalangan minimal narx: {som(o.floor)}.</p>
            {c.oddiyNarx < c.tannarx && <p className="font-bold text-red-600">Joriy narx tannarxdan past!</p>}
            <label>Minimal ustama, % <input className={`${input} !w-24`} type="number" min={0} value={c.minMarginPct}
              onChange={(e) => setCampaigns((all) => all.map((x) => (x.id === c.id ? { ...x, minMarginPct: Math.max(0, Number(e.target.value)) } : x)))} /></label>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {o.rows.map((r) => (
                <div key={r.name} className={`rounded-xl border p-3 ${r === o.recommended ? 'border-[#10B981] bg-emerald-50' : ''}`}>
                  <b>{r.name}{r === o.recommended && ' (tavsiya)'}</b>
                  <p className="text-lg font-bold">{som(r.price)}</p>
                  <p>Dona yalpi foydasi: {som(r.profit)}</p><p>Yalpi foyda marjasi: {r.margin.toFixed(1)}%</p><p>Ustama: {r.markup.toFixed(1)}%</p>
                  {r.price < c.tannarx && <p className="font-bold text-red-600">Tannarxdan past: zarar!</p>}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};

export const SalesPage: React.FC = () => {
  const { store } = useAylo();
  const [f, setF] = useState({ q: '', from: '', to: '', product: '' });
  const [open, setOpen] = useState('');
  const all = salesOf(store.reservations);
  const list = all.filter((s) => `${s.id} ${s.code} ${s.itemName}`.toLowerCase().includes(f.q.toLowerCase()) && (!f.from || s.date >= f.from) && (!f.to || s.date <= f.to) && (!f.product || s.itemName === f.product));
  const sum = (k: 'price' | 'tannarx' | 'profit') => list.reduce((a, s) => a + s[k], 0);
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Sotuv tarixi</h1>
      <div className="grid gap-2 sm:grid-cols-4">
        <input className={input} placeholder="Qidirish" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <input className={input} type="date" aria-label="Boshlanish sanasi" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input className={input} type="date" aria-label="Tugash sanasi" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        <select className={input} value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })}>
          <option value="">Barcha tovarlar</option>
          {[...new Set(all.map((s) => s.itemName))].map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>
      <p className={card}>Sotildi: {list.length} dona. Tushum: {som(sum('price'))}. Tannarx: {som(sum('tannarx'))}. Yalpi foyda: {som(sum('profit'))}.</p>
      {!list.length && <p className="text-sm text-slate-500">Sotuv topilmadi. Sotuv “Buyurtmalar” sahifasida tasdiqlangach paydo bo‘ladi.</p>}
      {list.map((s) => (
        <button key={s.id} className={`${card} block w-full text-left`} onClick={() => setOpen(open === s.id ? '' : s.id)}>
          <b>{s.itemName}</b>: {som(s.price)}, {s.date}
          {open === s.id && (
            <span className="mt-2 block">Sotuv ID: {s.id}<br />Buyurtma kodi: {s.code}<br />Xaridor: {s.buyerName}<br />Miqdor: 1 dona<br />Birlik narxi va tushum: {som(s.price)}<br />Tannarx: {som(s.tannarx)}<br />Yalpi foyda: {som(s.profit)}<br />Aksiya: {store.campaigns.find((c) => c.id === s.campaignId)?.name ?? 'mavjud emas'}</span>
          )}
        </button>
      ))}
    </div>
  );
};

export const ImportPage: React.FC = () => {
  const { store, setCampaigns } = useAylo();
  const [rows, setRows] = useState<unknown[][]>([]);
  const [map, setMap] = useState<number[]>([]);
  const [msg, setMsg] = useState('');

  const load = async (file?: File) => {
    setRows([]); setMsg('');
    if (!file) return;
    try {
      if (!/\.(csv|xlsx)$/i.test(file.name) || file.size > 2e6) throw new Error('Faqat 2 MB gacha .csv yoki .xlsx fayl yuklang');
      const data: unknown[][] = /csv$/i.test(file.name) ? parseCsv(await file.text()) : await (await import('read-excel-file')).default(file);
      if (data.length < 2) throw new Error('Faylda ma’lumot qatori yo‘q');
      const heads = data[0].map((h) => String(h).trim().toLowerCase());
      setMap(COLUMNS.map((c) => heads.indexOf(c.toLowerCase())));
      setRows(data);
    } catch (e) {
      setMsg(`Faylni o‘qib bo‘lmadi: ${(e as Error).message}`);
    }
  };

  const checked = rows.length && map.every((m) => m >= 0) ? checkRows(rows.slice(1), map, store.campaigns) : [];
  const good = checked.filter((r) => !r.errors.length && !r.duplicate);

  const confirm = () => {
    setCampaigns((all) => {
      const keys = new Set(all.map((c) => productKey(c.name, c.category)));
      return [...good.filter((r) => !keys.has(productKey(r.name, r.category))).map((r) => ({ ...toCampaign(r, `cmp-${Date.now()}-${r.line}`), minMarginPct: store.settings?.minMarkup ?? 10 })), ...all];
    });
    setMsg(`Qo‘shildi: ${good.length}. Takror (o‘tkazib yuborildi): ${checked.filter((r) => r.duplicate).length}. Xatoli: ${checked.filter((r) => r.errors.length).length}.`);
    setRows([]);
  };

  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${COLUMNS.join(';')}\nNamuna ko‘ylak;Kiyim;50000;80000;10;2026-11-01\n`)}`;

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Import qilish</h1>
      <a className="text-sm font-semibold text-emerald-700 underline" href={template} download="aylo_namuna.csv">Namuna faylni yuklab olish</a>
      <input className={input} type="file" accept=".csv,.xlsx" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ''; }} />
      {msg && <p className={card} role="status">{msg}</p>}
      {rows.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-3">
          {COLUMNS.map((c, i) => (
            <label key={c} className="text-sm">{c}
              <select className={input} value={map[i]} onChange={(e) => setMap(map.map((m, j) => (j === i ? Number(e.target.value) : m)))}>
                <option value={-1}>Ustunni tanlang</option>
                {rows[0].map((h, j) => <option key={j} value={j}>{String(h)}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      {checked.map((r) => (
        <p key={r.line} className={`${card} ${r.errors.length ? '!border-red-300' : r.duplicate ? '!border-amber-300' : ''}`}>
          {r.line}-qator: {r.name}, {r.category}, {r.tannarx} / {r.oddiyNarx}, {r.qoldiqSoni} dona, {r.kelganSana}. {r.errors.length ? `Xato: ${r.errors.join(', ')}` : r.duplicate ? 'Takror, qo‘shilmaydi' : 'Tayyor'}
        </p>
      ))}
      {rows.length > 0 && <button className={main} disabled={!good.length} onClick={confirm}>{good.length} ta tovarni import qilish</button>}
    </div>
  );
};
