
/* =================== v6: street events, road works, potholes, ambulance =================== */
// a spot at the roadside (parking strip) somewhere around the player, preferably out of view
function roadSpot(minD, maxD, wantHidden = true) {
  for (let k = 0; k < 60; k++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), side = Math.random() < .5 ? 1 : -1, seg = irand(0, NB - 1), along = blockMin(seg) + rand(12, BLK - 12);
    const x = horiz ? along : roadPos(ri) + side * 5.4, z = horiz ? roadPos(ri) + side * 5.4 : along;
    const d = Math.hypot(x - P.x, z - P.z); if (d < minD || d > maxD) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 8)) continue;
    if (wantHidden && d < 80) { _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) continue; }
    const dx = horiz ? 1 : 0, dz = horiz ? 0 : 1;
    return { x, z, yaw: Math.atan2(dx, dz), dx, dz, sx: horiz ? 0 : side, sz: horiz ? side : 0 };
  }
  return null;
}

/* ---------- static road stuff: road works with cones + workers, potholes ---------- */
const ROADWORK = [], POTHOLES = [];
function initRoadStuff() {
  for (let n = 0; n < 5; n++) {
    const horiz = Math.random() < .5, ri = irand(1, NB - 1), side = Math.random() < .5 ? 1 : -1, seg = irand(0, NB - 1), a0 = blockMin(seg) + 14;
    const sp = special[(horiz ? seg : ri) + ',' + (horiz ? ri : seg)]; if (sp === 'mansion') continue;
    const at = t => horiz ? [a0 + t, roadPos(ri) + side * 5.3] : [roadPos(ri) + side * 5.3, a0 + t];
    for (let t = 0; t <= 24; t += 3) { const [x, z] = at(t); propSpots.cone.push([x + (horiz ? 0 : -side * 1.2), z + (horiz ? -side * 1.2 : 0), 0]); }
    for (const t of [0, 24]) { const [x, z] = at(t); propSpots.box.push([x, z, horiz ? Math.PI / 2 : 0]); }
    const [cx, cz] = at(12); ROADWORK.push({ x: cx, z: cz, horiz, side });
  }
  // potholes: dark patches that shake the car
  const g = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), m = new THREE.MeshLambertMaterial({ color: 0x1c1c1e, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const N = 40, im = new THREE.InstancedMesh(g, m, N); im.receiveShadow = true; const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), along = blockMin(irand(0, NB - 1)) + rand(6, BLK - 6), off = rand(-5, 5);
    const x = horiz ? along : roadPos(ri) + off, z = horiz ? roadPos(ri) + off : along, r = rand(.45, .9);
    q.setFromAxisAngle(V3(0, 1, 0), rand(0, 6)); M.compose(V3(x, .02, z), q, V3(r, 1, r * rand(.6, 1))); im.setMatrixAt(i, M); POTHOLES.push({ x, z, r });
  }
  im.renderOrder = 1; city.add(im);
}
function carPotholes(c) {
  if (!c.ground || c.tumble) return; const sp = speedOf(c); if (sp < 6) return;
  for (const h of POTHOLES) {
    if (Math.abs(h.x - c.x) > 4 || Math.abs(h.z - c.z) > 4) continue;
    for (let k = 0; k < 4; k++) {
      if (c.wheelOff[k]) continue; const [wx, wz] = toWorld(c, ...c.wheelsL[k]);
      if (Math.hypot(wx - h.x, wz - h.z) < h.r * .9 && GT.t - (c.potT || 0) > .35) {
        c.potT = GT.t; c.pitch += (k < 2 ? -1 : 1) * .06 * Math.min(1, sp / 20); c.roll += (k % 2 ? 1 : -1) * .05;
        if (c === P.car) { shakeT = Math.max(shakeT, .25); sfx('thud', .5); if (Math.random() < .4) toast(pick(['🕳 Яма! Дороги в Кривозаводске…', '🕳 Опять ямы', '🕳 Подвеска плачет']), '', 1200); }
        if (sp > 24 && Math.random() < .12) popTyre(c, k); else damageCar(c, 1.5, null);
        return;
      }
    }
  }
}

/* ---------- people for the static stuff ---------- */
function initEvents() {
  for (const r of ROADWORK) {
    for (let i = 0; i < 2; i++) {
      const w = spawnChar('ped', r.x + (r.horiz ? rand(-6, 6) : r.side * .4), r.z + (r.horiz ? r.side * .4 : rand(-6, 6)), { look: { shovel: true, vest: 0xff6d00, hat: 'ushanka', top: 3, female: false } });
      w.role = 'worker'; w.state = 'actor'; w.actMode = Math.random() < .6 ? 'shovel' : 'smoke'; w.keep = true; w.yaw = rand(0, 6);
    }
  }
}

/* ---------- random scenes ---------- */
const SCENES = [];
function sceneCleanup(sc) { for (const c of sc.chars) if (!c.removed) { c.keep = false; if (c.state === 'actor') { c.state = 'walk'; c.node = nearestNode(c.x, c.z); c.target = c.node; } } for (const c of sc.cars) if (!c.removed) c.keep = false; }
function evCrash() {
  const s = roadSpot(45, 110); if (!s) return false;
  const a = makeCar(wpick(TRAFFIC_MIX.filter(t => t[0] !== 'bus' && t[0] !== 'kamaz'))), b = makeCar(pick(['sedan', 'oka', 'taxi', 'van']));
  a.x = s.x; a.z = s.z; a.yaw = s.yaw; b.x = s.x + s.dx * 4.3 + s.sx * -.6; b.z = s.z + s.dz * 4.3 + s.sz * -.6; b.yaw = s.yaw + Math.PI + rand(.4, .8);
  for (const c of [a, b]) { c.y = groundY(c.x, c.z); c.brake = 1; c.keep = true; c.hazard = true; cars.push(c); }
  dent(a, 0, a.T.L / 2, .3); a.dentCd = 0; dent(b, 0, b.T.L / 2, .3); hitPanels(a, 0, a.T.L / 2, 50); hitPanels(b, 0, b.T.L / 2, 50); detachBumper(a, 'f', 12); a.hp *= .5; b.hp *= .6;
  const mid = { x: s.x + s.dx * 2.1 + s.sx * -2.6, z: s.z + s.dz * 2.1 + s.sz * -2.6 };
  const d1 = spawnChar('ped', mid.x - s.dx * .8, mid.z - s.dz * .8, { look: {} }), d2 = spawnChar('ped', mid.x + s.dx * .8, mid.z + s.dz * .8, { look: {} });
  for (const [p, o] of [[d1, d2], [d2, d1]]) { p.state = 'actor'; p.actMode = 'talk'; p.keep = true; p.yaw = Math.atan2(o.x - p.x, o.z - p.z); p.role = 'crash'; }
  SCENES.push({ k: 'crash', x: s.x, z: s.z, t: 0, chars: [d1, d2], cars: [a, b], lines: ['Ты куда смотрел?!', 'У меня каско!', 'Сам виноват, ослеп?!', 'Я гаишников вызываю!', 'Да тут ямы, я не виноват!', 'Мелстрой, будь свидетелем!'] });
  return true;
}
function evFight() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 30 || d > 90) return false;
  const a = spawnChar('ped', n.x, n.z, { look: { top: 6, bottom: 6, shirt: 0x212121, stripes: 0xffffff, hat: 'none', face: 4 } }), b = spawnChar('ped', n.x + 1.1, n.z, { look: { top: 9, shirt: 0x3e2723, hat: 'beanie', face: 4 } });
  for (const [p, o] of [[a, b], [b, a]]) { p.state = 'actor'; p.actMode = 'idle'; p.keep = true; p.foe = o; p.role = 'brawler'; }
  const crowd = [];
  for (let i = 0; i < 3; i++) { const ang = rand(0, 6.28), c = spawnChar('ped', n.x + .5 + Math.sin(ang) * 3.2, n.z + Math.cos(ang) * 3.2, { look: {} }); c.state = 'actor'; c.actMode = pick(['cheer', 'film', 'laugh']); c.keep = true; c.yaw = Math.atan2(n.x - c.x, n.z - c.z); crowd.push(c); }
  SCENES.push({ k: 'fight', x: n.x, z: n.z, t: 0, chars: [a, b, ...crowd], cars: [], lines: ['Ты чё сказал?!', 'За базар ответишь!', 'Давай-давай!', 'Ща как дам!'] });
  return true;
}
function evCopChase() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 25 || d > 70) return false;
  const r = spawnChar('ped', n.x, n.z, { look: { hat: 'hood', top: 8, shirt: 0x37474f, face: 4, backpack: 0x212121 } });
  const c = spawnChar('ped', n.x - 7, n.z, { look: { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111, top: 14, female: false } });
  r.state = 'runner'; r.fleeFrom = c; r.keep = true; r.role = 'robber'; c.state = 'chaser'; c.chase = r; c.keep = true; c.role = 'copfoot';
  bubble(c, 'Стоять! Полиция!', 2);
  SCENES.push({ k: 'chase', x: n.x, z: n.z, t: 0, chars: [r, c], cars: [], lines: [] });
  return true;
}
// v10.3 police mistakes on the street
function evWrongArrest() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 22 || d > 60) return false;
  const r = spawnChar('ped', n.x, n.z, { look: { shirt: 0x111111, cap: 0x111111, top: 3, face: 2, female: false } });
  const c = spawnChar('ped', n.x - 8, n.z, { look: { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111, top: 14, female: false } });
  r.state = 'runner'; r.fleeFrom = c; r.keep = true; r.role = 'lookalike'; c.state = 'chaser'; c.chase = r; c.keep = true; c.role = 'copfoot'; c.walkSp = 6.8;
  bubble(c, 'Стоять! Мелстрой, я тебя узнал!', 2.2); setTimeout(() => { if (!r.removed && !r.dead) bubble(r, 'Я НЕ МЕЛСТРОЙ!!!', 2); }, 1500);
  SCENES.push({ k: 'chase', wrong: true, x: n.x, z: n.z, t: 0, chars: [r, c], cars: [], lines: [] });
  return true;
}
function evCopCrash() {
  const s = roadSpot(40, 100); if (!s) return false;
  const a = makeCar('police'); a.x = s.x + s.sx * 2.5; a.z = s.z + s.sz * 2.5; a.yaw = s.yaw + rand(.5, .9) * pick([-1, 1]); a.y = groundY(a.x, a.z); a.brake = 1; a.keep = true; a.hazard = true; cars.push(a);
  dent(a, 0, a.T.L / 2, .35); a.dentCd = 0; hitPanels(a, 0, a.T.L / 2, 60); detachBumper(a, 'f', 12); a.hp *= .5;
  const cop = spawnChar('cop', a.x - s.dx * 3, a.z - s.dz * 3); cop.state = 'actor'; cop.actMode = 'facepalm'; cop.keep = true; cop.role = 'crash'; cop.yaw = Math.atan2(a.x - cop.x, a.z - cop.z);
  const w = spawnChar('ped', cop.x + s.sx * 2.5, cop.z + s.sz * 2.5, { look: {} }); w.state = 'actor'; w.actMode = 'laugh'; w.keep = true; w.role = 'crash'; w.yaw = Math.atan2(a.x - w.x, a.z - w.z);
  SCENES.push({ k: 'crash', x: s.x, z: s.z, t: 0, chars: [cop, w], cars: [a], lines: ['Столб сам выскочил!', 'Только начальнику не говорите…', 'Это была учебная авария!', 'Ахаха, полиция!', 'Я на видео снимаю!', 'У меня тормоза… зимние'] , copCalled: true });
  return true;
}
function evBabki() {
  const b = benchNear(P.x + rand(-40, 40), P.z + rand(-40, 40)); if (!b || b.taken || Math.hypot(b.x - P.x, b.z - P.z) < 15) return false;
  const g = spawnChar('ped', b.x + .4, b.z, { look: { female: true, rand: true, face: 3, hair: 0xd8d8d8, hat: pick(['beanie', 'none']), scarf: true, coat: true, top: 1, hairStyle: 'bob' } });
  g.amb = 'sit'; g.bench = b; b.taken = true; g.ambT = 80; g.role = 'babka'; g.walkSp = .9;
  if (Math.random() < .5) bubble(g, pick(['Наркоманы одни кругом…', 'А вот при Союзе…', 'Опять этот Мелстрой!', 'Пенсию задерживают']), 3);
  return true;
}
function evDrunkSanta() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 20 || d > 70) return false;
  const s = spawnChar('ped', n.x, n.z, { look: { santa: true, beard: 0xf5f5f5, shirt: 0xc62828, pants: 0xc62828, face: 3, bag: true } });
  s.role = 'drunk'; initRole(s); s.walkSp = .9; bubble(s, 'Хо-хо… ик… хо!', 2.5);
  return true;
}
const EVENTS = [['crash', evCrash, 3], ['fight', evFight, 3], ['chase', evCopChase, 2], ['wrong', evWrongArrest, 2], ['copcrash', evCopCrash, 2], ['babki', evBabki, 3], ['santa', evDrunkSanta, 1], ['thief', () => S.wanted === 0 && startThief(), 2]];
let evT = 12;
function updEvents(dt) {
  evT -= dt;
  if (evT <= 0) {
    evT = rand(16, 34);
    if (!P.inside && !CS.on && S.wanted <= 1 && SCENES.length < 3) { const order = [...EVENTS].sort(() => Math.random() - .5); for (const [k, fn, w] of order) if (Math.random() < w / 3 && fn()) break; }
  }
  for (let i = SCENES.length - 1; i >= 0; i--) {
    const sc = SCENES[i]; sc.t += dt; const far = Math.hypot(sc.x - P.x, sc.z - P.z) > 140;
    if (sc.k === 'crash') {
      const [d1, d2] = sc.chars;
      for (const c of sc.cars) if (!c.removed && !c.dead && c.g.visible && Math.floor(GT.t * 2) % 2) for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const [hx, hz] = toWorld(c, lx * (c.T.W / 2 - .2), lz * (c.T.L / 2 + .05)); lg(hx, c.y + c.T.belt - .15, hz, 0xffa000, 1.1, .9); }
      if (Math.random() < dt * 3) { const c = sc.cars[0]; if (!c.removed) { const [sx, sz] = toWorld(c, 0, c.T.L / 2 - .4); smoke(sx, c.y + c.T.belt, sz, 0x9e9e9e, 1.6, 1); } }
      if (Math.random() < dt * .35 && Math.hypot(sc.x - P.x, sc.z - P.z) < 30) { const p = pick([d1, d2]); if (!p.dead && p.state === 'actor') { bubble(p, pick(sc.lines), 2.2); p.actMode = pick(['talk', 'point', 'facepalm', 'shrug']); } }
      if (sc.t > 50 && !sc.copCalled) { sc.copCalled = true; const cop = spawnChar('cop', sc.x + rand(-3, 3), sc.z + rand(-3, 3)); cop.keep = true; sc.chars.push(cop); }
    }
    if (sc.k === 'fight') {
      for (const c of sc.chars) if (c.foe && !c.dead && c.downT <= 0 && c.state === 'actor') {
        const o = c.foe; c.yaw = Math.atan2(o.x - c.x, o.z - c.z);
        if (Math.random() < dt * 1.4) { c.h.anim.punch = .28; c.h.anim.punchSide = !c.h.anim.punchSide; setTimeout(() => { if (!o.dead && Math.hypot(o.x - c.x, o.z - c.z) < 2) { sfx('punch', volAt(o.x, o.z) * .7); o.h.anim.flinch = .4; if (Math.random() < .12) { startRagdoll(o.h, (o.x - c.x) * 3, 2, (o.z - c.z) * 3, rand(-2, 2)); o.downT = 2.5; } } }, 140); }
        if (Math.random() < dt * .25 && Math.hypot(sc.x - P.x, sc.z - P.z) < 25) bubble(c, pick(sc.lines), 1.6);
      }
      if (sc.t > 40) { sceneCleanup(sc); SCENES.splice(i, 1); continue; }
    }
    if (sc.k === 'chase') {
      const [r, c] = sc.chars;
      if (!sc.done && !r.dead && !c.dead && Math.hypot(r.x - c.x, r.z - c.z) < 1.3) { sc.done = true; r.state = 'actor'; r.actMode = 'cuffed'; r.h.bagOn = false; c.state = 'actor'; c.actMode = 'point'; c.yaw = Math.atan2(r.x - c.x, r.z - c.z); bubble(c, 'Попался!', 2); hype(1, 'fan'); }
      if (sc.wrong && sc.done && !sc.freed) { sc.doneT = sc.doneT || sc.t; if (sc.t - sc.doneT > 2) { if (!sc.said) { sc.said = true; bubble(r, 'Да я Валера! Я сантехник!', 2.2); } } if (sc.t - sc.doneT > 4.5) { sc.freed = true; c.actMode = 'facepalm'; bubble(c, 'Ой… обознался. Свободен', 2.2); r.actMode = 'shrug'; if (Math.hypot(sc.x - P.x, sc.z - P.z) < 40) chatMsg(pick(['ХАХА МЕНТ ПЕРЕПУТАЛ', 'двойник Мелстроя 😂', 'полиция лучшая']), 'hot'); } }
      if (r.dead || c.dead || sc.t > 45) { sceneCleanup(sc); SCENES.splice(i, 1); continue; }
    }
    if (far || sc.t > 160) { sceneCleanup(sc); SCENES.splice(i, 1); }
  }
  updAmbulance(dt);
}

/* ---------- ambulance picks up the bodies ---------- */
let amb = null, ambT = 6;
function updAmbulance(dt) {
  if (!amb) {
    ambT -= dt; if (ambT > 0 || P.inside || CS.on) return; ambT = 5;
    const body = chars.find(c => c.dead && c.kind === 'ped' && c.deadT > 10 && !c.ambo && Math.hypot(c.x - P.x, c.z - P.z) < 90);
    if (!body) return;
    // park at the nearest roadside point next to the body
    const i = clamp(Math.round((body.x + HALF) / PITCH), 0, NB), j = clamp(Math.round((body.z + HALF) / PITCH), 0, NB);
    const vx = roadPos(i), vz = roadPos(j); let x, z, yaw;
    if (Math.abs(body.x - vx) < Math.abs(body.z - vz)) { x = vx + Math.sign(body.x - vx || 1) * 5.4; z = body.z; yaw = 0; } else { z = vz + Math.sign(body.z - vz || 1) * 5.4; x = body.x; yaw = Math.PI / 2; }
    _v.set(x, 1, z).project(camera); if (Math.hypot(x - P.x, z - P.z) < 28 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) return;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 6)) return;
    const c = makeCar('ambulance'); c.x = x; c.z = z; c.yaw = yaw; c.y = groundY(x, z); c.brake = 1; c.keep = true; c.driver = null; cars.push(c);
    const m = spawnChar('ped', x + (body.x - x) * .3, z + (body.z - z) * .3, { look: { shirt: 0x1565c0, pants: 0x1565c0, top: 7, hat: 'none', winter: false, female: Math.random() < .4 } });
    m.state = 'actor'; m.actMode = 'idle'; m.keep = true; m.role = 'medic'; body.ambo = true;
    amb = { c, m, body, st: 'walk', t: 0 }; chatMsg(pick(['скорая приехала 🚑', 'вызвали 03', 'врачи тут']), '');
    return;
  }
  const { c, m, body } = amb; amb.t += dt;
  if (!c.removed && !c.dead && Math.floor(GT.t * 4) % 2) { const [lx, lz] = toWorld(c, 0, c.T.cf - .5); lg(lx, c.y + c.T.roof + .2, lz, 0x2979ff, 2.6, .9); }
  if (m.dead || m.removed || c.removed || c.dead || amb.t > 60) { m.keep = false; c.keep = false; if (!c.removed && !c.dead && !c.driver) { c.driver = 'npc'; addDriver(c, 'ped'); initLaneAI(c, Math.round(Math.sin(c.yaw)), Math.round(Math.cos(c.yaw))); } amb = null; return; }
  if (amb.st === 'walk') { amb.st = 'going'; m.state = 'goto'; m.goto = { x: body.x, z: body.z }; m.goSp = 2.6; m.goMode = 'kneel'; m.onArrive = () => { amb.st = 'help'; amb.t2 = 0; }; }
  else if (amb.st === 'help') { amb.t2 += dt; if (amb.t2 > 6) { if (!body.removed) removeChar(body); amb.st = 'backing'; m.state = 'goto'; m.goto = { x: c.x, z: c.z }; m.goMode = 'idle'; m.onArrive = () => { removeChar(m); c.driver = 'npc'; addDriver(c, 'ped'); initLaneAI(c, Math.round(Math.sin(c.yaw)), Math.round(Math.cos(c.yaw))); c.keep = false; amb = null; }; } }
}

/* ---------- jobs from part 1: courier and janitor ---------- */
const job2 = { on: false, kind: null, st: 0, t: 0, from: null, to: null, bags: [], got: 0 };
function endJob2(msg) { for (const b of job2.bags) scene.remove(b.s); job2.bags = []; job2.on = false; if (msg) toast(msg, '', 1800); if (storyObj) setObj(...storyObj); else setObj(''); }
function jobObj(...a) { setObj.job = true; setObj(...a); setObj.job = false; }
function startCourier() {
  const shops = doors.filter(d => d.kind === 'shop' && ['food', 'store', 'cafe'].includes(d.shop)).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
  if (!shops.length) return; Object.assign(job2, { on: true, kind: 'courier', st: 1, from: shops[0], t: 90 + Math.hypot(shops[0].x - P.x, shops[0].z - P.z) / 5 });
  toast('🛵 Курьер: забери заказ в «' + shops[0].name + '»', '', 2400);
}
function startJanitor() {
  Object.assign(job2, { on: true, kind: 'jan', got: 0, t: 120 }); job2.bags = [];
  const tex = canvasTex(64, 64, g => { g.font = '50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🗑', 32, 36); }, false);
  for (let k = 0; k < 200 && job2.bags.length < 7; k++) { const n = NAV[irand(0, NAV.length - 1)], d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 15 || d > 70) continue; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false })); s.scale.setScalar(1); s.position.set(n.x + rand(-1, 1), .9, n.z + rand(-1, 1)); scene.add(s); job2.bags.push({ s, x: s.position.x, z: s.position.z }); }
  toast('🧹 Дворник: собери 7 пакетов мусора 🗑 (на карте)', '', 2600);
}
function updJob2(dt) {
  if (!job2.on) return;
  if (CS.on) { endJob2('Подработку отложим — сюжет'); return; }
  job2.t -= dt; if (job2.t <= 0) { endJob2('⏰ Время вышло. Клиент недоволен'); return; }
  const T = Math.ceil(job2.t);
  if (job2.kind === 'courier') {
    if (job2.st === 1) { const d = job2.from; jobObj(`🛵 Забери заказ · ${T} с`, d.x + d.nx * 2, d.z + d.nz * 2, d.name); if (Math.hypot(d.x - P.x, d.z - P.z) < 4) { const hs = doors.filter(h => h.kind === 'house' && Math.hypot(h.x - P.x, h.z - P.z) > 110 && Math.hypot(h.x - P.x, h.z - P.z) < 300); job2.to = pick(hs); job2.dist = Math.hypot(job2.to.x - P.x, job2.to.z - P.z); job2.st = 2; job2.t = 25 + job2.dist / 6; sfx('click'); toast('📦 Заказ у тебя! Вези клиенту', 'good', 1600); } }
    else { const d = job2.to; jobObj(`📦 Доставь заказ · ${T} с`, d.x + d.nx * 2, d.z + d.nz * 2, 'Подъезд клиента'); if (Math.hypot(d.x - P.x, d.z - P.z) < 4) { const pay = Math.round(90 + job2.dist * .9 + job2.t * 4); S.money += pay; updHud(); sfx('cash'); hype(3, 'fan'); ach('courier'); toast(`📦 Доставлено! <b>+${fmt(pay)} ₽</b>${job2.t > 15 ? ' (чаевые за скорость)' : ''}`, 'good', 2400); endJob2(); setTimeout(startCourier, 1500); } }
  }
  if (job2.kind === 'jan') {
    for (let i = job2.bags.length - 1; i >= 0; i--) { const b = job2.bags[i]; b.s.position.y = .9 + Math.sin(GT.t * 3 + i) * .12; b.s.visible = !P.inside && !CS.on; if (Math.hypot(b.x - P.x, b.z - P.z) < 1.8) { scene.remove(b.s); job2.bags.splice(i, 1); job2.got++; S.money += 45; updHud(); sfx('cash'); toast(`🗑 +45 ₽ (${job2.got}/7)`, 'good', 900); } }
    const nb = job2.bags.slice().sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
    if (nb) jobObj(`🧹 Мусор: ${job2.got}/7 · ${T} с`, nb.x, nb.z, 'Ближайший пакет'); else { S.money += 150; updHud(); toast('🧹 Двор чистый! Премия <b>+150 ₽</b>', 'good', 2200); hype(4, 'fan'); endJob2(); }
  }
}
