/* =================== v11.4: HOLD-UPS INSIDE SHOPS AND FLATS ===================
   Point a gun at a clerk or a resident and they react: most raise their hands, some pull a gun of their own.
   Hands up: residents throw their wallet money at you; clerks turn to the till, scoop the cash and toss the
   bundles over the counter (with animations and flying banknotes). */
const HU_LINES = { up: ['Не стреляй!!!', 'Всё отдам, всё!', 'Мелстрой, не надо!', 'Руки, руки подняты!', 'У меня дети!'],
  till: ['Сейчас, сейчас, открываю кассу…', 'Вот, всё что есть!', 'Забирай и уходи!'], empty: ['Касса пустая, клянусь!', 'Сегодня уже грабили!'],
  wallet: ['Вот кошелёк, держи!', 'Это всё, что есть!', 'Забирай, только не стреляй!'], gun: ['Ах ты так?!', 'Это МОЯ квартира!', 'У меня тоже есть ствол!', 'Получай, блогер!', 'Сейчас я тебе устрою стрим!'] };
const FLY = [];
const flyGeo = new THREE.BoxGeometry(.16, .05, .08), flyMat = new THREE.MeshLambertMaterial({ color: 0x66bb6a, emissive: 0x1b5e20 });
function npcPos(n) { return n.root.position; }
function faceP(n) { const p = npcPos(n); n.root.rotation.y = Math.atan2(P.x - p.x, P.z - p.z); }
function throwBundle(n, v) {
  const p = npcPos(n), m = new THREE.Mesh(flyGeo, flyMat); m.position.set(p.x, 1.5, p.z); scene.add(m);
  const tx = P.x + rand(-.6, .6), tz = P.z + rand(-.6, .6), T = .7;
  FLY.push({ m, x0: p.x, z0: p.z, tx, tz, t: 0, T, v }); n.anim.throwT = .45; n.mode2 = 'throw'; setTimeout(() => { if (n.mode2 === 'throw') n.mode2 = 'handsup'; }, 450);
}
function updFly(dt) {
  for (let i = FLY.length - 1; i >= 0; i--) { const f = FLY[i]; f.t += dt; const k = Math.min(1, f.t / f.T);
    f.m.position.set(lerp(f.x0, f.tx, k), 1.5 + Math.sin(k * Math.PI) * 1.2 - k * 1.4, lerp(f.z0, f.tz, k)); f.m.rotation.set(f.t * 9, f.t * 7, 0);
    if (k >= 1) { scene.remove(f.m); FLY.splice(i, 1); S.money += f.v; updHud(); sfx('cash', .7); toast(`💵 +${fmt(f.v)} ₽`, 'good', 900); } }
}
function holdupReact(I, n) {
  const d = I.door, kind = d.kind, isClerk = kind === 'shop' && n === I.npcs[0];
  const gunChance = kind === 'police' ? 1 : kind === 'shop' && d.shop === 'guns' ? .85 : kind === 'hospital' ? .05 : isClerk ? .28 : .3;
  n.react = Math.random() < gunChance ? 'gun' : 'up'; n.cow = false; faceP(n);
  if (n.react === 'gun') {
    n.anim.weapon = d.shop === 'guns' ? pick(['shotgun', 'pistol']) : 'pistol'; n.shootT = rand(.9, 1.4); n.mode2 = 'idle';
    bubble({ x: npcPos(n).x, y: 0, z: npcPos(n).z, h: n }, pick(HU_LINES.gun), 2); sfx('scream', .3);
    chatMsg(pick(['ОН ДОСТАЛ СТВОЛ!!!', 'беги мелстрой', 'вот это поворот 😳', 'жилец с пушкой ахаха']), 'hot');
    addWanted(kind === 'police' ? 2 : 1); return;
  }
  n.mode2 = 'handsup'; bubble({ x: npcPos(n).x, y: 0, z: npcPos(n).z, h: n }, pick(HU_LINES.up), 1.8); hype(3, 'kill');
  for (const o of I.npcs) if (o !== n && !o.react && !o.deadI) o.cow = true;
  if (isClerk) {
    if (d.robDay === S.day) { setTimeout(() => !n.deadI && bubble({ x: npcPos(n).x, y: 0, z: npcPos(n).z, h: n }, pick(HU_LINES.empty), 2), 1300); return; }
    const total = Math.round((ROB_CASH[d.shop] || 1500) * rand(.8, 1.3) / 10) * 10, parts = irand(3, 5), alarm = Math.random() < .45;
    d.robDay = S.day; n.holdup = { phase: 'up', t: 0, total, parts, left: parts, alarm };
  } else {
    d.walletDay = d.walletDay || {}; const key = I.npcs.indexOf(n); if (d.walletDay[key] === S.day) return;
    d.walletDay[key] = S.day; n.holdup = { phase: 'wallet', t: 0, total: irand(150, 900) };
    if (Math.random() < .35) setTimeout(() => { toast('😨 Соседи услышали шум и звонят в полицию', 'bad', 1800); addWanted(1); }, 2500);
  }
}
function updHoldups(dt) {
  updFly(dt);
  const I = P.inside; if (!I || P.dead) return;
  const W = WEAPONS[S.cur], armed = W && !W.throw && S.cur !== 'fist' && S.cur !== 'snowball', fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  for (const n of I.npcs) {
    if (n.deadI) { n.mode2 = null; continue; }
    if (n.anim.throwT > 0) n.anim.throwT = Math.max(0, n.anim.throwT - dt);
    if (n.ihp === undefined) n.ihp = 60;
    const p = npcPos(n), dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz);
    // being aimed at
    if (!n.react && armed && d < 10) { const a = Math.abs(angDiff(Math.atan2(fx, fz), Math.atan2(dx, dz))); if (a < .38 || (P.aimT > 0 && a < .7)) { n.aimT = (n.aimT || 0) + dt; if (n.aimT > .35) holdupReact(I, n); } else n.aimT = 0; }
    if (n.react === 'gun') { // shoots back
      faceP(n); n.anim.aim = 1; n.shootT -= dt;
      if (n.shootT <= 0) { n.shootT = rand(.75, 1.25); const mz = V3(p.x + Math.sin(n.root.rotation.y) * .6, 1.35, p.z + Math.cos(n.root.rotation.y) * .6);
        sfx(n.anim.weapon === 'shotgun' ? 'shotgun' : 'pistol', .9); const hit = Math.random() < (d < 5 ? .6 : .42);
        tracer(mz, V3(P.x + (hit ? 0 : rand(-1, 1)), 1.2, P.z + (hit ? 0 : rand(-1, 1)))); if (hit) hurtPlayer(n.anim.weapon === 'shotgun' ? irand(14, 22) : irand(8, 14));
        if (Math.random() < .25) bubble({ x: p.x, y: 0, z: p.z, h: n }, pick(HU_LINES.gun), 1.4); }
      continue;
    }
    const h = n.holdup; if (!h) continue; h.t += dt;
    if (h.phase === 'up' && h.t > 1.2) { h.phase = 'till'; h.t = 0; n.mode2 = 'reach'; n.root.rotation.y = Math.PI; bubble({ x: p.x, y: 0, z: p.z, h: n }, pick(HU_LINES.till), 2); sfx('cash', .4); }
    else if (h.phase === 'till') { if (Math.random() < dt * 3) sfx('cash', .25); if (h.t > 2.6) { h.phase = 'toss'; h.t = 0; faceP(n); n.mode2 = 'handsup'; if (h.alarm) { toast('🚨 Продавец успел нажать тревожную кнопку!', 'bad', 1800); addWanted(1); } } }
    else if (h.phase === 'toss' && h.t > .55) { h.t = 0; faceP(n); const v = h.left === 1 ? h.total - Math.floor(h.total / h.parts) * (h.parts - 1) : Math.floor(h.total / h.parts); throwBundle(n, v);
      if (--h.left <= 0) { h.phase = 'done'; addWanted(1); S.stats.robs = (S.stats.robs || 0) + 1; hype(12, 'kill'); chatMsg(pick(['ЛЕГЕНДА', 'касса пустая 💸', 'ограбление века', 'GTA IRL']), 'hot'); setTimeout(() => toast(`💰 Касса пуста: <b>${fmt(h.total)} ₽</b> · уходи!`, 'good', 2200), 800); } }
    else if (h.phase === 'wallet' && h.t > 1) { h.phase = 'toss1'; h.t = 0; bubble({ x: p.x, y: 0, z: p.z, h: n }, pick(HU_LINES.wallet), 1.8); throwBundle(n, h.total); }
    else if (h.phase === 'toss1' && h.t > 1.5) { h.phase = 'done'; }
  }
}
// interior NPCs reset when Мелстрой comes back in later (the cash stays taken for the day)
{ const _ei = typeof enterInterior === 'function' ? enterInterior : null; if (_ei) enterInterior = function () { const r = _ei.apply(this, arguments); const I = P.inside || (arguments[0] && interiors[arguments[0].id]);
  if (I) for (const n of I.npcs) if (!n.deadI) { n.react = null; n.holdup = null; n.mode2 = null; n.aimT = 0; n.anim.weapon = null; n.anim.aim = 0; n.cow = false; } return r; }; }
