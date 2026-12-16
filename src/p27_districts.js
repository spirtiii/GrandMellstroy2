/* =================== v11.2: DISTRICTS, THEIR GOPNIKS, AND THE ТЦК ===================
   Four districts on crooked streets around the centre, each with its own look, its own people and its own gang:
   Нахаловка (wooden private sector), Новостройки (colourful towers), Промзона (warehouses, garages, chimneys),
   Шанхай (old two-storey barracks). Then the ТЦК from part one: a khaki van that comes for Мелстрой. */
const DGANG = {
  nah: { name: 'Нахаловские', look: { shirt: 0x111111, pants: 0x111111, stripes: 0xffffff, cap: 0x111111, shoe: 0xffffff }, weap: ['bat', 'fist', 'fist', 'pistol'],
    lines: ['Э, ты с какого района?', 'Нахаловка — наш район, понял?', 'Семки есть?', 'Слышь, позвонить дай', 'Мелстрой, а чё такой дерзкий?'] },
  nov: { name: 'Новостроевские', look: { shirt: 0xf5f5f5, pants: 0x1a237e, stripes: 0x1565c0, cap: undefined, shoe: 0x111111 }, weap: ['fist', 'pistol', 'pistol', 'bat'],
    lines: ['Тут ипотечники живут, вали', 'Наш ЖК, наши правила', 'Ты не из нашего чата дома', 'Самокат не трогай!'] },
  prom: { name: 'Гаражные', look: { shirt: 0x3e2723, pants: 0x263238, cap: 0x212121, shoe: 0x212121 }, weap: ['bat', 'bat', 'pistol', 'shotgun'],
    lines: ['Чё в гаражах забыл?', 'Тут Колян движки перебирает, не мешай', 'Купи аккум, недорого', 'Э, это наш гаражный кооператив'] },
  shan: { name: 'Шанхайские', look: { shirt: 0xb71c1c, pants: 0x111111, stripes: 0xffffff, cap: 0xb71c1c, shoe: 0xffffff }, weap: ['fist', 'bat', 'pistol', 'uzi'],
    lines: ['Шанхай не прощает', 'Ты чё, попутал?', 'Мелстрой, а донатить кто будет?', 'Сюда без пропуска нельзя'] },
};
const DPEOPLE = {
  nah: { look: () => ({ hat: pick(['ushanka', 'none']), coat: true }), lines: ['Опять гопота на лавке', 'Дрова не завезли…', 'Собака соседская всю ночь выла'] },
  nov: { look: () => ({ hat: pick(['beanie', 'none']), glasses: Math.random() < .4, coat: Math.random() < .5 }), lines: ['Ипотека до 2054-го…', 'Где тут парковаться вообще?', 'В чате дома опять срач', 'Купил раф за 450'] },
  prom: { look: () => ({ shirt: pick([0xff6d00, 0x455a64]), vest: 0xff9100, hat: 'none' }), lines: ['Смена до восьми', 'Кто опять трубу спёр?', 'Перекур!', 'Начальник не видит — работаем'] },
  shan: { look: () => ({ hat: pick(['ushanka', 'beanie']), coat: true }), lines: ['Бараки под снос уже 30 лет', 'Тут раньше общага была', 'Мелстрой, займи сотку', 'Отопление опять отключили'] },
};
// ---------- building helpers: rotated boxes that keep the facade window grid (u = m/16, v = y/14) ----------
function rQuads(B, x, z, yaw, W, D, y0, H, tw = 16, th = 14, roof = 'flat', RB = null, rh = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), R = (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
  const C = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  for (let k = 0; k < 4; k++) { const [ax, az] = C[k], [bx, bz] = C[(k + 1) % 4], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L;
    B.quad(R(bx, 0, bz), R(ax, 0, az), R(ax, H, az), R(bx, H, bz), [nx * c + nz * s, 0, -nx * s + nz * c], [[0, y0 / th], [L / tw, y0 / th], [L / tw, (y0 + H) / th], [0, (y0 + H) / th]]); }
  if (roof === 'flat') (RB || B).quad(R(-W / 2, H, D / 2), R(W / 2, H, D / 2), R(W / 2, H, -D / 2), R(-W / 2, H, -D / 2), [0, 1, 0], [[0, 0], [W / 6, 0], [W / 6, D / 6], [0, D / 6]]);
  else { const ov = .45; for (const sd of [-1, 1]) { const L = Math.hypot(W / 2, rh), nn = [sd * rh / L * c, (W / 2) / L, -sd * rh / L * s];
      RB.quad(R(sd * (W / 2 + ov), H - .2, D / 2 + ov), R(sd * (W / 2 + ov), H - .2, -D / 2 - ov), R(0, H + rh, -D / 2 - ov), R(0, H + rh, D / 2 + ov), nn, [[0, 0], [(D + 2 * ov) / 3, 0], [(D + 2 * ov) / 3, L / 3], [0, L / 3]]);
      const gz = sd * D / 2, ga = sd < 0 ? W / 2 : -W / 2; B.quad(R(-ga, H, gz), R(ga, H, gz), R(0, H + rh, gz), R(0, H + rh, gz), [s * sd, 0, c * sd], [[0, H / th], [W / tw, H / th], [W / tw / 2, (H + rh) / th], [W / tw / 2, (H + rh) / th]]); } }
}
function rCollide(x, z, yaw, W, D, y0, H) { // cover a rotated footprint with small axis-aligned boxes
  const L = Math.max(W, D), S = Math.min(W, D), r = S * .45, n = Math.max(1, Math.round(L / (S * .8))), ux = W >= D ? Math.cos(yaw) : Math.sin(yaw), uz = W >= D ? -Math.sin(yaw) : Math.cos(yaw);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n * L - L / 2, cx = x + ux * t, cz = z + uz * t; addBox(cx - r, cx + r, cz - r, cz + r, y0 + H, 'dist', y0 - 1); }
}
const DBLD = [];
function initDistricts() {
  const fac = new Map(), getB = (m) => { if (!fac.has(m)) fac.set(m, new GeoBatch()); return fac.get(m); };
  const roofFlat = new GeoBatch();
  const plank = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 21) { g.fillStyle = `rgba(0,0,0,${.04 + Math.random() * .06})`; g.fillRect(0, y, 256, 21); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 19, 256, 2); }
    g.fillStyle = 'rgba(255,255,255,.9)'; for (const x of [40, 150]) { g.fillRect(x, 70, 56, 74); g.fillStyle = '#5b7486'; g.fillRect(x + 6, 76, 44, 62); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + 26, 76, 4, 62); g.fillRect(x + 6, 100, 44, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const woods = [0x6f9fc8, 0x7fae7a, 0xc8a070, 0xd9c27a].map(col => getB(farFog(wMat({ map: plank, color: col }))));
  const tileM = farFog(wMat({ map: TX('ph_snow_c.jpg', 1, true), color: 0xf2f5f8, side: THREE.DoubleSide })), metalRoof = farFog(wMat({ map: TX('ph_roof_c.jpg', 1, true), color: 0xb4c0c8, side: THREE.DoubleSide }));
  const ware = farFog(wMat({ map: TX('concrete_c.jpg', 1, true), color: 0xb9b4aa })), wareB = getB(ware), garM = farFog(wMat({ map: TX('door_house.jpg', 1, true), color: 0xa0a8b0 })), garB = getB(garM);
  const roofTileB = getB(tileM), metalB = getB(metalRoof);
  const free = (x, z, r) => roadW(x, z) < .97 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => roadW(x + a, z + b) < .97)
    && !DBLD.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * .82) && Math.max(Math.abs(x), Math.abs(z)) > SKIRT + 4 && distE(DISTRICTS.find(D => D.id === curD), x, z) < 1.08;
  let curD = '';
  for (const D of DISTRICTS) { curD = D.id;
    for (const st of D.streets) {
      const pts = st.pts, gap = D.id === 'nov' ? 30 : D.id === 'prom' ? 26 : 15;
      for (let s0 = 6; s0 < st.len - 6; s0 += gap * (.8 + wHash(s0, D.ax * 7 + D.az) * .5)) {
        const i = pts.findIndex(p => p.s >= s0); if (i < 1 || i >= pts.length - 1) continue;
        const p = pts[i], q = pts[i + 1], yaw = Math.atan2(q.x - p.x, q.z - p.z);
        for (const sd of [-1, 1]) for (const row of [0, 1]) {
          if (wHash(s0 * 3.3 + row, sd + D.az * 5 + D.ax * 9) < .1) continue;
          let W, Dp, H, kind = D.id;
          if (D.id === 'nah') { W = 6 + wHash(s0, sd) * 3; Dp = 7 + wHash(sd, s0) * 2; H = 3.1; }
          else if (D.id === 'nov') { W = 16 + wHash(s0, sd) * 6; Dp = 15 + wHash(sd, s0) * 5; H = 3.5 * irand(9, 16); }
          else if (D.id === 'prom') { if (wHash(s0, sd * 2) < .45) { kind = 'garage'; W = 18; Dp = 6; H = 2.6; } else { W = 20 + wHash(s0, sd) * 10; Dp = 14 + wHash(sd, s0) * 6; H = 7 + wHash(s0 * 2, sd) * 4; } }
          else { W = 18 + wHash(s0, sd) * 6; Dp = 10; H = 7; }
          const off = st.w / 2 + (D.id === 'nah' ? 6 : 7) + Dp / 2 + row * (Dp + (D.id === 'nov' ? 14 : 8)), nx = Math.cos(yaw) * sd, nz = -Math.sin(yaw) * sd, x = p.x + nx * off, z = p.z + nz * off, r = Math.hypot(W, Dp) / 2;
          if (!free(x, z, r * .8)) continue;
          const y0 = worldY(x, z) - .25, fy = yaw + (sd > 0 ? Math.PI : 0); // the front faces the street
          DBLD.push({ x, z, r, D: D.id });
          if (kind === 'nah') rQuads(woods[Math.floor(wHash(x, z) * 4)], x, z, fy, W, Dp, y0, H, 6, 3.6, 'gable', roofTileB, W * .34);
          else if (kind === 'nov') { const m = facadeMats[pick([3, 5, 1, 6, 3, 5])]; rQuads(getB(m), x, z, fy, W, Dp, y0, H, 16, 14, 'flat', roofFlat); }
          else if (kind === 'garage') { rQuads(garB, x, z, fy, W, Dp, y0, H, 3, 2.6, 'flat', roofFlat); }
          else if (kind === 'prom') { rQuads(wareB, x, z, fy, W, Dp, y0, H, 6, 6, 'gable', metalB, W * .12);
            if (wHash(x, z) < .35) DBLD.at(-1).chim = [x + Math.cos(fy) * W * .3, y0 + 26 + H, z - Math.sin(fy) * W * .3]; }
          else rQuads(getB(facadeMats[pick([1, 5, 7])]), x, z, fy, W, Dp, y0, H, 16, 14, 'gable', roofTileB, W * .22);
          rCollide(x, z, fy, W, Dp, y0, H + 2);
        }
      }
    }
  }
  for (const [m, B] of fac) if (B.p.length) { const ms = B.mesh(m, false); ms.castShadow = !isMobile; ms.receiveShadow = true; scene.add(ms); }
  if (roofFlat.p.length) scene.add(roofFlat.mesh(concreteMat, false));
  // chimneys of the промзона as one instanced mesh
  const ch = DBLD.filter(b => b.chim); if (ch.length) { const g = new THREE.CylinderGeometry(.9, 1.5, 26, 10, 1, true); g.translate(0, -13, 0); const im = new THREE.InstancedMesh(g, farFog(wMat({ color: 0x8d6e63 })), ch.length); const M = new THREE.Matrix4();
    ch.forEach((b, i) => { im.setMatrixAt(i, M.makeTranslation(b.chim[0], b.chim[1], b.chim[2])); addBox(b.chim[0] - 1.2, b.chim[0] + 1.2, b.chim[2] - 1.2, b.chim[2] + 1.2, b.chim[1], 'chim', b.chim[1] - 27); }); im.computeBoundingSphere(); scene.add(im); }
  { const g = mapBase.getContext('2d'), sc = mapBase.width / (2 * LIMIT), tx = v => (v + LIMIT) * sc; g.fillStyle = 'rgba(120,124,132,.9)';
    for (const b of DBLD) { const r = b.r * .75 * sc; g.fillRect(tx(b.x) - r, tx(b.z) - r, r * 2, r * 2); } }
  // district people walk their own sidewalks
  for (const D of DISTRICTS) {
    const ppl = DPEOPLE[D.id], at = () => { const st = pick(D.streets), p = pick(st.pts.slice(3, -3)), q = st.pts[st.pts.indexOf(p) + 1] || p, yaw = Math.atan2(q.x - p.x, q.z - p.z), sd = pick([-1, 1]); return [p.x + Math.cos(yaw) * sd * (st.w / 2 + 2), p.z - Math.sin(yaw) * sd * (st.w / 2 + 2)]; };
    const [cx, cz] = dPt(D, (D.r0 + D.r1) / 2, 0);
    ZONES.push({ name: 'd_' + D.id, x: cx, z: cz, n: 9, at, look: ppl.look(), R: 210 });
    ZLINES['d_' + D.id] = ppl.lines;
  }
}
// ---------- district gangs ----------
let dGangT = 0;
function districtAt(x, z) { for (const D of DISTRICTS) if (distE(D, x, z) < 1) return D; return null; }
function updDistrictGangs(dt) {
  if ((dGangT -= dt) > 0 || P.inside || CS.on || !playing) return; dGangT = 1.5;
  const D = districtAt(P.x, P.z) || DISTRICTS.find(D => distE(D, P.x, P.z) < 1.35); if (!D) return;
  const G = DGANG[D.id], have = chars.filter(c => c.dgang === D.id && !c.dead).length; if (have >= Math.round(9 * crowdK)) return;
  for (let t = 0; t < 8; t++) {
    const st = pick(D.streets), p = pick(st.pts), x = p.x + rand(-6, 6), z = p.z + rand(-6, 6), d = Math.hypot(x - P.x, z - P.z);
    if (d < 28 || d > 110 || distE(D, x, z) > 1) continue; _v.set(x, 1, z).project(camera); if (d < 65 && _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) continue;
    for (let k = 0; k < 3; k++) { const gx = x + rand(-2, 2), gz = z + rand(-2, 2); const c = spawnChar('gang', gx, gz, { guard: { x: gx, z: gz }, gangLook: G.look, weapon: pick(G.weap) }); c.dgang = D.id; c.lines = G.lines; c.gangName = G.name; }
    break;
  }
}
/* ---------- ТЦК (as in part one) ---------- */
const TCK_LINES = ['Повестка!', 'Ты годен!', 'В бус его!', 'Стоять! Документы!', 'Мелстрой, родина зовёт!', 'Не убежишь!', 'Медкомиссию прошёл? Значит годен!'];
const TCK = { t: 45, van: null, men: [], grabT: 0, on: false, giveUpT: 0 };
function tckSignTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e8f5e9'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1b5e20'; g.font = '900 50px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ТЦК', 128, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let _tckTex = null;
function tckFree() { return S.tckFreeT && GT.t < S.tckFreeT; }
function startTCK(force) {
  if (TCK.on || P.inside || P.car || P.dead || CS.on || (!force && (RT.run || tckFree() || S.banT > 0))) return false;
  // the van comes along a road from behind the camera
  let sx, sz; for (let t = 0; t < 30; t++) { const a = rand(0, 6.28), d = rand(70, 110), x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; if (Math.abs(x) > LIMIT - 20 || Math.abs(z) > LIMIT - 20 || pointBlocked(x, z) || worldY(x, z) < WL) continue;
    _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) continue; sx = x; sz = z; break; }
  if (sx === undefined) return false;
  const c = makeCar('van', 0x55603a); c.x = sx; c.z = sz; c.y = groundY(sx, sz); c.yaw = Math.atan2(P.x - sx, P.z - sz); c.driver = 'npc'; c.keep = true; c.tck = true; c.ai = { mode: 'tck' };
  addDriver(c, 'ped'); cars.push(c);
  _tckTex = _tckTex || tckSignTex(); const sign = new THREE.Mesh(new THREE.BoxGeometry(1.5, .45, .35), [0, 1, 2, 3, 4, 5].map(i => i === 4 || i === 5 ? new THREE.MeshBasicMaterial({ map: _tckTex }) : new THREE.MeshBasicMaterial({ color: 0xe8f5e9 })));
  sign.position.set(0, c.T.roof + .3, .4); sign.rotation.y = Math.PI / 2; (c.vis || c.g).add(sign);
  Object.assign(TCK, { on: true, van: c, men: [], grabT: 0, giveUpT: 0, phase: 'drive', driveT: 0 });
  toast('🚐 <b>ТЦК!</b> Бус едет за тобой!', 'bad', 2600); chatMsg(pick(['ЧАТ, ТЦК ЕДЕТ!!!', 'Мелстрой беги!!!', 'Повестку несут 😭', 'ахахах бусификация']), 'hot'); sfx('scream', .4);
  return true;
}
function tckUnload() {
  const c = TCK.van; c.thr = 0; c.brake = 1; TCK.phase = 'foot';
  const n = irand(3, 7);
  for (let i = 0; i < n; i++) { const a = c.yaw + Math.PI / 2 + rand(-.6, .6) * (i % 2 ? 1 : -1) + (i % 2 ? Math.PI : 0), x = c.x + Math.sin(a) * 2.2, z = c.z + Math.cos(a) * 2.2;
    const m = spawnChar('enemy', x, z, { shirt: 0x556b2f, weapon: i % 3 === 0 ? 'pistol' : 'fist', hp: 75 }); m.tck = true; m.keep = true; m.group = 'tck'; m.walkSp = 2.2; m.aggro = true; TCK.men.push(m);
    if (i < 2) bubble(m, pick(TCK_LINES), 2.2); }
}
function tckEnd(msg, kind) {
  for (const m of TCK.men) { m.keep = false; m.tck = false; } if (TCK.van) TCK.van.keep = false;
  TCK.on = false; TCK.t = rand(50, 80); if (msg) toast(msg, kind || '', 2800);
}
function tckGrabbed() {
  // thrown into the van: the stream is banned for 10 minutes
  const fade = document.createElement('div'); fade.style.cssText = 'position:fixed;inset:0;background:#000;z-index:60;display:flex;align-items:center;justify-content:center;color:#fff;font:800 22px Rubik,sans-serif;text-align:center;padding:20px;opacity:0;transition:opacity .4s';
  fade.innerHTML = '🚐 Тебя закинули в бус ТЦК…<br><small style="font-weight:500;font-size:15px;opacity:.8">Пока везли — стрим забанили на 10 минут. На светофоре ты выпрыгнул.</small>'; document.body.appendChild(fade); requestAnimationFrame(() => fade.style.opacity = 1);
  S.banT = 600; S.banPayT = 120; hypeV = 0;
  for (const m of TCK.men) if (!m.dead) removeChar(m); if (TCK.van && !TCK.van.dead && TCK.van !== P.car) removeCar(TCK.van); TCK.men = []; TCK.van = null;
  const n = NAV[irand(0, NAV.length - 1)]; P.x = n.x; P.z = n.z; P.y = groundY(n.x, n.z); if (typeof camSnap !== 'undefined') camSnap = true;
  tckEnd(); setTimeout(() => { fade.style.opacity = 0; setTimeout(() => fade.remove(), 500); }, 2600);
  chatMsg('🚫 СТРИМ ЗАБАНЕН', 'hot'); updHud();
}
function updTCK(dt) {
  if (!playing) return;
  if (!TCK.on) { if (!P.car && !P.inside && !P.dead && (TCK.t -= dt) <= 0) { TCK.t = 60; if (Math.random() < .25) startTCK(); } return; }
  const c = TCK.van;
  if (TCK.phase === 'drive') {
    TCK.driveT += dt;
    if (!c || c.dead || c.driver !== 'npc') { tckEnd(); return; }
    const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < 13 || TCK.driveT > 22) tckUnload();
    else if (P.car && d > 160) tckEnd('Ушёл от ТЦК на машине 😎', 'good');
    return;
  }
  const alive = TCK.men.filter(m => !m.dead);
  if (!alive.length) { const r = 1200; S.money += r; updHud(); hype(18, 'kill'); return tckEnd(`💪 Отбился от ТЦК! <b>+${fmt(r)} ₽</b>`, 'good'); }
  for (const m of alive) { m.aggro = true; if (Math.random() < dt * .15) bubble(m, pick(TCK_LINES), 1.8); }
  const far = Math.min(...alive.map(m => Math.hypot(m.x - P.x, m.z - P.z)));
  if (far > 120) { TCK.giveUpT += dt; if (TCK.giveUpT > 8) { for (const m of alive) removeChar(m); return tckEnd('ТЦК потеряли тебя из виду', 'good'); } } else TCK.giveUpT = 0;
  // grab: two of them right next to you, or one when you are nearly down
  if (!P.car && !P.dead) {
    const close = alive.filter(m => Math.hypot(m.x - P.x, m.z - P.z) < 2.3).length;
    if (close >= 2 || (close >= 1 && S.hp < 25)) { TCK.grabT += dt; if (TCK.grabT > .3 && !TCK.grabMsg) { TCK.grabMsg = true; toast('✋ <b>ХВАТАЮТ!</b> Вырывайся!', 'bad', 1400); } if (TCK.grabT > 1.6) { TCK.grabMsg = false; tckGrabbed(); } }
    else { TCK.grabT = Math.max(0, TCK.grabT - dt * 2); TCK.grabMsg = false; }
  }
}
// stream ban: no donations, no viewers, 3 000 ₽ every 2 minutes
const banEl = (() => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:12px;top:calc(env(safe-area-inset-top) + 196px);z-index:20;background:#c62828;color:#fff;font:800 13px Rubik,sans-serif;padding:5px 10px;border-radius:10px;display:none;pointer-events:none'; document.body.appendChild(e); return e; })();
{ const _us = updStream; updStream = function (dt) {
  if (S.banT > 0) {
    S.banT -= dt; S.banPayT = (S.banPayT || 120) - dt; hypeV = 0;
    if (S.banPayT <= 0) { S.banPayT = 120; if (S.money >= 3000) { S.money -= 3000; toast('🚫 Штраф за бан: <b>−3 000 ₽</b>', 'bad', 1800); } else { S.banT += 60; toast('🚫 Нечем платить — бан продлён на минуту', 'bad', 1800); } updHud(); }
    banEl.style.display = 'block'; banEl.textContent = `🚫 БАН СТРИМА ${Math.floor(S.banT / 60)}:${String(Math.floor(S.banT % 60)).padStart(2, '0')}`;
    if (liveEl) liveEl.innerHTML = '<i></i>БАН · 3 👁'; if (S.banT <= 0) { S.banT = 0; banEl.style.display = 'none'; toast('✅ Бан снят, стрим снова идёт!', 'good', 2000); } return;
  }
  return _us(dt); }; }
