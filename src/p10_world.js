
/* =================== INTERIORS =================== */
const interiors = {};
function buildInterior(d) {
  const kind = d.kind === 'shop' ? 'shop' : d.kind;
  const W = kind === 'mansion' ? 26 : kind === 'shop' ? 16 : 12, D = kind === 'mansion' ? 20 : kind === 'shop' ? 12 : 10, H = 4.2;
  const X = 3000 + d.id * 70, Z = 3000;
  const grp = new THREE.Group(); scene.add(grp);
  const floorMat = kind === 'house' ? pbr('wood', { rep: 1, rough: .55 }) : pbr('tiles', { rep: 1, rough: .25, color: kind === 'mansion' ? 0xffffff : 0xdfe6ea });
  const wallCol = kind === 'mansion' ? 0xfff8e1 : kind === 'shop' ? ({ guns: 0x546e7a, food: 0xfff176, cars: 0xe3f2fd, clothes: 0xf8bbd0 })[d.shop] : pick([0xd7ccc8, 0xc5e1a5, 0xb3e5fc, 0xffe0b2, 0xe1bee7]);
  const flg = new THREE.PlaneGeometry(W, D); { const uv = flg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 4, uv.getY(i) * D / 4); } const fl = new THREE.Mesh(flg, floorMat); fl.rotation.x = -Math.PI / 2; fl.position.set(X, 0, Z); fl.receiveShadow = true; grp.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(0xfafafa)); ce.rotation.x = Math.PI / 2; ce.position.set(X, H, Z); grp.add(ce);
  const wall = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), lam(wallCol)); m.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2); m.receiveShadow = true; grp.add(m); addBox(x0, x1, z0, z1, 99); };
  wall(X - W / 2 - .4, X + W / 2 + .4, Z - D / 2 - .4, Z - D / 2); wall(X - W / 2 - .4, X + W / 2 + .4, Z + D / 2, Z + D / 2 + .4);
  wall(X - W / 2 - .4, X - W / 2, Z - D / 2, Z + D / 2); wall(X + W / 2, X + W / 2 + .4, Z - D / 2, Z + D / 2);
  const box = (w, h, dd, x, z, col, y = 0, solid = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), lam(col)); m.position.set(X + x, y + h / 2, Z + z); m.castShadow = m.receiveShadow = true; grp.add(m); if (solid) addBox(X + x - w / 2, X + x + w / 2, Z + z - dd / 2, Z + z + dd / 2, y + h); return m; };
  const exitDoor = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), lam(0x5d4037)); exitDoor.position.set(X, 1.5, Z + D / 2 - .02); exitDoor.rotation.y = Math.PI; grp.add(exitDoor);
  const spots = [{ x: X, z: Z + D / 2 - 1.2, label: 'ВЫЙТИ', icon: '🚪', fn: () => leaveInterior() }];
  const lamp = new THREE.PointLight(0xfff3e0, Q.pbr ? 22 : 60, 30, 1.4); lamp.position.set(X, H - .5, Z); grp.add(lamp);
  const npcs = [];
  if (kind === 'house') {
    box(2.2, .5, 3.2, -W / 2 + 1.4, -D / 2 + 2, pick([0x5c6bc0, 0xef5350, 0x26a69a])); box(2.2, .3, .6, -W / 2 + 1.4, -D / 2 + .5, 0xffffff, .5);
    box(3.2, .8, 1, 2, -D / 2 + .8, pick([0x6d4c41, 0x455a64, 0x8d6e63])); box(1.8, 1, .1, 2, 1.5, 0x111111, .8); box(1.6, .5, .6, 2, 1.6, 0x5d4037);
    box(1.4, .8, 1.4, -1, .5, 0x8d6e63); box(.9, 2, .8, W / 2 - .7, -D / 2 + .6, 0xeceff1);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), lam(pick([0xad1457, 0x283593, 0x2e7d32]))); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z); rug.receiveShadow = true; grp.add(rug);
    const key = 'h' + d.id;
    spots.push({ x: X + W / 2 - 1.2, z: Z - D / 2 + 1.6, label: 'ОБЫСК', icon: '🔍', fn: () => {
      if (S.stash[key] === S.day) return toast('Тут уже пусто. Загляни завтра', '', 1600);
      S.stash[key] = S.day; const v = irand(150, 900); S.money += v; sfx('cash'); toast(pick(['Нашёл заначку под матрасом', 'В холодильнике пачка денег', 'Копилка в виде Мелстроя!']) + `: <b>+${v} ₽</b>`, 'good'); updHud(); save();
      if (Math.random() < .35) { toast('Соседи вызвали полицию!', 'bad', 1800); addWanted(1); }
    } });
    if (Math.random() < .5) { const r = makeHuman({}); r.root.position.set(X - 2, 0, Z - 1); r.root.rotation.y = .5; npcs.push(r); }
  } else if (kind === 'shop') {
    box(W - 4, 1.1, 1, 0, -D / 2 + 3, 0x6d4c41);
    const clerk = makeHuman({ shirt: d.shop === 'guns' ? 0x33691e : d.shop === 'food' ? 0xffffff : 0x1565c0 }); clerk.root.position.set(X, 0, Z - D / 2 + 1.8); npcs.push(clerk);
    for (let i = 0; i < 4; i++) box(2.4, 2.6, .6, -W / 2 + 2 + i * 3.6, -D / 2 + .4, 0x8d6e63);
    if (d.shop === 'cars') { const show = makeCar('gt'); scene.remove(show.g); show.g.position.set(X + 3.5, 0, Z + 1); show.g.rotation.y = .6; grp.add(show.g); addBox(X + 2, X + 5, Z - 1.5, Z + 3.5, 2); }
    if (d.shop === 'guns') for (let i = 0; i < 5; i++) box(.15, .3, .9, -W / 2 + 2 + i * 2.4, -D / 2 + .75, 0x212121, 1.5, false);
    spots.push({ x: X, z: Z - D / 2 + 4.1, label: 'КУПИТЬ', icon: '🛒', fn: () => openShop(d.shop) });
  } else if (kind === 'mansion') {
    const gold = 0xd4af37;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), lam(0x8e0000)); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z + 2); rug.receiveShadow = true; grp.add(rug);
    box(5, .8, 1.4, 0, -1, 0x212121); box(5, 1.2, .4, 0, -1.6, 0x212121);
    box(3, .9, 1.2, -8, -D / 2 + 2, 0x37474f); box(2.6, 1.3, .1, -8, -D / 2 + 1.7, 0x111111, .9, false);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex('LIVE 🔴', '#9146ff', '#fff', 256, 128) })); scr.position.set(X - 8, 1.55, Z - D / 2 + 1.77); grp.add(scr);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .08, 6, 20), basic(0xffffff)); ring.position.set(X - 5.5, 2, Z - D / 2 + 2.5); grp.add(ring);
    box(3, .6, 4, 9, -D / 2 + 3, 0xffffff); box(3, .9, .4, 9, -D / 2 + 1.2, gold);
    for (let i = 0; i < 6; i++) box(.9, .4, .5, -10 + (i % 3) * 1, 6 + Math.floor(i / 3) * .6, 0x43a047, 0, false);
    box(1.2, 2.5, 1.2, -W / 2 + 1, D / 2 - 2, gold); box(1.2, 2.5, 1.2, W / 2 - 1, D / 2 - 2, gold);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load('hero.jpg') })); pic.position.set(X, 2.4, Z - D / 2 + .02); grp.add(pic);
    spots.push({ x: X - 8, z: Z - D / 2 + 3, label: 'СТРИМ', icon: '🎥', fn: doStream });
    spots.push({ x: X + 9, z: Z - D / 2 + 5.6, label: 'СОН', icon: '😴', fn: doSleep });
  }
  for (const s of spots) { const m = makeMarker(s.label === 'ВЫЙТИ' ? 0xffffff : 0x29b6f6, .6); m.scale.y = .3; m.position.set(s.x, .4, s.z); grp.add(m); }
  for (const n of npcs) { n.root.rotation.y = n.root.rotation.y || 0; }
  upgradeMats(grp);
  return interiors[d.id] = { grp, X, Z, W, D, spots, door: d, npcs };
}
let fadeBusy = false;
function fade(fn) { if (fadeBusy) return; fadeBusy = true; $('#fade').style.opacity = 1; setTimeout(() => { fn(); $('#fade').style.opacity = 0; fadeBusy = false; }, 380); }
function setIndoor(on) { indoorSky = on; setTimeout(() => updEnv(0, true), 0); sky.visible = !on; for (const c of clouds) c.visible = !on; if (on) { scene.fog.near = 20; scene.fog.far = 60; scene.fog.color.setHex(0x111111); scene.background = new THREE.Color(0x111111); } else scene.background = null; }
function enterInterior(d) {
  sfx('door');
  fade(() => {
    const I = interiors[d.id] || buildInterior(d);
    P.inside = I; P.x = I.X; P.z = I.Z + I.D / 2 - 2; P.y = 0; P.yaw = Math.PI; camYaw = Math.PI; camPitch = .2; setIndoor(true);
    if (d.kind === 'mansion' && missionHook.enterMansion) missionHook.enterMansion();
  });
}
function leaveInterior() {
  const d = P.inside.door; sfx('door');
  fade(() => { P.inside = null; P.x = d.x + d.nx * 1.2; P.z = d.z + d.nz * 1.2; P.y = groundY(P.x, P.z); P.yaw = Math.atan2(d.nx, d.nz); camYaw = P.yaw; setIndoor(false); });
}
let streamCd = 0;
function doStream() {
  if (streamCd > 0) return toast(`Чат устал. Следующий стрим через ${Math.ceil(streamCd)} с`, '', 1600);
  streamCd = 90; const v = irand(300, 1500) + Math.floor(S.subs / 50); S.money += v; S.subs += irand(50, 300); sfx('cash');
  toast(pick(['🔴 Стрим: «Мелстрой, спой!» — донат', '🔴 Стрим: казино-рулетка выдала', '🔴 Стрим: чат задонатил на Гелик', '🔴 Стрим: розыгрыш айфона… себе']) + ` <b>+${fmt(v)} ₽</b>`, 'good'); updHud(); save();
}
function doSleep() { fade(() => { S.hp = 100; S.day++; S.wanted = 0; TOD.t = 8 / 24; save(); updHud(); toast('😴 Выспался до утра. Здоровье полное, игра сохранена', 'good'); }); }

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
      if (id === 'fist') continue;
      if (!S.weapons[id]) items.push([`${W.icon} ${W.name}`, fmt(W.price) + ' ₽', buy(W.price, () => { S.weapons[id] = 1; if (W.ammoPack) S.ammo[id] = (S.ammo[id] || 0) + W.ammoPack; S.cur = id; toast(`Купил: <b>${W.name}</b>`, 'good'); openShop('guns'); })]);
      else if (W.ammoPack) items.push([`${W.icon} Патроны: ${W.name} (+${W.ammoPack})`, fmt(W.ammoPrice) + ' ₽', buy(W.ammoPrice, () => { S.ammo[id] += W.ammoPack; openShop('guns'); })]);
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
      return [`🚗 ${T.name}`, fmt(price) + ' ₽', buy(price, () => { if (!S.cars.includes(t)) S.cars.push(t); spawnOwned(t, POI.cars.x + POI.cars.nx * 7, POI.cars.z + POI.cars.nz * 7); toast(`<b>${T.name}</b> ждёт у входа!`, 'good'); closeMenu(); })];
    });
    list.push(['Уйти', '', () => { }]);
    showMenu('Мелстрой Моторс', 'Менеджер: «Для вас скидка 0%, вы же богатый»', list);
  } else if (kind === 'clothes') {
    showMenu('Гуччи с рынка', 'Продавщица: «Оригинал, мамой клянусь»', [...OUTFITS.map(o => [(S.outfit === o.id ? '✅ ' : '👕 ') + o.name, o.price ? fmt(o.price) + ' ₽' : 'бесплатно', buy(o.price, () => { S.outfit = o.id; buildPlayerModel(); openShop('clothes'); })]), ['Уйти', '', () => { }]]);
  }
}
function spawnOwned(t, x, z, yaw = 0) { const c = makeCar(t); c.x = x; c.z = z; c.yaw = yaw; c.owned = true; c.y = groundY(x, z); c.brake = 1; cars.push(c); placeCar(c, 0); return c; }
let paused = false, radioOn = true;
function openPause() {
  if (!playing) return; paused = true;
  const qn = { low: 'низкая', med: 'средняя', high: 'высокая' };
  showMenu('Пауза', `Grand of Melstroy 2 · v4.0 ❄ · подписчиков: ${fmt(S.subs)}`, [
    ['▶ Продолжить', '', () => { paused = false; }],
    ['📻 Радио в машине: ' + (radioOn ? 'вкл' : 'выкл'), '', () => { radioOn = !radioOn; if (!radioOn) music.pause(); else if (P.car) music.play().catch(() => { }); paused = false; }],
    ['🎨 Графика: ' + qn[QUAL], 'перезапуск', () => { const n = { low: 'med', med: 'high', high: 'low' }[QUAL]; localStorage.setItem('gm2qual', n); save(); location.reload(); }],
    ['💾 Сохранить', '', () => { save(); toast('Сохранено', 'good'); paused = false; }],
    ['🚗 Управление машиной: ' + (SET.carCtrl === 'buttons' ? 'кнопки' : 'джойстик'), '', () => { SET.carCtrl = SET.carCtrl === 'buttons' ? 'joy' : 'buttons'; saveSet(); openPause(); return 'keep'; }],
    ['🎯 Чувствительность камеры: ' + SET.sens.toFixed(1), '', () => { SET.sens = SET.sens >= 2 ? .5 : +(SET.sens + .25).toFixed(2); saveSet(); openPause(); return 'keep'; }],
    ['🔊 Громкость: ' + Math.round(SET.vol * 100) + '%', '', () => { SET.vol = SET.vol >= 1 ? 0 : +(SET.vol + .2).toFixed(1); saveSet(); openPause(); return 'keep'; }],
    ['🎮 Подсказка по управлению', '', () => { toast('Пешком: слева джойстик, справа свайп камерой. В машине: стрелки — руль, ГАЗ, ТОРМОЗ (задний ход), НИТРО и РУЧНИК для заноса. Из машины можно стрелять.', '', 7000); paused = false; }],
  ]);
}

/* =================== STREAM CHAT / HYPE / DONATIONS =================== */
const chatEl = $('#chat'), liveEl = $('#live');
const NICKS = ['kirill_2009', 'xX_Vadim_Xx', 'mama_mellstroya', 'Олег из Омска', 'GucciBoy', 'tralalero', 'Санёк', 'pupa_lupa', 'ne_bot', 'krutoy_paren', 'Ника', 'BANAN', 'stalker228', 'boss_of_gym', 'Анька', 'dimon_99', 'chill_guy', 'Батя'];
const CHAT_REACT = {
  kill: ['💀💀💀', 'ЖЕСТЬ', 'он реально это сделал', 'ахахах', 'F', 'ну всё, бан', 'это контент'],
  crash: ['АХАХА ТАЧКА', 'права купил?', 'водитель от бога', '💥', 'страховка плачет'],
  boom: ['БАБАХ 💥', '💥💥💥', 'ЭТО КИНО', 'майкл бэй гордится'],
  wanted: ['копы!!!', 'беги брат', '🚓🚓🚓', 'щас повяжут'],
  evade: ['ОТОРВАЛСЯ', 'гений', '🔥🔥🔥'],
  stunt: ['ЛЕТИТ!!!', 'каскадёр', '🛫', 'гравитация в шоке', 'это было красиво'],
  prop: ['разнёс всё', 'бедная урна', '😂'],
  steal: ['угнал красиво', 'это не угон, это тест-драйв'],
  fan: ['наш слоняра 😂', 'фоткайтесь!', 'он добрый'],
  hit: ['АХАХ СБИЛ', 'ну зачем', '🤣'],
  heli: ['ВЕРТОЛЁТ ВСЁ', 'легенда'], taxi: ['таксист года', 'чаевые где?'],
};
const CHAT_IDLE = ['Мелстрой, привет из Омска', 'когда розыгрыш?', 'го в казик', 'спой «Кривые гуси»', 'а где Гелик?', 'лайк если смотришь с телефона', 'кто тут с 2019?', 'донатил бы, но мама не даёт', 'сделай сальто на машине', 'угони автобус', 'покажи особняк', 'зайди к Ашоту'];
let hypeV = 0, donateT = 25, idleChatT = 5;
function chatMsg(text, cls = '', nick) {
  if (!chatEl) return; const el = document.createElement('div'); el.className = 'cm ' + cls; el.innerHTML = `<b style="color:hsl(${Math.random() * 360},80%,65%)">${nick || pick(NICKS)}</b> ${text}`; chatEl.appendChild(el);
  while (chatEl.children.length > 5) chatEl.firstChild.remove(); setTimeout(() => el.classList.add('old'), 9000);
}
function hype(v, kind) { hypeV = clamp(hypeV + v, 0, 100); if (kind && CHAT_REACT[kind] && Math.random() < .55) chatMsg(pick(CHAT_REACT[kind])); }
function updStream(dt) {
  hypeV = Math.max(0, hypeV - dt * .9);
  idleChatT -= dt; if (idleChatT <= 0) { idleChatT = rand(5, 11); chatMsg(pick(CHAT_IDLE)); }
  donateT -= dt * (1 + hypeV / 30);
  if (donateT <= 0) {
    donateT = rand(30, 55);
    const amt = Math.round(rand(50, 180) * (1 + hypeV / 20) / 10) * 10;
    S.money += amt; S.stats.donates += amt; S.subs += Math.round(amt / 20); sfx('donate');
    const msg = pick(['за контент', 'на шаурму', 'сделай ещё так', 'передай привет маме', 'это тебе на бензин', 'на новый Гелик', 'ты лучший', 'спой!!!']);
    chatMsg(`💸 <span class="don">донат ${fmt(amt)} ₽</span>: ${msg}`, 'donate');
    updHud();
  }
  if (liveEl) liveEl.innerHTML = `<i></i>LIVE · ${fmt(S.subs + Math.round(hypeV * 37))} 👁 <span style="width:${hypeV}%"></span>`;
}
function stuntLand(t) { if (t < .6) return; const v = Math.round(t * 120 / 10) * 10; S.money += v; toast(`🛫 Трюк! ${t.toFixed(1)} с в воздухе <b>+${v} ₽</b>`, 'good', 2000); hype(t * 6, 'stunt'); sfx('cash'); updHud(); }

/* =================== TAXI JOB =================== */
const job = { on: false, stage: 0, pax: null, dest: null, t: 0, marker: null };
function jobButton() {
  if (!P.car || P.car.type !== 'taxi') return;
  if (job.on) { endJob('Смена закончена'); return; }
  job.on = true; job.stage = 0; nextPax(); toast('🚕 Подработка в такси! Забери пассажира', '', 2200);
}
function nextPax() {
  for (let k = 0; k < 40; k++) { const n = NAV[irand(0, NAV.length - 1)], d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 60 || d > 180) continue; const p = spawnChar('ped', n.x, n.z, { keep: true }); p.state = 'taxi'; p.yaw = 0; job.pax = p; job.stage = 1; job.t = 60 + d / 8; bubble(p, '🚕 Такси!', 9999, 'tag', 2.5); return; }
}
function endJob(msg) { job.on = false; if (job.pax && !job.pax.removed) job.pax.keep = false; job.pax = null; job.stage = 0; if (msg) toast(msg, '', 1800); setObjTaxi(); }
function setObjTaxi() { if (!RT.run) setObj(job.on ? (job.stage === 1 ? `🚕 Забери пассажира · ${Math.ceil(job.t)} с` : `🚕 Отвези пассажира · ${Math.ceil(job.t)} с`) : '', job.on ? (job.stage === 1 ? job.pax?.x : job.dest?.x) : undefined, job.on ? (job.stage === 1 ? job.pax?.z : job.dest?.z) : undefined); }
function updJob(dt) {
  $('#bJob').style.display = P.car && P.car.type === 'taxi' ? 'flex' : 'none';
  if (!job.on) return;
  if (!P.car || P.car.type !== 'taxi') { endJob('Ты бросил такси — смена окончена'); return; }
  job.t -= dt; if (job.t <= 0) { endJob('⏰ Пассажир не дождался'); return; }
  if (job.stage === 1) {
    const p = job.pax; if (!p || p.dead || p.removed) { nextPax(); return; }
    p.h.anim.mode = 'idle'; p.state = 'taxi';
    if (Math.hypot(p.x - P.x, p.z - P.z) < 9 && speedOf(P.car) < 3) { removeChar(p); job.pax = null; job.stage = 2; let dn; for (let k = 0; k < 60; k++) { const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d > 150 && d < 380) { dn = n; break; } } job.dest = dn || NAV[0]; job.dist = Math.hypot(job.dest.x - P.x, job.dest.z - P.z); job.t = 25 + job.dist / 9; toast(pick(['«В центр, и побыстрее!»', '«Ой, а вы Мелстрой? Можно автограф?»', '«Только не как в прошлый раз…»', '«Шеф, гони!»']), '', 2400); sfx('door'); }
  } else if (job.stage === 2) {
    if (Math.hypot(job.dest.x - P.x, job.dest.z - P.z) < 9 && speedOf(P.car) < 3) { const pay = Math.round(40 + job.dist * 1.1 + job.t * 3); S.money += pay; S.stats.taxi++; sfx('cash'); toast(`🚕 Доставлен! <b>+${fmt(pay)} ₽</b>`, 'good'); hype(3, 'taxi'); updHud(); job.stage = 0; nextPax(); }
  }
  setObjTaxi();
}

/* =================== PICKUPS =================== */
const pickups = [];
const PK = { hp: ['❤️', 0xff5252], armor: ['🦺', 0x29b6f6], cash: ['💰', 0x66bb6a], ammo: ['🔫', 0xffca28], bat: ['🏏', 0xa1887f] };
const pkTex = {}; for (const k in PK) pkTex[k] = canvasTex(64, 64, (g) => { g.font = '48px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(PK[k][0], 32, 36); }, false);
function initPickups() {
  const spots = pickupSpots.slice().sort(() => Math.random() - .5).slice(0, 34);
  spots.forEach(([x, z], i) => { const t = gangZone(x, z) ? pick(['ammo', 'bat', 'hp']) : pick(['hp', 'hp', 'armor', 'cash', 'cash', 'ammo']); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pkTex[t], depthWrite: false })); s.scale.setScalar(1.1); s.position.set(x, 1.1, z); scene.add(s); pickups.push({ t, x, z, s, cd: 0 }); });
}
function updPickups(dt) {
  for (const p of pickups) {
    if (p.cd > 0) { p.cd -= dt; p.s.visible = false; continue; }
    const d = Math.abs(p.x - P.x) + Math.abs(p.z - P.z); p.s.visible = d < 90 && !P.inside && !CS.on; if (!p.s.visible) continue;
    p.s.position.y = groundY(p.x, p.z) + 1 + Math.sin(GT.t * 3 + p.x) * .15;
    if (d < 1.8 && !P.car) {
      if (p.t === 'hp') { if (S.hp >= 100) continue; S.hp = Math.min(100, S.hp + 45); toast('❤️ +45 HP', 'good', 1100); }
      if (p.t === 'armor') { if (S.armor >= 100) continue; S.armor = Math.min(100, S.armor + 50); toast('🦺 Броня +50', 'good', 1100); }
      if (p.t === 'cash') { const v = irand(80, 350); S.money += v; toast(`💰 +${v} ₽`, 'good', 1100); }
      if (p.t === 'ammo') { if (!S.weapons.pistol) { S.weapons.pistol = 1; S.ammo.pistol += 24; toast('🔫 Нашёл пистолет!', 'good', 1500); } else { const w = S.cur !== 'fist' && S.cur !== 'bat' && S.cur !== 'rpg' ? S.cur : 'pistol'; S.ammo[w] += Math.ceil(WEAPONS[w].ammoPack / 2); toast(`🔫 Патроны +${Math.ceil(WEAPONS[w].ammoPack / 2)}`, 'good', 1100); } }
      if (p.t === 'bat') { if (S.weapons.bat) continue; S.weapons.bat = 1; S.cur = 'bat'; toast('🏏 Подобрал биту', 'good', 1300); }
      sfx('pickup'); p.cd = 90; updHud();
    }
  }
}
