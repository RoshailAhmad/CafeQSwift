import { $, $$, api, dish, esc, rs, logo, homeFor, calm, logout } from './ui.js';

// ── Header, menu strip and stamp card ────────────────────────
$('#top').innerHTML = logo('#hero') + '<a class="btn plain sm" href="signup-role.html">Sign up</a><a class="btn pink sm" href="login.html">Sign in</a>';
$$('.hero h1 span').forEach(s => { s.innerHTML = [...s.textContent].map(c => `<i>${c}</i>`).join(''); });
if (!calm) $$('.hero h1 i').forEach((l, i) => l.animate([{ transform: 'translateY(110%) rotate(18deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 850, delay: 120 + i * 55, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }));
const taste = ['Cappuccino', 'Butter croissant', 'Caramel frappe', 'Strawberry shortcake', 'Iced latte', 'Pain au chocolat', 'Chocolate cake', 'Matcha', 'Club sandwich', 'Donut'];
const belt = (list) => { $('#belt').innerHTML = list.map(m => `<figure><img src="${dish(m.name, m.category)}" alt="" loading="lazy"><b>${esc(m.name)}</b>${m.price ? `<span class="strong">${rs(m.price)}</span>` : ''}</figure>`).join(''); };
belt(taste.map(name => ({ name })));
$('#stamps').innerHTML = Array.from({ length: 10 }, (_, i) => `<span><img style="--i:${i}" src="img/food/${i % 2 ? 'croissant' : 'cappuccino'}.webp" alt=""></span>`).join('') + '<p>Rs. 500 spent is 50 points</p>';
new IntersectionObserver((e) => e.forEach(x => x.target.classList.toggle('on', x.isIntersecting)), { threshold: 0.45 }).observe($('#stamps'));
api('/api/me').then(async me => {
  if (!me.loggedIn) return;
  $('#top').innerHTML = logo('#hero') + `<button class="btn plain sm" id="out">Sign out</button><a class="btn pink sm" href="${homeFor(me.role)}">${me.role === 'customer' ? 'Order now' : 'Open dashboard'}</a>`; $('#out').onclick = logout;
  const m = await api('/api/menu/T1'); if (m.menu?.length) { belt(m.menu); $('#menu-note').textContent = "Today's menu, fresh from the counter."; }
});

// ── 3D story ─────────────────────────────────────────────────
start().catch(() => document.body.classList.add('flat'));
async function start() {
  if (!document.createElement('canvas').getContext('webgl2')) throw 0;
  const M = await import('./models.js'), { THREE } = M;
  await document.fonts.load("20px 'Titan One'");
  const canvas = $('#stage'), renderer = M.makeRenderer(canvas), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  cam.position.set(0, 0, 14); M.light(scene, renderer, 9);

  const croissant = M.FOODS.croissant(); croissant.children[0].geometry.center(); scene.add(croissant);
  const cup = M.cup(); scene.add(cup); const art = cup.userData.art, liquid = cup.userData.liquid;
  const beans = Array.from({ length: 16 }, (_, i) => { const b = M.bean(); b.userData = { x: ((i * 0.618) % 1) * 2 - 1, y: ((i * 0.377) % 1) * 2 - 1, z: -2 + (i % 5) * 1.1, s: 0.2 + (i % 4) * 0.07, r: i }; scene.add(b); return b; });

  // Coffee stream: a tube whose surface ripples downwards
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 40, true), M.mat(0x6b3216, { roughness: 0.15, clearcoat: 1 })), sp = stream.geometry.attributes.position, s0 = sp.array.slice(); scene.add(stream);
  const drops = Array.from({ length: 12 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), stream.material); scene.add(d); return d; });

  // Phone
  const phone = new THREE.Group(), rounded = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0); s.lineTo(w / 2, h / 2 - r); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2); s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5); return s; };
  M.add(phone, new THREE.ExtrudeGeometry(rounded(2.5, 5.1, 0.42), { depth: 0.2, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 6, curveSegments: 20 }), M.mat(0x3a1d11, { roughness: 0.3, clearcoat: 0.8 }), 0, 0, -0.2);
  const pc = document.createElement('canvas'); pc.width = 620; pc.height = 1264; const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
  const sg = new THREE.ShapeGeometry(rounded(2.4, 4.9, 0.37), 20), uv = sg.attributes.uv, po = sg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i) / 2.4 + 0.5, po.getY(i) / 4.9 + 0.5);
  phone.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: pt, toneMapped: false }))); phone.children[1].position.z = 0.075; scene.add(phone);
  const img = (src) => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }), [roomImg, bearImg] = await Promise.all([img('img/room.webp'), img('img/food/bear.webp')]);
  const drawPhone = (scan) => {
    const x = pc.getContext('2d'); x.fillStyle = '#fff6e9'; x.fillRect(0, 0, 620, 1264); x.fillStyle = '#f6b7c4'; x.fillRect(0, 0, 620, 210); x.fillStyle = '#3a1d11'; x.beginPath(); x.roundRect(225, 28, 170, 44, 22); x.fill();
    x.textAlign = 'center'; x.fillStyle = '#4a2618'; x.font = "52px 'Titan One'"; x.fillText('CafeQSwift', 310, 160); x.font = "46px 'Titan One'"; x.fillText('Hello, Table 4', 310, 300); x.font = '600 30px Figtree'; x.fillStyle = '#7d5a48'; x.fillText('Scan, sip and stay a while', 310, 350);
    if (roomImg) x.drawImage(roomImg, 56, 420, 508, 508 * roomImg.height / roomImg.width);
    x.lineWidth = 14; x.lineCap = 'round'; for (const [a, b, sx, sy, c] of [[56, 400, 1, 1, '#8fb08c'], [564, 400, -1, 1, '#ee8fa3'], [56, 880, 1, -1, '#ee8fa3'], [564, 880, -1, -1, '#8fb08c']]) { x.strokeStyle = c; x.beginPath(); x.moveTo(a, b + sy * 70); x.lineTo(a, b + sy * 26); x.quadraticCurveTo(a, b, a + sx * 26, b); x.lineTo(a + sx * 70, b); x.stroke(); }
    const y = 410 + scan * 460, g = x.createLinearGradient(0, y - 90, 0, y); g.addColorStop(0, 'rgba(238,143,163,0)'); g.addColorStop(1, 'rgba(238,143,163,.45)'); x.fillStyle = g; x.fillRect(60, y - 90, 500, 90); x.fillStyle = '#ee6f8a'; x.fillRect(60, y, 500, 6);
    if (bearImg) x.drawImage(bearImg, 400, 922, 150, 150); x.fillStyle = '#2b130a'; x.beginPath(); x.roundRect(60, 1056, 500, 112, 56); x.fill(); x.fillStyle = '#4a2618'; x.beginPath(); x.roundRect(60, 1046, 500, 112, 56); x.fill(); x.fillStyle = '#fff6e9'; x.font = "40px 'Titan One'"; x.fillText('Scan to order', 310, 1116); pt.needsUpdate = true;
  }; drawPhone(0.3);

  // Room and bear, tilted so a straight camera sees them isometrically
  const tilt = new THREE.Group(), turn = new THREE.Group(), R = M.room(), bear = M.bear(); tilt.add(turn); turn.add(R.root, bear); scene.add(tilt); bear.scale.setScalar(1.25); R.tables.T4.food.visible = true;

  // ── Timeline: scroll position becomes u, then keyframes set every object ──
  let A = [], W = 1, wide = true, vh = 1;
  const size = () => {
    const w = innerWidth, h = canvas.clientHeight; vh = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); W = 3.75 * cam.aspect; wide = w > 760;
    const top = (id) => $(id).offsetTop, end = (id) => top(id) + $(id).offsetHeight - vh; A = [0, top('#pour'), end('#pour'), top('#scan'), end('#scan'), top('#floor'), end('#floor'), end('#floor') + vh];
  }; addEventListener('resize', size); size(); document.fonts.ready.then(size);
  const toU = (y) => { for (let i = 1; i < A.length; i++) if (y < A[i]) return i - 1 + (y - A[i - 1]) / (A[i] - A[i - 1]); return 7; };
  const ease = (t) => t * t * (3 - 2 * t), key = (u, ...k) => { if (u <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (u <= k[i][0]) { const [a, p] = k[i - 1], [b, q] = k[i]; return p + (q - p) * ease((u - a) / (b - a)); } return k.at(-1)[1]; }, seg = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));
  const BG = [[0, '#4a2618'], [0.35, '#4a2618'], [0.9, '#fbe3c4'], [2.2, '#fbe3c4'], [2.8, '#f6b7c4'], [4.1, '#f6b7c4'], [4.7, '#cfdfca'], [7, '#cfdfca']].map(([u, c]) => [u, new THREE.Color(c)]), bg = new THREE.Color();
  const mouse = { x: 0, y: 0 }; addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; });
  const says = $$('.act .say'), bub = $('#bub'), v = new THREE.Vector3(); let y = scrollY, mx = 0, my = 0;
  const stop = [[0.05, 0.45], [4.85, 0.45], [4.85, 0.45]];                       // the bear's walk to Table 4
  canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700 });

  function frame(now) {
    const t = calm ? 0 : now / 1000; y += (scrollY - y) * (calm ? 1 : 0.14); if (Math.abs(scrollY - y) < 0.3) y = scrollY;
    const past = Math.max(0, scrollY - A[6]); if (past > vh * 1.1) return; canvas.style.transform = past ? `translateY(${-past}px)` : '';
    const u = toU(y); mx += (mouse.x - mx) * 0.06; my += (mouse.y - my) * 0.06;
    let i = 1; while (i < BG.length - 1 && u > BG[i][0]) i++; bg.copy(BG[i - 1][1]).lerp(BG[i][1], ease(seg(u, BG[i - 1][0], BG[i][0]))); document.body.style.background = '#' + bg.getHexString();
    const ox = wide ? Math.min(W * 0.46, 3.7) : 0, oy = wide ? 0 : 1.35, fit = wide ? 1 : 0.72;

    croissant.visible = u < 1; const cs = (wide ? 1.5 : 0.92) * key(u, [0, 1], [1, 1.5]); croissant.scale.setScalar(cs);
    croissant.position.set(key(u, [0, wide ? Math.min(W * 0.24, 1.6) : W * 0.22], [1, W * 1.6]) + mx * 0.25, (wide ? 1.35 : 1.75) + key(u, [0, 0], [1, 3.4]) + Math.sin(t * 1.1) * 0.1 - my * 0.15, 2.6); croissant.rotation.set(0.75 + u * 2.4 + my * 0.15, -0.35 + Math.sin(t * 0.5) * 0.22 + mx * 0.3, -0.42 + u * 1.6);
    beans.forEach(b => { const d = b.userData; b.visible = u < 2.6; b.position.set(d.x * W * 1.02 + mx * 0.12 * d.z, ((d.y * 4.4 + u * (3 + d.z) + 5.2) % 10.4) - 5.2 + Math.sin(t + d.r) * 0.08, d.z); b.rotation.set(d.r + t * 0.25 + u * 2, d.r * 2 + t * 0.2, d.r); const over = u > 0.75 && (wide ? b.position.x < 0 && Math.abs(b.position.y) < 2.7 : b.position.y < -0.9) ? 0 : 1; d.k = (d.k ?? 1) + (over - (d.k ?? 1)) * 0.15; b.scale.setScalar(0.0001 + d.s * d.k * (1 - seg(u, 2.1, 2.6))); });

    const cx = key(u, [0, wide ? W * 0.6 : W * 0.35], [1, ox], [2.05, ox], [2.7, ox + W * 1.4]), cy = key(u, [0, wide ? -2.3 : -1.0], [1, -1.9 * fit + oy], [2.05, -1.9 * fit + oy], [2.7, 3]);
    cup.visible = u < 2.7; cup.position.set(cx, cy, key(u, [0, 3], [1, 1])); cup.scale.setScalar(key(u, [0, wide ? 0.95 : 0.6], [1, 1.95 * fit], [2.7, 1.2])); cup.rotation.set(0.42 + (u < 1 ? my * 0.1 : 0), key(u, [0, -0.5], [1, -0.35], [2, 0.55], [2.7, 3]), key(u, [0, 0.12], [1, 0], [2, 0], [2.7, -0.8]));
    const fill = u < 0.7 ? 1 : key(u, [1.02, 0], [1.75, 1]); liquid.position.y = 0.3 + fill * 0.72; liquid.scale.setScalar(0.52 + 0.48 * Math.sqrt(fill)); art.visible = u < 0.7 || u > 1.72; art.scale.setScalar(u < 0.7 ? 1 : 0.01 + seg(u, 1.72, 1.95)); art.scale.y = 1;
    const on = u > 0.86 && u < 1.86; stream.visible = on; drops.forEach(d => { d.visible = on && u > 1.02; });
    if (on) {
      const top = 6, land = cup.position.y + liquid.position.y * cup.scale.y * Math.cos(0.42), a = key(u, [0.86, top], [1.02, land]), z = key(u, [1.72, top], [1.86, land]), h = Math.max(0.01, z - a), w = 0.15 * fit; stream.position.set(cx, a + h / 2, cup.position.z + 0.45 * fit); stream.scale.set(w, h, w);
      for (let k = 0; k < sp.count; k++) { const yy = s0[k * 3 + 1], g = 1 + 0.16 * Math.sin(yy * 26 + t * 16) + 0.45 * Math.max(0, -yy - 0.42) * 10 * 0.12; sp.setX(k, s0[k * 3] * g + 0.18 * Math.sin(yy * 7 + t * 5)); sp.setZ(k, s0[k * 3 + 2] * g); } sp.needsUpdate = true;
      drops.forEach((d, k) => { const q = (t * 1.5 + k / 12) % 1, an = k * 2.4; d.position.set(cx + Math.cos(an) * q * 0.85, land + 1.5 * q * (1 - q) * 1.5, stream.position.z + Math.sin(an) * q * 0.55); d.scale.setScalar(1 - q * 0.6); });
    }

    phone.visible = u > 2.15 && u < 4.6; phone.position.set(key(u, [2.2, ox], [4.05, ox], [4.6, ox + 1]), key(u, [2.2, -9], [3, oy], [4.05, oy], [4.6, 9]) + Math.sin(t * 1.2) * 0.06, key(u, [4.05, 1], [4.6, 0])); phone.scale.setScalar(key(u, [2.2, 1.2 * fit], [4.05, 1.2 * fit], [4.6, 1 * fit])); phone.rotation.set(-0.08 - my * 0.06, key(u, [2.2, -3.6], [3, -0.42], [4, 0.36], [4.6, 1.6]) + mx * 0.12, key(u, [3, 0.09], [4, -0.05]));
    if (phone.visible) drawPhone(0.5 - 0.5 * Math.cos(t * 1.9 + u * 3));

    tilt.visible = u > 4.25; if (tilt.visible) {
      const s = (wide ? key(u, [4.6, 0.36], [5, 0.4], [6, 0.475]) : W / 10.6 * key(u, [5, 1], [6, 1.12])); tilt.scale.setScalar(s); tilt.rotation.x = 0.6; turn.rotation.y = -Math.PI / 4 + key(u, [4.3, 0.9], [5.1, 0.1], [6, -0.12]) + mx * 0.04; tilt.position.set(wide ? 0.6 : 0, (wide ? -0.5 : 0.9) + key(u, [4.6, -0.4], [5, 0]), 0);
      R.parts.forEach((p, k) => { const q = seg(u, 4.32 + k * 0.021, 4.62 + k * 0.021), e = 1 - (1 - q) ** 3; p.position.y = p.userData.home.y + (1 - e) * (p.userData.from === 'up' ? -9 : 13); p.scale.setScalar(Math.max(0.001, Math.min(1, q * 2.2))); p.rotation.x = (1 - e) * 0.5; });
      const w = seg(u, 5.2, 5.6); const [a, b] = stop; bear.position.set(a[0] + (b[0] - a[0]) * w, -0.1, 0.45); const walking = w > 0 && w < 1; bear.rotation.y += ((walking ? Math.PI / 2 : w === 1 ? 2.6 : 0.8) - bear.rotation.y) * 0.12; bear.scale.setScalar(1.25 * seg(u, 4.95, 5.1) + 0.001); bear.userData.step(calm ? 0 : now / 1000 + w * 4, walking);
      R.tables.T4.ring.material.opacity = seg(u, 5.06, 5.16); R.tables.T4.ring.scale.setScalar(1 + 0.05 * Math.sin(t * 5));
      R.tables.T4.group.getWorldPosition(v); v.y += 1.3 * s; v.project(cam); bub.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * canvas.clientHeight - past}px)`;
    } bub.style.opacity = seg(u, 5.06, 5.14) * (1 - seg(u, 6.6, 6.8));

    [[1.02, 1.95], [3.0, 3.98], [5.0, 7]].forEach(([a, b], k) => { const q = seg(u, a - 0.16, a), z = k === 2 ? 0 : seg(u, b, b + 0.2); says[k].style.opacity = q * (1 - z); says[k].style.transform = `translateY(${(1 - ease(q)) * 60 - z * 60}px)`; });
    renderer.render(scene, cam);
  }
  renderer.setAnimationLoop(frame);
}
