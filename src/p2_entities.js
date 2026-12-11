
/* =================== AUDIO =================== */
let AC = null, master = null, engineOsc = null, engineGain = null, sirenOsc = null, sirenGain = null;
const music = new Audio('music.mp3'); music.loop = true; music.volume = .35;
function audioInit() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = .6; master.connect(AC.destination);
  engineOsc = AC.createOscillator(); engineOsc.type = 'sawtooth'; engineGain = AC.createGain(); engineGain.gain.value = 0;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
  engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(master); engineOsc.start();
  sirenOsc = AC.createOscillator(); sirenOsc.type = 'triangle'; sirenGain = AC.createGain(); sirenGain.gain.value = 0;
  sirenOsc.connect(sirenGain); sirenGain.connect(master); sirenOsc.start();
}
let noiseBuf = null;
function noiseBuffer() { if (noiseBuf) return noiseBuf; const n = AC.sampleRate * .6; noiseBuf = AC.createBuffer(1, n, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return noiseBuf; }
function sfx(type, vol = 1) {
  if (!AC) return; const t = AC.currentTime; vol = clamp(vol, 0, 1); if (vol < .03) return;
  const g = AC.createGain(); g.connect(master);
  const noiseHit = (dur, f, q = 1, v = .8) => { const s = AC.createBufferSource(); s.buffer = noiseBuffer(); const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; s.connect(bp); bp.connect(g); g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.start(t); s.stop(t + dur); };
  const tone = (f1, f2, dur, type = 'square', v = .25) => { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.connect(g); g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.start(t); o.stop(t + dur); };
  switch (type) {
    case 'pistol': noiseHit(.18, 1400, .7, 1); break;
    case 'smg': noiseHit(.09, 1800, .8, .8); break;
    case 'shotgun': noiseHit(.35, 700, .5, 1.2); break;
    case 'punch': noiseHit(.08, 300, 1, 1); break;
    case 'hit': noiseHit(.12, 500, 2, .7); break;
    case 'crash': noiseHit(.45, 250, .6, 1.2); break;
    case 'boom': noiseHit(1.2, 90, .4, 1.6); break;
    case 'cash': tone(900, 1800, .15, 'square', .15); setTimeout(() => sfx('cash2', vol), 90); break;
    case 'cash2': tone(1300, 2400, .2, 'square', .12); break;
    case 'horn': tone(420, 410, .4, 'square', .18); break;
    case 'jump': tone(300, 600, .15, 'triangle', .2); break;
    case 'door': noiseHit(.2, 900, 3, .5); break;
    case 'click': tone(1200, 800, .05, 'square', .1); break;
    case 'ring': tone(880, 880, .25, 'sine', .25); setTimeout(() => sfx('ring2', vol), 300); break;
    case 'ring2': tone(660, 660, .25, 'sine', .25); break;
    case 'scream': tone(900, 500, .5, 'sawtooth', .08); break;
    case 'star': tone(500, 1000, .3, 'triangle', .2); break;
    case 'win': tone(523, 1046, .5, 'triangle', .25); break;
  }
}
const volAt = (x, z) => clamp(1 - Math.hypot(x - P.x, z - P.z) / 70, 0, 1);

/* =================== MATERIAL CACHE =================== */
const matCache = new Map();
const lam = c => { if (!matCache.has(c)) matCache.set(c, new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };
const basic = c => { const k = 'b' + c; if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({ color: c })); return matCache.get(k); };
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
function blob(size) { const m = new THREE.Mesh(blobGeo, blobMat); m.scale.set(size, 1, size); m.position.y = .03; m.renderOrder = 1; return m; }

/* =================== HUMANS =================== */
const G = {
  legs: new THREE.BoxGeometry(.24, .9, .26).translate(0, -.45, 0),
  arm: new THREE.BoxGeometry(.19, .72, .21).translate(0, -.33, 0),
  torso: new THREE.BoxGeometry(.62, .72, .34),
  head: new THREE.BoxGeometry(.38, .4, .38),
  hair: new THREE.BoxGeometry(.4, .14, .4),
  stripe: new THREE.BoxGeometry(.2, .7, .05).translate(0, -.33, 0),
  cap: new THREE.CylinderGeometry(.24, .24, .12, 8),
  visor: new THREE.BoxGeometry(.3, .04, .2),
  gun: new THREE.BoxGeometry(.08, .14, .42),
  eye: new THREE.BoxGeometry(.06, .06, .02),
};
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const SHIRTS = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0xff7043, 0x546e7a, 0xffffff, 0x212121, 0x00acc1, 0xec407a];
const PANTS = [0x263238, 0x1a237e, 0x4e342e, 0x37474f, 0x212121, 0x5d4037];
function makeHuman(o = {}) {
  const root = new THREE.Group();
  const skin = o.skin ?? pick(SKINS), shirt = o.shirt ?? pick(SHIRTS), pants = o.pants ?? pick(PANTS), hair = o.hair ?? pick([0x3e2723, 0x212121, 0x795548, 0xfdd835, 0x5d4037]);
  const mk = (geo, col, x, y, z, par = root) => { const m = new THREE.Mesh(geo, lam(col)); m.position.set(x, y, z); par.add(m); return m; };
  const pivot = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); root.add(g); return g; };
  const legL = pivot(-.15, .92, 0), legR = pivot(.15, .92, 0);
  mk(G.legs, pants, 0, 0, 0, legL); mk(G.legs, pants, 0, 0, 0, legR);
  const torso = mk(G.torso, shirt, 0, 1.28, 0);
  const armL = pivot(-.41, 1.6, 0), armR = pivot(.41, 1.6, 0);
  mk(G.arm, shirt, 0, 0, 0, armL); mk(G.arm, shirt, 0, 0, 0, armR);
  if (o.stripes) { mk(G.stripe, o.stripes, 0, 0, .09, armL).scale.x = .5; mk(G.stripe, o.stripes, 0, 0, .09, armR).scale.x = .5; const s = mk(G.stripe, o.stripes, 0, 1.6, .175); s.scale.set(.4, 1, 1); s.position.y = 1.62; }
  const head = mk(G.head, skin, 0, 1.86, 0);
  mk(G.hair, hair, 0, 2.08, -.01);
  if (o.eyes) { mk(G.eye, 0x111111, -.09, 1.9, .2); mk(G.eye, 0x111111, .09, 1.9, .2); }
  if (o.cap) { mk(G.cap, o.cap, 0, 2.13, 0); mk(G.visor, o.cap, 0, 2.1, .2); }
  const gun = mk(G.gun, 0x222222, 0, -.62, .16, armR); gun.visible = false;
  root.add(blob(1.2));
  return { root, legL, legR, armL, armR, torso, head, gun, phase: 0 };
}
function animHuman(h, speed, dt, aim = false, inCar = false) {
  h.phase += dt * speed * 2.2;
  const sw = Math.sin(h.phase) * clamp(speed / 4, 0, 1) * .8;
  h.legL.rotation.x = sw; h.legR.rotation.x = -sw;
  h.armL.rotation.x = -sw * .8;
  h.armR.rotation.x = aim ? -Math.PI / 2 : sw * .8;
  h.gun.visible = aim;
  if (inCar) { h.legL.rotation.x = h.legR.rotation.x = -1.4; }
}
function ragdoll(h, t) { // t: 0..1 fall progress
  h.root.rotation.x = lerp(0, -Math.PI / 2, t); h.root.position.y = lerp(h.root.position.y, .2, t);
  h.armL.rotation.x = -2.6 * t; h.armR.rotation.x = -2.4 * t; h.legL.rotation.x = .2 * t; h.legR.rotation.x = -.3 * t;
}

/* =================== CARS =================== */
const CARS = {
  sedan: { name: 'Лада Седан', len: 4.3, wid: 1.85, h: .75, cab: [2.2, .65, 1.65, -.2], vmax: 32, acc: 11, hp: 100, price: 3000 },
  taxi: { name: 'Такси', len: 4.4, wid: 1.85, h: .75, cab: [2.2, .65, 1.65, -.2], vmax: 32, acc: 11, hp: 100, col: 0xfdd835 },
  police: { name: 'Полиция', len: 4.6, wid: 1.9, h: .78, cab: [2.3, .66, 1.7, -.2], vmax: 40, acc: 15, hp: 150, col: 0xf5f5f5 },
  sport: { name: 'Спорткар', len: 4.5, wid: 1.95, h: .6, cab: [1.7, .5, 1.6, -.35], vmax: 50, acc: 20, hp: 90, price: 12000 },
  gelik: { name: 'Гелик Мелстроя', len: 4.7, wid: 2.0, h: 1.0, cab: [2.6, .9, 1.9, -.3], vmax: 42, acc: 15, hp: 220, price: 25000, col: 0x111111 },
  van: { name: 'Газель', len: 5.2, wid: 2.0, h: 1.3, cab: [1.4, .9, 1.9, 1.6], vmax: 26, acc: 8, hp: 160 },
  gt: { name: 'Мелстрой GT', len: 4.6, wid: 2.0, h: .55, cab: [1.6, .45, 1.6, -.3], vmax: 62, acc: 26, hp: 110, col: 0xffb300 },
};
const CAR_COLS = [0xc62828, 0x1565c0, 0x2e7d32, 0xeeeeee, 0x424242, 0x6a1b9a, 0xef6c00, 0x00838f, 0x9e9d24, 0x795548];
const wheelGeo = new THREE.CylinderGeometry(.38, .38, .3, 10).rotateZ(Math.PI / 2);
const glassMat = new THREE.MeshLambertMaterial({ color: 0x1f2d3a });
const burntMat = lam(0x1b1b1b);
function makeCar(type, col) {
  const T = CARS[type]; col = col ?? T.col ?? pick(CAR_COLS);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const bodyMat = lam(col);
  const b = new THREE.Mesh(new THREE.BoxGeometry(T.wid, T.h, T.len), bodyMat); b.position.y = .45 + T.h / 2; body.add(b);
  const [cl, ch, cw, cz] = T.cab;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cl), type === 'van' ? bodyMat : glassMat); cab.position.set(0, .45 + T.h + ch / 2, cz); body.add(cab);
  if (type !== 'van') { const roof = new THREE.Mesh(new THREE.BoxGeometry(cw - .1, .08, cl - .3), bodyMat); roof.position.set(0, .45 + T.h + ch + .02, cz); body.add(roof); }
  else { const win = new THREE.Mesh(new THREE.BoxGeometry(cw + .02, ch * .5, .6), glassMat); win.position.set(0, .45 + T.h + ch * .6, cz + .4); body.add(win); }
  const hl = basic(0xfffde7), tl = basic(0xd50000);
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(.4, .16, .05), hl); l.position.set(s * (T.wid / 2 - .3), .45 + T.h * .65, T.len / 2 + .01); body.add(l);
    const r = new THREE.Mesh(new THREE.BoxGeometry(.4, .14, .05), tl); r.position.set(s * (T.wid / 2 - .3), .45 + T.h * .65, -T.len / 2 - .01); body.add(r);
  }
  const wheels = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const w = new THREE.Mesh(wheelGeo, lam(0x151515)); w.position.set(sx * (T.wid / 2 - .05), .38, sz * (T.len / 2 - .8)); g.add(w); wheels.push(w); }
  let lights = null;
  if (type === 'police') {
    const d = new THREE.Mesh(new THREE.BoxGeometry(T.wid + .02, T.h * .6, 1.6), lam(0x0d47a1)); d.position.set(0, .45 + T.h * .45, -.1); body.add(d);
    const r = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .3), new THREE.MeshBasicMaterial({ color: 0xff1744 })); r.position.set(-.3, .45 + T.h + ch + .12, cz); body.add(r);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .3), new THREE.MeshBasicMaterial({ color: 0x2979ff })); bl.position.set(.3, .45 + T.h + ch + .12, cz); body.add(bl);
    lights = [r, bl];
  }
  if (type === 'taxi') { const s = new THREE.Mesh(new THREE.BoxGeometry(.7, .22, .3), basic(0xffffff)); s.position.set(0, .45 + T.h + ch + .15, cz); body.add(s); }
  if (type === 'gt' || type === 'sport') { const sp = new THREE.Mesh(new THREE.BoxGeometry(T.wid, .08, .4), lam(0x111111)); sp.position.set(0, .45 + T.h + .35, -T.len / 2 + .3); body.add(sp); }
  const bl = blob(1); bl.scale.set(T.wid + 1, 1, T.len + 1); g.add(bl);
  scene.add(g);
  return { type, T, g, body, bodyMat, wheels, lights, x: 0, z: 0, y: 0, yaw: 0, speed: 0, steer: 0, hp: T.hp, driver: null, fire: 0, dead: false, deadT: 0, col };
}

/* =================== EFFECTS =================== */
const parts = [], partGeo = new THREE.BoxGeometry(.12, .12, .12);
function particle(x, y, z, vx, vy, vz, col, life = .8, size = 1, grav = 18) {
  let p = parts.find(p => !p.alive);
  if (!p) { if (parts.length > 160) return; p = { m: new THREE.Mesh(partGeo, basic(col)) }; scene.add(p.m); parts.push(p); }
  p.m.material = basic(col); p.alive = true; p.m.visible = true; p.m.position.set(x, y, z); p.v = [vx, vy, vz]; p.life = life; p.grav = grav; p.m.scale.setScalar(size);
}
function updParts(dt) {
  for (const p of parts) if (p.alive) {
    p.life -= dt; if (p.life <= 0) { p.alive = false; p.m.visible = false; continue; }
    p.v[1] -= p.grav * dt; p.m.position.x += p.v[0] * dt; p.m.position.y += p.v[1] * dt; p.m.position.z += p.v[2] * dt;
    if (p.m.position.y < .05) { p.m.position.y = .05; p.v[0] *= .5; p.v[2] *= .5; p.v[1] = 0; }
  }
}
function blood(x, y, z, n = 10) { for (let i = 0; i < n; i++) particle(x, y, z, rand(-3, 3), rand(1, 5), rand(-3, 3), pick([0xb71c1c, 0x8b0000, 0xd32f2f]), rand(.4, .9)); }
function sparks(x, y, z) { for (let i = 0; i < 5; i++) particle(x, y, z, rand(-4, 4), rand(1, 4), rand(-4, 4), pick([0xffeb3b, 0xffa000]), .3, .6); }
function smoke(x, y, z, col = 0x424242) { particle(x + rand(-.5, .5), y, z + rand(-.5, .5), rand(-.5, .5), rand(2, 4), rand(-.5, .5), col, rand(.6, 1.2), rand(2, 3.5), -1); }
const decals = []; const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const decalMat = new THREE.MeshBasicMaterial({ map: bloodTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
function bloodPool(x, z, s = 2) {
  let d; if (decals.length < 40) { d = new THREE.Mesh(decalGeo, decalMat); scene.add(d); decals.push(d); } else { d = decals.shift(); decals.push(d); }
  d.position.set(x, groundY(x, z) + .04, z); d.rotation.y = rand(0, 6); d.scale.set(s, 1, s);
}
const tracers = []; const tracerMat = new THREE.LineBasicMaterial({ color: 0xfff59d });
function tracer(a, b) {
  let t = tracers.find(t => t.life <= 0);
  if (!t) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)); t = { l: new THREE.Line(geo, tracerMat), life: 0 }; t.l.frustumCulled = false; scene.add(t.l); tracers.push(t); }
  const p = t.l.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; t.life = .06; t.l.visible = true;
}
function updTracers(dt) { for (const t of tracers) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.l.visible = false; } }
const flashMesh = new THREE.Mesh(new THREE.SphereGeometry(.18, 6, 4), basic(0xffeb3b)); flashMesh.visible = false; scene.add(flashMesh);
let flashT = 0;

/* ---------- markers ---------- */
const markerMat = new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: .45, depthWrite: false });
function makeMarker(col = 0xffd54a, r = 1.6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.4, 20, 1, true), markerMat.clone()); m.material.color.setHex(col); m.material.side = THREE.DoubleSide;
  const ar = new THREE.Mesh(new THREE.ConeGeometry(.5, .9, 4), basic(col)); ar.rotation.x = Math.PI; ar.position.y = 3.2; m.add(ar); m.userData.ar = ar;
  scene.add(m); return m;
}
// door markers (small)
const doorMarkers = [];
function initDoorMarkers() {
  for (const d of doors) {
    if (d.kind === 'none') continue;
    const col = d.kind === 'shop' ? 0x29b6f6 : d.kind === 'mansion' ? 0xffd54a : 0x9ccc65;
    const m = makeMarker(col, .8); m.scale.y = .4; m.position.set(d.x, groundY(d.x, d.z) + .5, d.z); d.marker = m; doorMarkers.push(m);
  }
}

/* ---------- labels / bubbles (DOM) ---------- */
const labelsEl = $('#labels'); const bubbles = [];
const _v = new THREE.Vector3();
function bubble(obj, text, dur = 2.5, cls = 'bub', yoff = 2.5) {
  const el = document.createElement('div'); el.className = cls; el.textContent = text; labelsEl.appendChild(el);
  const b = { obj, el, t: dur, yoff }; bubbles.push(b); return b;
}
function updBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]; b.t -= dt;
    if (b.t <= 0 || (b.obj.dead && b.el.className === 'tag')) { b.el.remove(); bubbles.splice(i, 1); continue; }
    _v.set(b.obj.x, (b.obj.y || 0) + b.yoff, b.obj.z).project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { b.el.style.display = 'none'; continue; }
    b.el.style.display = ''; b.el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; b.el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
  }
}
function toast(html, cls = '', dur = 3200) {
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.innerHTML = html; $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), dur); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}
