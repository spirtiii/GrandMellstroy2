
/* =================== LIVING WORLD =================== */
/* ---------- snowballs ---------- */
const snowballs = [];
const sbGeo = new THREE.SphereGeometry(.12, 8, 6);
const grenGeo = new THREE.SphereGeometry(.1, 8, 6), grenMat = lam(0x4e5a3a), molMat = lam(0x2e7d32);
function throwSnowball(from, x, y, z, tx, ty, tz, kind = 'snow') {
  const d = Math.hypot(tx - x, tz - z), t = clamp(d / 16, .35, 1.1);
  const v = V3((tx - x) / t, (ty - y) / t + 9.8 * t * .5, (tz - z) / t);
  const m = new THREE.Mesh(kind === 'snow' ? sbGeo : grenGeo, kind === 'grenade' ? grenMat : kind === 'molotov' ? molMat : snowMat); m.position.set(x, y, z); if (kind === 'molotov') m.scale.set(.8, 1.6, .8); scene.add(m);
  snowballs.push({ m, v, t: kind === 'grenade' ? 2.3 : 3, from, kind });
}
// v10.5: burning puddles from Molotov cocktails
const fires = [];
function fireArea(x, z, from) {
  fires.push({ x, z, t: 7 }); sfx('boom', volAt(x, z) * .35); sfx('glass', volAt(x, z) * .6);
  for (let k = 0; k < 14; k++) fireP.emit(x + rand(-1, 1), .4, z + rand(-1, 1), rand(-3, 3), rand(2, 5), rand(-3, 3), pick([0xff6f00, 0xffd54a, 0xff3d00]), rand(1.5, 3), rand(.4, .8), 1, 1);
  if (from === 'player') addCrime('shoot', x, z);
}
function updFires(dt) {
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i]; f.t -= dt; if (f.t <= 0) { fires.splice(i, 1); continue; }
    if (Math.random() < dt * 30) fire(f.x + rand(-1.6, 1.6), groundY(f.x, f.z) + .2, f.z + rand(-1.6, 1.6), rand(1, 2.2));
    if (Math.random() < dt * 4) smoke(f.x, 1.5, f.z, 0x333333, 2.5, 1.6);
    lg(f.x, .8, f.z, 0xff8a30, 4, .7);
    for (const c of chars) if (!c.dead && Math.hypot(c.x - f.x, c.z - f.z) < 2.4) { hurtChar(c, dt * 30, 'fire', f.x, f.z); if (!c.burnBub) { c.burnBub = 1; bubble(c, pick(['ГОРЮ!!!', 'АААА! ПОМОГИТЕ!', 'Потушите меня!']), 1.6); sfx('scream', volAt(c.x, c.z)); } }
    if (!P.car && !P.inside && Math.hypot(P.x - f.x, P.z - f.z) < 2.2) hurtPlayer(dt * 22);
    for (const c of cars) if (Math.hypot(c.x - f.x, c.z - f.z) < 3) { damageCar(c, dt * 18, 'player'); }
    hitDog(f.x, f.z, 2.4, dt * 40);
  }
}
function updSnowballs(dt) {
  for (let i = snowballs.length - 1; i >= 0; i--) {
    const b = snowballs[i], p = b.m.position; b.t -= dt; b.v.y -= 9.8 * dt; p.addScaledVector(b.v, dt);
    if (b.kind === 'grenade') { // bounces, then goes off
      b.m.rotation.x += dt * 8; const gy = groundY(p.x, p.z) + .1;
      if (p.y < gy) { p.y = gy; b.v.y = Math.abs(b.v.y) * .35; b.v.x *= .55; b.v.z *= .55; if (Math.abs(b.v.y) > 1) sfx('click', volAt(p.x, p.z) * .4); }
      if (pointBlocked(p.x, p.z, p.y)) { b.v.x *= -.4; b.v.z *= -.4; p.addScaledVector(b.v, dt * 2); }
      if (b.t <= 0) { explosion(p.x, p.y, p.z, 7, b.from === 'player' ? 'player' : 'npc'); scene.remove(b.m); snowballs.splice(i, 1); }
      continue;
    }
    let hit = p.y < groundY(p.x, p.z) + .05 || pointBlocked(p.x, p.z, p.y) || b.t <= 0;
    if (b.kind === 'molotov') { if (!hit) for (const c of chars) if (!c.dead && Math.abs(c.x - p.x) < .6 && Math.abs(c.z - p.z) < .6 && p.y < c.y + 2) { hit = true; break; } if (hit) { fireArea(p.x, p.z, b.from); scene.remove(b.m); snowballs.splice(i, 1); } continue; }
    if (!hit && b.from !== 'player' && !P.car && !P.inside && Math.hypot(p.x - P.x, p.z - P.z) < .55 && p.y > P.y + .4 && p.y < P.y + 2.1) { hit = true; snowSplat(); sfx('snowhit', .8); if (Math.random() < .5) chatMsg(pick(['ПОПАЛИ 😂', 'хедшот снежком', 'дети победили'])); }
    if (!hit) for (const c of chars) { if (c === b.from || c.dead || c.downT > 0) continue; if (Math.abs(c.x - p.x) < .5 && Math.abs(c.z - p.z) < .5 && p.y > c.y + .3 && p.y < c.y + 2) { hit = true; snowballHit(c, b); break; } }
    if (!hit && P.car === null) for (const c of cars) if (Math.abs(c.x - p.x) < 2 && Math.abs(c.z - p.z) < 2.5 && p.y < c.y + c.T.roof) { hit = true; break; }
    if (hit) { for (let k = 0; k < 8; k++) chunk(p.x, p.y, p.z, rand(-2, 2) - b.v.x * .1, rand(.5, 3), rand(-2, 2) - b.v.z * .1, 0xf3f6fb, rand(.05, .1), .6); sfx('snowhit', volAt(p.x, p.z) * .5); scene.remove(b.m); snowballs.splice(i, 1); }
  }
}
function snowballHit(c, b) {
  sfx('snowhit', volAt(c.x, c.z) * .7);
  if (c.job === 'kid') { c.hitT = 1.4; c.h.anim.flinch = 1; if (b.from === 'player') { kidHits++; if (Math.random() < .5) bubble(c, pick(['Ай!', 'Ха-ха!', 'Нечестно!', 'Ещё!']), 1.2); } if (Math.random() < .25) { startRagdoll(c.h, b.v.x * .2, 1.5, b.v.z * .2, 1); c.downT = 1.6; } return; }
  if (b.from === 'player') {
    if (c.kind === 'ped') { const r = Math.random(); if (r < .3) { startRagdoll(c.h, b.v.x * .25, 2, b.v.z * .25, 1.5); c.downT = 2; bubble(c, 'Ой!', 1.2); } else if (r < .55 && c.type !== 'normal') { c.state = 'fight'; bubble(c, pick(['Ты чё?!', 'Ну держись!']), 1.5); } else { bubble(c, pick(['Эй!', 'Мелстрой, ну ты чего', 'Холодно же!', 'Ахаха!']), 1.5); c.h.anim.flinch = 1; } hype(1, 'fan'); }
    else if (c.kind === 'cop' && S.wanted === 0) { bubble(c, 'Не балуйся!', 1.5); }
    else if (c.kind === 'gang') groupAggro(c);
  }
}
let splatT = 0;
function snowSplat() { const el = $('#splat'); if (!el) return; el.style.setProperty('--x', rand(20, 80) + '%'); el.style.setProperty('--y', rand(20, 70) + '%'); el.style.opacity = 1; splatT = 1.6; }

/* ---------- kids playing snowballs ---------- */
let kidHits = 0;
function spawnKidGroup(x, z) {
  const g = { x, z, kids: [] };
  for (let i = 0; i < irand(3, 5); i++) { const k = spawnChar('ped', x + rand(-5, 5), z + rand(-5, 5), { kid: true }); k.job = 'kid'; k.group = g; k.state = 'play'; k.hp = 30; k.throwT = rand(1, 4); g.kids.push(k); }
  return g;
}
function kidThink(c, dt, dP) {
  const g = c.group; c.throwT -= dt; if (c.hitT > 0) { c.hitT -= dt; return 'laugh'; }
  if (c.h.anim.throwT > 0) { c.h.anim.throwT -= dt; return 'throw'; }
  // wander around the group centre
  if (!c.goal || Math.hypot(c.goal.x - c.x, c.goal.z - c.z) < .5) c.goal = { x: g.x + rand(-6, 6), z: g.z + rand(-6, 6) };
  if (c.throwT <= 0) {
    c.throwT = rand(1.5, 4);
    const pool = g.kids.filter(k => k !== c && !k.dead && !k.removed);
    let tgt = pick(pool);
    if ((dP < 14 && !P.car && !P.inside && Math.random() < (g.vsPlayer ? .8 : .35)) || !tgt) tgt = P.car || P.inside ? tgt : P;
    if (tgt) { const tx = tgt.x, tz = tgt.z, ty = (tgt.y || 0) + 1.2; c.yaw = Math.atan2(tx - c.x, tz - c.z); c.h.anim.throwT = .45; setTimeout(() => { if (!c.dead && !c.removed) throwSnowball(c, c.x + Math.sin(c.yaw) * .3, c.y + 1.3, c.z + Math.cos(c.yaw) * .3, tx + rand(-.6, .6), ty, tz + rand(-.6, .6)); }, 250); return 'throw'; }
  }
  if (Math.random() < dt * .2 && dP < 20) bubble(c, pick(['Лови!', 'Мелстрой, давай с нами!', 'Ха-ха-ха!', 'Мимо!', 'Я снайпер!']), 1.4);
  moveChar(c, c.goal.x - c.x, c.goal.z - c.z, 3.2, dt);
  return 'idle';
}

/* ---------- pedestrian ambient behaviours ---------- */
function benchNear(x, z) { for (const p of propsNear(x, z, 9)) if (p.t === 'bench' && !p.dyn && !p.taken && Math.hypot(p.x - x, p.z - z) < 9) return p; return null; }
function pedAmbient(c, dt, dP) {
  c.ambT = (c.ambT ?? rand(5, 20)) - dt;
  if (c.amb === 'sit') { const b = c.bench; if (!b || b.dyn) { c.amb = null; if (b) b.taken = false; return null; } const dx = b.x - c.x, dz = b.z - c.z; if (Math.hypot(dx, dz) > .5) { moveChar(c, dx, dz, 1.6, dt); return 'idle'; } c.x = b.x; c.z = b.z; c.yaw = new THREE.Euler().setFromQuaternion(b.q).y; if (c.ambT <= 0) { c.amb = null; b.taken = false; c.ambT = rand(10, 30); } return Math.sin(GT.t * .3 + c.x) > .6 ? 'phone' : 'sitb'; }
  if (c.amb === 'talk') { const o = c.mate; if (!o || o.dead || o.removed || o.state !== 'walk' || c.ambT <= 0) { c.amb = null; if (o) o.amb = null; c.ambT = rand(10, 30); return null; } c.yaw = Math.atan2(o.x - c.x, o.z - c.z); const ph = Math.floor((GT.t + c.x) / 3) % 3; return ph === 0 ? 'talk' : ph === 1 ? 'idle' : (Math.random() < .5 ? 'laugh' : 'talk'); }
  if (c.amb === 'phone') { if (c.ambT <= 0) { c.amb = null; c.ambT = rand(8, 25); } return 'phonewalk'; }
  if (c.ambT > 0) return null;
  c.ambT = rand(8, 25);
  const r = Math.random();
  if (r < .25) { const b = benchNear(c.x, c.z); if (b) { c.amb = 'sit'; c.bench = b; b.taken = true; c.ambT = rand(12, 35); return null; } }
  if (r < .45) { for (const o of chars) if (o !== c && o.kind === 'ped' && !o.dead && o.state === 'walk' && !o.amb && !o.job && Math.hypot(o.x - c.x, o.z - c.z) < 4) { c.amb = o.amb = 'talk'; c.mate = o; o.mate = c; c.ambT = o.ambT = rand(8, 18); if (Math.random() < .4) bubble(c, pick(['Слышал, Мелстрой опять...', 'С наступающим!', 'Холодрыга, а?', 'Ты подарки купил?', 'Опять дороги не чистят']), 2.2); return null; } }
  if (r < .6) { c.amb = 'phone'; c.ambT = rand(5, 12); return null; }
  if (r < .66 && groundY(c.x, c.z) > 0) { startRagdoll(c.h, Math.sin(c.yaw) * 2, 1.5, Math.cos(c.yaw) * 2, rand(-1, 1)); c.downT = 1.8; bubble(c, pick(['Ой-ой-ой!', 'Скользко!', 'Кто посыпал?!']), 1.5); hype(.5, 'fan'); }
  return null;
}

/* ---------- dogs ---------- */
const dogs = [];
function makeDog(owner) {
  const col = pick([0x8d6e63, 0x212121, 0xf5f5f5, 0xffcc80, 0x5d4037]);
  const g = new THREE.Group(); const m = lam(col);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, .7), m); body.position.y = .45; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.26, .26, .3), m); head.position.set(0, .66, .42); g.add(head);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(.14, .12, .14), lam(0x111111)); nose.position.set(0, .62, .6); g.add(nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.07, .14, .06), m); e.position.set(s * .1, .84, .38); g.add(e); }
  const legs = []; for (const [x, z] of [[-.11, .26], [.11, .26], [-.11, -.26], [.11, -.26]]) { const l = new THREE.Group(); l.position.set(x, .32, z); const lm = new THREE.Mesh(new THREE.BoxGeometry(.08, .32, .08), m); lm.position.y = -.16; l.add(lm); g.add(l); legs.push(l); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .3), m); tail.position.set(0, .58, -.45); tail.rotation.x = .6; g.add(tail);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const leash = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3()]), new THREE.LineBasicMaterial({ color: 0x222222 }));
  leash.frustumCulled = false; scene.add(g); scene.add(leash);
  const d = { g, legs, tail, owner, leash, x: owner.x + 1, z: owner.z, yaw: 0, ph: 0, barkT: rand(3, 8), hp: 35 }; owner.dog = d; dogs.push(d); return d;
}
// v10.5: dogs can be hurt and killed (bullets, fists, cars, explosions); the owner is heartbroken
function hitDog(x, z, r, dmg) {
  for (const d of dogs) {
    if (d.dead || Math.hypot(d.x - x, d.z - z) > r) continue;
    d.hp -= dmg; sfx('bark', volAt(d.x, d.z)); blood(d.x, .5, d.z, 6);
    if (d.hp <= 0) {
      d.dead = true; d.g.rotation.z = Math.PI / 2; d.g.position.y = groundY(d.x, d.z) + .18; d.leash.visible = false; addCrime('assault', d.x, d.z);
      const o = d.owner; if (!o.dead && !o.removed) { o.state = 'actor'; o.actMode = 'cry'; o.keep = true; bubble(o, pick(['БОБИК!!! НЕЕЕТ!', 'Ты убил мою собаку!!!', 'Изверг! Полиция!']), 3); setTimeout(() => { if (!o.removed && !o.dead) { o.state = 'call'; o.stateT = 4; o.callLvl = 0; o.keep = false; } }, 3500); }
      if (Math.hypot(d.x - P.x, d.z - P.z) < 40) chatMsg(pick(['СОБАКУ ЗА ЧТО 😡', 'это было жёстко', 'Мелстрой, ну ты чего']), '');
    } else d.fleeT = 4;
    return true;
  }
  return false;
}
function updDogs(dt) {
  for (let i = dogs.length - 1; i >= 0; i--) {
    const d = dogs[i], o = d.owner;
    if (o.removed) { scene.remove(d.g); scene.remove(d.leash); dogs.splice(i, 1); continue; }
    if (d.dead) { d.deadT = (d.deadT || 0) + dt; if (d.deadT > 60 || o.removed) { scene.remove(d.g); scene.remove(d.leash); dogs.splice(i, 1); } continue; }
    for (const c of cars) if (speedOf(c) > 5 && Math.abs(c.x - d.x) + Math.abs(c.z - d.z) < 3) { const [lx, lz] = toLocal(c, d.x, d.z); if (Math.abs(lx) < c.T.W / 2 + .2 && Math.abs(lz) < c.T.L / 2 + .2) { hitDog(d.x, d.z, .5, 99); break; } }
    if (d.dead) continue;
    const free = o.dead || o.downT > 0;
    let tx = o.x + Math.sin(o.yaw + 1.2) * 1.4, tz = o.z + Math.cos(o.yaw + 1.2) * 1.4;
    if (free) { tx = o.x + 2; tz = o.z; }
    if (d.fleeT > 0) { d.fleeT -= dt; tx = d.x + (d.x - P.x); tz = d.z + (d.z - P.z); }
    if (!P.car && !P.inside && Math.hypot(P.x - d.x, P.z - d.z) < 6) { d.barkT -= dt; if (d.barkT <= 0) { d.barkT = rand(1, 3); sfx('bark', volAt(d.x, d.z)); } }
    const dx = tx - d.x, dz = tz - d.z, dd = Math.hypot(dx, dz), sp = dd > .3 ? Math.min(dd * 2.5, 7) : 0;
    if (sp > 0) { d.x += dx / dd * sp * dt; d.z += dz / dd * sp * dt; d.yaw += angDiff(d.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8); }
    d.ph += dt * (sp * 3 + 0); d.legs.forEach((l, k) => l.rotation.x = Math.sin(d.ph + (k % 2 ? Math.PI : 0) + (k > 1 ? Math.PI / 2 : 0)) * .6 * Math.min(1, sp / 2));
    d.tail.rotation.y = Math.sin(GT.t * 12) * .5;
    const y = groundY(d.x, d.z); d.g.position.set(d.x, y, d.z); d.g.rotation.y = d.yaw; d.g.visible = Math.abs(d.x - camera.position.x) + Math.abs(d.z - camera.position.z) < 120;
    const pa = d.leash.geometry.attributes.position; pa.setXYZ(0, d.x + Math.sin(d.yaw) * .4, y + .6, d.z + Math.cos(d.yaw) * .4); pa.setXYZ(1, o.x + Math.cos(o.yaw) * .3, o.y + .95, o.z - Math.sin(o.yaw) * .3); pa.needsUpdate = true; d.leash.visible = d.g.visible && !free;
    if (footprints && d.g.visible && sp > .5 && Math.random() < dt * 6) stamp(d.x, d.z, .12, .12, 0, .5, .1);
  }
}

/* ---------- pigeons ---------- */
const BIRD_N = 90; let birdMesh = null; const birds = [];
function initBirds() {
  const g = mergeGeos([[new THREE.BoxGeometry(.12, .12, .26), M(0, .1, 0)], [new THREE.BoxGeometry(.09, .09, .1), M(0, .2, .14)], [new THREE.BoxGeometry(.34, .02, .12), M(0, .13, -.02)]]);
  birdMesh = new THREE.InstancedMesh(g, lam(0x78909c), BIRD_N); birdMesh.frustumCulled = false; scene.add(birdMesh);
  for (let i = 0; i < BIRD_N; i++) birds.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, fly: 0, flock: Math.floor(i / 10) });
  for (let f = 0; f < BIRD_N / 10; f++) placeFlock(f);
}
function placeFlock(f) { const n = pick(NAV); const cx = n.x + rand(-3, 3), cz = n.z + rand(-3, 3); for (const b of birds) if (b.flock === f) { b.x = cx + rand(-1.5, 1.5); b.z = cz + rand(-1.5, 1.5); b.y = groundY(b.x, b.z); b.fly = 0; b.yaw = rand(0, 6.28); } }
function updBirds(dt) {
  if (!birdMesh) return;
  for (let i = 0; i < BIRD_N; i++) {
    const b = birds[i];
    if (Math.abs(b.x - P.x) + Math.abs(b.z - P.z) > 160 && b.fly === 0 && Math.random() < .002) placeFlock(b.flock);
    if (b.fly === 0) {
      const threat = (!P.inside && Math.hypot(P.x - b.x, P.z - b.z) < (P.car ? 12 : 4.5)) || gunfireT > 0 && Math.hypot(gunfireX - b.x, gunfireZ - b.z) < 30;
      if (threat) { for (const o of birds) if (o.flock === b.flock) { o.fly = rand(5, 9); const a = Math.atan2(o.x - P.x, o.z - P.z) + rand(-.6, .6); o.vx = Math.sin(a) * rand(5, 8); o.vz = Math.cos(a) * rand(5, 8); o.vy = rand(4, 7); } if (Math.random() < .5) sfx('whoosh', volAt(b.x, b.z) * .4); }
      else if (Math.random() < dt * .8) { b.x += Math.sin(b.yaw) * .15; b.z += Math.cos(b.yaw) * .15; b.yaw += rand(-1, 1); }
    } else {
      b.fly -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy *= .985; b.yaw = Math.atan2(b.vx, b.vz);
      if (b.y > 14) b.vy = -.5;
      if (b.fly <= 0) { b.fly = 0; b.y = groundY(b.x, b.z); }
    }
    const flap = b.fly > 0 ? Math.sin(GT.t * 28 + i) * .5 : 0, peck = b.fly === 0 ? Math.max(0, Math.sin(GT.t * 4 + i * 1.7)) * .5 : 0;
    _o.position.set(b.x, b.y, b.z); _o.rotation.set(peck, b.yaw, flap); _o.scale.set(1 + (b.fly > 0 ? Math.abs(flap) : 0), 1, 1); _o.updateMatrix(); birdMesh.setMatrixAt(i, _o.matrix);
  }
  birdMesh.instanceMatrix.needsUpdate = true;
}

/* ---------- breath & exhaust ---------- */
let breathT = 0;
function updBreath(dt) {
  breathT -= dt; if (breathT > 0) return; breathT = .25;
  const cx = camera.position.x, cz = camera.position.z;
  if (!P.car && !P.inside && !CS.on && Math.random() < .5 && camera.position.distanceTo(_v.set(P.x, P.y + 1.7, P.z)) > 3.2) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); smokeP.emit(P.x + s * .4, P.y + 1.75, P.z + c * .4, s * .5, .25, c * .5, 0xffffff, .3, .9, .22, 1.8); }
  let n = 0;
  for (const ch of chars) { if (n > 4) break; if (ch.dead || Math.abs(ch.x - cx) + Math.abs(ch.z - cz) > 25 || Math.random() > .25) continue; n++; const s = Math.sin(ch.yaw), c = Math.cos(ch.yaw), sc = ch.job === 'kid' ? .62 : 1; if (camera.position.distanceTo(_v.set(ch.x, ch.y + 1.7, ch.z)) < 3.5) continue; smokeP.emit(ch.x + s * .35, ch.y + 1.75 * sc, ch.z + c * .35, s * .4, .25, c * .4, 0xffffff, .3, .9, .22, 1.8); }
  for (const c of cars) { if (!c.driver || c.dead || !c.g.visible || Math.abs(c.x - cx) + Math.abs(c.z - cz) > 45 || Math.random() > .6) continue; const [x, z] = toWorld(c, c.T.W / 2 - .4, -c.T.L / 2 - .2); smokeP.emit(x, c.y + .35, z, -Math.sin(c.yaw) * .8, .5, -Math.cos(c.yaw) * .8, 0xe8e8e8, .8, 1.3, .3, 2.5); }
}

function updLife(dt) { updSnowballs(dt); updFires(dt); updDogs(dt); updBirds(dt); updBreath(dt); if (splatT > 0) { splatT -= dt; if (splatT <= 0 || splatT < .8) $('#splat').style.opacity = clamp(splatT / .8, 0, 1); } }
