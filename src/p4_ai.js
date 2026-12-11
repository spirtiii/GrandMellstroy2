
/* =================== CHARACTERS =================== */
const chars = [], cars = [];
const PED_LINES = ['Это же Мелстрой!', 'Мелстрой, донатни!', 'Можно фотку?', 'Ты лох, Мелстрой!', 'Где мои деньги, Лебовски?', 'Мелстрой, спой!', 'Я твой подписчик с 2019', 'О, стример!', 'Скинь на карту, а?', 'Мама, я в стриме!'];
const PANIC = ['А-А-А!', 'Помогите!', 'Он псих!', 'Полиция!!!', 'Мама!', 'Не стреляй!'];
function spawnChar(kind, x, z, o = {}) {
  const look = kind === 'cop' ? { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d } : kind === 'enemy' ? { shirt: o.shirt ?? 0xb71c1c, pants: 0x212121 } : {};
  const h = makeHuman(look); scene.add(h.root);
  const c = { kind, h, x, z, y: groundY(x, z), yaw: rand(0, 6.28), hp: kind === 'cop' ? 80 : kind === 'enemy' ? (o.hp ?? 90) : 50, dead: false, deadT: 0, state: 'walk', speed: 0, fireCd: rand(.5, 1.5), vx: 0, vz: 0, vy: 0, ...o };
  if (kind === 'ped') pedRoute(c);
  chars.push(c); return c;
}
function pedRoute(c) {
  c.bx = clamp(Math.floor((c.x + HALF) / PITCH), 0, NB - 1); c.bz = clamp(Math.floor((c.z + HALF) / PITCH), 0, NB - 1);
  const X0 = blockMin(c.bx) + 2, Z0 = blockMin(c.bz) + 2, X1 = X0 + BLK - 4, Z1 = Z0 + BLK - 4;
  c.corners = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]; c.ci = irand(0, 3); c.dirS = Math.random() < .5 ? 1 : -1;
}
function removeChar(c) { scene.remove(c.h.root); chars.splice(chars.indexOf(c), 1); }
function hurtChar(c, dmg, src, sx, sz) {
  if (c.dead) return; c.hp -= dmg;
  blood(c.x, 1.3, c.z, src === 'punch' ? 4 : 9); sfx('hit', volAt(c.x, c.z) * .7);
  if (c.kind === 'ped' && c.state !== 'flee') { c.state = 'flee'; c.threat = { x: sx ?? P.x, z: sz ?? P.z }; if (Math.random() < .6) bubble(c, pick(PANIC), 1.6); }
  if (c.kind === 'enemy' || c.kind === 'cop') c.aggro = true;
  if (c.kind === 'enemy' && c.group) for (const o of chars) if (o.group === c.group) o.aggro = true;
  if (c.hp <= 0) {
    c.dead = true; c.deadT = 0; c.state = 'dead';
    const a = Math.atan2(c.x - (sx ?? P.x), c.z - (sz ?? P.z)); const f = src === 'car' ? 11 : src === 'boom' ? 14 : 2.5;
    c.vx = Math.sin(a) * f; c.vz = Math.cos(a) * f; c.vy = src === 'car' || src === 'boom' ? 7 : 0;
    blood(c.x, 1.2, c.z, 16); setTimeout(() => !c.removed && bloodPool(c.x, c.z, rand(1.8, 2.8)), 600);
    if (src !== 'npc') {
      if (c.kind === 'cop') addWanted(S.wanted < 2 ? 2 : 1);
      else if (c.kind === 'ped') { if (Math.random() < .5 || copsSee()) addWanted(1); }
      if (c.kind !== 'enemy' && Math.random() < .7) dropCash(c.x, c.z, irand(20, c.kind === 'cop' ? 150 : 90));
    }
    if (c.onDeath) c.onDeath(c);
  }
}
const cashDrops = [];
const cashGeo = new THREE.BoxGeometry(.5, .12, .28), cashMat = lam(0x43a047);
function dropCash(x, z, v) { const m = new THREE.Mesh(cashGeo, cashMat); m.position.set(x, groundY(x, z) + .3, z); scene.add(m); cashDrops.push({ m, x, z, v, t: 60 }); }
function updCash(dt) {
  for (let i = cashDrops.length - 1; i >= 0; i--) {
    const c = cashDrops[i]; c.t -= dt; c.m.rotation.y += dt * 3;
    if (!P.car && Math.hypot(P.x - c.x, P.z - c.z) < 1.4) { S.money += c.v; sfx('cash'); toast(`+${c.v} ₽`, 'good', 1200); c.t = 0; updHud(); }
    if (c.t <= 0) { scene.remove(c.m); cashDrops.splice(i, 1); }
  }
}

function updChar(c, dt) {
  const h = c.h;
  if (c.dead) {
    c.deadT += dt;
    if (c.vy !== 0 || Math.abs(c.vx) > .1) { c.x += c.vx * dt; c.z += c.vz * dt; c.vy -= 22 * dt; c.y += c.vy * dt; const gy = groundY(c.x, c.z); if (c.y < gy) { c.y = gy; c.vy = 0; c.vx *= .3; c.vz *= .3; } collideCircle(c, .4, 1); }
    ragdoll(h, Math.min(1, c.deadT * 3)); h.root.position.set(c.x, c.y + .15 * Math.min(1, c.deadT * 3), c.z);
    return;
  }
  const dP = Math.hypot(P.x - c.x, P.z - c.z);
  let mvx = 0, mvz = 0, sp = 0, aim = false;
  if (c.kind === 'ped') {
    if (c.state === 'walk') {
      const tg = c.corners[c.ci]; const dx = tg[0] - c.x, dz = tg[1] - c.z, d = Math.hypot(dx, dz);
      if (d < .8) c.ci = (c.ci + c.dirS + 4) % 4; else { mvx = dx / d; mvz = dz / d; sp = 1.7; }
      if (dP < 4 && !P.car && !c.said && Math.random() < dt * .8) { c.said = true; bubble(c, pick(PED_LINES), 2.2); }
      if (gunfireT > 0 && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 30) { c.state = 'flee'; c.threat = { x: gunfireX, z: gunfireZ }; if (Math.random() < .3) bubble(c, pick(PANIC), 1.5); if (Math.random() < .3) sfx('scream', volAt(c.x, c.z) * .5); }
    } else if (c.state === 'flee') {
      const dx = c.x - c.threat.x, dz = c.z - c.threat.z, d = Math.hypot(dx, dz) || 1;
      mvx = dx / d; mvz = dz / d; sp = 5.8;
      if (d > 60) { c.state = 'walk'; pedRoute(c); }
    }
  } else { // cop / enemy
    const hostile = c.kind === 'enemy' ? (c.aggro || dP < 32) : S.wanted > 0;
    if (c.kind === 'enemy' && hostile && !c.aggro) { c.aggro = true; if (c.group) for (const o of chars) if (o.group === c.group) o.aggro = true; }
    if (hostile && !P.dead) {
      const tx = P.car ? P.car.x : P.x, tz = P.car ? P.car.z : P.z;
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1;
      const see = d < 45 && los(c.x, c.z, tx, tz);
      const want = c.kind === 'cop' && S.wanted <= 1 ? 1.2 : 9;
      if (d > want || !see) { mvx = dx / d; mvz = dz / d; sp = c.kind === 'cop' ? 6.2 : 5.4; }
      c.yaw = Math.atan2(dx, dz);
      const shoots = c.kind === 'enemy' || S.wanted >= 2;
      if (shoots && see && d < 34) {
        aim = true; c.fireCd -= dt;
        if (c.fireCd <= 0) { c.fireCd = c.kind === 'enemy' ? (c.boss ? .2 : .75) : rand(.8, 1.3); npcShoot(c, tx, tz, d); }
      } else if (!shoots && d < 1.6 && !P.car) { bustT += dt; }
    } else if (c.kind === 'cop') { // patrol / return
      if (c.home) { const dx = c.home.x - c.x, dz = c.home.z - c.z, d = Math.hypot(dx, dz); if (d > 2) { mvx = dx / d; mvz = dz / d; sp = 2; } }
    } else if (c.guard) { const dx = c.guard.x - c.x, dz = c.guard.z - c.z, d = Math.hypot(dx, dz); if (d > 3) { mvx = dx / d; mvz = dz / d; sp = 2; } }
  }
  if (sp > 0) {
    c.x += mvx * sp * dt; c.z += mvz * sp * dt;
    if (!aim) c.yaw += angDiff(c.yaw, Math.atan2(mvx, mvz)) * Math.min(1, dt * 8);
    if (collideCircle(c, .4, 1) && c.kind === 'ped' && c.state === 'flee') { c.threat.x += rand(-20, 20); c.threat.z += rand(-20, 20); }
  }
  // avoid cars (pushed)
  for (const car of cars) { const dx = c.x - car.x, dz = c.z - car.z, d = Math.hypot(dx, dz); if (d < 1.9) { const v = Math.abs(car.speed); if (v > 5 && !car.dead) { hurtChar(c, v * 6, car.driver === 'player' ? 'car' : 'npc', car.x, car.z); if (car.driver === 'player') { sfx('hit', 1); if (c.kind === 'ped' && Math.random() < .4) addWanted(1); } } else if (d > 0) { c.x = car.x + dx / d * 1.9; c.z = car.z + dz / d * 1.9; } } }
  c.x = clamp(c.x, -LIMIT, LIMIT); c.z = clamp(c.z, -LIMIT, LIMIT);
  c.y = groundY(c.x, c.z);
  h.root.visible = dP < 150;
  if (h.root.visible) { animHuman(h, sp, dt, aim); h.root.position.set(c.x, c.y, c.z); h.root.rotation.y = c.yaw; }
}
let gunfireT = 0, gunfireX = 0, gunfireZ = 0, bustT = 0;
function npcShoot(c, tx, tz, d) {
  sfx(c.boss ? 'smg' : 'pistol', volAt(c.x, c.z) * .8);
  const a = new THREE.Vector3(c.x + Math.sin(c.yaw) * .6, c.y + 1.5, c.z + Math.cos(c.yaw) * .6);
  const moving = P.car ? Math.abs(P.car.speed) > 8 : P.speed > 1;
  const hitP = (c.boss ? .45 : .32) * (moving ? .55 : 1) * clamp(1.4 - d / 30, .3, 1);
  const hit = Math.random() < hitP;
  const b = new THREE.Vector3(tx + (hit ? 0 : rand(-2, 2)), (P.car ? .9 : P.y + 1.2) + (hit ? 0 : rand(-.5, 1)), tz + (hit ? 0 : rand(-2, 2)));
  tracer(a, b); flashMesh.position.copy(a); flashMesh.visible = true; flashT = .05;
  if (hit) { if (P.car) { damageCar(P.car, c.boss ? 5 : 8); sparks(b.x, b.y, b.z); } else hurtPlayer(c.boss ? 6 : c.kind === 'cop' ? 7 : 8); }
}

/* =================== PLAYER DAMAGE / WANTED =================== */
let hurtFlash = 0;
function hurtPlayer(d) {
  if (P.dead) return;
  if (S.armor > 0) { const a = Math.min(S.armor, d * .7); S.armor -= a; d -= a; }
  S.hp -= d; hurtFlash = .35; $('#flash').style.opacity = .35;
  if (!P.car) blood(P.x, P.y + 1.3, P.z, 5);
  if (S.hp <= 0) { S.hp = 0; die('wasted'); }
  updHud();
}
let evadeT = 0;
function addWanted(n, force) {
  const old = S.wanted; S.wanted = clamp(S.wanted + n, 0, 5); evadeT = 0;
  if (S.wanted > old) { sfx('star'); updHud(); }
}
function copsSee() { for (const c of chars) if (c.kind === 'cop' && !c.dead && Math.hypot(c.x - P.x, c.z - P.z) < 40 && los(c.x, c.z, P.x, P.z)) return true; for (const c of cars) if (c.type === 'police' && c.driver === 'cop' && Math.hypot(c.x - P.x, c.z - P.z) < 50) return true; return false; }

/* =================== TRAFFIC =================== */
const LANE = 3.5;
const idxOf = v => Math.round((v + HALF) / PITCH);
function spawnTraffic(type, nearX, nearZ, minD = 60, maxD = 140, driver = 'npc') {
  for (let tries = 0; tries < 20; tries++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), dirS = Math.random() < .5 ? 1 : -1;
    const along = clamp((horiz ? nearX : nearZ) + rand(-maxD, maxD), -HALF + 10, HALF - 10);
    const dx = horiz ? dirS : 0, dz = horiz ? 0 : dirS;
    const x = horiz ? along : roadPos(ri) + (-dz) * LANE, z = horiz ? roadPos(ri) + dx * LANE : along;
    const d = Math.hypot(x - nearX, z - nearZ); if (d < minD || d > maxD) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 10)) continue;
    const c = makeCar(type); c.x = x; c.z = z; c.yaw = Math.atan2(dx, dz); c.driver = driver;
    c.ai = { dx, dz, turnAt: null, nd: null, lastI: null, cruise: rand(9, 14) };
    if (driver === 'npc' || driver === 'cop') c.dh = makeDriverModel(c, driver === 'cop');
    cars.push(c); return c;
  }
  return null;
}
function makeDriverModel(c, cop) {
  const g = new THREE.Group(); const t = new THREE.Mesh(G.torso, lam(cop ? 0x1a3d7c : pick(SHIRTS))); t.position.y = .95; t.scale.set(.9, .8, .9); g.add(t);
  const hd = new THREE.Mesh(G.head, lam(pick(SKINS))); hd.position.y = 1.45; g.add(hd);
  if (cop) { const cp = new THREE.Mesh(G.cap, lam(0x14213d)); cp.position.y = 1.7; g.add(cp); }
  g.position.set(-.4, 0, -.2); c.g.add(g); return { root: g };
}
function removeCar(c) { scene.remove(c.g); cars.splice(cars.indexOf(c), 1); }
function aiTraffic(c, dt) {
  const ai = c.ai; if (!ai) return driveCar(c, 0, 0, dt, true);
  const horiz = ai.dx !== 0; const a = horiz ? c.x : c.z, dirS = horiz ? ai.dx : ai.dz;
  // decide turn at next intersection
  const nextI = idxOf(a + dirS * (PITCH / 2 - 1)); const ip = roadPos(nextI);
  if (ai.turnAt === null && (ip - a) * dirS > 0 && (ip - a) * dirS < 14 && ai.lastI !== nextI) {
    const curRoad = idxOf(horiz ? c.z : c.x);
    const opts = [];
    if (nextI + dirS >= 0 && nextI + dirS <= NB) opts.push('S', 'S');
    for (const s of [-1, 1]) { if (curRoad + s >= 0 && curRoad + s <= NB) opts.push(s); }
    const ch = opts.length ? pick(opts) : 'U';
    ai.lastI = nextI;
    if (ch !== 'S') {
      const nd = ch === 'U' ? { dx: -ai.dx, dz: -ai.dz } : horiz ? { dx: 0, dz: ch } : { dx: ch, dz: 0 };
      // lane coordinate on cross road (along our axis)
      ai.turnAt = horiz ? ip + (-nd.dz) * LANE : ip + nd.dx * LANE; ai.nd = nd;
      if (ch === 'U') ai.turnAt = ip;
    }
  }
  if (ai.turnAt !== null && (a - ai.turnAt) * dirS >= 0) {
    if (horiz) c.x = ai.turnAt; else c.z = ai.turnAt;
    ai.dx = ai.nd.dx; ai.dz = ai.nd.dz; ai.turnAt = null;
    if (ai.dx !== 0) c.z = roadPos(idxOf(c.z)) + ai.dx * LANE; else c.x = roadPos(idxOf(c.x)) + (-ai.dz) * LANE;
  }
  // obstacle check
  let block = 99; const fx = ai.dx, fz = ai.dz;
  const chk = (ox, oz, r) => { const rx = ox - c.x, rz = oz - c.z; const f = rx * fx + rz * fz, s = Math.abs(rx * fz - rz * fx); if (f > 0 && f < 14 && s < r) block = Math.min(block, f); };
  for (const o of cars) if (o !== c) chk(o.x, o.z, 2.2);
  if (!P.car) chk(P.x, P.z, 1.6);
  for (const h of chars) if (!h.dead) chk(h.x, h.z, 1.4);
  const target = block < 5 ? 0 : block < 12 ? ai.cruise * (block - 5) / 7 : ai.cruise;
  if (block < 6 && Math.random() < dt * .4) { sfx('horn', volAt(c.x, c.z) * .4); }
  c.speed = lerp(c.speed, target, Math.min(1, dt * (target < c.speed ? 5 : 1.5)));
  const wantYaw = Math.atan2(ai.dx, ai.dz); c.yaw += angDiff(c.yaw, wantYaw) * Math.min(1, dt * 7);
  // move exactly along lane
  c.x += ai.dx * c.speed * dt; c.z += ai.dz * c.speed * dt; c.steer = 0;
}
// police / chase driver
function aiChase(c, dt) {
  const tx = P.car ? P.car.x : P.x, tz = P.car ? P.car.z : P.z;
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  const want = Math.atan2(dx, dz), diff = angDiff(c.yaw, want);
  let thr = d > 12 || P.car ? 1 : 0;
  if (Math.abs(diff) > 1.6 && d < 25) thr = -0.6;
  c.stuckT = (c.stuckT || 0) + (Math.abs(c.speed) < 1.5 && thr !== 0 ? dt : -dt); c.stuckT = Math.max(0, c.stuckT);
  if (c.stuckT > 1.5) { c.revT = 1.2; c.stuckT = 0; }
  if (c.revT > 0) { c.revT -= dt; driveCar(c, -1, diff > 0 ? 1 : -1, dt); return; }
  driveCar(c, thr * (d < 30 ? .75 : 1), clamp(-diff * 2, -1, 1), dt, !P.car && d < 12);
  if (!P.car && d < 13 && Math.abs(c.speed) < 3 && c.driver === 'cop') copsExit(c);
  if (P.car && Math.abs(P.car.speed) < 1.5 && d < 9) { c.slowT = (c.slowT || 0) + dt; if (c.slowT > 2) copsExit(c); }
}
function copsExit(c) {
  c.driver = null; c.ai = null; if (c.dh) { c.g.remove(c.dh.root); c.dh = null; }
  for (const s of [-1, 1]) { const x = c.x + Math.cos(c.yaw) * 1.8 * s, z = c.z - Math.sin(c.yaw) * 1.8 * s; spawnChar('cop', x, z); }
}

/* =================== POLICE DIRECTOR =================== */
let copSpawnT = 0;
function updPolice(dt) {
  if (P.inside) return;
  const w = S.wanted;
  const copCars = cars.filter(c => c.type === 'police' && c.driver === 'cop');
  const footCops = chars.filter(c => c.kind === 'cop' && !c.dead);
  copSpawnT -= dt;
  if (w > 0 && copSpawnT <= 0) {
    copSpawnT = 4;
    const wantCars = [0, 1, 2, 3, 4, 5][w], wantFoot = [0, 2, 3, 4, 5, 6][w];
    if (copCars.length < wantCars) { const c = spawnTraffic('police', P.x, P.z, 55, 110, 'cop'); if (c) c.ai = null; }
    if (footCops.length < wantFoot && w >= 1) {
      for (let t = 0; t < 10; t++) { const a = rand(0, 6.28), r = rand(35, 55), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (!pointBlocked(x, z) && Math.abs(x) < HALF && Math.abs(z) < HALF) { spawnChar('cop', x, z); break; } }
    }
  }
  // evasion
  if (w > 0) {
    if (copsSee()) evadeT = 0; else evadeT += dt;
    if (evadeT > 8 + w * 3) { S.wanted--; evadeT = 0; updHud(); if (S.wanted === 0) toast('😎 Оторвался от мусоров', 'good'); }
  }
  // siren
  if (sirenGain) {
    let near = 999; for (const c of copCars) near = Math.min(near, Math.hypot(c.x - P.x, c.z - P.z));
    sirenGain.gain.value = w > 0 && near < 90 ? .05 * (1 - near / 90) : 0;
    sirenOsc.frequency.value = (performance.now() % 1000 < 500) ? 720 : 960;
  }
  // busted
  if (bustT > 1.5 && w <= 1) { bustT = 0; die('busted'); }
  bustT = Math.max(0, bustT - dt * .3);
}
