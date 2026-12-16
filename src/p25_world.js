/* =================== v11: THE BIG WORLD ===================
   The square city now sits in the middle of a 2.3 km island-like map: a curved ring highway with
   street lamps and traffic, hills and forests, a northern mountain range with the МЕЛСТРОЙ sign,
   a frozen lake, a village, a gas station and the sea with a beach in the south.
   Textures: Poly Haven scans (CC0). Everything is a handful of draw calls. */
var WH = null; // terrain height grid (filled below); var so groundY can ask before it exists
const WE = 1260, WS = Q.post ? 10 : 14, WN = Math.floor(2 * WE / WS) + 1, WL = -0.4, SKIRT = HALF + 30;
const LAKE = { x: 780, z: -170, r: 135 };
const ws = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const coastZ = x => 735 + 45 * Math.sin(x / 170) + 22 * Math.sin(x / 61 + 1.3);
function wHash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function wNoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = wHash(ix, iz), b = wHash(ix + 1, iz), c = wHash(ix, iz + 1), d = wHash(ix + 1, iz + 1); return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 2 - 1; }
function wFbm(x, z, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * wNoise(x * f, z * f); f *= 2.03; a *= .5; } return s; }
function lakeD(x, z) { return Math.hypot(x - LAKE.x, z - LAKE.z) / (LAKE.r * (1 + .12 * Math.sin(Math.atan2(z - LAKE.z, x - LAKE.x) * 3))); }
function rawTerrain(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z)), d = m - SKIRT; if (d <= 0) return .22;
  const k = ws(110, 300, d); // v11.2: flat suburbs between the city and the ring road, hills beyond
  let h = .22 + k * ((wFbm(x * .0035 + 7, z * .0035 - 3) * .5 + .5) * 30 + wFbm(x * .014, z * .014, 3) * 3.5);
  const ridge = 1 - Math.abs(wFbm(x * .004 + 3, z * .004 + 9, 5)); h += ws(-470, -950, z) * (45 + 150 * ridge * ridge);   // north range
  const cz = coastZ(x), sea = ws(cz - 170, cz - 70, z);
  h += ws(LIMIT - 240, WE, m) * 140 * (1 - sea) * (.6 + .4 * ridge);                                                     // rim
  if (z > cz - 95) { h = lerp(h, .9, ws(cz - 95, cz - 25, z)); if (z > cz - 25) h = Math.max(-14, .9 - (z - cz + 25) * .13); } // beach + sea
  const ld = lakeD(x, z); if (ld < 1.35) { h = lerp(h, 1, ws(1.35, 1, ld)); if (ld < 1) h = WL - .15; }
  for (const D of DISTRICTS) { const e = distE(D, x, z); if (e < 1.1) h = lerp(h, .4, 1 - ws(.82, 1.1, e)); }
  return h;
}
// ---------- v11.2: districts with crooked streets, one per side of the city ----------
var DISTRICTS = [];
const dLoc = (D, x, z) => [x * D.ax + z * D.az, -x * D.az + z * D.ax];               // radial, lateral
const dPt = (D, r, l) => [D.ax * r - D.az * l, D.az * r + D.ax * l];
function distE(D, x, z) { const [r, l] = dLoc(D, x, z); return Math.max(Math.abs(l) / D.lat, Math.abs(r - (D.r0 + D.r1) / 2) / ((D.r1 - D.r0) / 2 + 8)); }
// ---------- roads ----------
const WROADS = [];
function catmull(P, step = 4, closed = false) {
  const out = [], n = P.length, seg = closed ? n : n - 1;
  for (let i = 0; i < seg; i++) {
    const p0 = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(L / step));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]) }); }
  }
  if (!closed) out.push({ x: P[n - 1][0], z: P[n - 1][1] });
  return out;
}
const hwAt = t => { const r = 500 + 28 * Math.sin(3 * t + .5) + 18 * Math.cos(5 * t + 1); return [1.08 * r * Math.cos(t), .98 * r * Math.sin(t)]; };
function addWRoad(name, pts, w, opt = {}) {
  for (const p of pts) p.h = Math.max(rawTerrain(p.x, p.z), WL + 1.1);
  const n = pts.length, loop = !!opt.loop;
  for (let pass = 0; pass < 3; pass++) { const src = pts.map(p => p.h); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -10; k <= 10; k++) { let j = i + k; if (loop) j = (j + n) % n; else if (j < 0 || j >= n) continue; s += src[j]; c++; } pts[i].h = s / c; } }
  if (opt.fromCity) for (let i = 0; i < n; i++) { const m = Math.max(Math.abs(pts[i].x), Math.abs(pts[i].z)); if (m < SKIRT + 60) pts[i].h = lerp(.22, pts[i].h, ws(SKIRT - 5, SKIRT + 60, m)); }
  let len = 0; for (let i = 0; i < n; i++) { pts[i].s = len; const q = pts[(i + 1) % n]; if (i < n - 1 || loop) len += Math.hypot(q.x - pts[i].x, q.z - pts[i].z); }
  const r = { name, pts, w, loop, len, lamps: opt.lamps }; WROADS.push(r); return r;
}
{
  const ring = []; for (let i = 0; i < 64; i++) ring.push(hwAt(i / 64 * Math.PI * 2));
  addWRoad('Кольцевая', catmull(ring, 4, true), 16, { loop: true, lamps: true });
  for (const [dx, dz, t] of [[0, 1, Math.PI / 2], [0, -1, -Math.PI / 2], [1, 0, 0], [-1, 0, Math.PI]]) {
    const [hx, hz] = hwAt(t), s0 = HALF + 6; addWRoad('Выезд', catmull([[dx * s0, dz * s0], [dx * (s0 + 60) , dz * (s0 + 60)], [hx * .9, hz * .9], [hx, hz]], 4), 14, { fromCity: true, lamps: true });
  }
  for (const [id, name, ax, az, t] of [['nah', 'Нахаловка', 0, -1, -Math.PI / 2], ['nov', 'Новостройки', 0, 1, Math.PI / 2], ['prom', 'Промзона', 1, 0, 0], ['shan', 'Шанхай', -1, 0, Math.PI]]) {
    const [hx, hz] = hwAt(t), r1 = Math.hypot(hx, hz) - 30, D = { id, name, ax, az, r0: SKIRT + 18, r1, lat: 150, streets: [] }; DISTRICTS.push(D);
    const wob = (k, a) => Math.sin(k * 1.7 + a) * 9 + Math.sin(k * 3.1 + a * 2) * 5;
    for (const [fk, seed] of [[.3, 1], [.74, 4]]) { const r = D.r0 + (D.r1 - D.r0) * fk, P = []; for (let l = -150; l <= 150; l += 37.5) P.push(dPt(D, r + wob(l / 37.5, seed + ax * 3 + az), l)); D.streets.push(addWRoad('ул. ' + name, catmull(P, 4), 9, { lamps: true })); }
    for (const [l0, seed] of [[-82, 7], [84, 9]]) { const P = []; for (let r = D.r0 - 32, k = 0; r <= D.r1 + 22; r += 30, k++) P.push(dPt(D, r, l0 + (r < D.r0 + 5 || r > D.r1 ? 0 : wob(k, seed + az)))); D.streets.push(addWRoad('пр. ' + name, catmull(P, 4), 9, { lamps: true })); }
  }
  const bt = Math.PI / 2 + .45, [bx, bz] = hwAt(bt);
  addWRoad('Пляжная', catmull([[bx, bz], [bx - 30, bz + 60], [-310, coastZ(-310) - 110], [-250, coastZ(-250) - 55]], 4), 10);
  const mt = -Math.PI / 2 + .3, [mx, mz] = hwAt(mt);
  addWRoad('Серпантин', catmull([[mx, mz], [mx + 10, mz - 70], [190, -650], [70, -660], [190, -720], [70, -760], [0, -790]], 4), 9);
  const vt = Math.PI - .28, [vx, vz] = hwAt(vt);
  addWRoad('Мелстроевка', catmull([[vx, vz], [vx - 70, vz + 10], [-780, 175], [-900, 160]], 4), 10);
}
// ---------- height grid ----------
const WRW = new Float32Array(WN * WN); // road weight per node (trees/houses avoid it)
WH = new Float32Array(WN * WN);
{
  const RH = new Float32Array(WN * WN);
  for (const r of WROADS) { const R = r.w / 2 + 16, rc = Math.ceil(R / WS);
    for (const p of r.pts) { const ci = Math.round((p.x + WE) / WS), cj = Math.round((p.z + WE) / WS);
      for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) { if (i < 0 || j < 0 || i >= WN || j >= WN) continue;
        const d = Math.hypot(i * WS - WE - p.x, j * WS - WE - p.z), w = 1 - ws(r.w / 2 + 1.5, R, d), k = j * WN + i; if (w > WRW[k]) { WRW[k] = w; RH[k] = p.h; } } } }
  for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) { const k = j * WN + i, x = i * WS - WE, z = j * WS - WE; WH[k] = lerp(rawTerrain(x, z), RH[k], WRW[k]); }
}
function worldY(x, z) {
  if (!WH) return .22; const mm = Math.max(Math.abs(x), Math.abs(z)); if (mm < SKIRT) return .22; if (mm > WE + 200) return 0; // interiors live at x,z ≈ 3000
  const fx = clamp((x + WE) / WS, 0, WN - 1.001), fz = clamp((z + WE) / WS, 0, WN - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * WN + i;
  const h = (WH[k] * (1 - u) + WH[k + 1] * u) * (1 - v) + (WH[k + WN] * (1 - u) + WH[k + WN + 1] * u) * v;
  return lakeD(x, z) < 1 ? Math.max(h, WL + .02) : h;
}
const roadW = (x, z) => { const i = Math.round((x + WE) / WS), j = Math.round((z + WE) / WS); return i < 0 || j < 0 || i >= WN || j >= WN ? 0 : WRW[j * WN + i]; };
// far-reaching fog for big landscape pieces: the mountains read as hazy silhouettes from the city
function farFog(m, k = 2.6) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev && prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG\n float fF = smoothstep(fogNear, fogFar * ${k.toFixed(2)}, vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fF);\n#endif`); };
  const key = m.customProgramCacheKey; m.customProgramCacheKey = () => (key ? key.call(m) : '') + 'ff' + k; return m;
}
const wMat = (o) => Q.pbr ? new THREE.MeshStandardMaterial(o) : new THREE.MeshLambertMaterial(o);
// ---------- terrain mesh ----------
{
  const pos = new Float32Array(WN * WN * 3), uv = new Float32Array(WN * WN * 2), tw = new Float32Array(WN * WN * 3), col = new Float32Array(WN * WN * 3);
  for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) {
    const k = j * WN + i, x = i * WS - WE, z = j * WS - WE, inCity = Math.max(Math.abs(x), Math.abs(z)) < SKIRT;
    const h = inCity ? -.1 : WH[k] - .35 * ws(.55, .95, WRW[k]); /* dip under the asphalt */ pos.set([x, h, z], k * 3); uv.set([x / 11, z / 11], k * 2);
    const hx = WH[j * WN + Math.min(WN - 1, i + 1)] - WH[j * WN + Math.max(0, i - 1)], hz = WH[Math.min(WN - 1, j + 1) * WN + i] - WH[Math.max(0, j - 1) * WN + i];
    const slope = Math.hypot(hx, hz) / (2 * WS), cz = coastZ(x);
    let rock = ws(.42, .8, slope) + ws(60, 150, h) * ws(.1, .5, wFbm(x * .02, z * .02, 2) + .2);
    let sand = (z > cz - 85 && h < 3.5 ? ws(cz - 85, cz - 45, z) : 0) + (lakeD(x, z) < 1.25 && h < 2.5 ? .5 : 0);
    rock = Math.min(1, rock); sand = Math.min(1 - rock, sand); tw.set([1 - rock - sand, rock, sand], k * 3);
    const v = .9 + .1 * wFbm(x * .01, z * .01, 3); col.set([v, v, v * 1.02], k * 3);
  }
  const idx = [];
  for (let j = 0; j < WN - 1; j++) for (let i = 0; i < WN - 1; i++) {
    const x = i * WS - WE, z = j * WS - WE; if (Math.max(Math.abs(x), Math.abs(z)) < HALF - 20 && Math.max(Math.abs(x + WS), Math.abs(z + WS)) < HALF - 20) continue;
    const a = j * WN + i, b = a + 1, c = a + WN, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('tw', new THREE.BufferAttribute(tw, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = wMat({ map: TX('ph_snow_c.jpg', 1, true), vertexColors: true, ...(Q.pbr ? { normalMap: TX('ph_snow_n.jpg', 1), roughness: .92 } : {}) });
  const rockT = TX('ph_rock_c.jpg', 1, true), sandT = TX('ph_sand_c.jpg', 1, true);
  m.onBeforeCompile = sh => {
    sh.uniforms.rockMap = { value: rockT }; sh.uniforms.sandMap = { value: sandT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tw; varying vec3 vTw;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvTw = tw;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap, sandMap; varying vec3 vTw;')
      .replace('#include <map_fragment>', `vec3 sn = texture2D(map, vMapUv).rgb * 1.08; vec3 rk0 = texture2D(rockMap, vMapUv * .6).rgb; vec3 rk = mix(vec3(dot(rk0, vec3(.3,.5,.2))), rk0, .25) * vec3(.86,.88,.94); vec3 sd = texture2D(sandMap, vMapUv * 1.3).rgb;
        vec3 tc = sn * vTw.x + rk * vTw.y + sd * vTw.z; tc *= mix(.94, 1.04, texture2D(map, vMapUv * .061).r); diffuseColor.rgb *= tc;`);
  };
  m.customProgramCacheKey = () => 'terr';
  farFog(m, 2.4);
  const terr = new THREE.Mesh(g, m); terr.receiveShadow = true; terr.frustumCulled = false; terr.renderOrder = -1; scene.add(terr);
  var TERRAIN = terr;
}
// ---------- road meshes ----------
{
  const P = [], U = [], I = [];
  for (const [ri, r] of WROADS.entries()) {
    const lift = .06 + (r.loop ? .03 : (ri % 7) * .005), n = r.pts.length, segs = r.loop ? n : n - 1, base = P.length / 3, u0 = r.w > 12 ? 0 : .2, u1 = r.w > 12 ? 1 : .8;
    for (let i = 0; i <= segs; i++) {
      const p = r.pts[i % n], pv = r.pts[r.loop ? (i - 1 + n) % n : Math.max(0, i - 1)], nx0 = r.pts[r.loop ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const dx = nx0.x - pv.x, dz = nx0.z - pv.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, v = (i === n ? r.len : p.s) / r.w;
      for (const sd of [-1, 1]) { const x = p.x + nx * sd * r.w / 2, z = p.z + nz * sd * r.w / 2, m = Math.max(Math.abs(x), Math.abs(z));
        P.push(x, (m < SKIRT ? .22 : worldY(x, z)) + lift, z); U.push(sd < 0 ? u0 : u1, v); }
      if (i < segs) { const k = base + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const rt = TX('hw_road_c.jpg', 1, true), rn = TX('hw_road_n.jpg', 1); rt.wrapS = rt.wrapT = rn.wrapS = rn.wrapT = THREE.RepeatWrapping; rt.repeat.set(1, 1);
  const m = farFog(wMat({ map: rt, ...(Q.pbr ? { normalMap: rn, roughness: .8 } : {}), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
}
// ---------- water: the sea and the frozen lake ----------
const seaN = TX('water_n.jpg', 1); seaN.wrapS = seaN.wrapT = THREE.RepeatWrapping; seaN.repeat.set(60, 30);
{
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2 * WE + 900, 1100), farFog(wMat({ color: 0x1b4d5e, ...(Q.pbr ? { roughness: .07, metalness: .25, normalMap: seaN, normalScale: new THREE.Vector2(.6, .6) } : {}), transparent: true, opacity: .93 })));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, WL, 1240); sea.renderOrder = 1; scene.add(sea);
  const ice = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r * 1.16, 48), farFog(wMat({ color: 0xd6ecf5, ...(Q.pbr ? { roughness: .18, metalness: .05, normalMap: seaN, normalScale: new THREE.Vector2(.15, .15) } : {}) })));
  ice.rotation.x = -Math.PI / 2; ice.position.set(LAKE.x, WL + .02, LAKE.z); ice.receiveShadow = true; scene.add(ice);
}
// ---------- forests: snowy spruces, instanced per chunk ----------
function spruceGeo() {
  const parts = [], green = new THREE.Color(0x2f5a3e), snow = new THREE.Color(0xeef4fa), bark = new THREE.Color(0x4a3426);
  const add = (geo, y0, h, snowK, base) => { geo.translate(0, y0 + h / 2, 0); geo = geo.toNonIndexed(); const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const t = clamp((p.getY(i) - y0) / h, 0, 1), cc = base.clone().lerp(snow, ws(.05, .8, t) * snowK); c.set([cc.r, cc.g, cc.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.deleteAttribute('uv'); parts.push(geo); };
  add(new THREE.CylinderGeometry(.16, .26, 1.6, 5), 0, 1.6, 0, bark);
  add(new THREE.ConeGeometry(2.1, 3.2, 7, 1, true), 1.1, 3.2, .85, green);
  add(new THREE.ConeGeometry(1.65, 2.8, 7, 1, true), 2.9, 2.8, .9, green);
  add(new THREE.ConeGeometry(1.05, 2.4, 7, 1, true), 4.5, 2.4, 1, green);
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  for (let i = 0; i < n; i++) { const x = nor[i * 3] * .6, y = nor[i * 3 + 1] * .6 + .55, z = nor[i * 3 + 2] * .6, L = Math.hypot(x, y, z); nor.set([x / L, y / L, z / L], i * 3); } // fluffy: lit from the sky
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const WCH = 420, WCN = Math.ceil(2 * WE / WCH), forestChunks = [];
const VILLAGE = { x: -820, z: 168 }, GAS = (() => { const [x, z] = hwAt(Math.PI * .78); return { x: x * 1.09, z: z * 1.09 }; })();
function freeSpot(x, z, pad = 0) {
  if (Math.max(Math.abs(x), Math.abs(z)) < SKIRT + 25 || Math.max(Math.abs(x), Math.abs(z)) > WE - 10) return false;
  const h = worldY(x, z); if (h < WL + .9 || lakeD(x, z) < 1.15 || roadW(x, z) > .02) return false;
  if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 150 + pad || Math.hypot(x - GAS.x, z - GAS.z) < 45 + pad || (Math.abs(x) < 150 && z < -740 && z > -880)) return false;
  return true;
}
{
  const geo = spruceGeo(), mat = farFog(new THREE.MeshLambertMaterial({ vertexColors: true }), 2.2), want = Q.post ? (isMobile ? 2600 : 3400) : 1500, byChunk = new Map();
  let placed = 0, tries = 0; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();
  while (placed < want && tries++ < want * 12) {
    const x = (wHash(tries, 3.1) * 2 - 1) * WE, z = (wHash(tries, 7.7) * 2 - 1) * WE;
    if (wFbm(x * .006 + 11, z * .006 - 4, 3) < -.05 + (Math.abs(z) > 700 ? -.25 : 0) || !freeSpot(x, z)) continue;
    const h = worldY(x, z); if (h > 210) continue;
    const s = .75 + wHash(tries, 1.3) * .95; _p.set(x, h - .2, z); _q.setFromEuler(_e.set(0, wHash(tries, 9) * 6.28, 0)); _s.set(s, s * (.9 + wHash(tries, 5) * .35), s);
    const key = Math.floor((x + WE) / WCH) + Math.floor((z + WE) / WCH) * WCN; if (!byChunk.has(key)) byChunk.set(key, []); byChunk.get(key).push(_m.compose(_p, _q, _s).clone());
    addBox(x - .45 * s, x + .45 * s, z - .45 * s, z + .45 * s, h + 7 * s, 'tree', h - .5); placed++;
  }
  for (const [key, mats] of byChunk) { const im = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((mm, i) => im.setMatrixAt(i, mm)); im.computeBoundingSphere(); im.castShadow = !!Q.shadow && !isMobile; im.receiveShadow = false;
    scene.add(im); forestChunks.push({ im, cx: (key % WCN + .5) * WCH - WE, cz: (Math.floor(key / WCN) + .5) * WCH - WE }); }
}
// ---------- rocks ----------
{
  const g = new THREE.IcosahedronGeometry(1, 0); const mat = farFog(wMat({ map: TX('ph_rock_c.jpg', 1, true), color: 0xaab0b8, flatShading: true })); const ms = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  for (let t = 0; t < 2500 && ms.length < 260; t++) { const x = (wHash(t, 21) * 2 - 1) * WE, z = (wHash(t, 33) * 2 - 1) * WE; if (!freeSpot(x, z) || (z > -430 && Math.abs(z - coastZ(x) + 40) > 45)) continue;
    const s = 1 + wHash(t, 4) * 3.5, h = worldY(x, z); _q.setFromEuler(_e.set(wHash(t, 1), wHash(t, 2) * 6, wHash(t, 3))); ms.push(_m.compose(new THREE.Vector3(x, h, z), _q, new THREE.Vector3(s, s * .6, s * 1.2)).clone()); addBox(x - s, x + s, z - s, z + s, h + s * .6, 'rock', h - 1); }
  const im = new THREE.InstancedMesh(g, mat, ms.length); ms.forEach((mm, i) => im.setMatrixAt(i, mm)); im.computeBoundingSphere(); scene.add(im);
}
// ---------- highway lamps ----------
const HWLAMPS = [];
{
  const geo = (() => { const B = []; const p = new THREE.CylinderGeometry(.09, .13, 8, 6); p.translate(0, 4, 0); const arm = new THREE.BoxGeometry(.1, .1, 2.2); arm.translate(0, 7.9, -1.05); const hd = new THREE.BoxGeometry(.35, .14, .7); hd.translate(0, 7.8, -2); return [p, arm, hd]; })();
  const mat = farFog(wMat({ color: 0x5b6168, ...(Q.pbr ? { metalness: .6, roughness: .45 } : {}) }));
  for (const r of WROADS) { if (!r.lamps) continue; let next = 20;
    for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i]; if (p.s < next) continue; next = p.s + 48; if (Math.max(Math.abs(p.x), Math.abs(p.z)) < SKIRT + 10) continue;
      const q = r.pts[Math.min(r.pts.length - 1, i + 1)], o = r.pts[Math.max(0, i - 1)], yaw = Math.atan2(q.x - o.x, q.z - o.z), sd = (HWLAMPS.length & 1) ? 1 : -1;
      const nx = Math.cos(yaw) * sd, nz = -Math.sin(yaw) * sd, x = p.x + nx * (r.w / 2 + .9), z = p.z + nz * (r.w / 2 + .9);
      HWLAMPS.push({ x, z, y: worldY(x, z), ry: Math.atan2(nx, nz), hx: x - nx * 2, hz: z - nz * 2 }); addBox(x - .2, x + .2, z - .2, z + .2, worldY(x, z) + 8, 'lamp', worldY(x, z) - .5); } }
  for (const part of geo) { const im = new THREE.InstancedMesh(part, mat, HWLAMPS.length); const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    HWLAMPS.forEach((l, i) => im.setMatrixAt(i, _m.compose(new THREE.Vector3(l.x, l.y, l.z), _q.setFromEuler(_e.set(0, l.ry + Math.PI, 0)), one))); im.computeBoundingSphere(); scene.add(im); }
}
// ---------- canvas text helper ----------
function textTex(lines, w, h, bg, fg, font) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
  lines.forEach((t, i) => g.fillText(t, w / 2, h * (i + .5) / lines.length)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// ---------- the МЕЛСТРОЙ sign on the north hill ----------
{
  const word = 'МЕЛСТРОЙ', post = farFog(wMat({ color: 0x777a7e }));
  let top = 0; for (let i = 0; i < word.length; i++) top = Math.max(top, worldY(-105 + i * 30, -815));
  for (let i = 0; i < word.length; i++) {
    const x = -105 + i * 30, z = -815 + Math.sin(i * .7) * 3, g0 = worldY(x, z), y = Math.max(g0, top - 4);
    const t = textTex([word[i]], 128, 160, null, '#ffffff', '900 150px Rubik, Arial Black, sans-serif');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, fog: false, color: 0xf4f4f4 }));
    m.position.set(x, y + 16, z); m.rotation.x = -.12; scene.add(m);
    for (const px of [-7, 7]) { const ph = y + 12 - g0; const p = new THREE.Mesh(new THREE.BoxGeometry(.4, ph, .4), post); p.position.set(x + px, g0 + ph / 2 - .5, z - 1); scene.add(p); }
    addBox(x - 12, x + 12, z - 1.5, z + .5, y + 20, 'sign', g0 - 1);
  }
}
// ---------- radio mast ----------
const MAST = { x: 330, z: -1010 }; MAST.y = worldY(MAST.x, MAST.z);
{ const g = new THREE.CylinderGeometry(.35, 2.2, 70, 4, 1, true); g.translate(0, 35, 0); const m = new THREE.Mesh(g, farFog(new THREE.MeshLambertMaterial({ color: 0xd9dde2, wireframe: true }), 3)); m.position.set(MAST.x, MAST.y, MAST.z); scene.add(m); }
// ---------- village «Мелстроевка» + gas station ----------
const VHOUSES = [];
{
  const wallB = new GeoBatch(), roofB = new GeoBatch(), road = WROADS.find(r => r.name === 'Мелстроевка');
  const houseAt = (x, z, yaw, W, D) => {
    const y = worldY(x, z) - .3, H = 3.2 + (W > 9 ? 2.8 : 0), c = Math.cos(yaw), s = Math.sin(yaw), R = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const corners = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
    for (let k = 0; k < 4; k++) { const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 4], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L;
      wallB.quad(R(bx, 0, bz), R(ax, 0, az), R(ax, H, az), R(bx, H, bz), [nx * c + nz * s, 0, -nx * s + nz * c], [[0, 0], [L / 3, 0], [L / 3, H / 3], [0, H / 3]]); }
    const rh = W * .32, ov = .5; // gable roof along D
    for (const sd of [-1, 1]) { const ny = W / 2, nn = [sd * rh * c / ny, 1, -sd * rh * s / ny];
      roofB.quad(R(sd * (W / 2 + ov), H - .25, D / 2 + ov), R(sd * (W / 2 + ov), H - .25, -D / 2 - ov), R(0, H + rh, -D / 2 - ov), R(0, H + rh, D / 2 + ov), nn, [[0, 0], [(D + 2 * ov) / 3, 0], [(D + 2 * ov) / 3, W / 4], [0, W / 4]]);
      const gz = sd * D / 2, ga = sd < 0 ? W / 2 : -W / 2; wallB.quad(R(-ga, H, gz), R(ga, H, gz), R(0, H + rh, gz), R(0, H + rh, gz), [s * sd, 0, c * sd], [[0, 0], [W / 3, 0], [W / 6, rh / 3], [W / 6, rh / 3]]); }
    const r = Math.hypot(W, D) / 2; addBox(x - r * .72, x + r * .72, z - r * .72, z + r * .72, y + H + rh, 'house', y - .5); VHOUSES.push({ x, z, y, H });
  };
  for (let i = 0, k = 0; i < road.pts.length; i += 1) { const p = road.pts[i]; if (Math.hypot(p.x - VILLAGE.x, p.z - VILLAGE.z) > 140 || i % 7) continue;
    const q = road.pts[Math.min(road.pts.length - 1, i + 1)], yaw = Math.atan2(q.x - p.x, q.z - p.z);
    for (const sd of [-1, 1]) { const nx = Math.cos(yaw) * sd, nz = -Math.sin(yaw) * sd, W = 7 + wHash(i, sd) * 4, D = 8 + wHash(sd, i) * 3, off = road.w / 2 + 9 + D / 2;
      houseAt(p.x + nx * off, p.z + nz * off, yaw + (sd > 0 ? 0 : Math.PI), W, D); k++;
    } }
  const wall = farFog(wMat({ map: TX('ph_plaster_c.jpg', 1, true), color: 0xf1e6d4, ...(Q.pbr ? { normalMap: TX('ph_plaster_n.jpg', 1) } : {}) }));
  const roof = farFog(wMat({ map: TX('ph_roof_c.jpg', 1, true), color: 0x9a6a5a, side: THREE.DoubleSide, ...(Q.pbr ? { normalMap: TX('ph_roof_n.jpg', 1) } : {}) }));
  for (const t of ['ph_plaster_c.jpg', 'ph_roof_c.jpg']) { const tx = TX(t, 1, true); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; }
  const wm = wallB.mesh(wall, false), rm = roofB.mesh(roof, false); wm.castShadow = rm.castShadow = true; wm.receiveShadow = true; scene.add(wm, rm);
  // gas station
  const gy = worldY(GAS.x, GAS.z), steel = farFog(wMat({ color: 0xe8e8e8, ...(Q.pbr ? { metalness: .5, roughness: .4 } : {}) })), red = farFog(wMat({ color: 0xd32f2f }));
  const can = new THREE.Mesh(new THREE.BoxGeometry(16, .8, 10), red); can.position.set(GAS.x, gy + 5.4, GAS.z); scene.add(can);
  for (const [dx, dz] of [[-6, -3.5], [6, -3.5], [-6, 3.5], [6, 3.5]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 5, .4), steel); p.position.set(GAS.x + dx, gy + 2.5, GAS.z + dz); scene.add(p); addBox(GAS.x + dx - .3, GAS.x + dx + .3, GAS.z + dz - .3, GAS.z + dz + .3, gy + 5, 'gas', gy - .5); }
  for (const dx of [-3, 3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.7, .5), red); p.position.set(GAS.x + dx, gy + .85, GAS.z); scene.add(p); addBox(GAS.x + dx - .5, GAS.x + dx + .5, GAS.z - .4, GAS.z + .4, gy + 1.7, 'pump', gy - .5); }
  const shop = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 7), wall); shop.position.set(GAS.x, gy + 2, GAS.z - 14); scene.add(shop); addBox(GAS.x - 5, GAS.x + 5, GAS.z - 17.5, GAS.z - 10.5, gy + 4, 'gas', gy - .5);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: textTex(['МЕЛ-ОЙЛ  ⛽'], 512, 92, '#c62828', '#ffffff', '900 60px Rubik, sans-serif') }));
  sign.position.set(GAS.x, gy + 5.4, GAS.z + 5.02); scene.add(sign);
  const s2 = sign.clone(); s2.position.z = GAS.z - 5.02; s2.rotation.y = Math.PI; scene.add(s2);
  // big green road signs at the four exits
  for (const [dx, dz, txt] of [[0, 1, ['↓ ПЛЯЖ · МЕЛ-ОЙЛ', '↑ ЦЕНТР']], [0, -1, ['↑ ГОРА МЕЛСТРОЙ', '↓ ЦЕНТР']], [1, 0, ['→ ОЗЕРО', '← ЦЕНТР']], [-1, 0, ['← МЕЛСТРОЕВКА', '→ ЦЕНТР']]]) {
    const d0 = HALF + 70, x = dx * d0, z = dz * d0, y = worldY(x, z), yaw = Math.atan2(dx, dz);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.4), new THREE.MeshLambertMaterial({ map: textTex(txt, 512, 145, '#1b6e3a', '#ffffff', '700 46px Rubik, sans-serif'), side: THREE.DoubleSide }));
    b.position.set(x, y + 6.4, z); b.rotation.y = yaw + Math.PI; scene.add(b);
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.3, 6.4, .3), steel); p.position.set(x + Math.cos(yaw) * sd * 7.6, y + 3.2, z - Math.sin(yaw) * sd * 7.6); scene.add(p); }
  }
}
// ---------- per-frame: culling, lights, water, highway traffic ----------
let wT = 0, hwSpawnT = 0; var wFar = Q.post ? 1000 : 760;
function aiHW(c, dt) {
  const ai = c.ai, r = ai.road, n = r.pts.length, sp = fwdSpeed(c), look = 6 + Math.abs(sp) * .55;
  const nxt = i => r.loop ? (i + n) % n : clamp(i, 0, n - 1);
  for (let k = 0; k < 6; k++) { const p = r.pts[ai.i]; if (Math.hypot(p.x - c.x, p.z - c.z) > look) break; ai.i = nxt(ai.i + ai.dir); }
  if (!r.loop && (ai.i === 0 || ai.i === n - 1)) { ai.dir = -ai.dir; }
  const p = r.pts[ai.i], q = r.pts[nxt(ai.i + ai.dir)], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, off = r.w / 4 + (r.w > 12 ? (ai.lane ? r.w / 8 : -r.w / 8) : 0) - (r.w > 12 ? 0 : 0);
  const tx = p.x + (q.z - p.z) / L * -off, tz = p.z - (q.x - p.x) / L * -off, want = Math.atan2(tx - c.x, tz - c.z);
  c.steer = clamp(-angDiff(c.yaw, want) * 2.2, -1, 1);
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let block = 99;
  for (const o of cars) { if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz; if (f > 0 && f < 30 && Math.abs(dx * fz - dz * fx) < 2.6) block = Math.min(block, f); }
  if (!P.car && !P.inside) { const dx = P.x - c.x, dz = P.z - c.z, f = dx * fx + dz * fz; if (f > 0 && f < 22 && Math.abs(dx * fz - dz * fx) < 2.2) block = Math.min(block, f); }
  const cruise = (ai.cruise || 22) * (1 - Math.abs(c.steer) * .35) * (block < 30 ? clamp((block - 7) / 23, 0, 1) : 1);
  c.thr = clamp((cruise - sp) * .25, -1, 1); c.brake = block < 9 || sp > cruise + 4 ? 1 : 0; if (c.brake) c.thr = 0;
}
function spawnHW() {
  if (cars.filter(c => c.ai && c.ai.mode === 'hw').length >= Math.round((isMobile ? 9 : 13) * crowdK)) return;
  const r = WROADS[Math.random() < .7 ? 0 : irand(1, WROADS.length - 1)], n = r.pts.length;
  for (let t = 0; t < 12; t++) { const i = irand(0, n - 1), p = r.pts[i], d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 70 || d > 170 || Math.max(Math.abs(p.x), Math.abs(p.z)) < SKIRT + 20) continue;
    _v.set(p.x, p.h + 1, p.z).project(camera); if (d < 110 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) continue;
    const dir = Math.random() < .5 ? 1 : -1, q = r.pts[r.loop ? (i + dir + n) % n : clamp(i + dir, 0, n - 1)], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, lane = Math.random() < .5 ? 1 : 0;
    const off = r.w / 4 + (r.w > 12 ? (lane ? r.w / 8 : -r.w / 8) : 0), x = p.x + (q.z - p.z) / L * off, z = p.z - (q.x - p.x) / L * off;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 12)) continue;
    const c = makeCar(wpick(TRAFFIC_MIX)); c.x = x; c.z = z; c.y = worldY(x, z); c.yaw = Math.atan2(q.x - p.x, q.z - p.z); c.driver = 'npc'; const v0 = 14;
    c.vx = Math.sin(c.yaw) * v0; c.vz = Math.cos(c.yaw) * v0; c.ai = { mode: 'hw', road: r, i, dir, lane, cruise: r.loop ? rand(21, 29) : rand(13, 18) }; c.seedD = rand(0, 10);
    addDriver(c, 'ped'); cars.push(c); return c;
  }
}
let swimWarn = 0, wSafe = null;
function updWorld(dt) {
  wT += dt; seaN.offset.x = wT * .006; seaN.offset.y = wT * .004;
  const cx = camera.position.x, cz = camera.position.z, far = wFar;
  for (const f of forestChunks) f.im.visible = Math.hypot(f.cx - cx, f.cz - cz) < far + WCH * .7;
  if (!playing) return;
  const out = Math.max(Math.abs(P.x), Math.abs(P.z)) > HALF + 20;
  if (out && !P.inside && (hwSpawnT -= dt) < 0) { hwSpawnT = .6; spawnHW(); }
  // deep sea: nobody swims or drives in there
  const deep = (x, z) => worldY(x, z) < WL - 1.1;
  if (!P.inside) { const o = P.car || P; if (deep(o.x, o.z)) { if (wSafe) { o.x = wSafe.x; o.z = wSafe.z; } if (P.car) { P.car.vx *= -.2; P.car.vz *= -.2; } if ((swimWarn -= dt) < 0) { swimWarn = 4; toast('🌊 Мелстрой не умеет плавать. Назад!', 'bad', 1600); splash(o.x, WL, o.z + 3); } } else wSafe = { x: o.x, z: o.z }; }
  for (const c of cars) if (c !== P.car && c.ai && c.ai.mode === 'hw' && deep(c.x, c.z)) { c.vx *= .5; c.vz = -5; }
  // night lights out of town
  const n = TOD.night; if (n > .05 && !P.inside) {
    for (const l of HWLAMPS) { if (Math.abs(l.x - cx) + Math.abs(l.z - cz) > 220) continue; lg(l.hx, l.y + 7.7, l.hz, 0xffc46b, 3, n * .9); gpool(l.hx, worldY(l.hx, l.hz) + .1, l.hz, 0, 13, 13, 0xffc46b, n * .5, false); }
    if (Math.floor(wT * 1.2) % 2) lg(MAST.x, MAST.y + 71, MAST.z, 0xff2020, 9, .9);
    if (Math.hypot(GAS.x - cx, GAS.z - cz) < 260) { lg(GAS.x, worldY(GAS.x, GAS.z) + 4.9, GAS.z, 0xfff2d0, 9, n * .8); gpool(GAS.x, worldY(GAS.x, GAS.z) + .1, GAS.z, 0, 22, 22, 0xfff2d0, n * .6, false); }
    for (const h of VHOUSES) if (Math.abs(h.x - cx) + Math.abs(h.z - cz) < 260) lg(h.x, h.y + h.H * .5, h.z, 0xffb74d, 5, n * .55);
  }
}
function splash(x, y, z) { for (let i = 0; i < 6; i++) smoke(x + rand(-1, 1), y + .3, z + rand(-1, 1), 0xdfefff, 1.6, 1); }
// fog opens up out of town so the landscape reads
nightListeners.push(() => { if (indoorSky) return; const m = Math.max(Math.abs(camera.position.x), Math.abs(camera.position.z)), k = ws(HALF - 60, HALF + 180, m); scene.fog.far *= 1 + k * 1.5; scene.fog.near *= 1 + k * 1.6; });
camera.far = 1900; camera.updateProjectionMatrix();
// minimap: paint the landscape under the city
{
  const g = mapBase.getContext('2d'), sc = mapBase.width / (2 * LIMIT), tx = v => (v + LIMIT) * sc;
  const city = document.createElement('canvas'); city.width = city.height = mapBase.width; city.getContext('2d').drawImage(mapBase, 0, 0);
  const st = 3;
  for (let j = 0; j < WN; j += st) for (let i = 0; i < WN; i += st) { const x = i * WS - WE, z = j * WS - WE; if (Math.abs(x) > LIMIT + 30 || Math.abs(z) > LIMIT + 30) continue; const h = WH[j * WN + i];
    g.fillStyle = h < WL - .3 ? '#3f7fa3' : lakeD(x, z) < 1 ? '#cfe6f1' : h < 1.6 && z > coastZ(x) - 90 ? '#e3d29c' : h > 70 ? `rgb(${150 + Math.min(80, h * .4)},${152 + Math.min(80, h * .4)},${160 + Math.min(80, h * .4)})` : '#e9eef2'; g.fillRect(tx(x - WS * st / 2), tx(z - WS * st / 2), WS * st * sc + 1, WS * st * sc + 1); }
  g.fillStyle = 'rgba(40,90,60,.5)'; for (const f of forestChunks) { const a = new THREE.Matrix4(), v = new THREE.Vector3(); for (let i = 0; i < f.im.count; i += 2) { f.im.getMatrixAt(i, a); v.setFromMatrixPosition(a); g.fillRect(tx(v.x) - 1.5, tx(v.z) - 1.5, 3, 3); } }
  g.lineCap = g.lineJoin = 'round';
  for (const [w, col] of [[1.35, '#2a2d33'], [1, '#6c7079']]) for (const r of WROADS) { g.strokeStyle = r.loop ? (w > 1 ? '#2a2d33' : '#e0a030') : col; g.lineWidth = r.w * sc * w; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(tx(p.x), tx(p.z)) : g.moveTo(tx(p.x), tx(p.z))); if (r.loop) g.closePath(); g.stroke(); }
  const a = tx(-HALF - 8), b = (2 * HALF + 16) * sc; g.drawImage(city, a, a, b, b, a, a, b, b);
  g.fillStyle = '#fff'; g.font = `700 ${Math.round(28 * sc * 2)}px Rubik, sans-serif`; g.textAlign = 'center';
  for (const [t, x, z] of [['МЕЛСТРОЕВКА', VILLAGE.x, VILLAGE.z - 60], ['ОЗЕРО', LAKE.x, LAKE.z], ['ПЛЯЖ', -250, coastZ(-250) - 20], ['ГОРА', 0, -860], ...DISTRICTS.map(D => { const [x, z] = dPt(D, (D.r0 + D.r1) / 2, 0); return [D.name.toUpperCase(), x, z]; })]) g.fillText(t, tx(x), tx(z));
}

// v11: the starter cranks when Мелстрой gets into a car (CC0 recording, looneybits @ opengameart)
{ const _ec = enterCar; enterCar = function (c) { const r = _ec.apply(this, arguments); if (P.car === c) playSnd('snd/start.wav', .55); return r; }; }
