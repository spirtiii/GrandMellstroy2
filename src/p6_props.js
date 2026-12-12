
/* =================== PHYSICS PROPS (instanced) =================== */
function mergeGeos(list) { // [[geo, matrix]] -> one geometry (non-indexed)
  const pos = [], nor = [];
  for (const [g0, m] of list) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(m); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1));
const lampHeadMat = new THREE.MeshLambertMaterial({ color: 0xfff8e1, emissive: 0xffe082, emissiveIntensity: 0 });
nightListeners.push(n => { lampHeadMat.emissiveIntensity = n * 3; const sm = stdCache.get(lampHeadMat); if (sm) sm.emissiveIntensity = n * 3; });
const PROP_T = {
  lamp: { r: .25, h: 5.6, mass: 120, parts: [[mergeGeos([[new THREE.CylinderGeometry(.08, .12, 5.4, 6), M(0, 2.7, 0)], [new THREE.BoxGeometry(.08, .08, 1.2), M(0, 5.35, .55)]]), new THREE.MeshLambertMaterial({ color: 0x37474f })], [new THREE.BoxGeometry(.5, .16, .36).translate(0, 5.26, 1.1), lampHeadMat]] },
  bench: { r: .8, h: .9, mass: 60, parts: [[mergeGeos([[new THREE.BoxGeometry(1.8, .08, .5), M(0, .45, 0)], [new THREE.BoxGeometry(1.8, .45, .07), M(0, .72, -.24, -.15)], [new THREE.BoxGeometry(.08, .45, .45), M(-.8, .22, 0)], [new THREE.BoxGeometry(.08, .45, .45), M(.8, .22, 0)]]), new THREE.MeshLambertMaterial({ color: 0x8d6e63 })]] },
  bin: { r: .35, h: .9, mass: 15, parts: [[new THREE.CylinderGeometry(.3, .26, .9, 10).translate(0, .45, 0), new THREE.MeshLambertMaterial({ color: 0x2e7d32 })]] },
  hydrant: { r: .25, h: .8, mass: 80, parts: [[mergeGeos([[new THREE.CylinderGeometry(.16, .18, .7, 8), M(0, .35, 0)], [new THREE.SphereGeometry(.17, 8, 6), M(0, .72, 0)], [new THREE.CylinderGeometry(.07, .07, .4, 6), M(0, .45, 0, 0, 0, Math.PI / 2)]]), new THREE.MeshLambertMaterial({ color: 0xd32f2f })]] },
  cone: { r: .25, h: .7, mass: 3, parts: [[new THREE.ConeGeometry(.24, .7, 10).translate(0, .35, 0), new THREE.MeshLambertMaterial({ color: 0xff6d00 })]] },
  box: { r: .7, h: 1.2, mass: 40, parts: [[new THREE.BoxGeometry(1.2, 1.2, 1.2).translate(0, .6, 0), new THREE.MeshLambertMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#a1887f'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#6d4c41'; g.lineWidth = 5; g.strokeRect(3, 3, 58, 58); g.beginPath(); g.moveTo(3, 3); g.lineTo(61, 61); g.stroke(); }) })]] },
  barrel: { r: .4, h: 1.1, mass: 30, explosive: true, parts: [[new THREE.CylinderGeometry(.38, .38, 1.1, 12).translate(0, .55, 0), new THREE.MeshLambertMaterial({ color: 0xc62828 })]] },
};
const props = [], propGrid = new Map(), PCELL = 8;
const propMeshes = {};
function pkey(x, z) { return Math.floor(x / PCELL) * 100003 + Math.floor(z / PCELL); }
function phash(p) { const k = pkey(p.x, p.z); p.key = k; if (!propGrid.has(k)) propGrid.set(k, []); propGrid.get(k).push(p); }
function punhash(p) { const l = propGrid.get(p.key); if (l) { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); } }
function propsNear(x, z, r) { const out = []; for (let cx = Math.floor((x - r) / PCELL); cx <= Math.floor((x + r) / PCELL); cx++) for (let cz = Math.floor((z - r) / PCELL); cz <= Math.floor((z + r) / PCELL); cz++) { const l = propGrid.get(cx * 100003 + cz); if (l) out.push(...l); } return out; }
const dynProps = [];
function initProps() {
  for (const t in PROP_T) {
    const T = PROP_T[t], list = propSpots[t]; if (!list.length) continue;
    propMeshes[t] = T.parts.map(([geo, mat]) => { if (mat !== lampHeadMat) snowTop(mat, .9); const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = true; m.receiveShadow = true; city.add(m); return m; });
    list.forEach(([x, z, rot], i) => {
      const p = { t, T, i, x, y: groundY(x, z), z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), v: V3(), w: V3(), dyn: false, rest: 0, broken: false, hp: 30 };
      props.push(p); phash(p); propMatrix(p);
    });
  }
}
let lampPools = null;
function initLampPools() {
  const L = propSpots.lamp; if (!L.length) return;
  const mat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  lampPools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, L.length); const o = new THREE.Object3D();
  L.forEach(([x, z, rot], i) => { o.position.set(x + Math.sin(rot) * 1.1, .25, z + Math.cos(rot) * 1.1); o.rotation.set(0, 0, 0); o.scale.set(9, 1, 9); o.updateMatrix(); lampPools.setMatrixAt(i, o.matrix); });
  lampPools.renderOrder = 3; lampPools.frustumCulled = false; city.add(lampPools);
  nightListeners.push(n => { mat.opacity = n * .55; lampPools.visible = n > .03; });
}
function killPool(p) { if (!lampPools || p.t !== 'lamp') return; _m4.makeScale(0, 0, 0); lampPools.setMatrixAt(p.i, _m4); lampPools.instanceMatrix.needsUpdate = true; }
function propMatrix(p) { _m4.compose(_vA.set(p.x, p.y, p.z), p.q, _sc.set(1, 1, 1)); for (const m of propMeshes[p.t]) { m.setMatrixAt(p.i, _m4); m.instanceMatrix.needsUpdate = true; } }
function kickProp(p, vx, vy, vz, spin = 6) {
  if (!p.dyn) { p.dyn = true; punhash(p); dynProps.push(p); }
  p.v.set(vx, vy, vz); p.w.set(rand(-spin, spin), rand(-spin, spin), rand(-spin, spin)); p.rest = 0; p.y += .05;
  if (p.t === 'hydrant' && !p.broken) { p.broken = true; geysers.push({ x: p.x, z: p.z, t: 10 }); sfx('splash', volAt(p.x, p.z)); }
  if (p.t === 'lamp') { if (!p.broken) killPool(p); p.broken = true; }
}
const geysers = [];
const _wq = new THREE.Quaternion();
function updProps(dt) {
  for (let i = dynProps.length - 1; i >= 0; i--) {
    const p = dynProps[i];
    p.v.y -= 20 * dt; p.x += p.v.x * dt; p.y += p.v.y * dt; p.z += p.v.z * dt;
    const gy = groundY(p.x, p.z);
    if (p.y < gy) { p.y = gy; if (p.v.y < -3) { p.v.y *= -.3; if (p.T.mass > 20) sfx('thud', volAt(p.x, p.z) * .5); } else p.v.y = 0; p.v.x *= .82; p.v.z *= .82; p.w.multiplyScalar(.8); }
    const o = { x: p.x, z: p.z }; if (collideCircle(o, p.T.r, p.y + .3)) { p.v.x *= -.4; p.v.z *= -.4; p.x = o.x; p.z = o.z; }
    const wl = p.w.length(); if (wl > 1e-3) { _wq.setFromAxisAngle(_vB.copy(p.w).multiplyScalar(1 / wl), wl * dt); p.q.premultiply(_wq); }
    // settle upright-ish? no: lie as it lands
    if (p.y <= gy + .01 && p.v.lengthSq() < .3) { p.rest += dt; if (p.rest > .6) { p.dyn = false; p.v.set(0, 0, 0); p.w.set(0, 0, 0); dynProps.splice(i, 1); phash(p); } }
    propMatrix(p);
  }
  for (let i = geysers.length - 1; i >= 0; i--) { const g = geysers[i]; g.t -= dt; for (let k = 0; k < 3; k++) chunk(g.x + rand(-.1, .1), .8, g.z + rand(-.1, .1), rand(-1, 1), rand(8, 12), rand(-1, 1), 0x9fd8ff, rand(.08, .16), 1.2); if (Math.random() < dt * 3) smoke(g.x, 3, g.z, 0xddeeff, 2.5, .8); if (g.t <= 0) geysers.splice(i, 1); }
  for (let i = debrisList.length - 1; i >= 0; i--) {
    const d = debrisList[i]; d.t -= dt;
    if (!d.still) { d.v.y -= 20 * dt; d.m.position.addScaledVector(d.v, dt); const gy = groundY(d.m.position.x, d.m.position.z) + .1; if (d.m.position.y < gy) { d.m.position.y = gy; d.v.multiplyScalar(.5); d.v.y = Math.abs(d.v.y) > 2 ? -d.v.y * .3 : 0; d.w.multiplyScalar(.6); if (d.v.lengthSq() < .2) d.still = true; } d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt; }
    if (d.t <= 0) { scene.remove(d.m); debrisList.splice(i, 1); }
  }
}
function carVsProps(c) {
  const sp = speedOf(c); const near = propsNear(c.x, c.z, c.T.L);
  for (const p of near.concat(dynProps)) {
    if (p.y > c.y + 2) continue;
    const [lx, lz] = toLocal(c, p.x, p.z); const hw = c.T.W / 2 + p.T.r, hl = c.T.L / 2 + p.T.r;
    if (Math.abs(lx) > hw || Math.abs(lz) > hl) continue;
    if (sp > 2.5 || p.dyn) {
      if (!p.dyn || p.v.lengthSq() < sp * sp) {
        const k = Math.min(1.6, 1 + c.mass / (p.T.mass * 20));
        kickProp(p, c.vx * k + rand(-1.5, 1.5), 2 + sp * .22, c.vz * k + rand(-1.5, 1.5), 4 + sp * .4);
        const loss = clamp(p.T.mass / c.mass * 3, .01, .35); c.vx *= 1 - loss; c.vz *= 1 - loss;
        sfx(p.t === 'cone' || p.t === 'bin' || p.t === 'box' ? 'thud' : 'metal', volAt(p.x, p.z) * .8);
        if (p.T.mass > 50) { damageCar(c, sp * .6, c.driver === 'player' ? 'player' : null); dent(c, lx, lz, sp * .01); }
        if (c.driver === 'player') hype(.6, 'prop');
        if (p.T.explosive && sp > 12) explodeBarrel(p);
      }
    } else { // push car out slowly
      const [wx, wz] = toWorld(c, Math.sign(lx) * hw, lz); if (Math.abs(lx) / hw > Math.abs(lz) / hl) { c.x += (p.x - wx) * 0; }
    }
  }
}
function explodeBarrel(p) { if (p.gone) return; p.gone = true; p.y = -50; propMatrix(p); const i = dynProps.indexOf(p); if (i >= 0) dynProps.splice(i, 1); punhash(p); explosion(p.x, .6, p.z, 7, 'player', null); }
function propsExplosion(x, z, R) { for (const p of propsNear(x, z, R).concat(dynProps)) { const d = Math.hypot(p.x - x, p.z - z); if (d < R && !p.gone) { const k = 1 - d / R, a = Math.atan2(p.x - x, p.z - z); if (p.T.explosive && d < R * .7) { setTimeout(() => explodeBarrel(p), 150 + Math.random() * 250); continue; } kickProp(p, Math.sin(a) * 16 * k, 6 + 8 * k, Math.cos(a) * 16 * k, 10); } } }
function footVsProps() { // player walks into light props
  for (const p of propsNear(P.x, P.z, 2)) { if (p.T.mass > 45 || p.gone) continue; const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < p.T.r + .4 && P.speed > 2) { const a = Math.atan2(p.x - P.x, p.z - P.z); kickProp(p, Math.sin(a) * P.speed * 1.3, 2.5, Math.cos(a) * P.speed * 1.3, 5); sfx('thud', .4); } }
}
const debrisList = [];
function spawnDebris(mesh, wm, vx, vy, vz) {
  wm.decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.castShadow = true; scene.add(mesh);
  debrisList.push({ m: mesh, v: V3(vx, vy, vz), w: V3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), t: 40 });
  if (debrisList.length > 25) { const d = debrisList.shift(); scene.remove(d.m); }
}

/* =================== LIGHT GLOW POINTS =================== */
const LG_N = 1100;
const lgPos = new Float32Array(LG_N * 3), lgCol = new Float32Array(LG_N * 3), lgSz = new Float32Array(LG_N), lgA = new Float32Array(LG_N);
const lgPts = spriteMesh(LG_N, lgPos, lgCol, lgA, lgSz, glowTex, true); lgPts.material.uniforms.scale = fireP.pts.material.uniforms.scale; lgPts.renderOrder = 6; scene.add(lgPts); const lgGeo = lgPts.geometry;
let lgI = 0;
function lg(x, y, z, hex, size, a = 1) { if (lgI >= LG_N) return; const i = lgI++; lgPos[i * 3] = x; lgPos[i * 3 + 1] = y; lgPos[i * 3 + 2] = z; _c1.setHex(hex); lgCol[i * 3] = _c1.r; lgCol[i * 3 + 1] = _c1.g; lgCol[i * 3 + 2] = _c1.b; lgSz[i] = size; lgA[i] = a; }
function flushGlow() { for (let i = lgI; i < LG_N; i++) { lgA[i] = 0; lgPos[i * 3 + 1] = -999; } lgGeo.attributes.ipos.needsUpdate = lgGeo.attributes.icol.needsUpdate = lgGeo.attributes.isz.needsUpdate = lgGeo.attributes.ial.needsUpdate = true; lgI = 0; }
const _ld = V3();
// v10.6: light lying on the snow — headlight beams, red tail glow, lamp pools (one instanced draw call)
const GP_N = 420, gpPos = new Float32Array(GP_N * 4), gpCol = new Float32Array(GP_N * 4); let gpI = 0;
const beamTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const v = j / 127, u = (i - 31.5) / 31.5, w = .18 + v * .82, a = Math.max(0, 1 - Math.abs(u) / w) ** 1.6 * Math.min(1, v * 6) * (1 - v) ** 1.3 * 1.7; im.data.set([255, 255, 255, Math.min(255, a * 255)], (j * 64 + i) * 4); }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; })();
const gpMesh = (() => {
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = 0;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 0, 1, -.5, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(gpPos, 4)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(gpCol, 4));
  const m = new THREE.ShaderMaterial({ uniforms: { beam: { value: beamTex }, glow: { value: glowTex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 ip, ic; varying vec4 vC; varying vec2 vUv; varying float vK; void main(){ float L = abs(ic.a), W = fract(ip.w) * 40., kind = step(0., ic.a); float yaw = floor(ip.w) / 100.; vec2 p = vec2(position.x * W, (kind > .5 ? position.z : position.z - .5) * L); float s = sin(yaw), c = cos(yaw); vec3 wp = vec3(ip.x + p.x * c + p.y * s, ip.y, ip.z - p.x * s + p.y * c); vC = vec4(ic.rgb, 1.); vK = kind; vUv = vec2(position.x + .5, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }',
    fragmentShader: 'uniform sampler2D beam, glow; varying vec4 vC; varying vec2 vUv; varying float vK; void main(){ float a = vK > .5 ? texture2D(beam, vUv).a : texture2D(glow, vUv).a; gl_FragColor = vec4(clamp(vC.rgb * a, 0., 2.), a); }' });
  const ms = new THREE.Mesh(g, m); ms.frustumCulled = false; ms.renderOrder = 2; scene.add(ms); return ms; })();
// kind: beam (starts at x,z and runs along yaw) or pool (centred); width up to 40, intensity folded into colour
function gpool(x, y, z, yaw, len, wid, hex, k, beam) {
  if (gpI >= GP_N || k < .01) return; const o = gpI++ * 4; _gpc.setHex(hex);
  const yw = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  gpPos[o] = x; gpPos[o + 1] = y; gpPos[o + 2] = z; gpPos[o + 3] = Math.floor(yw * 100) + Math.min(.999, wid / 40);
  gpCol[o] = _gpc.r * k; gpCol[o + 1] = _gpc.g * k; gpCol[o + 2] = _gpc.b * k; gpCol[o + 3] = beam ? len : -len;
}
const _gpc = new THREE.Color();
function flushPools() { const g = gpMesh.geometry; g.instanceCount = gpI; g.attributes.ip.needsUpdate = g.attributes.ic.needsUpdate = true; gpI = 0; }
function collectGlows() {
  const n = TOD.night, cx = camera.position.x, cz = camera.position.z;
  if (n > .05 && !P.inside) {
    const gk = Q.post ? 1 : .8;
    for (const p of props) { if (p.t !== 'lamp' || p.broken) continue; if (Math.abs(p.x - cx) + Math.abs(p.z - cz) > 110) continue; _ld.set(0, 5.18, 1.1).applyQuaternion(p.q); gpool(p.x + _ld.x, groundY(p.x + _ld.x, p.z + _ld.z) + .05, p.z + _ld.z, 0, 11, 11, 0xffc46b, n * .55 * gk, false); }
    for (const c of cars) {
      if (!c.g.visible || c.dead || c.tumble || Math.abs(c.x - cx) + Math.abs(c.z - cz) > 120) continue; const T = c.T, gy = c.y + .06;
      if (c.hl.visible) for (const sd of [-1, 1]) { const [hx, hz] = toWorld(c, sd * (T.W / 2 - .35), T.L / 2 + .2); gpool(hx, gy, hz, c.yaw + sd * .06, 17, 7, 0xfff1d0, n * .95 * gk, true); }
      if (c.tl.visible) { const [tx, tz] = toWorld(c, 0, -T.L / 2 - .9); gpool(tx, gy, tz, c.yaw, 3.2, T.W + 1.6, 0xff1a10, n * (c.brake || c.thr < 0 ? .75 : .38) * gk, false); }
    }
  }
  flushPools();
  if (n > .05) for (const p of props) { if (p.t !== 'lamp' || p.broken) continue; if (Math.abs(p.x - cx) + Math.abs(p.z - cz) > 140) continue; _ld.set(0, 5.18, 1.1).applyQuaternion(p.q); lg(p.x + _ld.x, p.y + _ld.y, p.z + _ld.z, 0xffd27a, 3.2, n * .9); }
  for (const c of cars) {
    if (!c.g.visible || c.dead || c.tumble) continue; const T = c.T, s = Math.sin(c.yaw), co = Math.cos(c.yaw);
    for (const sd of [-1, 1]) {
      const x = sd * (T.W / 2 - .32);
      if (c.hl.visible && (n > .1 || c.driver === 'cop')) { const [hx, hz] = toWorld(c, x, T.L / 2 + .1); lg(hx, c.y + T.belt - T.hood - .23, hz, 0xfff6d5, 1.1, .3 + n * .6); }
      if (c.tl.visible) { const [tx, tz] = toWorld(c, x, -T.L / 2 - .1); lg(tx, c.y + T.belt - .26, tz, 0xff2020, (c.brake || c.thr < 0 ? .45 + n * .6 : .3 + n * .4), .12 + n * .6 + (c.brake ? .25 + n * .25 : 0)); }
    }
    if (c.lights && (c.driver || c.type === 'plow')) { const on = Math.floor(GT.t * 6) % 2; const pl = c.type === 'plow' || c.type === 'dozer'; const [lx2, lz2] = toWorld(c, pl ? 0 : on ? -.3 : .3, c.lights[0].position.z); lg(lx2, c.y + T.roof + .2, lz2, pl ? 0xffa000 : on ? 0xff1744 : 0x2979ff, pl ? (on ? 3 : 1.5) : 3.5, .9); }
  }
}
