
/* =================== STATE =================== */
const WEAPONS = {
  fist: { name: 'Кулаки', icon: '👊', dmg: 22, range: 1.9, rate: .38, melee: true },
  bat: { name: 'Бита', icon: '🏏', dmg: 45, range: 2.3, rate: .6, melee: true, price: 300 },
  pistol: { name: 'Пистолет', icon: '🔫', dmg: 34, range: 45, rate: .3, snd: 'pistol', price: 500, ammoPrice: 100, ammoPack: 36 },
  uzi: { name: 'Узи', icon: '💥', dmg: 17, range: 38, rate: .085, snd: 'smg', price: 2500, ammoPrice: 300, ammoPack: 120 },
  shotgun: { name: 'Дробовик', icon: '🧨', dmg: 20, pellets: 7, range: 22, rate: .85, snd: 'shotgun', price: 4000, ammoPrice: 250, ammoPack: 24 },
  snowball: { name: 'Снежки', icon: '❄️', dmg: 0, range: 30, rate: .55, throw: true },
  rpg: { name: 'РПГ', icon: '🚀', dmg: 200, range: 80, rate: 1.4, snd: 'rpg', price: 9000, ammoPrice: 900, ammoPack: 4, rocket: true },
  knife: { name: 'Нож', icon: '🔪', dmg: 40, range: 1.9, rate: .4, melee: true, price: 150 },
  revolver: { name: 'Наган', icon: '🤠', dmg: 72, range: 50, rate: .75, snd: 'revolver', price: 1800, ammoPrice: 150, ammoPack: 24 },
  ak: { name: 'Калаш', icon: '🪖', dmg: 26, range: 55, rate: .1, snd: 'ak', price: 7000, ammoPrice: 450, ammoPack: 150 },
  sniper: { name: 'Снайперка', icon: '🎯', dmg: 160, range: 140, rate: 1.5, snd: 'sniper', price: 9500, ammoPrice: 600, ammoPack: 20 },
  grenade: { name: 'Граната', icon: '💣', dmg: 0, range: 30, rate: 1, throw: true, proj: 'grenade', price: 1500, ammoPrice: 400, ammoPack: 5 },
  molotov: { name: 'Коктейль Молотова', icon: '🍾', dmg: 0, range: 26, rate: 1, throw: true, proj: 'molotov', price: 1000, ammoPrice: 300, ammoPack: 5 },
};
const OUTFITS = [
  { id: 'gucci', name: 'Классика (чёрная)', shirt: 0x1c1c24, pants: 0x1c1c24, stripes: 0xff7043, price: 0 },
  { id: 'white', name: 'Белый костюм', shirt: 0xf5f5f5, pants: 0xf5f5f5, stripes: 0xd4af37, price: 300 },
  { id: 'red', name: 'Красный адидас', shirt: 0xc62828, pants: 0x111111, stripes: 0xffffff, price: 300 },
  { id: 'gold', name: 'Золотой на стрим', shirt: 0xd4af37, pants: 0x3e2723, stripes: 0x111111, price: 1500 },
  { id: 'pink', name: 'Розовый «для Ники»', shirt: 0xf48fb1, pants: 0xf48fb1, stripes: 0xffffff, price: 700 },
  { id: 'camo', name: 'Камуфляж', shirt: 0x556b2f, pants: 0x4b5320, stripes: 0x222222, price: 900 },
];
const DEF_SAVE = { money: 300, hp: 100, armor: 0, weapons: { fist: 1 }, ammo: { pistol: 0, uzi: 0, shotgun: 0, rpg: 0, revolver: 0, ak: 0, sniper: 0, grenade: 0, molotov: 0 }, cur: 'fist', story: 0, cars: [], outfit: 'gucci', stash: {}, day: 0, wanted: 0, energy: 0, tod: 10 / 24, subs: 1200, stats: { kills: 0, crashes: 0, donates: 0, taxi: 0 } };
let S = JSON.parse(JSON.stringify(DEF_SAVE));
try { const s = JSON.parse(localStorage.getItem('gm2save') || 'null'); if (s) { S = Object.assign(S, s); S.ammo = Object.assign({ pistol: 0, uzi: 0, shotgun: 0, rpg: 0, revolver: 0, ak: 0, sniper: 0, grenade: 0, molotov: 0 }, s.ammo); S.stats = Object.assign(DEF_SAVE.stats, s.stats || {}); } S.wanted = 0; S.cars = [...new Set(S.cars)]; } catch (e) { }
TOD.t = S.tod || TOD.t;
function save() { S.tod = TOD.t; try { localStorage.setItem('gm2save', JSON.stringify(S)); } catch (e) { } }

/* =================== PLAYER =================== */
const P = { getupT: 0, x: 0, z: 0, y: 0, vy: 0, yaw: 0, speed: 0, car: null, inside: null, dead: false, kind: 'player', aimT: 0, fireCd: 0, downT: 0, h: null, air: false };
function buildPlayerModel() {
  const o = OUTFITS.find(o => o.id === S.outfit) || OUTFITS[0];
  if (P.h) removeHuman(P.h);
  P.h = makeHuman({ skin: 0xe8bf98, hair: 0x15110e, hairStyle: 'quiff', face: 8, chain: true, shirt: o.shirt, pants: o.pants, stripes: o.stripes, shoe: 0xf5f5f5 }); // v10.4: Mellstroy — black quiff, beard, gold chain
  P.h.root.position.set(P.x, P.y, P.z);
  humans.splice(humans.indexOf(P.h), 1); humans.unshift(P.h); // drawn first: never dropped when the instance buffers fill up
}
function knockPlayer(vx, vy, vz) {
  if (P.car || P.inside || P.dead) return;
  startRagdoll(P.h, vx, vy, vz, rand(-2, 2)); P.downT = 2.4; sfx('thud', .8);
}

/* =================== INPUT =================== */
const input = { mx: 0, mz: 0, fire: false, jump: false, act: false, keys: {}, gas: false, brk: false, sl: false, sr: false, nitro: false, hand: false };
const SET = Object.assign({ carCtrl: isMobile ? 'buttons' : 'joy', sens: 1, vol: .8 }, JSON.parse(localStorage.getItem('gm2set') || '{}'));
function saveSet() { localStorage.setItem('gm2set', JSON.stringify(SET)); document.body.classList.toggle('joycar', SET.carCtrl !== 'buttons'); if (master) master.gain.value = .7 * SET.vol; }
document.body.classList.toggle('joycar', SET.carCtrl !== 'buttons');
if (!isMobile) { document.body.classList.add('pc', 'unlocked'); document.addEventListener('pointerlockchange', () => document.body.classList.toggle('unlocked', !document.pointerLockElement)); }
let camYaw = Math.PI, camPitch = .26, camDragT = 0, camDist = 0;
const joyEl = $('#joy'), joyKnob = joyEl.firstElementChild;
let joyId = null, joyO = { x: 0, y: 0 }, lookId = null, lookLast = null;
const isBtn = e => e.target.closest && e.target.closest('.btn,#menu,#call,.scr');
addEventListener('pointerdown', e => {
  if (isBtn(e) || !playing) return;
  if (e.pointerType === 'mouse') { if (!document.pointerLockElement && !TEST) canvas.requestPointerLock?.(); else if (document.pointerLockElement) { if (e.button === 2) input.aim = true; else input.fire = true; } return; }
  if (e.clientX < innerWidth * .45 && (joyId === null || performance.now() - joyMoved > 400) && !(P.car && SET.carCtrl === "buttons")) {
    joyId = e.pointerId; joyO = { x: e.clientX, y: e.clientY }; joyMoved = performance.now();
    joyEl.style.display = 'block'; joyEl.style.left = (e.clientX - 60) + 'px'; joyEl.style.top = (e.clientY - 60) + 'px';
  } else { lookId = e.pointerId; lookLast = { x: e.clientX, y: e.clientY }; lookSeen = performance.now(); } // v10.3: a new finger always takes over the look (a lost 'up' used to freeze the camera)
});
let lookSeen = 0, joyMoved = 0;
const resetTouch = () => { if (joyId !== null) { joyId = null; input.mx = input.mz = 0; joyEl.style.display = 'none'; joyKnob.style.transform = ''; } lookId = null; };
addEventListener('touchend', e => { if (!e.touches.length) resetTouch(); }, { passive: true });
addEventListener('touchcancel', e => { if (!e.touches.length) resetTouch(); }, { passive: true });
addEventListener('blur', resetTouch); document.addEventListener('visibilitychange', resetTouch);
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && document.pointerLockElement) { const k = (SET.sens || 1) * (P.aimT > 0 ? .6 : 1); camYaw -= e.movementX * .0036 * k; camPitch = clamp(camPitch + e.movementY * .0026 * k, -.35, 1.1); camDragT = 1.5; return; }
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const d = Math.hypot(dx, dy), m = 50;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    input.mx = dx / m; input.mz = dy / m; joyKnob.style.transform = `translate(${dx}px,${dy}px)`; joyMoved = performance.now();
  } else if (e.pointerId === lookId) {
    camYaw -= (e.clientX - lookLast.x) * .0075 * SET.sens; camPitch = clamp(camPitch + (e.clientY - lookLast.y) * .005 * SET.sens, -.35, 1.1);
    lookLast = { x: e.clientX, y: e.clientY }; camDragT = 1.5; lookSeen = performance.now();
  }
});
const endPtr = e => {
  if (e.pointerType === 'mouse') { if (e.button === 2) input.aim = false; else input.fire = false; }
  if (e.pointerId === joyId) { joyId = null; input.mx = input.mz = 0; joyEl.style.display = 'none'; joyKnob.style.transform = ''; }
  if (e.pointerId === lookId) lookId = null;
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
function holdBtn(id, on, off) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); on(); }); const f = () => { b.classList.remove('on'); off && off(); }; b.addEventListener('pointerup', f); b.addEventListener('pointerleave', f); b.addEventListener('pointercancel', f); }
let hornT = 0;
holdBtn('#bFire', () => input.fire = true, () => input.fire = false);
holdBtn('#bJump', () => input.jump = true);
holdBtn('#bGas', () => input.gas = true, () => input.gas = false);
holdBtn('#bBrake', () => input.brk = true, () => input.brk = false);
holdBtn('#bLeft', () => input.sl = true, () => input.sl = false);
holdBtn('#bRight', () => input.sr = true, () => input.sr = false);
holdBtn('#bNitro', () => input.nitro = true, () => input.nitro = false);
holdBtn('#bHand', () => input.hand = true, () => input.hand = false);
holdBtn('#bAct', () => input.act = true);
holdBtn('#bWep', () => openWheel());
holdBtn('#bHorn', () => { sfx('horn'); hornT = .6; });
holdBtn('#bPause', () => openPause());
holdBtn('#bJob', () => jobButton());
addEventListener('keydown', e => {
  input.keys[e.code] = true;
  if (e.code === 'Space') input.jump = true;
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') input.act = true;
  if (e.code === 'KeyQ') cycleWeapon();
  if (e.code === 'KeyH') { sfx('horn'); hornT = .6; }
  if (e.code === 'KeyJ') input.fire = true;
  if (e.code === 'KeyT') jobButton();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (typeof bigEl !== 'undefined' && bigEl.style.display === 'flex') closeBigMap(); else if (pzEl.style.display === 'block') closePause(); else openPause(); }
  if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); if (bigEl.style.display === 'flex') closeBigMap(); else openBigMap(); }
  if (e.code === 'KeyG' && !P.car && !P.inside && !P.dead && P.downT <= 0) { knockPlayer(Math.sin(P.yaw) * 3, 2, Math.cos(P.yaw) * 3); } // ragdoll on demand
  if (/^Digit[1-9]$/.test(e.code)) { const own = Object.keys(WEAPONS).filter(w => S.weapons[w]); const w = own[+e.code.slice(5) - 1]; if (w) { S.cur = w; sfx('click'); updHud(); } }
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (playing && document.pointerLockElement) cycleWeapon(e.deltaY < 0 ? -1 : 1); }, { passive: true });
addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'KeyJ') input.fire = false; });
function readMove() {
  let mx = input.mx, mz = input.mz; const k = input.keys;
  if (k.KeyW || k.ArrowUp) mz = -1; if (k.KeyS || k.ArrowDown) mz = 1; if (k.KeyA || k.ArrowLeft) mx = -1; if (k.KeyD || k.ArrowRight) mx = 1;
  return { mx, mz };
}
function cycleWeapon(dir = 1) {
  const own = Object.keys(WEAPONS).filter(w => S.weapons[w]);
  S.cur = own[(own.indexOf(S.cur) + dir + own.length) % own.length]; sfx('click'); updHud();
}

/* =================== PLAYER ON FOOT =================== */
function updPlayerFoot(dt) {
  const h = P.h;
  if (P.downT > 0 || (h.rd && h.rd.on)) { // ragdolled
    P.downT -= dt; stepRagdoll(h, dt); const pv = h.rd.pts[3].p; P.x = pv.x; P.z = pv.z; P.y = groundY(P.x, P.z);
    if (P.downT <= 0 && (h.rd.rest > .2 || P.downT < -2.5)) { h.rd = null; h.anim.mode = 'getup'; h.anim.t = 0; P.getupT = .7; P.downT = 0; P.yaw = camYaw; }
    else if (P.downT <= 0) { h.root.position.set(P.x, P.y, P.z); return; }
    h.root.position.set(P.x, P.y, P.z); return;
  }
  const { mx, mz } = readMove();
  const mag = Math.min(1, Math.hypot(mx, mz));
  const sprint = input.keys.ShiftLeft || input.keys.ShiftRight || input.sprint;
  const kb = input.keys.KeyW || input.keys.KeyA || input.keys.KeyS || input.keys.KeyD || input.keys.ArrowUp || input.keys.ArrowDown || input.keys.ArrowLeft || input.keys.ArrowRight;
  let sp = (S.energy > 0 ? 9.8 : 7.4) * mag; if (mag < .55) sp = mag * 3.2;
  if (kb && !sprint) sp = Math.min(sp, 4.6); // PC: walk/jog by default, Shift = run
  if (sprint && mag > .3) sp = (S.energy > 0 ? 11 : 9) * mag;
  if (P.getupT > 0) { P.getupT -= dt; sp = 0; if (P.getupT <= 0) h.anim.mode = 'idle'; }
  if (P.drunkT > 0) { P.drunkT -= dt; sp *= .8; }
  if (CS.on && !P.auto) sp = 0; // v10.5: no walking away from a cutscene (the camera stayed behind)
  if (P.auto) { // v10: scripted walk (doors, GTA-SA style): controls are ignored meanwhile
    const A2 = P.auto, dx = A2.x - P.x, dz = A2.z - P.z, dd = Math.hypot(dx, dz); A2.t -= dt; input.fire = false; P.jumpBuf = 0; input.jump = false;
    sp = dd > .12 ? Math.min(A2.sp, dd / Math.max(dt, .001)) : 0;
    if (sp > .1) { const a = Math.atan2(dx, dz); P.x += Math.sin(a) * sp * dt; P.z += Math.cos(a) * sp * dt; P.yaw += angDiff(P.yaw, a) * Math.min(1, dt * 10); }
    if (A2.cam != null) camYaw += angDiff(camYaw, A2.cam) * Math.min(1, dt * 4);
    if (A2.t <= 0) { P.auto = null; if (A2.done) A2.done(); }
  } else if (sp > .1) {
    const a = camYaw - Math.atan2(mx, -mz) + (P.drunkT > 0 ? Math.sin(GT.t * 1.4) * .55 : 0);
    P.x += Math.sin(a) * sp * dt; P.z += Math.cos(a) * sp * dt;
    if (P.aimT <= 0) P.yaw += angDiff(P.yaw, a) * Math.min(1, dt * 12);
  }
  if (input.aim && !P.car) { P.aimT = Math.max(P.aimT, .2); P.yaw = camYaw; }
  P.speed = sp;
  const gy = P.inside ? 0 : groundY(P.x, P.z);
  if (input.jump) { P.jumpBuf = .22; input.jump = false; }
  P.jumpBuf = (P.jumpBuf || 0) - dt; P.coyote = P.air ? (P.coyote || 0) - dt : .12;
  if (P.jumpBuf > 0 && (!P.air || P.coyote > 0) && !(P.getupT > 0) && P.vy <= .5) { P.vy = 7.5; P.air = true; P.coyote = 0; P.jumpBuf = 0; sfx('jump', .5); }
  P.vy -= 22 * dt; P.y += P.vy * dt;
  if (P.y <= gy) { if (P.air && P.vy < -14) { hurtPlayer((-P.vy - 14) * 4); if (P.vy < -16) knockPlayer(Math.sin(P.yaw) * 2, 1, Math.cos(P.yaw) * 2); } P.y = gy; P.vy = 0; P.air = false; }
  else if (P.y > gy + .35 && !P.air) P.air = true;
  if (!P.air && P.y > gy) P.y = gy;
  collideCircle(P, .38, P.y + .5);
  for (const c of cars) { if (Math.abs(c.y - P.y) > 1.8) continue; const [lx, lz] = toLocal(c, P.x, P.z); const hw = c.T.W / 2 + .38, hl = c.T.L / 2 + .38; if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
    { const rx = P.x - c.x, rz = P.z - c.z, vpx = c.vx + c.w * rz, vpz = c.vz - c.w * rx, csp = Math.hypot(vpx, vpz);
      if (csp > 4.5 && !c.dead) { hurtPlayer(csp * (csp > 12 ? 3.2 : 1.6)); knockPlayer(vpx * 1.1, 2.5 + csp * .22, vpz * 1.1); c.vx *= .9; c.vz *= .9; sfx('thud', 1); shakeT = .4; if (c.driver === 'npc' && c.dh) bubble(c, pick(['Ой! Мелстрой!', 'Куда прёшь?!', 'Я не видел!']), 1.6); return; } } if (hw - Math.abs(lx) < hl - Math.abs(lz)) { const [wx, wz] = toWorld(c, Math.sign(lx) * hw, lz); P.x = wx; P.z = wz; } else { const [wx, wz] = toWorld(c, lx, Math.sign(lz) * hl); P.x = wx; P.z = wz; } } }
  if (!P.inside) { P.x = clamp(P.x, -LIMIT, LIMIT); P.z = clamp(P.z, -LIMIT, LIMIT); footVsProps(); }
  P.aimT -= dt;
  const A = h.anim; A.speed = P.air ? 0 : sp; A.mode = P.air ? 'air' : P.getupT > 0 ? 'getup' : A.throwT > 0 ? 'throw' : 'idle'; if (A.throwT > 0) A.throwT -= dt; A.weapon = S.cur; A.aim = P.aimT > 0 ? 1 : 0; A.pitch = clamp(-(camPitch - .26) * .8, -.6, .6);
  animate(h, dt);
  if (!P.inside && !P.air) footprints(h, P.x, P.z, P.yaw, sp);
  h.root.position.set(P.x, P.y, P.z); h.root.rotation.y = P.yaw; h.visible = true; h.carMat = null;
  if (h.rd && !(P.downT > 0) && !h.rd.on) h.rd = null; // a stale ragdoll must never draw the body somewhere else
}
