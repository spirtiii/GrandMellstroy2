
/* =================== MISSIONS =================== */
const missionHook = {};
let mission = null, objMarker = makeMarker(0xffd54a, 2.2); objMarker.visible = false;
const callEl = $('#call');
function phone(text, then) {
  sfx('ring'); callEl.querySelector('.txt').textContent = text; callEl.style.display = 'flex';
  const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); then && then(); };
}
function setObj(text, x, z) { $('#mission').style.display = text ? 'block' : 'none'; $('#mission span').textContent = text || ''; if (x !== undefined) { objMarker.visible = true; objMarker.position.set(x, groundY(x, z) + 1.2, z); objMarker.userData.x = x; objMarker.userData.z = z; } else objMarker.visible = false; }
const nearXZ = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
const STORY = [
  { t: 'Пробуждение', call: 'Братан, ты проснулся? Вчера стрим на 30 лямов был, я всё помню смутно... Чат голодный. Выходи из особняка, Гелик стоит у входа. Сгоняй к Ашоту за шаурмой!', reward: 500,
    start() { setObj('Выйди из особняка'); }, update() {
      if (P.inside) { setObj('Выйди из особняка'); return; }
      if (!P.car || P.car.type !== 'gelik') { const g = cars.find(c => c.type === 'gelik' && c.owned); if (g) setObj('Садись в Гелик', g.x, g.z); else setObj('Едь к Ашоту', POI.shaurma.x, POI.shaurma.z); }
      else setObj('Едь к шаурмичной Ашота', POI.shaurma.x, POI.shaurma.z);
      return nearXZ(POI.shaurma.x, POI.shaurma.z, 7);
    } },
  { t: 'Ствол для стрима', call: 'Чат хочет экшена! Палыч продаёт пушки без лишних вопросов. Я скинул тебе 500 — купи пистолет. Магазин отмечен на карте.', reward: 300,
    start() { S.money += 500; updHud(); }, update() { if (!S.weapons.pistol) setObj('Купи пистолет у Палыча', POI.guns.x, POI.guns.z); return !!S.weapons.pistol; } },
  { t: 'Хейтеры в парке', call: 'Короче, в парке у фонтана собрались хейтеры. Пишут в чат, что я лох и что мой Гелик в кредит. Разберись с ними, только аккуратно... ну как получится.', reward: 2500,
    start() { this.en = []; for (let i = 0; i < 4; i++) { const e = spawnChar('enemy', POI.park.x + rand(-12, 12), POI.park.z + rand(-12, 12), { keep: true, hp: 70, group: 'h', guard: { x: POI.park.x, z: POI.park.z } }); bubble(e, 'хейтер', 9999, 'tag', 2.4); this.en.push(e); } },
    update() { const left = this.en.filter(e => !e.dead).length; const a = this.en.find(e => !e.dead); setObj(`Разберись с хейтерами: осталось ${left}`, a ? a.x : undefined, a ? a.z : undefined); if (!S.weapons.pistol && !S.weapons.uzi) { } return left === 0; },
    end() { this.en.forEach(e => e.keep = false); } },
  { t: 'Мелстрой GT', call: 'Продюсер Саня спрятал мой Мелстрой GT на стройке. Это моя тачка, понял?! Пригони её к особняку. Копы могут не так понять, так что жми газ.', reward: 5000,
    start() { this.gt = spawnOwned('gt', POI.site.x, POI.site.z + 18, Math.PI); this.gt.owned = false; this.gt.keep = true; this.got = false; },
    update() {
      const g = this.gt; if (g.dead) { toast('GT сгорел... Саня вернул ещё один, попробуй снова', 'bad'); scene.remove(g.g); cars.splice(cars.indexOf(g), 1); this.start(); return false; }
      if (P.car === g) { if (!this.got) { this.got = true; addWanted(2); toast('🚨 Сигнализация! Копы на хвосте', 'bad'); } setObj('Гони GT в гараж у особняка', POI.garage.x, POI.garage.z); return nearXZ(POI.garage.x, POI.garage.z, 7); }
      setObj('Угони Мелстрой GT на стройке', g.x, g.z); return false;
    }, end() { this.gt.owned = true; this.gt.keep = false; S.cars.push('gt'); } },
  { t: 'Погоня для чата', call: 'Чат орёт: «ПОГОНЮ! ПОГОНЮ!». Устрой им шоу: набери три звезды розыска, а потом оторвись от мусоров. Донаты пойдут рекой!', reward: 4000,
    start() { this.ph = 0; }, update() { if (this.ph === 0) { setObj(`Набери 3 звезды розыска (${S.wanted}/3)`); if (S.wanted >= 3) this.ph = 1; return false; } setObj('Оторвись от полиции'); return S.wanted === 0; } },
  { t: 'Продюсер Саня', call: 'Всё, Саня перешёл черту. Он украл донаты и засел на стройке с охраной. У него Узи. Забери наши бабки и покажи, кто тут главный!', reward: 20000,
    start() {
      this.en = []; const s = POI.site;
      const boss = spawnChar('enemy', s.x, s.z, { keep: true, hp: 400, boss: true, group: 's', shirt: 0x6a1b9a, guard: { x: s.x, z: s.z } }); bubble(boss, '👑 Продюсер Саня', 9999, 'tag', 2.5); this.boss = boss;
      for (let i = 0; i < 6; i++) { const e = spawnChar('enemy', s.x + rand(-20, 20), s.z + rand(-20, 20), { keep: true, hp: 80, group: 's', shirt: 0x212121, guard: { x: s.x + rand(-15, 15), z: s.z + rand(-15, 15) } }); bubble(e, 'охрана', 9999, 'tag', 2.4); this.en.push(e); }
      if (!S.weapons.uzi && !S.weapons.shotgun) toast('Совет: купи Узи или дробовик у Палыча и броник', '', 4000);
    },
    update() { const b = this.boss; setObj(b.dead ? '' : 'Убери Продюсера Саню', b.x, b.z); if (b.dead && !this.drop) { this.drop = true; dropCash(b.x, b.z, 5000); } return b.dead; },
    end() { this.en.forEach(e => e.keep = false); this.boss.keep = false; } },
];
function startMission(i) {
  const m = STORY[i]; if (!m) return;
  phone(m.call, () => { mission = m; m.start(); toast(`<b>${m.t}</b>`, '', 2200); });
}
let nextCallT = 0;
function updMission(dt) {
  if (nextCallT > 0 && !P.dead) { nextCallT -= dt; if (nextCallT <= 0) startMission(S.story); }
  if (!mission) return;
  if (mission.update(dt)) {
    mission.end && mission.end();
    S.money += mission.reward; S.story++; save(); sfx('win');
    toast(`✅ <b>${mission.t}</b> — миссия пройдена! +${fmt(mission.reward)} ₽`, 'good', 4500);
    mission = null; setObj(''); updHud();
    if (S.story < STORY.length) nextCallT = 7;
    else setTimeout(() => phone('Братан, ты легенда! Саня сдулся, донаты вернулись, Кривозаводск теперь наш. Катайся, стреляй, стримь — а я пока придумаю Grand of Melstroy 3 😎'), 6000);
  }
  if (objMarker.visible) { objMarker.rotation.y += dt * 2; objMarker.userData.ar.position.y = 3.2 + Math.sin(performance.now() / 300) * .3; }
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
  $('#bFire').style.display = inCar ? 'none' : ''; $('#bWep').style.display = inCar ? 'none' : ''; $('#bHorn').style.display = inCar ? '' : 'none';
  $('#bJump').innerHTML = inCar ? '<b>🅿</b>РУЧНИК' : '<b>⤴</b>ПРЫЖОК';
}

/* =================== MINIMAP =================== */
const mapC = $('#map'), mg = mapC.getContext('2d');
const mapBase = document.createElement('canvas'); const MB = 512, MS = MB / (2 * LIMIT);
mapBase.width = mapBase.height = MB;
{
  const g = mapBase.getContext('2d'); g.fillStyle = '#5f8f4a'; g.fillRect(0, 0, MB, MB);
  const tx = v => (v + LIMIT) * MS;
  g.fillStyle = '#3c4048'; g.fillRect(tx(-HALF - 7), tx(-HALF - 7), (2 * HALF + 14) * MS, (2 * HALF + 14) * MS);
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) { const sp = special[bx + ',' + bz]; g.fillStyle = sp && sp.startsWith('park') ? '#6fae55' : '#9e9a92'; g.fillRect(tx(blockMin(bx)), tx(blockMin(bz)), BLK * MS, BLK * MS); }
  g.fillStyle = '#c9c2b5'; for (const b of colliders) if (b.h > 2 && Math.abs(b.minx) < LIMIT && b.maxx - b.minx < 80) g.fillRect(tx(b.minx), tx(b.minz), (b.maxx - b.minx) * MS, (b.maxz - b.minz) * MS);
}
function drawMap() {
  const W = mapC.width, sc = 2.2, R = W / 2;
  mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(R, R, R, 0, 7); mg.clip();
  mg.fillStyle = '#5f8f4a'; mg.fillRect(0, 0, W, W);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  mg.translate(R, R); mg.rotate(camYaw - Math.PI); mg.scale(sc, sc);
  mg.drawImage(mapBase, -LIMIT - px, -LIMIT - pz, 2 * LIMIT, 2 * LIMIT);
  const dot = (x, z, col, r = 5) => { mg.fillStyle = col; mg.beginPath(); mg.arc(x - px, z - pz, r / sc, 0, 7); mg.fill(); mg.strokeStyle = '#000'; mg.lineWidth = 1.5 / sc; mg.stroke(); };
  for (const d of doors) { if (d.kind === 'shop') dot(d.x, d.z, '#29b6f6', 6); else if (d.kind === 'mansion') dot(d.x, d.z, '#ffd54a', 8); }
  for (const c of cars) if (c.owned && c !== P.car) dot(c.x, c.z, '#7CFC6A', 5); else if (c.driver === 'cop') dot(c.x, c.z, performance.now() % 500 < 250 ? '#ff1744' : '#2979ff', 5);
  for (const c of chars) if (!c.dead && (c.kind === 'enemy' || (c.kind === 'cop' && S.wanted > 0))) dot(c.x, c.z, c.kind === 'enemy' ? '#ff5252' : '#448aff', 4);
  if (objMarker.visible) {
    let ox = objMarker.userData.x - px, oz = objMarker.userData.z - pz; const d = Math.hypot(ox, oz), lim = (R - 8) / sc;
    if (d > lim) { ox = ox / d * lim; oz = oz / d * lim; }
    dot(px + ox, pz + oz, '#ffd54a', 8);
  }
  mg.restore();
  // player arrow
  mg.save(); mg.translate(R, R); mg.rotate(-(P.car ? P.car.yaw : P.yaw) + camYaw);
  mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -12); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

/* =================== INTERACTION =================== */
const actBtn = $('#bAct');
let curAct = null;
function findAction() {
  if (P.car) return { label: 'ВЫЙТИ', icon: '🚪', fn: () => exitCar() };
  if (P.inside) { for (const s of P.inside.spots) if (nearXZ(s.x, s.z, 1.6)) return s; return null; }
  for (const d of doors) if (d.kind !== 'none' && nearXZ(d.x, d.z, 1.8)) return { label: d.kind === 'shop' ? 'ВОЙТИ' : d.kind === 'mansion' ? 'ДОМОЙ' : 'ВОЙТИ', icon: '🚪', fn: () => enterInterior(d) };
  const c = nearestCar(); if (c) return { label: c.driver ? 'УГНАТЬ' : 'СЕСТЬ', icon: '🚗', fn: () => enterCar(c) };
  return null;
}
function updAction() {
  const a = findAction();
  if (a !== curAct) {
    curAct = a; actBtn.style.display = a ? 'flex' : 'none';
    if (a) actBtn.innerHTML = `<b>${a.icon || '✋'}</b><span>${a.label}</span>`;
  }
  if (input.act) { input.act = false; if (a && !fadeBusy && !menuOpen) a.fn(); }
}

/* =================== CAMERA =================== */
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
function updCamera(dt) {
  camDragT -= dt;
  const inCar = !!P.car;
  const tx = P.x, ty = P.y + (inCar ? 1.6 : 1.6), tz = P.z;
  let dist = inCar ? 8.5 + Math.abs(P.car.speed) * .05 : P.inside ? 4 : 5.2;
  const pitch = inCar && camDragT <= 0 ? lerp(camPitch, .22, .02) : camPitch; camPitch = pitch;
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  // collision pull-in
  let d = dist;
  for (let s = 1; s <= 10; s++) { const t = dist * s / 10; const cx = tx - fx * t * Math.cos(pitch), cz = tz - fz * t * Math.cos(pitch), cy = ty + t * Math.sin(pitch); if (pointBlocked(cx, cz, cy)) { d = Math.max(1.2, t - .6); break; } }
  const px = tx - fx * d * Math.cos(pitch); let py = ty + d * Math.sin(pitch); const pz = tz - fz * d * Math.cos(pitch);
  if (P.inside) py = Math.min(py, 3.7);
  py = Math.max(py, .4);
  camPos.set(px, py, pz);
  if (shakeT > 0) { shakeT -= dt; camPos.x += rand(-.3, .3) * shakeT; camPos.y += rand(-.3, .3) * shakeT; }
  camera.position.lerp(camPos, Math.min(1, dt * (inCar ? 10 : 18)));
  camTgt.set(tx + fx * 2, ty + .2 - (pitch - .28) * 1.2, tz + fz * 2);
  camera.lookAt(camTgt);
}

/* =================== DEATH =================== */
function die(kind) {
  if (P.dead) return; P.dead = true; input.fire = false;
  if (P.car) exitCar(true);
  const loss = Math.floor(S.money * (kind === 'busted' ? .15 : .1));
  $('#dead h1').textContent = kind === 'busted' ? 'ПОВЯЗАЛИ' : 'ПОТРАЧЕНО';
  $('#deadTxt').textContent = kind === 'busted' ? `Мусора забрали ${fmt(loss)} ₽ «на штраф»` : `Больница выставила счёт: ${fmt(loss)} ₽`;
  $('#dead').style.display = 'flex'; S.money -= loss;
  if (kind === 'wasted') { P.h.root.rotation.x = -Math.PI / 2; P.h.root.position.y = .3; }
  setTimeout(() => {
    $('#dead').style.display = 'none'; P.dead = false; S.hp = 100; S.armor = 0; S.wanted = 0; P.h.root.rotation.x = 0;
    const d = kind === 'busted' ? POI.police : POI.hospital; P.x = d.x + d.nx * 2; P.z = d.z + d.nz * 2; P.y = groundY(P.x, P.z); camYaw = Math.atan2(d.nx, d.nz);
    if (P.inside) { P.inside = null; scene.fog.near = 90; scene.fog.far = 230; scene.fog.color.copy(SKY); scene.background.copy(SKY); }
    for (const c of chars.slice()) if (c.kind === 'cop') { c.removed = true; removeChar(c); }
    for (const c of cars.slice()) if (c.driver === 'cop') removeCar(c);
    updHud(); save();
  }, 3200);
}

/* =================== MAIN LOOP =================== */
let playing = false, last = performance.now(), saveT = 0, fpsAcc = 0, fpsN = 0, FPS = 60;
function step(dt) {
  if (paused || !playing) return;
  if (!P.dead && !menuOpen) {
    if (P.car) updPlayerCar(dt); else updPlayerFoot(dt);
    if (!P.car && !P.inside) playerCombat(dt); else if (!P.car) { crossEl.style.display = 'none'; }
    updAction();
  }
  for (const c of chars) updChar(c, dt);
  updCars(dt);
  if (P.car) { P.x = P.car.x; P.z = P.car.z; }
  updPolice(dt); populate(dt); updCash(dt); updMission(dt);
  updParts(dt); updTracers(dt);
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) flashMesh.visible = false; }
  if (gunfireT > 0) gunfireT -= dt;
  if (hurtFlash > 0) { hurtFlash -= dt; if (hurtFlash <= 0) $('#flash').style.opacity = 0; }
  if (S.energy > 0) S.energy -= dt;
  if (streamCd > 0) streamCd -= dt;
  for (const m of doorMarkers) m.rotation.y += dt;
  // evade blink
  if (S.wanted > 0) { const bl = evadeT > 3 && Math.floor(performance.now() / 300) % 2; $('#stars').style.opacity = bl ? .35 : 1; }
  saveT += dt; if (saveT > 20) { saveT = 0; save(); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (TEST && window.__manual) return;
  step(dt); updCamera(dt); updBubbles(dt);
  if (playing) drawMap();
  renderer.render(scene, camera);
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { FPS = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
}

/* =================== START =================== */
initDoorMarkers();
buildPlayerModel();
function placeAtMansion() { const d = POI.mansion; enterInteriorNow(d); }
function enterInteriorNow(d) { const I = interiors[d.id] || buildInterior(d); P.inside = I; P.x = I.X; P.z = I.Z + 2; P.yaw = Math.PI; camYaw = Math.PI; scene.fog.near = 20; scene.fog.far = 60; scene.fog.color.setHex(0x111111); scene.background.setHex(0x111111); }
// owned cars at garage
const ownedList = S.cars.length ? S.cars : ['gelik'];
if (!S.cars.length) S.cars = ['gelik'];
[...new Set(ownedList)].forEach((t, i) => spawnOwned(t, POI.mansion.x + 6 + i * 5.5, POI.mansion.z + 7.5, 0));
placeAtMansion();
camera.position.set(P.x, 3, P.z + 5);
updHud(); updControls(); setObj('');
for (let i = 0; i < 10; i++) spawnTraffic(pick(['sedan', 'sedan', 'taxi', 'van']), POI.mansion.x, POI.mansion.z, 30, 140);
requestAnimationFrame(frame);
$('#load').textContent = '';
if (S.story > 0 || S.money !== 300) $('#reset').style.display = '';
$('#play').onclick = () => {
  audioInit(); $('#title').style.display = 'none'; playing = true;
  try { if (isMobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); screen.orientation?.lock?.('landscape').catch(() => { }); } catch (e) { }
  if (S.story < STORY.length) nextCallT = 1.2;
  toast('Слева — джойстик, справа — свайп камерой', '', 3500);
};
$('#reset').onclick = () => { if (confirm('Стереть сохранение и начать заново?')) { localStorage.removeItem('gm2save'); location.reload(); } };
window.__gm = { P, S, cars, chars, doors, POI, step, enterCar, exitCar, enterInterior, leaveInterior, spawnChar, addWanted, get FPS() { return FPS; }, get mission() { return mission; }, startMission, input, setCam(y, p) { camYaw = y; camPitch = p; }, render() { for (let i = 0; i < 40; i++) updCamera(.05); updBubbles(.016); drawMap(); renderer.render(scene, camera); }, get playing() { return playing; }, get calls() { return renderer.info.render.calls; } };
