
/* =================== MISSIONS =================== */
const missionHook = {};
let mission = null; const objMarker = makeMarker(0xffd54a, 2.2); objMarker.visible = false;
const callEl = $('#call');
function phone(text, then) {
  sfx('ring'); callEl.querySelector('.txt').textContent = text; callEl.style.display = 'flex';
  const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); then && then(); };
}
let objSub = '';
let storyObj = null;
function setObj(text, x, z, sub) { if (!setObj.job) storyObj = [text, x, z, sub]; if (sub !== undefined) objSub = sub; if (!text) objSub = ''; $('#mission').style.display = text ? 'block' : 'none'; $('#mission span').textContent = text || ''; $('#mission em').textContent = objSub; if (x !== undefined && x !== null) { objMarker.visible = !CS.on; objMarker.position.set(x, groundY(x, z) + 1.2, z); objMarker.userData.x = x; objMarker.userData.z = z; objMarker.userData.has = true; } else { objMarker.visible = false; objMarker.userData.has = false; } }
const nearXZ = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
/* =================== HUD =================== */
function updHud() {
  $('#money').textContent = '₽' + fmt(S.money);
  let st = ''; for (let i = 0; i < 5; i++) st += `<span class="${i < S.wanted ? 'on' : 'off'}">★</span>`; $('#stars').innerHTML = st;
  const W = WEAPONS[S.cur]; $('#weap').innerHTML = `<b>${W.icon}</b><span>${W.name}${W.melee ? '' : ' · ' + (S.ammo[S.cur] || 0)}</span>`;
  $('#hpRing').style.strokeDashoffset = 408 * (1 - clamp(S.hp, 0, 100) / 100); $('#hpRing').style.stroke = S.hp < 30 ? '#ff4d5e' : '#6dff9a'; $('#arRing').style.strokeDashoffset = 374 * (1 - clamp(S.armor, 0, 100) / 100);
}
function updControls() {
  const inCar = !!P.car; document.body.classList.toggle('car', inCar);
  $('#bHorn').style.display = inCar ? '' : 'none';
}
const spC = $('#speedoC'), spG = spC.getContext('2d');
function drawSpeedo() {
  const c = P.car; if (!c) return; const v = Math.abs(fwdSpeed(c)) * 3.6, W = 300, H = 184, cx = 150, cy = 160, R = 128;
  spG.clearRect(0, 0, W, H); spG.lineCap = 'round';
  spG.lineWidth = 14; spG.strokeStyle = 'rgba(10,16,30,.55)'; spG.beginPath(); spG.arc(cx, cy, R, Math.PI, 0); spG.stroke();
  const k = clamp(v / 240, 0, 1), gr = spG.createLinearGradient(30, 0, 270, 0); gr.addColorStop(0, '#7cf7ff'); gr.addColorStop(.6, '#ffd54a'); gr.addColorStop(1, '#ff4d5e');
  spG.strokeStyle = gr; spG.lineWidth = 10; spG.beginPath(); spG.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * k); spG.stroke();
  spG.strokeStyle = 'rgba(255,255,255,.4)'; spG.lineWidth = 2; for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; spG.beginPath(); spG.moveTo(cx + Math.cos(a) * (R - 16), cy + Math.sin(a) * (R - 16)); spG.lineTo(cx + Math.cos(a) * (R - 24), cy + Math.sin(a) * (R - 24)); spG.stroke(); }
  spG.fillStyle = '#fff'; spG.textAlign = 'center'; spG.font = '64px Russo, Rubik'; spG.shadowColor = '#000'; spG.shadowBlur = 8; spG.fillText(Math.round(v), cx, cy - 18); spG.shadowBlur = 0;
  spG.font = '700 20px Rubik'; spG.fillStyle = 'rgba(255,255,255,.75)'; spG.fillText('км/ч', cx, cy + 8);
  spG.fillStyle = 'rgba(255,255,255,.2)'; spG.fillRect(60, cy + 16, 180, 6); spG.fillStyle = c.hp < c.T.hp * .3 ? '#ff4d5e' : '#6dff9a'; spG.fillRect(60, cy + 16, 180 * clamp(c.hp / c.T.hp, 0, 1), 6);
  if (P.boost) { spG.fillStyle = '#7cf7ff'; spG.font = '700 18px Rubik'; spG.fillText('НИТРО', cx, 40); }
}
const clockEl = $('#clock');
function updMiniHud() {
  const h = Math.floor(TOD.t * 24), m = Math.floor((TOD.t * 24 - h) * 60); clockEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${TOD.snow > .3 ? '❄️' : TOD.night > .5 ? '🌙' : '☀️'}`;
  if (P.car) drawSpeedo();
  $('#bFire').style.display = P.car && (WEAPONS[S.cur].melee || WEAPONS[S.cur].rocket) ? 'none' : '';
}

/* =================== MINIMAP =================== */
const mapC = $('#map'), mg = mapC.getContext('2d');
const mapBase = document.createElement('canvas'); const MB = 1800, MS = MB / (2 * LIMIT);
mapBase.width = mapBase.height = MB;
{
  const g = mapBase.getContext('2d'); g.fillStyle = '#5f8f4a'; g.fillRect(0, 0, MB, MB);
  const tx = v => (v + LIMIT) * MS;
  g.fillStyle = '#3c4048'; g.fillRect(tx(-HALF - 7), tx(-HALF - 7), (2 * HALF + 14) * MS, (2 * HALF + 14) * MS);
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) { const sp = special[bx + ',' + bz]; g.fillStyle = sp && sp.startsWith('park') ? '#6fae55' : gangZone(blockMin(bx), blockMin(bz)) ? '#a98f8f' : '#9e9a92'; g.fillRect(tx(blockMin(bx)), tx(blockMin(bz)), BLK * MS, BLK * MS); }
  g.fillStyle = '#d5cfc2'; for (const b of colliders) if (b.h > 2 && Math.abs(b.minx) < LIMIT && b.maxx - b.minx < 80 && b.maxx - b.minx > 2) g.fillRect(tx(b.minx), tx(b.minz), (b.maxx - b.minx) * MS, (b.maxz - b.minz) * MS);
}
let mapT = 0;
function drawMap() {
  const W = mapC.width, sc = P.car ? 1.5 : 2.2, R = W / 2;
  mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(R, R, R, 0, 7); mg.clip();
  mg.fillStyle = '#5f8f4a'; mg.fillRect(0, 0, W, W);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  mg.translate(R, R); mg.rotate(camYaw - Math.PI); mg.scale(sc, sc);
  mg.drawImage(mapBase, -LIMIT - px, -LIMIT - pz, 2 * LIMIT, 2 * LIMIT);
  drawRoute(mg, px, pz, sc);
  if (S.wanted > 0 && police.seenT > 1) { mg.strokeStyle = 'rgba(255,60,60,.9)'; mg.fillStyle = 'rgba(255,40,40,.13)'; mg.lineWidth = 2 / sc; mg.beginPath(); mg.arc(police.lastX - px, police.lastZ - pz, searchR(), 0, 7); mg.fill(); mg.stroke(); }
  const dot = (x, z, col, r = 5) => { mg.fillStyle = col; mg.beginPath(); mg.arc(x - px, z - pz, r / sc, 0, 7); mg.fill(); mg.strokeStyle = '#000'; mg.lineWidth = 1.5 / sc; mg.stroke(); };
  const mr = (R + 10) / sc; for (const d of doors) { if (Math.abs(d.x - px) > mr || Math.abs(d.z - pz) > mr) continue; if (d.shop === 'guns') dot(d.x, d.z, '#ff5252', 6); else if (d.kind === 'shop') dot(d.x, d.z, '#29b6f6', 4); else if (d.kind === 'mansion') dot(d.x, d.z, '#ffd54a', 8); }
  for (const c of cars) if (c.owned && c !== P.car) dot(c.x, c.z, '#7CFC6A', 5); else if (c.driver === 'cop') dot(c.x, c.z, GT.t % .5 < .25 ? '#ff1744' : '#2979ff', 5);
  for (const c of chars) if (!c.dead && (c.kind === 'enemy' || (c.kind === 'gang' && c.aggro) || ((c.kind === 'cop' || c.kind === 'swat') && S.wanted > 0))) dot(c.x, c.z, c.kind === 'cop' || c.kind === 'swat' ? '#448aff' : '#ff5252', 4);
  if (heli) dot(heli.x, heli.z, '#2979ff', 7);
  dot(GARAGE.x, GARAGE.z, '#00e676', 6); if (RACE.start && !RACE.on) dot(RACE.start.x, RACE.start.z, '#ff1744', 6); if (GPS.wp) dot(GPS.wp.x, GPS.wp.z, '#e040fb', 7);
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
  if (nearRaceStart()) return { label: 'ГОНКА', icon: '🏁', fn: startRace };
  if (P.car) return P.car.tumble && !P.car.flipped && (P.car.tumT || 0) < 1 ? null : { label: P.car.flipped ? 'ВЫЛЕЗТИ' : 'ВЫЙТИ', icon: '🚪', fn: () => exitCar() };
  if (P.inside) { for (const s of P.inside.spots) if (nearXZ(s.x, s.z, 1.6)) return s; return null; }
  for (const d of doors) if (d.kind !== 'none' && nearXZ(d.x, d.z, 2.2)) return { label: d.kind === 'mansion' ? 'ДОМОЙ' : 'ВОЙТИ', icon: (DOOR_ICON[d.kind === 'shop' ? d.shop : d.kind] || DOOR_ICON.house)[0], fn: () => enterInterior(d) };
  for (const fc of cars) if (fc.flipped && !fc.dead && !fc.burnT && nearXZ(fc.x, fc.z, 3.5)) return { label: 'ПЕРЕВЕРНУТЬ', icon: '🔄', fn: () => unflipCar(fc) };
  const fn = nearFan(); if (fn) return { label: 'СЕЛФИ', icon: '🤳', fn: doSelfie };
  const bg = nearBeggar(); if (bg) return { label: 'ПОДАТЬ 100₽', icon: '🙏', fn: () => giveBeggar(bg) };
  const kk = nearKiosk(); if (kk) return { label: 'КУПИТЬ', icon: '🛒', fn: () => useKiosk(kk) };
  const bk = nearBusker(); if (bk) return { label: 'ДОНАТ 50₽', icon: '🎸', fn: donateBusker };
  const c = nearestCar(); if (c && !c.tumble) return { label: c.driver ? 'УГНАТЬ' : 'СЕСТЬ', icon: '🚗', fn: () => enterCar(c), car: c };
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
let titleA = 0, camLast = null, camSnap = false, camFy = 0;
function updCamera(dt) {
  if (window.__camO) { const o = window.__camO; camera.position.set(o[0], o[1], o[2]); camera.lookAt(o[3], o[4], o[5]); return; }
  if (!playing) { const Y = POI.yolka || POI.park; titleA += dt * .06; camera.position.set(Y.x + Math.sin(titleA) * 48, 16 + Math.sin(titleA * .7) * 4, Y.z + Math.cos(titleA) * 48); camera.lookAt(Y.x, 7, Y.z); return; }
  if (CS.on && updCutCam()) return;
  camDragT -= dt;
  const inCar = !!P.car;
  let tx = P.x, ty = P.y + 1.6, tz = P.z;
  if (P.downT > 0 && P.h.rd) { const p = P.h.rd.pts[2].p; tx = p.x; ty = p.y + .6; tz = p.z; }
  // v10: teleport (interior, respawn, taxi…) → snap instead of flying the camera through the city
  let jump = !camLast || Math.hypot(tx - camLast.x, tz - camLast.z) > 8 || camSnap; camSnap = false;
  if (!camLast) camLast = V3(); camLast.set(tx, ty, tz);
  // ragdoll body bounces: smooth the focus height a bit
  camFy = jump || !(P.downT > 0) ? ty : lerp(camFy, ty, Math.min(1, dt * 7)); ty = camFy;
  if (inCar) ty = P.car.y + 1.9;
  const sp = inCar ? speedOf(P.car) : 0;
  const dist = inCar ? 7.5 + P.car.T.L * .4 + sp * .06 : P.inside ? 4 : (P.aimT > 0 && S.cur !== 'fist' ? 4.2 : 5.2);
  if (inCar && camDragT <= 0) camPitch = lerp(camPitch, .2, dt * 1.5);
  const pitch = camPitch;
  // v10.1 phones: while running, the camera slowly swings in behind Мелстрой (no need to swipe all the time)
  if (!inCar && isMobile && !document.pointerLockElement && camDragT <= 0 && !P.auto && P.aimT <= 0 && P.speed > 2 && P.downT <= 0) {
    const df = angDiff(camYaw, P.yaw); if (Math.abs(df) < 2.3) camYaw += df * Math.min(1, dt * 1.1 * Math.min(1, P.speed / 6));
  }
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const side = !inCar && P.aimT > 0 ? .6 : 0; tx += -Math.cos(camYaw) * side * -1 * 0 + Math.cos(camYaw) * side * -1; tz += Math.sin(camYaw) * side;
  let d = dist;
  const I = P.inside, inB = (x, z) => !I || (Math.abs(x - I.X) < I.W / 2 - .35 && Math.abs(z - I.Z) < I.D / 2 - .35);
  // v10.2: on foot the camera also stays out of cars (it used to pass through them and the car seemed to blink)
  const nearCars = inCar ? [] : cars.filter(c => Math.abs(c.x - tx) < 9 && Math.abs(c.z - tz) < 9 && !c.removed);
  const carHit = (x, z, y) => { for (const c of nearCars) { if (y > c.y + (c.T.roof || 1.6) + .25) continue; const [lx, lz] = toLocal(c, x, z); if (Math.abs(lx) < c.T.W / 2 + .3 && Math.abs(lz) < c.T.L / 2 + .3) return true; } return false; };
  const blk = (x, z, y) => !inB(x, z) || camBlocked(x, z, y) || (nearCars.length && carHit(x, z, y));
  for (let s = 1; s <= 14; s++) { const t = dist * s / 14; const cx = tx - fx * t * Math.cos(pitch), cz = tz - fz * t * Math.cos(pitch), cy = ty + t * Math.sin(pitch); if (blk(cx, cz, cy) || blk(cx + .3, cz + .3, cy) || blk(cx - .3, cz - .3, cy) || blk(cx + .3, cz - .3, cy) || blk(cx - .3, cz + .3, cy)) { d = Math.max(.9, t - .55); break; } }
  camDist = jump ? d : lerp(camDist || d, d, d < camDist ? 1 : Math.min(1, dt * 3));
  let py = ty + camDist * Math.sin(pitch);
  let px = tx - fx * camDist * Math.cos(pitch), pz = tz - fz * camDist * Math.cos(pitch);
  if (blk(px, pz, py)) { px = tx - fx * .4; pz = tz - fz * .4; py = ty + 1.3; } // jammed into a corner: look from above the head
  if (!inCar && !P.inside) py += clamp((3.4 - camDist) / 1.8, 0, 1) * 1.6; // pushed against a wall: rise over the shoulder
  if (P.inside) py = Math.min(py, 3.7);
  py = Math.max(py, groundY(px, pz) + .35);
  camPos.set(px, py, pz);
  if (shakeT > 0) { shakeT -= dt; camPos.x += rand(-.3, .3) * shakeT; camPos.y += rand(-.3, .3) * shakeT; }
  // v10.6 safety net: whatever happened, a camera far away from Мелстрой jumps back behind him
  if (!jump && Math.hypot(camera.position.x - tx, camera.position.z - tz) > camDist + 7) jump = true;
  if (jump) camera.position.copy(camPos);
  else {
    camera.position.lerp(camPos, Math.min(1, dt * (inCar ? 12 : 18)));
    // the smoothed position may cut a wall corner while turning: never leave it inside geometry
    const cp = camera.position; if (blk(cp.x, cp.z, cp.y) || cp.y < groundY(cp.x, cp.z) + .25) cp.copy(camPos);
  }
  camTgt.set(tx + fx * 2, ty + .1 - (pitch - .26) * 1.2, tz + fz * 2);
  camera.lookAt(camTgt);
  if (P.drunkT > 0) { const k = Math.min(1, P.drunkT / 10); camera.rotateZ(Math.sin(GT.t * 1.1) * .09 * k); camera.position.y += Math.sin(GT.t * .8) * .25 * k; if (P.car) P.car.steer += Math.sin(GT.t * 1.3) * .25 * k; P.drunkT -= P.car ? dt : 0; }
  const baseFov = camera.aspect > 1.8 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(31)) * 1.78 / camera.aspect)) : 62; // wide phones: same horizontal view, no fish-eye
  const fov = baseFov + (inCar ? clamp(sp - 15, 0, 40) * .25 + (P.boost ? 8 : 0) : 0); if (Math.abs(camera.fov - fov) > .1) { camera.fov = lerp(camera.fov, fov, dt * 3); camera.updateProjectionMatrix(); }
  if (!inCar && P.aimT > 0 && S.cur === 'sniper') camera.fov = lerp(camera.fov, 26, Math.min(1, dt * 8)), camera.updateProjectionMatrix(); // scope zoom
}

/* =================== DEATH =================== */
function die(kind) {
  if (kind === 'busted' && !P.bribeAsked && S.wanted <= 3) { P.bribeAsked = true; setTimeout(() => { P.bribeAsked = false; }, 25000); if (offerBribe()) return; }
  if (P.dead) return; P.dead = true; input.fire = false; abortMission('death');
  if (P.car) exitCar(true);
  if (kind === 'wasted' && !P.h.rd) startRagdoll(P.h, rand(-2, 2), 1, rand(-2, 2), rand(-1, 1));
  if (kind === 'busted') P.h.anim.mode = 'cuffed';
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
let weatherT = 90;
function updWeather(dt) {
  weatherT -= dt; if (weatherT <= 0) { weatherT = rand(120, 260); TOD.weather = pick(['snow', 'snow', 'heavy', 'clear']); }
  const tgt = { snow: .55, heavy: 1, clear: .05 }[TOD.weather] ?? .5;
  TOD.snow = lerp(TOD.snow, tgt, dt * .06); TOD.rain = 0;
  setLoop('wind', clamp(TOD.snow * .05, 0, .06) * (P.inside ? .2 : 1), 380 + Math.sin(GT.t * .3) * 120);
}
/* =================== MAIN LOOP =================== */
let playing = false, last = performance.now(), saveT = 0, fpsAcc = 0, fpsN = 0, FPS = 60;
function step(dt) {
  // v10.5 watchdog: if a cutscene got stuck (an actor was shot mid-scene) and you keep pushing the stick, give the camera back
  if (CS.on) { CS.wdT = (CS.wdT || 0) + dt; CS.push = Math.abs(input.mx) + Math.abs(input.mz) > .4 ? (CS.push || 0) + dt : 0; if (CS.push > 2.5 || CS.wdT > 90) { CS.push = 0; csEnd(true); toast('🎬 Сцена пропущена', '', 1200); } } else { CS.wdT = 0; CS.push = 0; }
  if (paused || !playing) return;
  GT.t += dt;
  const hideMk = CS.on; updDoorIcons(dt, hideMk); if (P.inside) for (const sp of P.inside.spots) if (sp.mk) sp.mk.visible = !hideMk; objMarker.userData.hide = hideMk; if (hideMk) objMarker.visible = false;
  if (CS.on) { if (P.car) { P.car.thr = 0; P.car.brake = 1; P.car.steer = 0; } crossEl.style.display = 'none'; actBtn.style.display = 'none'; curAct = null; }
  else if (!P.dead && !menuOpen) {
    if (P.car) updPlayerCar(dt); else updPlayerFoot(dt);
    if (!P.inside && P.downT <= 0) playerCombat(dt); else crossEl.style.display = 'none';
    updAction();
  } else if (P.dead && P.h.rd) { stepRagdoll(P.h, dt); }
  for (const c of chars) updChar(c, dt);
  wheelI = 0; updCars(dt);
  if (P.car) { P.x = P.car.x; P.z = P.car.z; P.y = P.car.y; }
  updProps(dt); updRockets(dt);
  updPolice(dt); populate(dt); updCash(dt); updStory(dt); tickActors(dt); updLife(dt); updShells(dt); updLife2(dt); updGPS(dt); updGarage(dt); updRace(dt); updPart1(dt); updFun(dt); updAction105(dt); updWorld(dt); updZones(dt); updRegion(dt); updDistrictGangs(dt); updTCK(dt); updDrifts(dt); updFireworks(dt); updJob(dt); updPickups(dt); updStream(dt); updWeather(dt);
  if (P.inside) for (const n of P.inside.npcs) { if (n.deadI) continue; n.anim.mode = n.mode2 || (n.cow ? 'cower' : 'idle'); animate(n, dt); }
  if (playing) updV113(dt);
  if (gunfireT > 0) gunfireT -= dt;
  if (hurtFlash > 0) { hurtFlash -= dt; if (hurtFlash <= 0) $('#flash').style.opacity = 0; }
  if (S.energy > 0) S.energy -= dt;
  if (streamCd > 0) streamCd -= dt;
  if (objMarker.visible) { objMarker.material.opacity = .3 + Math.sin(GT.t * 4) * .1; objMarker.rotation.y += dt * 2; objMarker.userData.ar.position.y = 3.2 + Math.sin(GT.t * 3) * .3; }
  if (S.wanted > 0) { const bl = police.seenT > 2 && Math.floor(GT.t * 3) % 2; $('#stars').style.opacity = bl ? .35 : 1; } else $('#stars').style.opacity = 1;
  if (flashLight.intensity > 0) flashLight.intensity = Math.max(0, flashLight.intensity - dt * 900);
  saveT += dt; if (saveT > 20) { saveT = 0; save(); }
}
let headSpot = null;
if (Q.pbr) { headSpot = new THREE.SpotLight(0xfff2d0, 0, 45, .55, .5, 1.2); scene.add(headSpot); scene.add(headSpot.target); } // created up front: a light added later recompiles every shader
function updHeadlight() {
  if (!Q.pbr) return;
  if (!headSpot) { headSpot = new THREE.SpotLight(0xfff2d0, 0, 45, .55, .5, 1.2); scene.add(headSpot); scene.add(headSpot.target); }
  const c = P.car; const on = c && !c.dead && TOD.night > .15 && c.hl.visible;
  headSpot.intensity = on ? 900 * TOD.night : 0;
  if (on) { const [x, z] = toWorld(c, 0, c.T.L / 2); headSpot.position.set(x, c.y + .9, z); const [tx, tz] = toWorld(c, 0, c.T.L / 2 + 15); headSpot.target.position.set(tx, c.y, tz); }
}
function renderFrame(dt) {
  if (!playing) GT.t += dt;
  updCamera(dt);
  updSky(playing && !paused ? dt : 0, camera.position.x, camera.position.z);
  if (!playing) { const n = TOD.night; }
  updLights(); updBubbles(dt); updChunks(dt); smokeP.update(dt); fireP.update(dt); updTracers(dt); updRain(dt, camera.position.x, camera.position.y, camera.position.z);
  collectGlows(); garlandGlows(); flushGlow(); flushWheels(); flushTracks(); updSnowfall(); flushSnow(dt);
  renderHumans();
  if (playing) { mapT -= dt; if (mapT <= 0) { mapT = isMobile ? .05 : 0; drawMap(); } updMiniHud(); }
  SH.time.value = GT.t; updEnv(dt); updPost(); updHeadlight();
  if (waterMat.normalMap) { waterMat.normalMap.offset.x = GT.t * .03; waterMat.normalMap.offset.y = GT.t * .02; }
  if (Q.shadow && !renderer.shadowMap.autoUpdate) { if (++shadowFrame >= shadowEvery) { shadowFrame = 0; renderer.shadowMap.needsUpdate = true; } }
  if (composer) composer.render(dt); else renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (TEST && window.__manual) return;
  step(dt); updMusic(dt); renderFrame(dt);
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { FPS = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; adaptQuality(); }
}
// adaptive resolution: keep the game smooth on weak phones
let curPR = renderer.getPixelRatio(), slowS = 0, fastS = 0, perfStep = 0;
// v11.1: aim for a steady 60 fps. Every 2 slow seconds one cheap thing goes; resolution is the last resort.
const PERF_LADDER = [
  () => { if (!composer || !Q.msaa) return false; for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = 0; rt.dispose(); } Q.msaa = 0; return true; },
  () => { if (crowdK <= .8) return false; crowdK = .8; return true; },
  () => { if (!bloomPass || !bloomPass.enabled) return false; bloomPass.enabled = false; return true; },
  () => { if (!Q.shadow || shadowEvery >= 3) return false; shadowEvery = 3; renderer.shadowMap.autoUpdate = false; if (sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } return true; },
  () => { if (curPR <= 1.2) return false; curPR = Math.max(1.2, curPR - .2); setPR(); return true; },
  () => { if (wFar <= 520) return false; wFar = 520; camera.far = 1200; camera.updateProjectionMatrix(); crowdK = .65; return true; },
  () => { if (curPR <= 1) return false; curPR = Math.max(1, curPR - .1); setPR(); return true; },
  () => { if (crowdK <= .5) return false; crowdK = .5; return true; },
  () => { if (curPR <= .75) return false; curPR = Math.max(.75, curPR - .1); setPR(); return true; },
];
function adaptQuality() {
  if (!playing || paused || document.hidden) return;
  if (FPS < 54) { slowS++; fastS = 0; } else if (FPS > 59) { fastS++; slowS = 0; } else { slowS = Math.max(0, slowS - 1); fastS = 0; }
  if (slowS >= 2) { slowS = 0; for (let i = 0; i < PERF_LADDER.length; i++) if (PERF_LADDER[i]()) { perfStep = Math.max(perfStep, i + 1); break; } }
  if (fastS >= 6) { fastS = 0;
    if (crowdK < .8) crowdK = Math.min(1, crowdK + .1);
    else if (curPR < Math.min(devicePixelRatio, Q.pr) - .05) { curPR = Math.min(Q.pr, curPR + .1); setPR(); }
    else if (crowdK < 1) crowdK = Math.min(1, crowdK + .1); }
}
function setPR() { renderer.setPixelRatio(curPR); if (composer) composer.setPixelRatio(curPR); resize(); }

