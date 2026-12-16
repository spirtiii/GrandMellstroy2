/* =================== v12: PROPERTY, GARAGE, AUTO SERVICE, DEALER, RAD ===================
   ApartmentSystem: four flats to buy or rent, each with its own interior (hall, kitchen, living room, bedroom,
   windows, lights) and working things: bed, fridge, TV, light switch, sofa, wardrobe, furniture shop.
   GarageSystem: every bought car is kept with name, colour and tuning; call it, rename it, sell it.
   Auto service (3 places): repair, paint, engine / handling / armour upgrades that change the physics.
   Dealer: all civilian models with real stats, plus daily used offers. Radio: five generated stations. */
const FLATS = [
  { id: 'khr', name: 'Хрущёвка-студия', sub: 'Старая панелька, 1 комната, вид на гаражи', price: 45000, rent: 900, tier: 0, wall: 0xd7ccc8, floor: 0x8d6e63, emoji: '🏢', grad: '#5d4037,#a1887f' },
  { id: 'dvu', name: 'Двушка у парка', sub: 'Кухня, гостиная, спальня, ремонт 2010-х', price: 120000, rent: 2200, tier: 1, wall: 0xfff3e0, floor: 0xa1887f, emoji: '🏠', grad: '#1565c0,#90caf9' },
  { id: 'nov', name: 'Новостройка «Мелстрой-Сити»', sub: 'Современная, панорамные окна, умный свет', price: 380000, rent: 6500, tier: 2, wall: 0xeceff1, floor: 0xcfd8dc, emoji: '🏙', grad: '#00695c,#80cbc4' },
  { id: 'pen', name: 'Пентхаус на крыше', sub: 'Камин, рояль, люстра, огромная гостиная', price: 1200000, rent: 19000, tier: 3, wall: 0x263238, floor: 0x3e2723, emoji: '👑', grad: '#4a148c,#ffb300' },
];
const FURN = [['tv', '📺', 'Плазма 75"', 25000], ['sofa', '🛋', 'Кожаный диван', 18000], ['rug', '🟥', 'Ковёр на стену', 4000], ['plant', '🪴', 'Фикус', 1500], ['aqua', '🐠', 'Аквариум', 30000], ['pic', '🖼', 'Портрет Мелстроя', 7000], ['lamp', '💡', 'Торшер', 3500], ['pc', '🖥', 'Стрим-сетап', 60000]];
function flatDoor(f) { return doors.find(d => d.flat === f.id); }
function flatOwned(f) { const s = S.flats[f.id]; return s && (s.own || (s.rent && s.paid >= S.day)); }
function initFlats() {
  const hs = doors.filter(d => d.kind === 'house').sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  FLATS.forEach((f, i) => { const d = hs[Math.min(hs.length - 1, [3, Math.floor(hs.length * .35), Math.floor(hs.length * .6), Math.floor(hs.length * .15)][i])]; if (d && !d.flat) d.flat = f.id; });
}
function payRent() { for (const f of FLATS) { const s = S.flats[f.id]; if (!s || !s.rent || s.paid >= S.day) continue;
  if (S.money >= f.rent) { money(-f.rent, `Аренда: ${f.name}`); s.paid = S.day; toast(`🏠 Списана аренда «${f.name}» −${fmt(f.rent)} ₽`, '', 2000); } else { delete S.flats[f.id]; dropFlatInterior(f); toast(`🏠 Нечем платить — тебя выселили из «${f.name}»`, 'bad', 2600); } } }
function dropFlatInterior(f) { const d = flatDoor(f); if (d && interiors[d.id]) { scene.remove(interiors[d.id].grp); delete interiors[d.id]; } }
function buyFlat(f, rent) {
  const cost = rent ? f.rent : f.price; if (S.money < cost) return toast('Не хватает денег', 'bad', 1400);
  money(-cost, (rent ? 'Аренда: ' : 'Покупка квартиры: ') + f.name); S.flats[f.id] = rent ? { rent: true, paid: S.day, furn: (S.flats[f.id] || {}).furn || [] } : { own: true, furn: (S.flats[f.id] || {}).furn || [] };
  S.inv.keys = 1; dropFlatInterior(f); ach('firstFlat'); addRep(rent ? 5 : 25); save(); sfx('cash');
  toast(`🔑 <b>${f.name}</b> — ${rent ? 'снята на день' : 'теперь твоя'}! Метка на GPS`, 'good', 2600); const d = flatDoor(f); if (d) GPS.wp = { x: d.x, z: d.z };
}
// flat interiors replace the stranger's flat behind the same door
{ const _bi = buildInterior; buildInterior = function (d) { const f = d.flat && FLATS.find(f => f.id === d.flat); return f && flatOwned(f) ? buildFlat(d, f) : _bi.apply(this, arguments); }; }
function buildFlat(d, f) {
  const W = 14 + f.tier * 2, D = 10 + f.tier, H = 2.9 + f.tier * .3, X = 3000 + d.id * 70, Z = 3000, grp = new THREE.Group(); scene.add(grp);
  const box = (w, h, dd, x, z, col, y = 0, solid = true, emi) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), emi ? new THREE.MeshBasicMaterial({ color: col }) : lam(col)); m.position.set(X + x, y + h / 2, Z + z); m.castShadow = m.receiveShadow = !emi; grp.add(m); if (solid) addBox(X + x - w / 2, X + x + w / 2, Z + z - dd / 2, Z + z + dd / 2, y + h); return m; };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), f.tier >= 2 ? pbr('tiles', { rep: 1, rough: .3, color: f.floor }) : pbr('wood', { rep: 1, rough: .55 })); fl.rotation.x = -Math.PI / 2; fl.position.set(X, .01, Z); grp.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(0xfafafa)); ce.rotation.x = Math.PI / 2; ce.position.set(X, H, Z); grp.add(ce);
  const wall = (x0, x1, z0, z1) => box(x1 - x0, H, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, f.wall);
  wall(-W / 2 - .3, W / 2 + .3, -D / 2 - .3, -D / 2); wall(-W / 2 - .3, W / 2 + .3, D / 2, D / 2 + .3); wall(-W / 2 - .3, -W / 2, -D / 2, D / 2); wall(W / 2, W / 2 + .3, -D / 2, D / 2);
  // rooms: hall by the door, kitchen left, living room in the middle, bedroom right (doorways in the partitions)
  const kx = -W / 2 + 4, bx = W / 2 - 4.2;
  box(.15, H, D / 2 - 1.2, kx, -D / 4 - .6, f.wall); box(.15, H, D / 2 - 2.4, kx, D / 4 + 1.2, f.wall); box(.15, H, D / 2 - 1.2, bx, -D / 4 - .6, f.wall); box(.15, H, D / 2 - 2.4, bx, D / 4 + 1.2, f.wall);
  // windows (glow with the sky)
  const winC = TOD.night > .5 ? 0x1a2340 : 0xbfe3ff; for (const x of [kx - 2, 0, bx + 2.1]) box(f.tier >= 2 ? 3.2 : 1.6, f.tier >= 2 ? 2 : 1.4, .05, x, -D / 2 + .03, winC, 1, false, true);
  const spots = [{ x: X, z: Z + D / 2 - 1, label: 'ВЫЙТИ', icon: '🚪', fn: () => leaveInterior() }], st = S.flats[f.id];
  // kitchen
  box(.6, .9, 2.6, -W / 2 + .4, -1, 0xeeeeee); const fridge = box(.7, 1.9, .7, -W / 2 + .45, 1.2, 0xf5f5f5); box(1.2, .75, .8, kx - 1.8, 1, 0x8d6e63);
  spots.push({ x: X - W / 2 + 1.3, z: Z + 1.2, label: 'ХОЛОДИЛЬНИК', icon: '🧊', fn: () => { if (st.fridge === S.day) return toast('Холодильник пустой до завтра', 'bad', 1300); st.fridge = S.day; heal(30); invAdd('milk'); toast('🧊 Поел дома: +30 HP, молоко в рюкзак', 'good', 1800); save(); } });
  // living room: sofa, tv, light switch
  box(2.4, .5, .9, 0, D / 2 - 2.2, f.tier === 3 ? 0x4e342e : 0x5c6bc0); box(2.4, .9, .25, 0, D / 2 - 1.7, f.tier === 3 ? 0x4e342e : 0x5c6bc0);
  const tvW = f.tier >= 2 ? 2.4 : 1.2; box(tvW + .1, tvW * .6 + .1, .08, 0, -D / 2 + .3, 0x111111, 1.1, false); const scr = box(tvW, tvW * .6, .02, 0, -D / 2 + .36, 0x101418, 1.15, false, true);
  spots.push({ x: X, z: Z + D / 2 - 2.9, label: 'ДИВАН', icon: '🛋', fn: () => { P.yaw = Math.PI; P.h.anim.mode = 'sit'; heal(10); toast('🛋 Отдохнул на диване: +10 HP', 'good', 1300); } });
  let tvOn = false; spots.push({ x: X + 1.6, z: Z - D / 2 + 1.6, label: 'ТЕЛЕВИЗОР', icon: '📺', fn: () => { tvOn = !tvOn; scr.material.color.setHex(tvOn ? 0x6ec6ff : 0x101418); if (tvOn) { const n = [`По НТВ: «Мелстрой снова в розыске (${S.wanted}★)»`, 'Прогноз: снег, гололёд, будьте осторожны', `Курс рубля упал, а у Мелстроя ${fmt(S.money)} ₽`, 'В Кривозаводске открылся новый автосервис']; toast('📺 ' + pick(n), '', 2600); hype(2, 'fan'); } } });
  let lightOn = true; spots.push({ x: X - 1.6, z: Z + D / 2 - .6, label: 'СВЕТ', icon: '💡', fn: () => { lightOn = !lightOn; roomLight.intensity = lightOn ? (Q.pbr ? 30 : 2) : 0; toast(lightOn ? '💡 Свет включён' : '🌑 Свет выключен', '', 900); } });
  // bedroom: bed, wardrobe
  box(2, .55, 2.4, bx + 2, -D / 2 + 1.6, 0xeceff1); box(2, .9, .15, bx + 2, -D / 2 + .45, 0x6d4c41); box(1, 2.1, .6, W / 2 - .4, D / 2 - 1.2, 0x8d6e63);
  spots.push({ x: X + bx + 2, z: Z - D / 2 + 3.4, label: 'СПАТЬ', icon: '🛏', fn: () => { ach('sleep'); doSleep(); } });
  spots.push({ x: X + W / 2 - 1.2, z: Z + D / 2 - 1.2, label: 'ГАРДЕРОБ', icon: '👕', fn: () => openShop('clothes', d) });
  // tier extras
  if (f.tier >= 2) { box(.6, 1.1, .6, bx - 1, -D / 2 + .5, 0x9e9e9e); }
  if (f.tier === 3) { const fp = box(1.8, 1.2, .6, -2.4, -D / 2 + .35, 0x5d4037); box(1.2, .5, .1, -2.4, -D / 2 + .66, 0xff7043, .25, false, true); box(1.6, 1, .8, 3, 1, 0x111111); box(.8, .3, .8, 0, 0, 0xffe082, H - .5, false, true); }
  // bought furniture lives in fixed places
  const SLOT = { tv: [3.2, -D / 2 + .3, 1.6, .9, .1, 0x111111, 1.2], sofa: [-2.6, D / 2 - 2.2, 2.2, .8, .9, 0x6d4c41, 0], rug: [0, -D / 2 + .1, 2.4, 1.6, .03, 0xb71c1c, 1.1], plant: [-1.4, -D / 2 + .6, .5, 1.3, .5, 0x2e7d32, 0], aqua: [kx + .5, D / 2 - .5, 1.4, .8, .45, 0x4fc3f7, .7], pic: [bx - .1, 0, .04, .9, 1.2, 0xffcc80, 1.2], lamp: [1.6, D / 2 - 2.2, .3, 1.7, .3, 0xffe082, 0], pc: [bx + 2.4, D / 2 - .6, 1.4, .8, .6, 0x37474f, .7] };
  for (const k of st.furn || []) { const s = SLOT[k]; if (s) box(s[2], s[3], s[4], s[0], s[1], s[5], s[6], false, k === 'aqua' || k === 'lamp'); }
  spots.push({ x: X + 2.4, z: Z + D / 2 - 1, label: 'МЕБЕЛЬ', icon: '🛋', fn: () => showMenu('🛋 Мебель', 'Покупка ставится на место сразу', FURN.map(([k, ic, nm, pr]) => [`${ic} ${nm}`, (st.furn || []).includes(k) ? '✅ есть' : fmt(pr) + ' ₽', () => { if ((st.furn || []).includes(k)) return 'Уже стоит'; if (S.money < pr) return 'Не хватает денег'; money(-pr, 'Мебель: ' + nm); (st.furn = st.furn || []).push(k); save(); sfx('cash'); const I = interiors[d.id]; leaveInterior(); setTimeout(() => { scene.remove(I.grp); delete interiors[d.id]; toast(`${ic} ${nm} уже дома — заходи посмотреть`, 'good', 2000); }, 900); }])) });
  return { grp, X, Z, W, D, spots, door: d, npcs: [], lampY: H - .4 };
}
APPHOOK.home = () => {
  phScr.innerHTML = '<h4>🏠 Недвижимость</h4>' + FLATS.map(f => { const s = S.flats[f.id], own = s && s.own, rented = s && s.rent && s.paid >= S.day;
    return `<div class="phr" style="display:block;padding:0;overflow:hidden"><div style="height:86px;background:linear-gradient(135deg,${f.grad});display:flex;align-items:center;justify-content:center;font-size:46px">${f.emoji}</div><div style="padding:9px 11px"><b>${f.name}</b><small>${f.sub}</small>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:7px"><span>${own ? '✅ твоя' : rented ? '🔑 снята' : `${fmt(f.price)} ₽ · аренда ${fmt(f.rent)}/день`}</span><span>${own || rented ? btn('GPS', 'n', () => { const d = flatDoor(f); if (d) { GPS.wp = { x: d.x, z: d.z }; phClose(); } }) : btn('Снять', 'n', () => { buyFlat(f, true); APPHOOK.home(); }) + ' ' + btn('Купить', 'g', () => { buyFlat(f, false); APPHOOK.home(); })}</span></div></div></div>`; }).join('');
};
// ---------- GarageSystem ----------
const DRIVE = { sedan: 'передний', taxi: 'передний', oka: 'передний', sport: 'задний', gt: 'задний', limo: 'задний', gelik: 'полный', uaz: 'полный', van: 'задний', kamaz: 'полный' };
const DEALER = ['oka', 'sedan', 'taxi', 'uaz', 'van', 'sport', 'gelik', 'limo', 'gt', 'kamaz'];
const priceOf = t => CARS[t].price || { oka: 2500, taxi: 4500, uaz: 9000, van: 7000, limo: 90000, kamaz: 35000 }[t] || 60000;
function carStats(t, m = {}) { const T = CARS[t], e = m.eng || 0, h = m.hdl || 0, a = m.arm || 0;
  return { vmax: Math.round(T.vmax * (1 + .05 * e) * 3.6), acc: (100 / 3.6 / (T.acc * (1 + .12 * e))).toFixed(1), power: Math.round(T.acc * (1 + .12 * e) * T.mass * T.vmax / 1150), hand: Math.round(T.grip * (1 + .1 * h) * T.steer * 10), mass: T.mass, drive: DRIVE[t] || 'задний', hp: Math.round(T.hp * (1 + .3 * a)) }; }
function gMeta(i) { return S.garage[i] || (S.garage[i] = { name: CARS[S.cars[i]].name, col: null, eng: 0, hdl: 0, arm: 0 }); }
function applyTune(c, m) { const T0 = CARS[c.type]; c.T = Object.assign({}, T0, { acc: T0.acc * (1 + .12 * (m.eng || 0)), vmax: T0.vmax * (1 + .05 * (m.eng || 0)), grip: T0.grip * (1 + .1 * (m.hdl || 0)), steer: T0.steer * (1 + .06 * (m.hdl || 0)), hp: T0.hp * (1 + .3 * (m.arm || 0)) });
  if (m.col != null) paintCar(c, m.col); }
function paintCar(c, col) { const nm = carMaterial(c.type, col); c.vis.traverse(o => { if (o.isMesh && o.material === c.bodyMat) o.material = nm; }); c.bodyMat = nm; c.col = col; }
function linkGarage() { const own = cars.filter(c => c.owned && c.gIdx === undefined); S.cars.forEach((t, i) => { const c = own.find(o => o.type === t && o.gIdx === undefined); if (c) { c.gIdx = i; applyTune(c, gMeta(i)); c.hp = c.T.hp; } }); }
function garageAdd(t, c) { S.cars.push(t); const i = S.cars.length - 1; gMeta(i); if (c) { c.owned = true; c.gIdx = i; } ach('ownCar'); if (S.cars.length >= 5) ach('collector'); save(); return i; }
function callCar(i) { let c = cars.find(o => o.gIdx === i && !o.dead);
  if (!c) { c = spawnOwned(S.cars[i], P.x, P.z, 0); c.gIdx = i; applyTune(c, gMeta(i)); c.hp = c.T.hp; }
  for (let k = 0; k < 16; k++) { const a = camYaw + Math.PI / 2 + k * .4, x = P.x + Math.sin(a) * 5, z = P.z + Math.cos(a) * 5; if (!pointBlocked(x, z) && !P.inside) { c.x = x; c.z = z; c.y = groundY(x, z); c.yaw = camYaw; c.vx = c.vz = 0; placeCar(c, 0); break; } }
  toast(`🚗 ${gMeta(i).name} подъехала`, 'good', 1400); }
APPHOOK.garage = () => {
  phScr.innerHTML = '<h4>🚗 Гараж</h4>' + S.cars.map((t, i) => { const m = gMeta(i), s = carStats(t, m), c = cars.find(o => o.gIdx === i);
    return `<div class="phr" style="display:block"><b>${m.name}</b> <small>${CARS[t].name} · ${c ? (c.dead ? 'разбита' : `${Math.round(c.hp / c.T.hp * 100)}% целая`) : 'в гараже'}</small>
    <small>${s.vmax} км/ч · 0-100 ${s.acc} с · ${s.power} л.с. · управл. ${s.hand} · ${s.mass} кг · привод ${s.drive}${m.eng || m.hdl || m.arm ? ` · тюнинг Д${m.eng} У${m.hdl} Б${m.arm}` : ''}</small>
    <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">${btn('Подать сюда', 'g', () => { phClose(); callCar(i); })}${btn('Имя', 'n', () => { const n = prompt('Название машины', m.name); if (n) { m.name = n.slice(0, 24); save(); APPHOOK.garage(); } })}${S.cars.length > 1 ? btn(`Продать ${fmt(Math.round(priceOf(t) * .55))}`, 'r', () => { if (!confirm('Продать ' + m.name + '?')) return; sellCar(i); APPHOOK.garage(); }) : ''}</div></div>`; }).join('') + '<small>Купить машины — «Мелстрой Моторс». Ремонт и тюнинг — в автосервисе (метки 🔧 на GPS).</small>';
};
function sellCar(i) { const t = S.cars[i], c = cars.find(o => o.gIdx === i), v = Math.round(priceOf(t) * .55); if (c) { if (P.car === c) exitCar(true); removeCar(c); }
  S.cars.splice(i, 1); const g = {}; Object.keys(S.garage).forEach(k => { const n = +k; if (n < i) g[n] = S.garage[k]; else if (n > i) g[n - 1] = S.garage[k]; }); S.garage = g;
  for (const o of cars) if (o.gIdx > i) o.gIdx--; money(v, 'Продажа машины: ' + CARS[t].name); save(); }
// dealer replaces the old 4-car list
{ const _os = openShop; openShop = function (kind, d) { if (kind !== 'cars') return _os.apply(this, arguments); dealerMenu(); }; }
function dealerMenu() {
  const used = DEALER.filter((t, i) => (wHash(S.day, i) < .3)).slice(0, 3);
  const L = DEALER.map(t => { const s = carStats(t), p = priceOf(t); return [`🚗 ${CARS[t].name} <small style="opacity:.7">${s.vmax} км/ч · ${s.power} л.с. · ${s.drive}</small>`, fmt(p) + ' ₽', () => buyCarT(t, p, 1)]; });
  for (const t of used) { const p = Math.round(priceOf(t) * .55); L.push([`🔧 Б/у ${CARS[t].name} <small style="opacity:.7">помятая, 60% целая</small>`, fmt(p) + ' ₽', () => buyCarT(t, p, .6)]); }
  if (P.car && P.car.gIdx !== undefined) L.push(['💸 Сдать свою машину', fmt(Math.round(priceOf(P.car.type) * .55)) + ' ₽', () => { sellCar(P.car.gIdx); }]);
  L.push(['Уйти', '', () => { }]); showMenu('Мелстрой Моторс', 'Менеджер: «Все с документами, мамой клянусь»', L);
}
function buyCarT(t, p, cond) { if (S.money < p) return 'Не хватает денег, шеф'; money(-p, 'Покупка машины: ' + CARS[t].name); const c = spawnOwned(t, POI.cars.x + POI.cars.nx * 7, POI.cars.z + POI.cars.nz * 7); const i = garageAdd(t, c); applyTune(c, gMeta(i)); c.hp = c.T.hp * cond; sfx('cash'); toast(`🔑 <b>${CARS[t].name}</b> ждёт у входа!`, 'good', 2200); }
// ---------- auto service ----------
const SERVICES = [];
function initService() {
  const add = (x, z, name) => { SERVICES.push({ x, z, name }); const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 32), new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: .75 })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, groundY(x, z) + .06, z); scene.add(ring);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.2), new THREE.MeshBasicMaterial({ map: textTex(['🔧 АВТОСЕРВИС'], 512, 120, '#263238', '#ffb300', '800 60px Rubik, sans-serif'), side: THREE.DoubleSide })); sg.position.set(x, groundY(x, z) + 4.2, z); scene.add(sg); SERVICES.at(-1).sign = sg; };
  if (POI.cars) add(POI.cars.x + POI.cars.nx * 16, POI.cars.z + POI.cars.nz * 16, 'Мелстрой Моторс');
  add(GAS.x + 14, GAS.z, 'МЕЛ-ОЙЛ'); const pb = DBLD.find(b => b.D === 'prom'); if (pb) add(pb.x + 12, pb.z + 12, 'Гаражи Коляна');
}
const COLORS = [['Чёрный', 0x111111], ['Белый', 0xf5f5f5], ['Красный', 0xc62828], ['Синий', 0x1565c0], ['Мелстрой-золото', 0xd4af37], ['Розовый', 0xff4fa3], ['Зелёный', 0x2e7d32], ['Хаки', 0x55603a]];
function serviceMenu() {
  const c = P.car; if (!c) return; const i = c.gIdx, m = i !== undefined ? gMeta(i) : (c.tmpTune = c.tmpTune || { eng: 0, hdl: 0, arm: 0 }), dmg = Math.max(0, Math.round((c.T.hp - c.hp) * 18));
  const up = (k, nm, ic) => { const lv = m[k] || 0, p = [6000, 14000, 28000][lv]; return [`${ic} ${nm} ур.${lv + 1}`, lv >= 3 ? 'МАКС' : fmt(p) + ' ₽', () => { if (lv >= 3) return 'Уже максимум'; if (S.money < p) return 'Не хватает денег'; money(-p, `Тюнинг: ${nm} ур.${lv + 1}`); m[k] = lv + 1; applyTune(c, m); c.hp = Math.min(c.hp + 1, c.T.hp); ach('tuner'); save(); sfx('cash'); serviceMenu(); return 'keep'; }]; };
  const L = [[`🔧 Ремонт (${Math.round(c.hp / c.T.hp * 100)}%)`, dmg ? fmt(dmg) + ' ₽' : 'целая', () => { if (!dmg) return 'Машина целая'; if (S.money < dmg) return 'Не хватает денег'; money(-dmg, 'Ремонт машины'); c.hp = c.T.hp; c.burnT = 0; if (c.dents) c.dents = 0; sfx('cash'); serviceMenu(); return 'keep'; }],
    ...COLORS.map(([nm, col]) => [`🎨 Покраска: ${nm}`, '2 500 ₽', () => { if (S.money < 2500) return 'Не хватает денег'; money(-2500, 'Покраска: ' + nm); paintCar(c, col); m.col = col; save(); sfx('cash'); return 'keep'; }]),
    up('eng', 'Двигатель (+12% разгон, +5% скорость)', '⚙️'), up('hdl', 'Подвеска и руль (+10% сцепление)', '🛞'), up('arm', 'Бронирование (+30% прочность)', '🛡')];
  if (i === undefined && !c.keep && !['police', 'swat', 'ambulance', 'bus', 'plow', 'dozer'].includes(c.type)) L.push(['📑 Оформить в свой гараж', '3 000 ₽', () => { if (S.money < 3000) return 'Не хватает денег'; money(-3000, 'Документы на машину'); const k = garageAdd(c.type, c); Object.assign(gMeta(k), m, { col: c.col }); toast('🔑 Машина теперь твоя и в гараже', 'good', 1800); }]);
  L.push(['Уехать', '', () => { }]); showMenu('🔧 Автосервис', `${i !== undefined ? gMeta(i).name : CARS[c.type].name} · ${carStats(c.type, m).vmax} км/ч · ${carStats(c.type, m).power} л.с.`, L);
}
{ const _fa = findAction; findAction = function () { if (P.car && speedOf(P.car) < 3) for (const s of SERVICES) if (Math.hypot(P.car.x - s.x, P.car.z - s.z) < 4.6) return { label: 'АВТОСЕРВИС', icon: '🔧', fn: serviceMenu };
  return _fa.apply(this, arguments); }; }
// ---------- radio: five generated stations ----------
const STATIONS = [{ n: 'Radio City', bpm: 118, k: 'pop' }, { n: 'Melstroy FM', bpm: 140, k: 'trap' }, { n: 'Retro Radio', bpm: 150, k: 'chip' }, { n: 'Night Drive', bpm: 96, k: 'wave' }, { n: 'News FM', bpm: 0, k: 'news' }];
const ARTISTS = ['MC Гусь', 'Сугроб', 'DJ Шаурма', 'Лил Буханка', 'Кривозаводск Бойз', 'Бабка Зина', 'ГелИК', 'Мел-Хаус', 'Neon Лада', 'Panelka 9'], SONGS = ['Сугробы', 'Ночная Лада', 'Донат', 'Розыск', 'Хрущёвка', 'Пятёрка звёзд', 'Гелик на льду', 'Снег идёт', 'Кольцевая', 'Без тормозов', 'Подъезд', 'Мелстрой-Сити'];
const RAD = { st: -1, vol: .7, next: 0, step: 0, seed: 0, song: '', g: null, banner: null, songT: 0, newsT: 0 };
const radBtn = document.createElement('button'); radBtn.style.cssText = 'position:fixed;z-index:30;right:12px;top:calc(env(safe-area-inset-top) + 204px);width:46px;height:46px;border-radius:14px;border:1px solid rgba(255,255,255,.25);background:rgba(10,14,24,.65);font-size:22px;color:#fff;display:none'; radBtn.textContent = '📻'; document.body.appendChild(radBtn);
radBtn.onclick = () => radioSet(RAD.st + 1 >= STATIONS.length ? -1 : RAD.st + 1);
const radBan = document.createElement('div'); radBan.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 58px);transform:translateX(-50%);z-index:30;background:rgba(10,14,24,.78);color:#fff;font:700 14px Rubik,sans-serif;padding:7px 14px;border-radius:12px;opacity:0;transition:opacity .4s;pointer-events:none;white-space:nowrap'; document.body.appendChild(radBan);
function radioSet(i) { RAD.st = i; RAD.next = 0; RAD.step = 0; if (i >= 0) { newSong(); ach('radio'); } else { if (window.speechSynthesis) speechSynthesis.cancel(); showBan('📻 Радио выключено'); } }
function showBan(t) { radBan.textContent = t; radBan.style.opacity = 1; clearTimeout(RAD.bt); RAD.bt = setTimeout(() => radBan.style.opacity = 0, 3500); }
function newSong() { const s = STATIONS[RAD.st]; RAD.seed = Math.floor(Math.random() * 1e6); RAD.songT = 0; RAD.song = s.k === 'news' ? 'Новости Кривозаводска' : `${pick(ARTISTS)} — «${pick(SONGS)}»`; showBan(`📻 ${s.n} · ${T(RAD.song)}`); RAD.newsT = 0; }
function rNote(t, f, d, type, v, fEnv) { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (fEnv) o.frequency.exponentialRampToValueAtTime(fEnv, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(RAD.g); o.start(t); o.stop(t + d + .02); }
let rNoiseB = null; function rNoise(t, d, v, hp) { if (!rNoiseB) { rNoiseB = AC.createBuffer(1, AC.sampleRate * .5, AC.sampleRate); const a = rNoiseB.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = rNoiseB; f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f); f.connect(g); g.connect(RAD.g); s.start(t); s.stop(t + d + .02); }
const SCALES = { pop: [0, 2, 4, 5, 7, 9, 11], trap: [0, 3, 5, 7, 10], chip: [0, 2, 4, 7, 9], wave: [0, 2, 3, 5, 7, 8, 10] };
function rHash(a, b) { return wHash(RAD.seed * .001 + a, b); }
function schedStep(t, k, sp) {
  const sc = SCALES[k], bar = Math.floor(k === 'trap' ? sp / 32 : sp / 16) % 4, s = sp % 16, root = [0, 5, 3, 4][Math.floor(rHash(bar, 1) * 4)] , base = k === 'trap' ? 49 : 55, f = n => base * Math.pow(2, n / 12);
  const deg = (i) => sc[((i % sc.length) + sc.length) % sc.length] + 12 * Math.floor(i / sc.length);
  if (k === 'pop') { if (s % 4 === 0) rNote(t, 120, .25, 'sine', .9, 40); if (s % 8 === 4) rNoise(t, .18, .45, 1200); if (s % 2 === 0) rNoise(t, .05, .18, 7000);
    if (s % 2 === 0) rNote(t, f(deg(root)), .2, 'sawtooth', .16); if (rHash(sp % 16, 3) < .45) rNote(t, f(deg(root + Math.floor(rHash(sp % 16, 4) * 7)) + 24), .16, 'square', .07); }
  if (k === 'trap') { if (s === 0 || (s === 10 && rHash(bar, 5) < .6)) rNote(t, f(deg(root) - 12) * 2, 1.1, 'sine', .9, f(deg(root) - 12)); if (s === 8) rNoise(t, .22, .55, 1500);
    rNoise(t, .04, s % 2 ? .1 : .16, 8000); if (rHash(sp, 6) < .2) { rNoise(t + .05, .03, .12, 8000); rNoise(t + .1, .03, .1, 8000); }
    if (s % 4 === 2 && rHash(sp, 7) < .5) rNote(t, f(deg(root + Math.floor(rHash(sp, 8) * 5)) + 24), .5, 'triangle', .08); }
  if (k === 'chip') { if (s % 4 === 0) rNoise(t, .06, .35, 400); if (s % 8 === 4) rNoise(t, .1, .3, 2500); rNote(t, f(deg(root) - 12) * 2, .1, 'triangle', .3);
    rNote(t, f(deg(root + Math.floor(rHash(sp % 32, 9) * 8)) + 12), .1, 'square', .09); }
  if (k === 'wave') { if (s % 4 === 0) rNote(t, 110, .3, 'sine', .8, 40); if (s % 8 === 4) { rNoise(t, .35, .5, 900); } rNote(t, f(deg(root)) / 2, .18, 'sawtooth', .14);
    rNote(t, f(deg(root + [0, 2, 4, 7][s % 4])) * 2, .15, 'square', .05); if (s === 0) for (const n of [0, 2, 4]) rNote(t, f(deg(root + n)) * 2, 2.2, 'sawtooth', .035); }
}
function newsLine() { const a = [`В городе ${TOD.rain > .3 ? 'идёт снег' : 'ясно'}, температура минус ${irand(3, 18)}.`, S.wanted ? `Полиция ищет Мелстроя, ${S.wanted} звезды розыска.` : 'Мелстрой сегодня ведёт себя прилично. Пока.',
  `На кольцевой пробка, водителям рекомендуют объезд через Шанхай.`, `Курс доната вырос: у Мелстроя уже ${fmt(S.money)} рублей.`, 'В Нахаловке снова видели гусей. Будьте осторожны.', 'ТЦК напоминает: справку можно купить в больнице.', 'Мелстрой Моторс объявил скидки на Оку.', 'На озере Ледяном начался сезон подлёдной рыбалки.']; return pick(a); }
function updRadio(dt) {
  const inCar = !!P.car && playing && !paused; radBtn.style.display = P.car && playing ? '' : 'none';
  if (!AC || RAD.st < 0 || !inCar) { if (RAD.g) RAD.g.gain.setTargetAtTime(0, AC.currentTime, .1); if (!inCar && window.speechSynthesis && speechSynthesis.speaking) speechSynthesis.cancel(); return false; }
  if (!RAD.g) { RAD.g = AC.createGain(); RAD.g.connect(master); }
  RAD.g.gain.setTargetAtTime(RAD.vol * .55 * (SET.vol ?? 1), AC.currentTime, .1);
  const s = STATIONS[RAD.st]; RAD.songT += dt; if (RAD.songT > (s.k === 'news' ? 40 : 75)) newSong();
  if (s.k === 'news') { RAD.newsT -= dt; if (RAD.newsT <= 0 && window.speechSynthesis && !speechSynthesis.speaking) { RAD.newsT = 2; const u = new SpeechSynthesisUtterance(T(newsLine())); u.lang = LANG === 'en' ? 'en-US' : LANG === 'de' ? 'de-DE' : 'ru-RU'; u.rate = 1.05; u.volume = RAD.vol; speechSynthesis.speak(u); } return true; }
  const spb = 60 / s.bpm / 4; if (RAD.next < AC.currentTime) RAD.next = AC.currentTime + .05;
  while (RAD.next < AC.currentTime + .15) { schedStep(RAD.next, s.k, RAD.step++); RAD.next += spb; }
  return true;
}
{ const _um = updMusic; updMusic = function (dt) { if (updRadio(dt)) { music.volume = 0; if (!music.paused) music.pause(); return; } return _um.apply(this, arguments); }; }
APPHOOK.radio = () => { phScr.innerHTML = '<h4>📻 Радио</h4>' + `<div class="phr"><div>Сейчас<small>${RAD.st >= 0 ? STATIONS[RAD.st].n + ' · ' + T(RAD.song) : 'выключено'}</small></div>${btn('Выкл', 'r', () => { radioSet(-1); APPHOOK.radio(); })}</div>`
  + STATIONS.map((s, i) => `<div class="phr"><div>${['🏙', '👑', '👾', '🌃', '📰'][i]} ${s.n}<small>${['поп и танцы', 'трэп от района', '8-бит ретро', 'синтвейв для ночной трассы', 'новости города голосом'][i]}</small></div>${btn(RAD.st === i ? '▶ играет' : 'Вкл', RAD.st === i ? 'g' : '', () => { radioSet(i); APPHOOK.radio(); })}</div>`).join('')
  + `<div class="phr"><div>Громкость<small>${Math.round(RAD.vol * 100)}%</small></div><div>${btn('−', 'n', () => { RAD.vol = Math.max(0, RAD.vol - .1); APPHOOK.radio(); })} ${btn('+', 'n', () => { RAD.vol = Math.min(1, RAD.vol + .1); APPHOOK.radio(); })}</div></div><small>Играет только в машине. Кнопка 📻 справа — переключить станцию.</small>`; };
function updProperty(dt) { if ((RAD.payT = (RAD.payT || 0) - dt) < 0) { RAD.payT = 5; payRent(); } for (const s of SERVICES) if (s.sign) s.sign.rotation.y += dt * .6; }
