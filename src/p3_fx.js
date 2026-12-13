
/* =================== AUDIO =================== */
let AC = null, master = null, sfxBus = null;
const loops = {};
const music = new Audio(); music.preload = 'none'; music.loop = true; music.volume = .3; const _mp = music.play.bind(music); music.play = () => { if (!music.src) music.src = 'music.mp3'; return _mp(); };
let noiseBuf = null;
function noiseBuffer() { if (noiseBuf) return noiseBuf; const n = AC.sampleRate * 1; noiseBuf = AC.createBuffer(1, n, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return noiseBuf; }
function mkLoop(name, kind, f, q = 1) {
  const g = AC.createGain(); g.gain.value = 0; g.connect(master);
  let src, filt = AC.createBiquadFilter(); filt.type = kind === 'noise' ? 'bandpass' : 'lowpass'; filt.frequency.value = f; filt.Q.value = q;
  if (kind === 'noise') { src = AC.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true; }
  else { src = AC.createOscillator(); src.type = kind; src.frequency.value = f; filt.frequency.value = 900; }
  src.connect(filt); filt.connect(g); src.start();
  loops[name] = { g, src, filt };
}
function audioInit() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = .7 * (typeof SET !== 'undefined' ? SET.vol : 1); master.connect(AC.destination);
  mkLoop('engine', 'sawtooth', 60); mkLoop('engine2', 'square', 30); mkLoop('siren', 'triangle', 700);
  // v11: a real recorded engine loop (CC0, domasx2 @ opengameart) replaces the sawtooth once it has loaded
  loadSnd('snd/engine.wav').then(b => { const l = loops.engine; if (!b || !l) return; const src = AC.createBufferSource(); src.buffer = b; src.loop = true; src.connect(l.filt); l.filt.frequency.value = 5200; src.start(); try { l.src.stop(); } catch (e) {} l.src = src; l.base = 95; l.vk = 3.2; });
  loadSnd('snd/start.wav');
  mkLoop('skid', 'noise', 1800, 3); mkLoop('rain', 'noise', 3000, .3); mkLoop('rotor', 'noise', 120, .8); mkLoop('wind', 'noise', 500, .5);
}
const SNDB = {};
function loadSnd(u) { if (SNDB[u]) return SNDB[u]; return SNDB[u] = fetch(u).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no))).catch(() => null); }
function playSnd(u, v = 1) { if (!AC || !SNDB[u]) return; SNDB[u].then(b => { if (!b) return; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(master); s.start(); }); }
function setLoop(name, vol, freq) { const l = loops[name]; if (!l) return; l.g.gain.setTargetAtTime(vol * (l.vk || 1), AC.currentTime, .05); if (l.base && freq !== undefined) { l.src.playbackRate.setTargetAtTime(clamp(freq / l.base, .45, 2.4), AC.currentTime, .05); return; } if (freq !== undefined) { if (l.src.frequency) l.src.frequency.setTargetAtTime(freq, AC.currentTime, .05); else l.filt.frequency.setTargetAtTime(freq, AC.currentTime, .05); } }
// v10.5 sound kit: layered gunshots with a street-echo tail, real-ish pain voices, bone cracks
let revIn = null;
function revBus() {
  if (revIn) return revIn; const c = AC.createConvolver(), len = AC.sampleRate * 1.9 | 0, b = AC.createBuffer(2, len, AC.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4) * (i < 400 ? i / 400 : 1); }
  c.buffer = b; const g = AC.createGain(); g.gain.value = .5; c.connect(g); g.connect(master); return revIn = c;
}
function nz(t, dur, f0, f1, type, v, q = .8, send = 0, d = 0) {
  const s = AC.createBufferSource(); s.buffer = noiseBuffer(); const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t + d); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(.0008, t + d + dur);
  s.connect(f); f.connect(g); g.connect(master); if (send) { const sg = AC.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revBus()); }
  s.start(t + d, Math.random() * .4); s.stop(t + d + dur + .02);
}
function os(t, f0, f1, dur, type, v, send = 0, d = 0) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + d); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d + .005); g.gain.exponentialRampToValueAtTime(.0008, t + d + dur);
  o.connect(g); g.connect(master); if (send) { const sg = AC.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revBus()); } o.start(t + d); o.stop(t + d + dur + .02);
}
function gunshot(t, v, body, dur, thump, crack, send) {
  nz(t, .03, 6000, 3000, 'highpass', v * crack, .7, send);          // sharp crack
  nz(t, dur, body * 3, body * .5, 'lowpass', v * 1.1, .9, send);   // muzzle blast
  os(t, thump, 38, dur * .8, 'sine', v * .9, send * .5);            // chest thump
}
function voice(t, v, fem, len = .55, scream = false) {
  const f0 = (fem ? rand(290, 360) : rand(150, 210)) * (scream ? 1.6 : 1), o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 1.15, t); o.frequency.exponentialRampToValueAtTime(f0 * .72, t + len);
  lfo.frequency.value = 6.5; lg.gain.value = f0 * .04; lfo.connect(lg); lg.connect(o.frequency);
  const out = AC.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v, t + .04); out.gain.setValueAtTime(v, t + len * .6); out.gain.exponentialRampToValueAtTime(.0008, t + len);
  for (const [ff, q, a] of [[fem ? 850 : 730, 6, 1], [fem ? 1350 : 1150, 7, .6], [2600, 8, .25]]) { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const bg = AC.createGain(); bg.gain.value = a; o.connect(b); b.connect(bg); bg.connect(out); }
  out.connect(master); const sg = AC.createGain(); sg.gain.value = .15; out.connect(sg); sg.connect(revBus());
  o.start(t); lfo.start(t); o.stop(t + len + .05); lfo.stop(t + len + .05);
}
const SFX2 = {
  pistol: (t, v) => gunshot(t, v, 1500, .22, 140, .8, .35),
  revolver: (t, v) => { gunshot(t, v * 1.2, 1100, .32, 110, 1, .45); },
  smg: (t, v) => gunshot(t, v * .8, 1800, .11, 160, .6, .22),
  ak: (t, v) => gunshot(t, v * .95, 1300, .16, 120, .8, .3),
  shotgun: (t, v) => { gunshot(t, v * 1.3, 700, .45, 90, 1, .5); nz(t, .25, 900, 300, 'bandpass', v * .5, 1, .2, .02); },
  sniper: (t, v) => { gunshot(t, v * 1.4, 1000, .5, 80, 1.3, .7); nz(t, .9, 600, 120, 'lowpass', v * .35, .7, .6, .08); },
  rpg: (t, v) => { nz(t, .7, 1800, 200, 'bandpass', v * .9, .6, .3); os(t, 220, 60, .5, 'sawtooth', v * .15, .2); },
  boom: (t, v) => { nz(t, 1.8, 900, 40, 'lowpass', v * 1.6, .7, .6); os(t, 90, 28, 1.2, 'sine', v * 1.2, .3); nz(t, .3, 4000, 1500, 'highpass', v * .4, .7, .3); },
  crash: (t, v) => { nz(t, .5, 400, 120, 'lowpass', v * 1.2, .8, .25); nz(t, .35, 3000, 1500, 'bandpass', v * .5, 2, .2, .02); os(t, 700, 420, .25, 'triangle', v * .12, .1, .03); },
  slash: (t, v) => nz(t, .16, 2500, 7000, 'highpass', v * .6, 1.2, .1),
  pain: (t, v) => voice(t, v * .5, Math.random() < .4, rand(.4, .75)),
  scream: (t, v) => voice(t, v * .55, Math.random() < .6, rand(.7, 1.1), true),
  crack: (t, v) => { nz(t, .04, 5000, 3000, 'highpass', v * 1.1, 1, .1); nz(t, .07, 1800, 900, 'bandpass', v * .8, 6, .1, .01); },
};
function sfx(type, vol = 1) {
  if (!AC) return; const t = AC.currentTime; vol = clamp(vol, 0, 1.4); if (vol < .03) return;
  if (SFX2[type]) { SFX2[type](t, vol); return; }
  const g = AC.createGain(); g.connect(master);
  const noiseHit = (dur, f, q = 1, v = .8, type = 'bandpass') => { const s = AC.createBufferSource(); s.buffer = noiseBuffer(); const bp = AC.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q; s.connect(bp); bp.connect(g); g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.start(t, Math.random() * .3); s.stop(t + dur); };
  const tone = (f1, f2, dur, type = 'square', v = .25, d = 0) => { const o = AC.createOscillator(); const gg = AC.createGain(); gg.connect(master); o.type = type; o.frequency.setValueAtTime(f1, t + d); o.frequency.exponentialRampToValueAtTime(f2, t + d + dur); o.connect(gg); gg.gain.setValueAtTime(0, t); gg.gain.setValueAtTime(v * vol, t + d); gg.gain.exponentialRampToValueAtTime(.001, t + d + dur); o.start(t + d); o.stop(t + d + dur); };
  switch (type) {
    case 'pistol': noiseHit(.22, 1200, .6, 1.1); tone(180, 60, .12, 'square', .2); break;
    case 'smg': noiseHit(.1, 1700, .7, .9); tone(160, 70, .06, 'square', .12); break;
    case 'shotgun': noiseHit(.45, 600, .4, 1.4); tone(120, 40, .25, 'sawtooth', .3); break;
    case 'rpg': noiseHit(.6, 900, .5, .9, 'lowpass'); break;
    case 'punch': noiseHit(.08, 300, 1, 1); break;
    case 'bat': noiseHit(.1, 500, 2, 1.1); tone(200, 90, .1, 'triangle', .3); break;
    case 'hit': noiseHit(.12, 500, 2, .7); break;
    case 'ric': tone(2400, 1200, .12, 'sine', .08); break;
    case 'crash': noiseHit(.5, 220, .5, 1.3); noiseHit(.25, 1600, 1, .5); break;
    case 'metal': noiseHit(.2, 2500, 4, .5); tone(700, 500, .2, 'triangle', .1); break;
    case 'glass': noiseHit(.4, 5000, 2, .7); tone(3200, 2600, .3, 'sine', .08); break;
    case 'boom': noiseHit(1.6, 70, .3, 2); noiseHit(.5, 400, .5, .8); break;
    case 'thud': noiseHit(.15, 120, 1, .9); break;
    case 'cash': tone(900, 1800, .15, 'square', .14); tone(1300, 2400, .2, 'square', .1, .09); break;
    case 'horn': tone(420, 410, .45, 'square', .18); tone(520, 510, .45, 'square', .12); break;
    case 'honk': tone(700, 520, .18, 'sawtooth', .16); tone(720, 560, .14, 'square', .08); break;
    case 'jump': tone(300, 600, .15, 'triangle', .2); break;
    case 'door': noiseHit(.25, 900, 3, .5); break;
    case 'click': tone(1200, 800, .05, 'square', .08); break;
    case 'ring': for (let i = 0; i < 3; i++) { tone(880, 880, .2, 'sine', .2, i * .45); tone(660, 660, .2, 'sine', .2, i * .45 + .22); } break;
    case 'scream': tone(900 + Math.random() * 400, 450, .6, 'sawtooth', .07); break;
    case 'star': tone(500, 1000, .3, 'triangle', .2); break;
    case 'win': tone(523, 523, .15, 'triangle', .25); tone(659, 659, .15, 'triangle', .25, .15); tone(784, 1046, .4, 'triangle', .25, .3); break;
    case 'donate': tone(1046, 1046, .12, 'sine', .25); tone(1568, 1568, .25, 'sine', .25, .12); break;
    case 'pickup': tone(600, 1200, .18, 'triangle', .22); break;
    case 'crunch': noiseHit(.09, 2200 + Math.random() * 800, 1.5, .35, 'bandpass'); break;
    case 'whoosh': noiseHit(.9, 1200, .7, .35, 'bandpass'); break;
    case 'pop': noiseHit(.5, 300, .5, 1.1); noiseHit(.9, 3000, .4, .25, 'highpass'); break;
    case 'bark': tone(520, 300, .12, 'sawtooth', .18); tone(480, 280, .12, 'sawtooth', .16, .18); break;
    case 'snowhit': noiseHit(.15, 900, 1, .6, 'lowpass'); break;
    case 'coo': tone(380, 320, .25, 'sine', .08); break;
    case 'nitro': noiseHit(.8, 700, .6, .7, 'lowpass'); tone(90, 220, .6, 'sawtooth', .12); break;
    case 'splash': noiseHit(.5, 2500, .4, .4, 'highpass'); break;
  }
}
const volAt = (x, z) => clamp(1 - Math.hypot(x - P.x, z - P.z) / 70, 0, 1);

/* =================== MATERIAL CACHE =================== */
const matCache = new Map();
const lam = c => { if (!matCache.has(c)) matCache.set(c, Q.pbr ? new THREE.MeshStandardMaterial({ color: c, roughness: .8 }) : new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };
const basic = c => { const k = 'b' + c; if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({ color: c })); return matCache.get(k); };

/* =================== SOFT PARTICLES (one draw call per pool) =================== */
// v10.6: soft sprites are camera-facing instanced quads, not GL points (on iPad the point sprites filled with coloured noise)
function spriteMesh(n, pos, col, al, sz, tex, additive) {
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('ipos', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('icol', new THREE.InstancedBufferAttribute(col, 3));
  g.setAttribute('ial', new THREE.InstancedBufferAttribute(al, 1)); g.setAttribute('isz', new THREE.InstancedBufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, scale: { value: innerHeight / 2 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute vec3 ipos, icol; attribute float ial, isz; uniform float scale; varying float vA; varying vec3 vC; varying vec2 vUv; void main(){ vC = icol; vUv = position.xy + .5; vec4 mv = modelViewMatrix * vec4(ipos, 1.); float z = max(-mv.z, .6); float px = min(isz * scale / z, 90.); float W = px * z / scale * isz / max(isz, 1e-4); vA = ial * clamp((-mv.z - 1.2) / 3., 0., 1.); mv.xy += position.xy * W; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying float vA; varying vec3 vC; varying vec2 vUv; void main(){ vec4 t = texture2D(map, vUv); float a = clamp(t.a * vA, 0., 1.); if (a < .01) discard; gl_FragColor = vec4(clamp(vC * t.rgb, 0., 4.), a); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
class SoftPool {
  constructor(n, tex, additive) {
    this.n = n; this.i = 0; this.life = new Float32Array(n); this.max = new Float32Array(n); this.vel = new Float32Array(n * 3); this.grow = new Float32Array(n); this.s0 = new Float32Array(n); this.a0 = new Float32Array(n);
    this.pos = new Float32Array(n * 3).fill(-9999); this.col = new Float32Array(n * 3); this.al = new Float32Array(n); this.sz = new Float32Array(n);
    this.pts = spriteMesh(n, this.pos, this.col, this.al, this.sz, tex, additive); this.pts.renderOrder = 5; scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, col, size, life, alpha = 1, grow = 1) {
    const i = this.i = (this.i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    _c1.setHex(col); this.col[i * 3] = _c1.r; this.col[i * 3 + 1] = _c1.g; this.col[i * 3 + 2] = _c1.b;
    this.life[i] = this.max[i] = life; this.s0[i] = size; this.sz[i] = size; this.a0[i] = alpha; this.al[i] = alpha; this.grow[i] = grow;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt; const k = this.life[i] / this.max[i];
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; this.al[i] = 0; continue; }
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3] *= .97; this.vel[i * 3 + 2] *= .97;
      this.sz[i] = this.s0[i] * (1 + (1 - k) * this.grow[i]); this.al[i] = this.a0[i] * Math.min(1, k * 2.5) * Math.min(1, (1 - k) * 12 + .3);
    }
    const a = this.pts.geometry.attributes; a.ipos.needsUpdate = a.ial.needsUpdate = a.isz.needsUpdate = a.icol.needsUpdate = true;
    this.pts.material.uniforms.scale.value = innerHeight * renderer.getPixelRatio() / 2 / Math.tan(camera.fov * Math.PI / 360) / 1.6;
  }
}
const smokeP = new SoftPool(260, smokeTex, false), fireP = new SoftPool(220, glowTex, true);
function smoke(x, y, z, col = 0x555555, size = 3, life = 1.6) { smokeP.emit(x + rand(-.4, .4), y, z + rand(-.4, .4), rand(-.4, .4), rand(1.5, 3), rand(-.4, .4), col, size, life, .55, 1.6); }
function fire(x, y, z, size = 1.6) { fireP.emit(x + rand(-.5, .5), y, z + rand(-.5, .5), rand(-.3, .3), rand(2, 4), rand(-.3, .3), pick([0xff6f00, 0xffab00, 0xff3d00]), size, rand(.35, .7), .9, -.4); }
function glowAt(x, y, z, col, size, life = .06) { fireP.emit(x, y, z, 0, 0, 0, col, size, life, 1, 0); }

/* chunks: blood drops, debris, glass (instanced boxes) */
const CH_N = 300, chunkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), CH_N);
chunkMesh.frustumCulled = false; chunkMesh.castShadow = false; scene.add(chunkMesh);
const chunks = []; for (let i = 0; i < CH_N; i++) { chunks.push({ life: 0, p: V3(), v: V3(), r: V3(), w: V3(), s: 1, grav: 18 }); chunkMesh.setColorAt(i, _c1.setHex(0xffffff)); }
let chI = 0; const _o = new THREE.Object3D();
function chunk(x, y, z, vx, vy, vz, col, size = .12, life = 1, grav = 18) {
  const c = chunks[chI]; const i = chI; chI = (chI + 1) % CH_N;
  c.life = life; c.p.set(x, y, z); c.v.set(vx, vy, vz); c.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); c.s = size; c.grav = grav;
  chunkMesh.setColorAt(i, _c1.setHex(col)); chunkMesh.instanceColor.needsUpdate = true;
}
function updChunks(dt) {
  for (let i = 0; i < CH_N; i++) {
    const c = chunks[i];
    if (c.life > 0) {
      c.life -= dt; c.v.y -= c.grav * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt);
      const gy = groundY(c.p.x, c.p.z) + c.s / 2; if (c.p.y < gy) { c.p.y = gy; c.v.multiplyScalar(.4); c.v.y = 0; c.w.multiplyScalar(.5); }
      _o.position.copy(c.p); _o.rotation.set(c.r.x, c.r.y, c.r.z); _o.scale.setScalar(c.life > 0 ? c.s * Math.min(1, c.life * 3) : 0);
    } else _o.scale.setScalar(0), _o.position.set(0, -999, 0);
    _o.updateMatrix(); chunkMesh.setMatrixAt(i, _o.matrix);
  }
  chunkMesh.instanceMatrix.needsUpdate = true;
}
function blood(x, y, z, n = 10, dx = 0, dz = 0) { for (let i = 0; i < n; i++) chunk(x, y, z, rand(-2.5, 2.5) + dx * 3, rand(1, 4.5), rand(-2.5, 2.5) + dz * 3, pick([0xb71c1c, 0x8b0000, 0xd32f2f]), rand(.06, .14), rand(.5, 1)); }
function sparks(x, y, z, n = 6) { for (let i = 0; i < n; i++) fireP.emit(x, y, z, rand(-5, 5), rand(1, 5), rand(-5, 5), pick([0xffeb3b, 0xffa000]), .35, .25, 1, -.5); }
function glassBurst(x, y, z, n = 18) { for (let i = 0; i < n; i++) chunk(x + rand(-.6, .6), y + rand(-.3, .3), z + rand(-.6, .6), rand(-4, 4), rand(1, 4), rand(-4, 4), pick([0xbfe9ff, 0x9fd3f5, 0xe1f5fe]), rand(.05, .12), rand(.8, 1.6)); }
function debris(x, y, z, col, n = 8, f = 6) { for (let i = 0; i < n; i++) chunk(x, y, z, rand(-f, f), rand(2, f * 1.5), rand(-f, f), col, rand(.12, .35), rand(1.2, 2.5)); }

/* decals (instanced) */
class DecalPool {
  constructor(n, tex, opts = {}) {
    this.n = n; this.i = 0;
    const g = new THREE.PlaneGeometry(1, 1);
    this.m = new THREE.InstancedMesh(g, new (Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial)({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, ...opts }), n);
    this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = 2;
    for (let i = 0; i < n; i++) { _o.position.set(0, -999, 0); _o.scale.setScalar(0); _o.updateMatrix(); this.m.setMatrixAt(i, _o.matrix); }
    scene.add(this.m);
  }
  add(x, y, z, nx, ny, nz, s, rot = rand(0, 6)) {
    _o.position.set(x + nx * .02, y + ny * .02, z + nz * .02); if (ny > .9) _o.rotation.set(-Math.PI / 2, 0, rot); else { _o.rotation.set(0, 0, 0); _o.lookAt(x + nx, y + ny, z + nz); _o.rotateZ(rot); } _o.scale.set(s, s, 1); _o.updateMatrix();
    this.m.setMatrixAt(this.i, _o.matrix); this.m.instanceMatrix.needsUpdate = true; this.i = (this.i + 1) % this.n;
  }
}
const bloodD = new DecalPool(50, bloodTex), holeD = new DecalPool(80, holeTex), scorchD = new DecalPool(20, scorchTex), skidD = new DecalPool(500, skidTex, { opacity: .8 });
function bloodPool(x, z, s = 2) { bloodD.add(x, groundY(x, z) + .03, z, 0, 1, 0, s); }
function skid(x, z, yaw) { _o.position.set(x, groundY(x, z) + .03, z); _o.rotation.set(-Math.PI / 2, 0, yaw); _o.scale.set(.28, .9, 1); _o.updateMatrix(); skidD.m.setMatrixAt(skidD.i, _o.matrix); skidD.m.instanceMatrix.needsUpdate = true; skidD.i = (skidD.i + 1) % skidD.n; }

/* tracers & muzzle */
const tracerGeo = new THREE.BufferGeometry(); const TRN = 40; const trPos = new Float32Array(TRN * 6).fill(0); tracerGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
const tracerLines = new THREE.LineSegments(tracerGeo, new THREE.LineBasicMaterial({ color: 0xfff59d, transparent: true, opacity: .85 })); tracerLines.frustumCulled = false; scene.add(tracerLines);
const trLife = new Float32Array(TRN); let trI = 0;
function tracer(a, b) { const i = trI; trI = (trI + 1) % TRN; trPos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); trLife[i] = .06; tracerGeo.attributes.position.needsUpdate = true; glowAt(a.x, a.y, a.z, 0xffd54a, 1.1, .05); }
function updTracers(dt) { let ch = false; for (let i = 0; i < TRN; i++) if (trLife[i] > 0) { trLife[i] -= dt; if (trLife[i] <= 0) { trPos.fill(0, i * 6, i * 6 + 6); ch = true; } } if (ch) tracerGeo.attributes.position.needsUpdate = true; }

/* markers */
function makeMarker(col = 0xffd54a, r = 1.6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.4, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide }));
  const ar = new THREE.Mesh(new THREE.ConeGeometry(.5, .9, 4), basic(col)); ar.rotation.x = Math.PI; ar.position.y = 3.2; m.add(ar); m.userData.ar = ar;
  scene.add(m); return m;
}
// floating entrance icons: a small pool of sprites follows the nearest doors
const DOOR_ICON = { house: ['🚪', 'ПОДЪЕЗД', '#9ccc65'], mansion: ['🏰', 'ДОМОЙ', '#ffd54a'], police: ['🚓', 'ПОЛИЦИЯ', '#64b5f6'], hospital: ['✚', 'БОЛЬНИЦА', '#ef5350'], guns: ['🔫', 'ОРУЖИЕ', '#ff5252'], food: ['🌯', 'ШАУРМА', '#ffeb3b'], cars: ['🚗', 'АВТОСАЛОН', '#90caf9'], clothes: ['👕', 'ОДЕЖДА', '#f48fb1'], store: ['🛒', 'МАГАЗИН', '#66bb6a'], pharm: ['💊', 'АПТЕКА', '#a5d6a7'], cafe: ['🥟', 'КАФЕ', '#ffcc80'], bar: ['🍺', 'БАР', '#ce93d8'], flowers: ['🌷', 'ЦВЕТЫ', '#f48fb1'], phone: ['📱', 'СВЯЗЬ', '#64b5f6'], pawn: ['💍', 'ЛОМБАРД', '#ffd54f'], barber: ['✂️', 'БАРБЕР', '#bcaaa4'], bakery: ['🥐', 'ПЕКАРНЯ', '#ffcc80'], sushi: ['🍣', 'СУШИ', '#ff8a80'], pet: ['🐾', 'ЗОО', '#ffb74d'], tech: ['🔌', 'ТЕХНИКА', '#fff176'] };
const _iconTex = {};
function doorIconTex(k) {
  if (_iconTex[k]) return _iconTex[k];
  const [ic, label, col] = DOOR_ICON[k] || DOOR_ICON.house;
  return _iconTex[k] = canvasTex(192, 160, g => {
    g.fillStyle = 'rgba(12,16,26,.78)'; g.beginPath(); g.arc(96, 62, 50, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = col; g.stroke();
    g.font = '54px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(ic, 96, 64);
    g.font = '800 26px system-ui'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(label, 96, 138); g.fillStyle = col; g.fillText(label, 96, 138);
  }, false);
}
const doorMarkers = [], DOOR_POOL = 10;
function initDoorMarkers() {
  for (let i = 0; i < DOOR_POOL; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); sp.scale.set(1.5, 1.25, 1); sp.visible = false; sp.renderOrder = 5; scene.add(sp); doorMarkers.push(sp); }
}
let doorIconT = 0;
function updDoorIcons(dt, hide) {
  doorIconT -= dt; const cx = P.x, cz = P.z;
  if (doorIconT <= 0) {
    doorIconT = .4;
    const near = P.inside ? [] : doors.filter(d => d.kind !== 'none' && Math.abs(d.x - cx) + Math.abs(d.z - cz) < 45).sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)).slice(0, DOOR_POOL);
    doorMarkers.forEach((sp, i) => { const d = near[i]; sp.userData.d = d; if (d) { const k = d.kind === 'shop' ? d.shop : d.kind; sp.material.map = doorIconTex(k); sp.material.needsUpdate = true; } });
  }
  for (const sp of doorMarkers) {
    const d = sp.userData.d; sp.visible = !!d && !hide && !P.inside;
    if (!sp.visible) continue;
    const dd = Math.hypot(d.x - cx, d.z - cz), k = clamp(1.2 - dd / 45, .35, 1);
    sp.position.set(d.x + d.nx * .2, 2.45 + Math.sin(GT.t * 2.2 + d.id) * .1, d.z + d.nz * .2); sp.material.opacity = k; sp.scale.set(1.5 * (dd < 6 ? 1.15 : 1), 1.25 * (dd < 6 ? 1.15 : 1), 1);
  }
}

/* rain */
const RAIN_N = Q.rain;
const rainGeo = new THREE.BufferGeometry(); const rainPos = new Float32Array(RAIN_N * 6); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaecbe0, transparent: true, opacity: .5 })); rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
const rainV = new Float32Array(RAIN_N * 3);
function updRain(dt, cx, cy, cz) {
  rainLines.visible = TOD.rain > .05; if (!rainLines.visible) return;
  rainLines.material.opacity = .45 * TOD.rain;
  for (let i = 0; i < RAIN_N; i++) {
    let x = rainPos[i * 6], y = rainPos[i * 6 + 1], z = rainPos[i * 6 + 2];
    y -= 28 * dt; x += 2 * dt;
    if (y < 0 || Math.abs(x - cx) > 30 || Math.abs(z - cz) > 30) { x = cx + rand(-30, 30); z = cz + rand(-30, 30); y = cy + rand(-5, 22); if (y < 0) y = rand(5, 20); }
    rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z; rainPos[i * 6 + 3] = x - .06; rainPos[i * 6 + 4] = y + .7; rainPos[i * 6 + 5] = z;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

/* labels / bubbles / toasts */
const labelsEl = $('#labels'); const bubbles = [];
const _v = new THREE.Vector3();
function bubble(obj, text, dur = 2.5, cls = 'bub', yoff = 2.5) {
  const el = document.createElement('div'); el.className = cls; el.textContent = text; labelsEl.appendChild(el);
  const b = { obj, el, t: dur, yoff }; bubbles.push(b); return b;
}
function updBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]; b.t -= dt;
    if (b.t <= 0 || (b.obj.dead && b.el.className === 'tag') || b.obj.removed) { b.el.remove(); bubbles.splice(i, 1); continue; }
    const p = b.obj.rd && b.obj.rd.on ? b.obj.rd.pts[0].p : null;
    _v.set(p ? p.x : b.obj.x, (p ? p.y - 1.6 : (b.obj.y || 0)) + b.yoff, p ? p.z : b.obj.z).project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1 || Math.hypot(b.obj.x - camera.position.x, b.obj.z - camera.position.z) > 60) { b.el.style.display = 'none'; continue; }
    b.el.style.display = ''; b.el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; b.el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
  }
}
function toast(html, cls = '', dur = 3200) {
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.innerHTML = html; $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), dur); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}
