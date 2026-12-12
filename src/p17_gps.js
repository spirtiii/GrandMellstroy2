
/* =================== v5: GPS route, big map with waypoint, «У Гоши» car service =================== */
const GPS = { wp: null, path: null, t: 0, tgt: null };
const NR = NB + 1; // roads per axis
function snapRoad(x, z) {
  x = clamp(x, -HALF, HALF); z = clamp(z, -HALF, HALF);
  const i = clamp(Math.round((x + HALF) / PITCH), 0, NB), j = clamp(Math.round((z + HALF) / PITCH), 0, NB);
  const dv = Math.abs(x - roadPos(i)), dh = Math.abs(z - roadPos(j));
  if (dv < dh) { const j0 = clamp(Math.floor((z + HALF) / PITCH), 0, NB - 1); return { x: roadPos(i), z, a: [i, j0], b: [i, j0 + 1] }; }
  const i0 = clamp(Math.floor((x + HALF) / PITCH), 0, NB - 1); return { x, z: roadPos(j), a: [i0, j], b: [i0 + 1, j] };
}
const nid = (i, j) => i * NR + j, npos = n => [roadPos(Math.floor(n / NR)), roadPos(n % NR)];
function gpsRoute(sx, sz, tx, tz) {
  const S0 = snapRoad(sx, sz), E0 = snapRoad(tx, tz);
  const same = S0.a[0] === E0.a[0] && S0.a[1] === E0.a[1] && S0.b[0] === E0.b[0] && S0.b[1] === E0.b[1];
  if (same) return [[sx, sz], [S0.x, S0.z], [E0.x, E0.z], [tx, tz]];
  const N = NR * NR, dist = new Float32Array(N).fill(1e9), prev = new Int16Array(N).fill(-1), done = new Uint8Array(N);
  for (const e of [S0.a, S0.b]) { const n = nid(...e), [px, pz] = npos(n); dist[n] = Math.hypot(px - S0.x, pz - S0.z); }
  const endD = n => { for (const e of [E0.a, E0.b]) if (nid(...e) === n) { const [px, pz] = npos(n); return Math.hypot(px - E0.x, pz - E0.z); } return -1; };
  let best = 1e9, bestN = -1;
  for (;;) {
    let u = -1, ud = 1e9; for (let n = 0; n < N; n++) if (!done[n] && dist[n] < ud) { ud = dist[n]; u = n; }
    if (u < 0 || ud >= best) break; done[u] = 1;
    const ed = endD(u); if (ed >= 0 && ud + ed < best) { best = ud + ed; bestN = u; }
    const i = Math.floor(u / NR), j = u % NR;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a > NB || b > NB) continue; const v = nid(a, b); if (ud + PITCH < dist[v]) { dist[v] = ud + PITCH; prev[v] = u; } }
  }
  if (bestN < 0) return null;
  const pts = [[tx, tz], [E0.x, E0.z]]; for (let n = bestN; n >= 0; n = prev[n]) pts.push(npos(n));
  pts.push([S0.x, S0.z], [sx, sz]); return pts.reverse();
}
function gpsTarget() {
  if (GPS.wp) return GPS.wp;
  if (objMarker.userData.has && $('#mission').style.display === 'block') return { x: objMarker.userData.x, z: objMarker.userData.z };
  return null;
}
function updGPS(dt) {
  GPS.t -= dt; if (GPS.t > 0) return; GPS.t = .4;
  const t = gpsTarget(); const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  if (GPS.wp && Math.hypot(GPS.wp.x - px, GPS.wp.z - pz) < 14 && !P.inside) { GPS.wp = null; sfx('click'); toast('📍 Ты на месте', 'good', 1400); }
  GPS.path = t && Math.hypot(t.x - px, t.z - pz) > 18 ? gpsRoute(px, pz, t.x, t.z) : null;
  GPS.col = GPS.wp ? '#e040fb' : '#ffd54a';
}
function drawRoute(g, px, pz, sc) {
  if (!GPS.path) return;
  g.strokeStyle = GPS.col; g.lineWidth = 5 / sc; g.lineJoin = 'round'; g.lineCap = 'round'; g.globalAlpha = .9;
  g.beginPath(); GPS.path.forEach(([x, z], k) => k ? g.lineTo(x - px, z - pz) : g.moveTo(x - px, z - pz)); g.stroke(); g.globalAlpha = 1;
}

/* ---------- big map ---------- */
{
  const st = document.createElement('style');
  st.textContent = `#bigmap{position:fixed;inset:0;z-index:60;background:rgba(8,10,16,.92);display:none;align-items:center;justify-content:center;touch-action:none}
#bigmap canvas{max-width:96vw;max-height:92vh;border-radius:18px;box-shadow:0 10px 40px #000a}
#bigmap .x{position:absolute;top:calc(12px + env(safe-area-inset-top));right:calc(14px + env(safe-area-inset-right));width:46px;height:46px;border-radius:50%;border:0;background:#fff2;color:#fff;font-size:22px;backdrop-filter:blur(8px)}
#bigmap .hint{position:absolute;bottom:calc(10px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;color:#fffc;font:600 13px system-ui}`;
  document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'bigmap'; d.innerHTML = '<canvas width="900" height="900"></canvas><button class="x">✕</button><div class="hint">Тапни по карте — поставить метку · тапни по метке — убрать</div>'; document.body.appendChild(d);
}
const bigEl = $('#bigmap'), bigC = bigEl.querySelector('canvas'), bg2 = bigC.getContext('2d');
function openBigMap() { if (!playing || CS.on) return; if (document.pointerLockElement) document.exitPointerLock(); paused = true; bigEl.style.display = 'flex'; GPS.t = 0; updGPS(1); drawBigMap(); sfx('click'); }
function closeBigMap() { bigEl.style.display = 'none'; paused = false; }
bigEl.querySelector('.x').addEventListener('pointerdown', e => { e.stopPropagation(); closeBigMap(); });
const BM = 900, bms = BM / (2 * LIMIT), bx = v => (v + LIMIT) * bms;
bigC.addEventListener('pointerdown', e => {
  e.stopPropagation(); const r = bigC.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * BM / bms - LIMIT, z = (e.clientY - r.top) / r.height * BM / bms - LIMIT;
  if (GPS.wp && Math.hypot(GPS.wp.x - x, GPS.wp.z - z) < 25) GPS.wp = null; else GPS.wp = { x: clamp(x, -HALF, HALF), z: clamp(z, -HALF, HALF) };
  sfx('click'); GPS.t = 0; updGPS(1); drawBigMap();
});
$('#mapw').addEventListener('pointerdown', e => { e.stopPropagation(); openBigMap(); });
function drawBigMap() {
  const g = bg2; g.clearRect(0, 0, BM, BM); g.drawImage(mapBase, 0, 0, BM, BM);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  g.save(); g.translate(BM / 2, BM / 2); g.scale(bms, bms); g.translate(px, pz); drawRoute(g, px, pz, bms * .6); g.restore();
  const ic = (x, z, t, col = '#fff') => { g.font = '26px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000a'; g.beginPath(); g.arc(bx(x), bx(z), 17, 0, 7); g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); g.fillText(t, bx(x), bx(z) + 1); };
  for (const d of doors) if (d.kind === 'shop') ic(d.x, d.z, { guns: '🔫', food: '🛒', cars: '🚗', clothes: '👕' }[d.shop] || '🏪', '#29b6f6');
  for (const [k, t] of [['mansion', '🏰'], ['police', '🚓'], ['hospital', '✚'], ['shaurma', '🌯'], ['grandma', '👵'], ['orphan', '🧸'], ['yolka', '🎄']]) if (POI[k]) ic(POI[k].x, POI[k].z, t, '#ffd54a');
  ic(GARAGE.x, GARAGE.z, '🔧', '#7CFC6A'); if (RACE.start) ic(RACE.start.x, RACE.start.z, '🏁', '#ff1744');
  const t = gpsTarget(); if (t && !GPS.wp) ic(t.x, t.z, '⭐', '#ffd54a');
  if (GPS.wp) ic(GPS.wp.x, GPS.wp.z, '📍', '#e040fb');
  const yaw = P.car ? P.car.yaw : P.yaw;
  g.save(); g.translate(bx(px), bx(pz)); g.rotate(-yaw + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.fill(); g.stroke(); g.restore();
}

/* ---------- «У Гоши»: repair + respray, loses the cops at 1-2 stars ---------- */
const GARAGE = { x: blockMin(1) + BLK / 2, z: roadPos(4) + 3.5 };
let garageMk = null, garageBusy = false;
function initGarage() {
  garageMk = makeMarker(0x7CFC6A, 2.6); garageMk.position.set(GARAGE.x, 1.2, GARAGE.z);
  const sgn = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6), new THREE.MeshBasicMaterial({ map: signTex('🔧 АВТОСЕРВИС «У ГОШИ»', '#1b5e20', '#fff', 512, 118) }));
  sgn.position.set(GARAGE.x, 4.2, roadPos(4) + ROAD / 2 + 1.2); sgn.rotation.y = Math.PI; scene.add(sgn);
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.25, 4.2, .25), lam(0x37474f)); p.position.set(GARAGE.x + sd * 3.3, 2.1, roadPos(4) + ROAD / 2 + 1.3); p.castShadow = true; scene.add(p); }
}
function rebuildCar(c, col) {
  const n = makeCar(c.type, col); n.x = c.x; n.z = c.z; n.y = c.y; n.yaw = c.yaw; n.owned = c.owned; n.keep = c.keep; n.driver = c.driver; n.onEnter = c.onEnter;
  for (const k of ['neon', 'rimCol', 'armor', 'nitroK']) if (c[k] !== undefined) n[k] = c[k];
  if (n.neon) setNeon(n, n.neon); if (n.armor) { n.hp = n.T.hp * 1.6; }
  const i = cars.indexOf(c); scene.remove(c.g); if (i >= 0) cars[i] = n; return n;
}
// neon underglow: a soft additive light pad under the car
const neonTex = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, false);
function setNeon(c, col) {
  if (c.neonM) { c.vis.remove(c.neonM); c.neonM = null; }
  c.neon = col; if (!col) return;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(c.T.W + 1.6, c.T.L + 1.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: neonTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .9 }));
  m.position.y = .06; m.renderOrder = 2; c.vis.add(m); c.neonM = m;
  // strip lights along the sills
  for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, c.T.L * .7), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.5) })); st.position.set(sd * (c.T.W / 2 - .15), .3, 0); m.add(st); st.position.y = .24; }
}
const PAINTS = [['Красный', 0xc62828], ['Синий', 0x1565c0], ['Чёрный', 0x151515], ['Белый', 0xf2f2f2], ['Золото', 0xd4a537], ['Розовый', 0xec407a], ['Зелёный', 0x2e7d32], ['Оранжевый', 0xef6c00]];
const NEONS = [['Фиолетовый', 0xb000ff], ['Голубой', 0x00e5ff], ['Красный', 0xff1744], ['Зелёный', 0x00e676], ['Розовый', 0xff4fd8]];
const RIMS = [['Хром', 0xffffff], ['Золотые', 0xffc93c], ['Чёрные', 0x3a3a3a], ['Красные', 0xff3030]];
function garageMenu(c) {
  if (document.pointerLockElement) document.exitPointerLock();
  const pay = (price, fn) => () => { if (S.money < price) return 'Не хватает денег'; S.money -= price; updHud(); sfx('cash'); fn(); garageMenu(P.car); return 'keep'; };
  const keepPaint = ['police', 'taxi', 'swat', 'plow', 'ambulance'].includes(c.type);
  const items = [
    ['🔧 Ремонт', c.hp >= c.T.hp * (c.armor ? 1.6 : 1) - 1 && !c.panels.some(p => p.off || p.loose) && c.glassOk && !c.wheelOff.some(v => v) ? 'целая' : '300 ₽', pay(300, () => { const n = rebuildCar(c, c.col); P.car = n; n.driver = 'player'; toast('🔧 Как новая', 'good', 1400); })],
  ];
  if (!keepPaint) items.push(['🎨 Покраска', '400 ₽ · копы теряют след', () => { showMenu('Покраска', 'Гоша: «Какой цвет?»', [...PAINTS.map(([n, col]) => [n, '400 ₽', pay(400, () => { const nc = rebuildCar(c, col); P.car = nc; nc.driver = 'player'; if (S.wanted > 0 && S.wanted <= 2) { S.wanted = 0; updHud(); toast('Копы потеряли след 😎', 'good', 1600); hype(5, 'evade'); } })]), ['Назад', '', () => { garageMenu(P.car); return 'keep'; }]]); return 'keep'; }]);
  items.push(['💜 Неон', c.neon ? 'стоит' : '1 500 ₽', () => { showMenu('Неоновая подсветка', 'Ночью — огонь', [...NEONS.map(([n, col]) => [n, '1 500 ₽', pay(1500, () => setNeon(P.car, col))]), ['Снять неон', '', () => { setNeon(P.car, null); garageMenu(P.car); return 'keep'; }], ['Назад', '', () => { garageMenu(P.car); return 'keep'; }]]); return 'keep'; }]);
  items.push(['🛞 Диски', '600 ₽', () => { showMenu('Диски', 'Гоша: «Золотые — для пацанов»', [...RIMS.map(([n, col]) => [n, '600 ₽', pay(600, () => { P.car.rimCol = col; })]), ['Назад', '', () => { garageMenu(P.car); return 'keep'; }]]); return 'keep'; }]);
  items.push(['🛡 Бронирование', c.armor ? 'есть' : '2 500 ₽', c.armor ? () => 'Уже бронированная' : pay(2500, () => { c.armor = 1; c.hp = c.T.hp * 1.6; toast('🛡 Машина выдержит в 1.6 раза больше', 'good', 1800); })]);
  items.push(['🚀 Нитро+', c.nitroK ? 'стоит' : '1 200 ₽', c.nitroK ? () => 'Уже стоит' : pay(1200, () => { c.nitroK = 1.6; toast('🚀 Нитро мощнее и дольше', 'good', 1600); })]);
  items.push(['Уехать', '', () => { }]);
  showMenu('🔧 Автосервис «У Гоши»', `Тачка: ${c.T.name} · у тебя ${fmt(S.money)} ₽`, items);
}
function updGarage(dt) {
  if (!garageMk) return;
  garageMk.visible = !CS.on && !P.inside; garageMk.rotation.y += dt;
  const c = P.car; if (!c || CS.on) return;
  const inside = Math.hypot(c.x - GARAGE.x, c.z - GARAGE.z) < 3.4;
  if (!inside) { garageBusy = false; return; }
  if (garageBusy || speedOf(c) > 3 || c.type === 'dozer' || c.type === 'bus' || c.tumble) return;
  garageBusy = true; c.vx = c.vz = 0; c.thr = 0; c.w = 0;
  garageMenu(c);
}
