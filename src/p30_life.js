/* =================== v12: LIFE UPDATE — economy, reputation, inventory, phone, saves, photo mode ===================
   EconomySystem: every change of S.money lands in one ledger (S.ledger) with a description taken from the
   game's own message about it. ReputationSystem, InventorySystem, PhoneSystem (bank, messages, map, work,
   garage, property, inventory, radio, photo, saves, settings), SaveSystem with slots, export/import and backups. */
// ---------- EconomySystem ----------
S.ledger = S.ledger || []; S.rep = S.rep || 0; S.inv = S.inv || {}; S.flats = S.flats || {}; S.garage = S.garage || {}; S.visited = S.visited || {};
let lastMoney = S.money, lastMsg = '', lastMsgT = 0, ledgerTag = '';
const MSGS = []; // the phone's "Сообщения": every toast the game shows
{ const _t = toast; toast = function (html, cls, dur) { const txt = String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); lastMsg = txt; lastMsgT = performance.now();
    MSGS.unshift({ t: GT.t, day: S.day, txt, cls }); if (MSGS.length > 60) MSGS.pop(); return _t.apply(this, arguments); }; }
let lastMenuTitle = '';
{ const _sm = showMenu; showMenu = function (t) { lastMenuTitle = String(t).replace(/<[^>]+>/g, '').trim(); return _sm.apply(this, arguments); }; }
function money(delta, why) { S.money += delta; lastMoney += delta; logEntry(delta, why); updHud(); }
function logEntry(d, why) { const last = S.ledger[0];
  if (last && last.why === why && Math.sign(last.d) === Math.sign(d) && S.day === last.day && Math.abs(GT.t - last.t) < 20) last.d += d;
  else { S.ledger.unshift({ d, why: String(why).slice(0, 70), day: S.day, t: GT.t }); if (S.ledger.length > 80) S.ledger.pop(); }
  if (d < 0 && /^Покупка|^Мебель|^Тюнинг|^Ремонт|^Покраска/.test(why) && repLvl() >= 2 && -d >= 50) { const back = Math.round(-d * .04 * (repLvl() - 1)); if (back > 0) { S.money += back; lastMoney += back; logEntry(back, 'Скидка за репутацию'); } } }
function updLedger() {
  const d = S.money - lastMoney; if (!d) return; lastMoney = S.money;
  const why = ledgerTag || (d < 0 && menuOpen ? 'Покупка · ' + lastMenuTitle : performance.now() - lastMsgT < 1500 ? lastMsg : d > 0 ? 'Доход' : 'Расход'); ledgerTag = '';
  logEntry(d, why);
}
// ---------- ReputationSystem ----------
const REP_T = ['Новичок', 'Свой пацан', 'Уважаемый', 'Авторитет', 'Легенда района', 'Король Кривозаводска'];
function repLvl() { return Math.min(REP_T.length - 1, Math.floor(Math.max(0, S.rep) / 150)); }
function addRep(n, why) { const l0 = repLvl(); S.rep = clamp(S.rep + n, -300, 2000); if (repLvl() > l0) { toast(`⭐ Репутация: <b>${REP_T[repLvl()]}</b><br><small>скидки в магазинах ${(repLvl() - 1) * 4}%</small>`, 'ach', 3000); ach('rep' + repLvl()); } }
let repWatch = { story: S.story, kills: (S.stats || {}).kills || 0, robs: (S.stats || {}).robs || 0, t: 0 };
function updRep(dt) {
  if ((repWatch.t += dt) < 1) return; repWatch.t = 0;
  if (S.story > repWatch.story) { addRep(40 * (S.story - repWatch.story), 'story'); repWatch.story = S.story; }
  const k = S.stats.kills || 0; if (k > repWatch.kills) { addRep(-3 * (k - repWatch.kills)); repWatch.kills = k; }
  const r = S.stats.robs || 0; if (r > repWatch.robs) { addRep(-6 * (r - repWatch.robs)); repWatch.robs = r; }
  const e = S.ledger[0]; if (e && !e.rep && e.d > 0 && /смен|заказ|достав|Курьер|Работ|работ|зарплат|чаевые|пассаж/i.test(e.why)) { e.rep = 1; addRep(5); }
  // districts visited
  if (typeof regName !== 'undefined' && regName && !S.visited[regName]) { S.visited[regName] = 1; addRep(3); if (Object.keys(S.visited).length >= 10) ach('explorer'); }
  if (S.money >= 1000000) ach('millionaire');
}
// ---------- InventorySystem ----------
const ITEMS = {
  shawarma: ['🌯', 'Шаурма', 'Тёплая, сочная. +40 HP', 250, u => heal(40)], water: ['💧', 'Вода', '+10 HP, бодрит', 60, u => heal(10)],
  choco: ['🍫', 'Шоколадка', '+15 HP', 90, u => heal(15)], energy: ['⚡', 'Энергетик «Мел-Бык»', '+35 HP', 150, u => heal(35)],
  milk: ['🥛', 'Молоко', '+12 HP', 80, u => heal(12)], bread: ['🍞', 'Батон', '+18 HP', 55, u => heal(18)],
  medkit: ['🩹', 'Аптечка', '+70 HP', 900, u => heal(70)], beer: ['🍺', 'Пиво', '+5 HP, немного пьяный', 120, u => { heal(5); if (typeof drunkT !== 'undefined') drunkT = Math.max(drunkT || 0, 20); }],
  flowers: ['💐', 'Букет', 'Подарить прохожему: +10 репутации', 700, u => { addRep(10); toast('💐 Подарил букет — люди оценили', 'good', 1600); }],
  lottery: ['🎟', 'Лотерейка', 'Стереть и проверить удачу', 100, u => { const w = Math.random() < .12 ? irand(500, 5000) : 0; if (w) { money(w, 'Выигрыш в лотерею'); toast(`🎟 ВЫИГРЫШ! <b>+${fmt(w)} ₽</b>`, 'good', 2200); } else toast('🎟 Пусто. «Повезёт в следующий раз»', '', 1500); }],
  doc: ['📄', 'Справка «Негоден»', 'ТЦК не приезжает, пока она действует', 0, null], keys: ['🔑', 'Ключи', 'От твоих квартир и машин', 0, null],
};
const INV_CAP = 24, invCount = () => Object.entries(S.inv).reduce((a, [k, v]) => a + (ITEMS[k] && ITEMS[k][4] ? v : 0), 0);
function heal(n) { S.hp = Math.min(100, S.hp + n); updHud(); sfx('click'); }
function invAdd(id, n = 1) { if (ITEMS[id][4] && invCount() + n > INV_CAP) { toast('🎒 Рюкзак полный (24 вещи)', 'bad', 1400); return false; } S.inv[id] = (S.inv[id] || 0) + n; return true; }
function invUse(id) { if (!S.inv[id] || !ITEMS[id][4]) return; S.inv[id]--; if (!S.inv[id]) delete S.inv[id]; ITEMS[id][4](); save(); }
const SHELF = { store: ['water', 'bread', 'milk', 'choco', 'beer', 'lottery'], food: ['shawarma', 'water', 'energy'], bakery: ['bread', 'choco', 'milk'], pharm: ['medkit', 'water'], cafe: ['shawarma', 'energy'], flowers: ['flowers'], sushi: ['water'], tech: ['energy'] };
function shelfMenu(kind) {
  const list = SHELF[kind].map(id => { const [ic, nm, ds, pr] = ITEMS[id]; return [`${ic} ${nm} <small style="opacity:.7">· ${ds}</small>`, `${fmt(pr)} ₽ · в рюкзаке ${S.inv[id] || 0}`, () => { if (S.money < pr) return 'Не хватает денег'; if (!invAdd(id)) return 'keep'; money(-pr, `Покупка: ${nm}`); sfx('cash'); shelfMenu(kind); return 'keep'; }]; });
  list.push(['Готово', `рюкзак ${invCount()}/${INV_CAP}`, () => { }]);
  showMenu('🛒 Полка магазина', 'Купить с собой — в рюкзак (телефон → Рюкзак)', list);
}
{ const _ar = addRobSpots; addRobSpots = function (spots, d, kind, X, Z, W, D, npcs) { _ar.apply(this, arguments); if (kind === 'shop' && SHELF[d.shop]) spots.push({ x: X - 3, z: Z + 1, label: 'ПОЛКА', icon: '🛒', fn: () => shelfMenu(d.shop) }); }; }
// ---------- SaveSystem: slots, backup, export/import ----------
function saveSlot(n) { save(); try { localStorage.setItem('gm2slot' + n, localStorage.getItem('gm2save')); localStorage.setItem('gm2slot' + n + 'meta', JSON.stringify({ d: Date.now(), money: S.money, story: S.story, day: S.day })); toast(`💾 Сохранено в слот ${n}`, 'good', 1400); } catch (e) { toast('Не удалось сохранить: память браузера заполнена', 'bad', 2400); } }
function loadSlot(n) { const s = localStorage.getItem('gm2slot' + n); if (!s) return toast('Слот пустой', 'bad', 1200); try { JSON.parse(s); } catch (e) { return toast('Слот повреждён — загрузка отменена', 'bad', 2000); }
  localStorage.setItem('gm2save_bak', localStorage.getItem('gm2save') || ''); localStorage.setItem('gm2save', s); (window.PG_RELOAD || (() => location.reload()))(); }
function slotMeta(n) { try { return JSON.parse(localStorage.getItem('gm2slot' + n + 'meta') || 'null'); } catch (e) { return null; } }
function exportSave() { save(); const blob = new Blob([localStorage.getItem('gm2save')], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'GrandMellstroy2-save.json'; a.click(); }
function importSave() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files[0]; if (!f) return; f.text().then(t => { try { const o = JSON.parse(t); if (typeof o.money !== 'number') throw 0; localStorage.setItem('gm2save_bak', localStorage.getItem('gm2save') || ''); localStorage.setItem('gm2save', t); (window.PG_RELOAD || (() => location.reload()))(); } catch (e) { toast('Это не сохранение Grand Mellstroy 2', 'bad', 2000); } }); }; i.click(); }
function restoreBackup() { const b = localStorage.getItem('gm2save_bak'); if (!b) return toast('Резервной копии нет', 'bad', 1400); localStorage.setItem('gm2save', b); (window.PG_RELOAD || (() => location.reload()))(); }
function newProfile() { if (!confirm('Начать новую игру? Текущий прогресс уйдёт в резервную копию.')) return; if (!confirm('Точно? Деньги, машины и квартиры обнулятся.')) return; localStorage.setItem('gm2save_bak', localStorage.getItem('gm2save') || ''); localStorage.removeItem('gm2save'); (window.PG_RELOAD || (() => location.reload()))(); }
// ---------- PhoneSystem ----------
const phCss = document.createElement('style'); phCss.textContent = `
#phone{position:fixed;right:14px;bottom:14px;width:min(330px,calc(100vw - 28px));height:min(560px,calc(100vh - 28px));z-index:70;background:#0d1117;border-radius:30px;border:3px solid #2b3240;box-shadow:0 20px 60px rgba(0,0,0,.6);color:#fff;font:14px Rubik,sans-serif;display:flex;flex-direction:column;overflow:hidden;transform:translateY(115%) rotate(4deg);transition:transform .35s cubic-bezier(.2,.9,.3,1.1);pointer-events:auto}
#phone.on{transform:none}#phone .phbar{display:flex;justify-content:space-between;padding:10px 18px 4px;font-size:12px;opacity:.8}
#phone .phs{flex:1;overflow-y:auto;padding:8px 14px 14px;background:linear-gradient(160deg,#1a2233,#0d1117 60%)}#phone .phg{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 8px;padding-top:12px}
#phone .pha{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:11px;background:none;border:0;color:#fff;font-family:inherit}#phone .pha i{font-style:normal;width:52px;height:52px;border-radius:15px;display:flex;align-items:center;justify-content:center;font-size:27px;box-shadow:0 4px 12px rgba(0,0,0,.35)}
#phone h4{margin:4px 0 10px;font-size:18px}#phone .phr{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;background:rgba(255,255,255,.06);border-radius:12px;margin-bottom:7px}
#phone .phr small{opacity:.65;display:block}#phone button.phb{background:#2f81f7;color:#fff;border:0;border-radius:10px;padding:7px 11px;font:600 13px Rubik,sans-serif}#phone button.phb.r{background:#da3633}#phone button.phb.g{background:#238636}#phone button.phb.n{background:#30363d}
#phone .phhome{height:44px;display:flex;align-items:center;justify-content:center;border-top:1px solid #222a36}#phone .phhome span{width:110px;height:5px;border-radius:3px;background:#8b949e}
#phone .phbig{font-size:30px;font-weight:800}#phBtn{position:fixed;z-index:30;right:12px;top:calc(env(safe-area-inset-top) + 150px);width:46px;height:46px;border-radius:14px;border:1px solid rgba(255,255,255,.25);background:rgba(10,14,24,.65);font-size:24px;color:#fff}
#photoUI{position:fixed;inset:auto 0 14px 0;z-index:75;display:none;justify-content:center;gap:8px;flex-wrap:wrap}#photoUI button{background:rgba(10,14,24,.8);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:12px;padding:9px 12px;font:600 14px Rubik,sans-serif}
body.photo #hud,body.photo #ctrl,body.photo #carpad,body.photo #speedo,body.photo #toasts,body.photo #mtitle,body.photo #chat,body.photo #live,body.photo #mission,body.photo #bAct,body.photo #phBtn,body.photo #mini,body.photo #labels{display:none!important}`;
document.head.appendChild(phCss);
const phEl = document.createElement('div'); phEl.id = 'phone'; phEl.innerHTML = '<div class="phbar"><b id="phClock">12:00</b><span>📶 MellNet 5G 🔋</span></div><div class="phs" id="phScr"></div><div class="phhome"><span></span></div>'; document.body.appendChild(phEl);
const phBtn = document.createElement('button'); phBtn.id = 'phBtn'; phBtn.textContent = '📱'; document.body.appendChild(phBtn);
const phScr = phEl.querySelector('#phScr'); let phOpen = false;
phEl.querySelector('.phhome').onclick = () => phApp ? phHome() : phClose(); phBtn.onclick = () => phOpen ? phClose() : phOpenF();
addEventListener('keydown', e => { if (e.code === 'KeyN' && playing && !menuOpen) phOpen ? phClose() : phOpenF(); });
let phApp = null;
function phOpenF() { if (!playing || CS.on) return; if (menuOpen) closeMenu(); phOpen = true; paused = true; phEl.classList.add('on'); phHome(); sfx('click'); if (document.pointerLockElement) document.exitPointerLock(); }
function phClose() { phOpen = false; paused = false; phEl.classList.remove('on'); phApp = null; }
const APPS = [['bank', '🏦', 'Банк', '#1f6feb'], ['msg', '💬', 'Сообщения', '#238636'], ['map', '🗺', 'GPS', '#0e7c86'], ['work', '💼', 'Работа', '#9e6a03'],
  ['garage', '🚗', 'Гараж', '#8957e5'], ['home', '🏠', 'Жильё', '#bf4b8a'], ['inv', '🎒', 'Рюкзак', '#6e7681'], ['rep', '⭐', 'Репутация', '#d29922'],
  ['radio', '📻', 'Радио', '#da3633'], ['photo', '📸', 'Фото', '#3fb950'], ['saves', '💾', 'Сохранения', '#1f6feb'], ['set', '⚙️', 'Настройки', '#30363d']];
function phHome() { phApp = null; phScr.innerHTML = `<div style="text-align:center;margin-top:6px"><div class="phbig">${fmt(S.money)} ₽</div><small style="opacity:.7">День ${S.day + 1} · ${REP_T[repLvl()]}</small></div><div class="phg">${APPS.map(a => `<button class="pha" data-a="${a[0]}"><i style="background:${a[3]}">${a[1]}</i>${a[2]}</button>`).join('')}</div>`;
  phScr.querySelectorAll('.pha').forEach(b => b.onclick = () => { sfx('click'); openApp(b.dataset.a); }); }
const H = (t, body) => { phScr.innerHTML = `<h4>${t}</h4>` + body; };
const btn = (txt, cls, fn) => { const id = 'pb' + Math.random().toString(36).slice(2, 8); setTimeout(() => { const e = document.getElementById(id); if (e) e.onclick = (ev) => { ev.stopPropagation(); sfx('click'); fn(); }; }); return `<button class="phb ${cls || ''}" id="${id}">${txt}</button>`; };
function openApp(a) {
  phApp = a;
  if (a === 'bank') { const inc = S.ledger.filter(e => e.d > 0).reduce((s, e) => s + e.d, 0), exp = -S.ledger.filter(e => e.d < 0).reduce((s, e) => s + e.d, 0);
    H('🏦 Мел-Банк', `<div class="phr"><div><small>Баланс</small><span class="phbig">${fmt(S.money)} ₽</span></div></div><div class="phr"><div><small>Доходы (последние)</small><b style="color:#3fb950">+${fmt(inc)} ₽</b></div><div><small>Расходы</small><b style="color:#f85149">−${fmt(exp)} ₽</b></div></div>`
      + (S.ledger.length ? S.ledger.slice(0, 40).map(e => `<div class="phr"><div>${e.why}<small>день ${e.day + 1}</small></div><b style="color:${e.d > 0 ? '#3fb950' : '#f85149'};white-space:nowrap">${e.d > 0 ? '+' : '−'}${fmt(Math.abs(e.d))} ₽</b></div>`).join('') : '<small>Операций пока нет</small>')); }
  else if (a === 'msg') H('💬 Сообщения', MSGS.length ? MSGS.slice(0, 40).map(m => `<div class="phr"><div>${m.txt}<small>день ${m.day + 1}</small></div></div>`).join('') : '<small>Пока тихо</small>');
  else if (a === 'map') { phClose(); openBigMap(); }
  else if (a === 'work') { phClose(); jobButton(); }
  else if (a === 'rep') H('⭐ Репутация', `<div class="phr"><div><small>Уровень</small><b>${REP_T[repLvl()]}</b></div><b>${S.rep} очк.</b></div><div class="phr" style="display:block"><div style="height:10px;border-radius:6px;background:#30363d;overflow:hidden"><div style="height:100%;width:${(Math.max(0, S.rep) % 150) / 1.5}%;background:#d29922"></div></div><small>до следующего уровня ${150 - Math.max(0, S.rep) % 150}</small></div>
    <div class="phr"><div>Скидка в магазинах<small>с уровня «Уважаемый»</small></div><b>${Math.max(0, (repLvl() - 1) * 4)}%</b></div><small style="opacity:.7">Растёт: сюжет, смены на работе, новые районы, букеты. Падает: убийства и ограбления.</small>`);
  else if (a === 'inv') { const ids = Object.keys(S.inv).filter(k => ITEMS[k] && S.inv[k] > 0);
    H(`🎒 Рюкзак ${invCount()}/${INV_CAP}`, ids.length ? ids.map(id => { const [ic, nm, ds] = ITEMS[id]; return `<div class="phr"><div>${ic} ${nm} ×${S.inv[id]}<small>${ds}</small></div><div>${ITEMS[id][4] ? btn('Исп.', 'g', () => { invUse(id); openApp('inv'); }) : ''} ${ITEMS[id][4] ? btn('✕', 'n', () => { S.inv[id]--; if (!S.inv[id]) delete S.inv[id]; openApp('inv'); }) : ''}</div></div>`; }).join('') : '<small>Пусто. Купи что-нибудь на полке в магазине (кнопка «ПОЛКА»).</small>'); }
  else if (a === 'saves') H('💾 Сохранения', `<div class="phr"><div>Автосохранение<small>каждые несколько секунд</small></div>${btn('Сейчас', 'g', () => { save(); toast('Сохранено', 'good', 1000); })}</div>`
      + [1, 2, 3].map(n => { const m = slotMeta(n); return `<div class="phr"><div>Слот ${n}<small>${m ? `${new Date(m.d).toLocaleString()} · ${fmt(m.money)} ₽ · глава ${m.story + 1}` : 'пусто'}</small></div><div>${btn('Сохр.', '', () => { saveSlot(n); openApp('saves'); })} ${m ? btn('Загр.', 'g', () => { if (confirm('Загрузить слот ' + n + '? Текущая игра уйдёт в резервную копию.')) loadSlot(n); }) : ''}</div></div>`; }).join('')
      + `<div class="phr"><div>Файл сохранения<small>перенести на другое устройство</small></div><div>${btn('Экспорт', 'n', exportSave)} ${btn('Импорт', 'n', importSave)}</div></div><div class="phr"><div>Резервная копия<small>до последней загрузки</small></div>${btn('Вернуть', 'n', restoreBackup)}</div><div class="phr"><div>Новая игра<small>с подтверждением</small></div>${btn('Сброс', 'r', newProfile)}</div>`);
  else if (a === 'set') { phClose(); openPause(); }
  else if (a === 'photo') { phClose(); photoStart(); }
  else if (APPHOOK[a]) APPHOOK[a]();
}
const APPHOOK = {}; // filled by the property / garage / radio module
setInterval(() => { const h = Math.floor(TOD.t * 24), m = Math.floor((TOD.t * 24 % 1) * 60); const e = document.getElementById('phClock'); if (e) e.textContent = `${h}:${String(m).padStart(2, '0')}`; }, 1000);
// ---------- photo mode ----------
const PH = { on: false, yaw: 0, pitch: .25, dist: 6, fov: 55, f: 0, dragX: 0, dragY: 0, drag: false };
const FILTERS = [['Без фильтра', ''], ['Ч/Б', 'grayscale(1) contrast(1.15)'], ['Сепия', 'sepia(.85) contrast(1.05)'], ['Винтаж', 'sepia(.35) saturate(1.4) contrast(1.15) brightness(.95)'], ['Холод', 'saturate(.8) hue-rotate(-12deg) brightness(1.05)'], ['Нуар', 'grayscale(1) contrast(1.6) brightness(.85)']];
const phUI = document.createElement('div'); phUI.id = 'photoUI'; document.body.appendChild(phUI);
function photoStart() {
  PH.on = true; paused = true; PH.yaw = camYaw + Math.PI; PH.fov0 = camera.fov; document.body.classList.add('photo'); phUI.style.display = 'flex';
  phUI.innerHTML = ''; const b = (t, f) => { const e = document.createElement('button'); e.textContent = t; e.onclick = f; phUI.appendChild(e); return e; };
  b('➖', () => PH.dist = Math.min(30, PH.dist * 1.25)); b('➕', () => PH.dist = Math.max(1.6, PH.dist / 1.25)); b('🔭 FOV', () => { PH.fov = PH.fov >= 90 ? 25 : PH.fov + 13; });
  const fb = b('🎨 ' + FILTERS[0][0], () => { PH.f = (PH.f + 1) % FILTERS.length; renderer.domElement.style.filter = FILTERS[PH.f][1]; fb.textContent = '🎨 ' + T(FILTERS[PH.f][0]); });
  b('📸 Снимок', photoShot); b('✖ Выйти', photoEnd);
}
function photoEnd() { PH.on = false; paused = false; window.__camO = null; camera.fov = PH.fov0 || camera.fov; camera.updateProjectionMatrix(); renderer.domElement.style.filter = ''; document.body.classList.remove('photo'); phUI.style.display = 'none'; ach('photo'); }
function photoShot() {
  const c = renderer.domElement, out = document.createElement('canvas'); out.width = c.width; out.height = c.height; const g = out.getContext('2d');
  renderFrame(0); g.filter = FILTERS[PH.f][1] || 'none'; g.drawImage(c, 0, 0); g.filter = 'none'; g.font = `700 ${Math.round(c.height / 28)}px Rubik,sans-serif`; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('GRAND MELLSTROY 2', c.width * .03, c.height * .95);
  out.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'mellstroy-' + Date.now() + '.png'; a.click(); }, 'image/png'); sfx('cash'); toast('📸 Снимок сохранён', 'good', 1200);
}
const phTouch = { id: null, x: 0, y: 0 };
addEventListener('pointerdown', e => { if (!PH.on || e.target.closest('#photoUI')) return; phTouch.id = e.pointerId; phTouch.x = e.clientX; phTouch.y = e.clientY; });
addEventListener('pointermove', e => { if (!PH.on || phTouch.id !== e.pointerId) return; PH.yaw -= (e.clientX - phTouch.x) * .006; PH.pitch = clamp(PH.pitch + (e.clientY - phTouch.y) * .004, -.2, 1.4); phTouch.x = e.clientX; phTouch.y = e.clientY; });
addEventListener('pointerup', e => { if (phTouch.id === e.pointerId) phTouch.id = null; });
addEventListener('wheel', e => { if (PH.on) PH.dist = clamp(PH.dist * (e.deltaY > 0 ? 1.12 : .89), 1.6, 30); });
function updPhoto() {
  if (!PH.on) return; const o = P.car || P, cy = (o.y || 0) + 1.2, d = PH.dist;
  window.__camO = [o.x + Math.sin(PH.yaw) * Math.cos(PH.pitch) * d, cy + Math.sin(PH.pitch) * d, o.z + Math.cos(PH.yaw) * Math.cos(PH.pitch) * d, o.x, cy, o.z];
  if (camera.fov !== PH.fov) { camera.fov = PH.fov; camera.updateProjectionMatrix(); }
}
// ---------- achievements of the life update ----------
Object.assign(ACH, { firstFlat: ['🏠', 'Своя хата', 'Купить или снять квартиру'], ownCar: ['🔑', 'Автовладелец', 'Купить машину в гараж'], collector: ['🏎', 'Коллекционер', '5 машин в гараже'],
  tuner: ['🔧', 'Тюнингист', 'Прокачать машину в автосервисе'], rep2: ['⭐', 'Уважаемый', 'Репутация «Уважаемый»'], rep4: ['🌟', 'Легенда района', 'Репутация «Легенда района»'],
  explorer: ['🧭', 'Турист', 'Побывать в 10 районах'], millionaire: ['💎', 'Мельонер', 'Накопить 1 000 000 ₽'], photo: ['📸', 'Фотограф', 'Сделать фото в фоторежиме'], radio: ['📻', 'Меломан', 'Включить радио в машине'], sleep: ['😴', 'Выспался', 'Поспать в своей квартире'] });
function updLifeV12(dt) { updLedger(); updRep(dt); if (phOpen && phApp === 'bank' && Math.random() < dt) openApp('bank'); }
{ const _rf = renderFrame; renderFrame = function () { updPhoto(); return _rf.apply(this, arguments); }; }
