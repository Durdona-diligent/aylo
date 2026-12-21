import React, { useState } from 'react';
import writeXlsxFile from 'write-excel-file';
import { useAylo } from '../context/AyloContext';
import { DEFAULTS, settingsError, adTexts, buildReport, excelRows, buildPdf } from '../utils/stage3';

const input = 'block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm';
const main = 'rounded-xl bg-[#10B981] px-4 py-2 text-sm font-semibold text-white';

export const SettingsPage: React.FC = () => {
  const { store, saveSettings, showToast, resetDemoData } = useAylo();
  const [s, setS] = useState(store.settings ?? DEFAULTS);
  const fields = [['name', 'Do‘kon nomi'], ['address', 'Manzil (ixtiyoriy)'], ['category', 'Faoliyat turi'], ['minMarkup', 'Minimal ustama, %'], ['hours', 'Band qilish muddati, soat'], ['cashTarget', 'Kassa maqsadi, so‘m']] as const;
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Do‘kon sozlamalari</h1>
      {fields.map(([k, label]) => (
        <label key={k} className="block text-sm">{label}
          <input className={input} type={typeof DEFAULTS[k] === 'number' ? 'number' : 'text'} value={s[k]} onChange={(e) => setS({ ...s, [k]: typeof DEFAULTS[k] === 'number' ? Number(e.target.value) : e.target.value })} />
        </label>
      ))}
      <p className="text-sm text-slate-500">Valyuta: UZS. Saqlanganda ustama barcha tovarlarga qo‘llanadi. Muddat yangi buyurtmalarga tegishli. Sotuvlar tarixi o‘zgarmaydi.</p>
      <button className={main} onClick={() => { const err = settingsError(s); if (err) showToast(err, 'warning'); else saveSettings(s); }}>Saqlash</button>
      <section className="border-t border-slate-200 pt-4">
        <p className="mb-2 text-sm text-slate-500">Barcha o‘zgarishlaringiz o‘chib, DEMO namuna ma’lumotlari va standart sozlamalar qayta yuklanadi.</p>
        <button type="button" className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700"
          onClick={() => { if (window.confirm('Barcha o‘zgarishlar o‘chiriladi va DEMO ma’lumotlari qayta yuklanadi. Davom etasizmi?')) { resetDemoData(); setS(DEFAULTS); } }}>
          Demo ma’lumotlarni tiklash
        </button>
      </section>
    </div>
  );
};

export const AdsPage: React.FC = () => {
  const { store, showToast } = useAylo();
  const list = store.campaigns.filter((c) => c.isActive && c.qoldiqSoni > 0);
  const [id, setId] = useState('');
  const c = list.find((x) => x.id === id) ?? list[0];
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Reklama matni yaratish</h1>
      <p className="text-sm text-slate-500">Matnni nusxalab, Telegramga o‘zingiz joylaysiz.</p>
      {!c ? <p>Faol aksiya yo‘q. Avval aksiya yarating.</p> : (
        <>
          <select className={input} value={c.id} onChange={(e) => setId(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          {adTexts(c, store.settings ?? DEFAULTS).map(([title, text]) => (
            <section key={title} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <h2 className="font-bold">{title}</h2>
              <p className="my-2 whitespace-pre-line">{text}</p>
              <button className={main} onClick={() => navigator.clipboard.writeText(text).then(() => showToast('Nusxalandi'), () => showToast('Nusxalab bo‘lmadi, matnni belgilab oling', 'warning'))}>Nusxalash</button>
            </section>
          ))}
        </>
      )}
    </div>
  );
};

export const ExportPanel: React.FC = () => {
  const { store, showToast } = useAylo();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const run = async (kind: 'xlsx' | 'pdf') => {
    if (from && to && from > to) return showToast('Boshlanish sanasi tugash sanasidan keyin', 'warning');
    const report = buildReport(store, from, to);
    try {
      if (kind === 'pdf') buildPdf(report).save('aylo_hisobot.pdf');
      else await writeXlsxFile(excelRows(report) as never, { columns: [{ width: 38 }, { width: 24 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 10 }], fileName: 'aylo_hisobot.xlsx' });
    } catch { showToast('Faylni yaratib bo‘lmadi', 'danger'); }
  };
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="font-bold">Moliyaviy hisobotni yuklab olish</h2>
      <div className="mt-2 flex flex-wrap items-end gap-2 text-sm">
        <label>Boshlanish<input type="date" className={input} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Tugash<input type="date" className={input} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button className={main} onClick={() => run('xlsx')}>Excel</button>
        <button className={main} onClick={() => run('pdf')}>PDF</button>
      </div>
      <p className="mt-2 text-xs text-slate-500">Sana filtri faqat shu fayllarga tegishli. Yalpi foydadan ijara, soliq va boshqa xarajatlar ayirilmagan.</p>
    </section>
  );
};
