
/* =================== WINTER: snow map painting =================== */
const STAMP_N = 900;
const stampGeo = new THREE.BufferGeometry();
const stPos = new Float32Array(STAMP_N * 4 * 3), stUV = new Float32Array(STAMP_N * 4 * 2), stVal = new Float32Array(STAMP_N * 4), stA = new Float32Array(STAMP_N * 4), stShape = new Float32Array(STAMP_N * 4);
{ const idx = []; for (let i = 0; i < STAMP_N; i++) { const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); stUV.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); } stampGeo.setIndex(idx); }
stampGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3)); stampGeo.setAttribute('uv', new THREE.BufferAttribute(stUV, 2));
stampGeo.setAttribute('val', new THREE.BufferAttribute(stVal, 1)); stampGeo.setAttribute('alpha', new THREE.BufferAttribute(stA, 1)); stampGeo.setAttribute('shape', new THREE.BufferAttribute(stShape, 1));
const stampMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'attribute float val; attribute float alpha; attribute float shape; varying vec2 vUv; varying float vV, vA, vS; void main(){ vUv = uv; vV = val; vA = alpha; vS = shape; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'varying vec2 vUv; varying float vV, vA, vS; void main(){ float d = vS < .5 ? length(vUv) : max(abs(vUv.x), abs(vUv.y)); float a = vA * (1. - smoothstep(.55, 1., d)); gl_FragColor = vec4(vec3(vV), a); }' });
const stampMesh = new THREE.Mesh(stampGeo, stampMat); stampMesh.frustumCulled = false;
const stampScene = new THREE.Scene(); stampScene.add(stampMesh);
const refillMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
const refillMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), refillMat); refillMesh.frustumCulled = false;
const refillScene = new THREE.Scene(); refillScene.add(refillMesh);
const snowCam = new THREE.Camera();
let stN = 0;
// stamp: centre (x,z), half sizes (hw across, hl along), rotation yaw, target value, alpha, shape 0=round 1=rect
function stamp(x, z, hw, hl, yaw, val, alpha, shape = 0) {
  if (stN >= STAMP_N) return; const i = stN++, E = SNOW.ext;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]];
  for (let k = 0; k < 4; k++) { const [lx, lz] = corners[k]; const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c; stPos[(i * 4 + k) * 3] = wx / E; stPos[(i * 4 + k) * 3 + 1] = wz / E; stPos[(i * 4 + k) * 3 + 2] = 0; stVal[i * 4 + k] = val; stA[i * 4 + k] = alpha; stShape[i * 4 + k] = shape; }
}
let refillAcc = 0;
function flushSnow(dt) {
  const prevT = renderer.getRenderTarget(), prevAC = renderer.autoClear;
  renderer.autoClear = false;
  refillAcc += dt * TOD.snow;
  if (refillAcc > 1.2) { refillMat.opacity = .014 * Math.min(2, refillAcc / 1.2); refillAcc = 0; renderer.setRenderTarget(SNOW.rt); renderer.render(refillScene, snowCam); }
  if (stN) {
    stampGeo.setDrawRange(0, stN * 6);
    for (const k of ['position', 'val', 'alpha', 'shape']) stampGeo.attributes[k].needsUpdate = true;
    renderer.setRenderTarget(SNOW.rt); renderer.render(stampScene, snowCam); stN = 0;
  }
  renderer.setRenderTarget(prevT); renderer.autoClear = prevAC;
}
function initSnowMap() {
  const prevT = renderer.getRenderTarget(); const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(SNOW.rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.setClearColor(cc, ca); renderer.setRenderTarget(prevT);
  // roads: lanes partly cleared, slush in wheel tracks
  for (let i = 0; i <= NB; i++) {
    const p = roadPos(i);
    for (const off of [-LANE, LANE]) { stamp(p + off, 0, 1.9, HALF + 7, 0, .12, .85, 1); stamp(0, p + off, 1.9, HALF + 7, Math.PI / 2, .12, .85, 1); if (stN > STAMP_N - 20) flushSnow(0); }
    for (const off of [-LANE - .9, -LANE + .9, LANE - .9, LANE + .9]) { stamp(p + off, 0, .35, HALF + 7, 0, .02, .9, 1); stamp(0, p + off, .35, HALF + 7, Math.PI / 2, .02, .9, 1); }
    flushSnow(0);
  }
  // intersections cleared
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) { stamp(roadPos(i), roadPos(j), 6.5, 6.5, 0, .1, .7, 1); if (stN > STAMP_N - 5) flushSnow(0); }
  // trodden sidewalk paths
  for (const n of NAV) for (const e of n.nb) { const m = NAV[e.n]; if (m.x < n.x || m.z < n.z) continue; const L = Math.hypot(m.x - n.x, m.z - n.z); stamp((n.x + m.x) / 2, (n.z + m.z) / 2, .9, L / 2, Math.atan2(m.x - n.x, m.z - n.z), .35, .6, 1); if (stN > STAMP_N - 5) flushSnow(0); }
  flushSnow(0);
}

/* =================== FOOTPRINTS =================== */
const printTex = canvasTex(32, 64, (g) => { g.clearRect(0, 0, 32, 64); g.fillStyle = 'rgba(70,85,110,.55)'; g.beginPath(); g.ellipse(16, 20, 9, 14, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(16, 48, 7, 9, 0, 0, 7); g.fill(); }, false);
const printD = new DecalPool(700, printTex, { opacity: .8 });
const _stepState = new WeakMap();
function footprints(h, x, z, yaw, speed, big = 1) {
  if (speed < .5) return;
  const ph = Math.sin(h.anim.ph), prev = _stepState.get(h) ?? ph; _stepState.set(h, ph);
  if ((prev < 0) === (ph < 0)) return;
  const side = ph < 0 ? -1 : 1, s = Math.sin(yaw), c = Math.cos(yaw);
  const fx = x + c * .13 * side * -1 + s * .1, fz = z - s * .13 * side * -1 + c * .1;
  _o.position.set(fx, groundY(fx, fz) + .025, fz); _o.rotation.set(-Math.PI / 2, 0, yaw + Math.PI); _o.scale.set(.16 * big, .32 * big, 1); _o.updateMatrix();
  printD.m.setMatrixAt(printD.i, _o.matrix); printD.m.instanceMatrix.needsUpdate = true; printD.i = (printD.i + 1) % printD.n;
  stamp(fx, fz, .22, .22, 0, .55, .12, 0);
  if (h === P.h && AC && Math.random() < .9) sfx('crunch', .25);
}

/* =================== SNOWFALL (GPU) =================== */
const SF_N = { low: 500, med: 1400, high: 2600, max: 3600 }[QUAL] || 1200;
const sfGeo = new THREE.BufferGeometry(); { const seed = new Float32Array(SF_N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); sfGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); sfGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SF_N * 3), 3)); }
const flakeTex = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }, false);
const sfMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: SH.time, uCam: { value: V3() }, uInt: { value: 1 }, uMap: { value: flakeTex }, uScale: { value: 400 }, uWind: { value: new THREE.Vector2(1.2, .4) } },
  vertexShader: `attribute vec4 seed; uniform float uT; uniform vec3 uCam; uniform float uInt; uniform float uScale; uniform vec2 uWind; varying float vA;
    void main(){ float A = 46., H = 26.;
      vec3 p = vec3(seed.x * A + uWind.x * uT + sin(uT * .6 + seed.w * 6.28) * 1.2, 0., seed.z * A + uWind.y * uT + cos(uT * .5 + seed.w * 9.) * 1.2);
      p.xz = uCam.xz + mod(p.xz - uCam.xz + A * .5, A) - A * .5;
      p.y = uCam.y - 6. + H - mod(seed.y * H + uT * (1.1 + seed.w * .9), H);
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = min((.06 + seed.w * .07) * uScale / max(-mv.z, .5), 40.); vA = step(seed.x, uInt) * clamp(-mv.z / 2., 0., 1.); }`,
  fragmentShader: 'uniform sampler2D uMap; varying float vA; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vec3(.96,.98,1.), t.a * vA * .9); if (gl_FragColor.a < .02) discard; }' });
const snowfall = new THREE.Points(sfGeo, sfMat); snowfall.frustumCulled = false; snowfall.renderOrder = 7; scene.add(snowfall);
function updSnowfall() {
  sfMat.uniforms.uCam.value.copy(camera.position); sfMat.uniforms.uInt.value = P.inside ? 0 : TOD.snow;
  sfMat.uniforms.uScale.value = innerHeight * renderer.getPixelRatio() / 2 / Math.tan(camera.fov * Math.PI / 360);
  snowfall.visible = TOD.snow > .02 && !P.inside;
}

/* =================== SNOWDRIFTS =================== */
const drifts = []; let driftMesh = null; const DCELL = 10, driftGrid = new Map();
const driftGeo = (() => { const g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + Math.sin(x * 5.1 + z * 3.7) * .12 + Math.sin(z * 7.3) * .08; p.setXYZ(i, x * k, Math.max(y, -.1) * k, z * k); } g.computeVertexNormals(); return g; })();
const snowMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: .75, normalMap: TX('concrete_n.jpg', 2), normalScale: new THREE.Vector2(.25, .25) }) : new THREE.MeshLambertMaterial({ color: 0xe8eef8 });
function initDrifts() {
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
    const X0 = blockMin(bx), Z0 = blockMin(bz), X1 = X0 + BLK, Z1 = Z0 + BLK;
    const sp = special[bx + ',' + bz]; if (sp === 'park' || sp === 'park2') continue;
    for (let t = 5; t < BLK - 5; t += rand(9, 16)) { drifts.push({ x: X0 + t, z: Z0 + .9, r: 0 }, { x: X0 + t + 3, z: Z1 - .9, r: Math.PI }, { x: X0 + .9, z: Z0 + t, r: 1.57 }, { x: X1 - .9, z: Z0 + t + 4, r: -1.57 }); }
  }
  // big piles at road ends (where plows dump snow)
  for (let i = 0; i <= NB; i++) for (const s of [-1, 1]) { drifts.push({ x: roadPos(i), z: s * (HALF + 3), r: 0, big: 2.2 }); drifts.push({ x: s * (HALF + 3), z: roadPos(i), r: 1.57, big: 2.2 }); }
  driftMesh = new THREE.InstancedMesh(driftGeo, snowMat, drifts.length); driftMesh.castShadow = driftMesh.receiveShadow = true;
  drifts.forEach((d, i) => { d.i = i; d.a = rand(.5, 1.1) * (d.big || 1); d.max = d.a * 1.3; d.s = rand(.8, 1.3); const k = Math.floor(d.x / DCELL) * 1000 + Math.floor(d.z / DCELL); if (!driftGrid.has(k)) driftGrid.set(k, []); driftGrid.get(k).push(d); driftMatrix(d); });
  city.add(driftMesh);
}
function driftMatrix(d) { const a = Math.max(.001, d.a); _o.position.set(d.x, .22 - .25 * (1 - Math.min(1, a)), d.z); _o.rotation.set(0, d.r, 0); _o.scale.set(1.1 * a * d.s + .01, .55 * a + .01, .7 * a + .01); _o.updateMatrix(); driftMesh.setMatrixAt(d.i, _o.matrix); driftMesh.instanceMatrix.needsUpdate = true; }
function driftsNear(x, z) { const out = []; const cx = Math.floor(x / DCELL), cz = Math.floor(z / DCELL); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = driftGrid.get((cx + i) * 1000 + cz + j); if (l) out.push(...l); } return out; }
let driftGrowT = 0;
function updDrifts(dt) {
  driftGrowT += dt; if (driftGrowT > 3 && TOD.snow > .1) { driftGrowT = 0; for (const d of drifts) if (d.a < d.max && Math.abs(d.x - P.x) + Math.abs(d.z - P.z) < 160) { d.a = Math.min(d.max, d.a + .01 * TOD.snow); driftMatrix(d); } }
}
function carVsDrifts(c) {
  const sp = speedOf(c); if (sp < 2) return;
  for (const d of driftsNear(c.x, c.z)) {
    if (d.a < .15) continue; const dd = Math.hypot(d.x - c.x, d.z - c.z); if (dd > 1.4 + d.a) continue;
    const loss = Math.min(.25, d.a * .12); c.vx *= 1 - loss; c.vz *= 1 - loss;
    for (let k = 0; k < 10; k++) chunk(d.x + rand(-.6, .6), .5, d.z + rand(-.6, .6), c.vx * .5 + rand(-3, 3), rand(2, 6), c.vz * .5 + rand(-3, 3), 0xeef3fa, rand(.1, .25), rand(.6, 1.2));
    smoke(d.x, .6, d.z, 0xffffff, 3, .8);
    d.a = Math.max(0, d.a - .45); driftMatrix(d); sfx('thud', volAt(d.x, d.z) * .4);
    if (c.driver === 'player') hype(.5, 'prop');
  }
}

/* =================== JANITORS & SNOWPLOWS =================== */
function janitorThink(c, dt) {
  c.jT = (c.jT || 0) - dt;
  if (!c.drift || c.drift.a < .12) { c.drift = null; let best = null, bd = 30; for (const d of driftsNear(c.x, c.z).concat(driftsNear(c.x + 12, c.z), driftsNear(c.x - 12, c.z))) { if (d.a < .25 || d.big) continue; const dd = Math.hypot(d.x - c.x, d.z - c.z); if (dd < bd) { bd = dd; best = d; } } c.drift = best; }
  if (c.drift) {
    const dx = c.drift.x - c.x, dz = c.drift.z - c.z, d = Math.hypot(dx, dz);
    if (d > 1.6) { moveChar(c, dx, dz, 1.5, dt); return 'idle'; }
    c.yaw = Math.atan2(dx, dz);
    if (c.jT <= 0) { c.jT = 1.1; c.drift.a = Math.max(0, c.drift.a - .07); driftMatrix(c.drift); stamp(c.x + dx * .5, c.z + dz * .5, 1.1, 1.1, 0, .05, .35, 0); const side = c.yaw + 1.57; for (let k = 0; k < 6; k++) chunk(c.x + Math.sin(c.yaw) * 1.2, .9, c.z + Math.cos(c.yaw) * 1.2, Math.sin(side) * rand(2, 4), rand(2, 4), Math.cos(side) * rand(2, 4), 0xeef3fa, rand(.08, .18), 1); }
    return 'shovel';
  }
  // no drift: clear the path along the nav graph
  if (c.jT <= 0) { c.jT = 1.3; stamp(c.x, c.z, 1, 1, 0, .1, .3, 0); }
  return null;
}
function plowWork(c, dt) {
  if (!c.g.visible) return; const sp = speedOf(c); if (sp < 1) return;
  const [fx, fz] = toWorld(c, 0, c.T.L / 2 + .6);
  stamp(fx, fz, 1.9, .4 + sp * dt, c.yaw, .02, .9, 1);
  if (Math.random() < dt * 12) { const [rx, rz] = toWorld(c, -c.T.W / 2 - .4, c.T.L / 2); chunk(rx, .7, rz, Math.cos(c.yaw) * -rand(2, 5) + c.vx * .5, rand(2, 5), Math.sin(c.yaw) * rand(2, 5) + c.vz * .5, 0xeef3fa, rand(.1, .25), 1); }
  for (const d of driftsNear(fx, fz)) if (Math.hypot(d.x - fx, d.z - fz) < 2.4 && !d.big && d.a > .2) { d.a = Math.max(.1, d.a - dt * .4); driftMatrix(d); }
}
function carTracks(c, dt) {
  if (!c.ground || Math.abs(c.x - P.x) + Math.abs(c.z - P.z) > 140) return; const sp = speedOf(c); if (sp < .8) return;
  if (!c.tumble) addTracks(c);
  const L = sp * dt * .55 + .25;
  for (let k = 2; k < 4; k++) { if (c.wheelOff[k]) continue; const [wx, wz] = toWorld(c, ...c.wheelsL[k]); stamp(wx, wz, .3, L, c.yaw + (c.skid ? Math.atan2(c.vx, c.vz) - c.yaw : 0), .3, c.skid ? .6 : .45, 1); }
  // v10.4: the whole car pushes snow away: driving through a yard leaves a visible packed path
  stamp(c.x, c.z, c.T.W * .42, L, c.yaw, .62, .18, 1);
  if (c.skid && Math.random() < .5) { const [wx, wz] = toWorld(c, c.wheelsL[2][0], c.wheelsL[2][1]); chunk(wx, .3, wz, rand(-2, 2), rand(1, 3), rand(-2, 2), 0xeef3fa, .1, .6); }
}

/* =================== DECORATIONS: New Year tree, garlands, snowmen =================== */
const garland = []; // [x,y,z,colorIndex,phase]
const GL_COLS = [0xff3b3b, 0xffd23b, 0x3bff6a, 0x3bb5ff, 0xff7af0, 0xffffff];
function buildYolka() {
  const F = POI.fountain; if (!F) return; const g = new THREE.Group(); g.position.set(F.x, 1, F.z);
  const green = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1f5a2c, roughness: .85, flatShading: true }) : new THREE.MeshLambertMaterial({ color: 0x1f5a2c, flatShading: true });
  snowTop(green, .55, .8, .97);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.4, .6, 3, 8), lam(0x4e342e)); trunk.position.y = 1.5; g.add(trunk);
  for (let k = 0; k < 6; k++) { const r = 4.2 - k * .62, h = 3.2 - k * .2; const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), green); c.position.y = 2.6 + k * 1.75; c.rotation.y = k; c.castShadow = true; g.add(c); }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.6, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, .4) })); star.position.y = 13.6; star.scale.set(1, 1.4, .4); g.add(star); g.userData.star = star;
  const om = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 10, 8), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .8, roughness: .2 }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), 70);
  for (let i = 0; i < 70; i++) { const y = rand(2.4, 11.8), r = (4.2 - (y - 2.6) / 1.75 * .62) * .82 - (((y - 1.6) % 1.75) / 1.75) * 1.2, a = rand(0, 6.28); _o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); _o.rotation.set(0, 0, 0); _o.scale.setScalar(rand(.8, 1.3)); _o.updateMatrix(); om.setMatrixAt(i, _o.matrix); om.setColorAt(i, _c1.setHex(pick([0xd32f2f, 0xffc107, 0x1976d2, 0xc0c0c0, 0x8e24aa]))); }
  g.add(om); const yl = new THREE.PointLight(0xffc880, 0, 45, 1.3); yl.position.set(0, 6, 0); g.add(yl); nightListeners.push(n => yl.intensity = n * 35); city.add(g); POI.yolka = { x: F.x, z: F.z, g };
  for (let i = 0; i < 180; i++) { const t = i / 180, y = 2.2 + t * 10.5, r = (4.3 - t * 3.8) * .95, a = t * 6.28 * 7; garland.push([F.x + Math.sin(a) * r, 1 + y, F.z + Math.cos(a) * r, i % GL_COLS.length, i * .37]); }
  addBox(F.x - 2, F.x + 2, F.z - 2, F.z + 2, 14, 'tree');
}
function buildGarlands() {
  // strings of bulbs across streets next to intersections
  for (let i = 0; i <= NB; i++) for (let j = 0; j < NB; j++) {
    if ((i + j) % 2) continue; const x = roadPos(i), z0 = blockMin(j) + BLK / 2;
    for (let k = 0; k <= 16; k++) { const t = k / 16, xx = x - 7 + t * 14, sag = Math.sin(t * Math.PI) * 1.2; garland.push([xx, 6 - sag, z0, k % GL_COLS.length, k * .9 + i]); }
    const z = roadPos(i), x0 = blockMin(j) + BLK / 2;
    for (let k = 0; k <= 16; k++) { const t = k / 16, zz = z - 7 + t * 14, sag = Math.sin(t * Math.PI) * 1.2; garland.push([x0, 6 - sag, zz, (k + 2) % GL_COLS.length, k * .7 + j]); }
  }
}
function garlandGlows() {
  const cx = camera.position.x, cz = camera.position.z, n = Math.max(.35, TOD.night);
  for (const [x, y, z, ci, ph] of garland) { if (Math.abs(x - cx) + Math.abs(z - cz) > 110) continue; const tw = .55 + .45 * Math.sin(GT.t * 2.2 + ph); lg(x, y, z, GL_COLS[ci], .55 + tw * .25, n * tw); }
  if (POI.yolka) { const s = POI.yolka.g.userData.star; s.rotation.y += .02; lg(POI.yolka.x, 14.6, POI.yolka.z, 0xffe082, 5 + Math.sin(GT.t * 3), .5 + n * .5); }
}
const snowmen = [];
function buildSnowmen() {
  const spots = [];
  for (const k of ['park', 'park2']) if (POI[k]) for (let i = 0; i < 4; i++) spots.push([POI[k].x + rand(-24, 24), POI[k].z + rand(-24, 24)]);
  for (let i = 0; i < 8; i++) { const n = pick(NAV); spots.push([n.x + rand(-1.5, 1.5), n.z + rand(-1.5, 1.5)]); }
  for (const [x, z] of spots) {
    if (pointBlocked(x, z) || rampY(x, z) > 0) continue;
    const g = new THREE.Group(); g.position.set(x, groundY(x, z), z); g.rotation.y = rand(0, 6.28);
    [[.55, .5], [.4, 1.25], [.28, 1.8]].forEach(([r, y]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), snowMat); m.position.y = y; m.castShadow = true; g.add(m); });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 6).rotateX(Math.PI / 2), lam(0xff6d00)); nose.position.set(0, 1.8, .32); g.add(nose);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 4), lam(0x111111)); e.position.set(s * .1, 1.9, .25); g.add(e); }
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .3, 10), lam(pick([0xd32f2f, 0x5d4037, 0x1565c0]))); hat.position.y = 2.15; hat.rotation.z = .2; g.add(hat);
    city.add(g); snowmen.push({ x, z, g, alive: true });
  }
}
function smashSnowman(s, vx = 0, vz = 0) {
  if (!s.alive) return; s.alive = false; s.g.visible = false; sfx('thud', volAt(s.x, s.z));
  for (let k = 0; k < 26; k++) chunk(s.x + rand(-.4, .4), rand(.3, 1.8), s.z + rand(-.4, .4), vx * .6 + rand(-3, 3), rand(2, 6), vz * .6 + rand(-3, 3), 0xf3f6fb, rand(.12, .3), rand(1, 2));
  smoke(s.x, 1, s.z, 0xffffff, 4, 1); hype(2, 'prop'); if (Math.random() < .4) chatMsg(pick(['СНЕГОВИК НЕТ 😭', 'за что снеговика', 'ахаха']));
  setTimeout(() => { s.alive = true; s.g.visible = true; }, 120000);
}
function carVsSnowmen(c) { const sp = speedOf(c); if (sp < 3) return; for (const s of snowmen) if (s.alive && Math.abs(s.x - c.x) < 3 && Math.abs(s.z - c.z) < 3 && Math.hypot(s.x - c.x, s.z - c.z) < 1.8) { smashSnowman(s, c.vx, c.vz); c.vx *= .92; c.vz *= .92; } }

/* =================== FIREWORKS =================== */
const fireworks = [];
function firework(x, z, big = 1) {
  fireworks.push({ x, y: 1, z, vy: rand(26, 34), t: rand(1.1, 1.6), col: pick([0xff4040, 0xffd040, 0x40ff80, 0x40b0ff, 0xff60ff, 0xffffff]), big });
  if (Math.hypot(x - P.x, z - P.z) < 150) sfx('whoosh', .3);
}
let fwT = 6;
function updFireworks(dt) {
  if (TOD.night > .6 && !P.inside && (S.story >= 8 || Math.random() < .3)) { fwT -= dt; if (fwT <= 0) { fwT = rand(3, 12); const a = rand(0, 6.28), r = rand(60, 140); firework(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r); } }
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const f = fireworks[i]; f.t -= dt; f.y += f.vy * dt; f.vy -= 9 * dt;
    fireP.emit(f.x + rand(-.1, .1), f.y, f.z + rand(-.1, .1), 0, -2, 0, 0xffc070, .8, .4, .8, -.5);
    if (f.t <= 0) {
      const n = 70 * f.big, sp = 14 * Math.sqrt(f.big);
      for (let k = 0; k < n; k++) { const u = rand(-1, 1), a = rand(0, 6.28), r = Math.sqrt(1 - u * u); fireP.emit(f.x, f.y, f.z, Math.cos(a) * r * sp, u * sp, Math.sin(a) * r * sp, Math.random() < .2 ? 0xffffff : f.col, rand(.9, 1.6), rand(1.2, 2), 1, -.3); }
      flashLight.position.set(f.x, f.y, f.z); flashLight.color.setHex(f.col); flashLight.intensity = 30; setTimeout(() => flashLight.color.setHex(0xffa040), 300);
      sfx('pop', clamp(1 - Math.hypot(f.x - P.x, f.z - P.z) / 220, .1, .9)); fireworks.splice(i, 1);
    }
  }
}

/* =================== INIT =================== */
function initWinter() { initSnowMap(); initDrifts(); buildYolka(); buildGarlands(); buildSnowmen(); TOD.snow = .7; TOD.weather = 'snow'; }
