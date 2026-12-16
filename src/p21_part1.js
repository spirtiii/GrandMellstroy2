
/* =================== v9: from part 1 — goose, hares, crazy grandpa, bribes, achievements,
   bus stops + minibus job, kiosks, billboards, phone booths =================== */

/* ---------- critters: an angry goose and park hares ---------- */
const critters = [];
function makeGoose(x, z) {
  const g = new THREE.Group(), W = lam(0xf5f5f5), O = lam(0xff8f00);
  const body = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), W); body.scale.set(1, .8, 1.4); body.position.y = .42; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .45, 6), W); neck.position.set(0, .72, .28); neck.rotation.x = .35; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), W); head.position.set(0, .95, .38); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.05, .16, 6).rotateX(Math.PI / 2), O); beak.position.set(0, .93, .5); g.add(beak);
  const legs = []; for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * .1, .3, 0); const lm = new THREE.Mesh(new THREE.BoxGeometry(.04, .3, .04), O); lm.position.y = -.15; l.add(lm); g.add(l); legs.push(l); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
  const c = { k: 'goose', g, legs, head, neck, x, z, yaw: 0, ph: 0, st: 'graze', t: 0, hp: 30, home: { x, z } }; critters.push(c); return c;
}
function makeHare(x, z) {
  const g = new THREE.Group(), M = lam(pick([0xd7ccc8, 0xbcaaa4, 0xf5f5f5]));
  const body = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), M); body.scale.set(.9, .85, 1.3); body.position.y = .22; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), M); head.position.set(0, .36, .22); g.add(head);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.04, .24, .07), M); e.position.set(s * .05, .55, .18); e.rotation.x = -.2; g.add(e); }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), lam(0xffffff)); tail.position.set(0, .26, -.26); g.add(tail);
  scene.add(g); const c = { k: 'hare', g, x, z, yaw: rand(0, 6), ph: rand(0, 6), st: 'sit', t: rand(1, 4), hp: 10, home: { x, z } }; critters.push(c); return c;
}
function initCritters() {
  const pk = POI.park; if (!pk) return;
  for (let i = 0; i < 2; i++) makeGoose(pk.x + rand(-20, 20), pk.z + rand(-20, 20));
  for (let i = 0; i < 6; i++) makeHare(pk.x + rand(-28, 28), pk.z + rand(-28, 28));
}
function hitCritter(x, z, r, dmg) { if (typeof hitDog === 'function') hitDog(x, z, r, dmg); for (const c of critters) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r) { c.hp -= dmg; if (c.k === 'goose' && c.hp > 0) { c.st = 'attack'; c.t = 12; } if (c.hp <= 0) { c.dead = true; c.g.rotation.z = Math.PI / 2; c.g.position.y = .1; hype(1, 'fun'); } } }
function updCritters(dt) {
  for (const c of critters) {
    if (c.dead) continue;
    const dP = Math.hypot(P.x - c.x, P.z - c.z); c.g.visible = dP < 120 && !P.inside; if (!c.g.visible) continue;
    c.t -= dt; let sp = 0, tx = c.x, tz = c.z;
    if (c.k === 'goose') {
      if (c.st === 'graze') { if (c.t <= 0) { c.t = rand(2, 5); c.gx = c.home.x + rand(-6, 6); c.gz = c.home.z + rand(-6, 6); } tx = c.gx ?? c.x; tz = c.gz ?? c.z; sp = .7; if (dP < 5 && !P.car && Math.random() < dt * .6) { c.st = 'attack'; c.t = rand(7, 12); bubble(c, 'ГА-ГА-ГА!!!', 1.5); sfx('honk', volAt(c.x, c.z) * .8); } }
      else { tx = P.x; tz = P.z; sp = P.car ? 0 : 5.2; if (Math.random() < dt * 1.4) { bubble(c, pick(['ГА!', 'ГАААА!', 'ШШШШ!']), .9); sfx('honk', volAt(c.x, c.z) * .6); }
        if (dP < .9 && !P.car && GT.t - (c.bite || 0) > .8) { c.bite = GT.t; hurtPlayer(4); P.h.anim.flinch = .4; sfx('punch', .5); ach('goose'); if (Math.random() < .25) chatMsg(pick(['ГУСЬ АТАКУЕТ 😂', 'беги от гуся', 'гусь — босс района']), 'hot'); }
        if (c.t <= 0 || dP > 30) c.st = 'graze'; }
      c.neck.rotation.x = c.st === 'attack' ? 1.1 : .35 + Math.sin(GT.t * 2 + c.ph) * .2; c.head.position.set(0, c.st === 'attack' ? .78 : .95, c.st === 'attack' ? .5 : .38);
    } else {
      if (c.st === 'sit') { if (dP < 7 || c.t <= 0) { c.st = 'hop'; c.t = rand(1.5, 3); c.hopA = dP < 7 ? Math.atan2(c.x - P.x, c.z - P.z) + rand(-.6, .6) : rand(0, 6.28); } }
      else { sp = dP < 10 ? 6 : 2.5; tx = c.x + Math.sin(c.hopA) * 5; tz = c.z + Math.cos(c.hopA) * 5; if (Math.hypot(c.x - c.home.x, c.z - c.home.z) > 30) c.hopA = Math.atan2(c.home.x - c.x, c.home.z - c.z); if (c.t <= 0) { c.st = 'sit'; c.t = rand(2, 6); } }
    }
    if (sp > 0) {
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d > .3) { const want = Math.atan2(dx, dz); c.yaw += angDiff(c.yaw, want) * Math.min(1, dt * 8); const nx = c.x + Math.sin(c.yaw) * sp * dt, nz = c.z + Math.cos(c.yaw) * sp * dt; if (!pointBlocked(nx, nz)) { c.x = nx; c.z = nz; } else c.hopA = (c.hopA || 0) + 2; c.ph += dt * sp * 4; }
    }
    // hit by cars
    for (const car of cars) if (speedOf(car) > 5 && Math.abs(car.x - c.x) < 3 && Math.abs(car.z - c.z) < 3) { const [lx, lz] = toLocal(car, c.x, c.z); if (Math.abs(lx) < car.T.W / 2 + .2 && Math.abs(lz) < car.T.L / 2 + .2) { c.hp = 0; c.dead = true; c.g.rotation.z = Math.PI / 2; feathers(c); } }
    const gy = groundY(c.x, c.z), hop = c.k === 'hare' && sp > 0 ? Math.abs(Math.sin(c.ph)) * .25 : 0;
    c.g.position.set(c.x, gy + hop, c.z); c.g.rotation.y = c.yaw;
    if (c.legs) c.legs.forEach((l, i) => l.rotation.x = sp > 0 ? Math.sin(c.ph + i * Math.PI) * .7 : 0);
  }
}
function feathers(c) { for (let i = 0; i < 12; i++) chunk(c.x, .5, c.z, rand(-2, 2), rand(1, 4), rand(-2, 2), c.k === 'goose' ? 0xffffff : 0xd7ccc8, .07, 2, 3); }

/* ---------- crazy grandpa with a stick (part 1 classic) ---------- */
let grandpa = null, gpT = 60;
function updGrandpa(dt) {
  if (grandpa && (grandpa.dead || grandpa.removed)) { grandpa = null; gpT = rand(120, 240); }
  if (!grandpa) { gpT -= dt; if (gpT > 0 || P.inside || CS.on || P.car) return; const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 18 || d > 40) return;
    const g = spawnChar('ped', n.x, n.z, { look: { face: 3, hair: 0xeeeeee, beard: 0xeeeeee, hat: 'ushanka', coat: true, top: 9, shirt: 0x5d4037, bat: true, female: false } });
    g.state = 'chaser'; g.chase = { get x() { return P.x; }, get z() { return P.z; }, dead: false }; g.keep = true; g.role = 'grandpa'; g.walkSp = 3.2; g.weapon = 'bat'; g.h.anim.weapon = 'bat'; g.h.anim.aim = 1; g.gpT = 25; grandpa = g;
    bubble(g, pick(['Ах ты ж стримерша!!!', 'Я тебе покажу ютуб!', 'Сопляк! Иди сюда!']), 2.5); toast('👴 Безумный дед с палкой!', 'bad', 1800); return; }
  const g = grandpa; g.gpT -= dt;
  if (g.gpT <= 0 || Math.hypot(g.x - P.x, g.z - P.z) > 45) { if (g.gpT <= 0 && !g.dead) ach('grandpa'); g.keep = false; g.state = 'walk'; g.chase = null; bubble(g, 'Тьфу на тебя!', 1.5); grandpa = null; gpT = rand(150, 300); return; }
  if (Math.hypot(g.x - P.x, g.z - P.z) < 1.3 && GT.t - (g.hitT || 0) > 1.1 && !P.car) { g.hitT = GT.t; g.h.anim.punch = .28; hurtPlayer(6); P.h.anim.flinch = .4; sfx('punch', .7); if (Math.random() < .3) bubble(g, pick(['На тебе!', 'Палкой его!', 'В моё время…']), 1.2); }
}

/* ---------- bribes ---------- */
function offerBribe() {
  const price = 600 * S.wanted;
  if (S.wanted > 3 || S.money < price) return false;
  if (document.pointerLockElement) document.exitPointerLock();
  paused = true;
  showMenu('🚓 Задержание', `Мент: «Ну что, Мелстрой… договоримся?»`, [
    [`💸 Дать взятку`, `${fmt(price)} ₽`, () => { S.money -= price; S.wanted = 0; updHud(); sfx('cash'); paused = false; toast('Мент: «Проезжайте, гражданин»', 'good', 2000); hype(5, 'evade'); chatMsg(pick(['коррупция 💀', 'договорились красиво', 'ахахах взятка на стриме']), 'hot'); ach('bribe'); for (const c of chars) if (c.kind === 'cop' && c.state === 'fight') c.state = 'idle'; }],
    ['🤐 Сдаться', 'арест', () => { paused = false; die('busted'); }],
  ]);
  return true;
}

/* ---------- achievements ---------- */
const ACH = {
  firstCar: ['🚗', 'Угонщик', 'Угнать первую машину'], crash100: ['💥', 'Краш-тест', 'Влететь на скорости 100+ км/ч'], flip: ['🌀', 'Каскадёр', 'Перевернуть машину'], wheelOff: ['🛞', 'Без колеса', 'Потерять колесо'],
  goose: ['🦢', 'Гусь — босс', 'Получить от гуся'], grandpa: ['👴', 'Уважай старших', 'Убежать от безумного деда'], race: ['🏁', 'Торетто', 'Выиграть уличную гонку'], neon: ['💜', 'Ночной гонщик', 'Поставить неон'],
  bribe: ['💸', 'Договорился', 'Откупиться от мента'], five: ['⭐', 'Враг государства', 'Получить 5 звёзд'], courier: ['🛵', 'Доставка', 'Доставить заказ'], minibus: ['🚐', 'Маршрутчик', 'Довезти 10 пассажиров'],
  drunk: ['🍺', 'Рюмочная', 'Напиться в баре'], rich: ['💰', 'Миллионер', 'Накопить 100 000 ₽'], jump: ['🛫', 'Полёт', 'Пролететь в машине 3+ секунды'], allIn: ['🏢', 'Ходок', 'Зайти в 10 разных зданий'],
};
const ACHS = JSON.parse(localStorage.getItem('gm2ach') || '{}');
function ach(id) {
  if (ACHS[id] || !ACH[id]) return; ACHS[id] = Date.now(); try { localStorage.setItem('gm2ach', JSON.stringify(ACHS)); } catch (e) { }
  const [ic, name, desc] = ACH[id]; sfx('cash'); toast(`<span style="font-size:22px">${ic}</span> <b>Достижение: ${name}</b><br><small>${desc}</small>`, 'ach', 3200); hype(4, 'fan');
}
function showAchievements(back) {
  const n = Object.keys(ACHS).length, tot = Object.keys(ACH).length;
  showMenu(`🏆 Достижения ${n}/${tot}`, 'Выполняй — хвастайся в чате', [...Object.entries(ACH).map(([k, [ic, name, desc]]) => [`${ACHS[k] ? ic : '🔒'} ${name}`, ACHS[k] ? '✓' : desc, () => 'keep']), ['Назад', '', () => { back && back(); return back ? 'keep' : undefined; }]]);
}
const visited = new Set(JSON.parse(localStorage.getItem('gm2vis') || '[]'));
let achT = 0;
function updAch(dt) {
  achT -= dt; if (achT > 0) return; achT = .5;
  if (P.car && P.car.owned === undefined && P.car.stolen) ach('firstCar');
  if (S.wanted >= 5) ach('five'); if (S.money >= 100000) ach('rich'); if (P.drunkT > 20) ach('drunk');
  if (P.car && P.car.tumble) ach('flip'); if (P.car && P.car.wheelOff.some(v => v)) ach('wheelOff'); if (P.car && P.car.neon) ach('neon');
  if (P.inside) { visited.add(P.inside.door.id); if (visited.size >= 10) ach('allIn'); try { localStorage.setItem('gm2vis', JSON.stringify([...visited])); } catch (e) { } }
}

/* ---------- bus stops + minibus driver job (маршрутчик) ---------- */
const STOPS = [];
function initBusStops() {
  const glass = new THREE.MeshLambertMaterial({ color: 0xb3e5fc, transparent: true, opacity: .45 }), frame = lam(0x37474f), roof = lam(0x1565c0);
  const signM = new THREE.MeshBasicMaterial({ map: signTex('🚌 ОСТАНОВКА', '#1565c0', '#fff', 256, 64) });
  for (let k = 0; k < 120 && STOPS.length < 10; k++) {
    const horiz = Math.random() < .5, ri = irand(1, NB - 1), side = Math.random() < .5 ? 1 : -1, seg = irand(0, NB - 1), along = blockMin(seg) + BLK / 2 + rand(-8, 8);
    const x = horiz ? along : roadPos(ri) + side * (ROAD / 2 + 1.6), z = horiz ? roadPos(ri) + side * (ROAD / 2 + 1.6) : along;
    if (STOPS.some(s => Math.hypot(s.x - x, s.z - z) < 90) || pointBlocked(x, z)) continue;
    const g = new THREE.Group(); g.position.set(x, groundY(x, z), z); g.rotation.y = horiz ? (side > 0 ? 0 : Math.PI) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, .06), glass); back.position.set(0, 1.25, .75); g.add(back);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(3.9, .12, 1.7), roof); rf.position.set(0, 2.4, .1); rf.castShadow = true; g.add(rf);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.4, .08), frame); p.position.set(s * 1.8, 1.2, .75); g.add(p); }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, .1, .45), lam(0x6d4c41)); bench.position.set(0, .5, .45); g.add(bench);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .4), signM); sg.position.set(0, 2.7, -.6); sg.rotation.y = Math.PI; g.add(sg);
    city.add(g);
    STOPS.push({ x, z, horiz, side, sx: horiz ? 0 : -side, sz: horiz ? -side : 0, wait: [] });
  }
}
const mini = { on: false, stop: null, t: 0, carried: 0, total: 0, dwell: 0 };
function startMinibus() {
  if (!P.car || !['van', 'bus', 'uaz'].includes(P.car.type)) return toast('Нужна Газель, Буханка или автобус', 'bad', 1800);
  Object.assign(mini, { on: true, carried: 0, t: 0 }); nextStop(); toast('🚐 Маршрут №7: собирай людей на остановках', '', 2200);
}
function nextStop() { const s = STOPS.filter(s => Math.hypot(s.x - P.x, s.z - P.z) > 120).sort(() => Math.random() - .5)[0] || pick(STOPS); mini.stop = s; mini.t = 25 + Math.hypot(s.x - P.x, s.z - P.z) / 7; spawnWaiting(s); }
function spawnWaiting(s) {
  for (const p of s.wait) if (!p.removed) p.keep = false; s.wait = [];
  const n = irand(2, 4);
  for (let i = 0; i < n; i++) { const p = spawnChar('ped', s.x + (s.horiz ? rand(-1.4, 1.4) : -s.sx * .2), s.z + (s.horiz ? -s.sz * .2 : rand(-1.4, 1.4)), { look: {} }); p.state = 'actor'; p.actMode = pick(['idle', 'phone', 'idle']); p.keep = true; p.yaw = Math.atan2(s.sx, s.sz); s.wait.push(p); }
}
function updMinibus(dt) {
  if (!mini.on) return;
  const c = P.car; if (!c || CS.on || !['van', 'bus', 'uaz'].includes(c.type)) { mini.on = false; toast(`🚐 Смена окончена · пассажиров: ${mini.carried}`, '', 2000); if (storyObj) setObj(...storyObj); else setObj(''); return; }
  mini.t -= dt; const s = mini.stop, d = Math.hypot(c.x - s.x, c.z - s.z);
  jobObj(`🚐 Остановка · ${Math.ceil(Math.max(0, mini.t))} с · везёшь ${mini.carried}`, s.x, s.z, d < 14 ? 'Остановись у остановки' : 'Маршрут №7');
  if (mini.t < -20) { toast('Пассажиры ушли пешком…', 'bad', 1500); nextStop(); return; }
  if (d < 9 && speedOf(c) < 2) {
    mini.dwell += dt;
    for (const p of s.wait) if (!p.removed && !p.hidden) { p.state = 'goto'; p.goto = { x: c.x, z: c.z }; p.goSp = 2; p.onArrive = () => { p.hidden = true; p.keep = false; }; }
    if (mini.dwell > 2.2) { const n = s.wait.length, pay = n * (40 + Math.max(0, mini.t | 0) * 2); for (const p of s.wait) if (!p.removed) { p.hidden = true; removeChar(p); } s.wait = []; mini.carried += n; mini.total += n; S.money += pay; updHud(); sfx('cash'); toast(`🚐 +${n} пассажира · <b>+${fmt(pay)} ₽</b>`, 'good', 1600); if (mini.total >= 10) ach('minibus'); mini.dwell = 0; nextStop(); }
  } else mini.dwell = 0;
}

/* ---------- more stuff in the city: kiosks, billboards, phone booths ---------- */
const ADS = [['МЕЛСТРОЙ ЭНЕРДЖИ ⚡', '#111', '#ffd54a'], ['ПЕЛЬМЕНИ «ЛЕПИ САМ»', '#c62828', '#fff'], ['РЕМОНТ ОБУВИ 24/7', '#2e7d32', '#fff'], ['ГОША — АВТОСЕРВИС 🔧', '#1b5e20', '#ffeb3b'], ['С НОВЫМ ГОДОМ, КРИВОЗАВОДСК! 🎄', '#0d47a1', '#fff'], ['ШАУРМА «У АШОТА» 🌯', '#6d4c41', '#ffe0b2'], (window.PG_BUILD ? ['КАТОК «ЛЁД» ОТКРЫТ', '#4a148c', '#fff'] : ['ГОЛОСУЙ ЗА ВАЛЕРУ', '#4a148c', '#fff']), ['СТРИМ КАЖДЫЙ ДЕНЬ 🔴', '#b71c1c', '#fff'], ['ДОНАТЬ — НЕ ЖАДНИЧАЙ 💸', '#00c853', '#fff'], ['ТАКСИ «ГЕЛИК» 555-55-55', '#ffeb3b', '#111'], ['МОЛОКО «ДОЯРКА МАША» 🥛', '#e3f2fd', '#1565c0'],
  ['ШИНОМОНТАЖ «КРУГЛЫЙ» 🛞', '#263238', '#ff9100'], ['КРЕДИТ ЗА 5 МИНУТ?! НЕ БЕРИ', '#d50000', '#fff'], ['ЁЛКИ ОПТОМ И В РОЗНИЦУ 🎄', '#1b5e20', '#fff'], ['КВАРТИРЫ В ЖК «ПАНЕЛЬКА ЛЮКС»', '#37474f', '#ffd54a'],
  ['ЗИМНЯЯ РЕЗИНА — ЛЕТО НЕ ЖДИ', '#01579b', '#fff'], ['СУШИ «САМУРАЙ» — ДОСТАВКА 🍣', '#111', '#ff5252'], ['РАДИО «КРИВОЗАВОДСК FM» 📻', '#6a1b9a', '#fff'], ['ЗАВОД ИМ. ГОШИ: ТРЕБУЮТСЯ', '#bf360c', '#fff'],
  ['КАТОК В ПАРКЕ ⛸ ВХОД 50 ₽', '#0288d1', '#fff'], ['СТОМАТОЛОГИЯ «ЗУБ ДАЮ» 🦷', '#fff', '#00838f'], ['ПРОДАМ ГАРАЖ. ДОРОГО', '#5d4037', '#fff'], ['МЕЛСТРОЙ МОТОРС: ГЕЛИКИ В КРЕДИТ', '#0d47a1', '#fff']];
const KIOSKS = [['🌸 ЦВЕТЫ', '#ad1457'], ['📰 ПЕЧАТЬ', '#1565c0'], ['🌭 ХОТ-ДОГИ', '#e65100'], ['☕ КОФЕ С СОБОЙ', '#4e342e'], ['🎆 ПИРОТЕХНИКА', '#b71c1c'], ['🍊 ФРУКТЫ', '#2e7d32']];
const BILLBOARDS = [];
function initCityStuff() {
  // v10.3: billboards in one atlas + one merged mesh — corner poles and big two-leg boards along the roads
  const AC = 4, AR = Math.ceil(ADS.length / AC), S2 = isMobile ? .5 : 1, cw = 512 * S2, ch = 200 * S2;
  const atl = canvasTex(cw * AC, ch * AR, g => ADS.forEach(([t, bg, fg], i) => {
    const x = (i % AC) * cw, y = Math.floor(i / AC) * ch;
    g.fillStyle = bg; g.fillRect(x, y, cw, ch);
    g.fillStyle = fg; g.globalAlpha = .14; g.beginPath(); g.arc(x + cw * .86, y + ch * .2, ch * .7, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillRect(x, y + ch - 14 * S2, cw, 6 * S2);
    let fs = 64 * S2; const words = t.split(' '), mid = Math.ceil(words.length / 2), lines = t.length > 18 ? [words.slice(0, mid).join(' '), words.slice(mid).join(' ')] : [t];
    g.font = `900 ${fs}px Russo, Rubik, sans-serif`; while (lines.some(l => g.measureText(l).width > cw - 36 * S2) && fs > 12) { fs -= 3; g.font = `900 ${fs}px Russo, Rubik, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
    lines.forEach((l, k) => g.fillText(l, x + cw / 2, y + ch / 2 + (k - (lines.length - 1) / 2) * fs * 1.08));
  }), false);
  atl.anisotropy = isMobile ? 4 : 8;
  const face = new GeoBatch(), frameB = new GeoBatch();
  const board = (x, z, rot, w, h, y, legs) => {
    BILLBOARDS.push({ x, z, rot, y });
    const i = irand(0, ADS.length - 1), u0 = (i % AC) / AC + .002, u1 = (i % AC + 1) / AC - .002, v1 = 1 - Math.floor(i / AC) / AR - .002, v0 = 1 - (Math.floor(i / AC) + 1) / AR + .002;
    const fx = Math.sin(rot), fz = Math.cos(rot), rx = fz, rz = -fx, hw = w / 2, hh = h / 2;
    for (const s of [1, -1]) { // two faces, each readable from its side
      const nx = fx * s, nz = fz * s, qx = nz, qz = -nx, cx = x + nx * .14, cz = z + nz * .14;
      face.quad([cx - qx * hw, y - hh, cz - qz * hw], [cx + qx * hw, y - hh, cz + qz * hw], [cx + qx * hw, y + hh, cz + qz * hw], [cx - qx * hw, y + hh, cz - qz * hw], [nx, 0, nz], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
    const bx0 = Math.min(x - rx * (hw + .15) - fx * .12, x + rx * (hw + .15) + fx * .12), bx1 = Math.max(x - rx * (hw + .15) - fx * .12, x + rx * (hw + .15) + fx * .12);
    const bz0 = Math.min(z - rz * (hw + .15) - fz * .12, z + rz * (hw + .15) + fz * .12), bz1 = Math.max(z - rz * (hw + .15) - fz * .12, z + rz * (hw + .15) + fz * .12);
    frameB.box(bx0, bx1, y - hh - .15, y + hh + .15, bz0, bz1);
    for (const o of legs) { const lx = x + rx * o, lz = z + rz * o; frameB.box(lx - .17, lx + .17, 0, y - hh, lz - .17, lz + .17); addBox(lx - .25, lx + .25, lz - .25, lz + .25, y, 'pole'); }
  };
  for (let k = 0, n = 0; k < 400 && n < 30; k++) {
    const i = irand(0, NB), j = irand(0, NB), sx = pick([-1, 1]), sz = pick([-1, 1]);
    const x = roadPos(i) + sx * (ROAD / 2 + 3.5), z = roadPos(j) + sz * (ROAD / 2 + 3.5); if (pointBlocked(x, z) || Math.hypot(x - P.x, z - P.z) < 8 || Math.abs(x) > HALF || Math.abs(z) > HALF) continue;
    board(x, z, Math.random() < .5 ? Math.atan2(-sx, 0) : Math.atan2(0, -sz), 6.1, 2.35, 7.2, [0]); n++; // axis-aligned, facing the crossing
  }
  // big boards along the outer roads, facing into the city
  for (let k = 0, n = 0; k < 200 && n < 10; k++) {
    const side = irand(0, 3), t = blockMin(irand(0, NB - 1)) + rand(12, BLK - 12), off = HALF + ROAD / 2 + 5;
    const x = side === 0 ? -off : side === 1 ? off : t, z = side === 2 ? -off : side === 3 ? off : t;
    if (pointBlocked(x, z)) continue;
    board(x, z, side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI, 12, 4.4, 8.5, [-3.6, 3.6]); n++;
  }
  const fm = face.mesh(new THREE.MeshLambertMaterial({ map: atl, emissiveMap: atl, emissive: 0xffffff, emissiveIntensity: .05 }), false); city.add(fm);
  nightListeners.push(v => setEmis(fm.material, .05 + v * .7));
  city.add(frameB.mesh(lam(0x37474f)));
  // kiosks on wide sidewalks
  for (let k = 0, n = 0; k < 200 && n < 10; k++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), side = pick([-1, 1]), along = blockMin(irand(0, NB - 1)) + rand(10, BLK - 10);
    const off = ROAD / 2 + 2.4, x = horiz ? along : roadPos(ri) + side * off, z = horiz ? roadPos(ri) + side * off : along;
    if (pointBlocked(x, z) || STOPS.some(s => Math.hypot(s.x - x, s.z - z) < 10)) continue;
    const [t, col] = pick(KIOSKS), g = new THREE.Group(); g.position.set(x, groundY(x, z), z); g.rotation.y = horiz ? (side > 0 ? Math.PI : 0) : (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 1.8), lam(0xeceff1)); b.position.y = 1.25; b.castShadow = true; g.add(b);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(2.7, .2, 2.1), lam(new THREE.Color(col).getHex())); rf.position.y = 2.6; g.add(rf);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .9), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); win.position.set(0, 1.5, -.91); win.rotation.y = Math.PI; g.add(win);
    const key = 'k' + t; const mat = _signCache[key] || (_signCache[key] = new THREE.MeshBasicMaterial({ map: signTex(t, col, '#fff', 256, 64) }));
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), mat); sg.position.set(0, 2.25, -.92); sg.rotation.y = Math.PI; g.add(sg);
    city.add(g); addBox(x - 1.3, x + 1.3, z - 1.3, z + 1.3, 2.7);
    // a seller inside the window
    KIOSK_SPOTS.push({ x: x - Math.sin(g.rotation.y) * 1.4, z: z - Math.cos(g.rotation.y) * 1.4, t }); n++;
  }
  // phone booths
  const boothM = lam(0xc62828), boothG = new THREE.MeshLambertMaterial({ color: 0xb3e5fc, transparent: true, opacity: .5 });
  for (let k = 0, n = 0; k < 120 && n < 8; k++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), side = pick([-1, 1]), along = blockMin(irand(0, NB - 1)) + rand(8, BLK - 8);
    const off = ROAD / 2 + 3.2, x = horiz ? along : roadPos(ri) + side * off, z = horiz ? roadPos(ri) + side * off : along;
    if (pointBlocked(x, z)) continue;
    const g = new THREE.Group(); g.position.set(x, groundY(x, z), z);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1, 2.4, 1), boothG); fr.position.y = 1.2; g.add(fr);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, .3, 1.1), boothM); top.position.y = 2.5; g.add(top);
    for (const [a, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.4, .08), boothM); p.position.set(a * .48, 1.2, b2 * .48); g.add(p); }
    city.add(g); addBox(x - .55, x + .55, z - .55, z + .55, 2.6); n++;
  }
}
const KIOSK_SPOTS = [];
function nearKiosk() { return !P.car && !P.inside ? KIOSK_SPOTS.find(k => Math.hypot(k.x - P.x, k.z - P.z) < 2.2) : null; }
function useKiosk(k) {
  const H = (p, hp, msg) => () => { if (S.money < p) return 'Не хватает'; S.money -= p; S.hp = Math.min(100, S.hp + hp); updHud(); sfx('cash'); toast(msg, 'good', 1300); };
  const items = k.t.includes('ХОТ') ? [['🌭 Хот-дог', '90 ₽', H(90, 30, 'Вкусно и горячо')]] : k.t.includes('КОФЕ') ? [['☕ Капучино', '150 ₽', () => { if (S.money < 150) return 'Не хватает'; S.money -= 150; S.energy = 45; updHud(); sfx('cash'); toast('Бодрость 45 сек', 'good'); }]]
    : k.t.includes('ПИРО') ? [['🎆 Салют', '500 ₽', () => { if (S.money < 500) return 'Не хватает'; S.money -= 500; updHud(); for (let i = 0; i < 4; i++) setTimeout(() => firework(P.x + rand(-6, 6), P.z + rand(-6, 6), .6), i * 400); hype(6, 'fan'); }]]
    : k.t.includes('ЦВЕТ') ? [['💐 Букет', '700 ₽', () => { if (S.money < 700) return 'Не хватает'; S.money -= 700; updHud(); sfx('cash'); toast('💐 Цветы для… бабушки Зины?', 'good', 1800); hype(3, 'fan'); }]]
    : k.t.includes('ФРУКТ') ? [['🍊 Мандарины', '80 ₽', H(80, 25, 'Пахнет Новым годом')]] : [['📰 Газета «Кривозаводск сегодня»', '30 ₽', () => { if (S.money < 30) return 'Не хватает'; S.money -= 30; updHud(); toast(pick(['«Мелстрой снова разбил ёлку?»', '«Гусь терроризирует парк»', '«Дед с палкой: кто он?»', '«Ямы на дорогах: мэрия молчит»']), '', 2600); }]];
  if (document.pointerLockElement) document.exitPointerLock();
  showMenu(k.t, 'Продавщица: «Чего желаете?»', [...items, ['Уйти', '', () => { }]]);
}
function updPart1(dt) { updCritters(dt); updGrandpa(dt); updAch(dt); updMinibus(dt); }
