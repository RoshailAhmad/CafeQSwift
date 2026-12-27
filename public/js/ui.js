// Small helpers shared by every page.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const rs = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 });
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const STAGES = ['Pending', 'Acknowledged', 'Preparing', 'Ready', 'Served'];
export const STATUS_COLOR = { 'Available': '#8fb08c', 'Occupied': '#e39a4c', 'Served': '#7fb3c8', 'Pending Payment': '#ee8fa3' };

export async function api(path, body, method) {
  try {
    const res = await fetch(path, body === undefined && !method ? {} : { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const data = await res.json();
    if (data.success === false) data.message = data.message || data.error || 'Something went wrong. Try again.';
    return data;
  } catch { return { success: false, message: "Can't reach the cafe server. Check that it is running, then try again." }; }
}

const P = {
  cart: '<path d="M3 4h2l2.4 11h10.2L20 7H6"/><circle cx="9" cy="19.5" r="1.2"/><circle cx="16.5" cy="19.5" r="1.2"/>', bell: '<path d="M6 10a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20.5a2.2 2.2 0 0 0 4 0"/>', out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', map: '<path d="m12 3 9 5-9 5-9-5zM3 8v8l9 5 9-5V8M12 13v8"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', chart: '<path d="M4 20V4M4 20h16M8 16v-4M12.5 16V8M17 16v-6"/>', ticket: '<path d="M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3zM14 7v10"/>', stock: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>', menu: '<path d="M6 4h12v16H6zM9 8h6M9 12h6"/>', sound: '<path d="M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6"/>', mute: '<path d="M4 10v4h3l5 4V6L7 10zM16 10l4 4M20 10l-4 4"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2"/>'
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

// The CafeQSwift bear. Eyes and paws are grouped so the sign-in page can move them.
export const bearFace = `<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="#9c6a45"><circle cx="29" cy="33" r="17"/><circle cx="91" cy="33" r="17"/><ellipse cx="60" cy="66" rx="46" ry="41"/></g><g fill="#f6b7c4"><circle cx="29" cy="34" r="9"/><circle cx="91" cy="34" r="9"/><ellipse cx="26" cy="76" rx="8" ry="5.5"/><ellipse cx="94" cy="76" rx="8" ry="5.5"/></g><path d="M38 28c-3-15 9-20 22-20s25 5 22 20c-13 5-31 5-44 0z" fill="#fff6e9"/><path d="M38 28c13 5 31 5 44 0l-1 7c-12 4-30 4-42 0z" fill="#e39a4c"/><ellipse cx="60" cy="79" rx="19" ry="14" fill="#f8e0bd"/><g class="eyes" fill="#35190d"><circle cx="42" cy="62" r="5"/><circle cx="78" cy="62" r="5"/><g fill="#fff"><circle cx="43.6" cy="60.3" r="1.6"/><circle cx="79.6" cy="60.3" r="1.6"/></g></g><ellipse cx="60" cy="73" rx="7" ry="5" fill="#35190d"/><path d="M60 78v4m-8 1q4 5 8-1 4 6 8 1" fill="none" stroke="#35190d" stroke-width="2.6" stroke-linecap="round"/><g class="paws" fill="#845536"><circle cx="38" cy="132" r="17"/><circle cx="82" cy="132" r="17"/></g></svg>`;
export const logo = (href = 'index.html') => `<a class="logo" href="${href}">${bearFace}CafeQSwift</a>`;

const RULES = [['cheesecake|basque', 'cheesecake'], ['strawberr|shortcake|red velvet', 'strawberrycake'], ['choc.*cake|ganache|brownie|cake|pastry|lava', 'chocolatecake'], ['hot choc', 'hotchocolate'], ['chocolat|pain au', 'chocolatine'], ['croissant', 'croissant'], ['matcha|green tea', 'matcha'], ['tea|chai|kashmiri', 'tea'], ['frapp|shake|smoothie', 'frappe'], ['mocha', 'mocha'], ['cold brew|iced coffee|iced americano|cola|coke|pepsi|soda', 'icedcoffee'], ['iced|latte', 'latte'], ['espresso|americano|black coffee', 'espresso'], ['cappuccino|coffee|flat white|macchiato|cortado', 'cappuccino'], ['juice|lemon|orange|mojito|mango', 'juice'], ['burger', 'burger'], ['fries|chips|wedges', 'fries'], ['pizza', 'pizza'], ['sandwich|panini|toast|wrap|club', 'sandwich'], ['donut|doughnut', 'donut'], ['cookie|biscuit', 'cookie'], ['muffin|cupcake', 'muffin'], ['roll|bun|bread|bagel', 'roll']];
// Picks the closest drawn dish for whatever name the admin gives a menu item.
export function dishFor(name = '', category = '') {
  const n = name.toLowerCase();
  for (const [re, d] of RULES) if (new RegExp(re).test(n)) return d;
  return { Beverages: 'cappuccino', Desserts: 'muffin', Food: 'sandwich' }[category] || 'roll';
}
export const dish = (name, cat) => `img/food/${dishFor(name, cat)}.webp`;

let timer;
export function toast(text, bad = false) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.setAttribute('role', 'status'); document.body.append(t); }
  t.className = 'toast' + (bad ? ' bad' : ''); t.innerHTML = '<img src="img/food/bear.webp" alt="">'; t.append(text);
  void t.offsetWidth; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 3200);
}
export function countUp(el, to, fmt = (n) => Math.round(n).toLocaleString('en-PK')) {
  const from = +el.dataset.n || 0; el.dataset.n = to;
  if (calm || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  requestAnimationFrame(function f(t) { const p = Math.min(1, Math.max(0, (t - t0) / 900)); el.textContent = fmt(from + (to - from) * (1 - (1 - p) ** 4)); if (p < 1 && el.dataset.n == to) requestAnimationFrame(f); });
}
export const steps = (status) => {
  const i = Math.max(0, STAGES.includes(status) ? STAGES.indexOf(status) : 1);
  return `<div class="steps" style="--p:${i / 4}" role="img" aria-label="Order status: ${esc(status)}"><img class="who" src="img/food/bear.webp" alt="">${STAGES.map((s, k) => `<div class="${k <= i ? 'on' : ''}">${s === 'Acknowledged' ? 'Accepted' : s}</div>`).join('')}</div>`;
};
export const homeFor = (role) => ({ customer: 'customer.html', staff: 'staff.html', admin: 'admin.html' }[role] || 'index.html');
export async function requireRole(role) {
  const me = await api('/api/me');
  if (!me.loggedIn || me.role !== role) { location.replace('login.html'); return new Promise(() => {}); }
  return me;
}
export async function logout() { await api('/api/logout', {}); location.href = 'login.html'; }
// Remembers the table a customer scanned, from ?table=T4 or the table picker.
export const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } } };
export function scannedTable() {
  const q = (new URLSearchParams(location.search).get('table') || '').toUpperCase();
  if (/^T([1-9]|1[0-2])$/.test(q)) store.set('scannedTable', q);
  return store.get('scannedTable');
}
