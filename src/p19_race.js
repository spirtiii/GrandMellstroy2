
/* =================== v8: street races against AI racers =================== */
const RACE = { on: false, start: null, cps: [], racers: [], cdT: 0, t: 0, ring: null, ring2: null, mk: null };
function initRace() {
  RACE.start = { x: roadPos(3), z: roadPos(5) + 3.5 };
  const m = makeMarker(0xff1744, 3); m.position.set(RACE.start.x, 1.2, RACE.start.z); RACE.mk = m;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.2), new THREE.MeshBasicMaterial({ map: signTex('🏁 ГОНКИ', '#111', '#fff', 256, 64), side: THREE.DoubleSide })); flag.position.y = 4.6; m.add(flag);
  const rg = new THREE.TorusGeometry(4.6, .32, 8, 40);
  RACE.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, .2) })); RACE.ring.visible = false; scene.add(RACE.ring);
  RACE.ring2 = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 })); RACE.ring2.scale.setScalar(.6); RACE.ring2.visible = false; scene.add(RACE.ring2);
}
function nearRaceStart() { return !RACE.on && RACE.start && P.car && !P.car.dead && !CS.on && Math.hypot(P.car.x - RACE.start.x, P.car.z - RACE.start.z) < 6 && speedOf(P.car) < 4; }
// a loop of 9 intersections, no U-turns, ending back at the start
function raceRoute() {
  let i = 3, j = 5, pi = -1, pj = -1; const pts = [];
  for (let k = 0; k < 9; k++) {
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a * 2, j + b * 2]).filter(([a, b]) => a >= 0 && b >= 0 && a <= NB && b <= NB && !(a === pi && b === pj));
    const [ni, nj] = pick(opts); pi = i; pj = j; i = ni; j = nj; pts.push({ x: roadPos(i), z: roadPos(j) });
  }
  return pts;
}
function startRace() {
  if (document.pointerLockElement) document.exitPointerLock();
  const c = P.car; RACE.cps = raceRoute(); RACE.on = true; RACE.cdT = 3.5; RACE.t = 0; c.cp = 0; RACE.racers = [];
  const s = Math.sin(c.yaw), co = Math.cos(c.yaw);
  for (const [k, type] of [[-1, 'sport'], [1, pick(['gt', 'sport', 'taxi'])]]) {
    const r = makeCar(type, pick([0xff1744, 0x00e5ff, 0xffea00, 0x76ff03])); r.x = c.x + co * k * 3.4; r.z = c.z - s * k * 3.4; r.yaw = c.yaw; r.y = groundY(r.x, r.z);
    r.driver = 'racer'; r.keep = true; r.cp = 0; r.skill = rand(.82, .97); addDriver(r, 'ped'); cars.push(r); RACE.racers.push(r);
  }
  sfx('horn'); toast('🏁 Гонка! 9 чекпоинтов, приходи первым', '', 2200);
}
function endRace(msg, place) {
  RACE.on = false; RACE.ring.visible = RACE.ring2.visible = false;
  for (const r of RACE.racers) if (!r.removed && !r.dead) { r.keep = false; r.driver = 'npc'; initLaneAI(r, Math.round(Math.sin(r.yaw)), Math.round(Math.cos(r.yaw))); }
  RACE.racers = []; if (msg) toast(msg, place === 1 ? 'good' : '', 3200);
  if (storyObj) setObj(...storyObj); else setObj('');
}
function raceProgress(c) { const t = RACE.cps[Math.min(c.cp, RACE.cps.length - 1)]; return c.cp * 1000 - Math.hypot(t.x - c.x, t.z - c.z); }
function aiRace(c, dt) {
  if (!RACE.on || RACE.cdT > 0) { c.thr = 0; c.brake = 1; c.steer = 0; return; }
  const t = RACE.cps[c.cp], nx = RACE.cps[Math.min(c.cp + 1, RACE.cps.length - 1)];
  if (!t) { c.thr = 0; c.brake = 1; return; }
  const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz);
  if (d < 9) { c.cp++; return; }
  let want = Math.atan2(dx, dz);
  const pr = 6 + speedOf(c) * .35, lb = pointBlocked(c.x + Math.sin(c.yaw + .35) * pr, c.z + Math.cos(c.yaw + .35) * pr), rb = pointBlocked(c.x + Math.sin(c.yaw - .35) * pr, c.z + Math.cos(c.yaw - .35) * pr);
  if (lb && !rb) want = c.yaw - .8; else if (rb && !lb) want = c.yaw + .8;
  const diff = angDiff(c.yaw, want), turn = Math.abs(angDiff(Math.atan2(dx, dz), Math.atan2(nx.x - t.x, nx.z - t.z)));
  const vmax = d < 30 && turn > .8 ? 13 : c.T.vmax * c.skill, sp = fwdSpeed(c);
  c.stuckT = (c.stuckT || 0) + (Math.abs(sp) < 1.2 ? dt : -dt); c.stuckT = Math.max(0, c.stuckT);
  if (c.stuckT > 1.4) { c.revT = 1.2; c.stuckT = 0; }
  if (c.revT > 0) { c.revT -= dt; c.thr = -1; c.brake = 0; c.steer = diff > 0 ? 1 : -1; return; }
  c.thr = sp < vmax ? 1 : 0; c.brake = sp > vmax + 2 ? 1 : 0; c.steer = clamp(-diff * 2.4, -1, 1); c.hand = Math.abs(diff) > .9 && sp > 15;
}
function updRace(dt) {
  if (!RACE.start) return;
  RACE.mk.visible = !RACE.on && !CS.on && !P.inside; RACE.mk.rotation.y += dt;
  if (!RACE.on) return;
  const c = P.car;
  if (!c || c.dead || CS.on) { endRace('🏁 Гонка сорвана'); return; }
  if (RACE.cdT > 0) {
    const prev = Math.ceil(RACE.cdT); RACE.cdT -= dt; const now = Math.ceil(RACE.cdT);
    c.vx *= .8; c.vz *= .8;
    if (now !== prev) { if (now > 0) { toast(`<b style="font-size:28px">${now}</b>`, '', 800); sfx('click'); } else { toast('<b style="font-size:28px">ПОГНАЛИ!</b>', 'good', 900); sfx('horn'); } }
  }
  RACE.t += dt;
  const t = RACE.cps[c.cp];
  if (t && Math.hypot(t.x - c.x, t.z - c.z) < 10) { c.cp++; sfx('cash', .5); if (c.cp < RACE.cps.length) toast(`✅ Чекпоинт ${c.cp}/${RACE.cps.length}`, '', 700); }
  if (c.cp >= RACE.cps.length) {
    const place = 1 + RACE.racers.filter(r => r.cp >= RACE.cps.length && r.finT !== undefined && r.finT < RACE.t).length;
    const prize = [0, 2500, 1000, 300][place];
    S.money += prize; updHud(); hype(place === 1 ? 15 : 5, 'fan');
    if (place === 1) ach('race'); if (place === 1) chatMsg(pick(['ЧЕМПИОН 🏆', 'Мелстрой — Доминик Торетто', 'вот это скорость!!!']), 'hot');
    endRace(`🏁 Финиш! Место: <b>${place}</b> · ${RACE.t.toFixed(1)} с · <b>+${fmt(prize)} ₽</b>`, place); return;
  }
  for (const r of RACE.racers) if (r.cp >= RACE.cps.length && r.finT === undefined) r.finT = RACE.t;
  // rings: current checkpoint and the next one
  const nx = RACE.cps[c.cp + 1];
  RACE.ring.visible = !!t; if (t) { RACE.ring.position.set(t.x, 4.2, t.z); RACE.ring.lookAt(nx ? nx.x : c.x, 4.2, nx ? nx.z : c.z); RACE.ring.rotation.z += dt; }
  RACE.ring2.visible = !!nx; if (nx) { RACE.ring2.position.set(nx.x, 3, nx.z); RACE.ring2.lookAt(t.x, 3, t.z); }
  const all = [c, ...RACE.racers.filter(r => !r.removed && !r.dead)].sort((a, b) => raceProgress(b) - raceProgress(a));
  if (t) jobObj(`🏁 Позиция ${all.indexOf(c) + 1}/${all.length} · чекпоинт ${c.cp + 1}/${RACE.cps.length}`, t.x, t.z, `${RACE.t.toFixed(1)} с`);
}
