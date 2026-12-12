
/* =================== v5: LIVING CITY — NPC roles, street events, police life =================== */
// ped roles: each ped gets a daily routine on top of the nav-walk
const ROLES = [['walker', 30], ['shopper', 14], ['jogger', 8], ['smoker', 8], ['courier', 6], ['phoner', 8], ['drunk', 4], ['tourist', 5], ['couple', 9], ['dogwalker', 0]];
function pickRole() {
  let tot = 0; for (const [r, w] of ROLES) tot += r === 'drunk' && TOD.night > .5 ? w * 3 : w;
  let x = Math.random() * tot;
  for (const [r, w0] of ROLES) { const w = r === 'drunk' && TOD.night > .5 ? w0 * 3 : w0; if ((x -= w) <= 0) return r; }
  return 'walker';
}
function roleLook(role, look) {
  if (role === 'jogger') Object.assign(look, { top: 6, bottom: 6, shirt: pick([0x1565c0, 0xd32f2f, 0x212121, 0x6a1b9a, 0x00897b]), pants: 0x212121, shoe: 0xf5f5f5, hat: pick(['beanie', 'none']), coat: false, scarf: false });
  if (role === 'courier') Object.assign(look, { backpack: pick([0xffd600, 0x43a047, 0xff6d00]), shirt: 0x263238, top: 7, hat: 'none', coat: false });
  if (role === 'tourist') Object.assign(look, { top: 4, glasses: Math.random() < .5, backpack: 0x5d4037, hat: 'beanie' });
  if (role === 'drunk') Object.assign(look, { top: 9, hat: pick(['ushanka', 'none']), face: 3 });
  return look;
}
const DRUNK_LINES = ['Ик… С Новым годом, брат!', 'Я тебя уважаю…', 'Где мой подъезд?..', 'Мелстрой, дай сотку…', 'Ёлочка, гори!', 'Всё нормально, я трезвый!'];
const SHOP_LINES = ['Мандарины подорожали…', 'Икру взяла!', 'Шампанское по акции!', 'Подарки, подарки…'];
const FILM_LINES = ['Снимаю! В тикток!', 'Ахах, жесть', 'Это Мелстрой?!', 'Народ, смотрите!'];

function initRole(c) {
  c.role = c.role || 'walker';
  if (c.role === 'jogger') c.walkSp = rand(3.3, 4.1);
  if (c.role === 'courier') c.walkSp = 2.5;
  if (c.role === 'drunk') c.walkSp = 1.0;
  if (c.role === 'tourist') c.walkSp = 1.25;
  c.roleT = rand(6, 25);
}
// returns an anim mode to override the walk, or null to keep walking
function roleThink(c, dt, dP) {
  c.roleT -= dt;
  switch (c.role) {
    case 'shopper': {
      if (c.shopSt === 'go') {
        const d = c.shopDoor, dx = d.x - c.x, dz = d.z - c.z, dd = Math.hypot(dx, dz);
        if (dd > 1.4 && c.roleT > -40) { moveChar(c, dx, dz, 1.7, dt); if (collideCircle(c, .38, 1)) c.roleT -= dt * 8; return 'idle'; }
        c.shopSt = 'in'; c.hidden = true; c.roleT = rand(8, 22); return 'idle';
      }
      if (c.shopSt === 'in') {
        if (c.roleT > 0) return 'idle';
        c.hidden = false; c.shopSt = null; c.h.bagOn = true; c.x += c.shopDoor.nx * 1.6; c.z += c.shopDoor.nz * 1.6; c.node = nearestNode(c.x, c.z); c.target = c.node; c.roleT = rand(30, 60);
        if (Math.random() < .3) bubble(c, pick(SHOP_LINES), 2);
        return 'idle';
      }
      if (c.roleT <= 0 && !c.h.bagOn) {
        let best = null, bd = 45; for (const d of doors) { if (d.kind !== 'shop') continue; const k = Math.hypot(d.x - c.x, d.z - c.z); if (k < bd) { bd = k; best = d; } }
        if (best) { c.shopSt = 'go'; c.shopDoor = best; c.roleT = 0; } else c.roleT = rand(10, 20);
      }
      return null;
    }
    case 'smoker': {
      if (c.smokeT > 0) {
        c.smokeT -= dt;
        if (Math.random() < dt * .9 && Math.sin(c.h.anim.t * .9) < -.5) { const hx = c.x + Math.sin(c.yaw) * .25, hz = c.z + Math.cos(c.yaw) * .25; smokeP.emit(hx, c.y + 1.62, hz, rand(-.2, .2), .5, rand(-.2, .2), 0xdddddd, .5, 1.6, .35, 2); }
        if (TOD.night > .3) { const [cx, cz] = [c.x + Math.sin(c.yaw + .4) * .3, c.z + Math.cos(c.yaw + .4) * .3]; lg(cx, c.y + 1.25 + Math.max(0, Math.sin(c.h.anim.t * .9)) ** 3 * .35, cz, 0xff6f00, .25, .9); }
        return 'smoke';
      }
      if (c.roleT <= 0) { c.smokeT = rand(15, 35); c.roleT = rand(25, 60); c.yaw += rand(-1, 1); }
      return null;
    }
    case 'phoner': {
      if (c.roleT <= 0) { c.callT = rand(6, 14); c.roleT = rand(20, 40); if (dP < 12 && Math.random() < .5) bubble(c, pick(['Да, мам, всё хорошо…', 'Алло? Алло?!', 'Слышь, я Мелстроя видел!', 'Купи хлеба, ага']), 2.5); }
      if (c.callT > 0) { c.callT -= dt; return c.callT % 6 < 3 ? 'phone' : 'talk'; }
      return null;
    }
    case 'drunk': {
      c.yaw += Math.sin(GT.t * 1.3 + c.x) * dt * 1.5;
      if (dP < 6 && c.roleT <= 0 && !P.car) { c.roleT = rand(6, 12); bubble(c, pick(DRUNK_LINES), 2.4); }
      if (Math.random() < dt * .03 && groundY(c.x, c.z) > 0) { startRagdoll(c.h, Math.sin(c.yaw) * 1.5, 1, Math.cos(c.yaw) * 1.5, rand(-1, 1)); c.downT = 2.6; bubble(c, 'Опа…', 1.2); }
      if (Math.floor(GT.t / 7 + c.x) % 3 === 0) return 'drunk';
      return null;
    }
    case 'tourist': {
      if (c.roleT <= 0) { c.photoT = rand(3, 6); c.roleT = rand(14, 30); }
      if (c.photoT > 0) { c.photoT -= dt; if (c.photoT < .1 && Math.random() < .5) sfx('pop', volAt(c.x, c.z) * .3); return 'film'; }
      return null;
    }
  }
  return null;
}
// partner of a couple walks next to the leader
function followThink(c, dt) {
  const L = c.follow; if (!L || L.removed || L.dead || L.state !== 'walk' || L.hidden) { c.follow = null; return null; }
  const tx = L.x + Math.cos(L.yaw) * .75, tz = L.z - Math.sin(L.yaw) * .75, dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  if (d > .15) moveChar(c, dx, dz, clamp(d * 3, .4, (L.walkSp || 1.6) * 1.3), dt, false);
  c.yaw += angDiff(c.yaw, L.yaw) * Math.min(1, dt * 6);
  if (L.speed < .1) { c.yaw += angDiff(c.yaw, Math.atan2(L.x - c.x, L.z - c.z)) * Math.min(1, dt * 4); return Math.floor(GT.t / 3 + c.x) % 2 ? 'talk' : 'idle'; }
  return 'idle';
}
// witnesses film crimes on their phones
function filmCrime(x, z) {
  let n = 0;
  for (const c of chars) { if (c.kind !== 'ped' || c.dead || c.hidden || c.state !== 'walk' || n > 2) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < 22 && d > 5 && Math.random() < .35) { c.state = 'film'; c.stateT = rand(4, 8); c.filmX = x; c.filmZ = z; n++; if (Math.random() < .5) bubble(c, pick(FILM_LINES), 1.8); } }
}

/* ---------- street events ---------- */
let eventT = 45, thief = null, busker = null;
function startThief() {
  const vic = chars.find(c => c.kind === 'ped' && !c.dead && c.state === 'walk' && !c.hidden && c.h.fem && Math.hypot(c.x - P.x, c.z - P.z) < 45 && Math.hypot(c.x - P.x, c.z - P.z) > 12);
  if (!vic) return false;
  const t = spawnChar('ped', vic.x - Math.sin(vic.yaw) * 4, vic.z - Math.cos(vic.yaw) * 4, { look: { shirt: 0x212121, pants: 0x212121, hat: 'hood', top: 8, face: 4, female: false } });
  t.role = 'thief'; t.state = 'runner'; t.runA = Math.atan2(t.x - P.x, t.z - P.z); t.keep = true; t.h.bagOn = true; t.thief = true; t.hp = 40;
  vic.h.bagOn = false; vic.state = 'call'; vic.stateT = 3; vic.callLvl = 0; bubble(vic, 'Держи вора!!! Сумку украли!', 3.5); sfx('scream', volAt(vic.x, vic.z));
  thief = { c: t, t: 40 }; toast('👜 <b>Карманник!</b> Догони и вырубай', '', 3000); hype(2, 'fan');
  return true;
}
function thiefCaught(c) {
  if (!thief || thief.c !== c || thief.done) return;
  thief.done = true; S.money += 400; updHud(); sfx('cash'); toast('🦸 Вор пойман! Бабушка благодарит: <b>+400 ₽</b>', 'good', 3000); hype(10, 'hero'); chatMsg(pick(['ГЕРОЙ!!!', 'Мелстрой — Бэтмен 🦇', 'вот это по-нашему']), 'hot');
}
function initLife2() {
  // a street musician near the yolka
  const Y = POI.yolka || POI.park; if (!Y) return;
  const b = spawnChar('ped', Y.x + 9, Y.z + 7, { look: { guitar: true, hat: 'ushanka', top: 3, shirt: 0x6d4c41, face: 5 } });
  b.role = 'busker'; b.state = 'actor'; b.actMode = 'busk'; b.keep = true; b.yaw = Math.atan2(Y.x - b.x, Y.z - b.z) + Math.PI; b.paid = 0;
  busker = b;
}
function nearBusker() { return busker && !busker.dead && !busker.removed && !P.car && Math.hypot(busker.x - P.x, busker.z - P.z) < 2.6 ? busker : null; }
function donateBusker() {
  if (S.money < 50) return toast('Нет даже полтинника…', 'bad', 1500);
  S.money -= 50; busker.paid++; updHud(); sfx('cash'); hype(2, 'fan');
  bubble(busker, pick(['Спасибо, брат! 🎸', 'Для тебя — хит!', 'Мелстрой, ты легенда!', 'На струны хватит!']), 2.2);
  if (busker.paid === 5) { toast('🎸 Музыкант посвятил тебе песню. Респект района <b>+</b>', 'good', 2600); hype(8, 'fan'); }
}
let noteT = 0;
function updLife2(dt) {
  // events
  eventT -= dt;
  if (eventT <= 0) { eventT = rand(70, 140); if (!P.inside && !CS.on && !RT.run && S.wanted === 0) startThief(); }
  if (thief) {
    const c = thief.c; thief.t -= dt;
    if (!thief.done && (c.dead || c.downT > 0)) { thiefCaught(c); c.keep = false; }
    if (c.removed || thief.t <= 0 || (thief.done && thief.t < 30)) { if (!thief.done && !c.removed && !c.dead) toast('Вор скрылся…', '', 1500); c.keep = false; thief = null; }
    else if (!thief.done && Math.random() < dt * .2) bubble(c, pick(['Не догонишь!', 'Моё теперь!', 'Отвали!']), 1.3);
  }
  // busker notes
  if (busker && !busker.dead && Math.hypot(busker.x - P.x, busker.z - P.z) < 30) { noteT -= dt; if (noteT <= 0) { noteT = rand(1.2, 2.4); bubble(busker, pick(['♪', '♫', '♪♫']), 1.2, 'bub note', 2.4); } }
  updCopsLife(dt); updEvents(dt); updJob2(dt);
}

/* ---------- police life: patrols, megaphone, radio, spikes ---------- */
const MEGA = ['🚨 Водитель, остановитесь!', '🚨 Прижмитесь к обочине!', '🚨 Мелстрой, мы знаем, что это ты!', '🚨 Сопротивление бесполезно!', '🚨 Стой, стрелять буду!'];
const RADIO = { 1: ['📻 Всем постам: нарушитель, приметы — Мелстрой.', '📻 Экипаж 02, проверьте район.'], 2: ['📻 Подозреваемый опасен, работаем по плану «Перехват».'], 3: ['📻 Ставим блокпосты, вертолёт на подходе!'], 4: ['📻 Вызываем спецназ! Повторяю, спецназ!'], 5: ['📻 Все экипажи города — на задержание!!!'] };
let lastWanted = 0, megaT = 4, patrolT = 5;
const spikes = [];
const spikeMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, metalness: .8, roughness: .35 });
function addSpikes(x, z, horiz) {
  const g = new THREE.Group(); const L = 7.5;
  const base = new THREE.Mesh(new THREE.BoxGeometry(horiz ? .5 : L, .06, horiz ? L : .5), lam(0x212121)); base.position.y = .03; g.add(base);
  const sp = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .14, 4), spikeMat, 30);
  for (let i = 0; i < 30; i++) { const t = (i / 29 - .5) * L; _m4.makeTranslation(horiz ? (i % 2 ? .12 : -.12) : t, .12, horiz ? t : (i % 2 ? .12 : -.12)); sp.setMatrixAt(i, _m4); }
  g.add(sp); g.position.set(x, groundY(x, z), z); scene.add(g);
  spikes.push({ g, x, z, horiz, L, t: 90 });
}
function updCopsLife(dt) {
  // radio chatter when stars go up
  if (S.wanted > lastWanted && RADIO[S.wanted]) { toast(pick(RADIO[S.wanted]), 'bad', 2600); for (const c of cars) if (c.patrol && c.driver === 'npc' && Math.hypot(c.x - P.x, c.z - P.z) < 140) { c.driver = 'cop'; c.ai = { mode: 'chase' }; } }
  lastWanted = S.wanted;
  // megaphone from cop cars close behind
  megaT -= dt;
  if (megaT <= 0 && S.wanted > 0) { megaT = rand(6, 10); const cc = cars.find(c => c.driver === 'cop' && Math.hypot(c.x - P.x, c.z - P.z) < 28); if (cc) { bubble(cc, pick(MEGA), 2.4, 'bub mega', 3); sfx('horn', volAt(cc.x, cc.z) * .5); } }
  // patrol cars cruise the streets when calm
  patrolT -= dt;
  if (patrolT <= 0 && !P.inside) {
    patrolT = 8;
    const n = cars.filter(c => c.patrol && !c.dead).length;
    if (S.wanted === 0 && n < 2 && !CS.on) { const c = spawnTraffic('police', P.x, P.z, 70, 150, 'npc'); if (c) { c.patrol = true; if (c.dh) removeHuman(c.dh); addDriver(c, 'cop'); } }
  }
  for (const c of cars) if (c.patrol && c.driver === 'npc' && c.dh && c.dhKind === 'cop' && S.wanted === 0 && Math.random() < dt * .02 && Math.hypot(c.x - P.x, c.z - P.z) < 30) bubble(c, pick(['📻 Тихо в районе.', '📻 Патруль, приём.', '🍩 Пончиков бы…']), 2, 'bub mega', 3);
  // spikes
  for (let i = spikes.length - 1; i >= 0; i--) {
    const s = spikes[i]; s.t -= dt;
    if (s.t <= 0 || Math.hypot(s.x - P.x, s.z - P.z) > 200) { scene.remove(s.g); spikes.splice(i, 1); continue; }
    for (const c of cars) {
      if (c.roadblock || speedOf(c) < 2) continue;
      for (let k = 0; k < 4; k++) { if (c.tyrePop[k] || c.wheelOff[k]) continue; const [wx, wz] = toWorld(c, ...c.wheelsL[k]); if (Math.abs((s.horiz ? wx : wz) - (s.horiz ? s.x : s.z)) < .35 && Math.abs((s.horiz ? wz : wx) - (s.horiz ? s.z : s.x)) < s.L / 2) { popTyre(c, k); if (c === P.car) toast('💥 Шипы! Колёса пробиты', 'bad', 1800); } }
    }
  }
}
