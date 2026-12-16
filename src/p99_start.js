/* =================== START =================== */
storyPOI(); initDoorMarkers(); initRoadStuff(); initProps(); initLampPools(); initPickups(); initWinter(); initBirds(); initLife2(); initGarage(); initEvents(); initRace(); initBusStops(); initCityStuff(); initCritters(); initCitySigns(); initRoundabouts(); initGifts(); initHouseDetail(); initZones(); initDistricts(); initRobberies(); initFlats(); initService(); linkGarage(); initFuel(); initBuses(); initJobs();
upgradeMats(city);
buildPlayerModel();
function enterInteriorNow(d) { const I = interiors[d.id] || buildInterior(d); P.inside = I; P.x = I.X; P.z = I.Z + 2; P.yaw = Math.PI; camYaw = Math.PI; setIndoor(true); }
if (!S.cars.length) S.cars = ['gelik'];
S.cars.forEach((t, i) => spawnOwned(t, POI.mansion.x + 4 + i * 5.5, POI.mansion.z + 8, 0));
enterInteriorNow(POI.mansion);
camera.position.set(P.x, 3, P.z + 5);
updHud(); updControls(); setObj('');
for (let i = 0; i < 10; i++) spawnTraffic(pick(['sedan', 'sedan', 'taxi', 'van']), POI.mansion.x, POI.mansion.z, 30, 140);
const savedTOD = TOD.t; TOD.t = 19.6 / 24; TOD.snow = .8;
updEnv(0, true);
requestAnimationFrame(frame);
// loading: textures + shader pre-compile, then enable the play button
const playBtn = $('#play'), progEl = $('#prog i'), loadEl = $('#load');
let readyDone = false;
// v10.4: draw everything once (day and night, nothing culled) into a tiny target, so the phone's driver builds every shader
// variant during loading instead of freezing the first time you look at the tree, a garland or a new car
function warmup() {
  try {
    const rt = new THREE.WebGLRenderTarget(64, 64), culled = [], t0 = TOD.t;
    scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    for (const t of [12 / 24, 22 / 24]) { TOD.t = t; updEnv(0, true); renderer.setRenderTarget(rt); renderer.render(scene, camera); }
    renderer.setRenderTarget(null); for (const o of culled) o.frustumCulled = true; TOD.t = t0; rt.dispose();
  } catch (e) { console.warn('warmup', e); }
}
function setProg(k, txt) { progEl.style.width = Math.round(k * 100) + '%'; if (txt) loadEl.textContent = txt; }
function ready() { if (readyDone) return; readyDone = true; setProg(1, ''); playBtn.disabled = false; playBtn.textContent = S.story > 0 ? '▶ ПРОДОЛЖИТЬ' : '▶ ИГРАТЬ'; $('#prog').style.opacity = 0; loadEl.textContent = ''; }
const loadPoll = setInterval(() => { const k = texTotal ? 1 - texPending / texTotal : 1; setProg(k * .8, `Текстуры ${Math.round(k * 100)}%`); if (texPending <= 0) { clearInterval(loadPoll); setProg(.85, 'Готовим шейдеры…'); const fin = () => { warmup(); updEnv(0, true); ready(); }; (renderer.compileAsync ? renderer.compileAsync(scene, camera).then(fin, fin) : fin()); } }, 120);
setTimeout(ready, 15000);
if (S.story > 0 || S.money !== 300) $('#reset').style.display = '';
$('#play').onclick = () => {
  audioInit(); $('#title').style.display = 'none'; document.body.classList.remove('title'); document.body.classList.add('playing'); playing = true; if (!isMobile && !TEST) canvas.requestPointerLock?.(); TOD.t = savedTOD; TOD.snow = .55; camera.position.set(P.x, 3, P.z + 5); updEnv(0, true);
  try { if (isMobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); screen.orientation?.lock?.('landscape').catch(() => { }); } catch (e) { }
  if (S.story < MISSIONS.length) nextMissionT = 1; else TOD.snow = .5;
  chatMsg('СТРИМ НАЧАЛСЯ 🔴🔴🔴', 'hot', 'Мелстрой');
};
$('#tAch').onclick = () => showAchievements();
$('#tSet').onclick = () => titleSettings();
{ const TIPS = ['Тапни по мини-карте — откроется GPS с меткой', 'У Гоши 🔧 можно поставить неон и золотые диски', 'Красный флажок 🏁 — уличные гонки', 'Не зли гуся в парке. Серьёзно.', 'Пушки висят за спиной — при выстреле Мелстрой их достаёт', 'Курьер, дворник, маршрутчик — кнопка «РАБОТА»', 'В полиции можно оплатить штраф и снять звёзды', 'На ПК: Shift — бег, G — упасть'];
  let ti = 0; const tipEl = $('#tTip'); setInterval(() => { if ($('#title').style.display === 'none') return; ti = (ti + 1) % TIPS.length; tipEl.textContent = TIPS[ti]; }, 4500);
  $('#tSave').textContent = S.story > 0 ? `Сохранение: миссия ${Math.min(S.story + 1, MISSIONS.length)}/${MISSIONS.length} · ₽ ${fmt(S.money)}` : 'Новая игра'; }
$('#reset').onclick = () => { if (confirm('Стереть сохранение и начать заново?')) { localStorage.removeItem('gm2save'); location.reload(); } };
window.__gm = { BUSES, LINES, RIDE, FUELS, TJ, taskJob, JOBX, CONTACTS, talk, refuel, fuelOf, busAction, updRadio, FLATS, SERVICES, RAD, radioSet, buyFlat, callCar, serviceMenu, sellCar, garageAdd, gMeta, applyTune, openApp, phOpenF, phClose, photoStart, photoEnd, invAdd, invUse, saveSlot, slotMeta, addRep, repLvl, money, dealerMenu, buyCarT, updHoldups, holdupReact, FLY, enterInterior, toast, GIBS, ATMS, detachLimb, goreBurst, indoorCombat, robAction, hurtChar, DISTRICTS, DBLD, TCK, startTCK, tckGrabbed, districtAt, perfSim: (f) => { FPS = f; adaptQuality(); return [perfStep, curPR.toFixed(2), crowdK, !!(bloomPass && bloomPass.enabled), shadowEvery, wFar]; }, BLDS, DETAIL, ZONES, get crowdK() { return crowdK; }, adaptQuality, TERRAIN: () => TERRAIN, WROADS, worldY, HWLAMPS, forestChunks, GAS, LAKE, VILLAGE, aiHW, spawnHW, gpMesh, addRobSpots, buildInterior, interiors, setIndoor, get rob() { return rob; }, CHASES, JOBS, EV2: { evCarChase }, hitDog, dogs, openWheel, woundReact, GIFTS, nearFan, doSelfie, chCur, getFan: () => fan, setFanT: v => { fanT = v; }, lgPts, renderer, BILLBOARDS, ROUNDS, police, openShop, ramps, camBlocked, setCamYaw: v => { camYaw = v; }, SHOPFAC, citySigns, skyline, doorAnim: () => doorAnim, critters, STOPS, mini, startMinibus, ACHS, offerBribe, scene, RACE, startRace, nearRaceStart, garageMenu, setNeon, ROADWORK, job2, startCourier, startJanitor, hitPanels, dent, EV: { evCrash, evFight, evCopChase, evBabki, evDrunkSanta, evWrongArrest, evCopCrash }, SCENES, get amb() { return amb; }, cycleWeapon, GPS, openBigMap, closeBigMap, GARAGE, makeCar, groundY, unflipCar, startTumble, get camera() { return camera; }, P, S, cars, chars, props, doors, POI, TOD, step, renderFrame, enterCar, exitCar, enterInterior, leaveInterior, spawnChar, spawnTraffic, addWanted, input, explosion, knockPlayer, humans, get FPS() { return FPS; }, get mission() { return RT.run; }, runMission, CS, RT, MISSIONS, get kidHits() { return kidHits; }, set kidHits(v) { kidHits = v; }, get heli() { return heli; }, setCam(y, p) { camYaw = y; camPitch = p; }, render() { for (let i = 0; i < 40; i++) updCamera(.05); renderFrame(0); }, get playing() { return playing; }, get calls() { return renderer.info.render.calls; }, get tris() { return renderer.info.render.triangles; } };
