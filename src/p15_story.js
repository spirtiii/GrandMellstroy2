
/* =================== STORY: «Новый год в Кривозаводске» =================== */
const SC = { m: '#ffd54a', g: '#ce93d8', a: '#ffab40', s: '#b388ff', v: '#ff5252', d: '#80cbc4', k: '#f48fb1', p: '#64b5f6', o: '#a5d6a7' };
const N = { m: 'Мелстрой', g: 'Бабушка Зина', a: 'Ашот', s: 'Продюсер Саня', v: 'Дед Мороз Валера', d: 'Людмила Петровна', k: 'Маша', p: 'Капитан Петров', o: 'Палыч' };
function blockOfDoor(d) { return [Math.floor((d.x + HALF) / PITCH), Math.floor((d.z + HALF) / PITCH)]; }
function storyPOI() {
  const find = (bx, bz) => doors.find(d => d.kind === 'house' && blockOfDoor(d)[0] === bx && blockOfDoor(d)[1] === bz);
  POI.grandma = find(6, 3) || doors.find(d => d.kind === 'house'); POI.grandma.kind = 'none'; addSign(POI.grandma, 'ДОМ БАБУШКИ ЗИНЫ', '#fff8e1', '#6d4c41', 8, 4.6);
  POI.orphan = find(4, 6) || doors.filter(d => d.kind === 'house')[3]; POI.orphan.kind = 'none'; addSign(POI.orphan, 'ДЕТДОМ «СОЛНЫШКО»', '#fff59d', '#e65100', 10, 4.8);
}
const out = (d, k = 3) => ({ x: d.x + d.nx * k, z: d.z + d.nz * k });
const near = (p, r) => Math.hypot(P.x - p.x, P.z - p.z) < r;
const stopped = () => !P.car || speedOf(P.car) < 3;
function mEnt(e) { if (RT.run) RT.run.ents.push(e); return e; }
function failM(msg) { const r = RT.run; if (r) { r.tok.dead = true; r.tok.why = msg; } throw new Abort(msg); }
// put the player on foot next to a spot, facing it
function placePlayer(x, z, yaw) { if (P.car) { const c = P.car; exitCar(); c.vx = c.vz = 0; } P.x = x; P.z = z; P.y = groundY(x, z); P.yaw = yaw; P.downT = 0; P.h.rd = null; }

const MISSIONS = [
  /* 1 */ { t: '31 декабря', async run() {
    const I = P.inside && P.inside.door.kind === 'mansion' ? P.inside : null;
    if (I) {
      await csStart(); placePlayer(I.X + 7.2, I.Z - I.D / 2 + 3, -Math.PI / 2 + Math.PI); P.inside = I; mode(PA, 'sitb');
      await cam(I.X + 3.5, 2.2, I.Z - I.D / 2 + 6.5, I.X + 7.2, 1, I.Z - I.D / 2 + 3, 0); sfx('ring'); await wait(1.4);
      await cam(I.X + 4.6, 1.6, I.Z - I.D / 2 + 4.4, I.X + 7.2, 1.2, I.Z - I.D / 2 + 3, 2); mode(PA, 'phone');
      await say(N.g + ' (по телефону)', 'Внучек, это бабушка. Ты не спишь?', 'love', SC.g);
      await say(N.m, 'Ба... тридцать первое декабря, семь утра. Что случилось?', '', SC.m);
      await say(N.g + ' (по телефону)', 'Мне письмо пришло. Дом наш сносить будут. Пишут — под какой-то «Мелстрой-Сити»...', 'sad', SC.g);
      mode(PA, 'facepalm'); await camAt(PA, 2.2, 1.7, 0, 1.6, .6);
      await say(N.m, 'Под ЧТО?!', 'shock', SC.m);
      mode(PA, 'phone'); await say(N.g + ' (по телефону)', 'Приезжай, внучек. Я пирожков напекла. С капустой, как ты любишь.', 'love', SC.g);
      await csEnd(); P.x = I.X; P.z = I.Z + I.D / 2 - 2; P.y = 0;
    }
    const G = out(POI.grandma, 2.5);
    setObj('Поезжай к бабушке Зине', G.x, G.z, 'Гелик стоит у входа в особняк');
    await until(() => !P.inside && near(G, 9) && stopped());
    await csStart(); placePlayer(G.x + POI.grandma.nx * 2.5, G.z + POI.grandma.nz * 2.5, Math.atan2(-POI.grandma.nx, -POI.grandma.nz));
    const g = actor('grandma', POI.grandma.x, POI.grandma.z, Math.atan2(POI.grandma.nx, POI.grandma.nz));
    await camTwo(PA, g, 1, 5); walkTo(g, G.x, G.z, 1.1); await wait(1.6); face(g, PA); face(PA, g);
    mode(g, 'talk'); await say(N.g, 'Вот, смотри. «Снос дома в связи со строительством ЖК Мелстрой-Сити». И подпись — твоя, внучек.', 'sad', SC.g);
    mode(g, 'idle'); mode(PA, 'shrug'); await camAt(PA, 2.4, 1.7, .4, 1.6);
    await say(N.m, 'Ба, клянусь, я ничего не подписывал! Ну... может, на стриме. Я на стримах много чего подписывал...', 'shock', SC.m);
    mode(g, 'cry'); await camAt(g, 2.2, 1.55, -.3, 1.4, 1);
    await say(N.g, 'Я здесь пятьдесят лет живу. Дедушка твой каждый Новый год ёлку прямо под окном ставил...', 'sad', SC.g);
    await wait(.8); mode(PA, 'hug'); mode(g, 'hug'); PA.x = g.x - Math.sin(PA.yaw) * .55; PA.z = g.z - Math.cos(PA.yaw) * .55; await camTwo(PA, g, -1, 3.2, 1.2);
    await say(N.m, 'Ба. Никто твой дом не тронет. Слово Мелстроя.', 'love', SC.m);
    mode(g, 'laugh'); mode(PA, 'idle'); await say(N.g, 'Ой, «слово Мелстроя»... Ты мне в прошлом году тоже обещал позвонить на день рождения.', 'laugh', SC.g);
    mode(PA, 'shrug'); await say(N.m, '...Справедливо.', 'cool', SC.m);
    mode(g, 'talk'); await say(N.g, 'На, пирожок. Горячий. Иди разберись, кто тебя так подставил.', 'love', SC.g);
    S.hp = 100; updHud(); await csEnd();
  } },
  /* 2 */ { t: 'Ашот всё знает', async run() {
    await phoneCall(N.a, 'Брат!!! Срочно приезжай! Тут такое! Шаурма горит! Нет, шаурма не горит, это я горю! Приезжай!', SC.a);
    const A = out(POI.shaurma, 3);
    setObj('Приезжай к Ашоту', A.x, A.z, 'Шаурма у Ашота');
    await until(() => near(A, 10) && stopped());
    await csStart(); placePlayer(A.x + POI.shaurma.nx * 3, A.z + POI.shaurma.nz * 3, Math.atan2(-POI.shaurma.nx, -POI.shaurma.nz));
    const a = actor('ashot', A.x, A.z, Math.atan2(POI.shaurma.nx, POI.shaurma.nz)); mode(a, 'dance');
    await camTwo(PA, a, 1, 5); await wait(1.2); mode(a, 'talk');
    await say(N.a, 'Брат! Заходил человек Сани. Хотел купить мою точку. Я сказал: шаурма не продаётся! Он сказал: всё продаётся!', 'angry', SC.a);
    await say(N.m, 'Саня? Мой продюсер Саня?', 'shock', SC.m);
    mode(a, 'laugh'); await say(N.a, 'Твой БЫВШИЙ продюсер Саня. Помнишь стрим, где ты пьяный расписывался на всём подряд? На кепках, на шаурме, на кошке?', 'laugh', SC.a);
    mode(PA, 'facepalm'); await camAt(PA, 2.3, 1.7, .3, 1.6, .5); await say(N.m, '...Помню только начало. И кошку.', 'sad', SC.m);
    mode(a, 'talk'); await camAt(a, 2.6, 1.7, -.3, 1.5); await say(N.a, 'Он тебе договор подсунул! Теперь стройка на месте бабушкиного дома — «по личной просьбе Мелстроя»!', 'angry', SC.a);
    mode(a, 'point'); a.yaw += 1.2; await say(N.a, 'Смотри! Вон его люди на чёрной машине! Листовки клеят! ДЕРЖИ ИХ!', 'shock', SC.a);
    await csEnd();
    const thug = mEnt(spawnTraffic('sedan', P.x, P.z, 25, 80, 'npc', true)); if (!thug) failM('Не нашлось машины'); thug.col = 0x111111; thug.bodyMat.color.setHex(0x111111); thug.keep = true; thug.ai.mode = 'flee'; thug.ai.t = 999; thug.hp = thug.T.hp = 160;
    toast('Разбей машину — тарань её или стреляй', '', 2500);
    await until(() => { setObj(`Разбей машину Саниных людей · ${Math.max(0, Math.round(thug.hp / 1.6))}%`, thug.x, thug.z); if (Math.hypot(thug.x - P.x, thug.z - P.z) > 260) failM('Они уехали. Попробуй ещё раз'); return thug.hp < 55 || thug.dead; });
    thug.burnT = 0; thug.ai = null; thug.driver = null; thug.brake = 1; if (thug.dh) { removeHuman(thug.dh); thug.dh = null; }
    const en = []; for (const s of [-1, 1]) { const [x, z] = toWorld(thug, s * (thug.T.W / 2 + 1), 0); en.push(mEnt(spawnChar('enemy', x, z, { keep: true, hp: 70, group: 'thug2', shirt: 0x111111, weapon: s < 0 ? 'bat' : 'pistol' }))); }
    en.forEach(e => { e.aggro = true; bubble(e, pick(['Ты чё, бессмертный?', 'Саня привет передаёт!']), 2.5); });
    await until(() => { const l = en.filter(e => !e.dead).length; setObj(`Разберись с громилами: ${l}`, en.find(e => !e.dead)?.x, en.find(e => !e.dead)?.z); return l === 0; });
    setObj('');
    await phoneCall(N.s, 'Ну что, звёздочка, поиграл в Брюса Уиллиса? Документы подписаны. Первого января бульдозер приедет к бабке. С наступающим! Ха-ха-ха!', SC.s);
  } },
  /* 3 */ { t: 'Дед Мороз напрокат', async run() {
    await phoneCall(N.d, 'Здравствуйте, это детдом «Солнышко». Вы обещали детям праздник... Дед Мороз пришёл, но он... странный. Он убежал в парк с мешком подарков!', SC.d);
    const Y = POI.yolka || POI.park, B = { x: Y.x + 9, z: Y.z + 3 };
    setObj('Найди Деда Мороза в парке у ёлки', B.x, B.z);
    await until(() => near(B, 22) && !P.car);
    await csStart(); placePlayer(B.x + 6, B.z + 4, Math.atan2(-6, -4));
    const v = actor('valera', B.x, B.z, .9); mode(v, 'drunk');
    await cam(B.x + 3, 1.6, B.z + 3.5, B.x, 1.4, B.z, 0); await wait(.5);
    await say(N.v, '♪ В лесу родилась ёлочка... в лесу она... эээ... росла? ♪', 'drunk', SC.v);
    face(v, PA); await camTwo(PA, v, 1, 6, 1); await say(N.m, 'Дед Мороз! Отдай мешок, это подарки для детей!', 'angry', SC.m);
    mode(v, 'laugh'); await say(N.v, 'Ты кто? Снегурочка? Какая-то ты небритая, Снегурочка...', 'drunk', SC.v);
    mode(PA, 'facepalm'); await wait(1); mode(v, 'idle'); await say(N.v, 'Не догонишь! Хо-хо-хо!', 'laugh', SC.v, 1.6);
    await csEnd();
    const r = mEnt(spawnChar('ped', B.x, B.z, LOOKS.valera)); r.keep = true; r.state = 'runner'; r.job = 'runner'; r.hp = 9999;
    let tLeft = 75, slipT = 5;
    await until(() => {
      tLeft -= 1 / 30; slipT -= 1 / 30; setObj(`Догони Деда Мороза · ${Math.ceil(tLeft)} с`, r.x, r.z);
      if (tLeft <= 0) failM('Валера убежал. Попробуй ещё раз');
      if (slipT <= 0 && r.downT <= 0) { slipT = rand(5, 8); startRagdoll(r.h, Math.sin(r.yaw) * 3, 2, Math.cos(r.yaw) * 3, 1); r.downT = 1.6; bubble(r, pick(['Ой-ой-ой!', 'Скользко!', 'Мои валенки!']), 1.4); }
      return !P.car && Math.hypot(r.x - P.x, r.z - P.z) < 1.8 && r.downT <= 0;
    });
    const vx = r.x, vz = r.z; removeChar(r);
    await csStart(); const v2 = actor('valera', vx, vz, 0); face(v2, PA); face(PA, v2); mode(v2, 'sitb');
    await camTwo(PA, v2, 1, 4);
    mode(v2, 'cry'); await say(N.v, 'Прости, сынок... Меня жена выгнала. Под Новый год. Сказала: «Валера, ты даже Дед Мороз ненастоящий»...', 'sad', SC.v);
    mode(PA, 'kneel'); await camAt(PA, 2.4, 1.2, .5, 1.1, 1);
    await say(N.m, 'Валер... Для этих детей ты будешь самым настоящим. Поехали к ним. Будешь лучшим Дедом Морозом в истории.', 'love', SC.m);
    mode(v2, 'cheer'); mode(PA, 'idle'); await camTwo(PA, v2, -1, 4, .8); await say(N.v, 'А шаурму купишь?', 'happy', SC.v);
    mode(PA, 'laugh'); await say(N.m, 'Куплю. Где мешок?', 'laugh', SC.m);
    mode(v2, 'shrug'); await say(N.v, 'Мешок... Мешок я, кажется, гопникам продал. За сто рублей и пирожок. Я был голоден!', 'drunk', SC.v);
    mode(PA, 'facepalm'); await say(N.m, 'ВАЛЕРА!!!', 'angry', SC.m, 1.6);
    await csEnd();
  } },
  /* 4 */ { t: 'Подарки на районе', async run() {
    const vx = roadPos(1) - 6.1, vz = roadPos(6) + 30;
    const van = mEnt(makeCar('van', 0xc62828)); van.x = vx; van.z = vz; van.yaw = 0; van.y = groundY(vx, vz); van.keep = true; van.brake = 1; cars.push(van);
    const en = []; for (let i = 0; i < 6; i++) { const g = mEnt(spawnChar('gang', vx + rand(-6, 6), vz + rand(-6, 6), { keep: true, group: 'gifts', guard: { x: vx + rand(-4, 4), z: vz + rand(-4, 4) } })); en.push(g); }
    setObj('Забери фургон с подарками у гопников', vx, vz, 'Район гопников, юго-запад');
    await until(() => { if (van.dead) failM('Фургон сгорел вместе с подарками...'); return P.car === van; });
    toast('🎁 Подарки у тебя! Гони в детдом!', 'good'); en.forEach(e => e.aggro = true);
    for (let k = 0; k < 2; k++) { const c = mEnt(spawnTraffic('sedan', P.x, P.z, 25, 70, 'npc', true)); if (c) { c.ai.mode = 'angry'; c.ai.t = 999; c.keep = true; } }
    const O = out(POI.orphan, 4); let tLeft = 160;
    await until(() => { tLeft -= 1 / 30; setObj(`Довези подарки в детдом · ${Math.ceil(tLeft)} с · фургон ${Math.max(0, Math.round(van.hp / van.T.hp * 100))}%`, O.x, O.z); if (van.dead || van.burnT) failM('Фургон разбит... Подарки сгорели'); if (tLeft <= 0) failM('Не успел... Дети ждут, попробуй снова'); return P.car === van && near(O, 10) && speedOf(van) < 3; });
  } },
  /* 5 */ { t: 'Детдом «Солнышко»', async run() {
    const O = out(POI.orphan, 4), yaw = Math.atan2(POI.orphan.nx, POI.orphan.nz);
    await csStart(); placePlayer(O.x + POI.orphan.nx * 2, O.z + POI.orphan.nz * 2, yaw + Math.PI);
    const d = actor('director', POI.orphan.x + POI.orphan.nx, POI.orphan.z + POI.orphan.nz, yaw);
    const kids = []; for (let i = 0; i < 6; i++) kids.push(actor('kid', POI.orphan.x + POI.orphan.nx * 1.2 + rand(-1, 1), POI.orphan.z + POI.orphan.nz * 1.2 + rand(-1, 1), yaw));
    const m = actor('masha', POI.orphan.x + POI.orphan.nx, POI.orphan.z + POI.orphan.nz + .5, yaw);
    const v = actor('valera', O.x - 4 * Math.cos(yaw), O.z + 4 * Math.sin(yaw), yaw);
    kids.forEach((k, i) => { walkTo(k, O.x + Math.sin(i * 1.05) * 2.6, O.z + Math.cos(i * 1.05) * 2.6, 3); });
    await cam(O.x + POI.orphan.nx * 8, 3.2, O.z + POI.orphan.nz * 8, O.x, 1.2, O.z, 0); await wait(1.4);
    kids.forEach(k => { face(k, v); mode(k, 'cheer'); }); walkTo(v, O.x, O.z, 1.5); await wait(1.2); mode(v, 'dance');
    await say(N.v, 'Хо-хо-хо! А кто тут весь год хорошо себя вёл?!', 'happy', SC.v);
    await say('Дети', 'МЫЫЫЫЫ!!!', 'happy', SC.k, 1.8);
    face(d, PA); mode(d, 'talk'); await camTwo(PA, d, 1, 4.5, 1);
    await say(N.d, 'Спасибо вам... Они так ждали. В прошлом году к нам вообще никто не пришёл. Даже Дед Мороз.', 'sad', SC.d);
    mode(d, 'idle'); walkTo(m, P.x + Math.sin(P.yaw) * 1.1, P.z + Math.cos(P.yaw) * 1.1, 1.3); await wait(1.2); face(m, PA); face(PA, m);
    await camAt(m, 2, 1.1, .5, .9, .8);
    await say(N.k, 'Дядя Мелстрой... А вы правда самый богатый?', 'love', SC.k);
    await say(N.m, 'Ну... почти.', 'cool', SC.m);
    await say(N.k, 'Тогда можно мне не подарок... А чтобы вы к нам ещё приходили? Не только на Новый год.', 'love', SC.k);
    mode(PA, 'kneel'); await camTwo(PA, m, 1, 2.6, 1.4); await wait(1);
    await say(N.m, 'Обещаю, Маш. Слово Мелстроя.', 'love', SC.m);
    mode(m, 'hug'); mode(PA, 'hug'); sfx('win', .5); await wait(1.6);
    face(v, PA); mode(v, 'cry'); await camAt(v, 2.4, 1.7, 0, 1.6, .6); await say(N.v, 'Я сейчас тоже заплачу... Всё. Плачу. Где мой пирожок...', 'sad', SC.v);
    kids.forEach(k => mode(k, 'cheer')); await say('Дети', 'В СНЕЖКИ! В СНЕЖКИ С МЕЛСТРОЕМ!', 'happy', SC.k, 2);
    await csEnd();
    S.weapons.snowball = 1; S.cur = 'snowball'; updHud(); toast('❄️ Новое оружие: <b>Снежки</b>', 'good', 2500);
    const g = spawnKidGroup(O.x, O.z); g.vsPlayer = true; g.kids.forEach(k => { k.keep = true; mEnt(k); }); kidHits = 0;
    let tLeft = 60;
    await until(() => { tLeft -= 1 / 30; setObj(`Снежная битва! Попаданий: ${kidHits}/12 · ${Math.ceil(tLeft)} с`, O.x, O.z); return kidHits >= 12 || tLeft <= 0; });
    const won = kidHits >= 12;
    await csStart(); mode(PA, 'lie'); const kk = []; for (let i = 0; i < 4; i++) { const k = actor('kid', P.x + Math.sin(i * 1.6) * 1.6, P.z + Math.cos(i * 1.6) * 1.6, 0); face(k, PA); mode(k, 'laugh'); kk.push(k); }
    await cam(P.x + 2, 3.5, P.z + 2, P.x, .3, P.z, 0); await wait(.6);
    await say(N.m, won ? 'Я победил... но почему мне так хорошо в этом сугробе?' : 'Я проиграл детям. Официально. Чат, не смейтесь.', 'laugh', SC.m);
    await say(N.m, 'Чат... это лучший стрим в моей жизни.', 'love', SC.m);
    chatMsg('ЛУЧШИЙ СТРИМ 😭😭😭', 'hot'); chatMsg('я плачу', ''); chatMsg('💸 донат 5 000 ₽: детдому!', 'donate'); S.money += 5000; hype(30); updHud();
    await csEnd(); g.kids.forEach(k => k.keep = false);
  } },
  /* 6 */ { t: 'Без шаурмы', async run() {
    await phoneCall('Гиви, брат Ашота', 'Мелстрой-джан, беда... Ашота побили люди Сани. Шаурмичную сожгли. Он в больнице, тебя зовёт.', '#ef5350');
    const H = out(POI.hospital, 3.5); setObj('Поезжай в больницу к Ашоту', H.x, H.z);
    await until(() => near(H, 10) && stopped());
    await csStart(); placePlayer(H.x + 1.8, H.z + 1, 0); const a = actor('ashotHurt', H.x, H.z, 0); face(a, PA); face(PA, a); mode(a, 'sitb');
    await camTwo(PA, a, 1, 4.2);
    mode(a, 'cry'); await say(N.a, 'Брат... Шаурмы больше нет. Двадцать лет я её крутил. Двадцать лет!', 'sad', SC.a);
    await say(N.m, 'Ашот... Это из-за меня.', 'sad', SC.m);
    mode(a, 'laugh'); await camAt(a, 2.2, 1.3, .4, 1.1, .6); await say(N.a, 'Не из-за тебя. Из-за Сани. И немножко из-за того, что я назвал его громил «шаурма-головами».', 'laugh', SC.a);
    mode(PA, 'laugh'); await wait(1); mode(a, 'talk');
    await say(N.a, 'Знаешь, что обидно? Соус. Тридцать лет рецепт берёг. Теперь он только в моём сердце... и немножко на куртке.', 'sad', SC.a);
    mode(PA, 'phone'); sfx('ring'); await camAt(PA, 2.2, 1.7, -.5, 1.6, .5);
    await say(N.s + ' (по телефону)', 'Звёздочка! Слышал про Ашота? Несчастный случай. Бывает. Подпиши отказ от особняка — и бабкин дом не тронем.', 'evil', SC.s);
    await say(N.s + ' (по телефону)', 'А, и кстати. Полиция уже едет. Я им сказал, что это ТЫ поджёг шаурмичную. Ха-ха-ха!', 'evil', SC.s);
    mode(PA, 'idle'); await say(N.a, 'Брат, беги! И это... найди мне потом новый вертел.', 'shock', SC.a);
    await csEnd();
    addWanted(3); const en = []; for (let i = 0; i < 3; i++) { const [x, z] = [H.x + rand(-25, 25), H.z + rand(-25, 25)]; if (!pointBlocked(x, z)) en.push(mEnt(spawnChar('enemy', x, z, { keep: true, hp: 70, weapon: 'uzi', shirt: 0x111111, group: 'amb' }))); }
    en.forEach(e => e.aggro = true);
    await until(() => { setObj(S.wanted ? 'Засада! Оторвись от полиции' : ''); return S.wanted === 0; });
    en.forEach(e => e.keep = false);
  } },
  /* 7 */ { t: 'Бабушка', async run() {
    await phoneCall(N.g, '«Внучек...» — Звёздочка, это снова Саня. Бабушка у меня. На стройке. Приезжай один. Будем подписывать бумажки. Ха-ха-ха!', SC.s);
    await fadeTo(() => { TOD.t = 23 / 24; toast('🕚 23:00. Стройка «Мелстрой-Сити»', '', 2500); });
    if (!S.weapons.rpg || S.ammo.rpg < 3) { S.weapons.rpg = 1; S.ammo.rpg = Math.max(S.ammo.rpg || 0, 4); toast('🚀 Палыч передал тебе РПГ: «На всякий случай, сынок»', 'good', 3500); }
    if (S.armor < 60) S.armor = 100; updHud();
    const st = POI.site, gx = st.x, gz = st.z + 4;
    const g = actor('grandma', gx, gz, 0); mode(g, 'sitb');
    const en = []; for (let i = 0; i < 8; i++) en.push(mEnt(spawnChar('enemy', st.x + rand(-22, 22), st.z + rand(-22, 22), { keep: true, hp: 85, group: 'site', weapon: i < 3 ? 'uzi' : 'pistol', shirt: 0x212121, guard: { x: st.x + rand(-16, 16), z: st.z + rand(-16, 16) } })));
    const sx = st.x - 8, sz = st.z - 6; const dz = mEnt(makeCar('dozer')); dz.x = sx; dz.z = sz; dz.yaw = 0; dz.y = groundY(sx, sz); dz.keep = true; dz.brake = 1; cars.push(dz);
    setObj('Спаси бабушку: пробейся на стройку', gx, gz);
    await until(() => { const l = en.filter(e => !e.dead).length; setObj(`Спаси бабушку · охраны: ${l}`, gx, gz); return (l <= 2 && near({ x: gx, z: gz }, 3) && !P.car) || l === 0 && near({ x: gx, z: gz }, 3); });
    await csStart(); placePlayer(gx + 1.2, gz + 1.2, 0); face(PA, g); mode(g, 'cry'); await camTwo(PA, g, 1, 3.5);
    await say(N.g, 'Внучек! Я знала, что ты придёшь! Я им всем сказала, что ты придёшь!', 'love', SC.g);
    mode(g, 'hug'); mode(PA, 'hug'); await wait(1.2);
    const s = actor('sanya', sx, sz + 3, Math.PI); mode(s, 'laugh'); await camAt(s, 4, 2.2, 0, 1.6, 1);
    await say(N.s, 'Как трогательно! Бабушка и внучек. Прямо контент! А теперь — снос по расписанию!', 'evil', SC.s);
    removeHuman(s.h); CS.actors.splice(CS.actors.indexOf(s), 1);
    await cam(dz.x + 8, 4, dz.z + 10, dz.x, 1.5, dz.z, .6); sfx('boom', .4); shakeT = .4; await wait(1);
    mode(g, 'talk'); await camAt(g, 2.5, 1.6, 0, 1.4, .5); await say(N.g, 'Внучек, он к моему дому поехал! Там же дедушкины фотографии!', 'shock', SC.g);
    await csEnd(true); g.x = gx; g.z = gz; mode(g, 'sitb');
    dz.driver = 'script'; dz.brake = 0; addDriver(dz, 'ped');
    const home = out(POI.grandma, 2); let dozerWarn = false;
    await until(() => {
      // bulldozer drives to grandma's house
      const dx = home.x - dz.x, dzz = home.z - dz.z, d = Math.hypot(dx, dzz);
      if (!dz.dead && dz.hp > 0) { const want = Math.atan2(dx, dzz); dz.steer = clamp(-angDiff(dz.yaw, want) * 2, -1, 1); dz.thr = 1; dz.brake = 0; }
      setObj(`Останови бульдозер Сани! ${Math.round(Math.max(0, dz.hp) / 4.5)}% · до дома ${Math.round(d)} м`, dz.x, dz.z);
      if (d < 9 && !dz.dead && dz.hp > 0) failM('Бульдозер снёс бабушкин дом... Попробуй ещё раз');
      if (!dozerWarn && d < 80) { dozerWarn = true; toast('⚠️ Бульдозер почти у дома!', 'bad'); }
      return dz.hp <= 0 || dz.dead;
    });
    dz.thr = 0; dz.brake = 1; dz.driver = null; if (dz.dh) { removeHuman(dz.dh); dz.dh = null; } dz.burnT = 0;
    clearActors();
    await csStart(); const [ox, oz] = toWorld(dz, dz.T.W / 2 + 1.5, 0); placePlayer(ox + 4, oz + 3, 0);
    const s2 = actor('sanya', ox, oz, 0); startRagdoll(s2.h, 0, 2, 2, 0); await cam(ox + 5, 2.5, oz + 5, ox, .5, oz, 0); await wait(1.6); s2.h.rd = null; mode(s2, 'kneel'); face(s2, PA); face(PA, s2);
    await say(N.s, 'Кха-кха... Это... это был КОНТЕНТ! Я же для тебя старался!', 'shock', SC.s);
    const pc = mEnt(makeCar('police')); [pc.x, pc.z] = [ox - 6, oz + 2]; pc.yaw = 1; pc.y = groundY(pc.x, pc.z); pc.brake = 1; cars.push(pc);
    const p = actor('petrov', ox - 4, oz + 3, 0); walkTo(p, ox - 1, oz + 1, 2); await camTwo(p, s2, 1, 5, 1); face(p, s2); mode(p, 'point');
    await say(N.p, 'Александр Санин, вы задержаны. За поджог, похищение бабушки и угон бульдозера.', 'cool', SC.p);
    mode(s2, 'shrug'); await say(N.s, 'Бульдозер мой!', 'angry', SC.s);
    await say(N.p, 'Бульдозер муниципальный.', 'cool', SC.p);
    face(p, PA); mode(p, 'talk'); await camTwo(PA, p, -1, 4.5, 1);
    await say(N.p, 'Мелстрой. Ты, конечно, псих. Полгорода разнёс... Но в этот раз — красавчик. Документы на снос аннулируем.', 'cool', SC.p);
    mode(PA, 'cheer'); await say(N.m, 'Капитан, а штрафы за полгорода тоже аннулируем?', 'happy', SC.m);
    mode(p, 'laugh'); await say(N.p, 'Не наглей.', 'laugh', SC.p);
    S.wanted = 0; updHud(); await csEnd();
  } },
  /* 8 */ { t: 'С Новым годом!', async run() {
    await phoneCall(N.g, 'Внучек! Все собираются в парке у ёлки! Ашота из больницы отпустили, Валера уже там... поёт. Приходи к полуночи!', SC.g);
    if (TOD.t < .9 && TOD.t > .2) await fadeTo(() => { TOD.t = 23.8 / 24; });
    const Y = POI.yolka || POI.park; const E = { x: Y.x, z: Y.z + 8 };
    setObj('Иди к ёлке в парке. Скоро полночь!', E.x, E.z);
    await until(() => near(E, 14) && !P.car);
    TOD.t = 23.92 / 24; TOD.snow = .5;
    await csStart(); placePlayer(E.x, E.z, Math.PI);
    const cast = [['grandma', -2, 1.5], ['ashotHurt', 2, 1.6], ['valera', -3.5, -.5], ['director', 3.5, -.3], ['petrov', 5, 1.5], ['palych', -5, 1.4], ['masha', -1, -1.6]];
    const A = {}; for (const [l, dx, dz] of cast) { const a = actor(l, E.x + dx, E.z + dz, Math.PI); A[l] = a; }
    const kids = []; for (let i = 0; i < 5; i++) { const k = actor('kid', E.x + rand(-4, 4), E.z - 2.5 + rand(-1, 1), Math.PI); kids.push(k); }
    for (const a of [...Object.values(A), ...kids]) face(a, PA);
    await cam(Y.x + 16, 5, Y.z + 20, Y.x, 6, Y.z, 0); await cam(Y.x + 6, 2.4, Y.z + 14, Y.x, 2.2, Y.z + 6, 3);
    mode(A.ashotHurt, 'talk'); await camAt(A.ashotHurt, 2.4, 1.7, -.4, 1.6, .8);
    await say(N.a, 'Брат, я тут подумал. Шаурмичную отстроим. Назовём «Шаурма у Мелстроя»!', 'happy', SC.a);
    await camTwo(PA, A.ashotHurt, 1, 4, .8); await say(N.m, '«У Ашота». Всегда — у Ашота.', 'love', SC.m);
    mode(A.ashotHurt, 'cry'); await wait(1);
    mode(A.valera, 'cheer'); await camAt(A.valera, 3, 2, .3, 1.6, .8); await say(N.v, 'Дети! Считаем до нуля! Громко!', 'happy', SC.v);
    for (const a of [...Object.values(A), ...kids]) { face(a, Y); }
    await cam(Y.x + 2, 1.8, Y.z + 16, Y.x, 8, Y.z, 1);
    for (let n = 10; n >= 1; n--) { await say('Все', `${n}...`, n < 4 ? 'shock' : 'happy', '#ffffff', CS.skip ? 0 : .7); }
    TOD.t = 0; for (let i = 0; i < 14; i++) firework(Y.x + rand(-60, 60), Y.z + rand(-60, 60) - 30, 1.6);
    for (const a of [...Object.values(A), ...kids]) mode(a, Math.random() < .5 ? 'dance' : 'cheer'); mode(PA, 'cheer');
    await say('Все', 'С НОВЫМ ГОДОМ!!!', 'happy', '#ffffff', 2.4);
    let fwI = setInterval(() => firework(Y.x + rand(-70, 70), Y.z + rand(-70, 70) - 20, 1.3), 600);
    await cam(Y.x + 10, 9, Y.z + 22, Y.x, 9, Y.z, 4);
    face(PA, { x: P.x, z: P.z + 5 }); mode(PA, 'talk'); await camAt(PA, 2.6, 1.7, 0, 1.6, 1.2);
    await say(N.m, 'Чат... Я думал, главное — это донаты. Миллионы. Гелики.', 'love', SC.m);
    await say(N.m, 'А оказалось, главное — вот они. Люди рядом. С Новым годом, Кривозаводск!', 'love', SC.m);
    chatMsg('С НОВЫМ ГОДОМ 🎆🎆🎆', 'hot'); chatMsg('💸 донат 10 000 ₽: за бабушку!', 'donate'); chatMsg('я реально плачу', ''); S.money += 10000; hype(40);
    mode(A.grandma, 'talk'); await camTwo(PA, A.grandma, 1, 4, 1); await say(N.g, 'Внучек... а пирожки-то будешь?', 'love', SC.g);
    mode(PA, 'laugh'); for (const a of Object.values(A)) mode(a, 'laugh'); await say(N.m, 'Ба... давай пирожки.', 'laugh', SC.m);
    await cam(Y.x + 30, 18, Y.z + 40, Y.x, 10, Y.z, 4);
    clearInterval(fwI); await csEnd();
    await showCredits();
  } },
];
async function fadeTo(fn) { $('#fade').style.opacity = 1; await wait(.5); fn(); await wait(.3); $('#fade').style.opacity = 0; }
function showCredits() {
  return new Promise(res => {
    const el = $('#credits'); el.style.display = 'flex'; el.scrollTop = 0; sfx('win');
    const close = () => { el.style.display = 'none'; el.onclick = null; res(); };
    el.onclick = close; setTimeout(close, 22000);
  });
}

/* ---------- runner ---------- */
let missionIdx = -1;
async function runMission(i) {
  if (RT.run || i >= MISSIONS.length) return;
  const M = MISSIONS[i]; missionIdx = i;
  RT.run = { i, tok: { dead: false }, ents: [] };
  $('#mtitle').innerHTML = `<small>МИССИЯ ${i + 1} / ${MISSIONS.length}</small>${M.t}`; $('#mtitle').classList.add('on'); setTimeout(() => $('#mtitle').classList.remove('on'), 3500);
  try {
    await M.run();
    if (RT.run && !RT.run.tok.dead) {
      cleanMission(false); S.story = i + 1; save(); sfx('win'); hype(15, 'evade');
      const reward = [800, 2500, 2000, 4000, 3000, 3500, 12000, 20000][i] || 1000; S.money += reward; updHud();
      toast(`✅ <b>${M.t}</b> — пройдено! +${fmt(reward)} ₽`, 'good', 4500);
      if (S.story < MISSIONS.length) nextMissionT = 7;
    }
  } catch (e) {
    if (!(e instanceof Abort)) console.error(e);
    const why = e instanceof Abort ? e.why : 'Ошибка миссии';
    cleanMission(true);
    if (why && why !== 'death') toast('❌ ' + why, 'bad', 3500);
    nextMissionT = why === 'death' ? 5 : 3.5;
  }
}
function cleanMission(failed) {
  const r = RT.run; RT.run = null; if (!r) return;
  if (CS.on) csEnd(); clearActors(); setObj('');
  for (const e of r.ents) { if (!e) continue; if (e.h && chars.includes(e)) { if (failed || e.dead) removeChar(e); else e.keep = false; } else if (e.T && cars.includes(e)) { if (P.car === e && failed) exitCar(); if (failed && P.car !== e) removeCar(e); else e.keep = false; } }
  if (failed) { S.wanted = 0; updHud(); }
}
function abortMission(why) { if (RT.run) { RT.run.tok.dead = true; RT.run.tok.why = why; CS.skip = true; for (const w of RT.waits.splice(0)) w.res(); } }
let nextMissionT = 0;
function updStory(dt) {
  storyTick();
  if (nextMissionT > 0 && !P.dead && !RT.run) { nextMissionT -= dt; if (nextMissionT <= 0) runMission(S.story); }
}
