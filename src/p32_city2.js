/* =================== v12.1: FUEL, CITY BUSES, JOB CENTRE, CONTACTS, MAP FILTERS, TIME SPEED ===================
   FuelSystem: every car the player drives burns fuel; four gas stations; an empty tank stops the engine.
   TransportSystem: two bus lines (№7, №12) drive between the bus stops; wait, pay, ride, get off.
   JobSystem: job centre in the phone with 7 professions, levels and pay rises (4 new: mechanic, warehouse, truck, shop).
   Contacts with dialogues and choices; map filters with all places; game-time speed. */
// ---------- FuelSystem ----------
const TANK = { oka: 30, sedan: 45, taxi: 50, sport: 60, gt: 70, gelik: 90, van: 70, uaz: 70, kamaz: 300, bus: 200, limo: 80, police: 60, ambulance: 70, swat: 90, plow: 120, dozer: 150 };
const BURN = { oka: 5, sedan: 8, taxi: 8, sport: 13, gt: 15, gelik: 17, van: 12, uaz: 15, kamaz: 30, bus: 28, limo: 16 }; // litres per 100 km
const fuelEl = (() => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;z-index:21;right:calc(110px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));display:none;align-items:center;gap:6px;background:rgba(10,14,24,.7);border-radius:10px;padding:5px 9px;color:#fff;font:700 12px Rubik,sans-serif;pointer-events:none';
  e.innerHTML = '⛽<i style="display:block;width:70px;height:7px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden"><u style="display:block;height:100%;background:#4caf50"></u></i><b></b>'; document.body.appendChild(e); return e; })();
function fuelOf(c) { if (c.fuel === undefined) { const m = c.gIdx !== undefined ? gMeta(c.gIdx) : null; c.fuel = m && m.fuel !== undefined ? m.fuel : (TANK[c.type] || 60) * (c.owned ? .8 : rand(.35, .9)); } return c.fuel; }
let fuelWarn = 0;
function updFuel(dt) {
  const c = P.car; fuelEl.style.display = c && playing ? 'flex' : 'none'; if (!c) return;
  const tank = TANK[c.type] || 60, f = fuelOf(c), sp = speedOf(c);
  c.fuel = Math.max(0, f - sp * dt / 1000 * (BURN[c.type] || 10) / 100 * 12 * (1 + Math.abs(c.thr) * .6) - (c.thr ? .0004 * dt : 0));
  if (c.gIdx !== undefined) gMeta(c.gIdx).fuel = c.fuel;
  const k = c.fuel / tank; fuelEl.querySelector('u').style.width = k * 100 + '%'; fuelEl.querySelector('u').style.background = k < .15 ? '#f44336' : k < .35 ? '#ffb300' : '#4caf50'; fuelEl.querySelector('b').textContent = Math.round(c.fuel) + ' л';
  if (c.fuel <= 0) { c.thr = Math.min(c.thr, 0) * .3; if ((fuelWarn -= dt) < 0) { fuelWarn = 6; toast('⛽ Бензин кончился! Канистра в рюкзаке или толкай до заправки', 'bad', 2200); } }
  else if (k < .12 && (fuelWarn -= dt) < 0) { fuelWarn = 25; toast('⛽ Мало бензина — заправка отмечена на карте', '', 1800); const s = nearestFuel(); if (s && !RT.run) GPS.wp = { x: s.x, z: s.z }; }
}
{ const _upc = updPlayerCar; updPlayerCar = function (dt) { const r = _upc.apply(this, arguments); if (P.car && fuelOf(P.car) <= 0) { P.car.thr = Math.min(P.car.thr, 0) * .3; } return r; }; }
const FUELS = [];
function initFuel() {
  FUELS.push({ x: GAS.x, z: GAS.z, name: 'МЕЛ-ОЙЛ' });
  for (const [x, z, nm] of [[HALF + 16, -110, 'МЕЛ-ОЙЛ Восток'], [-HALF - 16, 130, 'МЕЛ-ОЙЛ Запад'], [60, HALF + 16, 'МЕЛ-ОЙЛ Юг']]) {
    const y = groundY(x, z), red = lam(0xd32f2f), white = lam(0xeeeeee); FUELS.push({ x, z, name: nm });
    const can = new THREE.Mesh(new THREE.BoxGeometry(9, .5, 6), red); can.position.set(x, y + 4.6, z); scene.add(can);
    for (const [dx, dz] of [[-3.8, -2.4], [3.8, -2.4], [-3.8, 2.4], [3.8, 2.4]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.3, 4.4, .3), white); p.position.set(x + dx, y + 2.2, z + dz); scene.add(p); addBox(x + dx - .2, x + dx + .2, z + dz - .2, z + dz + .2, y + 4.4, 'gas', y - .5); }
    for (const dx of [-1.6, 1.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.5, .45), red); p.position.set(x + dx, y + .75, z); scene.add(p); addBox(x + dx - .4, x + dx + .4, z - .3, z + .3, y + 1.5, 'pump', y - .5); }
  }
}
const nearestFuel = () => FUELS.slice().sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
function refuel() { const c = P.car, tank = TANK[c.type] || 60, need = Math.ceil(tank - fuelOf(c)); if (need < 1) return toast('Бак полный', '', 1000);
  const price = 58, L = Math.min(need, Math.floor(S.money / price)); if (L < 1) return toast('Не хватает денег на бензин', 'bad', 1400);
  money(-L * price, `Бензин ${L} л`); c.fuel += L; sfx('cash'); toast(`⛽ Заправлено ${L} л · −${fmt(L * price)} ₽`, 'good', 1800); }
ITEMS.canister = ['🛢', 'Канистра 10 л', 'Залить в бак машины, в которой сидишь', 700, u => { if (!P.car) { S.inv.canister = (S.inv.canister || 0) + 1; return toast('Сядь в машину', 'bad', 1200); } P.car.fuel = Math.min(TANK[P.car.type] || 60, fuelOf(P.car) + 10); toast('🛢 +10 л в бак', 'good', 1200); }];
SHELF.store.push('canister'); SHELF.tech.push('canister');
// ---------- TransportSystem: city buses ----------
const BUSES = [], LINES = [];
function initBuses() {
  if (STOPS.length < 4) return; const sorted = STOPS.slice().sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
  LINES.push({ n: 7, stops: sorted, col: 0xffb300 }, { n: 12, stops: sorted.filter((s, i) => i % 2 === 0).reverse(), col: 0x1e88e5 });
  STOPS.forEach((s, i) => s.name = s.name || ['Площадь', 'Рынок', 'Завод', 'Парк', 'Школа №5', 'Больница', 'Почта', 'Стадион', 'Вокзал', 'Гаражи', 'Баня', 'ДК'][i % 12]);
}
function spawnBus(L) {
  const st = L.stops[irand(0, L.stops.length - 1)]; if (Math.hypot(st.x - P.x, st.z - P.z) < 50) return;
  const c = makeCar('bus', L.col); c.x = st.x + st.sx * 3; c.z = st.z + st.sz * 3; c.y = groundY(c.x, c.z); c.yaw = rand(0, 6.28); c.driver = 'npc'; c.keep = true;
  c.ai = { mode: 'route' }; c.line = L; c.si = (L.stops.indexOf(st) + 1) % L.stops.length; c.waitT = 0; addDriver(c, 'ped'); cars.push(c); BUSES.push(c);
}
function updBuses(dt) {
  for (let i = BUSES.length - 1; i >= 0; i--) { const b = BUSES[i]; if (b.dead || b.removed || !cars.includes(b)) { BUSES.splice(i, 1); continue; } }
  for (const L of LINES) if (BUSES.filter(b => b.line === L).length < (isMobile ? 1 : 2)) spawnBus(L);
  for (const b of BUSES) {
    if (b.driver !== 'npc') continue; const s = b.line.stops[b.si], tx = s.x + s.sx * 3, tz = s.z + s.sz * 3, d = Math.hypot(tx - b.x, tz - b.z);
    if (b.waitT > 0) { b.waitT -= dt; b.thr = 0; b.brake = 1; b.steer = 0; if (b.waitT <= 0) b.si = (b.si + 1) % b.line.stops.length; continue; }
    if (d < 7) { b.waitT = 6; b.atStop = s; continue; } b.atStop = null;
    aiPursue(b, dt, .55, { isPt: true, x: tx, z: tz }); if (speedOf(b) > 10) b.thr = 0;
    if (Math.hypot(b.x - P.x, b.z - P.z) > 400 && !b.ride) { b.x = tx - rand(20, 40); b.z = tz; } // keep the line alive near the player
  }
  // the player rides
  if (RIDE.bus) { const b = RIDE.bus; if (b.dead || !cars.includes(b)) { rideEnd(); return; } P.x = b.x - Math.sin(b.yaw) * 2; P.z = b.z - Math.cos(b.yaw) * 2; P.y = b.y + .4; P.h.visible = false;
    if (b.atStop && RIDE.off === b.atStop) rideEnd(); }
}
const RIDE = { bus: null, off: null };
function rideEnd() { const b = RIDE.bus; RIDE.bus = null; P.h.visible = true; if (b) { const s = b.atStop || RIDE.off; if (s) { P.x = s.x + s.sx * 6; P.z = s.z + s.sz * 6; } b.ride = false; } P.y = groundY(P.x, P.z); camSnap = true; toast('🚌 Вышел на остановке', '', 1200); ach('bus'); }
function busAction() {
  if (RIDE.bus) return { label: 'ВЫЙТИ НА СЛЕД.', icon: '🛑', fn: () => { const L = RIDE.bus.line; RIDE.off = L.stops[RIDE.bus.si]; toast(`🛑 Выйдешь на «${RIDE.off.name}»`, '', 1400); } };
  if (P.car || P.inside) return null;
  const s = STOPS.find(s => Math.hypot(s.x - P.x, s.z - P.z) < 5); if (!s) return null;
  const b = BUSES.find(b => b.atStop === s && b.driver === 'npc');
  if (b) return { label: `АВТОБУС №${b.line.n} · 30 ₽`, icon: '🚌', fn: () => { if (S.money < 30) return toast('Нет 30 ₽ на проезд', 'bad', 1200); money(-30, `Проезд: автобус №${b.line.n}`); RIDE.bus = b; b.ride = true; RIDE.off = null; sfx('cash');
    toast(`🚌 №${b.line.n}: ${b.line.stops.map(s => s.name).join(' → ')}. Нажми «ВЫЙТИ НА СЛЕД.»`, 'good', 3200); } };
  return { label: 'РАСПИСАНИЕ', icon: '🚏', fn: () => showMenu(`🚏 Остановка «${s.name}»`, 'Проезд 30 ₽. Автобус стоит 6 секунд', LINES.map(L => { const bs = BUSES.filter(b => b.line === L); const eta = bs.length ? Math.min(...bs.map(b => Math.hypot(b.x - s.x, b.z - s.z))) / 8 : 99;
    return [`🚌 №${L.n}`, `≈ ${Math.max(1, Math.round(eta / 6))} мин · ${L.stops.length} ост.`, () => 'keep']; })) };
}
// ---------- JobSystem: job centre ----------
S.jobs = S.jobs || {};
const JOBX = [
  { id: 'bus', ic: '🚐', nm: 'Водитель маршрутки', pay: 'за пассажира', rep: 0, d: 'Возишь людей между остановками', start: () => startMinibus() },
  { id: 'taxi', ic: '🚕', nm: 'Таксист', pay: 'за поездку', rep: 0, d: 'Сядь в любое такси и нажми «Работа»', start: () => { if (P.car && P.car.type === 'taxi') { phClose(); jobButton(); } else toast('Найди такси (жёлтая машина) и сядь в неё', '', 2000); } },
  { id: 'courier', ic: '🛵', nm: 'Курьер', pay: '≈ 400 ₽', rep: 0, d: 'Забрать заказ и отвезти по адресу', start: () => startCourier() },
  { id: 'shop', ic: '🏪', nm: 'Работник магазина', pay: '600 ₽ за смену', rep: 0, d: 'Разгрузить товар у трёх магазинов', start: () => taskJob('shop', 600, shopTasks()) },
  { id: 'mech', ic: '🔧', nm: 'Механик', pay: '900 ₽ за смену', rep: 1, d: 'Починить 3 сломанные машины на улицах', start: () => taskJob('mech', 900, mechTasks()) },
  { id: 'ware', ic: '📦', nm: 'Работник склада', pay: '700 ₽ за смену', rep: 0, d: 'Перетаскать 5 коробок в Промзоне', start: () => taskJob('ware', 700, wareTasks()) },
  { id: 'truck', ic: '🚛', nm: 'Водитель КамАЗа', pay: '2 500 ₽ за рейс', rep: 2, d: 'Отвезти груз из Промзоны в Мелстроевку', start: () => taskJob('truck', 2500, truckTasks()) },
];
const jLvl = id => Math.floor(((S.jobs[id] || {}).done || 0) / 5);
APPHOOK.work = () => { phScr.innerHTML = '<h4>💼 Центр занятости</h4>' + (TJ.on ? `<div class="phr"><div>Сейчас: ${TJ.name}<small>шаг ${TJ.i + 1} из ${TJ.tasks.length}</small></div>${btn('Уволиться', 'r', () => { taskEnd(false); APPHOOK.work(); })}</div>` : '')
  + JOBX.map(j => { const st = S.jobs[j.id] || {}, lock = repLvl() < j.rep; return `<div class="phr"><div>${j.ic} ${j.nm} <small>${j.d} · ${j.pay}${jLvl(j.id) ? ` · ур.${jLvl(j.id)} (+${jLvl(j.id) * 10}%)` : ''} · смен ${st.done || 0}${lock ? ` · нужна репутация «${REP_T[j.rep]}»` : ''}</small></div>${lock ? '🔒' : btn('Начать', 'g', () => { if (job2.on || mini.on || job.on || TJ.on) return toast('Сначала закончи текущую работу', 'bad', 1500); phClose(); (S.jobs[j.id] = st).started = (st.started || 0) + 1; ach('firstJob'); j.start(); })}</div>`; }).join('')
  + `<div class="phr"><div>Заработано на работе<small>за всё время</small></div><b>${fmt(Object.values(S.jobs).reduce((a, s) => a + (s.earned || 0), 0))} ₽</b></div>`; };
openApp = (o => function (a) { if (a === 'work') { phApp = a; return APPHOOK.work(); } return o.apply(this, arguments); })(openApp);
const TJ = { on: false };
const jMark = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .15, 24), new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: .55 })); jMark.visible = false; scene.add(jMark);
function taskJob(id, pay, tasks) { if (!tasks || !tasks.length) return toast('Сейчас работы нет, попробуй позже', 'bad', 1500); Object.assign(TJ, { on: true, id, pay, tasks, i: 0, holdT: 0, name: JOBX.find(j => j.id === id).nm }); taskShow(); toast(`💼 ${TJ.name}: смена началась`, 'good', 1800); }
function taskShow() { const t = TJ.tasks[TJ.i]; setObj.job = true; setObj(`💼 ${t.txt}`, t.x, t.z); setObj.job = false; GPS.wp = { x: t.x, z: t.z }; jMark.position.set(t.x, groundY(t.x, t.z) + .1, t.z); jMark.visible = true; if (t.onShow) t.onShow(); }
function taskEnd(ok) { const id = TJ.id; TJ.on = false; jMark.visible = false; GPS.wp = null; if (storyObj) setObj(...storyObj); else setObj('');
  if (ok) { const st = S.jobs[id] = S.jobs[id] || {}, v = Math.round(TJ.pay * (1 + jLvl(id) * .1)); st.done = (st.done || 0) + 1; st.earned = (st.earned || 0) + v; money(v, `Зарплата: ${TJ.name}`); addRep(5); hype(6, 'fan');
    toast(`💼 Смена закрыта: <b>+${fmt(v)} ₽</b>${st.done % 5 === 0 ? ` · новый уровень профессии ${jLvl(id)}!` : ''}`, 'good', 2600); save(); } else toast('Смена прервана', '', 1300); }
function updTaskJob(dt) {
  if (!TJ.on) return; const t = TJ.tasks[TJ.i]; jMark.rotation.y += dt;
  const need = typeof t.car === 'function' ? t.car() : t.car; if (need && !(P.car && (need === true || P.car === need))) return;
  const o = P.car || P; if (Math.hypot(o.x - t.x, o.z - t.z) > (t.r || 3.5)) { TJ.holdT = 0; return; }
  if (t.hold) { TJ.holdT += dt; if (TJ.holdT < t.hold) { if (Math.random() < dt * 4) sparks(t.x, groundY(t.x, t.z) + .8, t.z, 1); robEl.style.display = 'block'; robEl.querySelector('b').textContent = t.act || '…'; robEl.querySelector('u').style.width = TJ.holdT / t.hold * 100 + '%'; return; } robEl.style.display = 'none'; }
  if (t.done) t.done(); TJ.holdT = 0; TJ.i++; sfx('click'); if (TJ.i >= TJ.tasks.length) taskEnd(true); else taskShow();
}
const shopTasks = () => { const sh = doors.filter(d => d.kind === 'shop').sort(() => Math.random() - .5).slice(0, 3); return sh.map((d, i) => ({ x: d.x + d.nx * 1.5, z: d.z + d.nz * 1.5, txt: `Разгрузи товар у «${d.name || 'магазина'}» (${i + 1}/3)`, hold: 4, act: '📦 Разгрузка…' })); };
function mechTasks() { const out = [];
  for (let k = 0; k < 60 && out.length < 3; k++) { const n = NAV[irand(0, NAV.length - 1)]; if (Math.hypot(n.x - P.x, n.z - P.z) < 60 || pointBlocked(n.x, n.z)) continue;
    let car = null; out.push({ x: n.x, z: n.z, r: 4.5, txt: `Почини сломанную машину (${out.length + 1}/3)`, hold: 5, act: '🔧 Ремонт…', onShow() { if (!car) { car = makeCar(pick(['sedan', 'oka', 'taxi'])); car.x = n.x; car.z = n.z; car.y = groundY(n.x, n.z); car.yaw = rand(0, 6); car.hp = car.T.hp * .3; car.keep = true; cars.push(car); placeCar(car, 0); } }, done() { if (car) { car.hp = car.T.hp; car.keep = false; } } }); }
  return out; }
function wareTasks() { const D = DISTRICTS.find(d => d.id === 'prom'); if (!D) return []; const [ax, az] = dPt(D, D.r0 + 30, -40), [bx, bz] = dPt(D, D.r0 + 30, 30), out = [];
  for (let i = 0; i < 5; i++) { out.push({ x: ax, z: az, txt: `Возьми коробку на складе (${i + 1}/5)`, hold: 1.2, act: '📦 Берёшь…' }); out.push({ x: bx, z: bz, txt: `Отнеси коробку к фуре (${i + 1}/5)`, hold: 1.2, act: '📦 Грузишь…' }); } return out; }
function truckTasks() { const D = DISTRICTS.find(d => d.id === 'prom'); if (!D) return []; const [ax, az] = dPt(D, D.r0 + 40, 0); let kz = null;
  return [{ x: ax, z: az, r: 6, txt: 'Сядь в КамАЗ на базе в Промзоне', onShow() { kz = makeCar('kamaz'); kz.x = ax + 5; kz.z = az; kz.y = groundY(kz.x, kz.z); kz.keep = true; cars.push(kz); placeCar(kz, 0); } },
    { x: VILLAGE.x + 40, z: VILLAGE.z, r: 8, car: () => kz || true, txt: 'Отвези груз в Мелстроевку', hold: 2, act: '🚛 Разгрузка…' }, { x: GAS.x, z: GAS.z + 12, r: 8, car: () => kz || true, txt: 'Верни КамАЗ на заправку «МЕЛ-ОЙЛ»', done() { if (kz) kz.keep = false; } }]; }
// ---------- Contacts with dialogues ----------
const CONTACTS = [
  { n: 'Ашот', ic: '🧔', say: () => 'Брат, есть дело. Посылку отвезти надо, по-тихому. 1 500 даю.', ch: [['Берусь', () => { const n = NAV[irand(0, NAV.length - 1)]; taskJob('courier', 1500, [{ x: n.x, z: n.z, txt: 'Отвези посылку Ашота', hold: 1.5, act: '📦 Передаёшь…' }]); return 'Красавчик! Адрес скинул на GPS.'; }], ['Не сейчас', () => { addRep(-1); return 'Эх, ладно. Звони, если что.'; }]] },
  { n: 'Палыч (оружейка)', ic: '👴', say: () => `Патроны к «${WEAPONS[S.cur].name}» подвезти? 600 рублей, доставка бесплатно.`, ch: [['Вези', () => { const W = WEAPONS[S.cur]; if (!W.ammoPack) return 'Для этой штуки патронов не бывает, сынок.'; if (S.money < 600) return 'Денег нет — патронов нет.'; money(-600, 'Палыч: доставка патронов'); S.ammo[S.cur] = (S.ammo[S.cur] || 0) + Math.round(W.ammoPack / 2); updHud(); return 'Курьер уже у тебя. Не балуй!'; }], ['Ничего не надо', () => 'Ну смотри.']] },
  { n: 'Колян (гаражи)', ic: '🔧', say: () => 'Здоров! Тачку подлатать или к тебе пригнать?', ch: [['Почини, в которой сижу (1 500)', () => { const c = P.car; if (!c) return 'Ты пешком, братан.'; if (S.money < 1500) return 'Бесплатно не работаю.'; money(-1500, 'Колян: ремонт на выезде'); c.hp = c.T.hp; c.fuel = Math.max(fuelOf(c), 10); return 'Готово, и бензина плеснул.'; }], ['Пригони мою машину (800)', () => { if (!S.cars.length) return 'У тебя машин нет.'; if (S.money < 800) return 'Нужно 800.'; money(-800, 'Колян: доставка машины'); callCar(S.cars.length - 1); return 'Стоит рядом, ключи под ковриком.'; }], ['Пока', () => 'Давай.']] },
  { n: 'Бабушка Зина', ic: '👵', say: () => 'Внучек! Купишь бабушке батон и молочка? Я тебе пирожков напеку.', ch: [['Вот, держи', () => { if (!S.inv.bread || !S.inv.milk) return 'Так у тебя ж нету, внучек. Купи в магазине на полке.'; S.inv.bread--; S.inv.milk--; for (const k of ['bread', 'milk']) if (!S.inv[k]) delete S.inv[k]; addRep(15); money(300, 'Бабушка Зина: на конфеты'); heal(40); return 'Ой спасибо! Вот пирожки и 300 рублей на конфеты.'; }], ['Потом, ба', () => 'Ох, все вы так...']] },
  { n: 'Мама', ic: '👩', say: () => S.wanted ? 'Сынок, тебя по телевизору показывают! Что ты опять натворил?!' : 'Сынок, ты покушал? Шапку надел?', ch: [['Всё хорошо, мам', () => { addRep(2); return 'Ну смотри мне. Люблю тебя!'; }], ['Мам, займи денег', () => { if ((S.momT || -1) === S.day) return 'Я тебе сегодня уже давала!'; S.momT = S.day; money(500, 'Мама: перевод'); return 'Вот 500, только на еду!'; }]] },
];
APPHOOK.contacts = () => { phScr.innerHTML = '<h4>📇 Контакты</h4>' + CONTACTS.map((c, i) => `<div class="phr"><div>${c.ic} ${c.n}</div>${btn('📞', 'g', () => talk(i))}</div>`).join(''); };
function talk(i, reply) { const c = CONTACTS[i]; sfx('click');
  phScr.innerHTML = `<h4>${c.ic} ${c.n}</h4><div class="phr" style="display:block"><small>${c.n}:</small>${reply || c.say()}</div>` + (reply ? btn('Положить трубку', 'n', () => APPHOOK.contacts()) : c.ch.map(([t, f]) => btn(t, '', () => { const r = f(); MSGS.unshift({ t: GT.t, day: S.day, txt: `${c.n}: ${r}` }); talk(i, r); })).join(' ')); }
APPS.splice(4, 0, ['contacts', '📇', 'Контакты', '#0e7c86']);
// ---------- map: all places with filters, any point as destination ----------
const MAPF = { fuel: true, service: true, flat: true, stop: true, atm: false, job: true };
const MAPI = { fuel: '⛽', service: '🔧', flat: '🏠', stop: '🚏', atm: '🏧', job: '💼' };
const mapBar = (() => { const e = document.createElement('div'); e.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px'; bigEl.appendChild(e);
  for (const k of Object.keys(MAPF)) { const b = document.createElement('button'); b.style.cssText = 'border:0;border-radius:10px;padding:6px 10px;font:700 14px Rubik,sans-serif;color:#fff'; const upd = () => b.style.background = MAPF[k] ? '#2f81f7' : '#30363d'; upd(); b.textContent = MAPI[k];
    b.addEventListener('pointerdown', ev => { ev.stopPropagation(); MAPF[k] = !MAPF[k]; upd(); drawBigMap(); }); e.appendChild(b); } return e; })();
{ const _d = drawBigMap; drawBigMap = function () { _d.apply(this, arguments); const g = bigC.getContext('2d'); g.font = '22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const put = (k, x, z) => { if (MAPF[k]) g.fillText(MAPI[k], bx(x), bx(z)); };
  FUELS.forEach(s => put('fuel', s.x, s.z)); SERVICES.forEach(s => put('service', s.x, s.z)); FLATS.forEach(f => { const d = flatDoor(f); if (d) put('flat', d.x, d.z); }); STOPS.forEach(s => put('stop', s.x, s.z)); ATMS.forEach(a => put('atm', a.x, a.z));
  if (TJ.on) { const t = TJ.tasks[TJ.i]; put('job', t.x, t.z); } }; }
// ---------- time speed ----------
const TSPEED = [1, 2, 4]; let tsI = 0;
{ const _si = settingsItems; settingsItems = function () { const L = _si.apply(this, arguments); L.push(['tspd', '⏱', 'Скорость времени', '×' + TSPEED[tsI], () => { tsI = (tsI + 1) % TSPEED.length; S.tspd = tsI; }]); return L; }; }
let tsBase = null;
function updTimeSpeed() { if (tsBase === null) { tsBase = TOD.speed; tsI = S.tspd || 0; } TOD.speed = tsBase * TSPEED[tsI]; }
// ---------- hook into the frame ----------
{ const _fa = findAction; findAction = function () { return busAction() || _fa.apply(this, arguments); }; }
{ const _fa = findAction; findAction = function () { if (P.car && speedOf(P.car) < 2 && FUELS.some(s => Math.hypot(P.car.x - s.x, P.car.z - s.z) < 7)) return { label: 'ЗАПРАВИТЬ', icon: '⛽', fn: refuel }; return _fa.apply(this, arguments); }; }
Object.assign(ACH, { bus: ['🚌', 'Пассажир', 'Проехать на автобусе'], firstJob: ['💼', 'Трудоустроен', 'Выйти на первую смену из центра занятости'] });
function updCity2(dt) { updFuel(dt); updBuses(dt); updTaskJob(dt); updTimeSpeed(); }
