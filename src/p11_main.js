
/* =================== MISSIONS =================== */
const missionHook = {};
let mission = null; const objMarker = makeMarker(0xffd54a, 2.2); objMarker.visible = false;
const callEl = $('#call');
function phone(text, then) {
  sfx('ring'); callEl.querySelector('.txt').textContent = text; callEl.style.display = 'flex';
  const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); then && then(); };
}
function setObj(text, x, z) { $('#mission').style.display = text ? 'block' : 'none'; $('#mission span').textContent = text || ''; if (x !== undefined && x !== null) { objMarker.visible = true; objMarker.position.set(x, groundY(x, z) + 1.2, z); objMarker.userData.x = x; objMarker.userData.z = z; } else objMarker.visible = false; }
const nearXZ = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
const STORY = [
  { t: 'Пробуждение', call: 'Братан, ты проснулся? Вчера стрим на 30 лямов был, я всё помню смутно... Чат голодный. Выходи из особняка, Гелик стоит у входа. Сгоняй к Ашоту за шаурмой!', reward: 500,
    start() { setObj('Выйди из особняка'); }, update() {
      if (P.inside) { setObj('Выйди из особняка'); return; }
      if (!P.car || P.car.type !== 'gelik') { const g = cars.find(c => c.type === 'gelik' && c.owned && !c.dead); if (g) setObj('Садись в Гелик', g.x, g.z); else setObj('Едь к Ашоту', POI.shaurma.x, POI.shaurma.z); }
      else setObj('Едь к шаурмичной Ашота', POI.shaurma.x, POI.shaurma.z);
      return nearXZ(POI.shaurma.x, POI.shaurma.z, 7);
    } },
  { t: 'Ствол для стрима', call: 'Чат хочет экшена! Палыч продаёт пушки без лишних вопросов. Я скинул тебе 500 — купи пистолет. Магазин отмечен на карте.', reward: 300,
    start() { S.money += 500; updHud(); }, update() { if (!S.weapons.pistol) setObj('Купи пистолет у Палыча', POI.guns.x, POI.guns.z); return !!S.weapons.pistol; } },
  { t: 'Хейтеры в парке', call: 'Короче, в парке у фонтана собрались хейтеры. Пишут в чат, что я лох и что мой Гелик в кредит. Разберись с ними. Они прячутся за деревьями, так что осторожно.', reward: 2500,
    start() { this.en = []; for (let i = 0; i < 4; i++) { const e = spawnChar('enemy', POI.park.x + rand(-14, 14), POI.park.z + rand(-14, 14), { keep: true, hp: 70, group: 'h', guard: { x: POI.park.x + rand(-8, 8), z: POI.park.z + rand(-8, 8) } }); bubble(e, 'хейтер', 9999, 'tag', 2.4); this.en.push(e); } },
    update() { const left = this.en.filter(e => !e.dead).length; const a = this.en.find(e => !e.dead); setObj(`Разберись с хейтерами: осталось ${left}`, a ? a.x : undefined, a ? a.z : undefined); return left === 0; },
    end() { this.en.forEach(e => e.keep = false); } },
  { t: 'Район гопников', call: 'Брат, на юго-западе гопники отжали телефон у моего фаната. Там их район, они чужих не любят. Вломи им и забери телефон!', reward: 3500,
    start() { this.en = []; const x = roadPos(1) - 30, z = roadPos(6) + 30; for (let i = 0; i < 6; i++) { const e = spawnChar('gang', x + rand(-8, 8), z + rand(-8, 8), { keep: true, group: 'g1', guard: { x: x + rand(-5, 5), z: z + rand(-5, 5) } }); if (i === 0) { e.weapon = 'pistol'; bubble(e, '📱 у него телефон', 9999, 'tag', 2.4); this.boss = e; } this.en.push(e); } },
    update() { const b = this.boss; if (!b.dead) { setObj('Найди гопника с телефоном', b.x, b.z); return false; } if (!this.drop) { this.drop = { x: b.x, z: b.z }; } setObj('Подбери телефон', this.drop.x, this.drop.z); return nearXZ(this.drop.x, this.drop.z, 2.2) && !P.car; },
    end() { this.en.forEach(e => e.keep = false); toast('📱 Телефон у тебя. Фанат счастлив!', 'good'); } },
  { t: 'Мелстрой GT', call: 'Продюсер Саня спрятал мой Мелстрой GT на стройке. Это моя тачка, понял?! Пригони её к особняку. Копы могут не так понять, так что жми газ.', reward: 5000,
    start() { this.gt = spawnOwned('gt', POI.site.x, POI.site.z + 18, Math.PI); this.gt.owned = false; this.gt.keep = true; this.got = false; },
    update() {
      const g = this.gt; if (g.dead) { toast('GT сгорел... Саня притащил ещё один, попробуй снова', 'bad'); removeCar(g); this.start(); return false; }
      if (P.car === g) { if (!this.got) { this.got = true; addWanted(2); toast('🚨 Сигнализация! Копы на хвосте', 'bad'); } setObj('Гони GT в гараж у особняка', POI.garage.x, POI.garage.z); return nearXZ(POI.garage.x, POI.garage.z, 8); }
      setObj('Угони Мелстрой GT на стройке', g.x, g.z); return false;
    }, end() { this.gt.owned = true; this.gt.keep = false; if (!S.cars.includes('gt')) S.cars.push('gt'); } },
  { t: 'Погоня для чата', call: 'Чат орёт: «ПОГОНЮ! ПОГОНЮ!». Устрой им шоу: набери три звезды розыска, а потом оторвись от мусоров. Донаты пойдут рекой!', reward: 4000,
    start() { this.ph = 0; }, update() { if (this.ph === 0) { setObj(`Набери 3 звезды розыска (${S.wanted}/3)`); if (S.wanted >= 3) this.ph = 1; return false; } setObj('Оторвись от полиции: уйди из круга поиска'); return S.wanted === 0; } },
  { t: 'Продюсер Саня', call: 'Всё, Саня перешёл черту. Он украл донаты и засел на стройке с охраной. У него Узи. Купи броник, возьми что-нибудь серьёзное и покажи, кто тут главный!', reward: 20000,
    start() {
      this.en = []; const s = POI.site;
      const boss = spawnChar('enemy', s.x, s.z, { keep: true, hp: 420, boss: true, group: 's', shirt: 0x6a1b9a, guard: { x: s.x, z: s.z } }); bubble(boss, '👑 Продюсер Саня', 9999, 'tag', 2.5); this.boss = boss;
      for (let i = 0; i < 7; i++) { const e = spawnChar('enemy', s.x + rand(-20, 20), s.z + rand(-20, 20), { keep: true, hp: 80, group: 's', shirt: 0x212121, weapon: i < 2 ? 'uzi' : 'pistol', guard: { x: s.x + rand(-15, 15), z: s.z + rand(-15, 15) } }); bubble(e, 'охрана', 9999, 'tag', 2.4); this.en.push(e); }
      if (!S.weapons.uzi && !S.weapons.shotgun && !S.weapons.rpg) toast('Совет: купи Узи, дробовик или РПГ у Палыча и броник', '', 4500);
    },
    update() { const b = this.boss; setObj(b.dead ? '' : 'Убери Продюсера Саню', b.x, b.z); if (b.dead && !this.drop) { this.drop = true; dropCash(b.x, b.z, 5000); } return b.dead; },
    end() { this.en.forEach(e => e.keep = false); this.boss.keep = false; } },
];
function startMission(i) { const m = STORY[i]; if (!m) return; phone(m.call, () => { mission = m; if (job.on) endJob(); m.start(); toast(`<b>${m.t}</b>`, '', 2200); }); }
let nextCallT = 0;
function updMission(dt) {
  if (nextCallT > 0 && !P.dead) { nextCallT -= dt; if (nextCallT <= 0) startMission(S.story); }
  if (!mission) return;
  if (mission.update(dt)) {
    mission.end && mission.end();
    S.money += mission.reward; S.story++; save(); sfx('win'); hype(15, 'evade');
    toast(`✅ <b>${mission.t}</b> — миссия пройдена! +${fmt(mission.reward)} ₽`, 'good', 4500);
    mission = null; setObj(''); updHud();
    if (S.story < STORY.length) nextCallT = 8;
    else setTimeout(() => phone('Братан, ты легенда! Саня сдулся, донаты вернулись, Кривозаводск теперь наш. Катайся, стреляй, стримь, таксуй — а я пока придумаю Grand of Melstroy 3 😎'), 6000);
  }
}

/* =================== HUD =================== */
function updHud() {
  $('#money').textContent = '₽' + fmt(S.money);
  let st = ''; for (let i = 0; i < 5; i++) st += `<span class="${i < S.wanted ? 'on' : 'off'}">★</span>`; $('#stars').innerHTML = st;
  const W = WEAPONS[S.cur]; $('#weap').innerHTML = `<b>${W.icon}</b><span>${W.name}${W.melee ? '' : ' · ' + (S.ammo[S.cur] || 0)}</span>`;
  $('#hp i').style.width = clamp(S.hp, 0, 100) + '%'; $('#ar').style.display = S.armor > 0 ? '' : 'none'; $('#ar i').style.width = S.armor + '%';
}
function updControls() {
  const inCar = !!P.car;
  $('#bWep').style.display = inCar ? 'none' : ''; $('#bHorn').style.display = inCar ? '' : 'none';
  $('#bJump').innerHTML = inCar ? '<b>🅿</b>РУЧНИК' : '<b>⤴</b>ПРЫЖОК';
  $('#speedo').style.display = inCar ? 'block' : 'none';
}
const clockEl = $('#clock');
function updMiniHud() {
  const h = Math.floor(TOD.t * 24), m = Math.floor((TOD.t * 24 - h) * 60); clockEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${TOD.rain > .3 ? '🌧' : TOD.night > .5 ? '🌙' : '☀️'}`;
  if (P.car) $('#speedo').innerHTML = `<b>${Math.round(Math.abs(fwdSpeed(P.car)) * 3.6)}</b> км/ч<i style="width:${clamp(P.car.hp / P.car.T.hp * 100, 0, 100)}%"></i>`;
  $('#bFire').style.display = P.car && (WEAPONS[S.cur].melee || WEAPONS[S.cur].rocket) ? 'none' : '';
}

/* =================== MINIMAP =================== */
const mapC = $('#map'), mg = mapC.getContext('2d');
const mapBase = document.createElement('canvas'); const MB = 600, MS = MB / (2 * LIMIT);
mapBase.width = mapBase.height = MB;
{
  const g = mapBase.getContext('2d'); g.fillStyle = '#5f8f4a'; g.fillRect(0, 0, MB, MB);
  const tx = v => (v + LIMIT) * MS;
  g.fillStyle = '#3c4048'; g.fillRect(tx(-HALF - 7), tx(-HALF - 7), (2 * HALF + 14) * MS, (2 * HALF + 14) * MS);
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) { const sp = special[bx + ',' + bz]; g.fillStyle = sp && sp.startsWith('park') ? '#6fae55' : gangZone(blockMin(bx), blockMin(bz)) ? '#a98f8f' : '#9e9a92'; g.fillRect(tx(blockMin(bx)), tx(blockMin(bz)), BLK * MS, BLK * MS); }
  g.fillStyle = '#d5cfc2'; for (const b of colliders) if (b.h > 2 && Math.abs(b.minx) < LIMIT && b.maxx - b.minx < 80 && b.maxx - b.minx > 2) g.fillRect(tx(b.minx), tx(b.minz), (b.maxx - b.minx) * MS, (b.maxz - b.minz) * MS);
}
function drawMap() {
  const W = mapC.width, sc = P.car ? 1.5 : 2.2, R = W / 2;
  mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(R, R, R, 0, 7); mg.clip();
  mg.fillStyle = '#5f8f4a'; mg.fillRect(0, 0, W, W);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  mg.translate(R, R); mg.rotate(camYaw - Math.PI); mg.scale(sc, sc);
  mg.drawImage(mapBase, -LIMIT - px, -LIMIT - pz, 2 * LIMIT, 2 * LIMIT);
  if (S.wanted > 0 && police.seenT > 1) { mg.strokeStyle = 'rgba(255,60,60,.9)'; mg.fillStyle = 'rgba(255,40,40,.13)'; mg.lineWidth = 2 / sc; mg.beginPath(); mg.arc(police.lastX - px, police.lastZ - pz, searchR(), 0, 7); mg.fill(); mg.stroke(); }
  const dot = (x, z, col, r = 5) => { mg.fillStyle = col; mg.beginPath(); mg.arc(x - px, z - pz, r / sc, 0, 7); mg.fill(); mg.strokeStyle = '#000'; mg.lineWidth = 1.5 / sc; mg.stroke(); };
  for (const d of doors) { if (d.kind === 'shop') dot(d.x, d.z, '#29b6f6', 6); else if (d.kind === 'mansion') dot(d.x, d.z, '#ffd54a', 8); }
  for (const c of cars) if (c.owned && c !== P.car) dot(c.x, c.z, '#7CFC6A', 5); else if (c.driver === 'cop') dot(c.x, c.z, GT.t % .5 < .25 ? '#ff1744' : '#2979ff', 5);
  for (const c of chars) if (!c.dead && (c.kind === 'enemy' || (c.kind === 'gang' && c.aggro) || ((c.kind === 'cop' || c.kind === 'swat') && S.wanted > 0))) dot(c.x, c.z, c.kind === 'cop' || c.kind === 'swat' ? '#448aff' : '#ff5252', 4);
  if (heli) dot(heli.x, heli.z, '#2979ff', 7);
  if (objMarker.visible) { let ox = objMarker.userData.x - px, oz = objMarker.userData.z - pz; const d = Math.hypot(ox, oz), lim = (R - 8) / sc; if (d > lim) { ox = ox / d * lim; oz = oz / d * lim; } dot(px + ox, pz + oz, '#ffd54a', 8); }
  mg.restore();
  mg.save(); mg.translate(R, R); mg.rotate(-(P.car ? P.car.yaw : P.yaw) + camYaw);
  mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -12); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

/* =================== INTERACTION =================== */
const actBtn = $('#bAct');
let curAct = null;
function findAction() {
  if (P.downT > 0) return null;
  if (P.car) return { label: 'ВЫЙТИ', icon: '🚪', fn: () => exitCar() };
  if (P.inside) { for (const s of P.inside.spots) if (nearXZ(s.x, s.z, 1.6)) return s; return null; }
  for (const d of doors) if (d.kind !== 'none' && nearXZ(d.x, d.z, 1.8)) return { label: d.kind === 'mansion' ? 'ДОМОЙ' : 'ВОЙТИ', icon: '🚪', fn: () => enterInterior(d) };
  const c = nearestCar(); if (c) return { label: c.driver ? 'УГНАТЬ' : 'СЕСТЬ', icon: '🚗', fn: () => enterCar(c), car: c };
  return null;
}
function updAction() {
  const a = findAction();
  if ((a && a.label) !== (curAct && curAct.label)) { actBtn.style.display = a ? 'flex' : 'none'; if (a) actBtn.innerHTML = `<b>${a.icon || '✋'}</b><span>${a.label}</span>`; }
  curAct = a;
  if (input.act) { input.act = false; if (a && !fadeBusy && !menuOpen) a.fn(); }
}

/* =================== CAMERA =================== */
const camPos = V3(), camTgt = V3(); let shakeT = 0;
function camBlocked(x, z, y) { const b = pointBlocked(x, z, y); return b && b.tag !== 'pole' && b.tag !== 'tree' && (b.maxx - b.minx) > 1.3 && (b.maxz - b.minz) > 1.3 ? b : null; }
function updCamera(dt) {
  camDragT -= dt;
  const inCar = !!P.car;
  let tx = P.x, ty = P.y + 1.6, tz = P.z;
  if (P.downT > 0 && P.h.rd) { const p = P.h.rd.pts[2].p; tx = p.x; ty = p.y + .6; tz = p.z; }
  if (inCar) ty = P.car.y + 1.9;
  const sp = inCar ? speedOf(P.car) : 0;
  const dist = inCar ? 7.5 + P.car.T.L * .4 + sp * .06 : P.inside ? 4 : (P.aimT > 0 && S.cur !== 'fist' ? 4.2 : 5.2);
  if (inCar && camDragT <= 0) camPitch = lerp(camPitch, .2, dt * 1.5);
  const pitch = camPitch;
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const side = !inCar && P.aimT > 0 ? .6 : 0; tx += -Math.cos(camYaw) * side * -1 * 0 + Math.cos(camYaw) * side * -1; tz += Math.sin(camYaw) * side;
  let d = dist;
  for (let s = 1; s <= 12; s++) { const t = dist * s / 12; const cx = tx - fx * t * Math.cos(pitch), cz = tz - fz * t * Math.cos(pitch), cy = ty + t * Math.sin(pitch); if (camBlocked(cx, cz, cy) || camBlocked(cx + .25, cz + .25, cy) || camBlocked(cx - .25, cz - .25, cy)) { d = Math.max(1.6, t - .6); break; } }
  camDist = lerp(camDist || d, d, d < camDist ? 1 : Math.min(1, dt * 3));
  let py = ty + camDist * Math.sin(pitch);
  const px = tx - fx * camDist * Math.cos(pitch), pz = tz - fz * camDist * Math.cos(pitch);
  if (P.inside) py = Math.min(py, 3.7);
  py = Math.max(py, groundY(px, pz) + .35);
  camPos.set(px, py, pz);
  if (shakeT > 0) { shakeT -= dt; camPos.x += rand(-.3, .3) * shakeT; camPos.y += rand(-.3, .3) * shakeT; }
  camera.position.lerp(camPos, Math.min(1, dt * (inCar ? 12 : 18)));
  camTgt.set(tx + fx * 2, ty + .1 - (pitch - .26) * 1.2, tz + fz * 2);
  camera.lookAt(camTgt);
  const fov = 62 + (inCar ? clamp(sp - 15, 0, 40) * .25 : 0); if (Math.abs(camera.fov - fov) > .1) { camera.fov = lerp(camera.fov, fov, dt * 3); camera.updateProjectionMatrix(); }
}

/* =================== DEATH =================== */
function die(kind) {
  if (P.dead) return; P.dead = true; input.fire = false;
  if (P.car) exitCar(true);
  if (kind === 'wasted' && !P.h.rd) startRagdoll(P.h, rand(-2, 2), 1, rand(-2, 2), rand(-1, 1));
  if (kind === 'busted') P.h.anim.mode = 'cower';
  if (job.on) endJob();
  const loss = Math.floor(S.money * (kind === 'busted' ? .15 : .1));
  $('#dead h1').textContent = kind === 'busted' ? 'ПОВЯЗАЛИ' : 'ПОТРАЧЕНО';
  $('#deadTxt').textContent = kind === 'busted' ? `Мусора забрали ${fmt(loss)} ₽ «на штраф»` : `Больница выставила счёт: ${fmt(loss)} ₽`;
  setTimeout(() => $('#dead').style.display = 'flex', 900); S.money -= loss;
  chatMsg(kind === 'busted' ? 'ПОВЯЗАЛИ 😭' : 'F F F F', 'hot');
  setTimeout(() => {
    $('#dead').style.display = 'none'; P.dead = false; S.hp = 100; S.armor = 0; S.wanted = 0; P.h.rd = null; P.downT = 0; P.getupT = 0;
    const d = kind === 'busted' ? POI.police : POI.hospital; P.x = d.x + d.nx * 2; P.z = d.z + d.nz * 2; P.y = groundY(P.x, P.z); camYaw = Math.atan2(d.nx, d.nz);
    if (P.inside) { P.inside = null; setIndoor(false); }
    for (const c of chars.slice()) if (c.kind === 'cop' || c.kind === 'swat') removeChar(c);
    for (const c of cars.slice()) if (c.driver === 'cop' || c.roadblock) removeCar(c);
    if (heli) { scene.remove(heli.g); heli = null; }
    updHud(); save();
  }, 3600);
}

/* =================== WEATHER =================== */
let weatherT = 120;
function updWeather(dt) {
  weatherT -= dt; if (weatherT <= 0) { weatherT = rand(150, 320); TOD.weather = Math.random() < .3 ? 'rain' : 'clear'; }
  TOD.rain = lerp(TOD.rain, TOD.weather === 'rain' ? 1 : 0, dt * .08);
  setLoop('rain', TOD.rain * .06 * (P.inside ? .2 : 1));
}

/* =================== MAIN LOOP =================== */
let playing = false, last = performance.now(), saveT = 0, fpsAcc = 0, fpsN = 0, FPS = 60;
function step(dt) {
  if (paused || !playing) return;
  GT.t += dt;
  if (!P.dead && !menuOpen) {
    if (P.car) updPlayerCar(dt); else updPlayerFoot(dt);
    if (!P.inside && P.downT <= 0) playerCombat(dt); else crossEl.style.display = 'none';
    updAction();
  } else if (P.dead && P.h.rd) { stepRagdoll(P.h, dt); }
  for (const c of chars) updChar(c, dt);
  wheelI = 0; updCars(dt);
  if (P.car) { P.x = P.car.x; P.z = P.car.z; P.y = P.car.y; }
  updProps(dt); updRockets(dt);
  updPolice(dt); populate(dt); updCash(dt); updMission(dt); updJob(dt); updPickups(dt); updStream(dt); updWeather(dt);
  if (P.inside) for (const n of P.inside.npcs) { n.anim.mode = 'idle'; animate(n, dt); }
  if (gunfireT > 0) gunfireT -= dt;
  if (hurtFlash > 0) { hurtFlash -= dt; if (hurtFlash <= 0) $('#flash').style.opacity = 0; }
  if (S.energy > 0) S.energy -= dt;
  if (streamCd > 0) streamCd -= dt;
  for (const m of doorMarkers) m.rotation.y += dt;
  if (objMarker.visible) { objMarker.rotation.y += dt * 2; objMarker.userData.ar.position.y = 3.2 + Math.sin(GT.t * 3) * .3; }
  if (S.wanted > 0) { const bl = police.seenT > 2 && Math.floor(GT.t * 3) % 2; $('#stars').style.opacity = bl ? .35 : 1; } else $('#stars').style.opacity = 1;
  if (flashLight.intensity > 0) flashLight.intensity = Math.max(0, flashLight.intensity - dt * 900);
  saveT += dt; if (saveT > 20) { saveT = 0; save(); }
}
let headSpot = null;
function updHeadlight() {
  if (!Q.pbr) return;
  if (!headSpot) { headSpot = new THREE.SpotLight(0xfff2d0, 0, 45, .55, .5, 1.2); scene.add(headSpot); scene.add(headSpot.target); }
  const c = P.car; const on = c && !c.dead && TOD.night > .15 && c.hl.visible;
  headSpot.intensity = on ? 900 * TOD.night : 0;
  if (on) { const [x, z] = toWorld(c, 0, c.T.L / 2); headSpot.position.set(x, c.y + .9, z); const [tx, tz] = toWorld(c, 0, c.T.L / 2 + 15); headSpot.target.position.set(tx, c.y, tz); }
}
function renderFrame(dt) {
  updCamera(dt);
  updSky(playing && !paused ? dt : 0, camera.position.x, camera.position.z);
  updLights(); updBubbles(dt); updChunks(dt); smokeP.update(dt); fireP.update(dt); updTracers(dt); updRain(dt, camera.position.x, camera.position.y, camera.position.z);
  collectGlows(); flushGlow(); flushWheels();
  renderHumans();
  if (playing) { drawMap(); updMiniHud(); }
  SH.time.value = GT.t; updEnv(dt); updPost(); updHeadlight();
  if (waterMat.normalMap) { waterMat.normalMap.offset.x = GT.t * .03; waterMat.normalMap.offset.y = GT.t * .02; }
  if (composer) composer.render(dt); else renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (TEST && window.__manual) return;
  step(dt); renderFrame(dt);
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { FPS = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; adaptQuality(); }
}
// adaptive resolution: keep the game smooth on weak phones
let curPR = renderer.getPixelRatio(), slowS = 0, fastS = 0;
function adaptQuality() {
  if (!playing || paused || document.hidden) return;
  if (FPS < 30) { slowS++; fastS = 0; } else if (FPS > 55) { fastS++; slowS = 0; } else { slowS = Math.max(0, slowS - 1); fastS = 0; }
  if (slowS >= 4) { slowS = 0; if (curPR > .8) { curPR = Math.max(.75, curPR - .15); setPR(); } else if (bloomPass && bloomPass.enabled) { bloomPass.enabled = false; } }
  if (fastS >= 8 && curPR < Math.min(devicePixelRatio, Q.pr)) { fastS = 0; curPR = Math.min(Q.pr, curPR + .1); setPR(); }
}
function setPR() { renderer.setPixelRatio(curPR); if (composer) composer.setPixelRatio(curPR); resize(); }

/* =================== START =================== */
initDoorMarkers(); initProps(); initLampPools(); initPickups();
upgradeMats(city);
buildPlayerModel();
function enterInteriorNow(d) { const I = interiors[d.id] || buildInterior(d); P.inside = I; P.x = I.X; P.z = I.Z + 2; P.yaw = Math.PI; camYaw = Math.PI; setIndoor(true); }
if (!S.cars.length) S.cars = ['gelik'];
S.cars.forEach((t, i) => spawnOwned(t, POI.mansion.x + 4 + i * 5.5, POI.mansion.z + 8, 0));
enterInteriorNow(POI.mansion);
camera.position.set(P.x, 3, P.z + 5);
updHud(); updControls(); setObj('');
for (let i = 0; i < 10; i++) spawnTraffic(pick(['sedan', 'sedan', 'taxi', 'van']), POI.mansion.x, POI.mansion.z, 30, 140);
updEnv(0, true);
requestAnimationFrame(frame);
$('#load').textContent = '';
if (S.story > 0 || S.money !== 300) $('#reset').style.display = '';
$('#play').onclick = () => {
  audioInit(); $('#title').style.display = 'none'; playing = true;
  try { if (isMobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); screen.orientation?.lock?.('landscape').catch(() => { }); } catch (e) { }
  if (S.story < STORY.length) nextCallT = 1.2;
  chatMsg('СТРИМ НАЧАЛСЯ 🔴🔴🔴', 'hot', 'Мелстрой');
};
$('#reset').onclick = () => { if (confirm('Стереть сохранение и начать заново?')) { localStorage.removeItem('gm2save'); location.reload(); } };
window.__gm = { P, S, cars, chars, props, doors, POI, TOD, step, renderFrame, enterCar, exitCar, enterInterior, leaveInterior, spawnChar, spawnTraffic, addWanted, startMission, input, explosion, knockPlayer, humans, get FPS() { return FPS; }, get mission() { return mission; }, get heli() { return heli; }, setCam(y, p) { camYaw = y; camPitch = p; }, render() { for (let i = 0; i < 40; i++) updCamera(.05); renderFrame(0); }, get playing() { return playing; }, get calls() { return renderer.info.render.calls; }, get tris() { return renderer.info.render.triangles; } };
