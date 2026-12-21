import React, { useState } from 'react';
import { useAylo } from '../context/AyloContext';
import { riskToneFromDays } from '../utils/aiAnalysis';
import type { Campaign } from '../types/aylo';

const RISK = {
  green: { label: 'Past xavf', cls: 'bg-emerald-50 text-emerald-700', tip: 'Narxni saqlang va sotuvni kuzating.' },
  yellow: { label: 'O‘rta xavf', cls: 'bg-amber-50 text-amber-800', tip: 'Guruh aksiyasini rejalashtiring.' },
  red: { label: 'Yuqori xavf', cls: 'bg-red-50 text-red-700', tip: 'Tannarxdan pastga tushmasdan aksiya boshlang.' },
};
const som = (n: number) => `${Math.round(n).toLocaleString('ru-RU')} so‘m`;
const dayAgo = (d: number) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const EMPTY = { name: '', category: '', tannarx: '', oddiyNarx: '', qoldiqSoni: '', kelganSana: dayAgo(0), tavsif: '' };
const FIELDS: [keyof typeof EMPTY, string, string][] = [
  ['name', 'Tovar nomi', 'text'], ['category', 'Kategoriya', 'text'], ['tannarx', 'Tannarx (so‘m)', 'number'],
  ['oddiyNarx', 'Sotuv narxi (so‘m)', 'number'], ['qoldiqSoni', 'Qoldiq (dona)', 'number'],
  ['kelganSana', 'Omborga kelgan sana', 'date'], ['tavsif', 'Tavsif (ixtiyoriy)', 'text'],
];
const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm';
const btn = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold';
const main = 'rounded-xl bg-[#10B981] px-4 py-2 text-sm font-semibold text-white';

export const ProductsPage: React.FC = () => {
  const { store, setCampaigns, showToast, openCreateWithCampaign } = useAylo();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [risk, setRisk] = useState('');
  const [sort, setSort] = useState('age');
  const [openId, setOpenId] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const list = store.campaigns
    .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) && (!cat || c.category === cat) && (!risk || riskToneFromDays(c.yotganKun) === risk))
    .sort((a, b) => (sort === 'age' ? b.yotganKun - a.yotganKun : b.tannarx * b.qoldiqSoni - a.tannarx * a.qoldiqSoni));
  const item = store.campaigns.find((c) => c.id === openId);

  const edit = (c?: Campaign) => {
    setEditId(c?.id ?? '');
    setForm(c ? { name: c.name, category: c.category, tannarx: String(c.tannarx), oddiyNarx: String(c.oddiyNarx), qoldiqSoni: String(c.qoldiqSoni), kelganSana: c.kelganSana ?? dayAgo(c.yotganKun), tavsif: c.tavsif ?? '' } : EMPTY);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Number(form.tannarx), price = Number(form.oddiyNarx), qty = Number(form.qoldiqSoni);
    if (!form.name.trim() || !form.category.trim() || !(cost > 0) || !(price > 0) || form.qoldiqSoni === '' || !Number.isInteger(qty) || qty < 0 || !form.kelganSana || form.kelganSana > dayAgo(0))
      return showToast('Maydonlarni to‘g‘ri to‘ldiring: narxlar musbat, qoldiq manfiy emas, sana kelajakda emas', 'warning');
    const data = { name: form.name.trim(), category: form.category.trim(), tannarx: cost, oddiyNarx: price, qoldiqSoni: qty, kelganSana: form.kelganSana, tavsif: form.tavsif, yotganKun: Math.max(0, Math.floor((Date.now() - Date.parse(form.kelganSana)) / 864e5)) };
    setCampaigns((all) =>
      editId
        ? all.map((c) => (c.id === editId ? { ...c, ...data } : c))
        : [{ ...data, id: `cmp-${Date.now()}`, location: 'Xonqa', shopName: 'AYLO do‘koni', minMarginPct: store.settings?.minMarkup ?? 10, mode: 'foyda', joinedBuyers: 0, isActive: false, createdAt: new Date().toISOString(),
            tiers: [[1, 1], [5, 0.95], [10, 0.9]].map(([minBuyers, k]) => ({ minBuyers, price: Math.round(Math.max(cost, price * k)) })) }, ...all]
    );
    setEditId(null);
    showToast('Tovar saqlandi');
  };

  const remove = (c: Campaign) => {
    if (store.reservations.some((r) => r.campaignId === c.id && r.status === 'kutilmoqda'))
      return showToast('Bu tovarda kutilayotgan buyurtma bor, o‘chirib bo‘lmaydi', 'warning');
    if (!window.confirm(`“${c.name}” o‘chirilsinmi?`)) return;
    setCampaigns((all) => all.filter((x) => x.id !== c.id));
    setOpenId('');
  };

  if (editId !== null)
    return (
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([key, label, type]) => (
          <label key={key} className="text-sm font-medium">{label}
            <input className={input} type={type} min={0} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          </label>
        ))}
        <div className="flex gap-2 sm:col-span-2">
          <button className={main}>Saqlash</button>
          <button type="button" className={btn} onClick={() => setEditId(null)}>Bekor qilish</button>
        </div>
      </form>
    );

  if (item) {
    const r = RISK[riskToneFromDays(item.yotganKun)];
    return (
      <div className="space-y-4">
        <button className={btn} onClick={() => setOpenId('')}>Ro‘yxatga qaytish</button>
        <h1 className="text-xl font-bold">{item.name} <span className={`rounded-full px-2 py-1 text-xs ${r.cls}`}>{r.label}</span></h1>
        <p className="text-sm text-slate-600">{item.category}. {item.tavsif}</p>
        <dl className="grid grid-cols-2 gap-3 rounded-2xl border bg-white p-4 text-sm sm:grid-cols-3">
          {[['Tannarx', som(item.tannarx)], ['Sotuv narxi', som(item.oddiyNarx)], ['Qoldiq', `${item.qoldiqSoni} dona`], ['Omborda', `${item.yotganKun} kun`], ['Muzlagan kapital', som(item.tannarx * item.qoldiqSoni)], ['Aksiya holati', item.isActive ? 'Faol' : 'Faol emas']].map(([k, v]) => (
            <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        <p className="text-sm">Tovar {item.yotganKun} kundan beri omborda. Tavsiya: {r.tip}</p>
        <h2 className="font-bold">Aksiya simulyatori (taxminiy, ombor o‘zgarmaydi)</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[5, 10, 20].map((n) => {
            const price = [...item.tiers].sort((a, b) => b.minBuyers - a.minBuyers).find((t) => t.minBuyers <= n)?.price ?? item.oddiyNarx;
            const sold = Math.min(n, item.qoldiqSoni), profit = sold * (price - item.tannarx);
            return (
              <div key={n} className="rounded-2xl border bg-white p-4 text-sm">
                <b>{n} xaridor</b>
                <p>Sotiladi: {sold} dona</p><p>Narx: {som(price)}</p><p>Tushum: {som(sold * price)}</p><p>Tannarx jami: {som(sold * item.tannarx)}</p>
                <p className={profit < 0 ? 'font-bold text-red-600' : 'font-bold text-emerald-700'}>{profit < 0 ? 'Zarar' : 'Yalpi foyda'}: {som(Math.abs(profit))}</p>
                <p>Qoladi: {item.qoldiqSoni - sold} dona</p>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={main} onClick={() => openCreateWithCampaign(item.id)}>Aksiya yaratish</button>
          <button className={btn} onClick={() => edit(item)}>Tahrirlash</button>
          <button className={`${btn} text-red-600`} onClick={() => remove(item)}>O‘chirish</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-xl font-bold">Tovarlar</h1><button className={main} onClick={() => edit()}>Tovar qo‘shish</button></div>
      <div className="grid gap-2 sm:grid-cols-4">
        <input className={input} placeholder="Nomi bo‘yicha qidirish" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={input} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Barcha kategoriyalar</option>
          {[...new Set(store.campaigns.map((c) => c.category))].map((x) => <option key={x}>{x}</option>)}
        </select>
        <select className={input} value={risk} onChange={(e) => setRisk(e.target.value)}>
          <option value="">Barcha xavf darajalari</option>
          {Object.entries(RISK).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className={input} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="age">Omborda turgan kuni bo‘yicha</option>
          <option value="cash">Muzlagan kapital bo‘yicha</option>
        </select>
      </div>
      {list.length === 0 && <p className="text-sm text-slate-500">Tovar topilmadi. Qidiruvni o‘zgartiring yoki tovar qo‘shing.</p>}
      {list.map((c) => {
        const r = RISK[riskToneFromDays(c.yotganKun)];
        return (
          <button key={c.id} onClick={() => setOpenId(c.id)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left text-sm">
            <span><b className="block">{c.name}</b>{c.qoldiqSoni} dona, {c.yotganKun} kun, {som(c.tannarx * c.qoldiqSoni)}</span>
            <span className={`shrink-0 rounded-full px-2 py-1 text-xs ${r.cls}`}>{r.label}</span>
          </button>
        );
      })}
    </div>
  );
};
