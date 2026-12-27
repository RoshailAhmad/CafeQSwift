// A live 3D view of the cafe floor (used by the table picker, waiter hub and admin portal), and a spinning dish.
import { THREE, room, bear, FOODS, makeRenderer, light, TABLE_POS } from './models.js';
import { STATUS_COLOR, calm } from './ui.js';

const hasGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

export async function roomView(host, { onPick, labels = false } = {}) {
  host.classList.add('room');
  const pins = {}, state = {};
  for (const id of Object.keys(TABLE_POS)) {
    const p = document.createElement('button'); p.type = 'button'; p.className = 'pin'; p.innerHTML = `<b>${id.slice(1)}</b>`; p.setAttribute('aria-label', 'Table ' + id.slice(1));
    p.onclick = () => onPick?.(id); host.append(p); pins[id] = p; state[id] = 'Available';
  }
  const api = { setTables, select, alert, serve: () => {} };
  function setTables(list) { for (const t of list) if (pins[t.id]) { state[t.id] = t.status; pins[t.id].style.setProperty('--c', STATUS_COLOR[t.status] || '#fff'); pins[t.id].setAttribute('aria-label', `Table ${t.id.slice(1)}, ${t.status}`); if (three) three.tables[t.id].food.visible = t.status === 'Occupied' || t.status === 'Served'; } dirty = true; }
  function select(id) { for (const k in pins) { pins[k].classList.toggle('sel', k === id); if (three) three.tables[k].ring.material.opacity = k === id ? 1 : 0; } dirty = true; }
  function alert(id, on = true, text) { const p = pins[id]; if (!p) return; p.classList.toggle('new', on); p.firstChild.textContent = on && text ? text : id.slice(1); }
  let three = null, dirty = true;

  if (!hasGL()) { host.insertAdjacentHTML('afterbegin', '<img src="img/room.webp" alt="The cafe floor">'); Object.entries(TABLE_POS).forEach(([id, [x, z]]) => { pins[id].style.transform = `translate(${host.clientWidth * (.5 + (x - z) * .034)}px,${host.clientHeight * (.62 + (x + z) * .022)}px)`; }); return api; }
  await document.fonts.load("20px 'Titan One'").catch(() => {});

  const canvas = document.createElement('canvas'); host.prepend(canvas);
  const renderer = makeRenderer(canvas), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(); light(scene, renderer, 13);
  const { root, tables } = room(); scene.add(root); three = { tables };
  const b = bear(); b.scale.setScalar(1.2); b.position.set(0.05, -0.1, 0.45); b.rotation.y = 0.8; scene.add(b);
  const spot = new THREE.Vector3();

  let yaw = Math.PI / 4, want = yaw, path = [], arrive = null;
  const aisle = (id) => TABLE_POS[id][1] + 1.5;
  // The bear keeps to the aisles, so it never walks through a table.
  api.serve = (id) => new Promise(done => {
    if (calm || !TABLE_POS[id]) return done();
    const z = Math.min(6.1, aisle(id)), at = b.position, mid = 0.05;
    path = Math.abs(at.z - z) > 0.1 ? [[mid, at.z], [mid, z], [TABLE_POS[id][0], z]] : [[TABLE_POS[id][0], z]]; arrive = done;
  });

  function size() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); const a = w / h, k = Math.max(8.7, 10.6 / a);
    Object.assign(cam, { left: -k * a, right: k * a, top: k, bottom: -k, near: 0.1, far: 90 }); cam.updateProjectionMatrix(); dirty = true;
  }
  new ResizeObserver(size).observe(host); size();

  let down = null, moved = 0; const ray = new THREE.Raycaster();
  canvas.addEventListener('pointerdown', e => { down = e.clientX; moved = 0; });
  addEventListener('pointermove', e => { if (down === null) return; moved += Math.abs(e.clientX - down); want = Math.min(1.25, Math.max(0.32, want - (e.clientX - down) * 0.005)); down = e.clientX; });
  addEventListener('pointerup', () => { down = null; });
  canvas.addEventListener('click', e => {
    if (moved > 6 || !onPick) return; const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
    let o = ray.intersectObject(root, true)[0]?.object; while (o && !o.userData.table) o = o.parent; if (o) onPick(o.userData.table);
  });

  // Tables drop into place when the room first appears.
  const parts = root.children, t0 = performance.now(); if (!calm) parts.forEach((p, i) => { p.userData.delay = i * 26; });
  let seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(host);
  let last = 0, intro = !calm;
  renderer.setAnimationLoop(now => {
    if (!seen || document.hidden) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (intro) { intro = false; for (const p of parts) { const k = Math.min(1, Math.max(0, (now - t0 - p.userData.delay) / 620)); if (k < 1) intro = true; const e = 1 - (1 - k) ** 3; p.position.y = p.userData.home.y + (1 - e) * (p.userData.from === 'up' ? -4 : 7); p.scale.setScalar(0.001 + Math.min(1, e * 1.05)); if (k === 1) p.scale.setScalar(1); } dirty = true; }
    if (Math.abs(want - yaw) > 0.001) { yaw += (want - yaw) * 0.12; dirty = true; }
    let walking = false;
    if (path.length) { const [x, z] = path[0], dx = x - b.position.x, dz = z - b.position.z, d = Math.hypot(dx, dz), s = 3.4 * dt; walking = true; if (d <= s) { b.position.x = x; b.position.z = z; path.shift(); if (!path.length) { arrive?.(); arrive = null; } } else { b.position.x += dx / d * s; b.position.z += dz / d * s; } if (d > 0.02) { let t = Math.atan2(dx, dz) - b.rotation.y; t = Math.atan2(Math.sin(t), Math.cos(t)); b.rotation.y += t * 0.2; } } else if (Math.abs(b.rotation.y - 0.8) > 0.01) b.rotation.y += (0.8 - b.rotation.y) * 0.06;
    if (!calm) { b.userData.step(now / 1000, walking); if (walking || Math.floor(now / 50) % 2) dirty = true; }
    if (!dirty) return; dirty = false;
    cam.position.set(Math.sin(yaw) * 30, 25, Math.cos(yaw) * 30); cam.lookAt(0, 1.35, 0); renderer.render(scene, cam);
    const w = host.clientWidth, h = host.clientHeight;
    for (const id in pins) { spot.set(TABLE_POS[id][0], 1.5, TABLE_POS[id][1]).project(cam); pins[id].style.transform = `translate(${(spot.x + 1) / 2 * w}px,${(1 - spot.y) / 2 * h}px)`; }
  });
  setTables(Object.entries(state).map(([id, status]) => ({ id, status })));
  return api;
}

// One dish that turns slowly and can be spun by hand.
export function dishView(canvas) {
  if (!hasGL()) return null;
  const renderer = makeRenderer(canvas), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60); light(scene, renderer, 4, 1.05);
  const hold = new THREE.Group(); scene.add(hold); let spin = 0, vel = 0.5, pop = 1, down = null, seen = true;
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } };
  new ResizeObserver(size).observe(canvas); size(); new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(canvas);
  canvas.addEventListener('pointerdown', e => { down = e.clientX; }); addEventListener('pointermove', e => { if (down !== null) { vel = (e.clientX - down) * 0.5; down = e.clientX; } }); addEventListener('pointerup', () => { down = null; });
  let last = 0; renderer.setAnimationLoop(now => {
    if (!seen || document.hidden) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    vel += ((calm ? 0 : 0.5) - vel) * 0.04; spin += vel * dt; pop += (1 - pop) * 0.12;
    hold.rotation.set(0.12, spin, Math.sin(now / 1100) * (calm ? 0 : 0.05)); hold.position.y = calm ? 0 : Math.sin(now / 900) * 0.07; hold.scale.setScalar(pop * hold.userData.k || 1); renderer.render(scene, cam);
  });
  return { show(name) { hold.clear(); const d = FOODS[name](); const bx = new THREE.Box3().setFromObject(d), c = bx.getCenter(new THREE.Vector3()), r = bx.getBoundingSphere(new THREE.Sphere()).radius; d.position.sub(c); hold.add(d); hold.userData.k = 1.65 / r; pop = calm ? 1 : 0.3; vel = 7; spin = 0.4; cam.position.set(0, 2.9, 7.2); cam.lookAt(0, 0, 0); } };
}
