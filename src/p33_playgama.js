/* =================== Playgama build (only active when index_playgama.html sets window.PG_BUILD) ===================
   Bridge storage instead of localStorage (via an in-memory mirror loaded at startup), Bridge language,
   pause/audio state, interstitial ads at natural pauses, game_ready, recorded sound files instead of code-made
   sounds where we have them, and content the catalog does not allow switched off (dismemberment, ТЦК, radio). */
const PG = !!window.PG_BUILD;
if (PG) {
  const B = window.bridge;
  // recorded CC0 sounds (Kenney, Zuujis) replace the code-made ones
  const PGS = { punch: 'punch.ogg', thud: 'thud.ogg', crash: 'crash.ogg', metal: 'metal.ogg', glass: 'glass.ogg', door: 'door.ogg', bat: 'bat.ogg', snowhit: 'snowhit.ogg', click: 'click.ogg', cash: 'cash.ogg', ring: 'ring.ogg', pickup: 'pickup.ogg', slash: 'slash.ogg', donate: 'cash.ogg',
    pistol: 'shot.mp3', revolver: 'shot.mp3', smg: 'shot.mp3', ak: 'shot.mp3', uzi: 'shot.mp3', shotgun: 'enemy-shot.mp3', sniper: 'enemy-shot.mp3', rpg: 'missile.mp3', boom: 'explosion-1.mp3', pop: 'pop.mp3', win: 'level-clear.mp3', star: 'power-up.mp3', hit: 'hit.mp3', crack: 'shatter.mp3', crunch: 'crash.ogg' };
  for (const f of new Set(Object.values(PGS))) setTimeout(() => AC && loadSnd('snd/pg/' + f), 0);
  { const _s = sfx; sfx = function (name, v = 1) { const f = PGS[name]; if (f && AC) { loadSnd('snd/pg/' + f); playSnd('snd/pg/' + f, Math.min(1, v) * .8); return; } return _s.apply(this, arguments); }; }
  // content the catalog does not allow
  detachLimb = () => false; goreBurst = () => {}; screenBlood = () => {}; updTCK = () => {}; startTCK = () => false;
  { const gs = SHOPK.find(k => k.gun && k.gun.stock && k.gun.stock.includes('saw')); if (gs) gs.gun.stock = gs.gun.stock.filter(w => w !== 'saw'); }
  STATIONS.length = 0; radBtn.remove(); { const i = APPS.findIndex(a => a[0] === 'radio'); if (i >= 0) APPS.splice(i, 1); }
  // pause and audio state from the platform
  let pgPaused = false, pgMuted = !B.platform.isAudioEnabled, adOn = false;
  const applyAudio = () => { if (!AC) return; (pgMuted || pgPaused || adOn) ? AC.suspend() : AC.resume(); music.muted = pgMuted || pgPaused || adOn; };
  B.platform.on(B.EVENT_NAME.PAUSE_STATE_CHANGED, p => { pgPaused = p; if (p && playing) paused = true; else if (!p && !menuOpen && !phOpen && !PH.on) paused = false; applyAudio(); });
  B.platform.on(B.EVENT_NAME.AUDIO_STATE_CHANGED, on => { pgMuted = !on; applyAudio(); });
  B.advertisement.on(B.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, st => { if (st === 'opened') { adOn = true; paused = true; } else if (st === 'closed' || st === 'failed') { adOn = false; if (!menuOpen && !phOpen) paused = false; } applyAudio(); });
  setInterval(applyAudio, 1000);
  // interstitials at natural pauses: pause menu, after a story chapter, after death
  const ad = (p) => { try { B.advertisement.showInterstitial(p); } catch (e) {} };
  { const _op = openPause; openPause = function () { const r = _op.apply(this, arguments); ad('pause'); return r; }; }
  { const _d = die; die = function () { const r = _d.apply(this, arguments); setTimeout(() => ad('death'), 1500); return r; }; }
  { let st = S.story; setInterval(() => { if (S.story > st) { st = S.story; setTimeout(() => ad('mission'), 2500); } }, 2000); }
  // Esc belongs to the browser on Playgama
  addEventListener('keydown', e => { if (e.code === 'Escape') e.stopImmediatePropagation(); }, true);
}
if (PG) {
  { const _sp = setProg; setProg = function (k) { try { window.bridge.setGameLoadingProgress(Math.round(Math.min(1, k) * 100)); } catch (e) {} return _sp.apply(this, arguments); }; }
  { const _r = ready; ready = function () { const was = readyDone; const r = _r.apply(this, arguments); if (!was) requestAnimationFrame(() => requestAnimationFrame(() => { try { window.bridge.platform.sendMessage('game_ready'); } catch (e) {} })); return r; }; }
  { const _si = settingsItems; settingsItems = function () { return _si.apply(this, arguments).filter(i => i[0] !== 'lang'); }; }
  langBtn.remove();
}
