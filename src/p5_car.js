
/* =================== CARS: models =================== */
const CARS = {
  sedan: { name: 'Лада Седан', L: 4.3, W: 1.8, belt: .95, roof: 1.42, cr: -1.45, cf: .75, rs: .45, fs: .6, hood: .08, wb: 2.5, mass: 1100, acc: 9, vmax: 34, grip: 15, steer: .55, hp: 100, price: 3000 },
  taxi: { name: 'Такси', L: 4.4, W: 1.82, belt: .95, roof: 1.42, cr: -1.45, cf: .75, rs: .45, fs: .6, hood: .08, wb: 2.6, mass: 1150, acc: 9.5, vmax: 35, grip: 15, steer: .55, hp: 100, col: 0xfdd835 },
  police: { name: 'Полиция', L: 4.7, W: 1.9, belt: .98, roof: 1.47, cr: -1.55, cf: .8, rs: .5, fs: .62, hood: .08, wb: 2.8, mass: 1500, acc: 13, vmax: 44, grip: 18, steer: .55, hp: 150, col: 0xf5f5f5 },
  sport: { name: 'Спорткар', L: 4.4, W: 1.95, belt: .8, roof: 1.18, cr: -1.3, cf: .55, rs: .7, fs: .75, hood: .1, wb: 2.6, mass: 1250, acc: 17, vmax: 55, grip: 20, steer: .5, hp: 90, price: 12000 },
  gelik: { name: 'Гелик Мелстроя', L: 4.7, W: 2.0, belt: 1.15, roof: 1.95, cr: -1.9, cf: .65, rs: .08, fs: .3, hood: .0, wb: 2.85, mass: 2400, acc: 12, vmax: 44, grip: 16, steer: .52, hp: 230, price: 25000, col: 0x111111, boxy: true },
  van: { name: 'Газель', L: 5.4, W: 2.05, belt: 1.2, roof: 2.45, cr: -2.6, cf: 1.6, rs: .02, fs: .55, hood: .25, wb: 3.3, mass: 2200, acc: 7, vmax: 28, grip: 13, steer: .5, hp: 160, boxy: true, vanBody: true },
  gt: { name: 'Мелстрой GT', L: 4.6, W: 2.0, belt: .72, roof: 1.1, cr: -1.25, cf: .5, rs: .8, fs: .8, hood: .12, wb: 2.7, mass: 1300, acc: 22, vmax: 66, grip: 23, steer: .5, hp: 110, col: 0xffb300 },
  plow: { name: 'Снегоуборщик', L: 6.2, W: 2.3, belt: 1.35, roof: 2.9, cr: -2.9, cf: 1.9, rs: .02, fs: .35, hood: .3, wb: 3.6, mass: 5200, acc: 6, vmax: 22, grip: 14, steer: .45, hp: 400, boxy: true, vanBody: true, col: 0xff8f00 },
  dozer: { name: 'Бульдозер Сани', L: 6.4, W: 3, belt: 1.6, roof: 3.4, cr: -1.6, cf: 1.2, rs: .02, fs: .2, hood: .2, wb: 3.8, mass: 9000, acc: 3, vmax: 6.5, grip: 20, steer: .5, hp: 450, boxy: true, vanBody: true, col: 0xffc400 },
  swat: { name: 'Спецназ', L: 5.4, W: 2.1, belt: 1.25, roof: 2.5, cr: -2.6, cf: 1.5, rs: .02, fs: .4, hood: .2, wb: 3.3, mass: 3000, acc: 10, vmax: 36, grip: 16, steer: .5, hp: 320, boxy: true, vanBody: true, col: 0x1a237e },
};
const CAR_COLS = [0xc62828, 0x1565c0, 0x2e7d32, 0xeeeeee, 0x424242, 0x6a1b9a, 0xef6c00, 0x00838f, 0x9e9d24, 0x795548, 0x90a4ae, 0x0d47a1, 0x880e4f];
const STD = Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
const glassMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x0c141c, metalness: .9, roughness: .04, envMapIntensity: 1.4 }) : new THREE.MeshPhongMaterial({ color: 0x1c2a38, specular: 0x99aacc, shininess: 120 });
const plastic = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .55 }) : new THREE.MeshLambertMaterial({ color: 0x1d1d1d });
const chromeMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xdde3e6, metalness: 1, roughness: .12 }) : new THREE.MeshPhongMaterial({ color: 0xcfd8dc, specular: 0xffffff, shininess: 90 });
const burntMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 1 }) : new THREE.MeshLambertMaterial({ color: 0x1a1816 });
const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.3) }), tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, .05, .04) });
const WHEEL_CAP = 240;
const tireMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.37, .37, .26, 16).rotateZ(Math.PI / 2), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .92 }) : new THREE.MeshLambertMaterial({ color: 0x151515 }), WHEEL_CAP);
const rimMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .22, .28, 10).rotateZ(Math.PI / 2), chromeMat, WHEEL_CAP);
for (const m of [tireMesh, rimMesh]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
const geoCache = {};
function carGeos(type) {
  if (geoCache[type]) return geoCache[type];
  const T = CARS[type], L = T.L, W = T.W, hl = L / 2;
  const body = new THREE.Shape();
  if (T.vanBody) { body.moveTo(-hl, .32); body.lineTo(-hl, T.roof - .05); body.lineTo(T.cf - .2, T.roof - .05); body.lineTo(T.cf + .25, T.belt + .05); body.lineTo(hl - .1, T.belt - T.hood); body.lineTo(hl, T.belt - T.hood - .2); body.lineTo(hl, .32); }
  else { body.moveTo(-hl, .32); body.lineTo(-hl, T.belt - .12); body.lineTo(-hl + .2, T.belt); body.lineTo(T.cf, T.belt - .02); body.lineTo(hl - .25, T.belt - T.hood); body.lineTo(hl, T.belt - T.hood - .18); body.lineTo(hl, .32); }
  body.lineTo(-hl, .32);
  const bg = new THREE.ExtrudeGeometry(body, { depth: W, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, curveSegments: 4, steps: 3 });
  bg.translate(0, 0, -W / 2); bg.rotateY(-Math.PI / 2);
  const cab = new THREE.Shape(); const cr = T.cr, cf = T.cf;
  if (T.vanBody) { cab.moveTo(T.cf - .15, T.belt + .02); cab.lineTo(T.cf - .15, T.roof - .1); cab.lineTo(T.cf - .1, T.roof - .1); cab.lineTo(T.cf + .2, T.belt + .02); }
  else { cab.moveTo(cr, T.belt - .02); cab.lineTo(cr + T.rs, T.roof); cab.lineTo(cf - T.fs, T.roof); cab.lineTo(cf, T.belt - .02); }
  const cg = new THREE.ExtrudeGeometry(cab, { depth: W - .14, bevelEnabled: false }); cg.translate(0, 0, -(W - .14) / 2); cg.rotateY(-Math.PI / 2);
  // roof + pillar (body coloured)
  const rb = new GeoBatch();
  if (!T.vanBody) { const r0 = cr + T.rs, r1 = cf - T.fs; rb.box(-W / 2 + .06, W / 2 - .06, T.roof, T.roof + .06, r0, r1, 1, 1); const pm = (r0 + r1) / 2 - .1; rb.box(-W / 2 + .05, W / 2 - .05, T.belt, T.roof, pm - .06, pm + .06, 1, 1); }
  else { rb.box(-W / 2 + .05, W / 2 - .05, T.belt + .4, T.belt + .9, -hl + .2, T.cf - .3, 1, 1); }
  const lb = new GeoBatch(), tb = new GeoBatch();
  for (const s of [-1, 1]) { const x = s * (W / 2 - .32); lb.box(x - .2, x + .2, T.belt - T.hood - .32, T.belt - T.hood - .14, hl + .02, hl + .06); tb.box(x - .2, x + .2, T.belt - .35, T.belt - .17, -hl - .06, -hl - .02); }
  const fb = new THREE.BoxGeometry(W + .04, .22, .22); fb.translate(0, .42, hl + .05);
  const rbm = new THREE.BoxGeometry(W + .04, .22, .22); rbm.translate(0, .42, -hl - .05);
  return geoCache[type] = { bg, cg, roof: rb, lb, tb, fb, rbm };
}
const _cm = new THREE.Matrix4();
function makeCar(type, col) {
  const T = CARS[type]; col = col ?? T.col ?? pick(CAR_COLS);
  const G0 = carGeos(type);
  const g = new THREE.Group();
  const bodyMat0 = Q.phys ? new THREE.MeshPhysicalMaterial({ color: col, metalness: .45, roughness: .32, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.2 })
    : Q.pbr ? new THREE.MeshStandardMaterial({ color: col, metalness: .5, roughness: .26, envMapIntensity: 1.25 }) : new THREE.MeshPhongMaterial({ color: col, specular: 0x777777, shininess: 70 });
  const bodyMat = snowTop(bodyMat0, type === 'plow' ? .5 : .85, .6, .9);
  const bodyGeo = G0.bg.clone(); const orig = bodyGeo.attributes.position.array.slice();
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.castShadow = true; body.receiveShadow = true;
  const vis = new THREE.Group(); g.add(vis); vis.add(body);
  const glass = new THREE.Mesh(G0.cg, glassMat); glass.castShadow = true; vis.add(glass);
  const roof = G0.roof.mesh(bodyMat); vis.add(roof);
  const hl = new THREE.Mesh(G0.lb.mesh(headMat, false).geometry, headMat); vis.add(hl);
  const tl = new THREE.Mesh(G0.tb.mesh(tailMat, false).geometry, tailMat); vis.add(tl);
  const fb = new THREE.Mesh(G0.fb, type === 'gelik' || type === 'swat' ? chromeMat : plastic); vis.add(fb);
  const rbm = new THREE.Mesh(G0.rbm, plastic); vis.add(rbm);
  let lights = null;
  if (type === 'police' || type === 'swat') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, .14, .3), plastic); bar.position.set(0, T.roof + .12, type === 'swat' ? 1 : -.2); vis.add(bar);
    const r = new THREE.Mesh(new THREE.BoxGeometry(.45, .16, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, .1, .15) })); r.position.set(-.3, T.roof + .14, bar.position.z); vis.add(r);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.45, .16, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(.15, .4, 2.2) })); b.position.set(.3, T.roof + .14, bar.position.z); vis.add(b);
    lights = [r, b];
    if (type === 'police') { const st = new THREE.Mesh(new THREE.BoxGeometry(T.W + .13, .3, 2.2), new STD({ color: 0x0d47a1 })); st.position.set(0, .62, -.1); vis.add(st); }
  }
  if (type === 'taxi') { const s = new THREE.Mesh(new THREE.BoxGeometry(.7, .24, .3), new STD({ color: 0xffffff, emissive: 0xfff59d, emissiveIntensity: .8 })); s.position.set(0, T.roof + .15, -.3); vis.add(s); const ch = new THREE.Mesh(new THREE.BoxGeometry(T.W + .13, .16, 3), new STD({ color: 0x111111 })); ch.position.set(0, .78, -.1); vis.add(ch); }
  if (type === 'gt' || type === 'sport') { const sp = new THREE.Mesh(new THREE.BoxGeometry(T.W - .1, .06, .45), plastic); sp.position.set(0, T.belt + .32, -T.L / 2 + .3); vis.add(sp); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.06, .3, .1), plastic); p.position.set(s * .6, T.belt + .15, -T.L / 2 + .3); vis.add(p); } }
  if (type === 'plow' || type === 'dozer') {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(T.W + .8, type === 'dozer' ? 1.6 : 1.1, .25), new STD({ color: type === 'dozer' ? 0x424242 : 0xff6d00 })); bl.position.set(0, type === 'dozer' ? .9 : .65, T.L / 2 + .5); bl.rotation.y = type === 'plow' ? -.35 : 0; bl.castShadow = true; vis.add(bl);
    const bec = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1, .1) })); bec.position.set(0, T.roof + .1, T.cf - .4); vis.add(bec); lights = [bec, bec];
    if (type === 'dozer') { for (const sd of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(.6, .9, T.L - .4), plastic); tr.position.set(sd * (T.W / 2 - .2), .45, 0); vis.add(tr); } }
  }
  if (type === 'gelik') { const sw = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .2), plastic); sw.position.set(0, 1.25, -T.L / 2 - .12); vis.add(sw); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.1, .14, .2), chromeMat); m.position.set(s * (T.W / 2 + .1), T.belt + .15, T.cf - .2); vis.add(m); } }
  if (!Q.shadow) { const bl = new THREE.Mesh(new THREE.PlaneGeometry(T.W + 1, T.L + 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); bl.position.y = .04; g.add(bl); }
  scene.add(g);
  const wx = T.W / 2 - .12, wz = T.wb / 2;
  return { type, T, g, vis, body, bodyGeo, orig, bodyMat, glass, fb, rbm, hl, tl, lights, col,
    wheelsL: [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]], spin: 0,
    x: 0, z: 0, y: 0, vy: 0, yaw: 0, vx: 0, vz: 0, w: 0, mass: T.mass, I: T.mass * (T.L * T.L + T.W * T.W) / 12,
    thr: 0, steer: 0, brake: 0, hand: false, ground: true, pitch: 0, roll: 0, hp: T.hp, driver: null, dead: false, deadT: 0, burnT: 0, dentCd: 0, lastHitBy: null, skidT: 0, glassOk: true };
}
function speedOf(c) { return Math.hypot(c.vx, c.vz); }
function fwdSpeed(c) { return c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); }

/* =================== CAR PHYSICS =================== */
const CAR_PTS = c => { const hl = c.T.L / 2, hw = c.T.W / 2; return [[-hw, hl], [hw, hl], [-hw, -hl], [hw, -hl], [0, hl + .05], [0, -hl - .05], [-hw, 0], [hw, 0], [-hw, hl * .5], [hw, hl * .5], [-hw, -hl * .5], [hw, -hl * .5]]; };
function toWorld(c, lx, lz) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw); return [c.x + lx * co + lz * s, c.z - lx * s + lz * co]; }
function toLocal(c, x, z) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return [dx * co - dz * s, dx * s + dz * co]; }
function applyImpulse(c, jx, jz, rx, rz) { c.vx += jx / c.mass; c.vz += jz / c.mass; c.w += (rz * jx - rx * jz) / c.I; }
function carPhysics(c, dt) {
  const T = c.T, s = Math.sin(c.yaw), co = Math.cos(c.yaw);
  const fx = s, fz = co, rx = -co, rz = s;
  let vF = c.vx * fx + c.vz * fz, vR = c.vx * rx + c.vz * rz;
  const gnd = groundY(c.x, c.z);
  if (c.ground) {
    const wet = TOD.rain > .3 ? .8 : 1;
    let aF = 0;
    const thr = c.dead ? 0 : c.thr;
    const spdK = c.hp < T.hp * .3 ? .55 : 1;
    if (thr > 0) aF = vF < -.5 ? T.acc * 2.2 * thr : T.acc * thr * clamp(1.15 - vF / (T.vmax * spdK), 0, 1);
    else if (thr < 0) aF = vF > .5 ? T.acc * 2.2 * thr : (vF > -9 ? T.acc * .6 * thr : 0);
    if (c.brake) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 22);
    if (c.dead) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 6);
    aF -= vF * .12 + vF * Math.abs(vF) * .0009;
    vF += aF * dt;
    const grip = T.grip * wet * (c.hand ? .22 : 1) * (c.dead ? 2 : 1);
    const dR = clamp(vR, -grip * dt, grip * dt); vR -= dR;
    const slip = Math.abs(vR);
    // yaw from steering
    const sa = c.steer * T.steer * (1 - clamp(Math.abs(vF) / 90, 0, .55));
    const tw = -vF / T.wb * Math.tan(sa) * (c.dead ? 0 : 1);
    const k = c.hand ? 2.5 : 7 * wet;
    c.w += (tw - c.w) * Math.min(1, dt * k);
    if (c.hand && Math.abs(vF) > 6) c.w += -c.steer * dt * 2.2;
    c.vx = fx * vF + rx * vR; c.vz = fz * vF + rz * vR;
    c.skid = (slip > 2.6 || (c.hand && Math.abs(vF) > 6) || (c.brake && Math.abs(vF) > 10) || (thr > .8 && vF < 6 && vF > -1 && T.acc > 12)) && !c.dead;
    // ground follow / launch
    const ny = gnd;
    if (ny < c.y - .25) { c.ground = false; } // drove off a ramp
    else { const vyG = (ny - c.y) / dt; c.vy = clamp(vyG, -3, 30); c.y = ny; }
    c.pitch = lerp(c.pitch, clamp(-aF * .006, -.06, .06) + (ramps.length ? -(groundY(c.x + fx * 1.5, c.z + fz * 1.5) - groundY(c.x - fx * 1.5, c.z - fz * 1.5)) / 3 : 0), Math.min(1, dt * 8));
    c.roll = lerp(c.roll, clamp(vR * .025 + c.w * vF * .004, -.12, .12), Math.min(1, dt * 6));
  } else {
    c.vy -= 22 * dt; c.y += c.vy * dt; c.w *= Math.pow(.6, dt); c.skid = false;
    c.pitch = lerp(c.pitch, clamp(-c.vy * .035, -.5, .5), Math.min(1, dt * 2));
    if (c.y <= gnd) {
      if (c.vy < -7) { sfx('thud', volAt(c.x, c.z)); sparks(c.x, c.y + .2, c.z, 8); damageCar(c, (-c.vy - 7) * 3, null); shakeIf(c, .3); }
      c.y = gnd; c.vy = 0; c.ground = true;
      if (c.airT > .5 && c.driver === 'player') stuntLand(c.airT);
      c.airT = 0;
    } else c.airT = (c.airT || 0) + dt;
  }
  c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.w * dt;
  if (c.y > 6 + gnd && c.vy > 0) c.vy *= .98;
  carVsWorld(c);
  c.x = clamp(c.x, -LIMIT + 2, LIMIT - 2); c.z = clamp(c.z, -LIMIT + 2, LIMIT - 2);
  // skid marks + tire smoke
  if (c.skid && c.ground) {
    c.skidT += dt; if (c.skidT > .04) { c.skidT = 0; for (const [lx, lz] of [c.wheelsL[2], c.wheelsL[3]]) { const [wx, wz] = toWorld(c, lx, lz); skid(wx, wz, -c.yaw); if (Math.random() < .5) smoke(wx, .3, wz, 0xdddddd, 2.2, 1); } }
  }
  if (c.dentCd > 0) c.dentCd -= dt;
}
function shakeIf(c, a) { if (c === P.car) shakeT = Math.max(shakeT, a); }
const _pb = { x: 0, z: 0 };
function carVsWorld(c) {
  const pts = CAR_PTS(c); const yy = c.y + .5;
  for (const [lx, lz] of pts) {
    const [px, pz] = toWorld(c, lx, lz);
    const b = pointBlocked(px, pz, yy); if (!b) continue;
    const e = [px - b.minx, b.maxx - px, pz - b.minz, b.maxz - pz], m = Math.min(...e);
    const n = m === e[0] ? [-1, 0] : m === e[1] ? [1, 0] : m === e[2] ? [0, -1] : [0, 1];
    if (m > 2.5) continue; // deep inside — ignore (spawn glitch)
    c.x += n[0] * (m + .01); c.z += n[1] * (m + .01);
    const rx = px - c.x, rz = pz - c.z;
    const vpx = c.vx + c.w * rz, vpz = c.vz - c.w * rx, vn = vpx * n[0] + vpz * n[1];
    if (vn < 0) {
      const rxn = rz * n[0] - rx * n[1], j = -(1.35) * vn / (1 / c.mass + rxn * rxn / c.I);
      applyImpulse(c, n[0] * j, n[1] * j, rx, rz);
      // tangential friction
      const tx = -n[1], tz = n[0], vt = vpx * tx + vpz * tz; applyImpulse(c, -tx * vt * c.mass * .15, -tz * vt * c.mass * .15, rx, rz);
      impactFx(c, -vn, px, pz, lx, lz, b.tag === 'tree' || b.tag === 'pole' ? 'metal' : 'crash');
    }
  }
}
function impactFx(c, sp, px, pz, lx, lz, snd = 'crash') {
  if (sp < 3) return;
  const v = volAt(px, pz) * Math.min(1.2, sp / 18);
  if (sp > 5) { sfx(snd, v); sparks(px, c.y + .6, pz, Math.min(12, sp | 0)); }
  if (sp > 6) { damageCar(c, (sp - 5) * 2.4, c.driver === 'player' ? 'player' : null); dent(c, lx, lz, (sp - 5) * .025); shakeIf(c, Math.min(.5, sp / 40)); }
  if (sp > 9 && c.glassOk && c.hp < c.T.hp * .5) { c.glassOk = false; c.glass.material = burntGlass; sfx('glass', v); glassBurst(c.x, c.y + c.T.belt + .3, c.z); }
  if (sp > 11) detachBumper(c, lz > 0 ? 'f' : 'r', sp);
  if (sp > 8 && c.driver === 'player') { hype(Math.min(6, sp / 4), 'crash'); }
}
const burntGlass = new STD({ color: 0x0c0c0c, transparent: true, opacity: .4 });
function dent(c, lx, lz, amt) {
  if (c.dentCd > 0 || amt < .02) return; c.dentCd = .12; amt = Math.min(amt, .35);
  const pos = c.bodyGeo.attributes.position, a = pos.array, o = c.orig;
  // local -> geometry space is the same (vis group not scaled); impact point at belt height
  const iy = c.T.belt * .7, R = 1.25;
  const len = Math.hypot(lx, lz) || 1, dx = -lx / len, dz = -lz / len;
  for (let i = 0; i < a.length; i += 3) {
    const vx = a[i], vy = a[i + 1], vz = a[i + 2];
    const d = Math.hypot(vx - lx, (vy - iy) * .8, vz - lz); if (d > R) continue;
    const f = (1 - d / R) ** 2 * amt;
    let nx = vx + dx * f, ny = vy - f * .3, nz = vz + dz * f;
    const ox = o[i], oy = o[i + 1], oz = o[i + 2], dd = Math.hypot(nx - ox, ny - oy, nz - oz);
    if (dd > .5) { const k = .5 / dd; nx = ox + (nx - ox) * k; ny = oy + (ny - oy) * k; nz = oz + (nz - oz) * k; }
    a[i] = nx; a[i + 1] = ny; a[i + 2] = nz;
  }
  pos.needsUpdate = true; c.bodyGeo.computeVertexNormals();
}
function detachBumper(c, which, sp) {
  const m = which === 'f' ? c.fb : c.rbm; if (!m.parent) return;
  if (which === 'f') { c.hl.visible = false; } else c.tl.visible = false;
  m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); c.vis.remove(m);
  spawnDebris(m, wm, c.vx * .6 + rand(-2, 2), rand(2, 5), c.vz * .6 + rand(-2, 2));
  sfx('metal', volAt(c.x, c.z));
}
function carVsCar(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; const R = (a.T.L + b.T.L) / 2 + .3; if (dx * dx + dz * dz > R * R) return;
  if (Math.abs(a.y - b.y) > 2) return;
  for (const [A, B] of [[a, b], [b, a]]) {
    for (const [lx, lz] of CAR_PTS(A)) {
      const [px, pz] = toWorld(A, lx, lz); const [qx, qz] = toLocal(B, px, pz);
      const hw = B.T.W / 2 + .05, hl = B.T.L / 2 + .05; if (Math.abs(qx) > hw || Math.abs(qz) > hl) continue;
      const ex = hw - Math.abs(qx), ez = hl - Math.abs(qz);
      let nlx = 0, nlz = 0, pen; if (ex < ez) { nlx = Math.sign(qx); pen = ex; } else { nlz = Math.sign(qz); pen = ez; }
      const s = Math.sin(B.yaw), co = Math.cos(B.yaw); const nx = nlx * co + nlz * s, nz = -nlx * s + nlz * co; // world normal from B toward A's point
      const tm = A.mass + B.mass; A.x += nx * pen * B.mass / tm; A.z += nz * pen * B.mass / tm; B.x -= nx * pen * A.mass / tm; B.z -= nz * pen * A.mass / tm;
      const rax = px - A.x, raz = pz - A.z, rbx = px - B.x, rbz = pz - B.z;
      const vax = A.vx + A.w * raz, vaz = A.vz - A.w * rax, vbx = B.vx + B.w * rbz, vbz = B.vz - B.w * rbx;
      const vn = (vax - vbx) * nx + (vaz - vbz) * nz;
      if (vn < 0) {
        const ra = raz * nx - rax * nz, rb = rbz * nx - rbx * nz;
        const j = -1.3 * vn / (1 / A.mass + 1 / B.mass + ra * ra / A.I + rb * rb / B.I);
        applyImpulse(A, nx * j, nz * j, rax, raz); applyImpulse(B, -nx * j, -nz * j, rbx, rbz);
        const sp = -vn;
        const [alx, alz] = toLocal(A, px, pz);
        impactFx(A, sp * B.mass / tm * 1.6, px, pz, alx, alz); impactFx(B, sp * A.mass / tm * 1.6, px, pz, qx, qz);
        if (sp > 4) { const pl = A.driver === 'player' || B.driver === 'player'; if (pl) { A.lastHitBy = B.lastHitBy = 'player'; const other = A.driver === 'player' ? B : A; carRammed(other, sp); } }
        if (A.ai && A.ai.mode === 'lane') A.ai.bumped = 1.5; if (B.ai && B.ai.mode === 'lane') B.ai.bumped = 1.5;
      }
      return;
    }
  }
}
function damageCar(c, d, by) {
  if (c.dead || d <= 0) return; c.hp -= d;
  if (by === 'player') c.lastHitBy = 'player';
  const k = clamp(c.hp / c.T.hp, 0, 1); c.bodyMat.color.setHex(c.col).multiplyScalar(.45 + .55 * k);
  if (c.hp <= 0 && !c.burnT) { c.burnT = 5; if (c.driver === 'player') toast('🔥 Тачка горит! <b>Вылезай!</b>', 'bad'); }
}
function explodeCar(c) {
  c.dead = true; c.deadT = 0; c.burnT = 0;
  c.body.material = burntMat; c.vis.traverse(m => { if (m.isMesh && m !== c.glass) m.material = burntMat; }); c.glass.material = burntGlass;
  if (c.lights) c.lights.forEach(l => l.visible = false);
  sfx('boom', volAt(c.x, c.z) + .25);
  explosion(c.x, c.y + 1, c.z, 9, c.lastHitBy, c);
  c.vy = 7; c.ground = false; c.w += rand(-2, 2);
  if (P.car === c) { exitCar(true); }
}
function explosion(x, y, z, R, by, src) {
  for (let i = 0; i < 26; i++) fireP.emit(x + rand(-1, 1), y + rand(-.5, 1.5), z + rand(-1, 1), rand(-7, 7), rand(2, 9), rand(-7, 7), pick([0xff6f00, 0xffd54a, 0xff3d00]), rand(3, 6), rand(.4, .9), 1, 1);
  for (let i = 0; i < 14; i++) smoke(x, y + 1, z, 0x333333, rand(4, 7), rand(2, 3.5));
  debris(x, y, z, 0x2a2a2a, 10, 8);
  scorchD.add(x, groundY(x, z) + .03, z, 0, 1, 0, R * .8);
  flashLight.position.set(x, y + 2, z); flashLight.intensity = 260; shakeT = Math.max(shakeT, clamp(1 - Math.hypot(P.x - x, P.z - z) / 40, 0, .9));
  for (const ch of chars) if (!ch.dead || (ch.h.rd && ch.h.rd.on)) { const d = Math.hypot(ch.x - x, ch.z - z); if (d < R) { const k = 1 - d / R, a = Math.atan2(ch.x - x, ch.z - z); hurtChar(ch, 130 * k, 'boom', x, z, Math.sin(a) * 14 * k, 9 * k, Math.cos(a) * 14 * k); } }
  const dp = Math.hypot(P.x - x, P.z - z);
  if (!P.car && dp < R) { const k = 1 - dp / R, a = Math.atan2(P.x - x, P.z - z); hurtPlayer(85 * k); knockPlayer(Math.sin(a) * 13 * k, 8 * k, Math.cos(a) * 13 * k); }
  for (const o of cars) if (o !== src) { const d = Math.hypot(o.x - x, o.z - z); if (d < R + 1) { const k = 1 - d / (R + 1), a = Math.atan2(o.x - x, o.z - z); o.vx += Math.sin(a) * 12 * k; o.vz += Math.cos(a) * 12 * k; o.vy = 5 * k; o.ground = false; o.w += rand(-2, 2) * k; damageCar(o, 70 * k, by); } }
  propsExplosion(x, z, R);
  if (by === 'player') { addCrime('explosion', x, z); hype(10, 'boom'); }
}
const flashLight = new THREE.PointLight(0xffa040, 0, 40, 1.5); scene.add(flashLight);

/* ---------- per-frame visual update ---------- */
const _cq = new THREE.Quaternion(), _ce = new THREE.Euler();
let wheelI = 0;
function placeCar(c, dt) {
  const near = Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z) < 230;
  c.g.visible = near;
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.yaw, 0);
  c.vis.rotation.set(c.pitch, 0, c.roll);
  if (c.lights && !c.dead) { const on = Math.floor(GT.t * 6) % 2; c.lights[0].visible = !!on; c.lights[1].visible = !on; }
  const vF = fwdSpeed(c); c.spin += vF * dt / .37;
  if (!near) return;
  c.g.updateMatrixWorld(true);
  for (let i = 0; i < 4 && wheelI < WHEEL_CAP; i++) {
    const [lx, lz] = c.wheelsL[i];
    _ce.set(c.spin, i < 2 ? -c.steer * c.T.steer : 0, 0); _cq.setFromEuler(_ce);
    _m4.compose(_vA.set(lx, .37, lz), _cq, _sc.set(1, 1, 1)); _m4.premultiply(c.g.matrixWorld);
    tireMesh.setMatrixAt(wheelI, _m4); rimMesh.setMatrixAt(wheelI, _m4); wheelI++;
  }
}
function flushWheels() { tireMesh.count = rimMesh.count = wheelI; tireMesh.instanceMatrix.needsUpdate = rimMesh.instanceMatrix.needsUpdate = true; }
