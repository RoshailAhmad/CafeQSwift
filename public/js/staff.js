import { $, $$, api, esc, rs, icon, logo, dish, toast, STAGES, requireRole, logout } from './ui.js';
import { roomView } from './roomview.js';

const me = await requireRole('staff');
$('#logo').innerHTML = logo(); $('#me').textContent = 'Hi, ' + me.name; $('#out').innerHTML = icon('out'); $('#out').onclick = logout;
$('#nav').innerHTML = `<button data-v="map" aria-pressed="true">${icon('map')} Floor</button><button data-v="list" aria-pressed="false">${icon('bell')} <span id="n-count">Orders</span></button>`;
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b) view(b.dataset.v); };
const view = (v) => { $('#hub').dataset.v = v; $$('#nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); };

// ── A soft two-note bell for new orders ──────────────────────
let audio = null, sound = true;
const drawSound = () => { $('#snd').innerHTML = icon(sound ? 'sound' : 'mute'); $('#snd').setAttribute('aria-label', sound ? 'Turn the bell off' : 'Turn the bell on'); }; drawSound();
$('#snd').onclick = () => { sound = !sound; drawSound(); if (sound) ring(); };
addEventListener('pointerdown', () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); }, { once: true });
function ring() { if (!sound || !audio) return; [[880, 0], [1318, 0.14]].forEach(([f, t]) => { const o = audio.createOscillator(), g = audio.createGain(), s = audio.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.18, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.9); o.connect(g).connect(audio.destination); o.start(s); o.stop(s + 1); }); }

let notes = [], tables = [], requests = [], mode = 'orders', sel = null, known = null;
const NEXT = { 'Available': ['Occupied'], 'Occupied': ['Served', 'Pending Payment'], 'Served': ['Pending Payment'], 'Pending Payment': ['Available'] };
const tableWord = { 'Occupied': 'Seat guests', 'Served': 'Mark served', 'Pending Payment': 'Waiting to pay', 'Available': 'Clear table' };
const map = await roomView($('#room'), { onPick: (id) => pick({ table: id }) });

const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000)); return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const latest = (id) => notes.findLast(n => n.tableId === id);
async function poll() {
  const [n, t] = await Promise.all([api('/api/staff/notifications'), api('/api/staff/tables')]);
  if (t.success) { tables = t.tables; map.setTables(tables); }
  if (!n.success) return; notes = n.notifications; const ids = new Set(notes.map((x, i) => x.orderId + i));
  const fresh = known ? notes.filter((x, i) => !known.has(x.orderId + i)) : []; known = ids;
  for (const tb of tables) map.alert(tb.id, notes.some(x => x.tableId === tb.id && !x.acknowledged), 'New order ' + tb.id.slice(1));
  if (fresh.length) { ring(); const f = fresh.at(-1); if (f.type === 'NEW_ORDER') { toast(`New order at Table ${f.tableId.slice(1)}`); map.serve(f.tableId); if (!sel) pick({ table: f.tableId }); } else toast('New campaign published'); }
  const c = notes.filter(x => !x.acknowledged).length; $('#s-orders').textContent = c ? `Orders (${c})` : 'Orders'; $('#n-count').textContent = c ? `Orders (${c})` : 'Orders'; document.title = (c ? `(${c}) ` : '') + 'Waiter hub: CafeQSwift';
  if (mode === 'orders') drawNotes(fresh); if (sel?.table && !$('#right').contains(document.activeElement)) detail(true);
}
function drawNotes(fresh = []) {
  $('#list').innerHTML = notes.length ? [...notes].reverse().map(n => n.type === 'NEW_CAMPAIGN' ? `<div class="al"><div class="row">${`<span class="bell">${icon('ticket')}</span>`}<div><h3>New campaign</h3><p class="small">${esc(n.specialRequests.replace(/^\S+\s*New campaign:\s*/, ''))}</p></div></div></div>` : `<button class="al ${n.acknowledged ? '' : 'new'} ${fresh.includes(n) ? 'in' : ''}" data-order="${esc(n.orderId)}" data-table="${esc(n.tableId)}" aria-current="${sel?.order === n.orderId}"><span class="row">${n.acknowledged ? '' : `<span class="bell">${icon('bell')}</span>`}<span class="grow"><h3>Table ${esc(n.tableId.slice(1))}</h3><span class="small muted">${ago(n.receivedAt)}</span></span>${n.acknowledged ? '<span class="tag sage">Accepted</span>' : '<span class="tag hot">New</span>'}</span><span style="display:block;margin-top:8px">${n.items.map(i => `${i.qty} × ${esc(i.name)}`).join(', ')}</span></button>`).join('') : '<div class="empty"><img src="img/food/bear.webp" alt=""><p>All quiet. New orders ring the bell and light up their table.</p></div>';
}
async function loadRequests() {
  const d = await api('/api/staff/special-requests'); requests = d.orders || [];
  $('#list').innerHTML = requests.length ? requests.map(o => { const s = o.specialRequestStatus; return `<div class="al"><div class="row between"><h3>Table ${esc(o.tableId.slice(1))}</h3><span class="tag ${s === 'Fulfilled' ? 'sage' : s === 'Unresolvable' ? 'pink' : ''}">${s === 'Fulfilled' ? 'Done' : s === 'Unresolvable' ? "Can't do" : 'Open'}</span></div>${o.specialRequests ? `<p style="margin-top:8px" class="strong">“${esc(o.specialRequests)}”</p>` : ''}${(o.items || []).filter(i => i.specialNote).map(i => `<p class="small">${esc(i.name)}: ${esc(i.specialNote)}</p>`).join('')}<div class="row" style="margin-top:12px"><button class="btn sage sm" data-req="${esc(o.id)}" data-s="Fulfilled">Done</button><button class="btn plain sm" data-req="${esc(o.id)}" data-s="Unresolvable">Can't do</button></div></div>`; }).join('') : `<div class="empty"><img src="img/food/cookie.webp" alt=""><p>${d.success ? 'No special requests on your tables.' : esc(d.message)}</p></div>`;
}
$('#s-orders').onclick = () => setMode('orders'); $('#s-req').onclick = () => setMode('req');
function setMode(m) { mode = m; $('#s-orders').setAttribute('aria-selected', m === 'orders'); $('#s-req').setAttribute('aria-selected', m === 'req'); m === 'orders' ? drawNotes() : loadRequests(); }
$('#list').onclick = async e => {
  const r = e.target.closest('[data-req]'); if (r) { const d = await api(`/api/staff/orders/${r.dataset.req}/request`, { status: r.dataset.s }); toast(d.success ? 'Request updated' : d.message, !d.success); return loadRequests(); }
  const b = e.target.closest('[data-order]'); if (b) pick({ table: b.dataset.table, order: b.dataset.order });
};
$('#find').onsubmit = async e => { e.preventDefault(); const id = $('#find-id').value.trim().toUpperCase(); if (!id) return; const d = await api(`/api/orders/${encodeURIComponent(id)}/track`); if (!d.success) { toast(d.message, true); return; } $('#find-id').value = ''; pick({ table: d.tableId, order: d.orderId }); };

// ── The selected table and its order ─────────────────────────
function pick(s) { sel = { table: s.table, order: s.order || latest(s.table)?.orderId }; map.select(sel.table); $('#right').classList.add('open'); detail(); if (mode === 'orders') drawNotes(); }
let sig = '';
async function detail(quiet) {
  if (!sel) { $('#right').innerHTML = '<div class="empty" style="padding-top:18vh"><img src="img/food/bear.webp" alt="" style="width:150px"><h2>Pick a table</h2><p>Tap one on the floor to see its order and change its status.</p></div>'; return; }
  const { table, order } = sel, t = tables.find(x => x.id === table) || { status: 'Available' }, o = order ? await api(`/api/orders/${encodeURIComponent(order)}/track`) : null; if (sel.table !== table || sel.order !== order) return;
  const n = notes.find(x => x.orderId === order), s = JSON.stringify([t, o, n?.acknowledged]); if (quiet && s === sig) return; sig = s;
  const at = o?.success ? Math.max(0, STAGES.includes(o.status) ? STAGES.indexOf(o.status) : 1) : -1, go = ['Accept order', 'Start preparing', 'Mark ready', 'Mark served'][at];
  $('#right').innerHTML = `<div class="row between"><div><h2>Table ${table.slice(1)}</h2><p class="muted">${esc(t.status === 'Pending Payment' ? 'Waiting to pay' : t.status)}${t.assignedWaiter ? ', with ' + esc(t.assignedWaiter) : ''}</p></div><button class="round" id="r-close" aria-label="Close">${icon('x')}</button></div>
    ${o?.success ? `<div class="card" style="margin-top:16px"><p class="small muted">Order ${esc(o.orderId)}</p>${o.items.map(i => `<div class="row" style="padding:5px 0"><img src="${dish(i.name)}" alt="" style="width:46px"><span class="strong">${i.qty} × ${esc(i.name)}</span></div>`).join('')}${n?.specialRequests ? `<p class="tag pink" style="white-space:normal;margin-top:8px">“${esc(n.specialRequests)}”</p>` : ''}<div class="v">${STAGES.map((x, k) => `<div class="${k <= at ? 'on' : ''}">${['Received', 'Accepted', 'Preparing', 'Ready', 'Served'][k]}</div>`).join('')}</div>${go ? `<button class="btn wide" id="next">${go}</button>` : '<p class="tag sage">All served</p>'}</div>` : `<div class="empty"><img src="img/food/croissant.webp" alt=""><p>${o ? esc(o.message) : 'No order here since you signed in. Use the order number to open an older one.'}</p></div>`}
    <h3 style="margin:22px 0 10px">Table status</h3><div class="row wrap">${(NEXT[t.status] || []).map(x => `<button class="btn ${x === 'Available' ? 'sage' : 'plain'} sm" data-st="${x}">${tableWord[x]}</button>`).join('')}</div>`;
  $('#r-close').onclick = () => { $('#right').classList.remove('open'); sel = null; map.select(null); detail(); };
  if (go) $('#next').onclick = async () => { $('#next').disabled = true; const d = at === 0 && n ? await api(`/api/staff/orders/${order}/acknowledge`, {}) : await api(`/api/staff/orders/${order}/stage`, { status: STAGES[at + 1] }); toast(d.success ? `Table ${table.slice(1)}: ${['accepted', 'preparing', 'ready', 'served'][at]}` : d.message, !d.success); if (d.success && at >= 2) map.serve(table); await poll(); detail(); };
  $$('[data-st]').forEach(b => b.onclick = async () => { const d = await api(`/api/staff/tables/${table}/status`, { status: b.dataset.st }); if (!d.success) toast(d.message, true); await poll(); detail(); });
}
detail(); await poll(); setInterval(() => { if (!document.hidden) poll(); }, 4000);
