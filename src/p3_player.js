
/* =================== STATE =================== */
const WEAPONS = {
  fist: { name: 'Кулаки', icon: '👊', dmg: 25, range: 2, rate: .42, melee: true },
  pistol: { name: 'Пистолет', icon: '🔫', dmg: 34, range: 45, rate: .3, snd: 'pistol', price: 500, ammoPrice: 100, ammoPack: 36 },
  uzi: { name: 'Узи', icon: '💥', dmg: 17, range: 38, rate: .085, snd: 'smg', price: 2500, ammoPrice: 300, ammoPack: 120 },
  shotgun: { name: 'Дробовик', icon: '🧨', dmg: 20, pellets: 6, range: 22, rate: .85, snd: 'shotgun', price: 4000, ammoPrice: 250, ammoPack: 24 },
};
const OUTFITS = [
  { id: 'gucci', name: 'Классика (чёрная)', shirt: 0x1c1c24, pants: 0x1c1c24, stripes: 0xff7043, price: 0 },
  { id: 'white', name: 'Белый костюм', shirt: 0xf5f5f5, pants: 0xf5f5f5, stripes: 0xd4af37, price: 300 },
  { id: 'red', name: 'Красный адидас', shirt: 0xc62828, pants: 0x111111, stripes: 0xffffff, price: 300 },
  { id: 'gold', name: 'Золотой на стрим', shirt: 0xd4af37, pants: 0x3e2723, stripes: 0x111111, price: 1500 },
  { id: 'pink', name: 'Розовый «для Ники»', shirt: 0xf48fb1, pants: 0xf48fb1, stripes: 0xffffff, price: 700 },
];
const DEF_SAVE = { money: 300, hp: 100, armor: 0, weapons: { fist: 1 }, ammo: { pistol: 0, uzi: 0, shotgun: 0 }, cur: 'fist', story: 0, cars: [], outfit: 'gucci', stash: {}, day: 0, wanted: 0, energy: 0 };
let S = JSON.parse(JSON.stringify(DEF_SAVE));
try { const s = JSON.parse(localStorage.getItem('gm2save') || 'null'); if (s) S = Object.assign(S, s); S.wanted = 0; } catch (e) { }
function save() { try { localStorage.setItem('gm2save', JSON.stringify(S)); } catch (e) { } }

/* =================== PLAYER =================== */
const P = { x: 0, z: 0, y: 0, vy: 0, yaw: 0, speed: 0, car: null, inside: null, hp: 100, dead: false, kind: 'player', aimT: 0, fireCd: 0, punchT: 0 };
let playerModel = null;
function buildPlayerModel() {
  const o = OUTFITS.find(o => o.id === S.outfit) || OUTFITS[0];
  if (playerModel) scene.remove(playerModel.root);
  playerModel = makeHuman({ eyes: true, skin: 0xf1c8a0, hair: 0x4e342e, shirt: o.shirt, pants: o.pants, stripes: o.stripes });
  scene.add(playerModel.root); P.h = playerModel;
}

/* =================== INPUT =================== */
const input = { mx: 0, mz: 0, fire: false, jump: false, act: false, keys: {} };
let camYaw = Math.PI, camPitch = .28, camDragT = 0;
const joyEl = $('#joy'), joyKnob = joyEl.firstElementChild;
let joyId = null, joyO = { x: 0, y: 0 }, lookId = null, lookLast = null;
const isBtn = e => e.target.closest && e.target.closest('.btn,#menu,#call,.scr');
addEventListener('pointerdown', e => {
  if (isBtn(e) || !playing) return;
  if (e.pointerType === 'mouse') { if (!document.pointerLockElement && !TEST) canvas.requestPointerLock?.(); else if (document.pointerLockElement) input.fire = true; return; }
  if (e.clientX < innerWidth * .45 && joyId === null) {
    joyId = e.pointerId; joyO = { x: e.clientX, y: e.clientY };
    joyEl.style.display = 'block'; joyEl.style.left = (e.clientX - 60) + 'px'; joyEl.style.top = (e.clientY - 60) + 'px';
  } else if (lookId === null) { lookId = e.pointerId; lookLast = { x: e.clientX, y: e.clientY }; }
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && document.pointerLockElement) { camYaw -= e.movementX * .0042; camPitch = clamp(camPitch + e.movementY * .003, -.25, 1.1); camDragT = 1.5; return; }
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const d = Math.hypot(dx, dy), m = 50;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    input.mx = dx / m; input.mz = dy / m; joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookId) {
    camYaw -= (e.clientX - lookLast.x) * .0075; camPitch = clamp(camPitch + (e.clientY - lookLast.y) * .005, -.25, 1.1);
    lookLast = { x: e.clientX, y: e.clientY }; camDragT = 1.5;
  }
});
const endPtr = e => {
  if (e.pointerType === 'mouse') { input.fire = false; }
  if (e.pointerId === joyId) { joyId = null; input.mx = input.mz = 0; joyEl.style.display = 'none'; joyKnob.style.transform = ''; }
  if (e.pointerId === lookId) lookId = null;
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
function holdBtn(id, on, off) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); on(); }); const f = () => { b.classList.remove('on'); off && off(); }; b.addEventListener('pointerup', f); b.addEventListener('pointerleave', f); b.addEventListener('pointercancel', f); }
holdBtn('#bFire', () => input.fire = true, () => input.fire = false);
holdBtn('#bJump', () => input.jump = true);
holdBtn('#bAct', () => input.act = true);
holdBtn('#bWep', () => cycleWeapon());
holdBtn('#bHorn', () => { sfx('horn'); hornT = .5; });
holdBtn('#bPause', () => openPause());
let hornT = 0;
addEventListener('keydown', e => {
  input.keys[e.code] = true;
  if (e.code === 'Space') input.jump = true;
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') input.act = true;
  if (e.code === 'KeyQ') cycleWeapon();
  if (e.code === 'KeyH') { sfx('horn'); hornT = .5; }
  if (e.code === 'KeyJ') input.fire = true;
  if (e.code === 'Escape' || e.code === 'KeyP') openPause();
});
addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'KeyJ') input.fire = false; });
function readMove() {
  let mx = input.mx, mz = input.mz; const k = input.keys;
  if (k.KeyW || k.ArrowUp) mz = -1; if (k.KeyS || k.ArrowDown) mz = 1; if (k.KeyA || k.ArrowLeft) mx = -1; if (k.KeyD || k.ArrowRight) mx = 1;
  return { mx, mz };
}
function cycleWeapon() {
  const own = Object.keys(WEAPONS).filter(w => S.weapons[w]);
  S.cur = own[(own.indexOf(S.cur) + 1) % own.length]; sfx('click'); updHud();
}

/* =================== PLAYER UPDATE (on foot) =================== */
const _f = new THREE.Vector3();
function updPlayerFoot(dt) {
  const { mx, mz } = readMove();
  const mag = Math.min(1, Math.hypot(mx, mz));
  const run = mag > .2;
  const sp = (S.energy > 0 ? 9.5 : 7.2) * mag;
  if (run) {
    const a = camYaw - Math.atan2(mx, -mz); // joystick relative to camera
    const dx = Math.sin(a) * sp * dt, dz = Math.cos(a) * sp * dt;
    P.x += dx; P.z += dz;
    if (P.aimT <= 0) P.yaw = P.yaw + angDiff(P.yaw, a) * Math.min(1, dt * 12);
  }
  P.speed = sp;
  const gy = P.inside ? 0 : groundY(P.x, P.z);
  if (input.jump && P.y <= gy + .01) { P.vy = 7.5; sfx('jump', .5); }
  input.jump = false;
  P.vy -= 22 * dt; P.y += P.vy * dt;
  if (P.y < gy) { P.y = gy; P.vy = 0; }
  if (P.y > gy + .01 && P.vy === 0) { P.y = Math.max(gy, P.y - dt * 4); }
  collideCircle(P, .4, P.y + .5);
  for (const c of cars) { if (c.dead && c.deadT > 30) continue; const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz), r = 1.9; if (d < r && d > 0) { P.x = c.x + dx / d * r; P.z = c.z + dz / d * r; } }
  if (!P.inside) { P.x = clamp(P.x, -LIMIT, LIMIT); P.z = clamp(P.z, -LIMIT, LIMIT); }
  P.aimT -= dt;
  animHuman(P.h, run ? sp : 0, dt, P.aimT > 0 && S.cur !== 'fist');
  if (P.punchT > 0) { P.punchT -= dt; P.h.armR.rotation.x = -Math.PI / 2 * Math.sin((1 - P.punchT / .25) * Math.PI); }
  P.h.root.position.set(P.x, P.y, P.z); P.h.root.rotation.y = P.yaw; P.h.root.visible = true;
}

/* =================== CAR PHYSICS =================== */
function driveCar(c, thr, steer, dt, brake = false) {
  const T = c.T;
  if (c.dead) { thr = 0; steer = 0; }
  if (brake) c.speed *= Math.pow(.15, dt);
  if (thr > 0) c.speed += (c.speed < 0 ? T.acc * 2 : T.acc) * thr * dt;
  else if (thr < 0) c.speed += (c.speed > 0 ? T.acc * 2.2 : T.acc * .6) * thr * dt;
  else c.speed *= Math.pow(.55, dt);
  c.speed = clamp(c.speed, -10, T.vmax * (c.hp < T.hp * .3 ? .6 : 1));
  c.steer = lerp(c.steer, steer, Math.min(1, dt * 8));
  const yr = c.steer * clamp(c.speed / 7, -1, 1) * (2.1 - Math.min(1, Math.abs(c.speed) / 50) * .9);
  c.yaw -= yr * dt;
  c.x += Math.sin(c.yaw) * c.speed * dt; c.z += Math.cos(c.yaw) * c.speed * dt;
  const ox = c.x, oz = c.z;
  if (collideCircle(c, 1.7, .5)) {
    if (Math.abs(c.speed) > 9) { sfx('crash', volAt(c.x, c.z) * Math.min(1, Math.abs(c.speed) / 30)); damageCar(c, Math.abs(c.speed) * .9, c.driver === 'player' ? 'player' : null); sparks(ox, 1, oz); }
    c.speed *= Math.abs(c.speed) > 9 ? -.25 : .7;
  }
  c.x = clamp(c.x, -LIMIT + 2, LIMIT - 2); c.z = clamp(c.z, -LIMIT + 2, LIMIT - 2);
}
function placeCar(c, dt) {
  const gy = groundY(c.x, c.z); c.y = lerp(c.y, gy, Math.min(1, dt * 10));
  c.g.visible = Math.abs(c.x - P.x) + Math.abs(c.z - P.z) < 200;
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.yaw;
  const roll = clamp(-c.steer * c.speed * .004, -.08, .08); c.body.rotation.z = roll;
  for (const w of c.wheels) w.rotation.x += c.speed * dt / .38;
  if (c.lights) { const on = Math.floor(performance.now() / 180) % 2; c.lights[0].visible = !!on; c.lights[1].visible = !on; }
}
function damageCar(c, d, by) {
  if (c.dead) return; c.hp -= d;
  if (c.hp <= 0 && !c.burnT) { c.burnT = 4.5; if (c.driver === 'player') toast('🔥 Тачка горит! <b>Вылезай!</b>', 'bad'); }
}
function explodeCar(c) {
  c.dead = true; c.deadT = 0; c.burnT = 0; c.speed = 0;
  c.bodyMat = burntMat; c.body.traverse(m => { if (m.isMesh && m.material !== glassMat) m.material = burntMat; });
  sfx('boom', volAt(c.x, c.z) + .2);
  for (let i = 0; i < 30; i++) particle(c.x, 1.5, c.z, rand(-9, 9), rand(4, 14), rand(-9, 9), pick([0xff6f00, 0xffd54a, 0xff3d00, 0x424242]), rand(.5, 1.4), rand(1, 2.5));
  shakeT = .6;
  // area damage
  for (const ch of chars) if (!ch.dead) { const d = Math.hypot(ch.x - c.x, ch.z - c.z); if (d < 8) hurtChar(ch, 120 * (1 - d / 8), 'boom', c.x, c.z); }
  const dp = Math.hypot(P.x - c.x, P.z - c.z);
  if (P.car === c) { exitCar(true); hurtPlayer(70); }
  else if (dp < 8) hurtPlayer(80 * (1 - dp / 8));
  for (const o of cars) if (o !== c && !o.dead) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < 7) damageCar(o, 60 * (1 - d / 7)); }
  if (c.lastHitBy === 'player') addWanted(1, true);
}
let shakeT = 0;
