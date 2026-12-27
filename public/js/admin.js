import { $, $$, api, esc, rs, icon, logo, dish, toast, countUp, requireRole, logout } from './ui.js';
import { roomView } from './roomview.js';

await requireRole('admin');
const VIEWS = [['dash', 'Dashboard', 'chart'], ['camp', 'Coupons', 'ticket'], ['stock', 'Stock', 'stock'], ['menu', 'Menu', 'menu']];
$('#side').innerHTML = logo() + VIEWS.map(([k, t, i]) => `<button data-v="${k}">${icon(i)} ${t}</button>`).join('') + `<button id="qr">${icon('qr')} Table codes</button><button id="out">${icon('out')} Sign out</button><img class="peek" src="img/food/bear.webp" alt="">`;
$('#side').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'out') logout(); else if (b.id === 'qr') location.href = 'Qrcodes.html'; else show(b.dataset.v); };
let view = '';
function show(v) { view = v; for (const [k] of VIEWS) $('#v-' + k).hidden = k !== v; $$('#side [data-v]').forEach(b => b.setAttribute('aria-current', b.dataset.v === v)); ({ dash: loadDash, camp: loadCamp, stock: loadStock, menu: loadMenu })[v](); scrollTo(0, 0); }

// ── Dashboard ────────────────────────────────────────────────
let map = null, hours = [], seen = null;
async function loadDash(quiet) {
  if (!map) map = roomView($('#room'));                       // a promise: the room only builds once
  const [d, a] = await Promise.all([api('/api/admin/overview'), api('/api/admin/analytics')]);
  if (a.success) { countUp($('#f-orders'), a.totalOrders); countUp($('#f-points'), a.totalPointsIssued); $('#f-members').textContent = `${a.activeLoyaltyMembers} member${a.activeLoyaltyMembers === 1 ? '' : 's'}`; countUp($('#f-camp'), a.activeCampaigns); }
  if (!d.success) { if (!quiet) toast(d.message, true); return; }
  countUp($('#rev'), d.revenueToday, rs2); const y = d.revenueYesterday, k = y ? Math.round((d.revenueToday - y) / y * 100) : null; $('#cmp').textContent = k === null ? 'No sales yesterday to compare with' : `${rs2(y)} all of yesterday`;
  hours = d.revenueByHour; chart();
  const max = Math.max(1, ...d.topItems.map(t => t.sold)), html = d.topItems.map(t => `<div><img src="${dish(t.name)}" alt=""><b>${esc(t.name)}</b><span class="small muted num">${t.sold} sold</span><i style="--p:${t.sold / max}"></i></div>`).join('') || '<p class="muted">Your best sellers appear after the first paid order.</p>'; if ($('#best').dataset.h !== html) { $('#best').dataset.h = html; $('#best').innerHTML = html; }
  const busy = d.tables.filter(t => t.status !== 'Available').length; $('#occ').textContent = `${busy} of ${d.tables.length} tables in use`; const m = await map; m.setTables(d.tables);
  const ids = new Set(d.recentOrders.map(o => o.id)); if (seen) d.recentOrders.filter(o => !seen.has(o.id)).forEach(o => { m.serve(o.tableId); m.alert(o.tableId, true, 'New order ' + o.tableId.slice(1)); setTimeout(() => m.alert(o.tableId, false), 9000); }); seen = ids;
  $('#stream').innerHTML = d.recentOrders.map(o => `<article class="tick"><div class="row between"><h3>Table ${esc(o.tableId.slice(1))}</h3><span class="tag ${o.paid ? 'sage' : o.status === 'Pending' ? 'hot' : ''}">${o.paid ? 'Paid' : esc(o.status)}</span></div><p class="small">${(o.items || []).map(i => `${i.qty} × ${esc(i.name)}`).join(', ')}</p><div class="row between"><b class="num">${rs(o.total)}</b><span class="small muted">${new Date(o.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div></article>`).join('') || '<div class="card empty"><img src="img/food/cookie.webp" alt=""><p>No orders yet today.</p></div>';
}
const rs2 = (n) => rs(Math.round(n));
let hover = null;
function chart() {
  const svg = $('#chart'), W = svg.clientWidth || 320, H = 190; if (!hours.length) return; const open = 8, now = new Date().getHours(), pts = []; for (let h = open; h <= 23; h++) pts.push([h, h <= now ? hours[h] : null]);
  const max = Math.max(500, ...hours) * 1.18, X = h => 14 + (h - open) / 15 * (W - 28), Y = v => 150 - v / max * 128, live = pts.filter(p => p[1] !== null), lab = h => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
  let path = ''; live.forEach(([h, v], i) => { const x = X(h), y = Y(v); if (!i) path = `M${x} ${y}`; else { const px = X(live[i - 1][0]), py = Y(live[i - 1][1]), c = (x - px) / 2; path += ` C${px + c} ${py} ${x - c} ${y} ${x} ${y}`; } });
  const best = live.reduce((a, b) => b[1] > a[1] ? b : a, live[0] || [open, 0]), f = hover !== null && live.find(p => p[0] === hover) || best;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const tx = Math.min(W - 58, Math.max(58, X(f[0])));
  svg.innerHTML = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e39a4c" stop-opacity=".55"/><stop offset="1" stop-color="#e39a4c" stop-opacity="0"/></linearGradient></defs><path d="M14 150H${W - 14}" stroke="#ecd5b8" stroke-width="2"/>${[8, 12, 16, 20, 23].map(h => `<text x="${X(h)}" y="174" text-anchor="${h === 8 ? 'start' : h === 23 ? 'end' : 'middle'}" font-size="12.5" font-weight="650" fill="#7d5a48">${lab(h)}</text>`).join('')}${live.length > 1 ? `<path d="${path} L${X(live.at(-1)[0])} 150 L14 150Z" fill="url(#g)"/><path d="${path}" fill="none" stroke="#b96a22" stroke-width="4" stroke-linecap="round"/>` : ''}${f[1] > 0 ? `<path d="M${X(f[0])} ${Y(f[1])}V150" stroke="#b96a22" stroke-dasharray="4 5" stroke-width="2"/><circle cx="${X(f[0])}" cy="${Y(f[1])}" r="7" fill="#fffdf9" stroke="#b96a22" stroke-width="4"/><g transform="translate(${tx} ${Math.max(14, Y(f[1]) - 24)})"><rect x="-56" y="-14" width="112" height="27" rx="13.5" fill="#4a2618"/><text text-anchor="middle" y="4.5" font-size="12.5" font-weight="750" fill="#fff6e9">${lab(f[0])}, ${rs2(f[1])}</text></g>` : ''}`;
}
$('#chart').onpointermove = e => { const r = $('#chart').getBoundingClientRect(); hover = Math.round(8 + (e.clientX - r.left - 14) / (r.width - 28) * 15); chart(); }; $('#chart').onpointerleave = () => { hover = null; chart(); }; new ResizeObserver(chart).observe($('#chart'));
setInterval(() => { if (view === 'dash' && !document.hidden) loadDash(true); }, 6000);

// ── Coupons ──────────────────────────────────────────────────
const day = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); { const a = new Date(), b = new Date(); b.setMonth(b.getMonth() + 1); $('#c-start').value = day(a); $('#c-end').value = day(b); }
async function loadCamp() {
  const d = await api('/api/admin/campaigns'), l = d.campaigns || [];
  $('#c-list').innerHTML = l.length ? [...l].reverse().map(c => { const on = c.status === 'Active'; return `<div class="coup ${on ? '' : 'off'}"><b>${c.discountType === 'percentage' ? c.discountValue + '%' : rs(c.discountValue)}<br>off</b><div><h3>${esc(c.name)}</h3><p class="row wrap" style="margin-top:6px;gap:8px"><span class="tag">${esc(c.couponCode)}</span><span class="small muted">until ${new Date(c.endDate + 'T00:00').toLocaleDateString([], { day: 'numeric', month: 'long' })}</span></p></div>${on ? `<button class="btn plain sm" data-end="${esc(c.id)}">End now</button>` : '<span class="tag" style="margin-right:18px">Ended</span>'}</div>`; }).join('') : '<div class="card empty"><img src="img/food/donut.webp" alt=""><p>No coupons yet. Publish one and every waiter hears about it.</p></div>';
}
$('#c-list').onclick = async e => { const b = e.target.closest('[data-end]'); if (!b) return; const d = await api('/api/admin/campaigns/' + b.dataset.end, undefined, 'DELETE'); toast(d.success ? 'Coupon ended' : d.message, !d.success); loadCamp(); };
$('#c-form').onsubmit = async e => {
  e.preventDefault(); if ($('#c-end').value < $('#c-start').value) { $('#c-err').textContent = 'The end date is before the start date.'; return; }
  const d = await api('/api/admin/campaigns', { name: $('#c-name').value.trim(), couponCode: $('#c-code').value.trim().toUpperCase(), discountValue: parseFloat($('#c-value').value), discountType: $('#c-type').value, startDate: $('#c-start').value, endDate: $('#c-end').value });
  $('#c-err').textContent = d.success ? '' : d.message; if (!d.success) return; toast('Coupon published'); $('#c-name').value = $('#c-code').value = $('#c-value').value = ''; loadCamp();
};

// ── Stock ────────────────────────────────────────────────────
async function loadStock() {
  const d = await api('/api/admin/inventory'); if (!d.success) return toast(d.message, true);
  $('#low').innerHTML = d.alerts.length ? `<div class="low"><img src="img/food/bear.webp" alt=""><div class="grow"><h3>Running low</h3><p>${d.alerts.map(a => `${esc(a.name)}: ${a.stock} left`).join(', ')}</p></div></div>` : '';
  $('#stock').innerHTML = [...d.inventory].sort((a, b) => (a.stock - a.threshold) - (b.stock - b.threshold)).map(i => `<div class="card st ${i.stock <= i.threshold ? 'lo' : ''}"><img src="${dish(i.name)}" alt=""><h3>${esc(i.name)}</h3><p><b class="num" style="font:400 1.5rem 'Titan One'">${i.stock}</b> <span class="small muted">left, warns at ${i.threshold}</span></p><form data-id="${esc(i.itemId)}"><input type="number" min="0" value="${i.stock}" aria-label="New stock for ${esc(i.name)}" required><button class="btn ${i.stock <= i.threshold ? 'pink' : 'plain'} sm">Update</button></form></div>`).join('');
}
$('#stock').onsubmit = async e => { e.preventDefault(); const f = e.target, d = await api(`/api/admin/inventory/${f.dataset.id}/restock`, { stock: parseInt(f.firstElementChild.value, 10) }); toast(d.success ? `Stock is now ${d.newStock}` : d.message, !d.success); loadStock(); };

// ── Menu ─────────────────────────────────────────────────────
async function loadMenu() {
  const d = await api('/api/admin/menu'); if (!d.success) return toast(d.message, true);
  $('#m-body').innerHTML = d.items.map(m => `<tr><td><img src="${dish(m.name, m.category)}" alt=""></td><td><b>${esc(m.name)}</b>${m.allergens ? `<br><span class="small muted">${esc(m.allergens)}</span>` : ''}</td><td>${esc(m.category)}</td><td class="num">${rs(m.price)}</td><td class="num">${m.stock}</td><td><button class="btn ${m.available ? 'sage' : 'plain'} sm" data-m="${esc(m.id)}" data-on="${m.available}" aria-pressed="${m.available}">${m.available ? icon('check') + ' Yes' : 'No, bring back'}</button></td></tr>`).join('');
}
$('#m-body').onclick = async e => { const b = e.target.closest('[data-m]'); if (!b) return; const on = b.dataset.on === 'true', d = on ? await api('/api/admin/menu/' + b.dataset.m, undefined, 'DELETE') : await api('/api/admin/menu/' + b.dataset.m, { available: true }, 'PUT'); toast(d.success ? (on ? 'Taken off the menu' : 'Back on the menu') : d.message, !d.success); loadMenu(); };
$('#m-form').onsubmit = async e => { e.preventDefault(); const d = await api('/api/admin/menu', { name: $('#m-name').value.trim(), price: parseFloat($('#m-price').value), category: $('#m-cat').value, initialStock: parseInt($('#m-stock').value, 10) || 0, allergens: $('#m-all').value.split(',').map(s => s.trim()).filter(Boolean) }); $('#m-note').className = 'note ' + (d.success ? 'good' : 'bad'); $('#m-note').textContent = d.success ? `${d.item.name} is on the menu.` : d.message; if (d.success) { e.target.reset(); loadMenu(); } };

show('dash');
