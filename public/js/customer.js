import { $, $$, api, esc, rs, icon, logo, dish, dishFor, toast, countUp, steps, STAGES, requireRole, logout, scannedTable, store, calm } from './ui.js';
import { dishView } from './roomview.js';

await requireRole('customer');
let menu = [], cat = 'All', cart = {}, featured = 0, orders = [], current = null, tab = 'order', opened = null;
$('#logo').innerHTML = logo(); $('#out').innerHTML = icon('out'); $('#out').onclick = logout; $('#d-close').innerHTML = icon('x');
$('#table').innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="T${i + 1}">${i + 1}</option>`).join('');
const t0 = scannedTable(); if (!t0) location.replace('Table-select.html');
$('#table').value = t0 || 'T1'; $('#table').onchange = () => { store.set('scannedTable', $('#table').value); loadMenu(); };

// ── Tabs ─────────────────────────────────────────────────────
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.t); };
function show(name) {
  tab = name; $$('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === name));
  for (const s of ['order', 'orders', 'rewards', 'budget']) $('#t-' + s).hidden = s !== name;
  ({ orders: loadOrders, rewards: loadRewards, budget: loadBudget })[name]?.(); scrollTo({ top: 0 });
}

// ── Menu ─────────────────────────────────────────────────────
const spin = dishView($('#p-dish'));
async function loadMenu() {
  const d = await api('/api/menu/' + $('#table').value);
  if (!d.success) { $('#top2').hidden = true; $('#grid').innerHTML = `<div class="empty" style="grid-column:1/-1"><img src="img/food/bear.webp" alt=""><p>${esc(d.message)}</p></div>`; return; }
  menu = d.menu || []; for (const id in cart) if (!menu.some(m => m.id === id)) delete cart[id];
  draw(); feature(featured); drawCart();
}
const shown = () => cat === 'All' ? menu : menu.filter(m => m.category === cat);
const buy = (m) => cart[m.id] ? `<div class="qty"><button data-less="${esc(m.id)}" aria-label="One less ${esc(m.name)}">${icon('minus')}</button><b class="num">${cart[m.id]}</b><button data-more="${esc(m.id)}" aria-label="One more ${esc(m.name)}">${icon('plus')}</button></div>` : `<button class="btn caramel sm" data-more="${esc(m.id)}" aria-label="Add ${esc(m.name)}">Add ${icon('plus')}</button>`;
const card = (m) => `<article class="item ${cart[m.id] ? 'has' : ''}" data-id="${esc(m.id)}"><img src="${dish(m.name, m.category)}" alt=""><h3>${esc(m.name)}</h3><p class="small muted">${m.allergens ? 'Contains ' + esc(String(m.allergens).split(',').map(s => s.trim().toLowerCase()).join(', ')) : 'No listed allergens'}</p><div class="buy"><b class="num">${rs(m.price)}</b>${buy(m)}</div></article>`;
function draw() {
  const cats = ['All', ...new Set(menu.map(m => m.category).filter(Boolean))], art = { All: 'croissant', Beverages: 'cappuccino', Desserts: 'strawberrycake', Food: 'sandwich' };
  if (!cats.includes(cat)) cat = 'All';
  $('#cats').innerHTML = cats.map(c => `<button class="pill" data-c="${esc(c)}" aria-pressed="${c === cat}"><img src="img/food/${art[c] || 'roll'}.webp" alt="">${c === 'All' ? 'Everything' : esc(c)}</button>`).join('');
  const l = shown(); $('#top2').hidden = !menu.length; $('#side').innerHTML = l.slice(0, 4).map(card).join(''); $('#grid').innerHTML = menu.length ? l.slice(4).map(card).join('') : '<div class="empty" style="grid-column:1/-1"><img src="img/food/bear.webp" alt=""><p>The menu is empty right now. Ask a waiter for today\'s specials.</p></div>';
}
$('#cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; draw(); featured = 0; feature(0); if (!calm) $$('.item').forEach((c, i) => c.animate([{ transform: 'scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: i * 35, easing: 'cubic-bezier(.34,1.5,.5,1)', fill: 'backwards' })); };

// The poster: the dish's name set as big as it will go, with the dish spinning in front.
function feature(i) {
  const l = shown().slice(0, 5); if (!l.length) return; featured = i % l.length; const m = l[featured], words = m.name.split(' ').slice(0, 3);
  $('#p-name').innerHTML = words.map(w => `<span>${esc(w)}</span>`).join(''); fit(words);
  if (spin) spin.show(dishFor(m.name, m.category)); else $('#p-dish').style.background = `url(${dish(m.name, m.category)}) center/contain no-repeat`;
  $('#p-add').innerHTML = `Add for ${rs(m.price)}`; $('#p-add').dataset.more = m.id;
  $('#p-dots').innerHTML = l.map((x, k) => `<button data-i="${k}" aria-label="Show ${esc(x.name)}" aria-current="${k === featured}"></button>`).join('');
  if (!calm) $$('#p-name span').forEach((s, k) => s.animate([{ transform: `translateX(${k % 2 ? 60 : -60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3,1.3,.5,1)' }));
}
function fit(words) { const h = $('#p-name'), w = $('#poster').clientWidth, lines = words || $$('span', h).map(s => s.textContent); const n = Math.max(...lines.map(x => x.length), 3), hMax = ($('#poster').clientHeight - 90) / (lines.length * 0.86); h.style.fontSize = Math.min(w * 0.94 / (n * 0.66), hMax) + 'px'; }
addEventListener('resize', () => fit()); document.fonts.ready.then(() => fit());
$('#p-dots').onclick = e => { const b = e.target.closest('button'); if (b) feature(+b.dataset.i); };
if (!calm) setInterval(() => { if (tab === 'order' && !document.hidden && scrollY < 300 && !$('#poster').matches(':hover, :focus-within')) feature(featured + 1); }, 6500);

// ── Cart ─────────────────────────────────────────────────────
document.addEventListener('click', e => {
  const b = e.target.closest('[data-more],[data-less]'); if (!b) return; const id = b.dataset.more || b.dataset.less, m = menu.find(x => x.id === id);
  if (b.dataset.more) { cart[id] = (cart[id] || 0) + 1; if (!b.closest('.drawer')) fly(m, b); } else if (--cart[id] <= 0) delete cart[id];
  draw(); drawCart(); if (b.closest('.item')) $(`.item[data-id="${CSS.escape(id)}"] [data-more]`)?.focus({ preventScroll: true });
});
function fly(m, from) {
  if (calm) return; const src = (from.closest('.item')?.querySelector('img') || $('#p-dish')).getBoundingClientRect(), to = $('#cart-btn').getBoundingClientRect(), i = new Image(); i.src = dish(m.name, m.category); i.className = 'fly'; document.body.append(i);
  const x = src.left + src.width / 2 - 55, y = src.top + src.height / 2 - 55, X = (to.width ? to.left + to.width / 2 : innerWidth / 2) - 55, Y = (to.width ? to.top + to.height / 2 : innerHeight - 50) - 55;
  i.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: `translate(${(x + X) / 2}px,${Math.min(y, Y) - 90}px) rotate(200deg) scale(.8)`, offset: 0.5 }, { transform: `translate(${X}px,${Y}px) rotate(380deg) scale(.15)` }], { duration: 720, easing: 'cubic-bezier(.4,0,.5,1)' }).onfinish = () => { i.remove(); const c = $('#cart-btn'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); };
}
const total = () => Object.entries(cart).reduce((s, [id, q]) => s + q * (menu.find(m => m.id === id)?.price || 0), 0);
function drawCart() {
  const n = Object.values(cart).reduce((a, b) => a + b, 0); $('#cart-btn').classList.toggle('zero', !n); $('#cart-btn').innerHTML = `${icon('cart')} ${n ? `<b>${n} item${n > 1 ? 's' : ''}, ${rs(total())}</b>` : 'Cart'}`; $('#place').disabled = !n; $('#d-total').textContent = rs(total());
  $('#d-list').innerHTML = n ? Object.keys(cart).map(id => { const m = menu.find(x => x.id === id); return `<div class="line"><img src="${dish(m.name, m.category)}" alt=""><div><p class="strong">${esc(m.name)}</p><p class="small muted num">${rs(m.price * cart[id])}</p></div>${buy(m)}</div>`; }).join('') : '<div class="empty"><img src="img/food/croissant.webp" alt=""><p>Nothing here yet. Add something from the menu.</p></div>';
}
const drawer = (o) => { $('#drawer').classList.toggle('open', o); $('#veil').classList.toggle('open', o); if (o) { opened = document.activeElement; $('#d-close').focus(); } else opened?.focus?.(); };
$('#cart-btn').onclick = () => drawer(true); $('#d-close').onclick = $('#veil').onclick = () => drawer(false); addEventListener('keydown', e => { if (e.key === 'Escape' && $('#drawer').classList.contains('open')) drawer(false); });
$('#place').onclick = async () => {
  $('#place').disabled = true; const d = await api('/api/orders', { tableId: $('#table').value, items: Object.entries(cart).map(([menuItemId, qty]) => ({ menuItemId, qty, specialNote: '' })), specialRequests: $('#req').value.trim() }); $('#place').disabled = false;
  if (!d.success) { toast(d.message, true); return; }
  cart = {}; $('#req').value = ''; draw(); drawCart(); drawer(false); current = d.order.id;
  $('#done-text').innerHTML = `Order <b>${esc(d.order.id)}</b> for Table ${esc(d.order.tableId.slice(1))}, ${rs(d.order.total)}. ${esc(d.waiterNotified)} has it now.`; $('#done').showModal();
};
$('#done-go').onclick = () => { $('#done').close(); show('orders'); };

// ── My orders: follow, discount and pay ──────────────────────
async function loadOrders(quiet) {
  const d = await api('/api/orders/mine'); if (!d.success) { if (!quiet) toast(d.message, true); return; }
  orders = d.orders; if (!orders.some(o => o.id === current)) current = orders[0]?.id;
  $('#ord-list').innerHTML = orders.length ? orders.map(o => `<button class="ord" data-o="${esc(o.id)}" aria-current="${o.id === current}"><span><b>Table ${esc(o.tableId.slice(1))}</b><br><span class="small muted">${new Date(o.createdAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></span><span style="text-align:right"><b class="num">${rs(o.total)}</b><br><span class="tag ${o.paid ? 'sage' : 'pink'}">${o.paid ? 'Paid' : o.status === 'Acknowledged' ? 'Accepted' : esc(o.status)}</span></span></button>`).join('') : '<div class="card empty"><img src="img/food/cappuccino.webp" alt=""><p>No orders yet.</p></div>';
  viewOrder(quiet);
}
$('#ord-list').onclick = e => { const b = e.target.closest('button'); if (b) { current = b.dataset.o; $$('.ord').forEach(x => x.setAttribute('aria-current', x === b)); viewOrder(); } };
let drawn = '';
function viewOrder(quiet) {
  const o = orders.find(x => x.id === current), v = $('#ord-view'); v.hidden = !o; if (!o) return; const sig = JSON.stringify(o); if (quiet && sig === drawn) return;
  const st = $('.steps', v); if (quiet && st && v.dataset.id === o.id) { const i = Math.max(0, STAGES.indexOf(o.status)); st.style.setProperty('--p', i / 4); $$('div', st).forEach((d, k) => d.classList.toggle('on', k <= i)); if (JSON.parse(drawn).paid === o.paid) { drawn = sig; $('#say').textContent = say(o); return; } }
  drawn = sig; v.dataset.id = o.id;
  v.innerHTML = `<div class="row between wrap"><div><h2 id="say">${say(o)}</h2><p class="muted">Order ${esc(o.id)}, Table ${esc(o.tableId.slice(1))}</p></div>${o.paid ? '<span class="tag sage">Paid</span>' : ''}</div><div style="margin:26px 0 24px">${steps(o.status)}</div>
    ${(o.items || []).map(i => `<div class="row" style="padding:6px 0"><img src="${dish(i.name)}" alt="" style="width:52px"><span class="grow strong">${i.qty} × ${esc(i.name)}</span><span class="num">${rs(i.qty * i.price)}</span></div>`).join('')}
    ${o.specialRequests ? `<p class="tag" style="margin-top:8px;white-space:normal">“${esc(o.specialRequests)}”</p>` : ''}
    <div style="border-top:2px dashed var(--line);margin-top:14px;padding-top:14px">${o.discount ? `<div class="row between muted"><span>Discount (${esc(o.discountType || '')})</span><span class="num">−${rs(o.discount)}</span></div>` : ''}<div class="row between"><b>Total</b><b class="num" style="font:400 1.7rem 'Titan One'">${rs(o.total)}</b></div></div>
    ${o.paid ? '' : `${o.discountType ? '' : `<div class="row wrap" style="margin-top:16px"><input id="code" class="grow" style="flex:1 1 150px;text-transform:uppercase" placeholder="Coupon code" aria-label="Coupon code"><button class="btn plain" data-do="coupon">Apply</button><button class="btn pink" data-do="points">Use my points</button></div>`}<p class="note" id="o-note" role="status"></p><button class="btn wide" data-do="pay">Pay ${rs(o.total)}</button>`}`;
}
const say = (o) => ({ Pending: 'Waiting for your waiter', Acknowledged: 'Your waiter has it', Preparing: 'Being made right now', Ready: 'Ready at the counter', Served: 'Enjoy!' }[o.status] || 'Your waiter has it');
$('#ord-view').onclick = async e => {
  const b = e.target.closest('[data-do]'); if (!b) return; const id = current, what = b.dataset.do; let body = {};
  if (what === 'coupon') { body.couponCode = $('#code').value.trim().toUpperCase(); if (!body.couponCode) { note('Type a coupon code first.', 1); return; } } if (what === 'points') body.redeemPoints = true;
  b.disabled = true; const d = await api(`/api/orders/${id}/${what === 'pay' ? 'pay' : 'discount'}`, body); b.disabled = false; if (!d.success) { note(d.message, 1); return; }
  toast(what === 'pay' ? `Paid. You earned ${d.points?.pointsEarned || 0} points` : d.message); drawn = ''; await loadOrders();
};
const note = (t, bad) => { const n = $('#o-note'); if (n) { n.textContent = t; n.className = 'note ' + (bad ? 'bad' : 'good'); } };
setInterval(() => { if (tab === 'orders' && !document.hidden && !$('#ord-view').contains(document.activeElement)) loadOrders(true); }, 4000);

// ── Rewards and budget ───────────────────────────────────────
async function loadRewards() {
  const d = await api('/api/customer/loyalty'); if (!d.success) return; countUp($('#pts'), d.points); $('#pts-note').textContent = d.points >= 50 ? `points, worth ${rs(d.points)} off your next order.` : `points. ${50 - d.points} more and you can start spending them.`;
  $('#hist').innerHTML = d.history?.length ? d.history.map(h => `<div class="row between" style="padding:11px 0;border-top:1px solid var(--line)"><span><b>Order ${esc(h.orderId)}</b><br><span class="small muted">${new Date(h.creditedAt).toLocaleDateString([], { day: 'numeric', month: 'long' })}</span></span><span class="tag sage num">+${h.pointsEarned} points</span></div>`).join('') : '<div class="empty"><img src="img/food/cookie.webp" alt=""><p>Pay for an order and your points show up here.</p></div>';
}
async function loadBudget() {
  const d = await api('/api/customer/spending-limit'); if (!d.success) return; const p = d.limit ? d.sessionTotal / d.limit : 0;
  $('#jar').style.setProperty('--p', Math.min(1, p)); $('#jar').style.setProperty('--c', p >= 1 ? '#e8687f' : p >= 0.8 ? 'var(--caramel)' : 'var(--sage)'); $('#jar-n').textContent = Math.round(p * 100) + '%';
  $('#bud-note').textContent = !d.limit ? 'No limit set.' : p >= 1 ? `You're over: ${rs(d.sessionTotal)} of ${rs(d.limit)}.` : p >= 0.8 ? `Nearly there: ${rs(d.sessionTotal)} of ${rs(d.limit)}.` : `${rs(d.sessionTotal)} spent of ${rs(d.limit)}.`;
}
$('#bud-form').onsubmit = async e => { e.preventDefault(); const d = await api('/api/customer/spending-limit', { limit: parseFloat($('#limit').value) }); toast(d.message, !d.success); if (d.success) $('#limit').value = ''; loadBudget(); };

loadMenu();
