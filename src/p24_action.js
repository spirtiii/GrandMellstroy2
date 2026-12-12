/* =================== v10.5: weapon picker, street car chases, people with jobs =================== */
/* ---------- weapon picker (tap ПУШКА): a grid of everything you own, with ammo ---------- */
const wheelEl = (() => { const e = document.createElement('div'); e.id = 'wheel'; document.body.appendChild(e); return e; })();
function openWheel() {
  if (P.car || CS.on) { cycleWeapon(); return; }
  const own = Object.keys(WEAPONS).filter(w => S.weapons[w]);
  if (own.length <= 1) { toast('Пока только кулаки — оружие продают в оружейках 🔫', '', 1600); return; }
  wheelEl.innerHTML = own.map(w => { const W = WEAPONS[w], am = W.melee ? '∞' : (S.ammo[w] ?? (W.throw && !W.proj ? '∞' : 0)); return `<button data-w="${w}" class="${w === S.cur ? 'cur' : ''}"><i>${W.icon}</i><b>${W.name}</b><small>${am}</small></button>`; }).join('');
  wheelEl.style.display = 'grid'; paused = true;
}
function closeWheel() { wheelEl.style.display = 'none'; paused = false; }
wheelEl.addEventListener('pointerdown', e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { S.cur = b.dataset.w; sfx('click'); updHud(); } closeWheel(); });

/* ---------- street chases: a robber car runs, police cars hunt it (you can help) ---------- */
const CHASES = [];
function evCarChase() {
  const r = spawnTraffic(pick(['sport', 'sedan', 'gt']), P.x, P.z, 50, 110, 'npc', true); if (!r) return false;
  r.keep = true; r.robber = true; r.ai.mode = 'flee'; r.ai.t = 999; r.ai.cruise = 22; r.drunk = false; if (r.dh) bubble(r.dh, pick(['Не догоните!', 'Газу, газу!!!', 'Меня не возьмёшь!']), 2.5);
  const cops = [];
  for (let k = 0; k < 2; k++) { const back = 14 + k * 9, c = makeCar('police'); c.x = r.x - Math.sin(r.yaw) * back; c.z = r.z - Math.cos(r.yaw) * back; c.yaw = r.yaw; c.y = groundY(c.x, c.z); c.vx = r.vx; c.vz = r.vz; c.driver = 'npc'; c.keep = true; c.patrol = true; c.lightsOn = true;
    initLaneAI(c, 0, 1); c.ai.mode = 'pullover'; c.ai.tgt = r; c.ai.t = 0; c.ai.chase = true; cars.push(c); c.dh = makeHuman({ shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111 }); cops.push(c); }
  CHASES.push({ r, cops, t: 0 });
  if (Math.hypot(r.x - P.x, r.z - P.z) < 120) toast('🚨 Погоня! Полиция гонится за угонщиком — помоги поймать', '', 2600);
  return true;
}
function updChases(dt) {
  for (let i = CHASES.length - 1; i >= 0; i--) {
    const ch = CHASES[i], r = ch.r; ch.t += dt;
    if (r.removed || ch.t > 120) { for (const c of ch.cops) c.keep = false; r.keep = false; CHASES.splice(i, 1); continue; }
    if (!ch.done && (r.dead || r.hp < r.T.hp * .3 || r.driver !== 'npc' || speedOf(r) < 1 && ch.t > 8)) {
      ch.done = true; r.ai && (r.ai.mode = 'lane'); r.brake = 1; sfx('star', .6);
      const near = Math.hypot(r.x - P.x, r.z - P.z) < 60; if (near) { S.money += 1500; updHud(); sfx('cash'); hype(12, 'hero'); toast('🚔 Угонщик остановлен! Полиция благодарит: <b>+1 500 ₽</b>', 'good', 2600); chatMsg(pick(['МЕЛСТРОЙ — ДПС', 'ПОЙМАЛИ!', 'вот это погоня']), 'hot'); }
      for (const c of ch.cops) { c.ai.mode = 'lane'; relane(c); }
      setTimeout(() => { r.keep = false; for (const c of ch.cops) c.keep = false; }, 20000);
    }
    // robber: swerves through traffic, police rams when close
    if (!ch.done && !r.dead) {
      if (Math.random() < dt * .3) r.steer = clamp(r.steer + rand(-.8, .8), -1, 1);
      for (const c of ch.cops) if (!c.dead && c.ai && c.ai.mode === 'pullover') { c.ai.caught = 0; const d = Math.hypot(c.x - r.x, c.z - r.z); if (d < 9) { c.thr = 1; c.brake = 0; } }
    }
  }
}
// spawned with the other street events
if (typeof EVENTS !== 'undefined') EVENTS.push(['carchase', evCarChase, 2]);

/* ---------- people with jobs: beggars, flyer guys, kiosk sellers, fishermen of the snow ---------- */
const JOBS = [];
function initJobs() {
  const r = seeded(1505);
  for (let k = 0, n = 0; k < 200 && n < 6; k++) { // beggars near shop doors
    const d = doors[Math.floor(r() * doors.length)]; if (!d || d.kind !== 'shop') continue;
    JOBS.push({ k: 'beggar', x: d.x + d.nz * 2.6, z: d.z - d.nx * 2.6, yaw: Math.atan2(d.nx, d.nz) }); n++;
  }
  for (let k = 0; k < 4; k++) { const n = NAV[Math.floor(r() * NAV.length)]; JOBS.push({ k: 'flyer', x: n.x, z: n.z, yaw: 0 }); }
}
const BEG = ['Подайте на шаурму…', 'Мелстрой, брат, помоги!', 'Не местный я…', 'На билет домой не хватает'];
function updJobs(dt) {
  for (const j of JOBS) {
    const d = Math.hypot(j.x - P.x, j.z - P.z);
    if (!j.c && d < 70 && d > 25) {
      if (j.k === 'beggar') { j.c = spawnChar('ped', j.x, j.z, { look: { shirt: 0x5d4037, pants: 0x3e2723, hat: 'ushanka', face: 1, build: 'thin' } }); j.c.state = 'actor'; j.c.actMode = 'sit'; }
      else if (j.k === 'flyer') { j.c = spawnChar('ped', j.x, j.z, { look: { shirt: 0xffeb3b, pants: 0x263238, cap: 0xffeb3b } }); j.c.state = 'walk'; j.c.node = j.c.target = nearestNode(j.x, j.z); }
      else { j.c = spawnChar('ped', j.x + Math.sin(j.yaw) * .1, j.z, { look: { shirt: 0xe53935, pants: 0x263238, hat: 'hood', female: Math.random() < .6 } }); j.c.state = 'actor'; j.c.actMode = 'idle'; }
      j.c.keep = true; j.c.role = 'job'; j.c.yaw = j.yaw; j.gave = false;
    }
    if (!j.c) continue;
    const c = j.c; if (c.removed || c.dead) { j.c = null; continue; }
    if (d > 110) { removeChar(c); j.c = null; continue; }
    const dc = Math.hypot(c.x - P.x, c.z - P.z);
    if (j.k === 'beggar' && dc < 5 && !P.car && Math.random() < dt * .3) bubble(c, pick(BEG), 2);
    if (j.k === 'flyer' && !j.gave && dc < 14 && !P.car && !P.inside) { c.state = 'goto'; c.goto = { x: P.x, z: P.z }; c.goSp = 2.4; c.keep = true;
      if (dc < 1.8) { j.gave = true; c.state = 'actor'; c.actMode = 'wave'; bubble(c, 'Возьмите листовочку!', 2); toast('📄 Листовка: ' + pick(['«Мегавольт» — скидка на микрофоны', 'Суши «Самурай» — второй ролл бесплатно', 'Каток в парке — вход 50 ₽', 'Барбершоп «Борода» — стрижка под Мелстроя']), '', 2400); setTimeout(() => { if (!c.removed) { c.state = 'walk'; c.node = c.target = nearestNode(c.x, c.z); } }, 2500); } }
    if (j.k === 'seller' && dc < 6 && Math.random() < dt * .15) bubble(c, pick(['Горячий чай! Пирожки!', 'Шаурма, хот-доги!', 'Мелстрой, заходи!']), 2);
  }
}
function nearBeggar() { for (const j of JOBS) if (j.k === 'beggar' && j.c && !j.c.dead && !j.done && Math.hypot(j.c.x - P.x, j.c.z - P.z) < 2.2) return j; return null; }
function giveBeggar(j) {
  if (S.money < 100) return toast('Самому бы кто подал…', 'bad', 1400);
  S.money -= 100; j.done = true; updHud(); sfx('cash'); hype(4, 'fan'); S.subs += 15;
  bubble(j.c, pick(['Дай бог тебе здоровья!', 'Спасибо, сынок!', 'Мелстрой — человек!']), 2.4); chatMsg(pick(['доброе дело 🙏', 'респект', 'красава']), '');
}
function updAction105(dt) { if (!playing) return; updChases(dt); updJobs(dt); updRob(dt); }

/* ---------- v10.6: robberies — hold up shops, clean out flats ---------- */
const robEl = (() => { const e = document.createElement('div'); e.id = 'robbar'; e.innerHTML = '<b></b><i><u></u></i>'; document.body.appendChild(e); return e; })();
let rob = null;
const ARMED = w => w && !WEAPONS[w].melee && !WEAPONS[w].throw || w === 'knife';
function startRob(o) { if (rob) return; rob = { t: 0, ...o }; robEl.querySelector('b').textContent = o.title; robEl.style.display = 'block'; }
function updRob(dt) {
  if (!rob) return;
  const r = rob, far = !P.inside || Math.hypot(P.x - r.x, P.z - r.z) > (r.range || 2.6);
  if (far || P.dead) { robEl.style.display = 'none'; if (r.onFail) r.onFail(); rob = null; return; }
  r.t += dt; if (r.onTick) r.onTick(r.t / r.dur, dt);
  robEl.querySelector('u').style.width = Math.min(100, r.t / r.dur * 100) + '%';
  if (r.t >= r.dur) { robEl.style.display = 'none'; rob = null; r.onDone(); }
}
const ROB_CASH = { store: 1800, pharm: 2200, cafe: 1500, bar: 2000, flowers: 1200, phone: 4500, pawn: 6000, barber: 1200, bakery: 900, sushi: 1700, pet: 1400, tech: 5000, food: 1300, clothes: 3000, cars: 8000 };
function addRobSpots(spots, d, kind, X, Z, W, D, npcs) {
  if (kind === 'shop' && d.shop !== 'guns' && d.shop !== 'cars') {
    const clerk = npcs[0];
    spots.push({ x: X + 1.6, z: Z - D / 2 + 4.1, label: 'ОГРАБИТЬ', icon: '💰', fn: () => {
      if (d.robDay === S.day) return toast('Кассу уже вынесли сегодня. Приходи завтра', 'bad', 1800);
      if (!ARMED(S.cur)) return toast('Кассира кулаком не напугаешь — нужен ствол', 'bad', 1800);
      const total = Math.round((ROB_CASH[d.shop] || 1500) * rand(.7, 1.3) / 10) * 10; let got = 0, alarm = false;
      if (clerk) { clerk.cow = true; } P.aimT = 9; sfx('scream', .7);
      toast('💰 Держи кассира на прицеле и не уходи от кассы!', '', 2200); chatMsg(pick(['ОН ЧТО, ГРАБИТ?!', 'Мелстрой, ты куда катишься', 'ЖЕСТЬ 😱']), 'hot');
      startRob({ title: '💰 Ограбление: ' + d.name, x: P.x, z: P.z, dur: 8, range: 3.2,
        onTick: (k) => { P.aimT = Math.max(P.aimT, .5); const want = Math.floor(total * k / 50) * 50; if (want > got) { S.money += want - got; got = want; updHud(); } if (!alarm && k > .45 && Math.random() < .5) { alarm = true; toast('🚨 Кассир нажал тревожную кнопку!', 'bad', 1800); addWanted(1); } },
        onDone: () => { S.money += total - got; d.robDay = S.day; updHud(); sfx('cash'); hype(15, 'kill'); addWanted(alarm ? 1 : 2); toast(`💰 Касса пуста: <b>+${fmt(total)} ₽</b> · уходи, едут менты!`, 'good', 2600); S.stats.robs = (S.stats.robs || 0) + 1; },
        onFail: () => { if (got > 0) { addWanted(1); toast(`Убежал с ${fmt(got)} ₽`, '', 1600); } if (clerk) clerk.cow = false; } });
    } });
  }
  if (kind === 'house') {
    const loot = [
      ['ВЫНЕСТИ ТВ', '📺', X + 1.6, Z - D / 2 + 1.3, 4, () => irand(800, 1600), 'Телевизор ушёл скупщику'],
      ['ПОШАРИТЬ', '🍳', X + W / 2 - 1.3, Z + 1.8, 2.5, () => irand(100, 400), 'Заначка в банке из-под гречки'],
      ['ОБЧИСТИТЬ', '📚', X - W / 2 + 1.2, Z + 1.2, 3, () => irand(200, 900), 'Конверт «на отпуск» за книгами'],
    ];
    const resident = npcs.find(n => n !== undefined);
    for (const [label, icon, x, z, dur, cash, msg] of loot) {
      const key = label;
      spots.push({ x, z, label, icon, fn: () => {
        d.looted = d.looted || {}; if (d.looted[key] === S.day) return toast('Тут уже пусто', '', 1200);
        if (resident && !resident.called) { resident.called = true; resident.cow = true; toast('😱 Хозяин дома! Он звонит в полицию', 'bad', 2000); addWanted(1); }
        startRob({ title: icon + ' ' + label, x: P.x, z: P.z, dur, range: 2.2,
          onDone: () => { const v = cash(); d.looted[key] = S.day; S.money += v; updHud(); sfx('cash'); hype(5, 'kill'); toast(`${icon} ${msg}: <b>+${fmt(v)} ₽</b>`, 'good', 2000);
            if (!resident && Math.random() < .3) { toast('🚪 Соседи услышали шум и вызвали полицию', 'bad', 2000); addWanted(1); } } });
      } });
    }
  }
}
