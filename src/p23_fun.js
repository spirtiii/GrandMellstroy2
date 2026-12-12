/* =================== v10.4: THINGS TO DO — gifts, stunt jumps, fans, stream challenges, living NPCs =================== */
// a seeded random so hidden gifts are in the same places every time you play
function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const BUSY_ROLES = ['busker', 'thief', 'lookalike', 'crash', 'copfoot', 'hater'];
const freePed = o => o.kind === 'ped' && !o.dead && !o.hidden && o.state === 'walk' && !o.keep && !BUSY_ROLES.includes(o.role);
/* ---------- 30 hidden golden gifts ---------- */
const GIFTS = [], GIFT_N = 30;
let giftMesh = null;
function initGifts() {
  const r = seeded(2026), spots = [];
  for (let k = 0; k < 600 && spots.length < GIFT_N; k++) {
    const n = NAV[Math.floor(r() * NAV.length)], x = n.x + (r() - .5) * 6, z = n.z + (r() - .5) * 6;
    if (pointBlocked(x, z) || rampY(x, z) > 0 || spots.some(s => Math.hypot(s.x - x, s.z - z) < 40)) continue;
    spots.push({ x, z, id: spots.length });
  }
  for (const s of (POI.park2 ? [POI.park2] : [])) spots[0] && (spots[0].x = s.x + 4, spots[0].z = s.z + 4);
  // a gold box with a red ribbon cross and a bow (one merged geometry with vertex colours)
  const B = new GeoBatch(), cols = [], add = (c) => { while (cols.length / 3 < B.p.length / 3) cols.push(...c); };
  B.box(-.35, .35, 0, .55, -.35, .35); add([1, .78, .16]);
  B.box(-.08, .08, -.005, .565, -.36, .36); add([.85, .08, .1]); B.box(-.36, .36, -.005, .565, -.08, .08); add([.85, .08, .1]);
  B.box(-.16, -.02, .56, .7, -.05, .05); add([.9, .1, .12]); B.box(.02, .16, .56, .7, -.05, .05); add([.9, .1, .12]);
  const box = new THREE.BufferGeometry(); box.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); box.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); box.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); box.setIndex(B.idx); box.translate(0, -.3, 0);
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .35, emissive: 0x442200, emissiveIntensity: .5 });
  giftMesh = new THREE.InstancedMesh(box, gold, GIFT_N); giftMesh.castShadow = true; giftMesh.frustumCulled = false; scene.add(giftMesh);
  for (const s of spots) GIFTS.push({ ...s, got: (S.gifts || []).includes(s.id) });
}
const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gy = V3(0, 1, 0), _gs = V3(1, 1, 1);
function updGifts(dt) {
  if (!giftMesh) return; let i = 0;
  for (const g of GIFTS) {
    if (g.got) continue;
    const y = groundY(g.x, g.z) + .7 + Math.sin(GT.t * 2 + g.id) * .12;
    _gq.setFromAxisAngle(_gy, GT.t * 1.5 + g.id); _gm.compose(_gv.set(g.x, y, g.z), _gq, _gs); giftMesh.setMatrixAt(i++, _gm);
    const d = Math.abs(g.x - P.x) + Math.abs(g.z - P.z);
    if (d < 70 && !P.inside) lg(g.x, y + .2, g.z, 0xffd54f, 1.6 + Math.sin(GT.t * 4 + g.id) * .4, .7);
    if (d < (P.car ? 3 : 1.7) && !P.inside && !P.dead) {
      g.got = true; S.gifts = S.gifts || []; S.gifts.push(g.id); const n = S.gifts.length, v = n === GIFT_N ? 25000 : n % 10 === 0 ? 5000 : 500;
      S.money += v; updHud(); sfx('cash'); hype(5, 'fan'); chEvent('gift');
      toast(`🎁 Подарок <b>${n}/${GIFT_N}</b> · +${fmt(v)} ₽${n === GIFT_N ? ' · ВСЕ НАЙДЕНЫ!' : ''}`, 'good', 2400);
      if (n % 10 === 0) chatMsg(pick(['НАШЁЛ ' + n + ' ПОДАРКОВ!!!', 'кладоискатель 🎁', 'дед мороз завидует']), 'hot');
      save();
    }
  }
  giftMesh.count = i; giftMesh.instanceMatrix.needsUpdate = true;
}
const _gv = V3();

/* ---------- unique stunt jumps (every ramp in the city) ---------- */
const jump = { on: false, t: 0, x: 0, z: 0, ramp: -1, top: 0 };
function updStunts(dt) {
  const c = P.car; if (!c || c.dead) { jump.on = false; return; }
  const ri = ramps.findIndex(r => c.x > r.x0 && c.x < r.x1 && c.z > r.z0 && c.z < r.z1);
  if (ri >= 0 && c.ground) { jump.lastR = ri; jump.lastT = GT.t; }
  if (!jump.on && !c.ground && GT.t - (jump.lastT || -9) < .5 && speedOf(c) > 12) { jump.on = true; jump.t = 0; jump.x = c.x; jump.z = c.z; jump.ramp = jump.lastR; jump.top = c.y; }
  if (jump.on) {
    jump.t += dt; jump.top = Math.max(jump.top, c.y);
    if (c.ground || c.tumble && jump.t > 3) {
      jump.on = false; const dist = Math.hypot(c.x - jump.x, c.z - jump.z);
      if (jump.t > .55 && dist > 8) {
        chEvent('jump', dist); S.stunts = S.stunts || [];
        if (!S.stunts.includes(jump.ramp) && dist > 14) { S.stunts.push(jump.ramp); S.money += 1500; updHud(); sfx('cash'); hype(12, 'fan'); areaTitle('УНИКАЛЬНЫЙ ПРЫЖОК! ' + S.stunts.length + '/' + ramps.length); toast(`🚀 ${dist.toFixed(0)} м, высота ${(jump.top).toFixed(1)} м · <b>+1 500 ₽</b>`, 'good', 2600); chatMsg(pick(['ПОЛЁТ НОРМАЛЬНЫЙ 🚀', 'КАСКАДЁР', 'ВОТ ЭТО ПРЫЖОК']), 'hot'); save(); }
        else toast(`🚀 Прыжок ${dist.toFixed(0)} м · ${jump.t.toFixed(1)} с в воздухе`, '', 1600);
      }
    }
  }
}

/* ---------- fans who want a selfie ---------- */
let fanT = 25, fan = null;
function updFans(dt) {
  if (P.car || P.inside || P.dead || S.wanted > 0 || CS.on) { if (fan && !fan.c.removed) { fan.c.state = 'walk'; fan.c.keep = false; } fan = null; return; }
  if (fan) {
    const c = fan.c; fan.t -= dt;
    if (c.removed || c.dead || c.downT > 0) { fan = null; return; }
    const d = Math.hypot(c.x - P.x, c.z - P.z);
    if (!fan.done && d > 1.6) { c.state = 'goto'; c.goto = { x: P.x, z: P.z }; c.goSp = 3.4; }
    else if (!fan.done) { c.state = 'actor'; c.actMode = 'wave'; c.yaw = Math.atan2(P.x - c.x, P.z - c.z); if (!fan.asked) { fan.asked = true; bubble(c, pick(['Мелстрой!!! Можно селфи?!', 'Это же ты! Сфоткаемся?', 'Брат, фотку для мамы!']), 3); } }
    if (fan.t <= 0 || (fan.done && fan.t < -3)) { if (!fan.done) bubble(c, 'Эх… зазнался', 1.6); c.state = 'walk'; c.keep = false; fan = null; }
    return;
  }
  fanT -= dt; if (fanT > 0) return; fanT = rand(30, 55);
  const c = chars.find(o => freePed(o) && Math.hypot(o.x - P.x, o.z - P.z) > 7 && Math.hypot(o.x - P.x, o.z - P.z) < 28);
  if (!c) { fanT = 4; return; } c.keep = true; fan = { c, t: 18, asked: false, done: false };
  bubble(c, 'ААА! МЕЛСТРОЙ!', 1.8);
}
function nearFan() { return fan && fan.asked && !fan.done && !fan.c.removed && Math.hypot(fan.c.x - P.x, fan.c.z - P.z) < 2.4 ? fan : null; }
function doSelfie() {
  const f = fan; if (!f) return; f.done = true; f.t = 0; const c = f.c;
  c.actMode = 'phone'; c.h.phoneOn = true; P.yaw = Math.atan2(c.x - P.x, c.z - P.z) + Math.PI * .8;
  $('#fade').style.transition = 'opacity .08s'; $('#fade').style.background = '#fff'; $('#fade').style.opacity = .85; sfx('click');
  setTimeout(() => { $('#fade').style.opacity = 0; setTimeout(() => { $('#fade').style.transition = ''; $('#fade').style.background = ''; }, 120); }, 110);
  const don = Math.random() < .45 ? irand(1, 5) * 100 : 0; S.subs += irand(20, 80); hype(6, 'fan'); chEvent('selfie');
  if (don) { S.money += don; updHud(); sfx('cash'); }
  bubble(c, don ? `Спасибо!!! Держи ${don} ₽ на стрим!` : pick(['Спасибо! Выложу в сторис!', 'Мама не поверит!', 'Лучший день в жизни!']), 2.4);
  toast(`🤳 Селфи с фанатом${don ? ` · донат <b>+${don} ₽</b>` : ''}`, 'good', 1800);
  setTimeout(() => { if (!c.removed) { c.h.phoneOn = false; c.state = 'walk'; c.keep = false; } }, 2500);
}

/* ---------- stream challenges: always one goal on screen ---------- */
const CHALLENGES = [
  { t: 'Разгонись до 150 км/ч', k: 'speed', n: 150, r: 800 },
  { t: 'Сделай 2 селфи с фанатами', k: 'selfie', n: 2, r: 600 },
  { t: 'Прыгни на машине на 20+ м', k: 'jump', n: 20, r: 1200 },
  { t: 'Дрифти 3 секунды подряд', k: 'drift', n: 3, r: 900 },
  { t: 'Найди золотой подарок 🎁', k: 'gift', n: 1, r: 700 },
  { t: 'Задонать уличному музыканту', k: 'donate', n: 1, r: 300 },
  { t: 'Перекуси в любой кафешке', k: 'eat', n: 1, r: 300 },
  { t: 'Проедь 2 км за рулём', k: 'drive', n: 2000, r: 700 },
  { t: 'Пробудь 40 с со звездой розыска', k: 'wanted', n: 40, r: 1000 },
  { t: 'Купи что-нибудь в 3 разных магазинах', k: 'shop', n: 3, r: 900 },
];
const chEl = (() => { const e = document.createElement('div'); e.id = 'chall'; document.body.appendChild(e); return e; })();
let chProg = 0, chDrift = 0, chShops = new Set();
function chCur() { return CHALLENGES[(S.chIdx || 0) % CHALLENGES.length]; }
function chShow() { const c = chCur(); const pr = c.k === 'speed' || c.k === 'jump' ? '' : ` ${Math.min(c.n, Math.floor(chProg))}/${c.n}`; chEl.innerHTML = `<b>📺 Челлендж:</b> ${c.t}<span>${c.k === 'drive' ? ` ${(chProg / 1000).toFixed(1)}/2 км` : c.k === 'wanted' ? ` ${Math.floor(chProg)}/40 с` : pr}</span>`; }
function chEvent(k, v = 1) {
  const c = chCur(); if (c.k !== k) return;
  if (k === 'jump' || k === 'speed') { if (v >= c.n) chProg = c.n; } else chProg += v;
  if (chProg >= c.n) { S.chIdx = (S.chIdx || 0) + 1; chProg = 0; chShops.clear(); S.money += c.r; updHud(); sfx('cash'); hype(10, 'fan'); toast(`📺 Челлендж выполнен: <b>${c.t}</b> · +${fmt(c.r)} ₽`, 'good', 2800); chatMsg(pick(['ЧЕЛЛЕНДЖ ВЫПОЛНЕН ✅', 'КРАСАВА', 'изи для Мелстроя']), 'hot'); save(); }
  chShow();
}
let chT = 0;
function updChallenges(dt) {
  chEl.style.display = playing && !CS.on && !P.inside ? '' : 'none';
  const c = P.car; chT += dt;
  if (c && !c.dead) { const sp = speedOf(c) * 3.6; if (sp >= 150) chEvent('speed', sp); if (chCur().k === 'drive') { chProg += speedOf(c) * dt; if (chProg >= 2000) chEvent('drive', 0); } if (c.skid && sp > 25) { chDrift += dt; if (chDrift >= 3) { chEvent('drift', 3); chDrift = 0; } } else chDrift = 0; }
  if (S.wanted > 0 && chCur().k === 'wanted') { chProg += dt; if (chProg >= 40) chEvent('wanted', 0); }
  if (chT > .5) { chT = 0; chShow(); }
}

/* ---------- living NPCs: they chat in pairs, go into buildings and come out of them ---------- */
const TALK = [['Слышал, Мелстрой опять раздаёт деньги?', 'Да ладно! Где?!'], ['Холодрыга сегодня…', 'А завтра ещё хуже обещают'], ['Цены на шаурму видел?', 'Ашот совсем обнаглел'], ['Ты на стрим вчера заходил?', 'Конечно! Донатил даже'],
  ['Гоша опять гелик чинит', 'Он его уже третий раз чинит'], ['Пойдём на каток?', 'Я на льду как корова'], ['Говорят, на окраине трамплины поставили', 'Опять каскадёры понаедут'], ['Мент вчера гуся задержать пытался', 'И как?', 'Гусь победил']];
let talkT = 8, doorT = 3;
function updNpcLife(dt) {
  talkT -= dt;
  if (talkT <= 0) {
    talkT = rand(10, 18);
    const ws = chars.filter(c => freePed(c) && Math.hypot(c.x - P.x, c.z - P.z) < 60);
    for (const a of ws) {
      const b = ws.find(o => o !== a && Math.hypot(o.x - a.x, o.z - a.z) < 7); if (!b) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, ang = Math.atan2(b.x - a.x, b.z - a.z), L = pick(TALK), dur = rand(10, 16);
      for (const [c, sgn] of [[a, -1], [b, 1]]) { c.state = 'goto'; c.goto = { x: mx + Math.sin(ang) * .75 * sgn, z: mz + Math.cos(ang) * .75 * sgn }; c.goSp = 1.6; c.keep = true; c.onArrive = () => { c.state = 'actor'; c.actMode = 'talk'; c.yaw = Math.atan2(mx - c.x, mz - c.z); }; }
      L.forEach((line, k) => setTimeout(() => { const c = k % 2 ? b : a; if (!c.removed && !c.dead && c.state === 'actor') bubble(c, line, 2.6); }, 1500 + k * 2800));
      setTimeout(() => { for (const c of [a, b]) if (!c.removed && !c.dead && c.state === 'actor') { c.state = 'walk'; c.keep = false; } }, dur * 1000);
      break;
    }
  }
  doorT -= dt;
  if (doorT <= 0) {
    doorT = rand(2.5, 5);
    // someone goes home or into a shop…
    const c = chars.find(o => freePed(o) && Math.hypot(o.x - P.x, o.z - P.z) > 14 && Math.hypot(o.x - P.x, o.z - P.z) < 70 && Math.random() < .5);
    if (c) { const d = doors.find(d => d.kind !== 'none' && d.kind !== 'mansion' && Math.hypot(d.x - c.x, d.z - c.z) < 12); if (d) { c.state = 'goto'; c.goto = { x: d.x - d.nx * .5, z: d.z - d.nz * .5 }; c.goSp = 1.8; c.keep = true; c.onArrive = () => removeChar(c); } }
    // …and someone else comes out of a door
    const near = doors.filter(d => d.kind !== 'none' && d.kind !== 'mansion' && Math.hypot(d.x - P.x, d.z - P.z) > 15 && Math.hypot(d.x - P.x, d.z - P.z) < 55);
    if (near.length && chars.filter(c => c.kind === 'ped').length < (isMobile ? 26 : 36)) {
      const d = pick(near), n = spawnChar('ped', d.x - d.nx * .3, d.z - d.nz * .3); n.yaw = Math.atan2(d.nx, d.nz);
      let best = 0, bd = 1e9; NAV.forEach((v, i) => { const q = Math.hypot(v.x - d.x, v.z - d.z); if (q < bd) { bd = q; best = i; } }); n.node = n.target = best;
    }
  }
}
function updFun(dt) { if (!playing) return; updGifts(dt); updStunts(dt); updFans(dt); updChallenges(dt); updNpcLife(dt); }
