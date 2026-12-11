
/* =================== COMBAT (player) =================== */
const crossEl = $('#cross');
function findTarget(range) {
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw); let best = null, bs = 1e9;
  for (const c of chars) {
    if (c.dead) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d > range || d < .1) continue;
    const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang > .42) continue;
    if (!los(P.x, P.z, c.x, c.z)) continue;
    const hostile = c.kind === 'enemy' || (c.kind === 'cop' && S.wanted > 0);
    const sc = (ang * 12 + d * .08) * (hostile ? .5 : 1); if (sc < bs) { bs = sc; best = c; }
  }
  if (!best) for (const c of cars) {
    if (c.dead || c === P.car) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d > range) continue;
    const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang > .3) continue; const sc = ang * 12 + d * .08; if (sc < bs) { bs = sc; best = c; }
  }
  return best;
}
let curTarget = null;
function playerCombat(dt) {
  P.fireCd -= dt;
  const W = WEAPONS[S.cur];
  curTarget = W.melee ? null : findTarget(W.range);
  crossEl.style.display = W.melee ? 'none' : 'block'; crossEl.classList.toggle('lock', !!curTarget);
  if (!input.fire || P.fireCd > 0) return;
  if (!W.melee && (S.ammo[S.cur] || 0) <= 0) { toast('Нет патронов — купи у Палыча', 'bad', 1500); S.cur = 'fist'; updHud(); P.fireCd = .5; return; }
  P.fireCd = W.rate; P.aimT = .9;
  const tgt = curTarget;
  const yaw = tgt ? Math.atan2(tgt.x - P.x, tgt.z - P.z) : camYaw; P.yaw = yaw;
  if (W.melee) {
    P.punchT = .25; sfx('punch', .6); if (!W.rate) return;
    for (const c of chars) { if (c.dead) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d < 2 && Math.abs(angDiff(yaw, Math.atan2(dx, dz))) < .9) { hurtChar(c, W.dmg, 'punch'); if (c.kind === 'cop' && S.wanted === 0) addWanted(1); break; } }
    input.fire = input.keys.KeyJ || false;
    return;
  }
  S.ammo[S.cur]--; sfx(W.snd, .9); updHud();
  gunfireT = 2; gunfireX = P.x; gunfireZ = P.z;
  if (S.wanted === 0 && copsSee()) addWanted(1);
  const mz = new THREE.Vector3(P.x + Math.sin(yaw) * .7 + Math.cos(yaw) * .35, P.y + 1.5, P.z + Math.cos(yaw) * .7 - Math.sin(yaw) * .35);
  flashMesh.position.copy(mz); flashMesh.visible = true; flashT = .05;
  const n = W.pellets || 1;
  for (let i = 0; i < n; i++) {
    if (tgt) {
      const d = Math.hypot(tgt.x - P.x, tgt.z - P.z); const hitP = n > 1 ? clamp(1.1 - d / 20, .2, .9) : .93;
      const isCar = !!tgt.T;
      const end = new THREE.Vector3(tgt.x + rand(-.3, .3), isCar ? 1 : (tgt.y || 0) + 1.2, tgt.z + rand(-.3, .3));
      if (Math.random() < hitP) {
        if (isCar) { damageCar(tgt, W.dmg * .5, 'player'); tgt.lastHitBy = 'player'; sparks(end.x, end.y, end.z); }
        else { hurtChar(tgt, W.dmg, 'gun'); if (tgt.kind === 'cop' && S.wanted < 2) addWanted(1); if (tgt.kind === 'ped' && S.wanted === 0 && Math.random() < .3) addWanted(1); }
      } else { end.x += rand(-1.5, 1.5); end.z += rand(-1.5, 1.5); }
      tracer(mz, end);
    } else {
      const a = yaw + (n > 1 ? rand(-.15, .15) : 0); let d = 1; for (; d < W.range; d += 1) if (pointBlocked(P.x + Math.sin(a) * d, P.z + Math.cos(a) * d, 1.5)) break;
      const sx = Math.sin(a), sz = Math.cos(a); let hc = null, hd = d;
      for (const c of chars) { if (c.dead) continue; const rx = c.x - P.x, rz = c.z - P.z, f = rx * sx + rz * sz; if (f < .5 || f > hd) continue; if (Math.abs(rx * sz - rz * sx) < .55) { hc = c; hd = f; } }
      if (hc) { hurtChar(hc, W.dmg, 'gun'); if (hc.kind === 'cop' && S.wanted < 2) addWanted(1); tracer(mz, new THREE.Vector3(hc.x, 1.3, hc.z)); continue; }
      const end = new THREE.Vector3(P.x + sx * d, 1.5 - camPitch * d * .3 + .8, P.z + sz * d); if (end.y < 0) end.y = .05;
      tracer(mz, end); if (d < W.range) sparks(end.x, end.y, end.z);
    }
  }
  if (!['uzi'].includes(S.cur) && !input.keys.KeyJ && !document.pointerLockElement) { /* semi-auto still repeats while held, by design */ }
}

/* =================== CARS: enter / exit / player drive =================== */
function nearestCar(r = 3.6) { let b = null, bd = r; for (const c of cars) { if (c.dead) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; b = c; } } return b; }
function enterCar(c) {
  if (c.driver === 'npc' || c.driver === 'cop') {
    const cop = c.driver === 'cop'; const ped = spawnChar(cop ? 'cop' : 'ped', c.x + Math.cos(c.yaw) * 2, c.z - Math.sin(c.yaw) * 2);
    if (!cop) { ped.state = 'flee'; ped.threat = { x: P.x, z: P.z }; bubble(ped, pick(['Моя тачка!!!', 'Мелстрой, верни!', 'Ты чё творишь?!', 'Полиция!!!']), 2); }
    if (cop || Math.random() < .35 || copsSee()) addWanted(1);
    if (c.dh) { c.g.remove(c.dh.root); c.dh = null; }
    toast('🚗 Угнал: <b>' + c.T.name + '</b>', '', 1800);
  }
  if (c.burnT) return toast('Она горит, братан!', 'bad', 1500);
  c.driver = 'player'; c.ai = null; P.car = c; P.h.root.visible = false; sfx('door');
  camYaw = c.yaw; camDragT = 0; updControls();
  if (radioOn) music.play().catch(() => { });
  if (c.onEnter) c.onEnter(c);
}
function exitCar(force) {
  const c = P.car; if (!c) return;
  c.driver = null; P.car = null; P.h.root.visible = true;
  P.x = c.x + Math.cos(c.yaw) * 2.2; P.z = c.z - Math.sin(c.yaw) * 2.2; P.y = groundY(P.x, P.z) + (force ? 1 : 0);
  if (pointBlocked(P.x, P.z)) { P.x = c.x - Math.cos(c.yaw) * 2.2; P.z = c.z + Math.sin(c.yaw) * 2.2; }
  P.yaw = c.yaw; camYaw = c.yaw; sfx('door'); updControls(); music.pause();
  if (engineGain) engineGain.gain.value = 0;
}
function updPlayerCar(dt) {
  const c = P.car; const { mx, mz } = readMove();
  const thr = -mz, hand = input.keys.Space || $('#bJump').classList.contains('on');
  driveCar(c, Math.abs(thr) < .15 ? 0 : thr, Math.abs(mx) < .12 ? 0 : mx, dt, hand);
  input.jump = false;
  P.x = c.x; P.z = c.z; P.y = c.y; P.speed = Math.abs(c.speed);
  if (engineGain) { engineGain.gain.value = .05; engineOsc.frequency.value = 45 + Math.abs(c.speed) * 4.5 + (thr > 0 ? 15 : 0); }
  if (camDragT <= 0) camYaw += angDiff(camYaw, c.speed < -1 ? c.yaw + Math.PI * 0 : c.yaw) * Math.min(1, dt * 2.5);
  if (hornT > 0) hornT -= dt;
}

/* =================== CAR / CAR COLLISIONS =================== */
function carCollisions() {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), r = 3.4;
    if (d < r && d > 0) {
      const push = (r - d) / 2, nx = dx / d, nz = dz / d;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const rel = Math.abs(a.speed - b.speed * (Math.cos(a.yaw - b.yaw)));
      if (rel > 6) {
        sfx('crash', volAt(a.x, a.z) * Math.min(1, rel / 30)); sparks((a.x + b.x) / 2, 1, (a.z + b.z) / 2);
        const by = a.driver === 'player' || b.driver === 'player' ? 'player' : null;
        damageCar(a, rel * .8, by); damageCar(b, rel * .8, by); if (by) { a.lastHitBy = b.lastHitBy = 'player'; }
        if ((a.type === 'police' || b.type === 'police') && by && S.wanted === 0) addWanted(1);
      }
      a.speed *= .6; b.speed *= .6;
      if (a.ai && !b.ai) a.speed = 0; if (b.ai && !a.ai) b.speed = 0;
    }
  }
}
function updCars(dt) {
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    if (c.dead) { c.deadT += dt; if (Math.random() < dt * 6 && c.deadT < 20) smoke(c.x, 1.6, c.z); placeCar(c, dt); if (c.deadT > 45 && Math.hypot(c.x - P.x, c.z - P.z) > 60) removeCar(c); continue; }
    if (c.burnT) { c.burnT -= dt; if (Math.random() < dt * 25) particle(c.x + rand(-.6, .6), 1.4, c.z + rand(-1, 1), 0, rand(2, 4), 0, pick([0xff6f00, 0xffab00, 0xff3d00]), .6, 1.4, -2); if (c.burnT <= 0) explodeCar(c); }
    else if (c.hp < c.T.hp * .4 && Math.random() < dt * 4) smoke(c.x + Math.sin(c.yaw) * 1.8, 1.4, c.z + Math.cos(c.yaw) * 1.8, 0x9e9e9e);
    if (c.driver === 'player') { }
    else if (c.driver === 'npc' && c.ai) aiTraffic(c, dt);
    else if (c.driver === 'cop') aiChase(c, dt);
    else driveCar(c, 0, 0, dt, true);
    placeCar(c, dt);
  }
  carCollisions();
}

/* =================== POPULATION =================== */
function populate(dt) {
  if (P.inside) return;
  const near = (o, r) => Math.hypot(o.x - P.x, o.z - P.z) < r;
  for (let i = chars.length - 1; i >= 0; i--) { const c = chars[i]; if (c.keep) continue; if ((c.dead && c.deadT > 25) || !near(c, 130)) { if (!near(c, 45) || c.deadT > 40) { c.removed = true; removeChar(c); } } }
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.keep || c === P.car || c.owned) continue; if (!near(c, 170)) { if (c.dh) c.g.remove(c.dh.root); removeCar(c); } }
  const peds = chars.filter(c => c.kind === 'ped' && !c.dead).length;
  if (peds < 24) {
    for (let t = 0; t < 4; t++) {
      const a = rand(0, 6.28), r = rand(35, 95), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r;
      if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4) continue;
      const bx = clamp(Math.floor((x + HALF) / PITCH), 0, NB - 1), bz = clamp(Math.floor((z + HALF) / PITCH), 0, NB - 1);
      const X0 = blockMin(bx) + 2, Z0 = blockMin(bz) + 2, s = irand(0, 3), u = rand(0, BLK - 4);
      const px = s == 0 ? X0 + u : s == 1 ? X0 + BLK - 4 : s == 2 ? X0 + u : X0, pz = s == 0 ? Z0 : s == 1 ? Z0 + u : s == 2 ? Z0 + BLK - 4 : Z0 + u;
      if (pointBlocked(px, pz)) continue;
      spawnChar('ped', px, pz); break;
    }
  }
  const traffic = cars.filter(c => c.driver === 'npc').length;
  if (traffic < 14) spawnTraffic(Math.random() < .2 ? 'taxi' : Math.random() < .1 ? 'van' : Math.random() < .08 ? 'sport' : 'sedan', P.x, P.z, 55, 150);
  // cop cleanup when not wanted
  if (S.wanted === 0) for (const c of chars) if (c.kind === 'cop' && !c.dead && !c.keep && !near(c, 50)) { c.removed = true; removeChar(c); break; }
  if (S.wanted === 0) for (const c of cars) if (c.driver === 'cop' && !near(c, 70)) { if (c.dh) c.g.remove(c.dh.root); removeCar(c); break; }
}

/* =================== INTERIORS =================== */
const interiors = {};
function buildInterior(d) {
  const kind = d.kind === 'shop' ? 'shop' : d.kind;
  const W = kind === 'mansion' ? 26 : kind === 'shop' ? 16 : 12, D = kind === 'mansion' ? 20 : kind === 'shop' ? 12 : 10, H = 4.2;
  const X = 3000 + d.id * 70, Z = 3000;
  const grp = new THREE.Group(); scene.add(grp);
  const floorCol = kind === 'mansion' ? 0xf5f5f5 : kind === 'shop' ? 0xcfd8dc : 0xa1887f;
  const wallCol = kind === 'mansion' ? 0xfff8e1 : kind === 'shop' ? ({ guns: 0x546e7a, food: 0xfff176, cars: 0xe3f2fd, clothes: 0xf8bbd0 })[d.shop] : pick([0xd7ccc8, 0xc5e1a5, 0xb3e5fc, 0xffe0b2, 0xe1bee7]);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(floorCol)); fl.rotation.x = -Math.PI / 2; fl.position.set(X, 0, Z); grp.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(0xfafafa)); ce.rotation.x = Math.PI / 2; ce.position.set(X, H, Z); grp.add(ce);
  const wall = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), lam(wallCol)); m.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2); grp.add(m); addBox(x0, x1, z0, z1, 99); };
  wall(X - W / 2 - .4, X + W / 2 + .4, Z - D / 2 - .4, Z - D / 2); wall(X - W / 2 - .4, X + W / 2 + .4, Z + D / 2, Z + D / 2 + .4);
  wall(X - W / 2 - .4, X - W / 2, Z - D / 2, Z + D / 2); wall(X + W / 2, X + W / 2 + .4, Z - D / 2, Z + D / 2);
  const box = (w, h, dd, x, z, col, y = 0, solid = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), lam(col)); m.position.set(X + x, y + h / 2, Z + z); grp.add(m); if (solid) addBox(X + x - w / 2, X + x + w / 2, Z + z - dd / 2, Z + z + dd / 2, y + h); return m; };
  const exitDoor = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), lam(0x5d4037)); exitDoor.position.set(X, 1.5, Z + D / 2 - .02); exitDoor.rotation.y = Math.PI; grp.add(exitDoor);
  const spots = [{ x: X, z: Z + D / 2 - 1.2, label: 'ВЫЙТИ', icon: '🚪', fn: () => leaveInterior() }];
  const lamp = new THREE.PointLight(0xfff3e0, 40, 30, 1.6); lamp.position.set(X, H - .5, Z); grp.add(lamp);
  if (kind === 'house') {
    box(2.2, .5, 3.2, -W / 2 + 1.4, -D / 2 + 2, pick([0x5c6bc0, 0xef5350, 0x26a69a]));
    box(2.2, .3, .6, -W / 2 + 1.4, -D / 2 + .5, 0xffffff, .5);
    box(3.2, .8, 1, 2, -D / 2 + .8, pick([0x6d4c41, 0x455a64, 0x8d6e63]));
    box(1.8, 1, .3, 2, 1.5, 0x111111, .5); box(1.6, .5, .6, 2, 1.6, 0x5d4037);
    box(1.4, .8, 1.4, -1, .5, 0x8d6e63); box(.9, 2, .8, W / 2 - .7, -D / 2 + .6, 0xeceff1);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), lam(pick([0xad1457, 0x283593, 0x2e7d32]))); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z); grp.add(rug);
    const key = 'h' + d.id;
    spots.push({ x: X + W / 2 - 1.2, z: Z - D / 2 + 1.6, label: 'ОБЫСК', icon: '🔍', fn: () => {
      if (S.stash[key] === S.day) return toast('Тут уже пусто. Загляни завтра', '', 1600);
      S.stash[key] = S.day; const v = irand(150, 900); S.money += v; sfx('cash'); toast(pick(['Нашёл заначку под матрасом', 'В холодильнике пачка денег', 'Копилка в виде Мелстроя!']) + `: <b>+${v} ₽</b>`, 'good'); updHud(); save();
      if (Math.random() < .35) { toast('Соседи вызвали полицию!', 'bad', 1800); addWanted(1); }
    } });
  } else if (kind === 'shop') {
    box(W - 4, 1.1, 1, 0, -D / 2 + 3, 0x6d4c41);
    const clerk = makeHuman({ shirt: d.shop === 'guns' ? 0x33691e : d.shop === 'food' ? 0xffffff : 0x1565c0 }); clerk.root.position.set(X, 0, Z - D / 2 + 1.8); grp.add(clerk.root);
    for (let i = 0; i < 4; i++) box(2.4, 2.6, .6, -W / 2 + 2 + i * 3.6, -D / 2 + .4, 0x8d6e63);
    if (d.shop === 'cars') { const show = makeCar('gt'); scene.remove(show.g); show.g.position.set(X + 3.5, 0, Z + 1); show.g.rotation.y = .6; grp.add(show.g); addBox(X + 2, X + 5, Z - 1.5, Z + 3.5, 2); }
    if (d.shop === 'guns') for (let i = 0; i < 5; i++) box(.15, .3, .9, -W / 2 + 2 + i * 2.4, -D / 2 + .75, 0x212121, 1.5, false);
    spots.push({ x: X, z: Z - D / 2 + 4.1, label: 'КУПИТЬ', icon: '🛒', fn: () => openShop(d.shop) });
  } else if (kind === 'mansion') {
    const gold = 0xd4af37;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), lam(0x8e0000)); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z + 2); grp.add(rug);
    box(5, .8, 1.4, 0, -1, 0x212121); box(5, 1.2, .4, 0, -1.6, 0x212121);
    box(3, .9, 1.2, -8, -D / 2 + 2, 0x37474f); const mon = box(2.6, 1.3, .1, -8, -D / 2 + 1.7, 0x111111, .9, false);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex('LIVE 🔴 1.2M', '#9146ff', '#fff', 256, 128) })); scr.position.set(X - 8, 1.55, Z - D / 2 + 1.77); grp.add(scr);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .08, 6, 20), basic(0xffffff)); ring.position.set(X - 5.5, 2, Z - D / 2 + 2.5); grp.add(ring);
    box(3, .6, 4, 9, -D / 2 + 3, 0xffffff); box(3, .9, .4, 9, -D / 2 + 1.2, gold);
    for (let i = 0; i < 6; i++) box(.9, .4, .5, -10 + (i % 3) * 1, 6 + Math.floor(i / 3) * .6, 0x43a047, 0, false);
    box(1.2, 2.5, 1.2, -W / 2 + 1, D / 2 - 2, gold); box(1.2, 2.5, 1.2, W / 2 - 1, D / 2 - 2, gold);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load('hero.jpg') })); pic.position.set(X, 2.4, Z - D / 2 + .02); grp.add(pic);
    spots.push({ x: X - 8, z: Z - D / 2 + 3, label: 'СТРИМ', icon: '🎥', fn: doStream });
    spots.push({ x: X + 9, z: Z - D / 2 + 5.6, label: 'СОН', icon: '😴', fn: doSleep });
  }
  for (const s of spots) { const m = makeMarker(s.label === 'ВЫЙТИ' ? 0xffffff : 0x29b6f6, .6); m.scale.y = .3; m.position.set(s.x, .4, s.z); grp.add(m); }
  return interiors[d.id] = { grp, X, Z, W, D, spots, door: d };
}
let fadeBusy = false;
function fade(fn) { if (fadeBusy) return; fadeBusy = true; $('#fade').style.opacity = 1; setTimeout(() => { fn(); $('#fade').style.opacity = 0; fadeBusy = false; }, 380); }
function enterInterior(d) {
  sfx('door');
  fade(() => {
    const I = interiors[d.id] || buildInterior(d);
    P.inside = I; P.x = I.X; P.z = I.Z + I.D / 2 - 2; P.y = 0; P.yaw = Math.PI; camYaw = Math.PI; camPitch = .2;
    scene.fog.near = 20; scene.fog.far = 60; scene.fog.color.setHex(0x111111); scene.background.setHex(0x111111);
    if (d.kind === 'mansion' && missionHook.enterMansion) missionHook.enterMansion();
  });
}
function leaveInterior() {
  const d = P.inside.door; sfx('door');
  fade(() => {
    P.inside = null; P.x = d.x + d.nx * 1.2; P.z = d.z + d.nz * 1.2; P.y = groundY(P.x, P.z); P.yaw = Math.atan2(d.nx, d.nz); camYaw = P.yaw;
    scene.fog.near = 90; scene.fog.far = 230; scene.fog.color.copy(SKY); scene.background.copy(SKY);
    if (d.kind === 'mansion' && missionHook.leaveMansion) missionHook.leaveMansion();
  });
}
let streamCd = 0;
function doStream() {
  if (streamCd > 0) return toast(`Чат устал. Следующий стрим через ${Math.ceil(streamCd)} с`, '', 1600);
  streamCd = 90; const v = irand(300, 1500); S.money += v; sfx('cash');
  toast(pick(['🔴 Стрим: «Мелстрой, спой!» — донат', '🔴 Стрим: казино-рулетка выдала', '🔴 Стрим: чат задонатил на Гелик', '🔴 Стрим: розыгрыш айфона… себе']) + ` <b>+${fmt(v)} ₽</b>`, 'good'); updHud(); save();
}
function doSleep() { fade(() => { S.hp = 100; S.day++; S.wanted = 0; save(); updHud(); toast('😴 Выспался. Здоровье полное, игра сохранена', 'good'); }); }

/* =================== SHOPS / MENUS =================== */
const menuEl = $('#menu'); let menuOpen = false;
function showMenu(title, sub, items) {
  menuOpen = true; input.fire = false;
  menuEl.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div>`;
  for (const it of items) {
    const b = document.createElement('button'); b.innerHTML = `<b>${it[0]}</b><span>${it[1] ?? ''}</span>`; if (it[3]) b.classList.add('dis');
    b.onclick = () => { sfx('click'); const r = it[2] && it[2](); if (r === 'keep') return; if (typeof r === 'string') { toast(r, 'bad', 1600); return; } closeMenu(); };
    menuEl.appendChild(b);
  }
  menuEl.style.display = 'block';
}
function closeMenu() { menuOpen = false; menuEl.style.display = 'none'; }
const buy = (price, fn) => () => { if (S.money < price) return 'Не хватает денег, шеф'; S.money -= price; sfx('cash'); fn(); updHud(); save(); return 'keep'; };
function openShop(kind) {
  if (kind === 'guns') {
    const items = [];
    for (const [id, W] of Object.entries(WEAPONS)) {
      if (W.melee) continue;
      if (!S.weapons[id]) items.push([`${W.icon} ${W.name}`, fmt(W.price) + ' ₽', buy(W.price, () => { S.weapons[id] = 1; S.ammo[id] = (S.ammo[id] || 0) + W.ammoPack; S.cur = id; toast(`Купил: <b>${W.name}</b>`, 'good'); openShop('guns'); })]);
      else items.push([`${W.icon} Патроны: ${W.name} (+${W.ammoPack})`, fmt(W.ammoPrice) + ' ₽', buy(W.ammoPrice, () => { S.ammo[id] += W.ammoPack; openShop('guns'); })]);
    }
    items.push(['🦺 Бронежилет', '1 500 ₽', buy(1500, () => { S.armor = 100; openShop('guns'); })]);
    items.push(['Уйти', '', () => { }]);
    showMenu('Пушки у Палыча', 'Палыч: «Лицензия? Какая лицензия? Ты ж Мелстрой»', items);
  } else if (kind === 'food') {
    showMenu('Шаурма у Ашота', 'Ашот: «Брат, для тебя — с двойным соусом»', [
      ['🌯 Шаурма', '100 ₽', buy(100, () => { S.hp = Math.min(100, S.hp + 40); toast('Ням. +40 HP', 'good', 1200); })],
      ['🌯🌯 Шаурма XXL', '180 ₽', buy(180, () => { S.hp = 100; toast('Ты съел шаурму размером с Гелик. HP полное', 'good', 1600); })],
      ['⚡ «Мелстрой Энерджи»', '80 ₽', buy(80, () => { S.energy = 60; toast('Бежишь быстрее 60 секунд', 'good', 1500); })],
      ['Уйти', '', () => { }]]);
  } else if (kind === 'cars') {
    const list = ['sedan', 'sport', 'gelik', 'gt'].map(t => {
      const T = CARS[t], price = T.price || 60000;
      return [`🚗 ${T.name}`, fmt(price) + ' ₽', buy(price, () => { S.cars.push(t); const c = spawnOwned(t, POI.cars.x + POI.cars.nx * 6, POI.cars.z + POI.cars.nz * 6); toast(`<b>${T.name}</b> ждёт у входа!`, 'good'); closeMenu(); })];
    });
    list.push(['Уйти', '', () => { }]);
    showMenu('Мелстрой Моторс', 'Менеджер: «Для вас скидка 0%, вы же богатый»', list);
  } else if (kind === 'clothes') {
    showMenu('Гуччи с рынка', 'Продавщица: «Оригинал, мамой клянусь»', [...OUTFITS.map(o => [(S.outfit === o.id ? '✅ ' : '👕 ') + o.name, o.price ? fmt(o.price) + ' ₽' : 'бесплатно', buy(o.price, () => { S.outfit = o.id; buildPlayerModel(); openShop('clothes'); })]), ['Уйти', '', () => { }]]);
  }
}
function spawnOwned(t, x, z, yaw = 0) {
  const c = makeCar(t); c.x = x; c.z = z; c.yaw = yaw; c.owned = true; c.y = groundY(x, z); cars.push(c); placeCar(c, 1); return c;
}
let paused = false;
function openPause() {
  if (!playing) return; paused = true;
  showMenu('Пауза', 'Grand of Melstroy 2 · v1.0', [
    ['▶ Продолжить', '', () => { paused = false; }],
    ['📻 Радио в машине: ' + (radioOn ? 'вкл' : 'выкл'), '', () => { radioOn = !radioOn; if (!radioOn) music.pause(); else if (P.car) music.play().catch(() => { }); paused = false; }],
    ['💾 Сохранить', '', () => { save(); toast('Сохранено', 'good'); paused = false; }],
    ['🎮 Управление', '', () => { toast('Слева — джойстик, справа — свайп камерой. В машине джойстик: вверх газ, вниз тормоз, влево-вправо руль. ПРЫЖОК в машине = ручник.', '', 6000); paused = false; }],
  ]);
}
let radioOn = true;
