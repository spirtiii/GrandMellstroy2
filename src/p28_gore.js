/* =================== v11.3: GORE, INDOOR SHOOTING, MORE ROBBERIES, CHAINSAW ===================
   Heavy hits tear limbs and heads off: the pieces fly, bounce and bleed, stumps spurt.
   Guns work inside shops and flats; clerks and residents can be killed (and the till taken).
   New robberies: the МЕЛ-ОЙЛ gas station, ATMs, passers-by at gunpoint. */
// ---------- limbs ----------
function limbOf(pt) {
  if (pt.lim !== undefined) return pt.lim; const s = pt.seg || '', n = pt.name; let l = null;
  if (pt.head || s === 'hair' || s === 'hairB' || s === 'head' || n === 'neck') l = 'head';
  else { const m = /^(ua|fa|hand)([LR])$/.exec(s) || /^(ua|fa|hand)([LR])$/.exec(n); if (m) l = 'arm' + m[2]; else { const k = /^(th|sh|shoe)([LR])$/.exec(s); if (k) l = 'leg' + k[2]; } }
  return pt.lim = l;
}
const GIBS = [], SPURTS = [], gibBox = new THREE.BoxGeometry(1, 1, 1), gibMats = new Map();
const gibMat = (c) => { const k = c.getHex(); if (!gibMats.has(k)) gibMats.set(k, new THREE.MeshLambertMaterial({ color: k })); return gibMats.get(k); };
const stumpMat = new THREE.MeshLambertMaterial({ color: 0x7a0000, emissive: 0x220000 });
const ORDER = { head: ['neck', 'head'], arm: ['ua', 'fa', 'hand'], leg: ['th', 'sh', 'shoe'] };
function humanPos(h) { return h.rd && h.rd.on ? h.rd.pts[3].p : h.root.position; }
function floorAt(x, z) { return P.inside && Math.abs(x - P.inside.X) < 40 ? 0 : groundY(x, z); }
function detachLimb(h, L, vx = 0, vz = 0, force = 1) {
  if (!h || (h.lost && h.lost[L]) || h === P.h) return false;
  const parts = h.parts.filter(pt => limbOf(pt) === L && !pt.w); if (!parts.length) return false;
  (h.lost || (h.lost = {}))[L] = true;
  // build the flying piece from the real parts (colours and sizes), stacked along the limb
  const g = new THREE.Group(), kind = L.replace(/[LR]$/, ''); let y = 0;
  for (const pt of parts) {
    const m = new THREE.Mesh(gibBox, gibMat(pt.c)); m.scale.set(...pt.size);
    if (kind === 'head') m.position.set(pt.off[0], pt.name === 'neck' ? -.12 : pt.off[1] - .1, pt.off[2]);
    else { const step = ORDER[kind].findIndex(p => (pt.seg || pt.name).startsWith(p)); y = -Math.max(0, step) * (kind === 'leg' ? .44 : .3); m.position.set(0, y + (pt.off ? pt.off[1] * .2 : 0), pt.name.startsWith('shoe') ? .05 : 0); }
    g.add(m);
  }
  const cap = new THREE.Mesh(gibBox, stumpMat); cap.scale.set(.13, .05, .13); cap.position.set(0, kind === 'head' ? -.18 : .14, 0); g.add(cap);
  const hp = humanPos(h), y0 = (h.rd && h.rd.on ? .3 : 0) + (kind === 'head' ? 1.65 : kind === 'arm' ? 1.3 : .6);
  const sx = L.endsWith('L') ? -1 : 1, c = Math.cos(h.root.rotation.y), s = Math.sin(h.root.rotation.y);
  g.position.set(hp.x + (kind === 'head' ? 0 : sx * .25 * c), (h.rd && h.rd.on ? hp.y : h.root.position.y) + y0, hp.z - (kind === 'head' ? 0 : sx * .25 * s));
  scene.add(g); if (P.inside && P.inside.grp) {} // interiors share the world scene
  const sp = 3 + 4 * force;
  GIBS.push({ g, v: V3(vx * 1.5 + rand(-sp, sp) * .5, rand(3, 6) * force, vz * 1.5 + rand(-sp, sp) * .5), w: V3(rand(-12, 12), rand(-12, 12), rand(-12, 12)), t: 0, rest: false, drip: 0 });
  if (GIBS.length > 36) { const o = GIBS.shift(); scene.remove(o.g); }
  SPURTS.push({ h, L, t: 0, dur: kind === 'head' ? 3.5 : 2.4 });
  blood(g.position.x, g.position.y, g.position.z, 26, vx * .3, vz * .3); sfx('crack', volAt(g.position.x, g.position.z));
  if (Math.hypot(g.position.x - P.x, g.position.z - P.z) < 6) screenBlood(kind === 'head' ? 1 : .7);
  return true;
}
function goreBurst(h, n, vx, vz, force, prefer) {
  const all = ['head', 'armL', 'armR', 'legL', 'legR'].filter(l => !(h.lost && h.lost[l]));
  if (prefer && all.includes(prefer)) { detachLimb(h, prefer, vx, vz, force); n--; }
  for (let i = 0; i < n; i++) { const left = all.filter(l => !(h.lost && h.lost[l])); if (!left.length) break; detachLimb(h, pick(left), vx, vz, force); }
}
// screen blood when it happens right next to the camera
const sbEl = (() => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:15;opacity:0;transition:opacity 1.4s;background:radial-gradient(ellipse at 30% 40%,rgba(140,0,0,.55),transparent 30%),radial-gradient(ellipse at 75% 65%,rgba(120,0,0,.5),transparent 26%),radial-gradient(ellipse at center,transparent 55%,rgba(90,0,0,.6))'; document.body.appendChild(e); return e; })();
function screenBlood(k) { sbEl.style.transition = 'none'; sbEl.style.opacity = k; requestAnimationFrame(() => { sbEl.style.transition = 'opacity 1.6s'; sbEl.style.opacity = 0; }); }
function updGore(dt) {
  for (const o of GIBS) {
    o.t += dt; if (o.rest) continue; const g = o.g;
    o.v.y -= 20 * dt; g.position.addScaledVector(o.v, dt); g.rotation.x += o.w.x * dt; g.rotation.y += o.w.y * dt; g.rotation.z += o.w.z * dt;
    const fy = floorAt(g.position.x, g.position.z) + .08;
    if (g.position.y < fy) { g.position.y = fy; if (Math.abs(o.v.y) > 2) { bloodD.add(g.position.x, fy - .05, g.position.z, 0, 1, 0, rand(.4, .8)); o.v.y *= -.32; o.v.x *= .6; o.v.z *= .6; o.w.multiplyScalar(.5); sfx('thud', volAt(g.position.x, g.position.z) * .4); } else { o.v.set(0, 0, 0); o.rest = true; g.rotation.x = Math.round(g.rotation.x / (Math.PI / 2)) * Math.PI / 2; g.rotation.z = Math.round(g.rotation.z / (Math.PI / 2)) * Math.PI / 2; bloodPool(g.position.x, g.position.z, rand(.7, 1.2)); } }
    if ((o.drip -= dt) < 0) { o.drip = .05; chunk(g.position.x, g.position.y, g.position.z, rand(-.5, .5), rand(-.5, .5), rand(-.5, .5), 0x8b0000, .07, .5); }
  }
  for (let i = SPURTS.length - 1; i >= 0; i--) {
    const s = SPURTS[i]; s.t += dt; if (s.t > s.dur || !s.h.visible) { SPURTS.splice(i, 1); continue; }
    const p = s.h.stump && s.h.stump[s.L] ? s.h.stump[s.L] : (() => { const hp = humanPos(s.h); return V3(hp.x, hp.y + 1.2, hp.z); })();
    const k = 1 - s.t / s.dur, pulse = Math.sin(s.t * 14) > 0 ? 1 : .3;
    for (let j = 0; j < 2; j++) chunk(p.x, p.y, p.z, rand(-1.5, 1.5), rand(2, 5) * k * pulse, rand(-1.5, 1.5), 0xa00000, .09, .9);
    if (Math.random() < dt * 3) bloodD.add(p.x + rand(-.6, .6), floorAt(p.x, p.z) + .03, p.z + rand(-.6, .6), 0, 1, 0, rand(.3, .6));
  }
}
// heavy hits rip things off; shooting or cutting a corpse keeps taking it apart
{ const _hc = hurtChar; hurtChar = function (c, dmg, src, sx, sz, vx = 0, vy = 0, vz = 0) {
  const was = c.dead; _hc.apply(this, arguments); if (!c.dead || !c.h) return;
  const heavy = src === 'shotgun' || src === 'boom' || dmg >= 70 || (src === 'car' && Math.abs(vx) + Math.abs(vz) > 14);
  c.goreD = (c.goreD || 0) + dmg;
  if (!was) {
    if (src === 'boom') goreBurst(c.h, irand(2, 4), vx, vz, 1.6);
    else if (src === 'saw') goreBurst(c.h, irand(1, 2), vx, vz, .8, pick(['head', 'armR', 'armL']));
    else if (heavy && Math.random() < (src === 'shotgun' ? .7 : .6)) goreBurst(c.h, src === 'car' ? irand(1, 2) : 1, vx, vz, 1, dmg >= 120 ? 'head' : null);
    else if (src === 'knife' && Math.random() < .3) goreBurst(c.h, 1, vx, vz, .5, 'head');
  } else if (c.goreD > (src === 'saw' ? 25 : 55)) { c.goreD = 0; goreBurst(c.h, 1, vx, vz, .9); blood(c.x, c.y + .3, c.z, 18); }
}; }
// ---------- chainsaw ----------
WEAPONS.saw = { name: 'Бензопила', icon: '🪚', dmg: 95, range: 2.2, rate: .32, melee: true, price: 6500 };
WDRAW.saw = .3; BEHIND.saw = BEHIND.bat; CARRY.saw = CARRY.bat;
{ const gs = SHOPK.find(k => k.gun && k.gun.stock && k.gun.stock.includes('shotgun')); if (gs) gs.gun.stock.push('saw'); }
function sawSound(v = .6) { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(140, t + .15); o.frequency.linearRampToValueAtTime(80, t + .4); o2.type = 'square'; o2.frequency.value = 31;
  f.type = 'lowpass'; f.frequency.value = 1800; g.gain.setValueAtTime(v * .5, t); g.gain.exponentialRampToValueAtTime(.001, t + .45);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(t); o2.start(t); o.stop(t + .46); o2.stop(t + .46); }
// ---------- shooting indoors ----------
function indoorCombat(dt) {
  const I = P.inside; if (!I || P.dead) return; const W = WEAPONS[S.cur];
  for (const n of I.npcs) { if (n.ihp === undefined) n.ihp = 60; }
  P.fireCd -= dt; if (input.fire && S.cur !== 'fist') P.aimT = Math.max(P.aimT, .6);
  if (!input.fire || P.fireCd > 0) return;
  if (W.throw) { toast('Только не в помещении!', 'bad', 1000); P.fireCd = 1; return; }
  if (!W.melee && (S.ammo[S.cur] || 0) <= 0) { toast('Нет патронов', 'bad', 1000); P.fireCd = .5; return; }
  P.fireCd = W.rate; P.aimT = 1;
  const alive = I.npcs.filter(n => n.ihp > 0), all = I.npcs.filter(n => n.visible !== false);
  const pickT = (list, range) => { let best = null, bd = 1e9; for (const n of list) { const p = humanPos(n), d = Math.hypot(p.x - P.x, p.z - P.z), a = Math.abs(angDiff(P.yaw, Math.atan2(p.x - P.x, p.z - P.z))); if (d < range && a < (W.melee ? 1 : .9) && d < bd) { best = n; bd = d; } } return best; };
  const tgt = pickT(alive, W.melee ? W.range + .4 : 30) || pickT(all, W.melee ? W.range + .4 : 30);
  if (tgt) { const p = humanPos(tgt); P.yaw = Math.atan2(p.x - P.x, p.z - P.z); }
  if (W.melee) { P.h.anim.punch = .28; P.h.anim.punchSide = !P.h.anim.punchSide; if (S.cur === 'saw') sawSound(); else sfx(S.cur === 'knife' ? 'slash' : 'punch', .6); }
  else { S.ammo[S.cur]--; sfx(W.snd || 'pistol', 1); updHud(); P.h.anim.recoil = 1; }
  if (!tgt) return;
  const p = humanPos(tgt), dx = p.x - P.x, dz = p.z - P.z, dl = Math.hypot(dx, dz) || 1, dmg = W.dmg * (W.pellets ? W.pellets * .7 : 1);
  if (!W.melee) tracer(V3(P.x, 1.35, P.z), V3(p.x, 1.2, p.z));
  blood(p.x, (tgt.rd && tgt.rd.on ? .4 : 1.2), p.z, 14, dx / dl, dz / dl); bloodD.add(p.x + dx / dl * 1.2, .03, p.z + dz / dl * 1.2, 0, 1, 0, rand(.6, 1.1));
  if (tgt.ihp > 0) {
    tgt.ihp -= dmg; tgt.anim.flinch = 1;
    for (const o of I.npcs) if (o !== tgt && o.ihp > 0 && !o.cow) { o.cow = true; bubble({ x: humanPos(o).x, y: 0, z: humanPos(o).z, h: o }, pick(['А-А-А!', 'Не стреляй!', 'Помогите!!!', 'Мелстрой, ты чё?!']), 1.8); }
    if (tgt.ihp <= 0) {
      startRagdoll(tgt, dx / dl * 3, 1, dz / dl * 3, rand(-2, 2)); tgt.deadI = true; tgt.rdT = 0; sfx('scream', .7);
      const kind = W.melee ? (S.cur === 'saw' ? 'saw' : S.cur) : W.pellets ? 'shotgun' : 'gun';
      if (kind === 'saw') goreBurst(tgt, irand(1, 2), dx / dl, dz / dl, .8, 'head');
      else if (kind === 'shotgun' || dmg >= 70) { if (Math.random() < .7) goreBurst(tgt, 1, dx / dl * 2, dz / dl * 2, 1, dmg >= 120 ? 'head' : null); }
      setTimeout(() => bloodPool(humanPos(tgt).x, humanPos(tgt).z, rand(1.8, 2.6)), 800);
      S.stats.kills++; hype(6, 'kill'); addWanted(I.door.kind === 'police' ? 3 : 2);
      chatMsg(pick(['ЖЕСТЬ 😱', 'это вообще законно?', 'стрим сейчас забанят', 'ХОСТЕЛ 3', 'уберите детей от экрана']), 'hot');
    }
  } else { tgt.goreD = (tgt.goreD || 0) + dmg; if (tgt.goreD > (S.cur === 'saw' ? 25 : 55)) { tgt.goreD = 0; goreBurst(tgt, 1, dx / dl, dz / dl, .7); } }
}
function updIndoorBodies(dt) { const I = P.inside; if (!I) return; for (const n of I.npcs) if (n.deadI) { n.rdT += dt; if (n.rd && n.rdT < 6) stepRagdoll(n, dt); } }
// ---------- street robberies: gas station, ATMs, passers-by ----------
const ATMS = [];
function initRobberies() {
  const shops = doors.filter(d => d.kind === 'shop' && d.shop !== 'guns' && Math.abs(d.nx) + Math.abs(d.nz) > .5);
  for (let i = 0; i < shops.length && ATMS.length < 14; i += 3) { const d = shops[i], sx = -d.nz, sz = d.nx, x = d.x + d.nx * .5 + sx * 2.6, z = d.z + d.nz * .5 + sz * 2.6; ATMS.push({ x, z, yaw: Math.atan2(d.nx, d.nz), day: -1 }); }
  const geo = new THREE.BoxGeometry(.8, 1.8, .55); geo.translate(0, .9, 0); const scr = new THREE.BoxGeometry(.5, .32, .05); scr.translate(0, 1.35, .28);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x1e88e5 }), ATMS.length), im2 = new THREE.InstancedMesh(scr, new THREE.MeshBasicMaterial({ color: 0x80deea }), ATMS.length), M = new THREE.Matrix4(), Qn = new THREE.Quaternion();
  ATMS.forEach((a, i) => { M.compose(V3(a.x, groundY(a.x, a.z), a.z), Qn.setFromAxisAngle(V3(0, 1, 0), a.yaw), V3(1, 1, 1)); im.setMatrixAt(i, M); im2.setMatrixAt(i, M); addBox(a.x - .4, a.x + .4, a.z - .4, a.z + .4, 1.8); });
  scene.add(im, im2);
}
function streetRob(title, x, z, dur, cash, wanted, alarmMsg) {
  let got = 0; P.aimT = 2;
  startRobOutside({ title, x, z, dur, onTick: (k) => { const w = Math.floor(cash * k / 50) * 50; if (w > got) { S.money += w - got; got = w; updHud(); } },
    onDone: () => { S.money += cash - got; updHud(); sfx('cash'); hype(12, 'kill'); addWanted(wanted); toast(`💰 <b>+${fmt(cash)} ₽</b> · ${alarmMsg}`, 'good', 2400); S.stats.robs = (S.stats.robs || 0) + 1; },
    onFail: () => { if (got) { addWanted(1); toast(`Убежал с ${fmt(got)} ₽`, '', 1500); } } });
}
let robO = null;
function startRobOutside(o) { robO = { t: 0, ...o }; robEl.querySelector('b').textContent = o.title; robEl.style.display = 'block'; }
function updRobOutside(dt) {
  if (!robO) return; const r = robO;
  if (P.inside || P.car || P.dead || Math.hypot(P.x - r.x, P.z - r.z) > 3.4) { robEl.style.display = 'none'; r.onFail && r.onFail(); robO = null; return; }
  r.t += dt; r.onTick && r.onTick(r.t / r.dur); robEl.querySelector('u').style.width = Math.min(100, r.t / r.dur * 100) + '%';
  if (r.t >= r.dur) { robEl.style.display = 'none'; robO = null; r.onDone(); }
}
function robAction() {
  if (P.car || P.inside || robO || rob) return null;
  if (Math.hypot(P.x - GAS.x, P.z - (GAS.z - 10)) < 3.5) return { label: 'ОГРАБИТЬ АЗС', icon: '⛽', fn: () => {
    if (GAS.robDay === S.day) return toast('АЗС уже ограблена сегодня', 'bad', 1500); if (!ARMED(S.cur)) return toast('Нужен ствол', 'bad', 1500);
    GAS.robDay = S.day; for (const c of chars) if (c.zone && c.zone.name === 'gas') c.cow = true;
    toast('⛽ Заправщик открывает сейф…', '', 1800); streetRob('⛽ Ограбление АЗС', P.x, P.z, 9, irand(3500, 5500), 2, 'менты уже едут с трассы!'); } };
  for (const a of ATMS) if (Math.hypot(P.x - a.x, P.z - a.z) < 1.8) return { label: 'ВЗЛОМАТЬ БАНКОМАТ', icon: '🏧', fn: () => {
    if (a.day === S.day) return toast('Этот банкомат уже пустой', 'bad', 1400);
    a.day = S.day; sfx('scream', .3); sparks(a.x, 1.2, a.z, 10);
    toast('🏧 Ломаешь банкомат… сработала сигнализация!', 'bad', 1800); addWanted(1); streetRob('🏧 Взлом банкомата', P.x, P.z, 10, irand(2000, 6000), 1, 'банкомат выпотрошен!'); } };
  if (ARMED(S.cur) && curTarget && curTarget.kind === 'ped' && !curTarget.dead && !curTarget.robbedP && Math.hypot(curTarget.x - P.x, curTarget.z - P.z) < 5)
    return { label: 'ГОП-СТОП', icon: '🔫', fn: () => { const c = curTarget; c.robbedP = true; c.state = 'cower'; c.downT = 0; bubble(c, pick(['Не стреляй! Бери всё!', 'Вот, вот, всё что есть!', 'Только телефон не трогай…']), 2);
      const v = irand(80, 600); setTimeout(() => { if (!c.dead) { dropCash(c.x + rand(-.5, .5), c.z + rand(-.5, .5), v); panicChar(c, P.x, P.z); } }, 900);
      if (chars.some(o => o !== c && o.kind === 'ped' && !o.dead && Math.hypot(o.x - c.x, o.z - c.z) < 18)) addWanted(1); hype(4, 'kill'); } };
  return null;
}
{ const _fa = findAction; findAction = function () { const a = _fa.apply(this, arguments); return a || robAction(); }; }
// a dead clerk does not press the alarm: the till is yours in 3 seconds
{ const _ar = addRobSpots; addRobSpots = function (spots, d, kind, X, Z, W, D, npcs) {
  _ar(spots, d, kind, X, Z, W, D, npcs); const s = spots.find(s => s.label === 'ОГРАБИТЬ'); if (!s) return; const clerk = npcs[0], fn0 = s.fn;
  s.fn = () => { if (!clerk || !clerk.deadI) return fn0(); if (d.robDay === S.day) return toast('Кассу уже вынесли сегодня', 'bad', 1500);
    const cash = Math.round((ROB_CASH[d.shop] || 1500) * rand(.8, 1.3) / 10) * 10; startRob({ title: '💰 Касса без кассира', x: P.x, z: P.z, dur: 3, range: 3.2, onDone: () => { d.robDay = S.day; S.money += cash; updHud(); sfx('cash'); toast(`💰 <b>+${fmt(cash)} ₽</b> из кассы`, 'good', 2000); } }); };
}; }
// ---------- the stream challenge bar is gone ----------
updChallenges = function () { chEl.style.display = 'none'; };
function updV113(dt) { updCity2(dt); updLifeV12(dt); updProperty(dt); updHoldups(dt); if (langBtn.style.display !== "none") langBtn.style.display = "none"; updGore(dt); updIndoorBodies(dt); updRobOutside(dt); if (P.inside) indoorCombat(dt); }
// language button on the title screen (also in the pause menu → Language)
const langBtn = (() => { const b = document.createElement('button'); b.style.cssText = 'position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 12px);z-index:80;background:rgba(10,14,24,.7);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:8px 12px;font:700 14px Rubik,sans-serif';
  b.textContent = '🌐 ' + LANG.toUpperCase(); b.onclick = () => { const o = Object.keys(LANGS); setLang(o[(o.indexOf(LANG) + 1) % o.length]); }; document.body.appendChild(b); return b; })();
