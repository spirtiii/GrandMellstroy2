
/* =================== CHARACTERS =================== */
const chars = [], cars = [];
const PED_LINES = ['Это же Мелстрой!', 'Мелстрой, донатни!', 'Можно фотку?', 'Ты лох, Мелстрой!', 'Где мои деньги?', 'Мелстрой, спой!', 'Я твой подписчик с 2019', 'О, стример!', 'Скинь на карту, а?', 'Мама, я в стриме!', 'Подпишись на меня!', 'А правда, что Гелик в кредит?'];
const PANIC = ['А-А-А!', 'Помогите!', 'Он псих!', 'Полиция!!!', 'Мама!', 'Не стреляй!', 'Беги!!!'];
const GANG_LINES = ['Э, ты чё тут забыл?', 'Слышь, стример!', 'Деньги есть? А если найду?', 'Это наш район!', 'Сейчас стрим закончится'];
const COP_LINES = ['Стоять! Полиция!', 'Руки за голову!', 'Мелстрой, сдавайся!', 'Работает ОМОН!', 'Лежать!'];

/* ---------- sidewalk nav graph ---------- */
const NAV = []; // nodes {x,z,nb:[{n, cross:{axis,i,j}|null}]}
{
  const id = (bx, bz, k) => (bx * NB + bz) * 4 + k;
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
    const X0 = blockMin(bx) + 2.2, Z0 = blockMin(bz) + 2.2, X1 = blockMin(bx) + BLK - 2.2, Z1 = blockMin(bz) + BLK - 2.2;
    NAV[id(bx, bz, 0)] = { x: X0, z: Z0, nb: [] }; NAV[id(bx, bz, 1)] = { x: X1, z: Z0, nb: [] }; NAV[id(bx, bz, 2)] = { x: X1, z: Z1, nb: [] }; NAV[id(bx, bz, 3)] = { x: X0, z: Z1, nb: [] };
  }
  const link = (a, b, cross) => { NAV[a].nb.push({ n: b, cross }); NAV[b].nb.push({ n: a, cross }); };
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
    for (let k = 0; k < 4; k++) link(id(bx, bz, k), id(bx, bz, (k + 1) % 4), null);
    if (bx < NB - 1) { link(id(bx, bz, 1), id(bx + 1, bz, 0), { axis: 'z', i: bx + 1, j: bz }); link(id(bx, bz, 2), id(bx + 1, bz, 3), { axis: 'z', i: bx + 1, j: bz + 1 }); }
    if (bz < NB - 1) { link(id(bx, bz, 3), id(bx, bz + 1, 0), { axis: 'x', i: bx, j: bz + 1 }); link(id(bx, bz, 2), id(bx, bz + 1, 1), { axis: 'x', i: bx + 1, j: bz + 1 }); }
  }
}
function nearestNode(x, z) { let b = 0, bd = 1e9; for (let i = 0; i < NAV.length; i++) { const d = Math.abs(NAV[i].x - x) + Math.abs(NAV[i].z - z); if (d < bd) { bd = d; b = i; } } return b; }

function spawnChar(kind, x, z, o = {}) {
  let look = kind === 'ped' ? { rand: !o.kid, ...o, ...(o.look || {}) } : {};
  let role = null; if (kind === 'ped' && Object.keys(o).length === 0) { role = pickRole(); roleLook(role, look); }
  if (kind === 'cop') look = { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111 };
  if (kind === 'swat') look = { shirt: 0x263238, pants: 0x263238, cap: 0x111111, vest: 0x37474f, shoe: 0x111111 };
  if (kind === 'enemy') look = { shirt: o.shirt ?? 0xb71c1c, pants: 0x212121 };
  if (kind === 'gang' && o.gangLook) look = { ...o.gangLook }; else if (kind === 'gang') look = { shirt: pick([0x1c1c1c, 0x283593, 0x37474f]), pants: pick([0x1c1c1c, 0x283593]), stripes: 0xffffff, cap: pick([0x111111, undefined]), shoe: 0xf5f5f5 };
  const h = makeHuman(look);
  const c = { kind, h, x, z, y: groundY(x, z), yaw: rand(0, 6.28), hp: { cop: 80, swat: 140, enemy: o.hp ?? 90, gang: 70 }[kind] ?? 50, dead: false, deadT: 0, state: 'walk', speed: 0, fireCd: rand(.5, 1.5), losT: rand(0, .3), see: false, aggro: false, downT: 0, ...o };
  c.weapon = o.weapon ?? (kind === 'cop' ? 'pistol' : kind === 'swat' ? 'uzi' : kind === 'gang' ? pick(['bat', 'pistol', 'fist']) : kind === 'enemy' ? (o.boss ? 'uzi' : 'pistol') : 'fist');
  if (kind === 'ped') { c.type = Math.random() < .15 ? 'brave' : Math.random() < .12 ? 'fan' : 'normal'; c.node = nearestNode(x, z); c.prev = -1; c.target = c.node; }
  h.root.position.set(c.x, c.y, c.z);
  chars.push(c);
  if (kind === 'ped') { if (role) c.role = role === 'couple' ? 'walker' : role; initRole(c); if (role === 'couple') { const m = spawnChar('ped', x + .8, z, { noRole: true }); m.follow = c; m.role = 'partner'; } }
  return c;
}
function removeChar(c) { c.removed = true; removeHuman(c.h); const i = chars.indexOf(c); if (i >= 0) chars.splice(i, 1); }

/* ---------- damage / death ---------- */
function hurtChar(c, dmg, src, sx, sz, vx = 0, vy = 0, vz = 0) {
  if (c.dead) { if (c.h.rd && (vx || vy || vz)) rdImpulse(c.h, vx * .6, vy * .6, vz * .6); return; }
  c.hp -= dmg; c.h.anim.flinch = 1;
  const bx = sx !== undefined ? c.x - sx : 0, bz = sz !== undefined ? c.z - sz : 0, bl = Math.hypot(bx, bz) || 1;
  blood(c.x, c.y + 1.3, c.z, src === 'punch' ? 4 : 9, bx / bl, bz / bl); sfx('hit', volAt(c.x, c.z) * .7);
  const byPlayer = src !== 'npc' && src !== 'cop';
  if (byPlayer) {
    if (c.kind === 'ped') { if (c.type === 'brave' && c.hp > 15 && src === 'punch') { c.state = 'fight'; bubble(c, pick(['Ах ты!', 'Сам напросился!', 'Получай!']), 1.5); } else panicChar(c, sx ?? P.x, sz ?? P.z); }
    if (c.kind === 'gang') groupAggro(c);
    if (c.kind === 'enemy') groupAggro(c);
    if (c.kind === 'cop' || c.kind === 'swat') addCrime('copAssault', c.x, c.z);
    else if (c.kind !== 'enemy') addCrime('assault', c.x, c.z);
  }
  if (c.hp <= 0) {
    c.dead = true; c.deadT = 0; c.state = 'dead';
    const f = src === 'gun' ? 2.5 : src === 'shotgun' ? 6 : 1.5;
    startRagdoll(c.h, vx || bx / bl * f, vy || (src === 'shotgun' ? 2 : .5), vz || bz / bl * f, rand(-1.5, 1.5));
    setTimeout(() => !c.removed && bloodPool(c.h.rd ? c.h.rd.pts[2].p.x : c.x, c.h.rd ? c.h.rd.pts[2].p.z : c.z, rand(1.8, 2.8)), 900);
    if (byPlayer) {
      S.stats.kills++;
      if (c.kind === 'cop' || c.kind === 'swat') addCrime('copKill', c.x, c.z); else if (c.kind !== 'enemy' && c.kind !== 'gang') addCrime('murder', c.x, c.z);
      if (c.kind !== 'enemy' && Math.random() < .65) dropCash(c.x, c.z, irand(20, c.kind === 'cop' ? 160 : c.kind === 'gang' ? 250 : 90));
      hype(c.kind === 'ped' ? 3 : 5, 'kill');
    }
    for (const o of chars) if (!o.dead && o.kind === 'ped' && Math.hypot(o.x - c.x, o.z - c.z) < 14) panicChar(o, c.x, c.z);
    if (c.onDeath) c.onDeath(c);
  } else if ((src === 'car' || src === 'boom') && (Math.abs(vx) + Math.abs(vz) > 3)) {
    startRagdoll(c.h, vx, vy, vz, rand(-2, 2)); c.downT = 2.6;
    if (src === 'car' && Math.random() < .45) breakBone(c, 'leg');
  } else woundReact(c, src);
}
// v10.5: being shot hurts — they grab the wound, scream at you, limp, fall and crawl away; bats and cars break bones
const PAIN = { leg: ['А-а-а! Нога!!!', 'Моя нога!', 'Ты мне ногу прострелил!'], arm: ['Рука! Моя рука!', 'Ай! Руку задел!', 'Больно же!!!'], torso: ['А-а-а-а!', 'Ты больной?!', 'За что?!', 'Скорую!!!'], head: ['Голова…', 'Я ничего не вижу!', 'Аааай!'] };
const CURSE = ['Мелстрой, ты псих!', 'Я на тебя заяву напишу!', 'Совсем с ума сошёл?!', 'Чтоб тебя!', 'Я тебя запомнил!'];
function woundReact(c, src) {
  if (src === 'fire' || src === 'npc' && c.kind !== 'ped') return;
  const gun = src === 'gun' || src === 'shotgun', z = gun ? pick(['leg', 'leg', 'arm', 'torso', 'torso', 'head']) : src === 'knife' ? pick(['arm', 'torso']) : null;
  if (src === 'bat' && Math.random() < .35) breakBone(c, pick(['leg', 'arm']));
  if (!z) return;
  c.h.wound = z; c.woundT = rand(6, 12); sfx('pain', volAt(c.x, c.z) * (c.h.fem ? 1.1 : 1));
  if (gun && Math.random() < .3) { startRagdoll(c.h, rand(-1, 1), .4, rand(-1, 1), rand(-1, 1)); c.downT = 1.4; }
  bubble(c, Math.random() < .6 ? pick(PAIN[z]) : pick(CURSE), 2);
  if (c.kind === 'ped' && z === 'leg' && Math.random() < .55) { c.crawlT = rand(7, 13); c.state = 'crawl'; }
  else if (z === 'leg') c.limp = true;
}
function breakBone(c, part) {
  if (c.dead) return; sfx('crack', volAt(c.x, c.z)); c.h.wound = part === 'leg' ? 'leg' : 'arm'; c.woundT = 30;
  if (part === 'leg') { c.limp = true; if (c.kind === 'ped' && Math.random() < .6) { c.crawlT = rand(10, 16); c.state = 'crawl'; } }
  bubble(c, part === 'leg' ? pick(['КРАК! Нога сломана!!!', 'Я ногу сломал!', 'Не могу идти!']) : pick(['Рука сломана!', 'Хрусть… моя рука!']), 2.2);
  if (Math.hypot(c.x - P.x, c.z - P.z) < 30 && Math.random() < .5) chatMsg(pick(['ХРУСТ 💀', 'это перелом', 'жёстко']), 'hot');
}
function panicChar(c, x, z) { if (c.kind !== 'ped' || c.dead || c.hidden || c.role === 'busker' || c.state === 'crawl') return; if (c.state !== 'flee' && c.state !== 'cower' && Math.random() < .35) bubble(c, pick(PANIC), 1.4); if (c.state !== 'flee' && Math.random() < .25) sfx('scream', volAt(c.x, c.z) * .5); c.threat = { x, z }; const d = Math.hypot(c.x - x, c.z - z); c.state = d < 7 && Math.random() < .4 ? 'cower' : 'flee'; c.stateT = c.state === 'cower' ? rand(1.5, 3) : 0; }
function groupAggro(c) { c.aggro = true; for (const o of chars) if (o !== c && !o.dead && ((c.group && o.group === c.group) || (c.kind === 'gang' && o.kind === 'gang' && Math.hypot(o.x - c.x, o.z - c.z) < 30))) o.aggro = true; }
const cashDrops = [];
const cashGeo = new THREE.BoxGeometry(.5, .12, .28), cashMat = new THREE.MeshLambertMaterial({ color: 0x43a047, emissive: 0x1b5e20, emissiveIntensity: .4 });
function dropCash(x, z, v) { const m = new THREE.Mesh(cashGeo, cashMat); m.position.set(x, groundY(x, z) + .3, z); scene.add(m); cashDrops.push({ m, x, z, v, t: 60 }); }
function updCash(dt) {
  for (let i = cashDrops.length - 1; i >= 0; i--) {
    const c = cashDrops[i]; c.t -= dt; c.m.rotation.y += dt * 3; c.m.position.y = groundY(c.x, c.z) + .35 + Math.sin(GT.t * 4 + i) * .08;
    if (!P.car && Math.hypot(P.x - c.x, P.z - c.z) < 1.4) { S.money += c.v; sfx('cash'); toast(`+${c.v} ₽`, 'good', 1200); c.t = 0; updHud(); }
    if (c.t <= 0) { scene.remove(c.m); cashDrops.splice(i, 1); }
  }
}

/* ---------- crimes & witnesses ---------- */
const CRIME = { assault: 1, carjack: 1, shoot: 1, murder: 1, explosion: 1, copAssault: 2, copKill: 2, ram: 1 };
let crimeCd = 0;
function addCrime(type, x, z) {
  const lvl = CRIME[type] || 1; filmCrime(x, z);
  if (copSees(x, z, 45)) { if (type === 'copKill') addWanted(S.wanted < 2 ? 2 - S.wanted + 1 : 1); else if (S.wanted < lvl || type === 'murder' || type === 'copAssault') addWanted(S.wanted < lvl ? lvl - S.wanted : (Math.random() < .5 ? 1 : 0)); police.lastX = P.x; police.lastZ = P.z; police.seenT = 0; return; }
  if (type === 'explosion' && S.wanted === 0) { addWanted(1); return; }
  if (crimeCd > 0) return; crimeCd = 1.5;
  let w = null, wd = 26;
  for (const c of chars) { if (c.kind !== 'ped' || c.dead || c.state === 'call') continue; const d = Math.hypot(c.x - x, c.z - z); if (d < wd && d > 2 && Math.random() < .7 && los(c.x, c.z, x, z)) { wd = d; w = c; } }
  if (w && S.wanted < 3) { w.state = 'call'; w.stateT = 4.5; w.callLvl = lvl; bubble(w, 'Алло, полиция?!', 3); }
}
function copSees(x, z, R = 40) {
  for (const c of chars) if ((c.kind === 'cop' || c.kind === 'swat') && !c.dead && c.downT <= 0 && Math.hypot(c.x - x, c.z - z) < R && los(c.x, c.z, x, z)) return true;
  for (const c of cars) if ((c.type === 'police' || c.type === 'swat') && (c.driver === 'cop' || (c.patrol && c.dh && c.driver === 'npc')) && Math.hypot(c.x - x, c.z - z) < R + 10 && los(c.x, c.z, x, z)) return true;
  if (heli && !heli.dead && Math.hypot(heli.x - x, heli.z - z) < 70) return true;
  return false;
}

/* ---------- player damage / wanted ---------- */
let hurtFlash = 0;
function hurtPlayer(d) {
  if (P.dead || d <= 0) return;
  if (S.armor > 0) { const a = Math.min(S.armor, d * .7); S.armor -= a; d -= a; }
  S.hp -= d; hurtFlash = .35; $('#flash').style.opacity = clamp(d / 30, .15, .5);
  if (!P.car) blood(P.x, P.y + 1.3, P.z, 5);
  if (S.hp <= 0) { S.hp = 0; die('wasted'); }
  updHud();
}
const police = { lastX: 0, lastZ: 0, seenT: 99, evadeT: 0 };
function addWanted(n) {
  const old = S.wanted; S.wanted = clamp(S.wanted + n, 0, 5); police.evadeT = 0; police.lastX = P.x; police.lastZ = P.z; police.seenT = 0;
  if (S.wanted > old) { sfx('star'); updHud(); if (S.wanted >= 3 && old < 3) chatMsg(pick(['ЖЕСТЬ, ПОГОНЯ!!!', 'три звезды 😱', 'копы!!!']), 'hot'); hype(S.wanted * 2, 'wanted'); }
}

/* =================== CHARACTER UPDATE =================== */
const _tgt = { x: 0, z: 0 };
function moveChar(c, dx, dz, sp, dt, face = true) {
  const d = Math.hypot(dx, dz); if (d < 1e-3) return; if (c.limp) sp *= .45;
  c.x += dx / d * sp * dt; c.z += dz / d * sp * dt;
  if (face) c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
  c.speed = sp;
}
function updChar(c, dt) {
  const h = c.h;
  if (c.woundT > 0) { c.woundT -= dt; if (c.woundT <= 0) h.wound = null; }
  if (c.dead) {
    c.deadT += dt; if (h.rd && c.deadT < 8) stepRagdoll(h, dt);
    if (h.rd) { c.x = h.rd.pts[3].p.x; c.z = h.rd.pts[3].p.z; }
    return;
  }
  if (c.downT > 0) {
    c.downT -= dt; stepRagdoll(h, dt); c.x = h.rd.pts[3].p.x; c.z = h.rd.pts[3].p.z;
    if (c.downT <= 0) { h.rd = null; h.anim.mode = 'getup'; h.anim.t = 0; c.getupT = .7; c.y = groundY(c.x, c.z); if (c.foe || c.role === 'worker' || c.role === 'crash') { c.state = 'actor'; } else if (c.kind === 'ped') { if (Math.random() < .4) { c.state = 'fight'; bubble(c, pick(['Ты чё, слепой?!', 'Сейчас получишь!', 'Ну всё!']), 1.8); } else panicChar(c, P.x, P.z); } }
    return;
  }
  // v10.3 police mistakes: a running cop sometimes slips on the ice
  if (c.kind === 'cop' && (c.speed || 0) > 5 && Math.random() < dt * .02) {
    startRagdoll(h, Math.sin(c.yaw) * 4, 1.6, Math.cos(c.yaw) * 4, rand(-2, 2)); c.downT = 1.9; c.speed = 0; sfx('thud', volAt(c.x, c.z) * .6);
    bubble(c, pick(['Ай! Гололёд!', 'Да чтоб тебя…', 'Я в порядке! Я в порядке…']), 1.6); if (Math.hypot(c.x - P.x, c.z - P.z) < 35 && Math.random() < .6) chatMsg(pick(['мент поскользнулся 😂😂', 'ХАХАХА ГОЛОЛЁД', 'полиция на льду 🧊']), 'hot');
    return;
  }
  c.speed = 0; let mode = 'idle', aim = false;
  if (c.getupT > 0) { c.getupT -= dt; mode = 'getup'; }
  else {
    const dP = Math.hypot(P.x - c.x, P.z - c.z);
    c.losT -= dt; if (c.losT <= 0) { c.losT = .35; c.see = dP < 50 && !P.inside && los(c.x, c.z, P.x, P.z); }
    // dodge fast cars
    if (c.kind !== 'swat') for (const car of cars) { const sp = speedOf(car); if (sp < 7 || car.dead) continue; const rx = c.x - car.x, rz = c.z - car.z, dd = Math.hypot(rx, rz); if (dd > 9 || dd < 1) continue; if ((rx * car.vx + rz * car.vz) / (dd * sp) > .85 && Math.random() < dt * 1.2) { const side = Math.sign(rx * car.vz - rz * car.vx) || 1; c.x += car.vz / sp * side * 1.6; c.z -= car.vx / sp * side * 1.6; if (c.kind === 'ped') { panicChar(c, car.x, car.z); } break; } }
    if (c.kind === 'ped') mode = updPed(c, dt, dP);
    else { const r = updFighter(c, dt, dP); mode = r.mode; aim = r.aim; }
  }
  // collisions
  if (c.speed > 0) collideCircle(c, .38, 1);
  for (const car of cars) {
    if (Math.abs(car.y - c.y) > 2) continue; const [lx, lz] = toLocal(car, c.x, c.z); const hw = car.T.W / 2 + .35, hl = car.T.L / 2 + .35;
    if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
      const s = Math.sin(car.yaw), co = Math.cos(car.yaw), rx = c.x - car.x, rz = c.z - car.z;
      const vpx = car.vx + car.w * rz, vpz = car.vz - car.w * rx, sp = Math.hypot(vpx, vpz);
      if (sp > 4.5 && !car.dead) {
        const by = car.driver === 'player' ? 'car' : 'npc';
        hurtChar(c, sp * (sp > 12 ? 6 : 3.5), by, car.x, car.z, vpx * 1.15, 2.5 + sp * .22, vpz * 1.15);
        sfx('thud', volAt(c.x, c.z)); if (car.driver === 'player') { hype(2, 'hit'); dent(car, lx, lz, sp * .006); }
        car.vx *= .93; car.vz *= .93; return;
      } else if (hw - Math.abs(lx) < hl - Math.abs(lz)) { const [wx, wz] = toWorld(car, Math.sign(lx) * hw, lz); c.x = wx; c.z = wz; } else { const [wx, wz] = toWorld(car, lx, Math.sign(lz) * hl); c.x = wx; c.z = wz; }
    }
  }
  c.x = clamp(c.x, -LIMIT, LIMIT); c.z = clamp(c.z, -LIMIT, LIMIT); c.y = groundY(c.x, c.z);
  const A = h.anim; A.speed = c.speed; A.mode = mode; A.weapon = c.weapon; A.aim = aim ? 1 : 0; A.pitch = 0;
  const near = Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z) < 150;
  // people glance at Mellstroy when he is close and in front of them
  if (near && !c.dead && c.kind !== 'cop') { const dPl = Math.hypot(P.x - c.x, P.z - c.z), rel = angDiff(c.yaw, Math.atan2(P.x - c.x, P.z - c.z)); const tgt = dPl < 9 && Math.abs(rel) < 1.7 && !P.inside ? clamp(rel, -1.1, 1.1) : 0; h.anim.lookY = (h.anim.lookY || 0) + (tgt - (h.anim.lookY || 0)) * Math.min(1, dt * 4); if (dPl < 4 && c.kind === 'ped' && c.state === 'walk' && !c.greetT && Math.random() < dt * .4) { c.greetT = 1; bubble(c, pick(['О, Мелстрой!', 'Можно фотку?', 'Привет, бро!', 'Это реально он?!', 'Донатил тебе вчера!', 'Хаха, привет']), 1.6); } }
  h.visible = !c.hidden; if (near && !c.hidden) { animate(h, dt); if (c.speed > .5 && Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z) < 40) footprints(h, c.x, c.z, c.yaw, c.speed, c.job === 'kid' ? .7 : 1); }
  h.root.position.set(c.x, c.y, c.z); h.root.rotation.y = c.yaw;
}
function updPed(c, dt, dP) {
  if (c.hidden) return roleThink(c, dt, dP) || 'idle';
  if (gunfireT > 0 && c.state !== 'flee' && c.state !== 'cower' && c.state !== 'fight' && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 32) panicChar(c, gunfireX, gunfireZ);
  if (c.state === 'taxi') { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); return Math.sin(GT.t * 3) > 0 ? 'phone' : 'idle'; }
  if (c.state === 'crawl') { // crawling away from Mellstroy, groaning
    c.crawlT -= dt; const dx = c.x - P.x, dz = c.z - P.z; moveChar(c, dx, dz, .5, dt);
    if (Math.random() < dt * .25) { bubble(c, pick(['Помогите…', 'Скорую…', 'Не добивай!', 'Ох…']), 1.6); sfx('pain', volAt(c.x, c.z) * .5); }
    if (c.crawlT <= 0) { c.state = 'actor'; c.actMode = 'sit'; c.keep = false; setTimeout(() => { if (!c.removed && !c.dead) { c.state = 'flee'; c.threat = { x: P.x, z: P.z }; } }, 9000); }
    return 'crawl';
  }
  if (c.state === 'cower') { c.stateT -= dt; if (c.stateT <= 0) c.state = 'flee'; return 'cower'; }
  if (c.state === 'film') { c.stateT -= dt; c.yaw += angDiff(c.yaw, Math.atan2(c.filmX - c.x, c.filmZ - c.z)) * Math.min(1, dt * 4); if (c.stateT <= 0) c.state = 'walk'; return 'film'; }
  if (c.state === 'call') {
    c.stateT -= dt; c.yaw += angDiff(c.yaw, Math.atan2(P.x - c.x, P.z - c.z)) * dt * 3;
    if (c.stateT <= 0) { c.state = 'flee'; c.threat = { x: P.x, z: P.z }; if (S.wanted < c.callLvl + 1) { addWanted(Math.max(1, c.callLvl - S.wanted)); toast('📞 Свидетель вызвал полицию', 'bad', 2000); } }
    return 'phone';
  }
  if (c.state === 'flee') {
    const dx = c.x - c.threat.x, dz = c.z - c.threat.z, d = Math.hypot(dx, dz) || 1;
    moveChar(c, dx, dz, 6.2, dt); if (collideCircle(c, .38, 1)) { c.threat.x += rand(-25, 25); c.threat.z += rand(-25, 25); }
    if (d > 70) { c.state = 'walk'; c.node = nearestNode(c.x, c.z); c.target = c.node; }
    return 'panic';
  }
  if (c.state === 'fight') {
    if (P.dead || P.car || dP > 25) { c.state = 'walk'; c.node = nearestNode(c.x, c.z); c.target = c.node; return 'idle'; }
    if (dP > 1.4) moveChar(c, P.x - c.x, P.z - c.z, 5.5, dt); else { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); c.fireCd -= dt; if (c.fireCd <= 0) { c.fireCd = .8; c.h.anim.punch = .28; c.h.anim.punchSide = !c.h.anim.punchSide; setTimeout(() => { if (!c.dead && Math.hypot(P.x - c.x, P.z - c.z) < 1.8 && !P.car) { hurtPlayer(6); sfx('punch', .6); } }, 140); } }
    return 'idle';
  }
  if (c.state === 'play') return kidThink(c, dt, dP);
  if (c.state === 'runner') { const F = c.fleeFrom && !c.fleeFrom.dead ? c.fleeFrom : P; const dx = c.x - F.x, dz = c.z - F.z, d = Math.hypot(dx, dz) || 1; c.runA = c.runA ?? Math.atan2(dx, dz); if (Math.random() < dt * .6 || d < 6) c.runA = Math.atan2(dx, dz) + rand(-.7, .7); moveChar(c, Math.sin(c.runA), Math.cos(c.runA), d < 10 ? 6.6 : 5.2, dt); if (collideCircle(c, .38, 1)) c.runA += rand(1.5, 3); if (Math.random() < dt * .15) bubble(c, pick(c.role === 'robber' ? ['Отвали, мент!', 'Не поймаешь!', 'Это не я!'] : c.thief ? ['Не догонишь!', 'Моё теперь!'] : ['Хо-хо-хо!', 'Не догонишь!', 'Я олень! Я быстрый!']), 1.4); return 'panic'; }
  if (c.state === 'actor') return c.actMode || 'idle';
  if (c.state === 'goto') { const dx = c.goto.x - c.x, dz = c.goto.z - c.z, d = Math.hypot(dx, dz); if (d > .9) { moveChar(c, dx, dz, c.goSp || 2, dt); if (collideCircle(c, .38, 1)) { c.x += rand(-.3, .3); c.z += rand(-.3, .3); } return 'idle'; } c.state = 'actor'; c.actMode = c.goMode || 'idle'; c.yaw = Math.atan2(dx, dz); if (c.onArrive) { const f = c.onArrive; c.onArrive = null; f(); } return c.actMode; }
  if (c.state === 'chaser') { const t = c.chase; if (!t || t.dead || t.removed) { c.state = 'walk'; return 'idle'; } const dd = Math.hypot(t.x - c.x, t.z - c.z); if (dd > 1.1) moveChar(c, t.x - c.x, t.z - c.z, c.walkSp || 6.3, dt); else c.yaw = Math.atan2(t.x - c.x, t.z - c.z); if (Math.random() < dt * .2) bubble(c, pick(c.role === 'grandpa' ? ['Стой, щенок!', 'Ах ты ж!', 'Сейчас как дам!', 'Молодёжь пошла…'] : ['Стоять!', 'Полиция!', 'Не уйдёшь!']), 1.3); return c.role === 'grandpa' ? 'idle' : 'panic'; }
  if (c.state === 'fan') {
    c.stateT -= dt; if (dP > 2.2 && c.stateT > 3) moveChar(c, P.x - c.x, P.z - c.z, 2.4, dt); else { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); if (!c.photo) { c.photo = 1; bubble(c, pick(['*щёлк* 📸', 'Скину в тикток!', 'Спасибо, брат!']), 2); hype(1, 'fan'); } }
    if (c.stateT <= 0 || P.car) { c.state = 'walk'; } return c.photo ? 'phone' : 'idle';
  }
  // walk along nav graph
  if (c.job === 'janitor') { const r = janitorThink(c, dt); if (r) return r; }
  if (c.follow) { const r = followThink(c, dt); if (r) return r; }
  if (c.role && c.role !== 'walker' && c.role !== 'partner') { const r = roleThink(c, dt, dP); if (r) return r; }
  let phoneWalk = false;
  if (!c.job && c.type !== 'fan' && c.role !== 'jogger' && c.role !== 'courier' && c.role !== 'drunk') { const am = pedAmbient(c, dt, dP); if (am === 'phonewalk') phoneWalk = true; else if (am) return am; }
  if (c.type === 'fan' && !c.fanDone && dP < 10 && !P.car && !P.dead) { c.fanDone = true; c.state = 'fan'; c.stateT = 7; bubble(c, pick(['Мелстрой!!! Можно фотку?', 'О, это же он!', 'Брат, сфоткаемся?']), 2); return 'idle'; }
  if (dP < 4 && !P.car && !c.said && Math.random() < dt * .6) { c.said = true; bubble(c, pick(PED_LINES), 2.2); }
  const N = NAV[c.target];
  const dx = N.x - c.x, dz = N.z - c.z, d = Math.hypot(dx, dz);
  if (d < .6) {
    // choose next edge
    const opts = NAV[c.target].nb.filter(e => e.n !== c.prev); const e = pick(opts.length ? opts : NAV[c.target].nb);
    if (e.cross) { const par = (e.cross.i + e.cross.j) % 2; const st = lightState(e.cross.axis, par); if (st !== 'r') { c.waitT = (c.waitT || 0) + dt; c.yaw += angDiff(c.yaw, Math.atan2(NAV[e.n].x - c.x, NAV[e.n].z - c.z)) * dt * 4; if (c.waitT < 20) return 'idle'; } }
    c.waitT = 0; c.prev = c.target; c.target = e.n; c.crossing = !!e.cross;
    return 'idle';
  }
  moveChar(c, dx, dz, c.crossing ? Math.max(2.3, c.walkSp || 0) : (c.walkSp || 1.6), dt);
  return phoneWalk ? 'phone' : 'idle';
}
function updFighter(c, dt, dP) {
  const isCop = c.kind === 'cop' || c.kind === 'swat';
  let hostile;
  if (isCop) hostile = S.wanted > 0;
  else if (c.kind === 'gang') { if (!c.aggro && dP < 7 && !P.car && !P.dead) { c.warnT = (c.warnT || 0) + dt; if (!c.warned) { c.warned = 1; bubble(c, pick(c.lines || GANG_LINES), 2.2); } if (c.warnT > 3.5) groupAggro(c); } else c.warnT = 0; if (gunfireT > 0 && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 25) groupAggro(c); hostile = c.aggro && dP < 70; }
  else { if (!c.aggro && dP < 30 && c.see) groupAggro(c); hostile = c.aggro; }
  if (!hostile || P.dead || P.inside) {
    if (c.guard) { const dx = c.guard.x - c.x, dz = c.guard.z - c.z; if (Math.hypot(dx, dz) > 2.5) { moveChar(c, dx, dz, 2, dt); return { mode: 'idle', aim: false }; } }
    if (isCop && c.home) { const dx = c.home.x - c.x, dz = c.home.z - c.z; if (Math.hypot(dx, dz) > 2) moveChar(c, dx, dz, 2.2, dt); }
    return { mode: 'idle', aim: false };
  }
  const tx = P.car ? P.car.x : P.x, tz = P.car ? P.car.z : P.z;
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1;
  if (c.see && isCop) { police.lastX = P.x; police.lastZ = P.z; police.seenT = 0; }
  const W = WEAPONS[c.weapon] || WEAPONS.pistol;
  const arrest = isCop && S.wanted <= 1;
  if (W.melee || arrest) {
    // v10.3: a cop who has lost sight of you goes to where you were last seen, he doesn't magically know where you are
    if (isCop && !c.see && police.seenT > 2) { const gx = police.lastX - c.x, gz = police.lastZ - c.z; if (Math.hypot(gx, gz) > 2.5) moveChar(c, gx, gz, 4.8, dt); else c.yaw += dt * .8; return { mode: 'idle', aim: false }; }
    if (d > 1.3) moveChar(c, dx, dz, isCop ? 6.4 : 6, dt);
    else { c.yaw = Math.atan2(dx, dz); c.fireCd -= dt; if (arrest && !P.car) bustT += dt * 1.3; else if (c.fireCd <= 0 && !P.car) { c.fireCd = W.rate * 2.2; c.h.anim.punch = .28; setTimeout(() => { if (!c.dead && Math.hypot(P.x - c.x, P.z - c.z) < 2.2 && !P.car) { hurtPlayer(W.dmg * .35); sfx(c.weapon === 'bat' ? 'bat' : 'punch', .7); if (c.weapon === 'bat' && Math.random() < .25) knockPlayer(dx / d * 4, 3, dz / d * 4); } }, 150); } }
    if (arrest && c.see && d < 2) bustT += 0;
    return { mode: 'idle', aim: false };
  }
  // gunfighter: engage / strafe / cover
  c.tac = c.tac || { m: 'move', t: 0, side: Math.random() < .5 ? 1 : -1 };
  const T = c.tac; T.t -= dt;
  const inRange = c.see && d < (c.kind === 'swat' ? 38 : 32);
  if (!inRange) {
    // approach last known position
    const gx = c.see ? tx : (isCop ? police.lastX : tx), gz = c.see ? tz : (isCop ? police.lastZ : tz);
    if (Math.hypot(gx - c.x, gz - c.z) > 3) moveChar(c, gx - c.x, gz - c.z, 5.6, dt); else if (isCop) { c.yaw += dt; }
    return { mode: 'idle', aim: false };
  }
  if (T.t <= 0) {
    if (T.m === 'shoot') { T.m = c.hp < (c.kind === 'enemy' ? 45 : 35) && Math.random() < .45 ? 'cover' : 'strafe'; T.t = rand(.8, 1.6); T.side = Math.random() < .5 ? 1 : -1; if (T.m === 'cover') T.spot = findCover(c, tx, tz); }
    else { T.m = 'shoot'; T.t = rand(1.2, 2.6); }
  }
  c.yaw = Math.atan2(dx, dz);
  if (T.m === 'strafe') { moveChar(c, -dz / d * T.side, dx / d * T.side, 3.6, dt, false); if (d > 18) moveChar(c, dx, dz, 2.5, dt, false); }
  else if (T.m === 'cover' && T.spot) { const sx = T.spot.x - c.x, sz = T.spot.z - c.z; if (Math.hypot(sx, sz) > .8) { moveChar(c, sx, sz, 5.5, dt); return { mode: 'idle', aim: false }; } return { mode: 'cower', aim: false }; }
  c.fireCd -= dt;
  if (T.m === 'shoot' && c.fireCd <= 0) { c.fireCd = c.boss ? .14 : c.weapon === 'uzi' ? .16 : c.kind === 'swat' ? .2 : rand(.7, 1.2); if (c.weapon === 'uzi' && Math.random() < .25) c.fireCd = .9; npcShoot(c, tx, tz, d); }
  return { mode: 'idle', aim: true };
}
function findCover(c, tx, tz) {
  let best = null, bd = 1e9;
  for (let k = 0; k < 10; k++) { const a = rand(0, 6.28), r = rand(3, 9), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (pointBlocked(x, z)) continue; if (los(x, z, tx, tz)) continue; const dd = Math.hypot(x - c.x, z - c.z); if (dd < bd) { bd = dd; best = { x, z }; } }
  return best;
}
let gunfireT = 0, gunfireX = 0, gunfireZ = 0, bustT = 0;
function npcShoot(c, tx, tz, d) {
  sfx(c.weapon === 'uzi' ? 'smg' : 'pistol', volAt(c.x, c.z) * .8);
  const a = V3(c.x + Math.sin(c.yaw) * .7, c.y + 1.45, c.z + Math.cos(c.yaw) * .7);
  c.h.anim.recoil = 1; if (c.h.anim.draw < .9) c.h.anim.draw = .9;
  const moving = P.car ? speedOf(P.car) > 8 : P.speed > 3;
  const base = c.boss ? .42 : c.kind === 'swat' ? .4 : c.kind === 'cop' ? .32 : .3;
  const hitP = base * (moving ? .55 : 1) * clamp(1.4 - d / 28, .25, 1) * (P.downT > 0 ? .5 : 1);
  const hit = Math.random() < hitP;
  const b = V3(tx + (hit ? 0 : rand(-2, 2)), (P.car ? P.car.y + 1 : P.y + 1.2) + (hit ? 0 : rand(-.5, 1)), tz + (hit ? 0 : rand(-2, 2)));
  tracer(a, b);
  if (hit) { if (P.car) { damageCar(P.car, c.boss ? 4 : 7); sparks(b.x, b.y, b.z, 3); sfx('metal', .4); if (Math.random() < .12) { hurtPlayer(5); } } else hurtPlayer(c.boss ? 6 : c.kind === 'swat' ? 8 : 7); }
  else { if (Math.random() < .3) sfx('ric', .3); }
  gunfireT = Math.max(gunfireT, 1); gunfireX = c.x; gunfireZ = c.z;
}

/* =================== TRAFFIC AI =================== */
const LANE = 3.5;
const idxOf = v => clamp(Math.round((v + HALF) / PITCH), 0, NB);
const rightOf = (dx, dz) => [-dz, dx];
function planNext(c) {
  const ai = c.ai, dx = ai.dx, dz = ai.dz;
  const along = dx ? c.x : c.z, dir = dx || dz;
  let ni = idxOf(along + dir * (PITCH / 2 + 4)); if ((roadPos(ni) - along) * dir < 11) ni = clamp(ni + dir, 0, NB);
  const ri = idxOf(dx ? c.z : c.x);
  const cx = dx ? roadPos(ni) : roadPos(ri), cz = dx ? roadPos(ri) : roadPos(ni);
  const [rx, rz] = rightOf(dx, dz);
  const S0 = { x: cx - dx * 10.8 + rx * LANE, z: cz - dz * 10.8 + rz * LANE, stop: { axis: dx ? 'x' : 'z', par: ((dx ? ni : ri) + (dx ? ri : ni)) % 2 } };
  ai.path.push(S0);
  // options
  const opts = [];
  const iIdx = dx ? ni : ri, jIdx = dx ? ri : ni; // intersection grid coords (x index, z index)
  const canGo = (ndx, ndz) => { const ii = iIdx + ndx, jj = jIdx + ndz; return ii >= 0 && ii <= NB && jj >= 0 && jj <= NB; };
  if (canGo(dx, dz)) opts.push([dx, dz], [dx, dz]);
  const [lx, lz] = [-rx, -rz]; if (canGo(rx, rz)) opts.push([rx, rz]); if (canGo(lx, lz)) opts.push([lx, lz]);
  const nd = opts.length ? pick(opts) : [-dx, -dz];
  const [nrx, nrz] = rightOf(nd[0], nd[1]);
  const E = { x: cx + nd[0] * 10.8 + nrx * LANE, z: cz + nd[1] * 10.8 + nrz * LANE };
  const straight = nd[0] === dx && nd[1] === dz;
  const Cc = straight ? { x: (S0.x + E.x) / 2, z: (S0.z + E.z) / 2 } : nd[0] === -dx && nd[1] === -dz ? { x: cx + dx * 4, z: cz + dz * 4 } : { x: cx + rx * LANE + nrx * LANE, z: cz + rz * LANE + nrz * LANE };
  if (isRound(iIdx, jIdx)) {
    // v10.3 roundabout: no light, slow down, drive around the island keeping it on the left
    delete S0.stop; S0.curve = true;
    let a0 = Math.atan2(S0.z - cz, S0.x - cx), a1 = Math.atan2(E.z - cz, E.x - cx), da = a0 - a1; while (da <= .3) da += Math.PI * 2;
    const n = Math.max(3, Math.ceil(da / .32));
    for (let k = 1; k <= n; k++) { const a = a0 - da * k / n; ai.path.push({ x: cx + Math.cos(a) * ROUND_R, z: cz + Math.sin(a) * ROUND_R, curve: true }); }
    ai.path.push({ x: E.x, z: E.z, curve: true });
  } else for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; ai.path.push({ x: u * u * S0.x + 2 * u * t * Cc.x + t * t * E.x, z: u * u * S0.z + 2 * u * t * Cc.z + t * t * E.z, curve: !straight }); }
  ai.dx = nd[0]; ai.dz = nd[1];
}
function initLaneAI(c, dx, dz) { c.ai = { mode: 'lane', dx, dz, path: [], pi: 0, cruise: rand(10, 14), stuckT: 0, bumped: 0, angry: 0 }; planNext(c); }
// back to normal lane driving after chasing someone (pick the road axis we are facing)
function relane(c) { const ai = c.ai, sx = Math.sin(c.yaw), sz = Math.cos(c.yaw); ai.dx = Math.abs(sx) > Math.abs(sz) ? Math.sign(sx) : 0; ai.dz = ai.dx ? 0 : Math.sign(sz); ai.path = []; ai.pi = 0; ai.mode = 'lane'; planNext(c); }
function spawnTraffic(type, nearX, nearZ, minD = 60, maxD = 140, driver = 'npc', force = false) {
  for (let tries = 0; tries < (force ? 300 : 24); tries++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), dirS = Math.random() < .5 ? 1 : -1;
    const dx = horiz ? dirS : 0, dz = horiz ? 0 : dirS;
    const segI = irand(0, NB - 1), along = blockMin(segI) + rand(8, BLK - 8);
    const [rx, rz] = rightOf(dx, dz);
    const x = horiz ? along : roadPos(ri) + rx * LANE, z = horiz ? roadPos(ri) + rz * LANE : along;
    const d = Math.hypot(x - nearX, z - nearZ); if (d < minD || d > maxD) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 9)) continue;
    // avoid popping in right in front of the camera
    if (!force) { _v.set(x, 1, z).project(camera); if (d < 90 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) continue; }
    const c = makeCar(type); c.x = x; c.z = z; c.yaw = Math.atan2(dx, dz); c.driver = driver; c.y = groundY(x, z);
    c.vx = dx * 8; c.vz = dz * 8;
    if (driver === 'npc') { initLaneAI(c, dx, dz); c.seedD = rand(0, 10); if (!force && type !== 'bus' && type !== 'police' && Math.random() < (TOD.night > .5 ? .14 : .06)) c.drunk = true; } else c.ai = { mode: 'chase' };
    addDriver(c, driver === 'cop' ? 'cop' : type === 'swat' ? 'swat' : 'ped');
    cars.push(c); return c;
  }
  return null;
}
function addDriver(c, kind) { const h = makeHuman(kind === 'cop' ? { shirt: 0x1a3d7c, cap: 0x14213d, shoe: 0x111111, top: 14 } : kind === 'swat' ? { shirt: 0x263238, cap: 0x111111, top: 15 } : { rand: true }); h.anim.mode = 'sit'; c.dh = h; c.dhKind = kind; }
function removeCar(c) { if (c.dh) removeHuman(c.dh); scene.remove(c.g); const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); c.removed = true; }
function carRammed(c, sp) {
  if (c.driver === 'cop' || c.patrol) { addCrime('copAssault', c.x, c.z); return; }
  if (c.driver !== 'npc' || !c.ai) return;
  if (c.ai.mode === 'lane' && sp > 4) { const r = Math.random(); if (r < .3) { c.ai.mode = 'angry'; c.ai.t = 15; if (c.dh) bubble(c, pick(['Ты чё творишь?!', 'Стой, урод!', 'Я тебя догоню!']), 2); } else if (r < .55) { c.ai.mode = 'flee'; c.ai.t = 12; } else if (r < .7) { exitDriver(c, true); } else sfx('horn', volAt(c.x, c.z)); }
}
function exitDriver(c, angry) {
  if (!c.dh) return; const [x, z] = toWorld(c, c.T.W / 2 + .9, .5);
  const kind = c.dhKind === 'cop' ? 'cop' : c.dhKind === 'swat' ? 'swat' : 'ped';
  removeHuman(c.dh); c.dh = null; c.driver = null; c.ai = null; c.thr = 0; c.brake = 1;
  const p = spawnChar(kind, x, z); if (kind === 'ped') { if (angry) { p.state = 'fight'; bubble(p, pick(['Вылезай, поговорим!', 'Ты мне машину помял!']), 2); } else panicChar(p, P.x, P.z); }
  return p;
}
function aiLane(c, dt) {
  const ai = c.ai; const sp = fwdSpeed(c);
  if (ai.path.length - ai.pi < 4) planNext(c);
  // pure pursuit
  const look = 3.5 + Math.abs(sp) * .35;
  while (ai.pi < ai.path.length - 1 && Math.hypot(ai.path[ai.pi].x - c.x, ai.path[ai.pi].z - c.z) < look) ai.pi++;
  if (ai.pi > 30) { ai.path.splice(0, ai.pi); ai.pi = 0; }
  const tp = ai.path[ai.pi];
  const want = Math.atan2(tp.x - c.x, tp.z - c.z);
  c.steer = clamp(-angDiff(c.yaw, want) * 2.4, -1, 1);
  // off path -> recover
  if (Math.hypot(tp.x - c.x, tp.z - c.z) > 22) { const dx = Math.abs(Math.sin(c.yaw)) > Math.abs(Math.cos(c.yaw)) ? Math.sign(Math.sin(c.yaw)) : 0, dz = dx ? 0 : Math.sign(Math.cos(c.yaw)); ai.dx = dx; ai.dz = dz; ai.path = []; ai.pi = 0; planNext(c); }
  // v10.3 drunk drivers weave, speed up and slow down, run red lights
  if (c.drunk) { c.steer = clamp(c.steer + Math.sin(GT.t * 1.7 + c.seedD) * .45 + Math.sin(GT.t * .53 + c.seedD * 2) * .3, -1, 1); if (Math.random() < dt * .15) { sfx('horn', volAt(c.x, c.z) * .4); if (c.dh && Math.random() < .5) bubble(c.dh, pick(['ИК!', 'Я в норме!!!', 'Дорогу королю!', '🍺🍺🍺']), 1.6); } }
  // target speed
  let target = ai.mode === 'flee' ? 24 : ai.cruise * (c.drunk ? 1 + Math.sin(GT.t * .7 + c.seedD) * .45 : 1);
  if (ai.pulled > 0) { ai.pulled -= dt; target = 0; }
  for (let k = ai.pi; k < Math.min(ai.path.length, ai.pi + 4); k++) if (ai.path[k].curve) target = Math.min(target, 7.5);
  // traffic light
  if (ai.mode !== 'flee' && !(c.drunk && c.seedD % 2 < 1)) for (let k = ai.pi; k < Math.min(ai.path.length, ai.pi + 3); k++) {
    const p = ai.path[k]; if (!p.stop) continue; const dd = Math.hypot(p.x - c.x, p.z - c.z);
    const st = lightState(p.stop.axis, p.stop.par);
    if (st === 'r' || (st === 'y' && dd > 9)) target = Math.min(target, dd < 1.5 ? 0 : Math.sqrt(2 * 5 * Math.max(0, dd - 1.5)));
    if (dd < 1.5 && k === ai.pi && st === 'g') ai.pi++;
    break;
  }
  // obstacles ahead
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let block = 99, blocker = null;
  const chk = (ox, oz, r, who) => { const rx = ox - c.x, rz = oz - c.z; const f = rx * fx + rz * fz, s = Math.abs(rx * fz - rz * fx); if (f > 1 && f < 18 && s < r && f < block) { block = f; blocker = who; } };
  for (const o of cars) if (o !== c) chk(o.x, o.z, 2.2, o);
  if (!P.car && !P.inside) chk(P.x, P.z, 1.5, 'player');
  for (const hch of chars) if (!hch.dead && hch.downT <= 0) chk(hch.x, hch.z, 1.3, hch);
  const gap = c.T.L / 2 + 2.5;
  if (block < 99) target = Math.min(target, Math.max(0, (block - gap) * 1.1));
  if (blocker && block < 9 && Math.abs(sp) < 1) { ai.stuckT += dt; if (ai.stuckT > 3 && Math.random() < dt) sfx('horn', volAt(c.x, c.z) * .5); if (ai.stuckT > 9 && blocker !== 'player' && blocker.dead) { ai.stuckT = 0; } } else ai.stuckT = 0;
  if (ai.mode === 'flee') { ai.t -= dt; if (ai.t <= 0) ai.mode = 'lane'; }
  if (ai.bumped > 0) { ai.bumped -= dt; target = 0; }
  // gunfire -> flee/abandon
  if (gunfireT > 0 && ai.mode === 'lane' && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 30 && Math.random() < dt * 2) { if (Math.random() < .35) { exitDriver(c, false); return; } ai.mode = 'flee'; ai.t = 10; }
  const err = target - sp;
  c.thr = err > .5 ? clamp(err / 4, .25, 1) : err < -1 ? -1 : 0; c.brake = target < .3 && sp < 2 ? 1 : 0; c.hand = false;
}
function aiPursue(c, dt, aggressive = 1, T = null) {
  // v10.4: some cop cars aim where you will be (cut you off) instead of tailing you
  if (c.leadK === undefined) c.leadK = Math.random() < .35 ? 1.8 : .6; const lead = c.driver === 'cop' ? c.leadK : .6;
  const tc = T || P.car, tx = T && T.isPt ? T.x : tc ? tc.x + tc.vx * lead : P.x, tz = T && T.isPt ? T.z : tc ? tc.z + tc.vz * lead : P.z;
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  let want = Math.atan2(dx, dz);
  // avoid buildings: probe
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), spd = fwdSpeed(c), pr = 6 + Math.abs(spd) * .4;
  const lb = pointBlocked(c.x + Math.sin(c.yaw + .4) * pr, c.z + Math.cos(c.yaw + .4) * pr), rb = pointBlocked(c.x + Math.sin(c.yaw - .4) * pr, c.z + Math.cos(c.yaw - .4) * pr);
  if (lb && !rb) want = c.yaw - .9; else if (rb && !lb) want = c.yaw + .9;
  const diff = angDiff(c.yaw, want);
  let thr = 1;
  if (!tc && d < 14) thr = d < 9 ? -.6 : .2;
  if (Math.abs(diff) > 1.7 && d < 25) thr = -.7;
  c.stuckT = (c.stuckT || 0) + (Math.abs(spd) < 1.5 && c.thr > .3 ? dt : -dt); c.stuckT = Math.max(0, c.stuckT);
  if (c.stuckT > 1.2) { c.revT = 1.3; c.stuckT = 0; }
  if (c.revT > 0) { c.revT -= dt; c.thr = -1; c.steer = diff > 0 ? 1 : -1; c.brake = 0; return; }
  c.thr = thr * aggressive; c.steer = clamp(-diff * 2.2, -1, 1); c.brake = !tc && d < 10 ? 1 : 0; c.hand = Math.abs(diff) > 1 && spd > 14;
  return d;
}

/* =================== POLICE DIRECTOR =================== */
let copSpawnT = 0, roadblockT = 20, heli = null, bustRelaxT = 0;
function updPolice(dt) {
  if (crimeCd > 0) crimeCd -= dt;
  if (P.inside) { police.seenT += dt; return; }
  const w = S.wanted;
  const copCars = cars.filter(c => (c.type === 'police' || c.type === 'swat') && c.driver === 'cop');
  const footCops = chars.filter(c => (c.kind === 'cop' || c.kind === 'swat') && !c.dead);
  copSpawnT -= dt;
  if (w > 0 && copSpawnT <= 0) {
    copSpawnT = 5; // v10.3: police is less sticky
    const wantCars = [0, 1, 2, 3, 5, 6][w], wantFoot = [0, 1, 2, 3, 5, 7][w]; // v10.5: bigger car chases from 2 stars
    if (copCars.length < wantCars) spawnTraffic(w >= 5 && !copCars.some(c => c.type === 'swat') ? 'swat' : 'police', police.lastX, police.lastZ, 60, 120, 'cop');
    if (footCops.length < wantFoot) {
      for (let t = 0; t < 10; t++) { const a = rand(0, 6.28), r = rand(40, 60), x = police.lastX + Math.sin(a) * r, z = police.lastZ + Math.cos(a) * r; if (!pointBlocked(x, z) && Math.abs(x) < HALF && Math.abs(z) < HALF) { _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) continue; spawnChar(w >= 4 && Math.random() < .5 ? 'swat' : 'cop', x, z); break; } }
    }
  }
  // roadblocks
  if (w >= 3 && P.car && speedOf(P.car) > 10) { roadblockT -= dt; if (roadblockT <= 0) { roadblockT = 30; makeRoadblock(); } }
  // helicopter
  if (w >= 3 && !heli) spawnHeli(); if (heli) updHeli(dt);
  // seen / evade
  if (w > 0) {
    const seen = copSees(P.x, P.z, 38);
    if (seen) { police.seenT = 0; police.lastX = P.x; police.lastZ = P.z; police.evadeT = 0; }
    else { police.seenT += dt; police.evadeT += dt; }
    const R = searchR(); const outside = Math.hypot(P.x - police.lastX, P.z - police.lastZ) > R;
    if (police.evadeT > (outside ? 4 : 11 + w * 3)) { S.wanted = 0; police.evadeT = 0; updHud(); toast('😎 Оторвался от мусоров', 'good'); chatMsg('ОТОРВАЛСЯ!!! 🔥', 'hot'); hype(8, 'evade'); }
  }
  if (loops.siren) { let near = 999; for (const c of copCars) near = Math.min(near, Math.hypot(c.x - P.x, c.z - P.z)); setLoop('siren', w > 0 && near < 90 ? .06 * (1 - near / 90) : 0, (GT.t % 1) < .5 ? 720 : 960); }
  if (bustT > 1.6 && w <= 1 && !P.car && P.downT <= 0) { bustT = 0; die('busted'); }
  bustT = Math.max(0, bustT - dt * .4);
}
const searchR = () => 45 + S.wanted * 12;
function makeRoadblock() {
  const c = P.car; const s = speedOf(c); const vx = c.vx / s, vz = c.vz / s;
  const ax = P.x + vx * 75, az = P.z + vz * 75; const horiz = Math.abs(vx) > Math.abs(vz);
  const ri = idxOf(horiz ? az : ax); const rp = roadPos(ri);
  const along = horiz ? ax : az; if (Math.abs(along) > HALF - 10) return;
  for (const off of [-2.6, 2.6]) {
    const x = horiz ? along : rp + off, z = horiz ? rp + off : along;
    if (pointBlocked(x, z)) continue;
    const pc = makeCar('police'); pc.x = x; pc.z = z; pc.yaw = horiz ? 0 : Math.PI / 2; pc.y = groundY(x, z); pc.driver = null; pc.roadblock = true; cars.push(pc);
    const cop = spawnChar('cop', x + (horiz ? -3 * Math.sign(vx) : 0), z + (horiz ? 0 : -3 * Math.sign(vz))); cop.home = { x: cop.x, z: cop.z };
  }
  if (S.wanted >= 2) addSpikes(horiz ? along - Math.sign(vx) * 10 : rp, horiz ? rp : along - Math.sign(vz) * 10, horiz);
  toast('🚧 Впереди блокпост!', 'bad', 1800);
}
function spawnHeli() {
  const g = new THREE.Group(); const m = new THREE.MeshPhongMaterial({ color: 0x1a237e, shininess: 60 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), m); b.scale.set(1, .9, 1.6); g.add(b);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, 4.5), m); tail.position.set(0, .3, -3.6); g.add(tail);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), glassMat); glass.position.set(0, .2, 1.1); glass.scale.set(1, .8, 1); g.add(glass);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(9, .06, .3), plastic); rotor.position.y = 1.5; g.add(rotor);
  const r2 = rotor.clone(); r2.rotation.y = Math.PI / 2; rotor.add(r2);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.4, .15), plastic); tr.position.set(.2, .5, -5.7); g.add(tr);
  for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, 3), plastic); sk.position.set(s * .9, -1.4, 0); g.add(sk); }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(6, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff8d0, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide })); cone.position.y = -15; g.add(cone);
  g.traverse(o => { if (o.isMesh && o !== cone) o.castShadow = true; });
  scene.add(g);
  heli = { g, rotor, tr, cone, x: P.x + 120, z: P.z + 120, y: 35, yaw: 0, hp: 500, dead: false, fireCd: 2, vy: 0, kind: 'heli' };
  toast('🚁 Полицейский вертолёт!', 'bad', 2000); chatMsg('ВЕРТОЛЁТ 😱😱😱', 'hot');
}
function updHeli(dt) {
  const H = heli; H.rotor.rotation.y += dt * 30; H.tr.rotation.x += dt * 40;
  if (H.dead) { H.vy -= 15 * dt; H.y += H.vy * dt; H.yaw += dt * 4; if (Math.random() < dt * 30) fire(H.x, H.y, H.z, 2); if (H.y <= groundY(H.x, H.z) + 1) { explosion(H.x, H.y, H.z, 12, 'player', null); sfx('boom', 1); scene.remove(H.g); heli = null; chatMsg('ВЕРТОЛЁТ СБИТ!!! 💀💀', 'hot'); hype(20, 'heli'); } H.g.position.set(H.x, H.y, H.z); H.g.rotation.set(.3, H.yaw, .4); return; }
  if (S.wanted < 3) { H.y += dt * 6; H.x += dt * 20; if (H.y > 90) { scene.remove(H.g); heli = null; } else H.g.position.set(H.x, H.y, H.z); return; }
  const tx = (P.car ? P.car.x : P.x) - 14, tz = (P.car ? P.car.z : P.z) - 14;
  H.x = lerp(H.x, tx, dt * .35); H.z = lerp(H.z, tz, dt * .35); H.y = lerp(H.y, 28, dt * .5);
  H.yaw += angDiff(H.yaw, Math.atan2(P.x - H.x, P.z - H.z)) * dt;
  H.g.position.set(H.x, H.y, H.z); H.g.rotation.set(.12, H.yaw, Math.sin(GT.t) * .05);
  H.cone.visible = TOD.night > .3; H.cone.lookAt(P.x, 0, P.z); H.cone.rotateX(-Math.PI / 2); H.cone.position.set(0, 0, 0); H.cone.translateY(-15);
  H.fireCd -= dt; if (H.fireCd <= 0 && !P.inside) { H.fireCd = 1.3; const fake = { x: H.x, z: H.z, y: H.y - 3, yaw: H.yaw, h: { anim: {} }, kind: 'cop', weapon: 'uzi' }; npcShoot(fake, P.car ? P.car.x : P.x, P.car ? P.car.z : P.z, 30); }
  if (loops.rotor) setLoop('rotor', clamp(.25 - Math.hypot(H.x - P.x, H.z - P.z) / 400, 0, .25), 90 + Math.sin(GT.t * 40) * 10);
}

/* =================== GANGS =================== */
function updGangs() {
  if (P.inside) return;
  const near = gangZone(P.x, P.z) || (Math.abs(P.x - roadPos(1)) < 120 && P.z > roadPos(5) - 60);
  const gs = chars.filter(c => c.kind === 'gang' && !c.dead);
  if (near && gs.length < 9) {
    const X0 = roadPos(0), X1 = roadPos(2), Z0 = roadPos(5), Z1 = roadPos(8);
    for (let t = 0; t < 6; t++) { const x = rand(X0 + 8, X1 - 8), z = rand(Z0 + 8, Z1 - 8); if (pointBlocked(x, z) || Math.hypot(x - P.x, z - P.z) < 30) continue; _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1 && Math.hypot(x - P.x, z - P.z) < 70) continue; const g = spawnChar('gang', x, z, { guard: { x, z } }); for (let k = 0; k < 2; k++) spawnChar('gang', x + rand(-2, 2), z + rand(-2, 2), { guard: { x: x + rand(-2, 2), z: z + rand(-2, 2) } }); break; }
  }
}
