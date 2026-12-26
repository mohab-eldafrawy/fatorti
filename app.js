'use strict';
/* «فاتورتي» — مولّد فواتير وإيصالات عربي. كل حاجة في المتصفح، بلا سيرفر. */

/* ================= helpers ================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const money = (n) => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || ''); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const BRAND = 'فاتورتي';
const SITE = 'mohab-eldafrawy.github.io/fatorti';

/* ================= المبلغ بالحروف ================= */
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUND = ['', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة'];

function threeWords(n) {
  const parts = [];
  const h = Math.floor(n / 100), rest = n % 100;
  if (h) parts.push(HUND[h]);
  if (rest) {
    if (rest < 20) parts.push(ONES[rest]);
    else {
      const t = Math.floor(rest / 10), o = rest % 10;
      parts.push(o ? ONES[o] + ' و' + TENS[t] : TENS[t]);
    }
  }
  return parts.join(' و');
}

function scaleWord(n, one, two, few, many, plain) {
  if (n === 1) return one;
  if (n === 2) return two;
  const w = threeWords(n);
  if (n >= 3 && n <= 10) return w + ' ' + few;
  if (plain && n % 100 === 0) return w + ' ' + plain;
  return w + ' ' + many;
}

function intWords(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return 'صفر';
  const groups = [];
  const units = [
    { size: 1e9, one: 'مليار', two: 'ملياران', few: 'مليارات', many: 'مليارًا', plain: 'مليار' },
    { size: 1e6, one: 'مليون', two: 'مليونان', few: 'ملايين', many: 'مليونًا', plain: 'مليون' },
    { size: 1e3, one: 'ألف', two: 'ألفان', few: 'آلاف', many: 'ألفًا', plain: 'ألف' }
  ];
  let rest = n;
  for (const u of units) {
    const q = Math.floor(rest / u.size);
    if (q > 0) { groups.push(scaleWord(q, u.one, u.two, u.few, u.many, u.plain)); rest -= q * u.size; }
  }
  if (rest > 0) groups.push(threeWords(rest));
  return groups.join(' و');
}

function currencyWords(n, forms) {
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  const w = intWords(n);
  if (n >= 3 && n <= 10) return w + ' ' + forms.few;
  return w + ' ' + forms.many;
}

function tafqit(value) {
  const v = r2(value);
  const pounds = Math.floor(v);
  const piasters = Math.round((v - pounds) * 100);
  let out = currencyWords(pounds, { one: 'جنيه مصري واحد', two: 'جنيهان مصريان', few: 'جنيهات مصرية', many: 'جنيهًا مصريًا' });
  if (piasters > 0) out += ' و' + currencyWords(piasters, { one: 'قرش واحد', two: 'قرشان', few: 'قروش', many: 'قرشًا' });
  return 'فقط وقدره ' + out + ' لا غير';
}

/* ================= QR (مكتبة محلية) ================= */
function qrMatrix(text) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q;
}

function qrSVG(text, size) {
  let n, q;
  try { q = qrMatrix(text); n = q.getModuleCount(); } catch (e) { return ''; }
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#0f172a"/></svg>`;
}

function qrPayload(d, total) {
  const parts = [];
  if (d.biz.name) parts.push(d.biz.name);
  parts.push('فاتورة ' + d.no);
  parts.push(fmtDate(d.date));
  parts.push(money(total) + ' ج.م');
  if (d.biz.phone) parts.push(d.biz.phone);
  return parts.join(' | ');
}

/* ================= storage ================= */
const KEY = 'fatorti.v1';
const DEF = { biz: { name: '', phone: '', addr: '', tax: '', cr: '' }, clients: [], services: [], invoices: [], counter: 1, draft: null, vat: { on: true, rate: 14 } };

function blankDraft() {
  return { no: String(S.counter).padStart(4, '0'), date: todayISO(), client: { name: '', phone: '' }, items: [{ d: '', q: 1, p: 0 }], disc: 0, discUnit: 'egp', vatOn: S.vat.on, vatRate: S.vat.rate };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEF));
    const o = JSON.parse(raw);
    const s = Object.assign(JSON.parse(JSON.stringify(DEF)), o);
    s.biz = Object.assign({ name: '', phone: '', addr: '', tax: '', cr: '' }, o.biz || {});
    s.vat = Object.assign({ on: true, rate: 14 }, o.vat || {});
    return s;
  } catch (e) { return JSON.parse(JSON.stringify(DEF)); }
}
let S = load();
if (!S.draft) S.draft = blankDraft();
let saveTimer = null;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 250); }

/* ================= حساب ================= */
function calc(d) {
  const items = (d.items || []).map((it) => ({ d: it.d, q: Number(it.q) || 0, p: Number(it.p) || 0, t: r2((Number(it.q) || 0) * (Number(it.p) || 0)) }));
  const sub = r2(items.reduce((a, b) => a + b.t, 0));
  let disc = Number(d.disc) || 0;
  disc = d.discUnit === 'pct' ? r2(sub * disc / 100) : r2(disc);
  if (disc > sub) disc = sub;
  const base = r2(sub - disc);
  const rate = Number(d.vatRate) || 0;
  const vat = d.vatOn ? r2(base * rate / 100) : 0;
  const total = r2(base + vat);
  return { items, sub, disc, base, vat, total };
}

/* ================= عرض الفاتورة ================= */
function invoiceHTML(d) {
  const c = calc(d);
  const rows = c.items.length && c.items.some((i) => i.d || i.t) ? c.items : [];
  const body = rows.map((it, i) => `<tr><td class="num">${i + 1}</td><td class="desc">${esc(it.d || '—')}</td><td class="num">${it.q}</td><td class="num">${money(it.p)}</td><td class="num strong">${money(it.t)}</td></tr>`).join('');
  const discRow = c.disc ? `<div class="trow"><span>الخصم${d.discUnit === 'pct' ? ` (${Number(d.disc)}%)` : ''}</span><span>- ${money(c.disc)}</span></div>` : '';
  const vatRow = d.vatOn ? `<div class="trow"><span>ضريبة القيمة المضافة (${Number(d.vatRate) || 0}%)</span><span>${money(c.vat)}</span></div>` : `<div class="trow"><span>ضريبة القيمة المضافة</span><span>بدون</span></div>`;
  return `<div class="sheet" id="sheet">
  <div class="sheet-accent"></div>
  <div class="sheet-head">
    <div class="biz">
      <div class="biz-name">${esc(d.biz.name || 'اسم المحل')}</div>
      ${d.biz.phone ? `<div class="biz-line">${esc(d.biz.phone)}</div>` : ''}
      ${d.biz.addr ? `<div class="biz-line">${esc(d.biz.addr)}</div>` : ''}
      ${d.biz.tax ? `<div class="biz-line">الرقم الضريبي: ${esc(d.biz.tax)}</div>` : ''}
      ${d.biz.cr ? `<div class="biz-line">السجل التجاري: ${esc(d.biz.cr)}</div>` : ''}
    </div>
    <div class="inv">
      <div class="inv-title">فاتورة</div>
      <div class="inv-meta">رقم <b>${esc(d.no)}</b></div>
      <div class="inv-meta">${esc(fmtDate(d.date))}</div>
    </div>
  </div>
  <div class="sheet-client">
    <div><span class="lbl">السيد/ة:</span> <span class="val">${esc(d.client.name || '—')}</span></div>
    ${d.client.phone ? `<div class="cl-phone"><span class="lbl">موبايل:</span> ${esc(d.client.phone)}</div>` : ''}
  </div>
  <table class="items">
    <thead><tr><th class="num">#</th><th class="desc">الوصف</th><th class="num">الكمية</th><th class="num">السعر</th><th class="num">الإجمالي</th></tr></thead>
    <tbody>${body || '<tr><td colspan="5" class="empty-row">مفيش بنود لسه</td></tr>'}</tbody>
  </table>
  <div class="sheet-bottom">
    <div class="qr">
      ${qrSVG(qrPayload(d, c.total), 108)}
      <div class="qr-cap">بيانات الفاتورة</div>
    </div>
    <div class="totals">
      <div class="trow"><span>المجموع</span><span>${money(c.sub)}</span></div>
      ${discRow}
      ${vatRow}
      <div class="trow grand"><span>الإجمالي</span><span>${money(c.total)} ج.م</span></div>
    </div>
  </div>
  <div class="words">${esc(tafqit(c.total))}</div>
  <div class="sheet-foot">اتعملت مجانًا بـ«${BRAND}» · ${SITE}</div>
</div>`;
}

/* ================= نموذج الفاتورة ================= */
function renderItems() {
  const box = $('#items');
  const d = S.draft;
  box.innerHTML = d.items.map((it, i) => `
    <div class="item" data-i="${i}">
      <input class="i-d" data-k="d" list="services-dl" placeholder="الوصف — مثال: تركيب سخان" value="${esc(it.d)}">
      <div class="item-row">
        <label class="mini-f"><span>كمية</span><input class="i-q" data-k="q" inputmode="decimal" value="${it.q}"></label>
        <label class="mini-f"><span>سعر</span><input class="i-p" data-k="p" inputmode="decimal" value="${it.p}"></label>
        <div class="item-total"><span>الإجمالي</span><b>${money((Number(it.q) || 0) * (Number(it.p) || 0))}</b></div>
        <button class="del" data-del="${i}" title="امسح البند">✕</button>
      </div>
    </div>`).join('');
  $('#items-count').textContent = d.items.length ? `${d.items.length} بند` : '';
}

function renderForm() {
  const d = S.draft;
  $('#biz-name').value = d.biz.name || '';
  $('#biz-phone').value = d.biz.phone || '';
  $('#biz-addr').value = d.biz.addr || '';
  $('#biz-tax').value = d.biz.tax || '';
  $('#biz-cr').value = d.biz.cr || '';
  $('#cl-name').value = d.client.name || '';
  $('#cl-phone').value = d.client.phone || '';
  $('#inv-no').value = d.no || '';
  $('#inv-date').value = d.date || todayISO();
  $('#disc').value = d.disc || 0;
  $('#disc-unit').value = d.discUnit || 'egp';
  $('#vat-rate').value = d.vatRate != null ? d.vatRate : 14;
  $('#vat-on').checked = !!d.vatOn;
  renderItems();
  renderChips();
  renderSum();
}

function renderSum() {
  const c = calc(S.draft);
  const d = S.draft;
  $('#sum').innerHTML = `
    <div class="trow"><span>المجموع</span><span>${money(c.sub)}</span></div>
    ${c.disc ? `<div class="trow"><span>الخصم</span><span>- ${money(c.disc)}</span></div>` : ''}
    <div class="trow"><span>ضريبة القيمة المضافة${d.vatOn ? ` (${Number(d.vatRate) || 0}%)` : ''}</span><span>${d.vatOn ? money(c.vat) : 'بدون'}</span></div>
    <div class="trow grand"><span>الإجمالي</span><span>${money(c.total)} ج.م</span></div>`;
  $('#words-live').textContent = tafqit(c.total);
}

function renderChips() {
  const cc = $('#client-chips');
  const list = (S.clients || []).slice(-8).reverse();
  cc.innerHTML = list.length ? list.map((c, i) => `<button class="chip" data-client="${esc(c.id)}">${esc(c.name)}</button>`).join('') : '';
  cc.classList.toggle('empty', !list.length);
  const sc = $('#service-chips');
  const sv = (S.services || []).slice(-8).reverse();
  sc.innerHTML = sv.length ? sv.map((s) => `<button class="chip" data-service="${esc(s.id)}">${esc(s.d)} · ${money(s.p)}</button>`).join('') : '';
  sc.classList.toggle('empty', !sv.length);
  const dl = $('#services-dl');
  if (dl) dl.innerHTML = (S.services || []).map((s) => `<option value="${esc(s.d)}"></option>`).join('');
}

/* ================= دفتر ================= */
function renderBook() {
  const cl = (S.clients || []).slice().reverse();
  $('#clients-list').innerHTML = cl.length ? cl.map((c) => `
    <div class="row-item">
      <div class="ri-main"><b>${esc(c.name)}</b><span>${esc(c.phone || '')}</span></div>
      <button class="mini" data-use-client="${esc(c.id)}">استخدم</button>
      <button class="del" data-del-client="${esc(c.id)}">✕</button>
    </div>`).join('') : '<div class="empty">لسه مفيش عملاء محفوظين</div>';
  const sv = (S.services || []).slice().reverse();
  $('#services-list').innerHTML = sv.length ? sv.map((s) => `
    <div class="row-item">
      <div class="ri-main"><b>${esc(s.d)}</b><span>${money(s.p)} ج.م</span></div>
      <button class="mini" data-use-service="${esc(s.id)}">+ بند</button>
      <button class="del" data-del-service="${esc(s.id)}">✕</button>
    </div>`).join('') : '<div class="empty">لسه مفيش خدمات محفوظة</div>';
}

function renderSaved() {
  const list = (S.invoices || []).slice().reverse();
  $('#saved-list').innerHTML = list.length ? list.map((inv) => `
    <div class="row-item saved">
      <div class="ri-main"><b>فاتورة ${esc(inv.no)} — ${esc(inv.client.name || 'بدون اسم')}</b><span>${esc(fmtDate(inv.date))} · ${money(inv.total)} ج.م</span></div>
      <button class="mini" data-open-inv="${esc(inv.id)}">شوف</button>
      <button class="del" data-del-inv="${esc(inv.id)}">✕</button>
    </div>`).join('') : '<div class="empty">لسه مفيش فواتير محفوظة — أي فاتورة تطبعها أو تبعتها بتتحفظ هنا لوحدها</div>';
}

/* ================= التنقل ================= */
function show(view) {
  ['form', 'book', 'saved', 'preview'].forEach((v) => $('#view-' + v).classList.toggle('hidden', v !== view));
  $$('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
  const ab = $('#actionbar'); if (ab) ab.classList.toggle('hidden', view !== 'form');
  window.scrollTo(0, 0);
  if (view === 'book') renderBook();
  if (view === 'saved') renderSaved();
}

/* ================= معاينة ================= */
let previewData = null;

function openPreview(d) {
  previewData = JSON.parse(JSON.stringify(d));
  previewData.biz = Object.assign({}, S.biz, d.biz || {});
  $('#sheet-wrap').innerHTML = invoiceHTML(previewData);
  show('preview');
}

function archive(d) {
  const c = calc(d);
  if (!d.id) d.id = uid();
  const snap = JSON.parse(JSON.stringify(d));
  snap.biz = Object.assign({}, S.biz);
  const exists = (S.invoices || []).find((x) => x.id === snap.id);
  const rec = { id: snap.id || uid(), no: snap.no, date: snap.date, client: snap.client, total: c.total, data: snap };
  if (exists) Object.assign(exists, rec); else S.invoices.push(rec);
  if (S.invoices.length > 200) S.invoices = S.invoices.slice(-200);
  // احفظ العميل والخدمات الجديدة
  const nm = (snap.client.name || '').trim();
  if (nm && !(S.clients || []).some((c2) => c2.name.trim() === nm)) {
    S.clients.push({ id: uid(), name: nm, phone: (snap.client.phone || '').trim() });
  } else if (nm) {
    const ex = S.clients.find((c2) => c2.name.trim() === nm);
    if (!ex.phone && snap.client.phone) ex.phone = snap.client.phone.trim();
  }
  snap.items.forEach((it) => {
    const dd = (it.d || '').trim();
    if (dd && !(S.services || []).some((s) => s.d.trim() === dd)) S.services.push({ id: uid(), d: dd, p: Number(it.p) || 0 });
  });
  save();
}

/* ================= صورة للواتساب ================= */
function wrapText(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function renderCanvas(d) {
  const c = calc(d);
  const W = 1080, M = 64, CW = W - M * 2;
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  const F = (size, weight) => `${weight || 400} ${size}px Cairo, "Segoe UI", Tahoma, sans-serif`;
  const setT = (size, weight, color, align) => { ctx.font = F(size, weight); ctx.fillStyle = color; ctx.textAlign = align || 'right'; ctx.direction = 'rtl'; };

  // قياس الطول
  let y = 0;
  const layout = [];
  setT(24, 400, '#334155');
  const itemRows = c.items.filter((i) => i.d || i.t).map((it) => {
    setT(28, 400, '#0f172a');
    const lines = wrapText(ctx, it.d || '—', 430);
    return { it, lines };
  });
  const tableTop = 300;
  let ty = tableTop + 64;
  itemRows.forEach((r) => { ty += Math.max(64, r.lines.length * 38 + 26); });
  const totalsTop = ty + 24;
  const bottomH = 24 + Math.max(200, 0) + 130;
  const H = totalsTop + 240 + 120 + 90;

  cv.width = W; cv.height = H;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.direction = 'rtl';

  // شريط علوي
  ctx.fillStyle = '#0f766e'; ctx.fillRect(0, 0, W, 14);

  // اسم المحل
  y = 92;
  setT(46, 700, '#0f172a');
  ctx.fillText(d.biz.name || 'اسم المحل', W - M, y);
  y += 40;
  setT(26, 400, '#475569');
  [d.biz.phone, d.biz.addr, d.biz.tax ? 'الرقم الضريبي: ' + d.biz.tax : '', d.biz.cr ? 'السجل التجاري: ' + d.biz.cr : '']
    .filter(Boolean).slice(0, 3).forEach((line) => { ctx.fillText(line, W - M, y); y += 34; });

  // يسار: عنوان الفاتورة
  setT(34, 700, '#0f766e', 'left');
  ctx.fillText('فاتورة', M, 96);
  setT(26, 400, '#334155', 'left');
  ctx.fillText('رقم ' + (d.no || ''), M, 138);
  ctx.fillText(fmtDate(d.date), M, 174);

  // خط
  ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(M, 232); ctx.lineTo(W - M, 232); ctx.stroke();

  // العميل
  setT(26, 400, '#64748b');
  ctx.fillText('السيد/ة:', W - M, 276);
  setT(30, 700, '#0f172a');
  const nmW = ctx.measureText('السيد/ة:').width;
  ctx.fillText(d.client.name || '—', W - M - nmW - 12, 276);
  if (d.client.phone) {
    setT(24, 400, '#475569', 'left');
    ctx.fillText('موبايل: ' + d.client.phone, M, 276);
  }

  // رأس الجدول
  const cols = { qty: 110, price: 170, total: 180 };
  const xRight = W - M, xLeft = M;
  const descRight = xRight - 60;
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(M, tableTop, CW, 56);
  setT(26, 700, '#fff');
  ctx.fillText('الوصف', descRight, tableTop + 38);
  ctx.textAlign = 'center';
  ctx.fillText('الكمية', xLeft + cols.price + cols.total + cols.qty / 2 + 20, tableTop + 38);
  ctx.fillText('السعر', xLeft + cols.total + cols.price / 2 + 10, tableTop + 38);
  ctx.fillText('الإجمالي', xLeft + cols.total / 2, tableTop + 38);

  // صفوف
  let ry = tableTop + 56;
  ctx.textAlign = 'right';
  itemRows.forEach((r, idx) => {
    const h = Math.max(64, r.lines.length * 38 + 26);
    if (idx % 2 === 1) { ctx.fillStyle = '#f8fafc'; ctx.fillRect(M, ry, CW, h); }
    setT(28, 400, '#0f172a');
    r.lines.forEach((ln, li) => ctx.fillText(ln, descRight, ry + 44 + li * 38));
    setT(28, 400, '#0f172a', 'center');
    ctx.fillText(String(r.it.q), xLeft + cols.price + cols.total + cols.qty / 2 + 20, ry + 44);
    ctx.fillText(money(r.it.p), xLeft + cols.total + cols.price / 2 + 10, ry + 44);
    setT(28, 700, '#0f172a', 'center');
    ctx.fillText(money(r.it.t), xLeft + cols.total / 2, ry + 44);
    ctx.strokeStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(M, ry + h); ctx.lineTo(W - M, ry + h); ctx.stroke();
    ry += h;
  });

  // الإجماليات
  let yy = ry + 46;
  const tw = 430, tx = W - M;
  const trow = (label, val, opts) => {
    const o = opts || {};
    if (o.band) {
      ctx.fillStyle = '#0f766e'; ctx.fillRect(tx - tw, yy - 34, tw, 62);
      setT(30, 700, '#fff'); ctx.textAlign = 'right'; ctx.fillText(label, tx - 20, yy + 6);
      ctx.textAlign = 'left'; ctx.fillText(val, tx - tw + 20, yy + 6);
    } else {
      setT(26, o.bold ? 700 : 400, o.color || '#334155', 'right'); ctx.fillText(label, tx - 12, yy);
      setT(26, o.bold ? 700 : 400, o.color || '#334155', 'left'); ctx.fillText(val, tx - tw + 12, yy);
    }
    yy += o.gap || 44;
  };
  trow('المجموع', money(c.sub));
  if (c.disc) trow('الخصم' + (d.discUnit === 'pct' ? ` (${Number(d.disc)}%)` : ''), '- ' + money(c.disc));
  trow('ضريبة القيمة المضافة' + (d.vatOn ? ` (${Number(d.vatRate) || 0}%)` : ''), d.vatOn ? money(c.vat) : 'بدون');
  yy += 10;
  trow('الإجمالي', money(c.total) + ' ج.م', { band: true, gap: 70 });

  // QR على الشمال
  try {
    const q = qrMatrix(qrPayload(d, c.total));
    const n = q.getModuleCount();
    const size = 190, qx = M, qy = ry + 40, cell = size / n;
    ctx.fillStyle = '#fff'; ctx.fillRect(qx - 8, qy - 8, size + 16, size + 16);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (q.isDark(r, cc)) ctx.fillRect(qx + cc * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell));
    setT(20, 400, '#64748b', 'center');
    ctx.fillText('بيانات الفاتورة', qx + size / 2, qy + size + 34);
  } catch (e) { }

  // المبلغ بالحروف
  let wy = Math.max(yy + 20, ry + 270);
  ctx.fillStyle = '#f1f5f9'; ctx.fillRect(M, wy, CW, 74);
  setT(25, 600, '#0f172a');
  const words = tafqit(c.total);
  const wl = wrapText(ctx, words, CW - 40);
  wl.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, W - M - 20, wy + 34 + i * 30));
  wy += 74;

  // الفوتر
  ctx.strokeStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(M, wy + 34); ctx.lineTo(W - M, wy + 34); ctx.stroke();
  setT(22, 400, '#94a3b8', 'center');
  ctx.fillText('اتعملت مجانًا بـ«' + BRAND + '» · ' + SITE, W / 2, wy + 72);

  // قص الزيادة
  const usedH = wy + 100;
  if (usedH < cv.height) { const out = document.createElement('canvas'); out.width = W; out.height = usedH; out.getContext('2d').drawImage(cv, 0, 0); return out; }
  return cv;
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function waPhone(p) {
  let s = String(p || '').replace(/[^\d+]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('00')) s = s.slice(2);
  if (s.startsWith('0')) s = '20' + s.slice(1);
  else if (s.length === 10 && s.startsWith('1')) s = '20' + s;
  return s;
}

async function sendWhatsApp(d) {
  const c = calc(d);
  const cv = renderCanvas(d);
  const name = `فاتورة-${(d.no || '1').replace(/[^\w\u0600-\u06FF-]/g, '')}.png`;
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  const file = new File([blob], name, { type: 'image/png' });
  const caption = `فاتورة رقم ${d.no} — ${money(c.total)} ج.م\n${d.biz.name || ''}`.trim();
  const url = URL.createObjectURL(blob);
  const wa = 'https://wa.me/' + (waPhone(d.client.phone) || '') + '?text=' + encodeURIComponent(caption);
  // عرض الصورة
  $('#modal-img').src = url;
  $('#modal-dl').href = url; $('#modal-dl').download = name;
  $('#modal-wa').href = wa;
  $('#modal').classList.remove('hidden');
  $('#modal-note').textContent = navigator.canShare ? 'تقدر تنزلها أو تبعتها من غير ما تتحفظ في الجهاز.' : 'الصورة اتحملت على جهازك.';
  // مشاركة مباشرة لو المتصفح بيدعمها
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: caption }); } catch (e) { }
  } else {
    download(blob, name);
  }
}

/* ================= أحداث ================= */
function bind() {
  // بيانات المحل
  const bizMap = { 'biz-name': 'name', 'biz-phone': 'phone', 'biz-addr': 'addr', 'biz-tax': 'tax', 'biz-cr': 'cr' };
  Object.keys(bizMap).forEach((id) => {
    $('#' + id).addEventListener('input', (e) => { S.biz[bizMap[id]] = e.target.value; S.draft.biz = Object.assign({}, S.biz); saveSoon(); });
  });
  $('#cl-name').addEventListener('input', (e) => { S.draft.client.name = e.target.value; saveSoon(); });
  $('#cl-phone').addEventListener('input', (e) => { S.draft.client.phone = e.target.value; saveSoon(); });
  $('#inv-no').addEventListener('input', (e) => { S.draft.no = e.target.value; saveSoon(); });
  $('#inv-date').addEventListener('change', (e) => { S.draft.date = e.target.value; saveSoon(); });
  $('#disc').addEventListener('input', (e) => { S.draft.disc = Number(e.target.value) || 0; saveSoon(); renderSum(); });
  $('#disc-unit').addEventListener('change', (e) => { S.draft.discUnit = e.target.value; saveSoon(); renderSum(); });
  $('#vat-rate').addEventListener('input', (e) => { S.draft.vatRate = Number(e.target.value) || 0; S.vat.rate = S.draft.vatRate; saveSoon(); renderSum(); });
  $('#vat-on').addEventListener('change', (e) => { S.draft.vatOn = e.target.checked; S.vat.on = e.target.checked; saveSoon(); renderSum(); });

  // بنود
  $('#items').addEventListener('input', (e) => {
    const row = e.target.closest('.item'); if (!row) return;
    const i = Number(row.dataset.i), k = e.target.dataset.k;
    if (!k) return;
    S.draft.items[i][k] = k === 'd' ? e.target.value : (Number(e.target.value) || 0);
    const it = S.draft.items[i];
    row.querySelector('.item-total b').textContent = money((Number(it.q) || 0) * (Number(it.p) || 0));
    saveSoon(); renderSum();
  });
  $('#items').addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    S.draft.items.splice(Number(b.dataset.del), 1);
    if (!S.draft.items.length) S.draft.items.push({ d: '', q: 1, p: 0 });
    saveSoon(); renderItems(); renderSum();
  });
  $('#add-item').addEventListener('click', () => { S.draft.items.push({ d: '', q: 1, p: 0 }); saveSoon(); renderItems(); renderSum(); $$('#items .i-d').pop().focus(); });

  // شرائح
  $('#client-chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-client]'); if (!b) return;
    const c = S.clients.find((x) => x.id === b.dataset.client); if (!c) return;
    S.draft.client = { name: c.name, phone: c.phone || '' };
    $('#cl-name').value = c.name; $('#cl-phone').value = c.phone || ''; saveSoon();
  });
  $('#service-chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-service]'); if (!b) return;
    const s = S.services.find((x) => x.id === b.dataset.service); if (!s) return;
    S.draft.items.push({ d: s.d, q: 1, p: s.p });
    saveSoon(); renderItems(); renderSum();
  });

  // التنقل
  $$('.tabbar button').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
  $('#preview-btn').addEventListener('click', () => openPreview(S.draft));
  $('#back-edit').addEventListener('click', () => show('form'));
  $('#new-inv').addEventListener('click', () => {
    S.counter = (Number(S.counter) || 1) + 1;
    S.draft = blankDraft(); save(); renderForm(); show('form'); toast('فاتورة جديدة جاهزة');
  });

  // طباعة
  $('#print-btn').addEventListener('click', () => {
    archive(S.draft); renderSaved();
    setTimeout(() => window.print(), 60);
  });
  window.addEventListener('afterprint', () => { toast('اتحفظت في «محفوظة»'); });

  // واتساب
  $('#wa-btn').addEventListener('click', async () => {
    archive(S.draft); renderSaved();
    $('#wa-btn').disabled = true;
    try { await sendWhatsApp(previewData || S.draft); } catch (e) { toast('مش عارفة أطلع الصورة'); }
    $('#wa-btn').disabled = false;
  });

  // المودال
  $('#modal-close').addEventListener('click', () => $('#modal').classList.add('hidden'));

  // دفتر — تبويبات
  $$('.book-tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('.book-tabs button').forEach((x) => x.classList.toggle('on', x === b));
    $('#book-clients').classList.toggle('hidden', b.dataset.book !== 'clients');
    $('#book-services').classList.toggle('hidden', b.dataset.book !== 'services');
  }));

  // دفتر — عملاء
  $('#add-client').addEventListener('click', () => {
    const n = $('#nc-name').value.trim(); if (!n) return toast('اكتب اسم العميل');
    const phone = $('#nc-phone').value.trim();
    const ex = (S.clients || []).find((c) => c.name.trim() === n);
    if (ex) { if (phone) ex.phone = phone; }
    else S.clients.push({ id: uid(), name: n, phone });
    $('#nc-name').value = ''; $('#nc-phone').value = '';
    save(); renderBook(); renderChips(); toast(ex ? 'العميل موجود — اتحدّث' : 'العميل اتضاف');
  });
  $('#add-service').addEventListener('click', () => {
    const d = $('#ns-d').value.trim(); if (!d) return toast('اكتب وصف الخدمة');
    const price = Number($('#ns-p').value) || 0;
    const exs = (S.services || []).find((x) => x.d.trim() === d);
    if (exs) exs.p = price; else S.services.push({ id: uid(), d, p: price });
    $('#ns-d').value = ''; $('#ns-p').value = '';
    save(); renderBook(); renderChips(); toast(exs ? 'الخدمة موجودة — اتحدّث سعرها' : 'الخدمة اتضافت');
  });
  $('#clients-list').addEventListener('click', (e) => {
    const u = e.target.closest('[data-use-client]');
    if (u) {
      const c = S.clients.find((x) => x.id === u.dataset.useClient); if (!c) return;
      S.draft.client = { name: c.name, phone: c.phone || '' };
      save(); renderForm(); show('form'); toast('العميل اتحط في الفاتورة'); return;
    }
    const d = e.target.closest('[data-del-client]');
    if (d) { S.clients = S.clients.filter((x) => x.id !== d.dataset.delClient); save(); renderBook(); renderChips(); }
  });
  $('#services-list').addEventListener('click', (e) => {
    const u = e.target.closest('[data-use-service]');
    if (u) {
      const s = S.services.find((x) => x.id === u.dataset.useService); if (!s) return;
      S.draft.items.push({ d: s.d, q: 1, p: s.p });
      save(); renderForm(); show('form'); toast('البند اتضاف'); return;
    }
    const d = e.target.closest('[data-del-service]');
    if (d) { S.services = S.services.filter((x) => x.id !== d.dataset.delService); save(); renderBook(); renderChips(); }
  });

  // محفوظة
  $('#saved-list').addEventListener('click', (e) => {
    const o = e.target.closest('[data-open-inv]');
    if (o) {
      const inv = S.invoices.find((x) => x.id === o.dataset.openInv); if (!inv) return;
      openPreview(inv.data); return;
    }
    const d = e.target.closest('[data-del-inv]');
    if (d) { S.invoices = S.invoices.filter((x) => x.id !== d.dataset.delInv); save(); renderSaved(); }
  });
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200);
}

/* ================= init ================= */
function init() {
  if (typeof qrcode !== 'undefined' && qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  }
  S.draft.biz = Object.assign({}, S.biz, S.draft.biz || {});
  bind();
  renderForm();
  show('form');
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('/fatorti/sw.js').catch(() => { });
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { tafqit, intWords, threeWords, calc, currencyWords };
}
