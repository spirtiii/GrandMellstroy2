
/* =================== STORY RUNTIME: waits, conditions, cutscenes =================== */
const RT = { waits: [], conds: [], run: null };
class Abort { constructor(why) { this.why = why; } }
function chk() { if (RT.run && RT.run.tok.dead) throw new Abort(RT.run.tok.why); }
function wait(sec) { if (CS.skip) return Promise.resolve().then(chk); return new Promise(res => RT.waits.push({ t: GT.t + sec, res })).then(chk); }
function until(cond, every = 0) { const tok = RT.run && RT.run.tok; return new Promise((res, rej) => RT.conds.push({ cond, res, rej, tok })).then(chk); }
function storyTick() {
  for (let i = RT.waits.length - 1; i >= 0; i--) if (RT.waits[i].t <= GT.t || CS.skip) { const w = RT.waits[i]; RT.waits.splice(i, 1); w.res(); }
  for (let i = RT.conds.length - 1; i >= 0; i--) { const c = RT.conds[i]; if (c.tok && c.tok.dead) { RT.conds.splice(i, 1); c.rej(new Abort(c.tok.why)); continue; } let ok = false; try { ok = c.cond(); } catch (e) { ok = false; } if (ok) { RT.conds.splice(i, 1); c.res(); } }
}

/* ---------- cutscene director ---------- */
const CS = { on: false, skip: false, cam: null, actors: [], look: V3(), pos: V3() };
const subEl = $('#sub'), lbEl = $('#lb');
async function csStart() {
  CS.on = true; CS.skip = false; input.fire = false; input.mx = input.mz = 0;
  document.body.classList.add('cine'); if (job.on) endJob();
  CS.pos.copy(camera.position); const d = V3(); camera.getWorldDirection(d); CS.look.copy(camera.position).addScaledVector(d, 10);
  CS.lastCamT = GT.t; CS.speaker = null;
  $('#fade').style.opacity = 1; await wait(.35);
  csClearArea(); $('#fade').style.opacity = 0;
}
// keep the set clean: random passers-by and traffic leave the scene
function csClearArea() {
  for (const c of chars.slice()) if (c.kind === 'ped' && !c.keep && !c.job && c.state !== 'actor' && Math.hypot(c.x - P.x, c.z - P.z) < 22) removeChar(c);
  for (const c of cars.slice()) if (!c.keep && !c.owned && c !== P.car && !c.roadblock && c.driver === 'npc' && Math.hypot(c.x - P.x, c.z - P.z) < 38) removeCar(c);
}
async function csEnd(keepActors = false) {
  if (!CS.skip) { $('#fade').style.opacity = .85; setTimeout(() => { $('#fade').style.opacity = 0; }, 260); }
  subEl.classList.remove('on'); document.body.classList.remove('cine'); CS.on = false; CS.cam = null; CS.skip = false; csLight.intensity = 0;
  if (!keepActors) clearActors();
  P.h.anim.mode = 'idle'; camYaw = P.car ? P.car.yaw : P.yaw; camPitch = .26; camDist = 0; camSnap = true;
}
$('#skip').addEventListener('pointerdown', e => { e.stopPropagation(); if (CS.on) { CS.skip = true; sfx('click'); } });
function cam(px, py, pz, lx, ly, lz, dur = 0) { CS.lastCamT = GT.t; CS.cam = { p0: CS.pos.clone(), p1: V3(px, py, pz), l0: CS.look.clone(), l1: V3(lx, ly, lz), t0: GT.t, dur: CS.skip ? 0 : dur }; return dur && !CS.skip ? wait(dur) : Promise.resolve(); }
function camAt(a, dist = 3.2, h = 1.7, ang = 0, lookH = 1.55, dur = 0) { const yaw = a.yaw + ang; return cam(a.x + Math.sin(yaw) * dist, (a.y || 0) + h, a.z + Math.cos(yaw) * dist, a.x, (a.y || 0) + lookH, a.z, dur); }
function camTwo(a, b, side = 1, dist = 4.5, dur = 0) { const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; return cam(mx - dz / L * dist * side, 1.9, mz + dx / L * dist * side, mx, 1.4, mz, dur); }
const _csP = V3();
const csLight = new THREE.PointLight(0xfff0dd, 0, 14, 1.2); scene.add(csLight);
function updCutCam() {
  const c = CS.cam; csLight.intensity = CS.on ? 1.5 + TOD.night * 4 : 0; if (!c) return false;
  const k = c.dur ? smooth(clamp((GT.t - c.t0) / c.dur, 0, 1)) : 1;
  CS.pos.lerpVectors(c.p0, c.p1, k); CS.look.lerpVectors(c.l0, c.l1, k);
  // camera collision: never end up inside a wall or behind one
  _csP.copy(CS.pos);
  for (let t = 1; t > .15; t -= .08) { _csP.lerpVectors(CS.look, CS.pos, t); if (!camBlocked(_csP.x, _csP.z, _csP.y) && (t < .3 || los(CS.look.x, CS.look.z, _csP.x, _csP.z, Math.min(_csP.y, CS.look.y)))) break; }
  camera.position.copy(_csP); camera.lookAt(CS.look); csLight.position.copy(CS.pos).lerp(CS.look, .25); csLight.position.y += .6; return true;
}
// say(): subtitles with speaker, emotion and typewriter
const MOODS = { sad: '😢', happy: '😄', angry: '😠', laugh: '🤣', shock: '😱', love: '🥺', evil: '😈', drunk: '🥴', cool: '😎', '': '' };
let sayRes = null;
subEl.addEventListener('pointerdown', e => { e.stopPropagation(); if (sayRes) { const r = sayRes; sayRes = null; r(); } });
const SPK = () => ({ [N.g]: ['grandma'], [N.a]: ['ashot', 'ashotHurt'], [N.s]: ['sanya'], [N.v]: ['valera'], [N.d]: ['director'], [N.k]: ['masha'], [N.p]: ['petrov'], [N.o]: ['palych'] });
function speakerOf(who) {
  if (who.includes('по телефону') || who.includes('(')) return null;
  if (who === N.m) return P.car ? null : PA;
  const keys = SPK()[who]; if (!keys) return null;
  let best = null, bd = 30; for (const a of CS.actors) if (keys.includes(a.look)) { const d = Math.hypot(a.x - P.x, a.z - P.z); if (d < bd) { bd = d; best = a; } }
  return best;
}
const CALM = ['idle', 'talk', 'phone', 'sitb'];
async function say(who, text, mood = '', col = '#ffd54a', dur) {
  if (CS.skip) return chk();
  const sp = CS.on ? speakerOf(who) : null, prevMode = sp ? sp.mode : null;
  if (sp && CALM.includes(sp.mode) && !sp.tgt && sp.mode !== 'phone' && sp.mode !== 'sitb') { sp.mode = 'talk'; if (sp === PA) P.h.anim.mode = 'talk'; }
  // auto over-the-shoulder shot when the director has held one static shot for a while
  if (sp && CS.on && CS.speaker !== sp && GT.t - CS.lastCamT > 3.5 && (!CS.cam || !CS.cam.dur || GT.t - CS.cam.t0 > CS.cam.dur)) {
    let li = null, ld = 7; for (const a of [PA, ...CS.actors]) if (a !== sp) { const d = Math.hypot(a.x - sp.x, a.z - sp.z); if (d < ld && d > .5) { ld = d; li = a; } }
    if (li) { const dx = sp.x - li.x, dz = sp.z - li.z, L = Math.hypot(dx, dz), side = CS.alt = -(CS.alt || 1); const bx = li.x - dx / L * 1.6 + (-dz / L) * .7 * side, bz = li.z - dz / L * 1.6 + (dx / L) * .7 * side; cam(bx, (li.y || 0) + 1.75, bz, sp.x, (sp.y || 0) + 1.5, sp.z, .9); CS.lastCamT = GT.t - 2; }
  }
  CS.speaker = sp;
  subEl.innerHTML = `<b style="color:${col}">${who}</b><span class="m">${MOODS[mood] || ''}</span><p></p><i>▶</i>`; subEl.classList.add('on');
  const p = subEl.querySelector('p'); let n = 0;
  const tw = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n >= text.length) clearInterval(tw); }, 22);
  const T = dur ?? clamp(1.4 + text.length * .055, 2.2, 7);
  await Promise.race([wait(T), new Promise(r => sayRes = r)]);
  clearInterval(tw); sayRes = null;
  if (sp && sp.mode === 'talk' && prevMode !== 'talk') { sp.mode = prevMode; if (sp === PA) P.h.anim.mode = prevMode; }
  chk();
}
/* ---------- actors ---------- */
const LOOKS = {
  grandma: { skin: 0xf1c8a8, hair: 0xd8d8d8, shirt: 0x6a4c93, pants: 0x4a3a5a, hat: 'none', scarf: true, scarfCol: 0xc62828, coat: true, winter: true, shoe: 0x3e2723 },
  ashot: { skin: 0xd9a47a, hair: 0x1b1b1b, shirt: 0xf5f5f5, pants: 0x37474f, apron: true, mustache: 0x1b1b1b, hat: 'none', winter: false },
  ashotHurt: { skin: 0xd9a47a, hair: 0x1b1b1b, shirt: 0x546e7a, pants: 0x37474f, mustache: 0x1b1b1b, bandage: true, hat: 'none', winter: false },
  sanya: { skin: 0xf0c9a0, hair: 0xb0884f, shirt: 0x6a1b9a, pants: 0x311b92, glasses: true, hat: 'none', winter: false, shoe: 0x111111 },
  valera: { skin: 0xf2b8a0, hair: 0xffffff, shirt: 0xc62828, pants: 0xc62828, beard: 0xf5f5f5, santa: true, winter: false, shoe: 0x111111, bag: true },
  director: { skin: 0xf5d0b0, hair: 0x8d4b2a, shirt: 0x00796b, pants: 0x263238, scarf: true, coat: true, hat: 'beanie', winter: true },
  masha: { skin: 0xffdbac, hair: 0xf9a825, shirt: 0xec407a, pants: 0x5c6bc0, kid: true, hat: 'beanie', scarf: true, winter: true },
  kid: { kid: true, winter: true },
  petrov: { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, mustache: 0x4e342e, shoe: 0x111111, winter: false },
  palych: { skin: 0xe0b090, hair: 0x9e9e9e, shirt: 0x33691e, pants: 0x3e2723, beard: 0x9e9e9e, hat: 'ushanka', winter: false },
  thug: { shirt: 0x111111, pants: 0x111111, hat: 'beanie', winter: false },
};
function actor(look, x, z, yaw = 0) { const h = makeHuman(LOOKS[look] || look); const a = { h, x, z, y: groundY(x, z), yaw, mode: 'idle', speed: 0, tgt: null, look }; h.root.position.set(x, a.y, z); CS.actors.push(a); return a; }
function clearActors() { for (const a of CS.actors) removeHuman(a.h); CS.actors.length = 0; }
function walkTo(a, x, z, sp = 1.7) { if (CS.skip) { a.x = x; a.z = z; return Promise.resolve(); } a.tgt = { x, z }; a.speed = sp; return until(() => !a.tgt); }
function face(a, b) { a.yaw = Math.atan2(b.x - a.x, b.z - a.z); if (a === PA) P.yaw = a.yaw; }
function mode(a, m) { a.mode = m; const h = a === PA ? P.h : a.h; h.anim.t = 0; if (a === PA) h.anim.mode = m; }
// the player as an actor
const PA = { get x() { return P.x; }, set x(v) { P.x = v; }, get z() { return P.z; }, set z(v) { P.z = v; }, get y() { return P.y; }, get yaw() { return P.yaw; }, set yaw(v) { P.yaw = v; }, h: null, mode: 'idle', tgt: null, speed: 0 };
function tickActors(dt) {
  for (const a of [...CS.actors, ...(CS.on ? [PA] : [])]) {
    const h = a === PA ? P.h : a.h; if (!h) continue;
    let sp = 0;
    if (a.tgt) { const dx = a.tgt.x - a.x, dz = a.tgt.z - a.z, d = Math.hypot(dx, dz); if (d < .25) a.tgt = null; else { sp = a.speed; a.x += dx / d * sp * dt; a.z += dz / d * sp * dt; a.yaw += angDiff(a.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8); } }
    const md = a === PA ? (P.h.anim.mode === 'sit' ? 'sit' : a.mode) : a.mode;
    h.anim.speed = sp; h.anim.mode = sp > 0 ? (md === 'cry' || md === 'drunk' ? md : 'idle') : md; h.anim.aim = 0;
    animate(h, dt);
    if (a === PA) { if (!P.car) { P.y = groundY(P.x, P.z); h.root.position.set(P.x, P.y, P.z); h.root.rotation.y = P.yaw; h.carMat = null; } }
    else { a.y = groundY(a.x, a.z); h.root.position.set(a.x, a.y, a.z); h.root.rotation.y = a.yaw; }
  }
}
// awaitable phone call (portrait = coloured initial)
function phoneCall(who, text, col = '#7CFC6A', img = null) {
  return new Promise(res => {
    sfx('ring'); callEl.querySelector('.who').innerHTML = `📞 ${who}`; callEl.querySelector('.txt').textContent = text;
    const im = callEl.querySelector('img'); if (img) { im.src = img; im.style.display = ''; } else im.style.display = 'none';
    callEl.querySelector('.av').textContent = img ? '' : who[0]; callEl.querySelector('.av').style.background = col; callEl.querySelector('.av').style.display = img ? 'none' : '';
    callEl.style.display = 'flex';
    const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); res(); };
  }).then(chk);
}
