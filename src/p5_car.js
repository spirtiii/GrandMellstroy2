
/* =================== CARS: models =================== */
const CARS = {
  sedan: { name: 'Лада Седан', L: 4.3, W: 1.8, belt: .95, roof: 1.42, cr: -1.45, cf: .75, rs: .45, fs: .6, hood: .08, wb: 2.5, mass: 1100, acc: 9, vmax: 34, grip: 15, steer: .55, hp: 100, price: 3000 },
  taxi: { name: 'Такси', L: 4.4, W: 1.82, belt: .95, roof: 1.42, cr: -1.45, cf: .75, rs: .45, fs: .6, hood: .08, wb: 2.6, mass: 1150, acc: 9.5, vmax: 35, grip: 15, steer: .55, hp: 100, col: 0xfdd835 },
  police: { name: 'Полиция', L: 4.7, W: 1.9, belt: .98, roof: 1.47, cr: -1.55, cf: .8, rs: .5, fs: .62, hood: .08, wb: 2.8, mass: 1500, acc: 13, vmax: 44, grip: 18, steer: .55, hp: 150, col: 0xf5f5f5 },
  sport: { name: 'Спорткар', L: 4.4, W: 1.95, belt: .8, roof: 1.18, cr: -1.3, cf: .55, rs: .7, fs: .75, hood: .1, wb: 2.6, mass: 1250, acc: 17, vmax: 55, grip: 20, steer: .5, hp: 90, price: 12000 },
  gelik: { name: 'Гелик Мелстроя', wr: 0.42, L: 4.7, W: 2.0, belt: 1.15, roof: 1.95, cr: -1.9, cf: .65, rs: .08, fs: .3, hood: .0, wb: 2.85, mass: 2400, acc: 12, vmax: 44, grip: 16, steer: .52, hp: 230, price: 25000, col: 0x111111, boxy: true },
  van: { name: 'Газель', wr: 0.4, L: 5.4, W: 2.05, belt: 1.2, roof: 2.45, cr: -2.6, cf: 1.6, rs: .02, fs: .55, hood: .25, wb: 3.3, mass: 2200, acc: 7, vmax: 28, grip: 13, steer: .5, hp: 160, boxy: true, vanBody: true },
  gt: { name: 'Мелстрой GT', L: 4.6, W: 2.0, belt: .72, roof: 1.1, cr: -1.25, cf: .5, rs: .8, fs: .8, hood: .12, wb: 2.7, mass: 1300, acc: 22, vmax: 66, grip: 23, steer: .5, hp: 110, col: 0xffb300 },
  plow: { name: 'Снегоуборщик', wr: 0.52, L: 6.2, W: 2.3, belt: 1.35, roof: 2.9, cr: -2.9, cf: 1.9, rs: .02, fs: .35, hood: .3, wb: 3.6, mass: 5200, acc: 6, vmax: 22, grip: 14, steer: .45, hp: 400, boxy: true, vanBody: true, col: 0xff8f00 },
  dozer: { name: 'Бульдозер Сани', L: 6.4, W: 3, belt: 1.6, roof: 3.4, cr: -1.6, cf: 1.2, rs: .02, fs: .2, hood: .2, wb: 3.8, mass: 9000, acc: 3, vmax: 6.5, grip: 20, steer: .5, hp: 450, boxy: true, vanBody: true, col: 0xffc400 },
  bus: { name: 'Автобус', wr: 0.5, L: 11, W: 2.5, belt: 1.35, roof: 3.0, cr: -5.2, cf: 4.9, rs: .02, fs: .3, hood: .05, wb: 6.2, mass: 11000, acc: 5, vmax: 18, grip: 14, steer: .5, hp: 500, boxy: true, vanBody: true, col: 0xf2f2f2 },
  oka: { name: 'Ока', wr: 0.31, L: 3.3, W: 1.55, belt: .9, roof: 1.42, cr: -1.05, cf: .5, rs: .28, fs: .55, hood: .06, wb: 2.05, mass: 650, acc: 7.5, vmax: 29, grip: 13, steer: .6, hp: 60, boxy: true },
  uaz: { name: 'УАЗ «Буханка»', wr: 0.42, L: 4.4, W: 2.0, belt: 1.15, roof: 2.2, cr: -2.1, cf: 1.25, rs: .05, fs: .35, hood: .14, wb: 2.6, mass: 1900, acc: 8, vmax: 31, grip: 16, steer: .52, hp: 190, boxy: true, vanBody: true, col: 0x5d7a4a },
  kamaz: { name: 'КамАЗ', wr: 0.55, L: 7.6, W: 2.5, belt: 1.65, roof: 3.15, cr: -3.7, cf: 2.3, rs: .02, fs: .3, hood: .1, wb: 4.6, mass: 8000, acc: 5.5, vmax: 25, grip: 15, steer: .45, hp: 340, boxy: true, vanBody: true, col: 0xff7f00 },
  limo: { name: 'Лимузин', wr: 0.37, L: 7.0, W: 1.95, belt: .95, roof: 1.45, cr: -2.6, cf: 1.15, rs: .4, fs: .6, hood: .08, wb: 4.9, mass: 2600, acc: 9, vmax: 38, grip: 15, steer: .5, hp: 170, col: 0xf5f5f5, price: 18000 },
  ambulance: { name: 'Скорая', wr: 0.4, L: 5.4, W: 2.05, belt: 1.2, roof: 2.45, cr: -2.6, cf: 1.6, rs: .02, fs: .55, hood: .25, wb: 3.3, mass: 2300, acc: 9, vmax: 34, grip: 14, steer: .5, hp: 200, boxy: true, vanBody: true, col: 0xf5f5f5 },
  swat: { name: 'Спецназ', wr: 0.44, L: 5.4, W: 2.1, belt: 1.25, roof: 2.5, cr: -2.6, cf: 1.5, rs: .02, fs: .4, hood: .2, wb: 3.3, mass: 3000, acc: 10, vmax: 36, grip: 16, steer: .5, hp: 320, boxy: true, vanBody: true, col: 0x1a237e },
};
const CAR_COLS = [0xc62828, 0x1565c0, 0x2e7d32, 0xeeeeee, 0x424242, 0x6a1b9a, 0xef6c00, 0x00838f, 0x9e9d24, 0x795548, 0x90a4ae, 0x0d47a1, 0x880e4f];
const STD = Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
const glassMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x0c141c, metalness: .9, roughness: .04, envMapIntensity: 1.4 }) : new THREE.MeshPhongMaterial({ color: 0x1c2a38, specular: 0x99aacc, shininess: 120 });
const plastic = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .55 }) : new THREE.MeshLambertMaterial({ color: 0x1d1d1d });
const chromeMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xdde3e6, metalness: 1, roughness: .12 }) : new THREE.MeshPhongMaterial({ color: 0xcfd8dc, specular: 0xffffff, shininess: 90 });
const burntMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 1 }) : new THREE.MeshLambertMaterial({ color: 0x1a1816 });
const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.3) }), tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, .05, .04) });
const WHEEL_CAP = 240;
const tyreMat = Q.pbr ? new THREE.MeshStandardMaterial({ map: TX('tyre.webp', 1, true), roughness: .9 }) : new THREE.MeshLambertMaterial({ map: TX('tyre.webp', 1, true) });
const rimFaceMat = Q.pbr ? new THREE.MeshStandardMaterial({ map: TX('rim.webp', 1, true), metalness: .85, roughness: .25 }) : new THREE.MeshLambertMaterial({ map: TX('rim.webp', 1, true) });
const tyreGeo = new THREE.CylinderGeometry(.37, .37, .26, 18, 1, false).rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(.3, .3, .27, 18).rotateZ(Math.PI / 2);
const tireMesh = new THREE.InstancedMesh(tyreGeo, tyreMat, WHEEL_CAP);
const rimMesh = new THREE.InstancedMesh(rimGeo, [plastic, rimFaceMat, rimFaceMat], WHEEL_CAP);
for (const m of [tireMesh, rimMesh]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
rimMesh.setColorAt(0, new THREE.Color(1, 1, 1)); for (let i = 1; i < WHEEL_CAP; i++) rimMesh.setColorAt(i, new THREE.Color(1, 1, 1));
const _rimC = new THREE.Color();
const geoCache = {};
const BOT = .32;
function topY(T, z) {
  const hl = T.L / 2, b = T.belt, r = T.roof;
  if (T.vanBody) {
    if (z < T.cf - .2) return r - .05;
    if (z < T.cf + .25) return r - .05 + (b + .05 - (r - .05)) * (z - (T.cf - .2)) / .45;
    if (z < hl - .1) return b + .05 + (b - T.hood - b - .05) * (z - T.cf - .25) / Math.max(.01, hl - .1 - T.cf - .25);
    return b - T.hood - .2;
  }
  const { cr, cf, rs, fs } = T;
  if (z < -hl + .2) return b - .12 + .12 * (z + hl) / .2;
  if (z < cr) return b;
  if (z < cr + rs) return b + (r - b) * (z - cr) / rs;
  if (z < cf - fs) return r;
  if (z < cf) return r + (b - .02 - r) * (z - (cf - fs)) / fs;
  if (z < hl - .25) return b - .02 + (b - T.hood - (b - .02)) * (z - cf) / Math.max(.01, hl - .25 - cf);
  return b - T.hood - .18 * (z - (hl - .25)) / .25;
}
// body cross-section helpers shared by the body mesh and the detachable panels
function ynOf(T, top, yy) { const bl = T.belt; return yy <= bl ? .6 * (yy - BOT) / (bl - BOT) : .6 + .4 * (yy - bl) / Math.max(.02, top - bl); }
// v10.4: rounded shoulders — the roof edge and the top of the sides drop together, so the body is no longer a box
function roundDrop(T, s, yn) { const R = T.boxy ? .035 : .085; return R * Math.min(1, s * s * s * s) * clamp((yn - .78) / .22, 0, 1) ** 2; }
function halfW(T, zz, yy, top, yn) {
  const L = T.L, above = yy > T.belt ? clamp((yy - T.belt) / Math.max(.05, top - T.belt), 0, 1) : 0;
  const endK = 1 - .11 * smooth(clamp((Math.abs(zz) - (L / 2 - .85)) / .85, 0, 1)) ** 1.6; // v10.4: rounder nose and tail in plan view
  return T.W * endK * (1 - (T.boxy ? .05 : .14) * above) * (1 - .05 * (1 - smooth(clamp(yn * 4, 0, 1)))) / 2;
}
// a side panel (door) or top panel (hood/trunk) that follows the body surface, with the same atlas UVs
function panelGeo(T, kind, side, z0, z1, y0, topOff, piv) {
  const NZ = 6, NY = 8, pos = [], uv = [], idx = [], L = T.L;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NZ; i++) {
    const zz = z0 + (z1 - z0) * i / NZ, top = topY(T, zz);
    let x, y, u, v;
    if (kind === 'side') {
      y = y0 + (top - topOff - y0) * j / NY; const yn = ynOf(T, top, y); x = side * (halfW(T, zz, y, top, yn) + .012); y -= roundDrop(T, 1, yn);
      u = side > 0 ? 1 - (zz + L / 2) / L : (zz + L / 2) / L; v = (side > 0 ? .5 : .75) + yn * .25;
    } else {
      const w = halfW(T, zz, top, top, 1) * .92; x = -w + 2 * w * j / NY; y = top + .012 - (T.boxy ? .035 : .085) * Math.min(1, (x / halfW(T, zz, top, top, 1)) ** 4);
      u = .5 + x / (2 * halfW(T, zz, top, top, 1)); v = .25 + (zz / L + .5) * .25;
    }
    pos.push(x - piv[0], y - piv[1], zz - piv[2]); uv.push(clamp(u, .001, .999), clamp(v, .001, .999));
  }
  const flipW = kind === 'side' ? side < 0 : true;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NZ; i++) { const a = j * (NZ + 1) + i, b = a + 1, c = a + NZ + 1, d = c + 1; if (flipW) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// which panels a body type has: [name, kind, side, z0, z1]
function panelLayout(T, type) {
  const hl = T.L / 2, out = [];
  if (type === 'dozer') return out;
  if (T.vanBody) {
    for (const sd of [-1, 1]) out.push(['door' + (sd < 0 ? 'L' : 'R'), 'side', sd, T.cf - .15, Math.min(hl - .55, T.cf + .85)]);
    out.push(['hood', 'top', 0, T.cf + .3, hl - .15]);
    return out;
  }
  const pm = (T.cr + T.rs + T.cf - T.fs) / 2 - .1, coupe = type === 'sport' || type === 'gt';
  for (const sd of [-1, 1]) {
    const S = sd < 0 ? 'L' : 'R';
    if (coupe) out.push(['door' + S, 'side', sd, T.cr + .35, T.cf + .05]);
    else { out.push(['doorF' + S, 'side', sd, pm + .03, T.cf + .05]); out.push(['doorB' + S, 'side', sd, T.cr + .12, pm - .01]); }
  }
  out.push(['hood', 'top', 0, T.cf + .06, hl - .14]);
  if (type !== 'gelik') out.push(['trunk', 'top', 0, -hl + .14, T.cr - .04]);
  return out;
}
const holeMat = new THREE.MeshLambertMaterial({ color: 0x141414, side: THREE.DoubleSide });
const engineMat = new THREE.MeshLambertMaterial({ color: 0x3a3a3a, side: THREE.DoubleSide });
function carGeos(type) {
  if (geoCache[type]) return geoCache[type];
  const T = CARS[type], L = T.L, W = T.W;
  const g = new THREE.BoxGeometry(1, 1, 1, 10, 6, Math.ceil(L * 3.6));
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    const zz = z * L, top = topY(T, zz), yn = y + .5, bl = T.belt, yy = yn <= .6 ? Math.min(top, BOT + yn / .6 * (bl - BOT)) : (top >= bl ? bl + (yn - .6) / .4 * (top - bl) : top);
    const w = 2 * halfW(T, zz, yy, top, yn);
    const s2 = Math.abs(nx) > .5 ? 1 : Math.abs(x * 2), yd = ny > .5 ? (T.boxy ? .035 : .085) * Math.min(1, (x * 2) ** 4) : roundDrop(T, s2, yn);
    p.setXYZ(i, x * w, yy - yd, zz);
    let u, v;
    if (nx > .5) { u = 1 - (zz + L / 2) / L; v = .5 + yn * .25; }
    else if (nx < -.5) { u = (zz + L / 2) / L; v = .75 + yn * .25; }
    else if (ny > .5) { u = x + .5; v = .25 + (z + .5) * .25; }
    else if (ny < -.5) { u = .995; v = .003; }
    else if (nz > .5) { u = (x + .5) * .5; v = clamp((yy - BOT) / Math.max(.05, top - BOT), 0, 1) * .25; } // v10.4: the whole nose texture fits the real nose height (headlights were squashed into one line)
    else { u = .5 + (.5 - x) * .5; v = clamp((yy - BOT) / Math.max(.05, top - BOT), 0, 1) * .25; }
    uv.setXY(i, clamp(u, .001, .999), clamp(v, .001, .999));
  }
  g.computeVertexNormals();
  // bumpers sit flush with the nose/tail instead of sticking out
  const bw = W * .9 - .02;
  const fb = rboxGeo(bw, .2, .2, .06).clone(); fb.translate(0, .44, L / 2 - .07);
  const rbm = rboxGeo(bw, .2, .2, .06).clone(); rbm.translate(0, .44, -L / 2 + .07);
  const panels = panelLayout(T, type).map(([name, kind, side, z0, z1]) => {
    const y0 = BOT + .07;
    const piv = kind === 'side' ? [side * halfW(T, z1, T.belt, topY(T, z1), .6), (y0 + T.belt) / 2, z1] : name === 'hood' ? [0, topY(T, z0), z0] : [0, topY(T, z1), z1];
    const geo = panelGeo(T, kind, side, z0, z1, y0, kind === 'side' ? .04 : 0, piv);
    const hole = panelGeo(T, kind, side, z0 + .02, z1 - .02, y0 + .02, kind === 'side' ? .06 : 0, [0, 0, 0]);
    { const a = hole.attributes.position; for (let i = 0; i < a.count; i++) { if (kind === 'side') a.setX(i, a.getX(i) - side * .007); else a.setY(i, a.getY(i) - .007); } }
    return { name, kind, side, z0, z1, piv, geo, hole };
  });
  return geoCache[type] = { body: g, fb, rbm, panels };
}
// car paint shader: albedo alpha = paint mask, ORM: R window, G rough, B metal, A lights
function carMaterial(type, col) {
  const u = { uOrm: { value: TX('car_' + type + '_orm.webp') }, uPaint: { value: new THREE.Color(col) }, uLight: { value: 0 }, uDirt: { value: 0 }, uBroken: { value: 0 } };
  const P0 = { map: TX('car_' + type + '.webp', 1, true), color: 0xffffff };
  const m = Q.phys ? new THREE.MeshPhysicalMaterial({ ...P0, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.2 }) : Q.pbr ? new THREE.MeshStandardMaterial({ ...P0, envMapIntensity: 1.25 }) : new THREE.MeshLambertMaterial(P0);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uOrm; uniform vec3 uPaint; uniform float uLight, uDirt, uBroken;')
      .replace('#include <map_fragment>', `vec4 ct = texture2D(map, vMapUv); vec4 co = texture2D(uOrm, vMapUv);
        vec3 base = mix(ct.rgb, ct.rgb * uPaint, ct.a);
        float crack = step(.8, fract(sin(dot(floor(vMapUv * vec2(160., 80.)), vec2(12.9898, 78.233))) * 43758.5));
        base = mix(base, vec3(.55, .6, .65) * (.6 + crack * .6), co.r * uBroken * .85);
        base *= 1. - uDirt * .62 * (.35 + .65 * ct.a);
        diffuseColor.rgb *= base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(co.g, .26 + uDirt * .5, ct.a); roughnessFactor = mix(roughnessFactor, .75, co.r * uBroken);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(co.b, .45 * (1. - uDirt), ct.a); metalnessFactor *= 1. - co.r * uBroken * .8;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ct.rgb * co.a * uLight * 2.6;');
  };
  m.customProgramCacheKey = () => 'carpaint' + (Q.phys ? 'p' : Q.pbr ? 's' : 'l');
  m.userData.u = u; m.side = THREE.DoubleSide;
  return snowTop(m, type === 'plow' ? .45 : .32, .78, .96);
}
function makeCar(type, col) {
  const T = CARS[type]; col = col ?? T.col ?? pick(CAR_COLS);
  const G0 = carGeos(type);
  const g = new THREE.Group(), vis = new THREE.Group(); g.add(vis);
  const bodyMat = carMaterial(type, col);
  const bodyGeo = G0.body.clone(); const orig = bodyGeo.attributes.position.array.slice();
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.castShadow = true; body.receiveShadow = true; vis.add(body);
  const panels = G0.panels.map(pd => {
    const piv = new THREE.Group(); piv.position.set(...pd.piv); vis.add(piv);
    const geo = pd.geo.clone(); const m = new THREE.Mesh(geo, bodyMat); m.castShadow = false; m.renderOrder = 1; piv.add(m); // drawn after the body: on 16-bit depth phones the overlay used to flicker
    const hole = new THREE.Mesh(pd.hole, pd.name === 'hood' ? engineMat : holeMat); hole.visible = false; vis.add(hole);
    return { ...pd, pivot: piv, mesh: m, holeM: hole, orig: geo.attributes.position.array.slice(), hp: pd.kind === 'side' ? 70 : 60, ang: 0, loose: false, off: false, lz: (pd.z0 + pd.z1) / 2, lx: pd.side * T.W / 2 };
  });
  const bmpMat = type === 'gelik' || type === 'swat' ? chromeMat : plastic;
  const fb = new THREE.Mesh(G0.fb, bmpMat); vis.add(fb);
  const rbm = new THREE.Mesh(G0.rbm, plastic); vis.add(rbm);
  const paintSolid = Q.pbr ? new THREE.MeshStandardMaterial({ color: col, metalness: .45, roughness: .3 }) : new THREE.MeshLambertMaterial({ color: col });
  const mirrors = [];
  if (!['bus', 'dozer', 'plow'].includes(type)) for (const sd of [-1, 1]) {
    const m = new THREE.Group(); const arm = new THREE.Mesh(new THREE.BoxGeometry(.12, .05, .06), plastic); arm.position.x = sd * .06; m.add(arm);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(.08, .13, .2), paintSolid); hd.position.set(sd * .14, .04, 0); m.add(hd);
    m.position.set(sd * (T.W / 2 - .02), T.belt + .08, T.vanBody ? T.cf + .1 : T.cf - .12); vis.add(m); mirrors.push(m);
  }
  let lights = null, extra = [];
  if (type === 'police' || type === 'swat' || type === 'ambulance') {
    const z = type === 'swat' ? 1 : type === 'ambulance' ? T.cf - .5 : (T.cr + T.rs + T.cf - T.fs) / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, .12, .3), plastic); bar.position.set(0, T.roof + .07, z); vis.add(bar);
    const r = new THREE.Mesh(new THREE.BoxGeometry(.46, .14, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, .1, .15) })); r.position.set(-.3, T.roof + .13, z); vis.add(r);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.46, .14, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(.15, .4, 2.2) })); b.position.set(.3, T.roof + .13, z); vis.add(b);
    lights = [r, b]; extra.push(bar, r, b);
  }
  if (type === 'taxi') { const sg = new THREE.Mesh(new THREE.BoxGeometry(.7, .24, .3), new STD({ color: 0xffffff, emissive: 0xfff59d, emissiveIntensity: .8 })); sg.position.set(0, T.roof + .14, (T.cr + T.rs + T.cf - T.fs) / 2); vis.add(sg); extra.push(sg); }
  if (type === 'gt' || type === 'sport') { const sp = new THREE.Group(); const wng = new THREE.Mesh(new THREE.BoxGeometry(T.W - .1, .05, .42), plastic); wng.position.y = .3; sp.add(wng); for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .1), plastic); st.position.set(sd * .6, .15, 0); sp.add(st); } sp.position.set(0, T.belt, -T.L / 2 + .3); vis.add(sp); extra.push(sp); }
  if (type === 'gelik') { const sw = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .22, 16).rotateX(Math.PI / 2), plastic); sw.position.set(0, 1.2, -T.L / 2 - .12); vis.add(sw); extra.push(sw); }
  if (type === 'plow' || type === 'dozer') {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(T.W + .8, type === 'dozer' ? 1.6 : 1.1, .25), new STD({ color: type === 'dozer' ? 0x424242 : 0xff6d00 })); bl.position.set(0, type === 'dozer' ? .9 : .65, T.L / 2 + .5); bl.rotation.y = type === 'plow' ? -.35 : 0; bl.castShadow = true; vis.add(bl);
    const bec = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1, .1) })); bec.position.set(0, T.roof + .1, T.cf - .4); vis.add(bec); lights = [bec, bec];
    if (type === 'dozer') for (const sd of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(.6, .9, T.L - .4), plastic); tr.position.set(sd * (T.W / 2 - .2), .45, 0); vis.add(tr); }
  }
  if (!Q.shadow) { const bl = new THREE.Mesh(new THREE.PlaneGeometry(T.W + 1, T.L + 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); bl.position.y = .04; g.add(bl); }
  g.visible = false; scene.add(g); // v10.5: hidden until placeCar puts it in place (new cars flashed for one frame at the map centre)
  const wx = T.W / 2 - .12, wz = T.wb / 2;
  return { type, T, g, vis, body, bodyGeo, orig, bodyMat, panels, u: bodyMat.userData.u, fb, rbm, mirrors, extra, paintSolid, hl: { visible: true }, tl: { visible: true }, lights, col,
    wheelsL: [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]], wheelOff: [0, 0, 0, 0], tyrePop: [0, 0, 0, 0], spin: 0,
    x: 0, z: 0, y: 0, vy: 0, yaw: 0, vx: 0, vz: 0, w: 0, mass: T.mass, I: T.mass * (T.L * T.L + T.W * T.W) / 12, com: (T.belt + BOT) / 2,
    thr: 0, steer: 0, brake: 0, hand: false, ground: true, pitch: 0, roll: 0, hp: T.hp, driver: null, dead: false, deadT: 0, burnT: 0, dentCd: 0, lastHitBy: null, skidT: 0, glassOk: true,
    bent: [0, 0, 0, 0], pull: 0, frontDmg: 0, tumble: false, q: new THREE.Quaternion(), av: V3(), cy: 0, restT: 0, flipped: false };
}
function speedOf(c) { return Math.hypot(c.vx, c.vz); }
function fwdSpeed(c) { return c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); }

/* =================== CAR PHYSICS =================== */
const CAR_PTS = c => { const hl = c.T.L / 2, hw = c.T.W / 2; return [[-hw, hl], [hw, hl], [-hw, -hl], [hw, -hl], [0, hl + .05], [0, -hl - .05], [-hw, 0], [hw, 0], [-hw, hl * .5], [hw, hl * .5], [-hw, -hl * .5], [hw, -hl * .5]]; };
function toWorld(c, lx, lz) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw); return [c.x + lx * co + lz * s, c.z - lx * s + lz * co]; }
function toLocal(c, x, z) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return [dx * co - dz * s, dx * s + dz * co]; }
function applyImpulse(c, jx, jz, rx, rz) { c.vx += jx / c.mass; c.vz += jz / c.mass; c.w += (rz * jx - rx * jz) / c.I; }
function carPhysics(c, dt) {
  if (c.dentCd > 0) c.dentCd -= dt;
  if (c.tumble) { if (!c.flipped) tumbleStep(c, dt); else { c.y = groundY(c.x, c.z); } c.x = clamp(c.x, -LIMIT + 2, LIMIT - 2); c.z = clamp(c.z, -LIMIT + 2, LIMIT - 2); return; }
  const T = c.T, s = Math.sin(c.yaw), co = Math.cos(c.yaw);
  const wOff = c.wheelOff[0] + c.wheelOff[1] + c.wheelOff[2] + c.wheelOff[3], wPop = c.tyrePop[0] + c.tyrePop[1] + c.tyrePop[2] + c.tyrePop[3];
  const sideBad = (c.wheelOff[1] + c.wheelOff[3] + (c.tyrePop[1] + c.tyrePop[3]) * .4) - (c.wheelOff[0] + c.wheelOff[2] + (c.tyrePop[0] + c.tyrePop[2]) * .4);
  const fx = s, fz = co, rx = -co, rz = s;
  let vF = c.vx * fx + c.vz * fz, vR = c.vx * rx + c.vz * rz;
  const gnd = groundY(c.x, c.z);
  if (c.ground) {
    const wet = TOD.rain > .3 ? .8 : 1;
    let aF = 0;
    const thr = c.dead ? 0 : c.thr;
    const spdK = (c.hp < T.hp * .3 ? .55 : 1) * (1 - wOff * .2 - wPop * .08);
    if (thr > 0) aF = vF < -.5 ? T.acc * 2.2 * thr : T.acc * thr * clamp(1.15 - vF / (T.vmax * spdK), 0, 1);
    else if (thr < 0) aF = vF > .5 ? T.acc * 2.2 * thr : (vF > -9 ? T.acc * .6 * thr : 0);
    if (c.brake) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 22);
    if (c.dead) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 6);
    aF -= vF * (.12 + wOff * .5 + wPop * .1) + vF * Math.abs(vF) * .0009;
    vF += aF * dt;
    const grip = T.grip * wet * (c.hand ? .22 : 1) * (c.dead ? 2 : 1) * (1 - wOff * .15 - wPop * .08);
    const dR = clamp(vR, -grip * dt, grip * dt); vR -= dR;
    const slip = Math.abs(vR);
    // yaw from steering
    const sa = c.steer * T.steer * (1 - clamp(Math.abs(vF) / 90, 0, .55));
    const tw = -vF / T.wb * Math.tan(sa) * (c.dead ? 0 : 1);
    const k = c.hand ? 2.5 : 7 * wet;
    c.w += (tw - c.w) * Math.min(1, dt * k);
    if (sideBad || c.pull) c.w += (sideBad + c.pull) * clamp(vF / 20, -1, 1) * dt * .9;
    if (wOff && Math.abs(vF) > 3 && Math.random() < dt * 25) { const i = c.wheelOff.findIndex(v => v); const [wx, wz] = toWorld(c, ...c.wheelsL[i]); sparks(wx, c.y + .1, wz, 2); if (c === P.car) setLoop('skid', .4); }
    if (c.hand && Math.abs(vF) > 6) c.w += -c.steer * dt * 2.2;
    c.vx = fx * vF + rx * vR; c.vz = fz * vF + rz * vR;
    if (slip > 21 && !c.hand && c === P.car && Math.random() < dt * (slip - 20) * .2 && T.mass < 4000) { startTumble(c, 0, 4, 0, 2, -Math.sign(vR) * slip * .45); return; }
    c.skid = (slip > 2.6 || (c.hand && Math.abs(vF) > 6) || (c.brake && Math.abs(vF) > 10) || (thr > .8 && vF < 6 && vF > -1 && T.acc > 12)) && !c.dead;
    // ground follow / launch
    const ny = gnd;
    if (ny < c.y - .25) { c.ground = false; } // drove off a ramp
    else {
      // v10.1: only a ramp may give the car upward speed; a curb step is just eased in (it used to launch cars)
      const onRamp = ramps.length && (rampY(c.x, c.z) > .05 || c.y > .3);
      if (onRamp) { c.vy = clamp((ny - c.y) / dt, -3, 30); c.y = ny; }
      else { c.vy = 0; c.y = Math.abs(ny - c.y) < .3 ? lerp(c.y, ny, Math.min(1, dt * 18)) : ny; }
    }
    c.pitch = lerp(c.pitch, clamp(-aF * .009, -.085, .085) + (c.wheelOff[0] + c.wheelOff[1] - c.wheelOff[2] - c.wheelOff[3]) * .07 + (ramps.length ? -(groundY(c.x + fx * 1.5, c.z + fz * 1.5) - groundY(c.x - fx * 1.5, c.z - fz * 1.5)) / 3 : 0), Math.min(1, dt * 8));
    c.roll = lerp(c.roll, clamp(vR * .03 + c.w * vF * .005, -.15, .15) + sideBad * .09, Math.min(1, dt * 6));
  } else {
    c.vy -= 22 * dt; c.y += c.vy * dt; c.w *= Math.pow(.6, dt); c.skid = false;
    c.pitch = lerp(c.pitch, clamp(-c.vy * .035, -.5, .5), Math.min(1, dt * 2));
    if (c.y <= gnd) {
      if (c.vy < -7) { sfx('thud', volAt(c.x, c.z)); sparks(c.x, c.y + .2, c.z, 8); damageCar(c, (-c.vy - 7) * 3, null); shakeIf(c, .3); if (c.vy < -11 && Math.random() < .4) { const i = Math.random() * 4 | 0; detachWheel(c, i); } }
      if ((c.vy < -9 && Math.abs(c.w) > 1.6) || Math.abs(c.roll) > .5) { startTumble(c, 0, 2, 0, 2, c.w * 2); return; }
      c.y = gnd; c.vy = 0; c.ground = true;
      if (c.airT > .5 && c.driver === 'player') { stuntLand(c.airT); if (c.airT > 3) ach('jump'); }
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
  const v = volAt(px, pz) * Math.min(1.2, sp / 18), T = c.T;
  // one impact = one damage event (many contact points hit in the same frame)
  if (c.hitT && GT.t - c.hitT < .2 && sp <= c.hitSp * 1.2) return; c.hitT = GT.t; c.hitSp = sp;
  if (sp > 5) { sfx(snd, v); sparks(px, c.y + .6, pz, Math.min(14, sp | 0)); }
  if (sp > 6) { damageCar(c, (sp - 5) * 2.4, c.driver === 'player' ? 'player' : null); dent(c, lx, lz, (sp - 5) * .03); shakeIf(c, Math.min(.6, sp / 35)); }
  if (sp > 9 && c.glassOk && (c.hp < T.hp * .6 || sp > 16)) breakGlass(c, v);
  if (sp > 11) detachBumper(c, lz > 0 ? 'f' : 'r', sp);
  if (sp > 6) hitPanels(c, lx, lz, (sp - 6) * 3.2);
  // bent wheels, steering pull, broken headlights, flying paint chips, radiator steam
  if (sp > 8) {
    c.wheelsL.forEach(([wx, wz], i) => { if (Math.hypot(wx - lx, wz - lz) < 1.4 && !c.wheelOff[i]) c.bent[i] = Math.min(.24, c.bent[i] + (sp - 8) * .012 * rand(.5, 1.2)); });
    c.pull = clamp(c.pull + (lx > 0 ? -1 : 1) * (sp - 8) * .02 * rand(.3, 1), -.6, .6);
    if (lz > T.L * .3) { c.frontDmg += sp - 8; if (c.frontDmg > 12) c.hl.visible = false; }
    const col = new THREE.Color(c.col);
    for (let k = 0; k < Math.min(10, (sp - 6) | 0); k++) chunk(px, c.y + rand(.4, 1), pz, rand(-3, 3) + c.vx * .3, rand(1.5, 4), rand(-3, 3) + c.vz * .3, Math.random() < .6 ? col.getHex() : 0x222222, rand(.06, .14), rand(.8, 1.6));
  }
  if (sp > 5 && Math.abs(lx) > T.W * .3) for (const m of c.mirrors) if (m.parent && Math.sign(m.position.x) === Math.sign(lx) && Math.abs(m.position.z - lz) < 2.2) detachMirror(c, m);
  if (sp > 13) { let bi = -1, bd = 1.6; c.wheelsL.forEach(([wx, wz], i) => { const d = Math.hypot(wx - lx, wz - lz); if (!c.wheelOff[i] && d < bd) { bd = d; bi = i; } }); if (bi >= 0 && Math.random() < (sp - 12) / 10) detachWheel(c, bi); }
  if (sp > 8 && c.driver === 'player') { hype(Math.min(6, sp / 4), 'crash'); if (sp > 27.5) ach('crash100'); }
  // frontal hard hit -> ejection through the windshield
  if (sp > 23 && lz > T.L * .25 && Math.abs(lx) < T.W * .45 && !c.tumble && T.mass < 4000) ejectDriver(c, sp);
}
// doors, hood, trunk: get loose (flap), then fly off
function hitPanels(c, lx, lz, dmg, R = 1.7) {
  for (const pn of c.panels) {
    if (pn.off) continue;
    const d = pn.kind === 'side' ? Math.hypot((Math.sign(lx) === pn.side ? 0 : c.T.W), lz - pn.lz) : Math.hypot(lx * .4, lz - pn.lz);
    if (d > R) continue;
    pn.hp -= dmg * (1 - d / R) * rand(.7, 1.3) * (c.armor ? .45 : 1);
    if (pn.hp < 35 && !pn.loose) { pn.loose = true; pn.ang = .15; }
    if (pn.hp <= 0) detachPanel(c, pn);
  }
}
function detachPanel(c, pn, boom = false) {
  if (pn.off) return; pn.off = true; pn.holeM.visible = true;
  const m = pn.mesh; m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); pn.pivot.remove(m);
  const out = pn.kind === 'side' ? pn.side : 0, s = Math.sin(c.yaw), co = Math.cos(c.yaw), k = boom ? 2.2 : 1;
  spawnDebris(m, wm, c.vx * .6 + (out * co) * rand(2, 4) * k + rand(-1, 1), rand(2, 5) * k, c.vz * .6 - (out * s) * rand(2, 4) * k + rand(-1, 1));
  sfx('metal', volAt(c.x, c.z));
  if (c === P.car && !boom) toast(pick(['🚪 Дверь отвалилась!', '💥 Минус деталь', '🔧 Гоша плачет']) + '', 'bad', 1200);
}
function breakGlass(c, v = 1) { if (!c.glassOk) return; c.glassOk = false; c.u.uBroken.value = 1; sfx('glass', v); glassBurst(c.x, c.y + c.T.belt + .3, c.z); }
function dent(c, lx, lz, amt) {
  if (c.dentCd > 0 || amt < .02) return; c.dentCd = .1; amt = Math.min(amt * 1.3, .5);
  const pos = c.bodyGeo.attributes.position, a = pos.array, o = c.orig;
  const iy = c.T.belt * .75, R = 1.35;
  const len = Math.hypot(lx, lz) || 1, dx = -lx / len, dz = -lz / len;
  for (let i = 0; i < a.length; i += 3) {
    const vx = a[i], vy = a[i + 1], vz = a[i + 2];
    const d = Math.hypot(vx - lx, (vy - iy) * .7, vz - lz); if (d > R) continue;
    const f = (1 - d / R) ** 2 * amt * (.8 + Math.random() * .4);
    const jt = f * .28; let nx = vx + dx * f + (Math.random() - .5) * jt, ny = vy - f * .35 + (Math.random() - .5) * jt, nz = vz + dz * f + (Math.random() - .5) * jt;
    const ox = o[i], oy = o[i + 1], oz = o[i + 2], dd = Math.hypot(nx - ox, ny - oy, nz - oz);
    if (dd > .6) { const k = .6 / dd; nx = ox + (nx - ox) * k; ny = oy + (ny - oy) * k; nz = oz + (nz - oz) * k; }
    a[i] = nx; a[i + 1] = ny; a[i + 2] = nz;
  }
  pos.needsUpdate = true; c.bodyGeo.computeVertexNormals();
  for (const pn of c.panels) { if (pn.off) continue; const ga = pn.mesh.geometry.attributes.position, b = ga.array, po = pn.orig, [px, py, pz] = pn.piv; let ch = false;
    for (let i = 0; i < b.length; i += 3) { const vx = b[i] + px, vy = b[i + 1] + py, vz = b[i + 2] + pz, d = Math.hypot(vx - lx, (vy - iy) * .7, vz - lz); if (d > R) continue; const f = (1 - d / R) ** 2 * amt; let nx = b[i] + dx * f, ny = b[i + 1] - f * .35, nz = b[i + 2] + dz * f; const dd = Math.hypot(nx - po[i], ny - po[i + 1], nz - po[i + 2]); if (dd > .6) { const k = .6 / dd; nx = po[i] + (nx - po[i]) * k; ny = po[i + 1] + (ny - po[i + 1]) * k; nz = po[i + 2] + (nz - po[i + 2]) * k; } b[i] = nx; b[i + 1] = ny; b[i + 2] = nz; ch = true; }
    if (ch) { ga.needsUpdate = true; pn.mesh.geometry.computeVertexNormals(); } }
}
function detachBumper(c, which, sp) {
  const m = which === 'f' ? c.fb : c.rbm; if (!m.parent) return;
  if (which === 'f') { c.hl.visible = false; } else c.tl.visible = false;
  m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); c.vis.remove(m);
  spawnDebris(m, wm, c.vx * .6 + rand(-2, 2), rand(2, 5), c.vz * .6 + rand(-2, 2));
  sfx('metal', volAt(c.x, c.z));
}
function detachMirror(c, m) {
  m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); m.parent.remove(m);
  spawnDebris(m, wm, c.vx * .5 + rand(-3, 3), rand(2, 4), c.vz * .5 + rand(-3, 3));
  glassBurst(c.x, c.y + c.T.belt, c.z, 5); sfx('glass', volAt(c.x, c.z) * .5);
}
const wheelGeoT = tyreGeo, wheelGeoR = rimGeo;
function detachWheel(c, i) {
  if (c.wheelOff[i]) return; c.wheelOff[i] = 1;
  const [lx, lz] = c.wheelsL[i];
  const w = new THREE.Group(); w.add(new THREE.Mesh(wheelGeoT, tyreMat)); w.add(new THREE.Mesh(wheelGeoR, [plastic, rimFaceMat, rimFaceMat]));
  c.g.updateMatrixWorld(true); const wr = c.T.wr || .37; const wm = new THREE.Matrix4().compose(_vA.set(lx, wr, lz), _cq.identity(), _sc.set(1, wr / .37, wr / .37)).premultiply(c.g.matrixWorld);
  const [ox, oz] = [Math.sign(lx) * Math.cos(c.yaw), -Math.sign(lx) * Math.sin(c.yaw)];
  spawnDebris(w, wm, c.vx * .9 + ox * rand(3, 7), rand(3, 7), c.vz * .9 + oz * rand(3, 7));
  sparks(c.x, c.y + .3, c.z, 14); sfx('metal', volAt(c.x, c.z));
  if (c === P.car) toast('🛞 Колесо отлетело!', 'bad', 1500);
}
function popTyre(c, i) { if (c.tyrePop[i] || c.wheelOff[i]) return; c.tyrePop[i] = 1; sfx('pop', volAt(c.x, c.z)); smoke(...toWorld(c, ...c.wheelsL[i]).flatMap((v, k) => k ? [v] : [v, c.y + .3]), 0xcccccc, 1.5, .8); }
function ejectDriver(c, sp) {
  breakGlass(c);
  const [fx, fz] = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const [ex, ez] = toWorld(c, 0, c.T.L / 2 + .8);
  if (c.driver === 'player') {
    if (Math.random() < .55) return; // повезло, ремень
    exitCar(false); P.x = ex; P.z = ez; P.y = c.y + c.T.belt + .4;
    if (!pointBlocked(ex, ez)) { startRagdoll(P.h, fx * sp * .75, 5 + sp * .12, fz * sp * .75, rand(-4, 4)); P.downT = 3; }
    hurtPlayer(Math.min(45, sp * 1.1)); sfx('thud', 1); shakeT = .8;
    toast('🤕 Вылетел через лобовое!', 'bad', 2200); hype(8, 'crash');
  } else if (c.dh && (c.driver === 'npc' || c.driver === 'cop') && Math.random() < .5) {
    const kind = c.dhKind === 'cop' ? 'cop' : c.dhKind === 'swat' ? 'swat' : 'ped';
    removeHuman(c.dh); c.dh = null; c.driver = null; c.ai = null; c.thr = 0; c.brake = 0;
    const p = spawnChar(kind, ex, ez); p.y = c.y + 1.2;
    hurtChar(p, sp * 2.2, 'car', c.x, c.z, fx * sp * .7, 5 + sp * .1, fz * sp * .7);
  }
}
/* ---------- 3D tumble (rollover) ---------- */
const _tq = new THREE.Quaternion(), _tv = V3(), _tr = V3(), _tup = V3();
function startTumble(c, ix, iy, iz, spinAxisLocal = 2, spin = 4) {
  if (c.tumble || c.T.mass > 5000) return;
  c.tumble = true; c.restT = 0; c.flipped = false; c.ground = false;
  c.q.setFromEuler(new THREE.Euler(c.pitch, c.yaw, c.roll, 'YXZ')); c.tumT = 0;
  _tv.set(spinAxisLocal === 2 ? 0 : 1, 0, spinAxisLocal === 2 ? 1 : 0).applyQuaternion(c.q);
  c.av.copy(_tv).multiplyScalar(spin).add(_tr.set(0, c.w, 0));
  c.vx += ix; c.vz += iz; c.vy = Math.max(c.vy, iy); c.cy = c.y;
  if (c === P.car) toast('🌀 Переворот!', 'bad', 1400);
}
function tumbleStep(c, dt) {
  const T = c.T, hw = T.W / 2, hl = T.L / 2;
  c.tumT = (c.tumT || 0) + dt;
  if (c.tumT > 4) { c.vx *= .9; c.vz *= .9; c.av.multiplyScalar(.85); if (c.tumT > 5.5) c.restT = 1; }
  c.vy -= 22 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.cy += c.vy * dt;
  const al = c.av.length(); if (al > 1e-4) { _tq.setFromAxisAngle(_tv.copy(c.av).multiplyScalar(1 / al), al * dt); c.q.premultiply(_tq); c.q.normalize(); }
  // contacts with 8 corners of the body box (centre of rotation at com)
  const gy = groundY(c.x, c.z); let hit = false;
  for (let k = 0; k < 8; k++) {
    _tr.set(k & 1 ? hw : -hw, (k & 2 ? T.roof * .92 : BOT * .5) - c.com, k & 4 ? hl : -hl).applyQuaternion(c.q);
    const py = c.cy + c.com + _tr.y, pen = gy - py; if (pen <= 0) continue;
    hit = true; c.cy += pen * .9;
    const vpy = c.vy + (c.av.z * _tr.x - c.av.x * _tr.z), vpx = c.vx + (c.av.y * _tr.z - c.av.z * _tr.y), vpz = c.vz + (c.av.x * _tr.y - c.av.y * _tr.x);
    if (vpy < 0) {
      const j = -vpy * 1.25; c.vy += j * .5;
      // torque = r x (0,j,0)
      c.av.x += -_tr.z * j * .35 / Math.max(1, T.L * .5); c.av.z += _tr.x * j * .35 / Math.max(1, T.W * .5);
      if (vpy < -4) { sfx('crash', volAt(c.x, c.z) * Math.min(1, -vpy / 10)); sparks(c.x + _tr.x, py, c.z + _tr.z, 8); damageCar(c, -vpy * 2.2, c.lastHitBy); dent(c, _tr.x * .8, _tr.z * .8, -vpy * .02); shakeIf(c, .35); if (-vpy > 7 && Math.random() < .3) breakGlass(c); }
    }
    c.vx -= vpx * Math.min(1, dt * 4); c.vz -= vpz * Math.min(1, dt * 4);
  }
  if (hit) { c.av.multiplyScalar(Math.pow(.25, dt)); c.vx *= Math.pow(.5, dt); c.vz *= Math.pow(.5, dt); }
  else c.av.multiplyScalar(Math.pow(.92, dt));
  // yaw from forward axis
  _tv.set(0, 0, 1).applyQuaternion(c.q); if (Math.abs(_tv.y) < .95) c.yaw = Math.atan2(_tv.x, _tv.z);
  c.w = c.av.y; c.y = c.cy;
  carVsWorld(c);
  if ((hit && Math.hypot(c.vx, c.vy, c.vz) < 1.6 && al < 1.4) || c.tumT > 5.5) {
    c.restT += dt;
    if (c.restT > .5) {
      _tup.set(0, 1, 0).applyQuaternion(c.q);
      if (_tup.y > .55) { c.tumble = false; c.flipped = false; c.pitch = c.roll = 0; c.y = gy; c.vy = 0; c.ground = true; c.av.set(0, 0, 0); c.w = 0; }
      else { c.flipped = true; c.vx = c.vz = c.vy = 0; c.av.set(0, 0, 0); c.w = 0; if (c.dh && c.driver !== 'player') exitDriver(c, false); }
    }
  } else c.restT = 0;
}
function unflipCar(c) {
  if (!c.flipped) return;
  c.flipped = false; c.tumble = false; c.pitch = c.roll = 0; c.vy = 4; c.y = groundY(c.x, c.z) + .3; c.ground = false; c.w = 0;
  sfx('thud', volAt(c.x, c.z)); smoke(c.x, c.y + .4, c.z, 0xbbbbbb, 3, 1);
}
function carVsCar(a, b) {
  if ((a.tumble && !a.flipped) || (b.tumble && !b.flipped)) { // v10.5: a tumbling car still bumps hard (it used to slide through)
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3, R = (Math.min(a.T.L, a.T.W * 1.6) + Math.min(b.T.L, b.T.W * 1.6)) / 2;
    if (d < R && Math.abs(a.y - b.y) < 2.4) { const nx = dx / d, nz = dz / d, pen = R - d, ma = a.T.mass, mb = b.T.mass, ka = mb / (ma + mb), kb = ma / (ma + mb);
      a.x -= nx * pen * ka; a.z -= nz * pen * ka; b.x += nx * pen * kb; b.z += nz * pen * kb;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const j = -1.3 * rv; a.vx -= nx * j * ka; a.vz -= nz * j * ka; b.vx += nx * j * kb; b.vz += nz * j * kb; if (-rv > 6) { sfx('crash', volAt(a.x, a.z) * Math.min(1, -rv / 20)); damageCar(a, -rv * 1.5 * ka); damageCar(b, -rv * 1.5 * kb); } } }
    return; }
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
        if (sp > 19 && nlx !== 0 && B.mass < A.mass * 1.6 && (A.driver === 'player' || B.driver === 'player' || A.ai?.mode === 'chase') && Math.random() < (sp - 18) / 16) startTumble(B, -nx * 2, 3 + sp * .12, -nz * 2, 2, -nlx * sp * .32);
        if (sp > 4) { const pl = A.driver === 'player' || B.driver === 'player'; if (pl) { A.lastHitBy = B.lastHitBy = 'player'; const other = A.driver === 'player' ? B : A; carRammed(other, sp); } }
        if (A.ai && A.ai.mode === 'lane') A.ai.bumped = 1.5; if (B.ai && B.ai.mode === 'lane') B.ai.bumped = 1.5;
      }
      return;
    }
  }
}
function damageCar(c, d, by) {
  if (c.dead || d <= 0) return; if (c.driver === 'racer') d *= .25; if (c.armor) d *= .7; c.hp -= d;
  if (by === 'player') c.lastHitBy = 'player';
  const k = clamp(c.hp / c.T.hp, 0, 1); c.u.uDirt.value = Math.max(c.u.uDirt.value, (1 - k) * .75);
  if (c.hp <= 0 && !c.burnT) { c.burnT = 5; if (c.driver === 'player') toast('🔥 Тачка горит! <b>Вылезай!</b>', 'bad'); }
}
function explodeCar(c) {
  c.dead = true; c.deadT = 0; c.burnT = 0;
  c.u.uPaint.value.setHex(0x1a1816); c.u.uDirt.value = 1; c.u.uBroken.value = 1; c.u.uLight.value = 0; c.glassOk = false; c.vis.traverse(m => { if (m.isMesh && m !== c.body) m.material = burntMat; });
  if (c.lights) c.lights.forEach(l => l.visible = false);
  sfx('boom', volAt(c.x, c.z) + .25);
  explosion(c.x, c.y + 1, c.z, 9, c.lastHitBy, c);
  c.vy = 7; c.ground = false; c.w += rand(-2, 2);
  if (Math.random() < .6) startTumble(c, rand(-2, 2), 8, rand(-2, 2), Math.random() < .5 ? 0 : 2, rand(-5, 5));
  for (let i = 0; i < 4; i++) if (Math.random() < .35) detachWheel(c, i);
  for (const pn of c.panels) if (Math.random() < .7) detachPanel(c, pn, true); else { pn.loose = true; pn.ang = .5; }
  if (P.car === c) { exitCar(true); }
}
function explosion(x, y, z, R, by, src) {
  hitCritter(x, z, R, 200);
  for (let i = 0; i < 26; i++) fireP.emit(x + rand(-1, 1), y + rand(-.5, 1.5), z + rand(-1, 1), rand(-7, 7), rand(2, 9), rand(-7, 7), pick([0xff6f00, 0xffd54a, 0xff3d00]), rand(3, 6), rand(.4, .9), 1, 1);
  for (let i = 0; i < 14; i++) smoke(x, y + 1, z, 0x333333, rand(4, 7), rand(2, 3.5));
  debris(x, y, z, 0x2a2a2a, 10, 8);
  scorchD.add(x, groundY(x, z) + .03, z, 0, 1, 0, R * .8);
  flashLight.position.set(x, y + 2, z); flashLight.intensity = 260; shakeT = Math.max(shakeT, clamp(1 - Math.hypot(P.x - x, P.z - z) / 40, 0, .9));
  for (const ch of chars) if (!ch.dead || (ch.h.rd && ch.h.rd.on)) { const d = Math.hypot(ch.x - x, ch.z - z); if (d < R) { const k = 1 - d / R, a = Math.atan2(ch.x - x, ch.z - z); hurtChar(ch, 130 * k, 'boom', x, z, Math.sin(a) * 14 * k, 9 * k, Math.cos(a) * 14 * k); } }
  const dp = Math.hypot(P.x - x, P.z - z);
  if (!P.car && dp < R) { const k = 1 - dp / R, a = Math.atan2(P.x - x, P.z - z); hurtPlayer(85 * k); knockPlayer(Math.sin(a) * 13 * k, 8 * k, Math.cos(a) * 13 * k); }
  for (const o of cars) if (o !== src) { const d = Math.hypot(o.x - x, o.z - z); if (d < R + 1) { const k = 1 - d / (R + 1), a = Math.atan2(o.x - x, o.z - z); o.vx += Math.sin(a) * 12 * k; o.vz += Math.cos(a) * 12 * k; o.vy = 5 * k; o.ground = false; o.w += rand(-2, 2) * k; damageCar(o, 70 * k, by); if (k > .45) startTumble(o, 0, 6 * k, 0, Math.abs(Math.cos(a - o.yaw)) > .7 ? 0 : 2, (Math.random() < .5 ? -1 : 1) * 6 * k); } }
  propsExplosion(x, z, R);
  if (by === 'player') { addCrime('explosion', x, z); hype(10, 'boom'); }
}
const flashLight = new THREE.PointLight(0xffa040, 0, 40, 1.5); scene.add(flashLight);

/* ---------- per-frame visual update ---------- */
const _cq = new THREE.Quaternion(), _ce = new THREE.Euler(), _we = new THREE.Euler(0, 0, 0, 'YXZ');
let wheelI = 0;
const LOD_D = isMobile ? 34 : 48;
function placeCar(c, dt) {
  const md = Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z), near = c.g.visible ? md < 240 : md < 230;
  c.g.visible = near;
  // LOD: far cars draw only the body (panels are an exact overlay of it), no small parts, no shadow
  const det = c.det ? md < LOD_D + 5 : md < LOD_D; // hysteresis: no toggling every frame at the border
  if (c.det !== det) { c.det = det; for (const pn of c.panels) pn.pivot.visible = det; for (const m of c.mirrors) if (m.parent === c.vis) m.visible = det; if (c.fb.parent === c.vis) c.fb.visible = det; if (c.rbm.parent === c.vis) c.rbm.visible = det; }
  const sh = md < (isMobile ? 50 : 80); if (c.body.castShadow !== sh) c.body.castShadow = sh;
  if (c.tumble) { c.g.position.set(c.x, c.y + c.com, c.z); c.g.quaternion.copy(c.q); c.vis.position.y = -c.com; c.vis.rotation.set(0, 0, 0); }
  else { c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.yaw, 0); c.vis.position.y = 0; c.vis.rotation.set(c.pitch, 0, c.roll); }
  if (c.lights && !c.dead) { const on = Math.floor(GT.t * 6) % 2; c.lights[0].visible = !!on; c.lights[1].visible = !on; }
  const vF = fwdSpeed(c); c.spin += vF * dt / (c.T.wr || .37);
  if (!near) return;
  if (c.frontDmg > 20 && !c.dead && Math.random() < dt * 6) { const [sx, sz] = toWorld(c, rand(-.4, .4), c.T.L / 2 - .5); smoke(sx, c.y + c.T.belt, sz, 0xf5f5f5, 1.1, .9); }
  for (const pn of c.panels) if (pn.loose && !pn.off) {
    const flap = Math.min(1, speedOf(c) / 12) * Math.sin(GT.t * 9 + pn.lz) * .18, tgt = clamp(.22 + (1 - pn.hp / 35) * .5, .2, .8) + flap;
    pn.ang += (tgt - pn.ang) * Math.min(1, dt * 6);
    if (pn.kind === 'side') pn.pivot.rotation.y = -pn.side * pn.ang; else pn.pivot.rotation.x = (pn.name === 'hood' ? -1 : 1) * pn.ang * .7;
    if (speedOf(c) > 22 && Math.random() < dt * .25) detachPanel(c, pn);
  }
  if (!c.dead) c.u.uLight.value = (c.driver || c.type === 'plow' ? .25 + TOD.night * .9 : TOD.night * .15) * (c.hl.visible ? 1 : .12) + (c.brake && c.driver ? .4 : 0);
  c.g.updateMatrixWorld(true); // fresh parent matrix: wheels must not lag one frame behind the body
  for (let i = 0; i < 4 && wheelI < WHEEL_CAP; i++) {
    if (c.wheelOff[i]) continue;
    const [lx, lz] = c.wheelsL[i];
    const bend = c.bent ? c.bent[i] : 0; _we.set(c.spin, (i < 2 ? -c.steer * c.T.steer : 0) + bend * Math.sin(c.spin) * .6, bend * Math.cos(c.spin), 'YXZ'); _cq.setFromEuler(_we);
    const sq = c.tyrePop[i] ? .78 : 1, wr = c.T.wr || .37, ws = wr / .37;
    _m4.compose(_vA.set(lx, wr * sq, lz), _cq, _sc.set(ws > 1.2 ? 1.25 : 1, sq * ws, sq * ws)); _m4.premultiply(c.tumble ? c.vis.matrixWorld : c.g.matrixWorld);
    tireMesh.setMatrixAt(wheelI, _m4); rimMesh.setMatrixAt(wheelI, _m4); rimMesh.setColorAt(wheelI, _rimC.setHex(c.rimCol || 0xffffff)); wheelI++;
  }
}
function flushWheels() { tireMesh.count = rimMesh.count = wheelI; tireMesh.instanceMatrix.needsUpdate = rimMesh.instanceMatrix.needsUpdate = true; if (rimMesh.instanceColor) rimMesh.instanceColor.needsUpdate = true; }
