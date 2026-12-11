import * as THREE from 'three';
/* =====================================================================
   GRAND OF MELSTROY 2 — 3D
   ===================================================================== */
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const TEST = /[?&]test/.test(location.search);

/* ---------- renderer ---------- */
const canvas = $('#c');
const isMobile = matchMedia('(pointer:coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile || devicePixelRatio < 2, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const SKY = new THREE.Color(0x9fd3ff);
scene.background = SKY.clone();
scene.fog = new THREE.Fog(0x9fd3ff, 90, 230);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const hemi = new THREE.HemisphereLight(0xdff1ff, 0x5a4a3a, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.position.set(80, 140, 50); scene.add(sun);

/* ---------- textures ---------- */
function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4; return t;
}
function noise(g, w, h, a, n = 900) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
// facade: one tile = 4m wide x 3.5m tall (one window)
function facadeTex(wall, win, frame, shop) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h); noise(g, w, h, .07, 200);
    g.fillStyle = frame; g.fillRect(12, 12, 40, 38);
    const gr = g.createLinearGradient(0, 14, 0, 48); gr.addColorStop(0, win); gr.addColorStop(1, '#1b2a3a');
    g.fillStyle = gr; g.fillRect(15, 15, 34, 32);
    g.fillStyle = '#ffffff22'; g.fillRect(15, 15, 34, 4);
    g.fillStyle = frame; g.fillRect(31, 15, 2, 32);
    g.fillStyle = '#0003'; g.fillRect(0, 58, 64, 6);
  });
}
const PALETTES = [
  ['#d8cbb3', '#7fb2d9', '#f5f0e6'], ['#b5543c', '#8fc3e8', '#e8d9c4'], ['#8a9aa6', '#a9d6f5', '#e3e9ee'],
  ['#e8d27a', '#76a7cf', '#fff6d8'], ['#6d7f8f', '#9fd0ff', '#c9d3db'], ['#c98d74', '#88bde2', '#f3e2d6'],
  ['#4e5d6c', '#61dafb', '#2b3640'], ['#f0f0f0', '#7cb7e6', '#9aa7b3'],
];
const facadeMats = PALETTES.map(p => new THREE.MeshLambertMaterial({ map: facadeTex(...p) }));
const roofMat = new THREE.MeshLambertMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#5b5f66'; g.fillRect(0, 0, w, h); noise(g, w, h, .15, 500); }) });
const asphaltTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#3a3d42'; g.fillRect(0, 0, w, h); noise(g, w, h, .12, 2500); });
asphaltTex.repeat.set(80, 80);
const sidewalkTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#a7a39b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8c887f'; g.lineWidth = 2; g.strokeRect(0, 0, 32, 32); g.strokeRect(32, 32, 32, 32); g.strokeRect(32, 0, 32, 32); g.strokeRect(0, 32, 32, 32); noise(g, w, h, .08, 300); });
const grassTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#5f9e3f'; g.fillRect(0, 0, w, h); noise(g, w, h, .18, 900); });
const lineTex = canvasTex(32, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.fillRect(13, 0, 6, 36); });
const blobTex = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, false);
const bloodTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#7a0000'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(32 + rand(-14, 14), 32 + rand(-14, 14), rand(5, 14), 0, 7); g.fill(); } }, false);
function signTex(text, bg, fg, w = 512, h = 128) {
  return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = fg; let fs = 70; g.font = `900 ${fs}px Russo, Rubik, sans-serif`; while (g.measureText(text).width > w - 40 && fs > 20) { fs -= 4; g.font = `900 ${fs}px Russo, Rubik, sans-serif`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); }, false);
}

/* ---------- geometry merge helper ---------- */
class GeoBatch {
  constructor() { this.p = []; this.n = []; this.uv = []; this.idx = []; }
  quad(a, b, c, d, nrm, uvs) { // a b c d counter-clockwise seen from outside
    const i = this.p.length / 3;
    for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) this.n.push(nrm[0], nrm[1], nrm[2]);
    for (const u of uvs) this.uv.push(u[0], u[1]);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // box sides, uv in tiles of (tw x th) meters
  boxSides(x0, x1, y0, y1, z0, z1, tw = 4, th = 3.5) {
    const W = (x1 - x0) / tw, D = (z1 - z0) / tw, H = (y1 - y0) / th, v0 = y0 / th;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[0, v0], [W, v0], [W, v0 + H], [0, v0 + H]]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[0, v0], [W, v0], [W, v0 + H], [0, v0 + H]]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[0, v0], [D, v0], [D, v0 + H], [0, v0 + H]]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[0, v0], [D, v0], [D, v0 + H], [0, v0 + H]]);
  }
  top(x0, x1, y, z0, z1, ts = 8) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [[x0 / ts, z1 / ts], [x1 / ts, z1 / ts], [x1 / ts, z0 / ts], [x0 / ts, z0 / ts]]); }
  bottom(x0, x1, y, z0, z1) { this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}

/* ---------- collision grid ---------- */
const CELL = 16, grid = new Map(), colliders = [];
function addBox(minx, maxx, minz, maxz, h = 100, tag = null) {
  const b = { minx, maxx, minz, maxz, h, tag }; colliders.push(b);
  for (let cx = Math.floor(minx / CELL); cx <= Math.floor(maxx / CELL); cx++)
    for (let cz = Math.floor(minz / CELL); cz <= Math.floor(maxz / CELL); cz++) {
      const k = cx * 100003 + cz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b);
    }
  return b;
}
const _seen = new Set();
function boxesNear(x, z, r) {
  const out = []; _seen.clear();
  for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++)
    for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++) {
      const l = grid.get(cx * 100003 + cz); if (!l) continue;
      for (const b of l) if (!_seen.has(b)) { _seen.add(b); out.push(b); }
    }
  return out;
}
// push circle out of boxes; returns true if collided
function collideCircle(o, r, y = 0) {
  let hit = false;
  for (const b of boxesNear(o.x, o.z, r)) {
    if (y > b.h) continue;
    const cx = clamp(o.x, b.minx, b.maxx), cz = clamp(o.z, b.minz, b.maxz);
    let dx = o.x - cx, dz = o.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      hit = true;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); o.x = cx + dx / d * r; o.z = cz + dz / d * r; }
      else { // inside: push to nearest edge
        const e = [o.x - b.minx, b.maxx - o.x, o.z - b.minz, b.maxz - o.z]; const m = Math.min(...e);
        if (m === e[0]) o.x = b.minx - r; else if (m === e[1]) o.x = b.maxx + r; else if (m === e[2]) o.z = b.minz - r; else o.z = b.maxz + r;
      }
    }
  }
  return hit;
}
function pointBlocked(x, z, y = 1) { for (const b of boxesNear(x, z, 0)) if (y < b.h && x > b.minx && x < b.maxx && z > b.minz && z < b.maxz) return b; return null; }
function los(ax, az, bx, bz, y = 1.4) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 2);
  for (let i = 1; i < n; i++) { const t = i / n; if (pointBlocked(ax + (bx - ax) * t, az + (bz - az) * t, y)) return false; }
  return true;
}

/* ---------- city layout ---------- */
const NB = 8, BLK = 60, ROAD = 14, PITCH = BLK + ROAD, HALF = NB * PITCH / 2; // roads at -HALF + i*PITCH
const roadPos = i => -HALF + i * PITCH;
const blockMin = i => roadPos(i) + ROAD / 2; // block spans [blockMin, blockMin+BLK]
const LIMIT = HALF + 28;
const city = new THREE.Group(); scene.add(city);
const groundY = (x, z) => {
  if (Math.abs(x) > HALF + 7 || Math.abs(z) > HALF + 7) return 0.25;
  const fx = ((x + HALF) % PITCH + PITCH) % PITCH, fz = ((z + HALF) % PITCH + PITCH) % PITCH;
  return (fx > ROAD / 2 && fx < PITCH - ROAD / 2 && fz > ROAD / 2 && fz < PITCH - ROAD / 2) ? 0.25 : 0;
};
const onRoad = (x, z) => groundY(x, z) === 0;

// ground
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 14, 2 * HALF + 14), new THREE.MeshLambertMaterial({ map: asphaltTex }));
  g.rotation.x = -Math.PI / 2; city.add(g);
  const gt = grassTex.clone(); gt.repeat.set(120, 120); gt.needsUpdate = true;
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ map: gt }));
  gr.rotation.x = -Math.PI / 2; gr.position.y = -0.02; city.add(gr);
  // lane lines
  const lb = new GeoBatch();
  for (let i = 0; i <= NB; i++) {
    const p = roadPos(i);
    for (let j = 0; j < NB; j++) {
      const a = blockMin(j), b = a + BLK, L = BLK / 3;
      lb.quad([p - .15, .02, b], [p + .15, .02, b], [p + .15, .02, a], [p - .15, .02, a], [0, 1, 0], [[0, 0], [1, 0], [1, L], [0, L]]);
      lb.quad([a, .02, p + .15], [b, .02, p + .15], [b, .02, p - .15], [a, .02, p - .15], [0, 1, 0], [[0, 0], [0, L], [1, L], [1, 0]].map(v => [v[0], v[1]]));
    }
  }
  const lm = lb.mesh(new THREE.MeshLambertMaterial({ map: lineTex, transparent: true, depthWrite: false })); city.add(lm);
  // outer wall (fence)
  const fb = new GeoBatch(), L2 = LIMIT;
  fb.boxSides(-L2 - 1, L2 + 1, 0, 3, -L2 - 1, -L2); fb.boxSides(-L2 - 1, L2 + 1, 0, 3, L2, L2 + 1);
  fb.boxSides(-L2 - 1, -L2, 0, 3, -L2, L2); fb.boxSides(L2, L2 + 1, 0, 3, -L2, L2);
  city.add(fb.mesh(new THREE.MeshLambertMaterial({ color: 0x8d6e63 })));
  addBox(-L2 - 5, L2 + 5, -L2 - 5, -L2); addBox(-L2 - 5, L2 + 5, L2, L2 + 5); addBox(-L2 - 5, -L2, -L2, L2); addBox(L2, L2 + 5, -L2, L2);
}

const sideB = new GeoBatch(), sideTopB = new GeoBatch();
const facB = PALETTES.map(() => new GeoBatch()), roofB = new GeoBatch();
const doors = []; // {x,z,nx,nz,kind,name,id}
const treeSpots = [], lampSpots = [];
const special = {
  '3,3': 'mansion', '4,3': 'park', '2,5': 'guns', '5,2': 'shaurma', '6,6': 'cars', '1,2': 'clothes',
  '5,5': 'police', '2,1': 'hospital', '7,0': 'site', '0,7': 'park2', '4,6': 'houses', '6,3': 'houses', '1,5': 'houses',
};
const POI = {};
function building(x0, x1, z0, z1, h, pal) {
  facB[pal].boxSides(x0, x1, 0, h, z0, z1); roofB.top(x0, x1, h, z0, z1);
  // roof rim
  addBox(x0, x1, z0, z1, h);
}
function addDoor(x, z, nx, nz, kind, name, extra = {}) { const d = { x, z, nx, nz, kind, name, id: doors.length, ...extra }; doors.push(d); return d; }
// door helper on a building facade facing road direction
function facadeDoor(x0, x1, z0, z1, side, kind, name, extra) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (side === 'N') return addDoor(cx, z0 - .9, 0, -1, kind, name, extra);
  if (side === 'S') return addDoor(cx, z1 + .9, 0, 1, kind, name, extra);
  if (side === 'W') return addDoor(x0 - .9, cz, -1, 0, kind, name, extra);
  return addDoor(x1 + .9, cz, 1, 0, kind, name, extra);
}
const signs = [];
function addSign(d, text, bg, fg, w = 10) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: signTex(text, bg, fg) }));
  m.position.set(d.x - d.nx * .8 + d.nx * .05, 5.2, d.z - d.nz * .8 + d.nz * .05);
  m.rotation.y = Math.atan2(d.nx, d.nz); city.add(m); signs.push(m);
}
function doorMesh(d, col = 0x5d4037) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), new THREE.MeshLambertMaterial({ color: col }));
  m.position.set(d.x - d.nx * .88, 1.75, d.z - d.nz * .88); m.rotation.y = Math.atan2(d.nx, d.nz); city.add(m);
}
const parkB = new GeoBatch();
for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
  const X0 = blockMin(bx), Z0 = blockMin(bz), X1 = X0 + BLK, Z1 = Z0 + BLK;
  const sp = special[bx + ',' + bz];
  // sidewalk slab
  sideB.boxSides(X0, X1, 0, .25, Z0, Z1, 4, 4); sideTopB.top(X0, X1, .25, Z0, Z1, 4);
  for (let t = 3; t < BLK; t += 12) { lampSpots.push([X0 + t, Z0 + 1], [X0 + t, Z1 - 1]); }
  const inset = 4, a0 = X0 + inset, a1 = X1 - inset, c0 = Z0 + inset, c1 = Z1 - inset;
  if (sp === 'park' || sp === 'park2') {
    parkB.top(X0 + 2, X1 - 2, .27, Z0 + 2, Z1 - 2, 6);
    for (let i = 0; i < 14; i++) treeSpots.push([rand(X0 + 5, X1 - 5), rand(Z0 + 5, Z1 - 5)]);
    POI[sp] = { x: (X0 + X1) / 2, z: (Z0 + Z1) / 2 };
    if (sp === 'park') { // fountain
      const f = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, .8, 20), new THREE.MeshLambertMaterial({ color: 0xbdbdbd }));
      f.position.set((X0 + X1) / 2, .6, (Z0 + Z1) / 2); city.add(f);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, .1, 20), new THREE.MeshLambertMaterial({ color: 0x4fc3f7 }));
      w.position.set((X0 + X1) / 2, 1, (Z0 + Z1) / 2); city.add(w);
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4, 1.2), new THREE.MeshLambertMaterial({ color: 0xffd54a }));
      st.position.set((X0 + X1) / 2, 2.5, (Z0 + Z1) / 2); city.add(st);
      addBox((X0 + X1) / 2 - 4, (X0 + X1) / 2 + 4, (Z0 + Z1) / 2 - 4, (Z0 + Z1) / 2 + 4, 1.2);
    }
    continue;
  }
  if (sp === 'site') {
    POI.site = { x: (X0 + X1) / 2, z: (Z0 + Z1) / 2 };
    const mat = new THREE.MeshLambertMaterial({ color: 0xffa000 });
    const fr = new GeoBatch();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = a0 + 4 + i * 14, z = c0 + 4 + j * 14; if ((i == 1 || i == 2) && (j == 1 || j == 2)) continue; fr.boxSides(x, x + .8, 0, 18, z, z + .8); fr.top(x, x + .8, 18, z, z + .8); addBox(x, x + .8, z, z + .8, 18); }
    for (let k = 1; k <= 3; k++) { const y = k * 6; fr.boxSides(a0 + 4, a0 + 46.8, y, y + .6, c0 + 4, c0 + 4.8); fr.boxSides(a0 + 4, a0 + 46.8, y, y + .6, c0 + 46, c0 + 46.8); fr.boxSides(a0 + 4, a0 + 4.8, y, y + .6, c0 + 4, c0 + 46.8); fr.boxSides(a0 + 46, a0 + 46.8, y, y + .6, c0 + 4, c0 + 46.8); }
    city.add(fr.mesh(mat));
    const cr = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });
    for (let i = 0; i < 10; i++) { const x = rand(a0 + 12, a1 - 12), z = rand(c0 + 12, c1 - 12), s = rand(1.4, 2.4); const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), cr); m.position.set(x, s / 2 + .25, z); m.rotation.y = rand(0, 3); city.add(m); addBox(x - s / 2, x + s / 2, z - s / 2, z + s / 2, s); }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: signTex('СТРОЙКА «МЕЛСТРОЙ-СИТИ»', '#ffa000', '#000') }));
    sg.position.set((X0 + X1) / 2, 3, Z1 - .5); city.add(sg);
    continue;
  }
  if (sp === 'mansion') {
    const x0 = a0 + 6, x1 = a1 - 6, z0 = c0 + 8, z1 = c1 - 10;
    const mm = new GeoBatch(); mm.boxSides(x0, x1, 0, 12, z0, z1, 6, 6); mm.top(x0, x1, 12, z0, z1);
    const mmesh = mm.mesh(new THREE.MeshLambertMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#f5f0e1'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d4af37'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillStyle = '#263238'; g.fillRect(14, 12, 36, 40); g.fillStyle = '#d4af37'; g.fillRect(14, 30, 36, 2); g.fillRect(31, 12, 2, 40); }) }));
    city.add(mmesh); addBox(x0, x1, z0, z1, 12);
    for (let i = 0; i < 4; i++) { const col = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 11, 10), new THREE.MeshLambertMaterial({ color: 0xffffff })); col.position.set((x0 + x1) / 2 - 9 + i * 6, 5.75, z1 + 2.5); city.add(col); addBox(col.position.x - .6, col.position.x + .6, col.position.z - .6, col.position.z + .6, 11); }
    const d = facadeDoor(x0, x1, z0, z1, 'S', 'mansion', 'Особняк Мелстроя'); doorMesh(d, 0xd4af37);
    addSign(d, 'ОСОБНЯК МЕЛСТРОЯ', '#111', '#d4af37', 12); signs[signs.length - 1].position.y = 10.5;
    POI.mansion = d; POI.garage = { x: (x0 + x1) / 2 + 14, z: z1 + 8 };
    const pool = new THREE.Mesh(new THREE.BoxGeometry(14, .1, 6), new THREE.MeshLambertMaterial({ color: 0x29b6f6 })); pool.position.set((x0 + x1) / 2 - 12, .3, z1 + 8); city.add(pool);
    for (let i = 0; i < 8; i++) treeSpots.push([X0 + 3 + i * 7.5, Z0 + 3]);
    continue;
  }
  // regular / service blocks: lots
  let lots;
  const r = Math.random();
  if (sp) lots = [[a0, a1, c0, c1]];
  else if (r < .3) lots = [[a0, a1, c0, c1]];
  else if (r < .6) lots = [[a0, (a0 + a1) / 2 - 2, c0, c1], [(a0 + a1) / 2 + 2, a1, c0, c1]];
  else lots = [[a0, (a0 + a1) / 2 - 2, c0, (c0 + c1) / 2 - 2], [(a0 + a1) / 2 + 2, a1, c0, (c0 + c1) / 2 - 2], [a0, (a0 + a1) / 2 - 2, (c0 + c1) / 2 + 2, c1], [(a0 + a1) / 2 + 2, a1, (c0 + c1) / 2 + 2, c1]];
  const nearCenter = Math.hypot(bx - 3.5, bz - 3.5);
  lots.forEach((L, li) => {
    let [x0, x1, z0, z1] = L;
    // outward side
    const sides = [];
    if (z0 <= c0 + .1) sides.push('N'); if (z1 >= c1 - .1) sides.push('S'); if (x0 <= a0 + .1) sides.push('W'); if (x1 >= a1 - .1) sides.push('E');
    const side = pick(sides);
    let h;
    if (sp === 'houses') h = pick([7, 7, 10.5]);
    else if (sp) h = 10.5;
    else h = Math.round(clamp(rand(3, 17) - nearCenter * 1.6 + (lots.length == 1 ? 3 : 0), 2, 16)) * 3.5;
    const pal = sp === 'police' ? 4 : sp === 'hospital' ? 7 : irand(0, PALETTES.length - 1);
    building(x0, x1, z0, z1, h, pal);
    if (sp === 'guns') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Пушки у Палыча', { shop: 'guns' }); doorMesh(d); addSign(d, '🔫 ПУШКИ У ПАЛЫЧА', '#212121', '#ff5252'); POI.guns = d; }
    else if (sp === 'shaurma') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Шаурма у Ашота', { shop: 'food' }); doorMesh(d); addSign(d, '🌯 ШАУРМА У АШОТА', '#ffeb3b', '#bf360c'); POI.shaurma = d; }
    else if (sp === 'cars') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Мелстрой Моторс', { shop: 'cars' }); doorMesh(d, 0x90caf9); addSign(d, 'МЕЛСТРОЙ МОТОРС', '#0d47a1', '#fff'); POI.cars = d; }
    else if (sp === 'clothes') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Спортивки «Гуччи с рынка»', { shop: 'clothes' }); doorMesh(d); addSign(d, '👕 ГУЧЧИ С РЫНКА', '#f8bbd0', '#880e4f'); POI.clothes = d; }
    else if (sp === 'police') { const d = facadeDoor(x0, x1, z0, z1, side, 'none', 'Полиция'); doorMesh(d, 0x1a237e); addSign(d, 'ПОЛИЦИЯ', '#0d47a1', '#fff'); POI.police = d; }
    else if (sp === 'hospital') { const d = facadeDoor(x0, x1, z0, z1, side, 'none', 'Больница'); doorMesh(d, 0xeeeeee); addSign(d, '✚ БОЛЬНИЦА', '#fff', '#d32f2f'); POI.hospital = d; }
    else if ((sp === 'houses' || (Math.random() < .22 && h <= 24))) { const d = facadeDoor(x0, x1, z0, z1, side, 'house', 'Квартира', { stash: true }); doorMesh(d); }
  });
}
city.add(sideB.mesh(new THREE.MeshLambertMaterial({ color: 0x8f8a80 })));
city.add(sideTopB.mesh(new THREE.MeshLambertMaterial({ map: sidewalkTex })));
facB.forEach((b, i) => { if (b.p.length) city.add(b.mesh(facadeMats[i])); });
city.add(roofB.mesh(roofMat));
{ const gt = grassTex.clone(); gt.needsUpdate = true; city.add(parkB.mesh(new THREE.MeshLambertMaterial({ map: gt }))); }

// trees & lamps (instanced)
function instanced(geo, mat, list, fn) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => { fn(o, p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); city.add(m); return m;
}
for (let i = 0; i < 70; i++) { // street trees on sidewalks
  const bx = irand(0, NB - 1), bz = irand(0, NB - 1); if (special[bx + ',' + bz] === 'mansion') continue;
  const X0 = blockMin(bx), Z0 = blockMin(bz); const s = irand(0, 3), t = rand(6, BLK - 6);
  treeSpots.push(s == 0 ? [X0 + t, Z0 + 2] : s == 1 ? [X0 + t, Z0 + BLK - 2] : s == 2 ? [X0 + 2, Z0 + t] : [X0 + BLK - 2, Z0 + t]);
}
instanced(new THREE.CylinderGeometry(.18, .25, 2.6, 6), new THREE.MeshLambertMaterial({ color: 0x6d4c41 }), treeSpots, (o, p) => { o.position.set(p[0], 1.5, p[1]); });
instanced(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshLambertMaterial({ color: 0x3f8f3a, flatShading: true }), treeSpots, (o, p) => { o.position.set(p[0], 3.6, p[1]); o.scale.setScalar(rand(.8, 1.3)); o.rotation.y = rand(0, 6); });
treeSpots.forEach(p => addBox(p[0] - .3, p[0] + .3, p[1] - .3, p[1] + .3, 3));
instanced(new THREE.CylinderGeometry(.08, .1, 5, 5), new THREE.MeshLambertMaterial({ color: 0x37474f }), lampSpots, (o, p) => o.position.set(p[0], 2.75, p[1]));
instanced(new THREE.BoxGeometry(.5, .2, .5), new THREE.MeshBasicMaterial({ color: 0xfff59d }), lampSpots, (o, p) => o.position.set(p[0], 5.2, p[1]));

// billboards with Melstroy
{
  const heroImg = new Image(); heroImg.src = 'hero.jpg';
  const bbTex = canvasTex(512, 256, (g) => { g.fillStyle = '#111'; g.fillRect(0, 0, 512, 256); }, false);
  heroImg.onload = () => {
    const g = bbTex.image.getContext('2d'); const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#ff6f00'); gr.addColorStop(1, '#d500f9');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.drawImage(heroImg, 6, 6, 244, 244);
    g.fillStyle = '#fff'; g.font = '900 46px Russo, Rubik, sans-serif'; g.fillText('ДОНАТЬ', 270, 90); g.fillText('МЕЛСТРОЮ', 262, 145);
    g.font = '700 26px Rubik, sans-serif'; g.fillText('стрим каждый день', 270, 200); bbTex.needsUpdate = true;
  };
  const mat = new THREE.MeshBasicMaterial({ map: bbTex }), pole = new THREE.MeshLambertMaterial({ color: 0x455a64 });
  for (let i = 0; i < 9; i++) {
    const bx = irand(0, NB - 1), bz = irand(0, NB - 1);
    if (special[bx + ',' + bz]) continue;
    const x = blockMin(bx) + 2.2, z = blockMin(bz) + rand(10, 50);
    const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 6, .4), pole); p.position.set(x, 3, z); city.add(p);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), mat); b.position.set(x - .25, 7, z); b.rotation.y = -Math.PI / 2; city.add(b);
    addBox(x - .3, x + .3, z - .3, z + .3, 6);
  }
}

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

/* =================== STATE =================== */
const WEAPONS = {
  fist: { name: 'Кулаки', icon: '👊', dmg: 25, range: 2, rate: .42, melee: true },
  pistol: { name: 'Пистолет', icon: '🔫', dmg: 34, range: 45, rate: .3, snd: 'pistol', price: 500, ammoPrice: 100, ammoPack: 36 },
  uzi: { name: 'Узи', icon: '💥', dmg: 17, range: 38, rate: .085, snd: 'smg', price: 2500, ammoPrice: 300, ammoPack: 120 },
  shotgun: { name: 'Дробовик', icon: '🧨', dmg: 20, pellets: 6, range: 22, rate: .85, snd: 'shotgun', price: 4000, ammoPrice: 250, ammoPack: 24 },
};
const OUTFITS = [
  { id: 'gucci', name: 'Классика (чёрная)', shirt: 0x1c1c24, pants: 0x1c1c24, stripes: 0xff7043, price: 0 },
  { id: 'white', name: 'Белый костюм', shirt: 0xf5f5f5, pants: 0xf5f5f5, stripes: 0xd4af37, price: 300 },
  { id: 'red', name: 'Красный адидас', shirt: 0xc62828, pants: 0x111111, stripes: 0xffffff, price: 300 },
  { id: 'gold', name: 'Золотой на стрим', shirt: 0xd4af37, pants: 0x3e2723, stripes: 0x111111, price: 1500 },
  { id: 'pink', name: 'Розовый «для Ники»', shirt: 0xf48fb1, pants: 0xf48fb1, stripes: 0xffffff, price: 700 },
];
const DEF_SAVE = { money: 300, hp: 100, armor: 0, weapons: { fist: 1 }, ammo: { pistol: 0, uzi: 0, shotgun: 0 }, cur: 'fist', story: 0, cars: [], outfit: 'gucci', stash: {}, day: 0, wanted: 0, energy: 0 };
let S = JSON.parse(JSON.stringify(DEF_SAVE));
try { const s = JSON.parse(localStorage.getItem('gm2save') || 'null'); if (s) S = Object.assign(S, s); S.wanted = 0; } catch (e) { }
function save() { try { localStorage.setItem('gm2save', JSON.stringify(S)); } catch (e) { } }

/* =================== PLAYER =================== */
const P = { x: 0, z: 0, y: 0, vy: 0, yaw: 0, speed: 0, car: null, inside: null, hp: 100, dead: false, kind: 'player', aimT: 0, fireCd: 0, punchT: 0 };
let playerModel = null;
function buildPlayerModel() {
  const o = OUTFITS.find(o => o.id === S.outfit) || OUTFITS[0];
  if (playerModel) scene.remove(playerModel.root);
  playerModel = makeHuman({ eyes: true, skin: 0xf1c8a0, hair: 0x4e342e, shirt: o.shirt, pants: o.pants, stripes: o.stripes });
  scene.add(playerModel.root); P.h = playerModel;
}

/* =================== INPUT =================== */
const input = { mx: 0, mz: 0, fire: false, jump: false, act: false, keys: {} };
let camYaw = Math.PI, camPitch = .28, camDragT = 0;
const joyEl = $('#joy'), joyKnob = joyEl.firstElementChild;
let joyId = null, joyO = { x: 0, y: 0 }, lookId = null, lookLast = null;
const isBtn = e => e.target.closest && e.target.closest('.btn,#menu,#call,.scr');
addEventListener('pointerdown', e => {
  if (isBtn(e) || !playing) return;
  if (e.pointerType === 'mouse') { if (!document.pointerLockElement && !TEST) canvas.requestPointerLock?.(); else if (document.pointerLockElement) input.fire = true; return; }
  if (e.clientX < innerWidth * .45 && joyId === null) {
    joyId = e.pointerId; joyO = { x: e.clientX, y: e.clientY };
    joyEl.style.display = 'block'; joyEl.style.left = (e.clientX - 60) + 'px'; joyEl.style.top = (e.clientY - 60) + 'px';
  } else if (lookId === null) { lookId = e.pointerId; lookLast = { x: e.clientX, y: e.clientY }; }
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && document.pointerLockElement) { camYaw -= e.movementX * .0042; camPitch = clamp(camPitch + e.movementY * .003, -.25, 1.1); camDragT = 1.5; return; }
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const d = Math.hypot(dx, dy), m = 50;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    input.mx = dx / m; input.mz = dy / m; joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookId) {
    camYaw -= (e.clientX - lookLast.x) * .0075; camPitch = clamp(camPitch + (e.clientY - lookLast.y) * .005, -.25, 1.1);
    lookLast = { x: e.clientX, y: e.clientY }; camDragT = 1.5;
  }
});
const endPtr = e => {
  if (e.pointerType === 'mouse') { input.fire = false; }
  if (e.pointerId === joyId) { joyId = null; input.mx = input.mz = 0; joyEl.style.display = 'none'; joyKnob.style.transform = ''; }
  if (e.pointerId === lookId) lookId = null;
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
function holdBtn(id, on, off) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); on(); }); const f = () => { b.classList.remove('on'); off && off(); }; b.addEventListener('pointerup', f); b.addEventListener('pointerleave', f); b.addEventListener('pointercancel', f); }
holdBtn('#bFire', () => input.fire = true, () => input.fire = false);
holdBtn('#bJump', () => input.jump = true);
holdBtn('#bAct', () => input.act = true);
holdBtn('#bWep', () => cycleWeapon());
holdBtn('#bHorn', () => { sfx('horn'); hornT = .5; });
holdBtn('#bPause', () => openPause());
let hornT = 0;
addEventListener('keydown', e => {
  input.keys[e.code] = true;
  if (e.code === 'Space') input.jump = true;
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') input.act = true;
  if (e.code === 'KeyQ') cycleWeapon();
  if (e.code === 'KeyH') { sfx('horn'); hornT = .5; }
  if (e.code === 'KeyJ') input.fire = true;
  if (e.code === 'Escape' || e.code === 'KeyP') openPause();
});
addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'KeyJ') input.fire = false; });
function readMove() {
  let mx = input.mx, mz = input.mz; const k = input.keys;
  if (k.KeyW || k.ArrowUp) mz = -1; if (k.KeyS || k.ArrowDown) mz = 1; if (k.KeyA || k.ArrowLeft) mx = -1; if (k.KeyD || k.ArrowRight) mx = 1;
  return { mx, mz };
}
function cycleWeapon() {
  const own = Object.keys(WEAPONS).filter(w => S.weapons[w]);
  S.cur = own[(own.indexOf(S.cur) + 1) % own.length]; sfx('click'); updHud();
}

/* =================== PLAYER UPDATE (on foot) =================== */
const _f = new THREE.Vector3();
function updPlayerFoot(dt) {
  const { mx, mz } = readMove();
  const mag = Math.min(1, Math.hypot(mx, mz));
  const run = mag > .2;
  const sp = (S.energy > 0 ? 9.5 : 7.2) * mag;
  if (run) {
    const a = camYaw - Math.atan2(mx, -mz); // joystick relative to camera
    const dx = Math.sin(a) * sp * dt, dz = Math.cos(a) * sp * dt;
    P.x += dx; P.z += dz;
    if (P.aimT <= 0) P.yaw = P.yaw + angDiff(P.yaw, a) * Math.min(1, dt * 12);
  }
  P.speed = sp;
  const gy = P.inside ? 0 : groundY(P.x, P.z);
  if (input.jump && P.y <= gy + .01) { P.vy = 7.5; sfx('jump', .5); }
  input.jump = false;
  P.vy -= 22 * dt; P.y += P.vy * dt;
  if (P.y < gy) { P.y = gy; P.vy = 0; }
  if (P.y > gy + .01 && P.vy === 0) { P.y = Math.max(gy, P.y - dt * 4); }
  collideCircle(P, .4, P.y + .5);
  for (const c of cars) { if (c.dead && c.deadT > 30) continue; const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz), r = 1.9; if (d < r && d > 0) { P.x = c.x + dx / d * r; P.z = c.z + dz / d * r; } }
  if (!P.inside) { P.x = clamp(P.x, -LIMIT, LIMIT); P.z = clamp(P.z, -LIMIT, LIMIT); }
  P.aimT -= dt;
  animHuman(P.h, run ? sp : 0, dt, P.aimT > 0 && S.cur !== 'fist');
  if (P.punchT > 0) { P.punchT -= dt; P.h.armR.rotation.x = -Math.PI / 2 * Math.sin((1 - P.punchT / .25) * Math.PI); }
  P.h.root.position.set(P.x, P.y, P.z); P.h.root.rotation.y = P.yaw; P.h.root.visible = true;
}

/* =================== CAR PHYSICS =================== */
function driveCar(c, thr, steer, dt, brake = false) {
  const T = c.T;
  if (c.dead) { thr = 0; steer = 0; }
  if (brake) c.speed *= Math.pow(.15, dt);
  if (thr > 0) c.speed += (c.speed < 0 ? T.acc * 2 : T.acc) * thr * dt;
  else if (thr < 0) c.speed += (c.speed > 0 ? T.acc * 2.2 : T.acc * .6) * thr * dt;
  else c.speed *= Math.pow(.55, dt);
  c.speed = clamp(c.speed, -10, T.vmax * (c.hp < T.hp * .3 ? .6 : 1));
  c.steer = lerp(c.steer, steer, Math.min(1, dt * 8));
  const yr = c.steer * clamp(c.speed / 7, -1, 1) * (2.1 - Math.min(1, Math.abs(c.speed) / 50) * .9);
  c.yaw -= yr * dt;
  c.x += Math.sin(c.yaw) * c.speed * dt; c.z += Math.cos(c.yaw) * c.speed * dt;
  const ox = c.x, oz = c.z;
  if (collideCircle(c, 1.7, .5)) {
    if (Math.abs(c.speed) > 9) { sfx('crash', volAt(c.x, c.z) * Math.min(1, Math.abs(c.speed) / 30)); damageCar(c, Math.abs(c.speed) * .9, c.driver === 'player' ? 'player' : null); sparks(ox, 1, oz); }
    c.speed *= Math.abs(c.speed) > 9 ? -.25 : .7;
  }
  c.x = clamp(c.x, -LIMIT + 2, LIMIT - 2); c.z = clamp(c.z, -LIMIT + 2, LIMIT - 2);
}
function placeCar(c, dt) {
  const gy = groundY(c.x, c.z); c.y = lerp(c.y, gy, Math.min(1, dt * 10));
  c.g.visible = Math.abs(c.x - P.x) + Math.abs(c.z - P.z) < 200;
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.yaw;
  const roll = clamp(-c.steer * c.speed * .004, -.08, .08); c.body.rotation.z = roll;
  for (const w of c.wheels) w.rotation.x += c.speed * dt / .38;
  if (c.lights) { const on = Math.floor(performance.now() / 180) % 2; c.lights[0].visible = !!on; c.lights[1].visible = !on; }
}
function damageCar(c, d, by) {
  if (c.dead) return; c.hp -= d;
  if (c.hp <= 0 && !c.burnT) { c.burnT = 4.5; if (c.driver === 'player') toast('🔥 Тачка горит! <b>Вылезай!</b>', 'bad'); }
}
function explodeCar(c) {
  c.dead = true; c.deadT = 0; c.burnT = 0; c.speed = 0;
  c.bodyMat = burntMat; c.body.traverse(m => { if (m.isMesh && m.material !== glassMat) m.material = burntMat; });
  sfx('boom', volAt(c.x, c.z) + .2);
  for (let i = 0; i < 30; i++) particle(c.x, 1.5, c.z, rand(-9, 9), rand(4, 14), rand(-9, 9), pick([0xff6f00, 0xffd54a, 0xff3d00, 0x424242]), rand(.5, 1.4), rand(1, 2.5));
  shakeT = .6;
  // area damage
  for (const ch of chars) if (!ch.dead) { const d = Math.hypot(ch.x - c.x, ch.z - c.z); if (d < 8) hurtChar(ch, 120 * (1 - d / 8), 'boom', c.x, c.z); }
  const dp = Math.hypot(P.x - c.x, P.z - c.z);
  if (P.car === c) { exitCar(true); hurtPlayer(70); }
  else if (dp < 8) hurtPlayer(80 * (1 - dp / 8));
  for (const o of cars) if (o !== c && !o.dead) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < 7) damageCar(o, 60 * (1 - d / 7)); }
  if (c.lastHitBy === 'player') addWanted(1, true);
}
let shakeT = 0;

/* =================== CHARACTERS =================== */
const chars = [], cars = [];
const PED_LINES = ['Это же Мелстрой!', 'Мелстрой, донатни!', 'Можно фотку?', 'Ты лох, Мелстрой!', 'Где мои деньги, Лебовски?', 'Мелстрой, спой!', 'Я твой подписчик с 2019', 'О, стример!', 'Скинь на карту, а?', 'Мама, я в стриме!'];
const PANIC = ['А-А-А!', 'Помогите!', 'Он псих!', 'Полиция!!!', 'Мама!', 'Не стреляй!'];
function spawnChar(kind, x, z, o = {}) {
  const look = kind === 'cop' ? { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d } : kind === 'enemy' ? { shirt: o.shirt ?? 0xb71c1c, pants: 0x212121 } : {};
  const h = makeHuman(look); scene.add(h.root);
  const c = { kind, h, x, z, y: groundY(x, z), yaw: rand(0, 6.28), hp: kind === 'cop' ? 80 : kind === 'enemy' ? (o.hp ?? 90) : 50, dead: false, deadT: 0, state: 'walk', speed: 0, fireCd: rand(.5, 1.5), vx: 0, vz: 0, vy: 0, ...o };
  if (kind === 'ped') pedRoute(c);
  chars.push(c); return c;
}
function pedRoute(c) {
  c.bx = clamp(Math.floor((c.x + HALF) / PITCH), 0, NB - 1); c.bz = clamp(Math.floor((c.z + HALF) / PITCH), 0, NB - 1);
  const X0 = blockMin(c.bx) + 2, Z0 = blockMin(c.bz) + 2, X1 = X0 + BLK - 4, Z1 = Z0 + BLK - 4;
  c.corners = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]; c.ci = irand(0, 3); c.dirS = Math.random() < .5 ? 1 : -1;
}
function removeChar(c) { scene.remove(c.h.root); chars.splice(chars.indexOf(c), 1); }
function hurtChar(c, dmg, src, sx, sz) {
  if (c.dead) return; c.hp -= dmg;
  blood(c.x, 1.3, c.z, src === 'punch' ? 4 : 9); sfx('hit', volAt(c.x, c.z) * .7);
  if (c.kind === 'ped' && c.state !== 'flee') { c.state = 'flee'; c.threat = { x: sx ?? P.x, z: sz ?? P.z }; if (Math.random() < .6) bubble(c, pick(PANIC), 1.6); }
  if (c.kind === 'enemy' || c.kind === 'cop') c.aggro = true;
  if (c.kind === 'enemy' && c.group) for (const o of chars) if (o.group === c.group) o.aggro = true;
  if (c.hp <= 0) {
    c.dead = true; c.deadT = 0; c.state = 'dead';
    const a = Math.atan2(c.x - (sx ?? P.x), c.z - (sz ?? P.z)); const f = src === 'car' ? 11 : src === 'boom' ? 14 : 2.5;
    c.vx = Math.sin(a) * f; c.vz = Math.cos(a) * f; c.vy = src === 'car' || src === 'boom' ? 7 : 0;
    blood(c.x, 1.2, c.z, 16); setTimeout(() => !c.removed && bloodPool(c.x, c.z, rand(1.8, 2.8)), 600);
    if (src !== 'npc') {
      if (c.kind === 'cop') addWanted(S.wanted < 2 ? 2 : 1);
      else if (c.kind === 'ped') { if (Math.random() < .5 || copsSee()) addWanted(1); }
      if (c.kind !== 'enemy' && Math.random() < .7) dropCash(c.x, c.z, irand(20, c.kind === 'cop' ? 150 : 90));
    }
    if (c.onDeath) c.onDeath(c);
  }
}
const cashDrops = [];
const cashGeo = new THREE.BoxGeometry(.5, .12, .28), cashMat = lam(0x43a047);
function dropCash(x, z, v) { const m = new THREE.Mesh(cashGeo, cashMat); m.position.set(x, groundY(x, z) + .3, z); scene.add(m); cashDrops.push({ m, x, z, v, t: 60 }); }
function updCash(dt) {
  for (let i = cashDrops.length - 1; i >= 0; i--) {
    const c = cashDrops[i]; c.t -= dt; c.m.rotation.y += dt * 3;
    if (!P.car && Math.hypot(P.x - c.x, P.z - c.z) < 1.4) { S.money += c.v; sfx('cash'); toast(`+${c.v} ₽`, 'good', 1200); c.t = 0; updHud(); }
    if (c.t <= 0) { scene.remove(c.m); cashDrops.splice(i, 1); }
  }
}

function updChar(c, dt) {
  const h = c.h;
  if (c.dead) {
    c.deadT += dt;
    if (c.vy !== 0 || Math.abs(c.vx) > .1) { c.x += c.vx * dt; c.z += c.vz * dt; c.vy -= 22 * dt; c.y += c.vy * dt; const gy = groundY(c.x, c.z); if (c.y < gy) { c.y = gy; c.vy = 0; c.vx *= .3; c.vz *= .3; } collideCircle(c, .4, 1); }
    ragdoll(h, Math.min(1, c.deadT * 3)); h.root.position.set(c.x, c.y + .15 * Math.min(1, c.deadT * 3), c.z);
    return;
  }
  const dP = Math.hypot(P.x - c.x, P.z - c.z);
  let mvx = 0, mvz = 0, sp = 0, aim = false;
  if (c.kind === 'ped') {
    if (c.state === 'walk') {
      const tg = c.corners[c.ci]; const dx = tg[0] - c.x, dz = tg[1] - c.z, d = Math.hypot(dx, dz);
      if (d < .8) c.ci = (c.ci + c.dirS + 4) % 4; else { mvx = dx / d; mvz = dz / d; sp = 1.7; }
      if (dP < 4 && !P.car && !c.said && Math.random() < dt * .8) { c.said = true; bubble(c, pick(PED_LINES), 2.2); }
      if (gunfireT > 0 && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 30) { c.state = 'flee'; c.threat = { x: gunfireX, z: gunfireZ }; if (Math.random() < .3) bubble(c, pick(PANIC), 1.5); if (Math.random() < .3) sfx('scream', volAt(c.x, c.z) * .5); }
    } else if (c.state === 'flee') {
      const dx = c.x - c.threat.x, dz = c.z - c.threat.z, d = Math.hypot(dx, dz) || 1;
      mvx = dx / d; mvz = dz / d; sp = 5.8;
      if (d > 60) { c.state = 'walk'; pedRoute(c); }
    }
  } else { // cop / enemy
    const hostile = c.kind === 'enemy' ? (c.aggro || dP < 32) : S.wanted > 0;
    if (c.kind === 'enemy' && hostile && !c.aggro) { c.aggro = true; if (c.group) for (const o of chars) if (o.group === c.group) o.aggro = true; }
    if (hostile && !P.dead) {
      const tx = P.car ? P.car.x : P.x, tz = P.car ? P.car.z : P.z;
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1;
      const see = d < 45 && los(c.x, c.z, tx, tz);
      const want = c.kind === 'cop' && S.wanted <= 1 ? 1.2 : 9;
      if (d > want || !see) { mvx = dx / d; mvz = dz / d; sp = c.kind === 'cop' ? 6.2 : 5.4; }
      c.yaw = Math.atan2(dx, dz);
      const shoots = c.kind === 'enemy' || S.wanted >= 2;
      if (shoots && see && d < 34) {
        aim = true; c.fireCd -= dt;
        if (c.fireCd <= 0) { c.fireCd = c.kind === 'enemy' ? (c.boss ? .2 : .75) : rand(.8, 1.3); npcShoot(c, tx, tz, d); }
      } else if (!shoots && d < 1.6 && !P.car) { bustT += dt; }
    } else if (c.kind === 'cop') { // patrol / return
      if (c.home) { const dx = c.home.x - c.x, dz = c.home.z - c.z, d = Math.hypot(dx, dz); if (d > 2) { mvx = dx / d; mvz = dz / d; sp = 2; } }
    } else if (c.guard) { const dx = c.guard.x - c.x, dz = c.guard.z - c.z, d = Math.hypot(dx, dz); if (d > 3) { mvx = dx / d; mvz = dz / d; sp = 2; } }
  }
  if (sp > 0) {
    c.x += mvx * sp * dt; c.z += mvz * sp * dt;
    if (!aim) c.yaw += angDiff(c.yaw, Math.atan2(mvx, mvz)) * Math.min(1, dt * 8);
    if (collideCircle(c, .4, 1) && c.kind === 'ped' && c.state === 'flee') { c.threat.x += rand(-20, 20); c.threat.z += rand(-20, 20); }
  }
  // avoid cars (pushed)
  for (const car of cars) { const dx = c.x - car.x, dz = c.z - car.z, d = Math.hypot(dx, dz); if (d < 1.9) { const v = Math.abs(car.speed); if (v > 5 && !car.dead) { hurtChar(c, v * 6, car.driver === 'player' ? 'car' : 'npc', car.x, car.z); if (car.driver === 'player') { sfx('hit', 1); if (c.kind === 'ped' && Math.random() < .4) addWanted(1); } } else if (d > 0) { c.x = car.x + dx / d * 1.9; c.z = car.z + dz / d * 1.9; } } }
  c.x = clamp(c.x, -LIMIT, LIMIT); c.z = clamp(c.z, -LIMIT, LIMIT);
  c.y = groundY(c.x, c.z);
  h.root.visible = dP < 150;
  if (h.root.visible) { animHuman(h, sp, dt, aim); h.root.position.set(c.x, c.y, c.z); h.root.rotation.y = c.yaw; }
}
let gunfireT = 0, gunfireX = 0, gunfireZ = 0, bustT = 0;
function npcShoot(c, tx, tz, d) {
  sfx(c.boss ? 'smg' : 'pistol', volAt(c.x, c.z) * .8);
  const a = new THREE.Vector3(c.x + Math.sin(c.yaw) * .6, c.y + 1.5, c.z + Math.cos(c.yaw) * .6);
  const moving = P.car ? Math.abs(P.car.speed) > 8 : P.speed > 1;
  const hitP = (c.boss ? .45 : .32) * (moving ? .55 : 1) * clamp(1.4 - d / 30, .3, 1);
  const hit = Math.random() < hitP;
  const b = new THREE.Vector3(tx + (hit ? 0 : rand(-2, 2)), (P.car ? .9 : P.y + 1.2) + (hit ? 0 : rand(-.5, 1)), tz + (hit ? 0 : rand(-2, 2)));
  tracer(a, b); flashMesh.position.copy(a); flashMesh.visible = true; flashT = .05;
  if (hit) { if (P.car) { damageCar(P.car, c.boss ? 5 : 8); sparks(b.x, b.y, b.z); } else hurtPlayer(c.boss ? 6 : c.kind === 'cop' ? 7 : 8); }
}

/* =================== PLAYER DAMAGE / WANTED =================== */
let hurtFlash = 0;
function hurtPlayer(d) {
  if (P.dead) return;
  if (S.armor > 0) { const a = Math.min(S.armor, d * .7); S.armor -= a; d -= a; }
  S.hp -= d; hurtFlash = .35; $('#flash').style.opacity = .35;
  if (!P.car) blood(P.x, P.y + 1.3, P.z, 5);
  if (S.hp <= 0) { S.hp = 0; die('wasted'); }
  updHud();
}
let evadeT = 0;
function addWanted(n, force) {
  const old = S.wanted; S.wanted = clamp(S.wanted + n, 0, 5); evadeT = 0;
  if (S.wanted > old) { sfx('star'); updHud(); }
}
function copsSee() { for (const c of chars) if (c.kind === 'cop' && !c.dead && Math.hypot(c.x - P.x, c.z - P.z) < 40 && los(c.x, c.z, P.x, P.z)) return true; for (const c of cars) if (c.type === 'police' && c.driver === 'cop' && Math.hypot(c.x - P.x, c.z - P.z) < 50) return true; return false; }

/* =================== TRAFFIC =================== */
const LANE = 3.5;
const idxOf = v => Math.round((v + HALF) / PITCH);
function spawnTraffic(type, nearX, nearZ, minD = 60, maxD = 140, driver = 'npc') {
  for (let tries = 0; tries < 20; tries++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), dirS = Math.random() < .5 ? 1 : -1;
    const along = clamp((horiz ? nearX : nearZ) + rand(-maxD, maxD), -HALF + 10, HALF - 10);
    const dx = horiz ? dirS : 0, dz = horiz ? 0 : dirS;
    const x = horiz ? along : roadPos(ri) + (-dz) * LANE, z = horiz ? roadPos(ri) + dx * LANE : along;
    const d = Math.hypot(x - nearX, z - nearZ); if (d < minD || d > maxD) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 10)) continue;
    const c = makeCar(type); c.x = x; c.z = z; c.yaw = Math.atan2(dx, dz); c.driver = driver;
    c.ai = { dx, dz, turnAt: null, nd: null, lastI: null, cruise: rand(9, 14) };
    if (driver === 'npc' || driver === 'cop') c.dh = makeDriverModel(c, driver === 'cop');
    cars.push(c); return c;
  }
  return null;
}
function makeDriverModel(c, cop) {
  const g = new THREE.Group(); const t = new THREE.Mesh(G.torso, lam(cop ? 0x1a3d7c : pick(SHIRTS))); t.position.y = .95; t.scale.set(.9, .8, .9); g.add(t);
  const hd = new THREE.Mesh(G.head, lam(pick(SKINS))); hd.position.y = 1.45; g.add(hd);
  if (cop) { const cp = new THREE.Mesh(G.cap, lam(0x14213d)); cp.position.y = 1.7; g.add(cp); }
  g.position.set(-.4, 0, -.2); c.g.add(g); return { root: g };
}
function removeCar(c) { scene.remove(c.g); cars.splice(cars.indexOf(c), 1); }
function aiTraffic(c, dt) {
  const ai = c.ai; if (!ai) return driveCar(c, 0, 0, dt, true);
  const horiz = ai.dx !== 0; const a = horiz ? c.x : c.z, dirS = horiz ? ai.dx : ai.dz;
  // decide turn at next intersection
  const nextI = idxOf(a + dirS * (PITCH / 2 - 1)); const ip = roadPos(nextI);
  if (ai.turnAt === null && (ip - a) * dirS > 0 && (ip - a) * dirS < 14 && ai.lastI !== nextI) {
    const curRoad = idxOf(horiz ? c.z : c.x);
    const opts = [];
    if (nextI + dirS >= 0 && nextI + dirS <= NB) opts.push('S', 'S');
    for (const s of [-1, 1]) { if (curRoad + s >= 0 && curRoad + s <= NB) opts.push(s); }
    const ch = opts.length ? pick(opts) : 'U';
    ai.lastI = nextI;
    if (ch !== 'S') {
      const nd = ch === 'U' ? { dx: -ai.dx, dz: -ai.dz } : horiz ? { dx: 0, dz: ch } : { dx: ch, dz: 0 };
      // lane coordinate on cross road (along our axis)
      ai.turnAt = horiz ? ip + (-nd.dz) * LANE : ip + nd.dx * LANE; ai.nd = nd;
      if (ch === 'U') ai.turnAt = ip;
    }
  }
  if (ai.turnAt !== null && (a - ai.turnAt) * dirS >= 0) {
    if (horiz) c.x = ai.turnAt; else c.z = ai.turnAt;
    ai.dx = ai.nd.dx; ai.dz = ai.nd.dz; ai.turnAt = null;
    if (ai.dx !== 0) c.z = roadPos(idxOf(c.z)) + ai.dx * LANE; else c.x = roadPos(idxOf(c.x)) + (-ai.dz) * LANE;
  }
  // obstacle check
  let block = 99; const fx = ai.dx, fz = ai.dz;
  const chk = (ox, oz, r) => { const rx = ox - c.x, rz = oz - c.z; const f = rx * fx + rz * fz, s = Math.abs(rx * fz - rz * fx); if (f > 0 && f < 14 && s < r) block = Math.min(block, f); };
  for (const o of cars) if (o !== c) chk(o.x, o.z, 2.2);
  if (!P.car) chk(P.x, P.z, 1.6);
  for (const h of chars) if (!h.dead) chk(h.x, h.z, 1.4);
  const target = block < 5 ? 0 : block < 12 ? ai.cruise * (block - 5) / 7 : ai.cruise;
  if (block < 6 && Math.random() < dt * .4) { sfx('horn', volAt(c.x, c.z) * .4); }
  c.speed = lerp(c.speed, target, Math.min(1, dt * (target < c.speed ? 5 : 1.5)));
  const wantYaw = Math.atan2(ai.dx, ai.dz); c.yaw += angDiff(c.yaw, wantYaw) * Math.min(1, dt * 7);
  // move exactly along lane
  c.x += ai.dx * c.speed * dt; c.z += ai.dz * c.speed * dt; c.steer = 0;
}
// police / chase driver
function aiChase(c, dt) {
  const tx = P.car ? P.car.x : P.x, tz = P.car ? P.car.z : P.z;
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  const want = Math.atan2(dx, dz), diff = angDiff(c.yaw, want);
  let thr = d > 12 || P.car ? 1 : 0;
  if (Math.abs(diff) > 1.6 && d < 25) thr = -0.6;
  c.stuckT = (c.stuckT || 0) + (Math.abs(c.speed) < 1.5 && thr !== 0 ? dt : -dt); c.stuckT = Math.max(0, c.stuckT);
  if (c.stuckT > 1.5) { c.revT = 1.2; c.stuckT = 0; }
  if (c.revT > 0) { c.revT -= dt; driveCar(c, -1, diff > 0 ? 1 : -1, dt); return; }
  driveCar(c, thr * (d < 30 ? .75 : 1), clamp(-diff * 2, -1, 1), dt, !P.car && d < 12);
  if (!P.car && d < 13 && Math.abs(c.speed) < 3 && c.driver === 'cop') copsExit(c);
  if (P.car && Math.abs(P.car.speed) < 1.5 && d < 9) { c.slowT = (c.slowT || 0) + dt; if (c.slowT > 2) copsExit(c); }
}
function copsExit(c) {
  c.driver = null; c.ai = null; if (c.dh) { c.g.remove(c.dh.root); c.dh = null; }
  for (const s of [-1, 1]) { const x = c.x + Math.cos(c.yaw) * 1.8 * s, z = c.z - Math.sin(c.yaw) * 1.8 * s; spawnChar('cop', x, z); }
}

/* =================== POLICE DIRECTOR =================== */
let copSpawnT = 0;
function updPolice(dt) {
  if (P.inside) return;
  const w = S.wanted;
  const copCars = cars.filter(c => c.type === 'police' && c.driver === 'cop');
  const footCops = chars.filter(c => c.kind === 'cop' && !c.dead);
  copSpawnT -= dt;
  if (w > 0 && copSpawnT <= 0) {
    copSpawnT = 4;
    const wantCars = [0, 1, 2, 3, 4, 5][w], wantFoot = [0, 2, 3, 4, 5, 6][w];
    if (copCars.length < wantCars) { const c = spawnTraffic('police', P.x, P.z, 55, 110, 'cop'); if (c) c.ai = null; }
    if (footCops.length < wantFoot && w >= 1) {
      for (let t = 0; t < 10; t++) { const a = rand(0, 6.28), r = rand(35, 55), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (!pointBlocked(x, z) && Math.abs(x) < HALF && Math.abs(z) < HALF) { spawnChar('cop', x, z); break; } }
    }
  }
  // evasion
  if (w > 0) {
    if (copsSee()) evadeT = 0; else evadeT += dt;
    if (evadeT > 8 + w * 3) { S.wanted--; evadeT = 0; updHud(); if (S.wanted === 0) toast('😎 Оторвался от мусоров', 'good'); }
  }
  // siren
  if (sirenGain) {
    let near = 999; for (const c of copCars) near = Math.min(near, Math.hypot(c.x - P.x, c.z - P.z));
    sirenGain.gain.value = w > 0 && near < 90 ? .05 * (1 - near / 90) : 0;
    sirenOsc.frequency.value = (performance.now() % 1000 < 500) ? 720 : 960;
  }
  // busted
  if (bustT > 1.5 && w <= 1) { bustT = 0; die('busted'); }
  bustT = Math.max(0, bustT - dt * .3);
}

/* =================== COMBAT (player) =================== */
const crossEl = $('#cross');
function findTarget(range) {
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw); let best = null, bs = 1e9;
  for (const c of chars) {
    if (c.dead) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d > range || d < .1) continue;
    const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang > .42) continue;
    if (!los(P.x, P.z, c.x, c.z)) continue;
    const hostile = c.kind === 'enemy' || (c.kind === 'cop' && S.wanted > 0);
    const sc = (ang * 12 + d * .08) * (hostile ? .5 : 1); if (sc < bs) { bs = sc; best = c; }
  }
  if (!best) for (const c of cars) {
    if (c.dead || c === P.car) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d > range) continue;
    const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang > .3) continue; const sc = ang * 12 + d * .08; if (sc < bs) { bs = sc; best = c; }
  }
  return best;
}
let curTarget = null;
function playerCombat(dt) {
  P.fireCd -= dt;
  const W = WEAPONS[S.cur];
  curTarget = W.melee ? null : findTarget(W.range);
  crossEl.style.display = W.melee ? 'none' : 'block'; crossEl.classList.toggle('lock', !!curTarget);
  if (!input.fire || P.fireCd > 0) return;
  if (!W.melee && (S.ammo[S.cur] || 0) <= 0) { toast('Нет патронов — купи у Палыча', 'bad', 1500); S.cur = 'fist'; updHud(); P.fireCd = .5; return; }
  P.fireCd = W.rate; P.aimT = .9;
  const tgt = curTarget;
  const yaw = tgt ? Math.atan2(tgt.x - P.x, tgt.z - P.z) : camYaw; P.yaw = yaw;
  if (W.melee) {
    P.punchT = .25; sfx('punch', .6); if (!W.rate) return;
    for (const c of chars) { if (c.dead) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d < 2 && Math.abs(angDiff(yaw, Math.atan2(dx, dz))) < .9) { hurtChar(c, W.dmg, 'punch'); if (c.kind === 'cop' && S.wanted === 0) addWanted(1); break; } }
    input.fire = input.keys.KeyJ || false;
    return;
  }
  S.ammo[S.cur]--; sfx(W.snd, .9); updHud();
  gunfireT = 2; gunfireX = P.x; gunfireZ = P.z;
  if (S.wanted === 0 && copsSee()) addWanted(1);
  const mz = new THREE.Vector3(P.x + Math.sin(yaw) * .7 + Math.cos(yaw) * .35, P.y + 1.5, P.z + Math.cos(yaw) * .7 - Math.sin(yaw) * .35);
  flashMesh.position.copy(mz); flashMesh.visible = true; flashT = .05;
  const n = W.pellets || 1;
  for (let i = 0; i < n; i++) {
    if (tgt) {
      const d = Math.hypot(tgt.x - P.x, tgt.z - P.z); const hitP = n > 1 ? clamp(1.1 - d / 20, .2, .9) : .93;
      const isCar = !!tgt.T;
      const end = new THREE.Vector3(tgt.x + rand(-.3, .3), isCar ? 1 : (tgt.y || 0) + 1.2, tgt.z + rand(-.3, .3));
      if (Math.random() < hitP) {
        if (isCar) { damageCar(tgt, W.dmg * .5, 'player'); tgt.lastHitBy = 'player'; sparks(end.x, end.y, end.z); }
        else { hurtChar(tgt, W.dmg, 'gun'); if (tgt.kind === 'cop' && S.wanted < 2) addWanted(1); if (tgt.kind === 'ped' && S.wanted === 0 && Math.random() < .3) addWanted(1); }
      } else { end.x += rand(-1.5, 1.5); end.z += rand(-1.5, 1.5); }
      tracer(mz, end);
    } else {
      const a = yaw + (n > 1 ? rand(-.15, .15) : 0); let d = 1; for (; d < W.range; d += 1) if (pointBlocked(P.x + Math.sin(a) * d, P.z + Math.cos(a) * d, 1.5)) break;
      const sx = Math.sin(a), sz = Math.cos(a); let hc = null, hd = d;
      for (const c of chars) { if (c.dead) continue; const rx = c.x - P.x, rz = c.z - P.z, f = rx * sx + rz * sz; if (f < .5 || f > hd) continue; if (Math.abs(rx * sz - rz * sx) < .55) { hc = c; hd = f; } }
      if (hc) { hurtChar(hc, W.dmg, 'gun'); if (hc.kind === 'cop' && S.wanted < 2) addWanted(1); tracer(mz, new THREE.Vector3(hc.x, 1.3, hc.z)); continue; }
      const end = new THREE.Vector3(P.x + sx * d, 1.5 - camPitch * d * .3 + .8, P.z + sz * d); if (end.y < 0) end.y = .05;
      tracer(mz, end); if (d < W.range) sparks(end.x, end.y, end.z);
    }
  }
  if (!['uzi'].includes(S.cur) && !input.keys.KeyJ && !document.pointerLockElement) { /* semi-auto still repeats while held, by design */ }
}

/* =================== CARS: enter / exit / player drive =================== */
function nearestCar(r = 3.6) { let b = null, bd = r; for (const c of cars) { if (c.dead) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; b = c; } } return b; }
function enterCar(c) {
  if (c.driver === 'npc' || c.driver === 'cop') {
    const cop = c.driver === 'cop'; const ped = spawnChar(cop ? 'cop' : 'ped', c.x + Math.cos(c.yaw) * 2, c.z - Math.sin(c.yaw) * 2);
    if (!cop) { ped.state = 'flee'; ped.threat = { x: P.x, z: P.z }; bubble(ped, pick(['Моя тачка!!!', 'Мелстрой, верни!', 'Ты чё творишь?!', 'Полиция!!!']), 2); }
    if (cop || Math.random() < .35 || copsSee()) addWanted(1);
    if (c.dh) { c.g.remove(c.dh.root); c.dh = null; }
    toast('🚗 Угнал: <b>' + c.T.name + '</b>', '', 1800);
  }
  if (c.burnT) return toast('Она горит, братан!', 'bad', 1500);
  c.driver = 'player'; c.ai = null; P.car = c; P.h.root.visible = false; sfx('door');
  camYaw = c.yaw; camDragT = 0; updControls();
  if (radioOn) music.play().catch(() => { });
  if (c.onEnter) c.onEnter(c);
}
function exitCar(force) {
  const c = P.car; if (!c) return;
  c.driver = null; P.car = null; P.h.root.visible = true;
  P.x = c.x + Math.cos(c.yaw) * 2.2; P.z = c.z - Math.sin(c.yaw) * 2.2; P.y = groundY(P.x, P.z) + (force ? 1 : 0);
  if (pointBlocked(P.x, P.z)) { P.x = c.x - Math.cos(c.yaw) * 2.2; P.z = c.z + Math.sin(c.yaw) * 2.2; }
  P.yaw = c.yaw; camYaw = c.yaw; sfx('door'); updControls(); music.pause();
  if (engineGain) engineGain.gain.value = 0;
}
function updPlayerCar(dt) {
  const c = P.car; const { mx, mz } = readMove();
  const thr = -mz, hand = input.keys.Space || $('#bJump').classList.contains('on');
  driveCar(c, Math.abs(thr) < .15 ? 0 : thr, Math.abs(mx) < .12 ? 0 : mx, dt, hand);
  input.jump = false;
  P.x = c.x; P.z = c.z; P.y = c.y; P.speed = Math.abs(c.speed);
  if (engineGain) { engineGain.gain.value = .05; engineOsc.frequency.value = 45 + Math.abs(c.speed) * 4.5 + (thr > 0 ? 15 : 0); }
  if (camDragT <= 0) camYaw += angDiff(camYaw, c.speed < -1 ? c.yaw + Math.PI * 0 : c.yaw) * Math.min(1, dt * 2.5);
  if (hornT > 0) hornT -= dt;
}

/* =================== CAR / CAR COLLISIONS =================== */
function carCollisions() {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), r = 3.4;
    if (d < r && d > 0) {
      const push = (r - d) / 2, nx = dx / d, nz = dz / d;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const rel = Math.abs(a.speed - b.speed * (Math.cos(a.yaw - b.yaw)));
      if (rel > 6) {
        sfx('crash', volAt(a.x, a.z) * Math.min(1, rel / 30)); sparks((a.x + b.x) / 2, 1, (a.z + b.z) / 2);
        const by = a.driver === 'player' || b.driver === 'player' ? 'player' : null;
        damageCar(a, rel * .8, by); damageCar(b, rel * .8, by); if (by) { a.lastHitBy = b.lastHitBy = 'player'; }
        if ((a.type === 'police' || b.type === 'police') && by && S.wanted === 0) addWanted(1);
      }
      a.speed *= .6; b.speed *= .6;
      if (a.ai && !b.ai) a.speed = 0; if (b.ai && !a.ai) b.speed = 0;
    }
  }
}
function updCars(dt) {
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    if (c.dead) { c.deadT += dt; if (Math.random() < dt * 6 && c.deadT < 20) smoke(c.x, 1.6, c.z); placeCar(c, dt); if (c.deadT > 45 && Math.hypot(c.x - P.x, c.z - P.z) > 60) removeCar(c); continue; }
    if (c.burnT) { c.burnT -= dt; if (Math.random() < dt * 25) particle(c.x + rand(-.6, .6), 1.4, c.z + rand(-1, 1), 0, rand(2, 4), 0, pick([0xff6f00, 0xffab00, 0xff3d00]), .6, 1.4, -2); if (c.burnT <= 0) explodeCar(c); }
    else if (c.hp < c.T.hp * .4 && Math.random() < dt * 4) smoke(c.x + Math.sin(c.yaw) * 1.8, 1.4, c.z + Math.cos(c.yaw) * 1.8, 0x9e9e9e);
    if (c.driver === 'player') { }
    else if (c.driver === 'npc' && c.ai) aiTraffic(c, dt);
    else if (c.driver === 'cop') aiChase(c, dt);
    else driveCar(c, 0, 0, dt, true);
    placeCar(c, dt);
  }
  carCollisions();
}

/* =================== POPULATION =================== */
function populate(dt) {
  if (P.inside) return;
  const near = (o, r) => Math.hypot(o.x - P.x, o.z - P.z) < r;
  for (let i = chars.length - 1; i >= 0; i--) { const c = chars[i]; if (c.keep) continue; if ((c.dead && c.deadT > 25) || !near(c, 130)) { if (!near(c, 45) || c.deadT > 40) { c.removed = true; removeChar(c); } } }
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.keep || c === P.car || c.owned) continue; if (!near(c, 170)) { if (c.dh) c.g.remove(c.dh.root); removeCar(c); } }
  const peds = chars.filter(c => c.kind === 'ped' && !c.dead).length;
  if (peds < 24) {
    for (let t = 0; t < 4; t++) {
      const a = rand(0, 6.28), r = rand(35, 95), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r;
      if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4) continue;
      const bx = clamp(Math.floor((x + HALF) / PITCH), 0, NB - 1), bz = clamp(Math.floor((z + HALF) / PITCH), 0, NB - 1);
      const X0 = blockMin(bx) + 2, Z0 = blockMin(bz) + 2, s = irand(0, 3), u = rand(0, BLK - 4);
      const px = s == 0 ? X0 + u : s == 1 ? X0 + BLK - 4 : s == 2 ? X0 + u : X0, pz = s == 0 ? Z0 : s == 1 ? Z0 + u : s == 2 ? Z0 + BLK - 4 : Z0 + u;
      if (pointBlocked(px, pz)) continue;
      spawnChar('ped', px, pz); break;
    }
  }
  const traffic = cars.filter(c => c.driver === 'npc').length;
  if (traffic < 14) spawnTraffic(Math.random() < .2 ? 'taxi' : Math.random() < .1 ? 'van' : Math.random() < .08 ? 'sport' : 'sedan', P.x, P.z, 55, 150);
  // cop cleanup when not wanted
  if (S.wanted === 0) for (const c of chars) if (c.kind === 'cop' && !c.dead && !c.keep && !near(c, 50)) { c.removed = true; removeChar(c); break; }
  if (S.wanted === 0) for (const c of cars) if (c.driver === 'cop' && !near(c, 70)) { if (c.dh) c.g.remove(c.dh.root); removeCar(c); break; }
}

/* =================== INTERIORS =================== */
const interiors = {};
function buildInterior(d) {
  const kind = d.kind === 'shop' ? 'shop' : d.kind;
  const W = kind === 'mansion' ? 26 : kind === 'shop' ? 16 : 12, D = kind === 'mansion' ? 20 : kind === 'shop' ? 12 : 10, H = 4.2;
  const X = 3000 + d.id * 70, Z = 3000;
  const grp = new THREE.Group(); scene.add(grp);
  const floorCol = kind === 'mansion' ? 0xf5f5f5 : kind === 'shop' ? 0xcfd8dc : 0xa1887f;
  const wallCol = kind === 'mansion' ? 0xfff8e1 : kind === 'shop' ? ({ guns: 0x546e7a, food: 0xfff176, cars: 0xe3f2fd, clothes: 0xf8bbd0 })[d.shop] : pick([0xd7ccc8, 0xc5e1a5, 0xb3e5fc, 0xffe0b2, 0xe1bee7]);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(floorCol)); fl.rotation.x = -Math.PI / 2; fl.position.set(X, 0, Z); grp.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(0xfafafa)); ce.rotation.x = Math.PI / 2; ce.position.set(X, H, Z); grp.add(ce);
  const wall = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), lam(wallCol)); m.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2); grp.add(m); addBox(x0, x1, z0, z1, 99); };
  wall(X - W / 2 - .4, X + W / 2 + .4, Z - D / 2 - .4, Z - D / 2); wall(X - W / 2 - .4, X + W / 2 + .4, Z + D / 2, Z + D / 2 + .4);
  wall(X - W / 2 - .4, X - W / 2, Z - D / 2, Z + D / 2); wall(X + W / 2, X + W / 2 + .4, Z - D / 2, Z + D / 2);
  const box = (w, h, dd, x, z, col, y = 0, solid = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), lam(col)); m.position.set(X + x, y + h / 2, Z + z); grp.add(m); if (solid) addBox(X + x - w / 2, X + x + w / 2, Z + z - dd / 2, Z + z + dd / 2, y + h); return m; };
  const exitDoor = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), lam(0x5d4037)); exitDoor.position.set(X, 1.5, Z + D / 2 - .02); exitDoor.rotation.y = Math.PI; grp.add(exitDoor);
  const spots = [{ x: X, z: Z + D / 2 - 1.2, label: 'ВЫЙТИ', icon: '🚪', fn: () => leaveInterior() }];
  const lamp = new THREE.PointLight(0xfff3e0, 40, 30, 1.6); lamp.position.set(X, H - .5, Z); grp.add(lamp);
  if (kind === 'house') {
    box(2.2, .5, 3.2, -W / 2 + 1.4, -D / 2 + 2, pick([0x5c6bc0, 0xef5350, 0x26a69a]));
    box(2.2, .3, .6, -W / 2 + 1.4, -D / 2 + .5, 0xffffff, .5);
    box(3.2, .8, 1, 2, -D / 2 + .8, pick([0x6d4c41, 0x455a64, 0x8d6e63]));
    box(1.8, 1, .3, 2, 1.5, 0x111111, .5); box(1.6, .5, .6, 2, 1.6, 0x5d4037);
    box(1.4, .8, 1.4, -1, .5, 0x8d6e63); box(.9, 2, .8, W / 2 - .7, -D / 2 + .6, 0xeceff1);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), lam(pick([0xad1457, 0x283593, 0x2e7d32]))); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z); grp.add(rug);
    const key = 'h' + d.id;
    spots.push({ x: X + W / 2 - 1.2, z: Z - D / 2 + 1.6, label: 'ОБЫСК', icon: '🔍', fn: () => {
      if (S.stash[key] === S.day) return toast('Тут уже пусто. Загляни завтра', '', 1600);
      S.stash[key] = S.day; const v = irand(150, 900); S.money += v; sfx('cash'); toast(pick(['Нашёл заначку под матрасом', 'В холодильнике пачка денег', 'Копилка в виде Мелстроя!']) + `: <b>+${v} ₽</b>`, 'good'); updHud(); save();
      if (Math.random() < .35) { toast('Соседи вызвали полицию!', 'bad', 1800); addWanted(1); }
    } });
  } else if (kind === 'shop') {
    box(W - 4, 1.1, 1, 0, -D / 2 + 3, 0x6d4c41);
    const clerk = makeHuman({ shirt: d.shop === 'guns' ? 0x33691e : d.shop === 'food' ? 0xffffff : 0x1565c0 }); clerk.root.position.set(X, 0, Z - D / 2 + 1.8); grp.add(clerk.root);
    for (let i = 0; i < 4; i++) box(2.4, 2.6, .6, -W / 2 + 2 + i * 3.6, -D / 2 + .4, 0x8d6e63);
    if (d.shop === 'cars') { const show = makeCar('gt'); scene.remove(show.g); show.g.position.set(X + 3.5, 0, Z + 1); show.g.rotation.y = .6; grp.add(show.g); addBox(X + 2, X + 5, Z - 1.5, Z + 3.5, 2); }
    if (d.shop === 'guns') for (let i = 0; i < 5; i++) box(.15, .3, .9, -W / 2 + 2 + i * 2.4, -D / 2 + .75, 0x212121, 1.5, false);
    spots.push({ x: X, z: Z - D / 2 + 4.1, label: 'КУПИТЬ', icon: '🛒', fn: () => openShop(d.shop) });
  } else if (kind === 'mansion') {
    const gold = 0xd4af37;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), lam(0x8e0000)); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z + 2); grp.add(rug);
    box(5, .8, 1.4, 0, -1, 0x212121); box(5, 1.2, .4, 0, -1.6, 0x212121);
    box(3, .9, 1.2, -8, -D / 2 + 2, 0x37474f); const mon = box(2.6, 1.3, .1, -8, -D / 2 + 1.7, 0x111111, .9, false);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex('LIVE 🔴 1.2M', '#9146ff', '#fff', 256, 128) })); scr.position.set(X - 8, 1.55, Z - D / 2 + 1.77); grp.add(scr);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .08, 6, 20), basic(0xffffff)); ring.position.set(X - 5.5, 2, Z - D / 2 + 2.5); grp.add(ring);
    box(3, .6, 4, 9, -D / 2 + 3, 0xffffff); box(3, .9, .4, 9, -D / 2 + 1.2, gold);
    for (let i = 0; i < 6; i++) box(.9, .4, .5, -10 + (i % 3) * 1, 6 + Math.floor(i / 3) * .6, 0x43a047, 0, false);
    box(1.2, 2.5, 1.2, -W / 2 + 1, D / 2 - 2, gold); box(1.2, 2.5, 1.2, W / 2 - 1, D / 2 - 2, gold);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load('hero.jpg') })); pic.position.set(X, 2.4, Z - D / 2 + .02); grp.add(pic);
    spots.push({ x: X - 8, z: Z - D / 2 + 3, label: 'СТРИМ', icon: '🎥', fn: doStream });
    spots.push({ x: X + 9, z: Z - D / 2 + 5.6, label: 'СОН', icon: '😴', fn: doSleep });
  }
  for (const s of spots) { const m = makeMarker(s.label === 'ВЫЙТИ' ? 0xffffff : 0x29b6f6, .6); m.scale.y = .3; m.position.set(s.x, .4, s.z); grp.add(m); }
  return interiors[d.id] = { grp, X, Z, W, D, spots, door: d };
}
let fadeBusy = false;
function fade(fn) { if (fadeBusy) return; fadeBusy = true; $('#fade').style.opacity = 1; setTimeout(() => { fn(); $('#fade').style.opacity = 0; fadeBusy = false; }, 380); }
function enterInterior(d) {
  sfx('door');
  fade(() => {
    const I = interiors[d.id] || buildInterior(d);
    P.inside = I; P.x = I.X; P.z = I.Z + I.D / 2 - 2; P.y = 0; P.yaw = Math.PI; camYaw = Math.PI; camPitch = .2;
    scene.fog.near = 20; scene.fog.far = 60; scene.fog.color.setHex(0x111111); scene.background.setHex(0x111111);
    if (d.kind === 'mansion' && missionHook.enterMansion) missionHook.enterMansion();
  });
}
function leaveInterior() {
  const d = P.inside.door; sfx('door');
  fade(() => {
    P.inside = null; P.x = d.x + d.nx * 1.2; P.z = d.z + d.nz * 1.2; P.y = groundY(P.x, P.z); P.yaw = Math.atan2(d.nx, d.nz); camYaw = P.yaw;
    scene.fog.near = 90; scene.fog.far = 230; scene.fog.color.copy(SKY); scene.background.copy(SKY);
    if (d.kind === 'mansion' && missionHook.leaveMansion) missionHook.leaveMansion();
  });
}
let streamCd = 0;
function doStream() {
  if (streamCd > 0) return toast(`Чат устал. Следующий стрим через ${Math.ceil(streamCd)} с`, '', 1600);
  streamCd = 90; const v = irand(300, 1500); S.money += v; sfx('cash');
  toast(pick(['🔴 Стрим: «Мелстрой, спой!» — донат', '🔴 Стрим: казино-рулетка выдала', '🔴 Стрим: чат задонатил на Гелик', '🔴 Стрим: розыгрыш айфона… себе']) + ` <b>+${fmt(v)} ₽</b>`, 'good'); updHud(); save();
}
function doSleep() { fade(() => { S.hp = 100; S.day++; S.wanted = 0; save(); updHud(); toast('😴 Выспался. Здоровье полное, игра сохранена', 'good'); }); }

/* =================== SHOPS / MENUS =================== */
const menuEl = $('#menu'); let menuOpen = false;
function showMenu(title, sub, items) {
  menuOpen = true; input.fire = false;
  menuEl.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div>`;
  for (const it of items) {
    const b = document.createElement('button'); b.innerHTML = `<b>${it[0]}</b><span>${it[1] ?? ''}</span>`; if (it[3]) b.classList.add('dis');
    b.onclick = () => { sfx('click'); const r = it[2] && it[2](); if (r === 'keep') return; if (typeof r === 'string') { toast(r, 'bad', 1600); return; } closeMenu(); };
    menuEl.appendChild(b);
  }
  menuEl.style.display = 'block';
}
function closeMenu() { menuOpen = false; menuEl.style.display = 'none'; }
const buy = (price, fn) => () => { if (S.money < price) return 'Не хватает денег, шеф'; S.money -= price; sfx('cash'); fn(); updHud(); save(); return 'keep'; };
function openShop(kind) {
  if (kind === 'guns') {
    const items = [];
    for (const [id, W] of Object.entries(WEAPONS)) {
      if (W.melee) continue;
      if (!S.weapons[id]) items.push([`${W.icon} ${W.name}`, fmt(W.price) + ' ₽', buy(W.price, () => { S.weapons[id] = 1; S.ammo[id] = (S.ammo[id] || 0) + W.ammoPack; S.cur = id; toast(`Купил: <b>${W.name}</b>`, 'good'); openShop('guns'); })]);
      else items.push([`${W.icon} Патроны: ${W.name} (+${W.ammoPack})`, fmt(W.ammoPrice) + ' ₽', buy(W.ammoPrice, () => { S.ammo[id] += W.ammoPack; openShop('guns'); })]);
    }
    items.push(['🦺 Бронежилет', '1 500 ₽', buy(1500, () => { S.armor = 100; openShop('guns'); })]);
    items.push(['Уйти', '', () => { }]);
    showMenu('Пушки у Палыча', 'Палыч: «Лицензия? Какая лицензия? Ты ж Мелстрой»', items);
  } else if (kind === 'food') {
    showMenu('Шаурма у Ашота', 'Ашот: «Брат, для тебя — с двойным соусом»', [
      ['🌯 Шаурма', '100 ₽', buy(100, () => { S.hp = Math.min(100, S.hp + 40); toast('Ням. +40 HP', 'good', 1200); })],
      ['🌯🌯 Шаурма XXL', '180 ₽', buy(180, () => { S.hp = 100; toast('Ты съел шаурму размером с Гелик. HP полное', 'good', 1600); })],
      ['⚡ «Мелстрой Энерджи»', '80 ₽', buy(80, () => { S.energy = 60; toast('Бежишь быстрее 60 секунд', 'good', 1500); })],
      ['Уйти', '', () => { }]]);
  } else if (kind === 'cars') {
    const list = ['sedan', 'sport', 'gelik', 'gt'].map(t => {
      const T = CARS[t], price = T.price || 60000;
      return [`🚗 ${T.name}`, fmt(price) + ' ₽', buy(price, () => { S.cars.push(t); const c = spawnOwned(t, POI.cars.x + POI.cars.nx * 6, POI.cars.z + POI.cars.nz * 6); toast(`<b>${T.name}</b> ждёт у входа!`, 'good'); closeMenu(); })];
    });
    list.push(['Уйти', '', () => { }]);
    showMenu('Мелстрой Моторс', 'Менеджер: «Для вас скидка 0%, вы же богатый»', list);
  } else if (kind === 'clothes') {
    showMenu('Гуччи с рынка', 'Продавщица: «Оригинал, мамой клянусь»', [...OUTFITS.map(o => [(S.outfit === o.id ? '✅ ' : '👕 ') + o.name, o.price ? fmt(o.price) + ' ₽' : 'бесплатно', buy(o.price, () => { S.outfit = o.id; buildPlayerModel(); openShop('clothes'); })]), ['Уйти', '', () => { }]]);
  }
}
function spawnOwned(t, x, z, yaw = 0) {
  const c = makeCar(t); c.x = x; c.z = z; c.yaw = yaw; c.owned = true; c.y = groundY(x, z); cars.push(c); placeCar(c, 1); return c;
}
let paused = false;
function openPause() {
  if (!playing) return; paused = true;
  showMenu('Пауза', 'Grand of Melstroy 2 · v1.0', [
    ['▶ Продолжить', '', () => { paused = false; }],
    ['📻 Радио в машине: ' + (radioOn ? 'вкл' : 'выкл'), '', () => { radioOn = !radioOn; if (!radioOn) music.pause(); else if (P.car) music.play().catch(() => { }); paused = false; }],
    ['💾 Сохранить', '', () => { save(); toast('Сохранено', 'good'); paused = false; }],
    ['🎮 Управление', '', () => { toast('Слева — джойстик, справа — свайп камерой. В машине джойстик: вверх газ, вниз тормоз, влево-вправо руль. ПРЫЖОК в машине = ручник.', '', 6000); paused = false; }],
  ]);
}
let radioOn = true;

/* =================== MISSIONS =================== */
const missionHook = {};
let mission = null, objMarker = makeMarker(0xffd54a, 2.2); objMarker.visible = false;
const callEl = $('#call');
function phone(text, then) {
  sfx('ring'); callEl.querySelector('.txt').textContent = text; callEl.style.display = 'flex';
  const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); then && then(); };
}
function setObj(text, x, z) { $('#mission').style.display = text ? 'block' : 'none'; $('#mission span').textContent = text || ''; if (x !== undefined) { objMarker.visible = true; objMarker.position.set(x, groundY(x, z) + 1.2, z); objMarker.userData.x = x; objMarker.userData.z = z; } else objMarker.visible = false; }
const nearXZ = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
const STORY = [
  { t: 'Пробуждение', call: 'Братан, ты проснулся? Вчера стрим на 30 лямов был, я всё помню смутно... Чат голодный. Выходи из особняка, Гелик стоит у входа. Сгоняй к Ашоту за шаурмой!', reward: 500,
    start() { setObj('Выйди из особняка'); }, update() {
      if (P.inside) { setObj('Выйди из особняка'); return; }
      if (!P.car || P.car.type !== 'gelik') { const g = cars.find(c => c.type === 'gelik' && c.owned); if (g) setObj('Садись в Гелик', g.x, g.z); else setObj('Едь к Ашоту', POI.shaurma.x, POI.shaurma.z); }
      else setObj('Едь к шаурмичной Ашота', POI.shaurma.x, POI.shaurma.z);
      return nearXZ(POI.shaurma.x, POI.shaurma.z, 7);
    } },
  { t: 'Ствол для стрима', call: 'Чат хочет экшена! Палыч продаёт пушки без лишних вопросов. Я скинул тебе 500 — купи пистолет. Магазин отмечен на карте.', reward: 300,
    start() { S.money += 500; updHud(); }, update() { if (!S.weapons.pistol) setObj('Купи пистолет у Палыча', POI.guns.x, POI.guns.z); return !!S.weapons.pistol; } },
  { t: 'Хейтеры в парке', call: 'Короче, в парке у фонтана собрались хейтеры. Пишут в чат, что я лох и что мой Гелик в кредит. Разберись с ними, только аккуратно... ну как получится.', reward: 2500,
    start() { this.en = []; for (let i = 0; i < 4; i++) { const e = spawnChar('enemy', POI.park.x + rand(-12, 12), POI.park.z + rand(-12, 12), { keep: true, hp: 70, group: 'h', guard: { x: POI.park.x, z: POI.park.z } }); bubble(e, 'хейтер', 9999, 'tag', 2.4); this.en.push(e); } },
    update() { const left = this.en.filter(e => !e.dead).length; const a = this.en.find(e => !e.dead); setObj(`Разберись с хейтерами: осталось ${left}`, a ? a.x : undefined, a ? a.z : undefined); if (!S.weapons.pistol && !S.weapons.uzi) { } return left === 0; },
    end() { this.en.forEach(e => e.keep = false); } },
  { t: 'Мелстрой GT', call: 'Продюсер Саня спрятал мой Мелстрой GT на стройке. Это моя тачка, понял?! Пригони её к особняку. Копы могут не так понять, так что жми газ.', reward: 5000,
    start() { this.gt = spawnOwned('gt', POI.site.x, POI.site.z + 18, Math.PI); this.gt.owned = false; this.gt.keep = true; this.got = false; },
    update() {
      const g = this.gt; if (g.dead) { toast('GT сгорел... Саня вернул ещё один, попробуй снова', 'bad'); scene.remove(g.g); cars.splice(cars.indexOf(g), 1); this.start(); return false; }
      if (P.car === g) { if (!this.got) { this.got = true; addWanted(2); toast('🚨 Сигнализация! Копы на хвосте', 'bad'); } setObj('Гони GT в гараж у особняка', POI.garage.x, POI.garage.z); return nearXZ(POI.garage.x, POI.garage.z, 7); }
      setObj('Угони Мелстрой GT на стройке', g.x, g.z); return false;
    }, end() { this.gt.owned = true; this.gt.keep = false; S.cars.push('gt'); } },
  { t: 'Погоня для чата', call: 'Чат орёт: «ПОГОНЮ! ПОГОНЮ!». Устрой им шоу: набери три звезды розыска, а потом оторвись от мусоров. Донаты пойдут рекой!', reward: 4000,
    start() { this.ph = 0; }, update() { if (this.ph === 0) { setObj(`Набери 3 звезды розыска (${S.wanted}/3)`); if (S.wanted >= 3) this.ph = 1; return false; } setObj('Оторвись от полиции'); return S.wanted === 0; } },
  { t: 'Продюсер Саня', call: 'Всё, Саня перешёл черту. Он украл донаты и засел на стройке с охраной. У него Узи. Забери наши бабки и покажи, кто тут главный!', reward: 20000,
    start() {
      this.en = []; const s = POI.site;
      const boss = spawnChar('enemy', s.x, s.z, { keep: true, hp: 400, boss: true, group: 's', shirt: 0x6a1b9a, guard: { x: s.x, z: s.z } }); bubble(boss, '👑 Продюсер Саня', 9999, 'tag', 2.5); this.boss = boss;
      for (let i = 0; i < 6; i++) { const e = spawnChar('enemy', s.x + rand(-20, 20), s.z + rand(-20, 20), { keep: true, hp: 80, group: 's', shirt: 0x212121, guard: { x: s.x + rand(-15, 15), z: s.z + rand(-15, 15) } }); bubble(e, 'охрана', 9999, 'tag', 2.4); this.en.push(e); }
      if (!S.weapons.uzi && !S.weapons.shotgun) toast('Совет: купи Узи или дробовик у Палыча и броник', '', 4000);
    },
    update() { const b = this.boss; setObj(b.dead ? '' : 'Убери Продюсера Саню', b.x, b.z); if (b.dead && !this.drop) { this.drop = true; dropCash(b.x, b.z, 5000); } return b.dead; },
    end() { this.en.forEach(e => e.keep = false); this.boss.keep = false; } },
];
function startMission(i) {
  const m = STORY[i]; if (!m) return;
  phone(m.call, () => { mission = m; m.start(); toast(`<b>${m.t}</b>`, '', 2200); });
}
let nextCallT = 0;
function updMission(dt) {
  if (nextCallT > 0 && !P.dead) { nextCallT -= dt; if (nextCallT <= 0) startMission(S.story); }
  if (!mission) return;
  if (mission.update(dt)) {
    mission.end && mission.end();
    S.money += mission.reward; S.story++; save(); sfx('win');
    toast(`✅ <b>${mission.t}</b> — миссия пройдена! +${fmt(mission.reward)} ₽`, 'good', 4500);
    mission = null; setObj(''); updHud();
    if (S.story < STORY.length) nextCallT = 7;
    else setTimeout(() => phone('Братан, ты легенда! Саня сдулся, донаты вернулись, Кривозаводск теперь наш. Катайся, стреляй, стримь — а я пока придумаю Grand of Melstroy 3 😎'), 6000);
  }
  if (objMarker.visible) { objMarker.rotation.y += dt * 2; objMarker.userData.ar.position.y = 3.2 + Math.sin(performance.now() / 300) * .3; }
}

/* =================== HUD =================== */
function updHud() {
  $('#money').textContent = '₽' + fmt(S.money);
  let st = ''; for (let i = 0; i < 5; i++) st += `<span class="${i < S.wanted ? 'on' : 'off'}">★</span>`; $('#stars').innerHTML = st;
  const W = WEAPONS[S.cur]; $('#weap').innerHTML = `<b>${W.icon}</b><span>${W.name}${W.melee ? '' : ' · ' + (S.ammo[S.cur] || 0)}</span>`;
  $('#hp i').style.width = clamp(S.hp, 0, 100) + '%'; $('#ar').style.display = S.armor > 0 ? '' : 'none'; $('#ar i').style.width = S.armor + '%';
}
function updControls() {
  const inCar = !!P.car;
  $('#bFire').style.display = inCar ? 'none' : ''; $('#bWep').style.display = inCar ? 'none' : ''; $('#bHorn').style.display = inCar ? '' : 'none';
  $('#bJump').innerHTML = inCar ? '<b>🅿</b>РУЧНИК' : '<b>⤴</b>ПРЫЖОК';
}

/* =================== MINIMAP =================== */
const mapC = $('#map'), mg = mapC.getContext('2d');
const mapBase = document.createElement('canvas'); const MB = 512, MS = MB / (2 * LIMIT);
mapBase.width = mapBase.height = MB;
{
  const g = mapBase.getContext('2d'); g.fillStyle = '#5f8f4a'; g.fillRect(0, 0, MB, MB);
  const tx = v => (v + LIMIT) * MS;
  g.fillStyle = '#3c4048'; g.fillRect(tx(-HALF - 7), tx(-HALF - 7), (2 * HALF + 14) * MS, (2 * HALF + 14) * MS);
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) { const sp = special[bx + ',' + bz]; g.fillStyle = sp && sp.startsWith('park') ? '#6fae55' : '#9e9a92'; g.fillRect(tx(blockMin(bx)), tx(blockMin(bz)), BLK * MS, BLK * MS); }
  g.fillStyle = '#c9c2b5'; for (const b of colliders) if (b.h > 2 && Math.abs(b.minx) < LIMIT && b.maxx - b.minx < 80) g.fillRect(tx(b.minx), tx(b.minz), (b.maxx - b.minx) * MS, (b.maxz - b.minz) * MS);
}
function drawMap() {
  const W = mapC.width, sc = 2.2, R = W / 2;
  mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(R, R, R, 0, 7); mg.clip();
  mg.fillStyle = '#5f8f4a'; mg.fillRect(0, 0, W, W);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  mg.translate(R, R); mg.rotate(camYaw - Math.PI); mg.scale(sc, sc);
  mg.drawImage(mapBase, -LIMIT - px, -LIMIT - pz, 2 * LIMIT, 2 * LIMIT);
  const dot = (x, z, col, r = 5) => { mg.fillStyle = col; mg.beginPath(); mg.arc(x - px, z - pz, r / sc, 0, 7); mg.fill(); mg.strokeStyle = '#000'; mg.lineWidth = 1.5 / sc; mg.stroke(); };
  for (const d of doors) { if (d.kind === 'shop') dot(d.x, d.z, '#29b6f6', 6); else if (d.kind === 'mansion') dot(d.x, d.z, '#ffd54a', 8); }
  for (const c of cars) if (c.owned && c !== P.car) dot(c.x, c.z, '#7CFC6A', 5); else if (c.driver === 'cop') dot(c.x, c.z, performance.now() % 500 < 250 ? '#ff1744' : '#2979ff', 5);
  for (const c of chars) if (!c.dead && (c.kind === 'enemy' || (c.kind === 'cop' && S.wanted > 0))) dot(c.x, c.z, c.kind === 'enemy' ? '#ff5252' : '#448aff', 4);
  if (objMarker.visible) {
    let ox = objMarker.userData.x - px, oz = objMarker.userData.z - pz; const d = Math.hypot(ox, oz), lim = (R - 8) / sc;
    if (d > lim) { ox = ox / d * lim; oz = oz / d * lim; }
    dot(px + ox, pz + oz, '#ffd54a', 8);
  }
  mg.restore();
  // player arrow
  mg.save(); mg.translate(R, R); mg.rotate(-(P.car ? P.car.yaw : P.yaw) + camYaw);
  mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -12); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

/* =================== INTERACTION =================== */
const actBtn = $('#bAct');
let curAct = null;
function findAction() {
  if (P.car) return { label: 'ВЫЙТИ', icon: '🚪', fn: () => exitCar() };
  if (P.inside) { for (const s of P.inside.spots) if (nearXZ(s.x, s.z, 1.6)) return s; return null; }
  for (const d of doors) if (d.kind !== 'none' && nearXZ(d.x, d.z, 1.8)) return { label: d.kind === 'shop' ? 'ВОЙТИ' : d.kind === 'mansion' ? 'ДОМОЙ' : 'ВОЙТИ', icon: '🚪', fn: () => enterInterior(d) };
  const c = nearestCar(); if (c) return { label: c.driver ? 'УГНАТЬ' : 'СЕСТЬ', icon: '🚗', fn: () => enterCar(c) };
  return null;
}
function updAction() {
  const a = findAction();
  if (a !== curAct) {
    curAct = a; actBtn.style.display = a ? 'flex' : 'none';
    if (a) actBtn.innerHTML = `<b>${a.icon || '✋'}</b><span>${a.label}</span>`;
  }
  if (input.act) { input.act = false; if (a && !fadeBusy && !menuOpen) a.fn(); }
}

/* =================== CAMERA =================== */
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
function updCamera(dt) {
  camDragT -= dt;
  const inCar = !!P.car;
  const tx = P.x, ty = P.y + (inCar ? 1.6 : 1.6), tz = P.z;
  let dist = inCar ? 8.5 + Math.abs(P.car.speed) * .05 : P.inside ? 4 : 5.2;
  const pitch = inCar && camDragT <= 0 ? lerp(camPitch, .22, .02) : camPitch; camPitch = pitch;
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  // collision pull-in
  let d = dist;
  for (let s = 1; s <= 10; s++) { const t = dist * s / 10; const cx = tx - fx * t * Math.cos(pitch), cz = tz - fz * t * Math.cos(pitch), cy = ty + t * Math.sin(pitch); if (pointBlocked(cx, cz, cy)) { d = Math.max(1.2, t - .6); break; } }
  const px = tx - fx * d * Math.cos(pitch); let py = ty + d * Math.sin(pitch); const pz = tz - fz * d * Math.cos(pitch);
  if (P.inside) py = Math.min(py, 3.7);
  py = Math.max(py, .4);
  camPos.set(px, py, pz);
  if (shakeT > 0) { shakeT -= dt; camPos.x += rand(-.3, .3) * shakeT; camPos.y += rand(-.3, .3) * shakeT; }
  camera.position.lerp(camPos, Math.min(1, dt * (inCar ? 10 : 18)));
  camTgt.set(tx + fx * 2, ty + .2 - (pitch - .28) * 1.2, tz + fz * 2);
  camera.lookAt(camTgt);
}

/* =================== DEATH =================== */
function die(kind) {
  if (P.dead) return; P.dead = true; input.fire = false;
  if (P.car) exitCar(true);
  const loss = Math.floor(S.money * (kind === 'busted' ? .15 : .1));
  $('#dead h1').textContent = kind === 'busted' ? 'ПОВЯЗАЛИ' : 'ПОТРАЧЕНО';
  $('#deadTxt').textContent = kind === 'busted' ? `Мусора забрали ${fmt(loss)} ₽ «на штраф»` : `Больница выставила счёт: ${fmt(loss)} ₽`;
  $('#dead').style.display = 'flex'; S.money -= loss;
  if (kind === 'wasted') { P.h.root.rotation.x = -Math.PI / 2; P.h.root.position.y = .3; }
  setTimeout(() => {
    $('#dead').style.display = 'none'; P.dead = false; S.hp = 100; S.armor = 0; S.wanted = 0; P.h.root.rotation.x = 0;
    const d = kind === 'busted' ? POI.police : POI.hospital; P.x = d.x + d.nx * 2; P.z = d.z + d.nz * 2; P.y = groundY(P.x, P.z); camYaw = Math.atan2(d.nx, d.nz);
    if (P.inside) { P.inside = null; scene.fog.near = 90; scene.fog.far = 230; scene.fog.color.copy(SKY); scene.background.copy(SKY); }
    for (const c of chars.slice()) if (c.kind === 'cop') { c.removed = true; removeChar(c); }
    for (const c of cars.slice()) if (c.driver === 'cop') removeCar(c);
    updHud(); save();
  }, 3200);
}

/* =================== MAIN LOOP =================== */
let playing = false, last = performance.now(), saveT = 0, fpsAcc = 0, fpsN = 0, FPS = 60;
function step(dt) {
  if (paused || !playing) return;
  if (!P.dead && !menuOpen) {
    if (P.car) updPlayerCar(dt); else updPlayerFoot(dt);
    if (!P.car && !P.inside) playerCombat(dt); else if (!P.car) { crossEl.style.display = 'none'; }
    updAction();
  }
  for (const c of chars) updChar(c, dt);
  updCars(dt);
  if (P.car) { P.x = P.car.x; P.z = P.car.z; }
  updPolice(dt); populate(dt); updCash(dt); updMission(dt);
  updParts(dt); updTracers(dt);
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) flashMesh.visible = false; }
  if (gunfireT > 0) gunfireT -= dt;
  if (hurtFlash > 0) { hurtFlash -= dt; if (hurtFlash <= 0) $('#flash').style.opacity = 0; }
  if (S.energy > 0) S.energy -= dt;
  if (streamCd > 0) streamCd -= dt;
  for (const m of doorMarkers) m.rotation.y += dt;
  // evade blink
  if (S.wanted > 0) { const bl = evadeT > 3 && Math.floor(performance.now() / 300) % 2; $('#stars').style.opacity = bl ? .35 : 1; }
  saveT += dt; if (saveT > 20) { saveT = 0; save(); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (TEST && window.__manual) return;
  step(dt); updCamera(dt); updBubbles(dt);
  if (playing) drawMap();
  renderer.render(scene, camera);
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { FPS = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
}

/* =================== START =================== */
initDoorMarkers();
buildPlayerModel();
function placeAtMansion() { const d = POI.mansion; enterInteriorNow(d); }
function enterInteriorNow(d) { const I = interiors[d.id] || buildInterior(d); P.inside = I; P.x = I.X; P.z = I.Z + 2; P.yaw = Math.PI; camYaw = Math.PI; scene.fog.near = 20; scene.fog.far = 60; scene.fog.color.setHex(0x111111); scene.background.setHex(0x111111); }
// owned cars at garage
const ownedList = S.cars.length ? S.cars : ['gelik'];
if (!S.cars.length) S.cars = ['gelik'];
[...new Set(ownedList)].forEach((t, i) => spawnOwned(t, POI.mansion.x + 6 + i * 5.5, POI.mansion.z + 7.5, 0));
placeAtMansion();
camera.position.set(P.x, 3, P.z + 5);
updHud(); updControls(); setObj('');
for (let i = 0; i < 10; i++) spawnTraffic(pick(['sedan', 'sedan', 'taxi', 'van']), POI.mansion.x, POI.mansion.z, 30, 140);
requestAnimationFrame(frame);
$('#load').textContent = '';
if (S.story > 0 || S.money !== 300) $('#reset').style.display = '';
$('#play').onclick = () => {
  audioInit(); $('#title').style.display = 'none'; playing = true;
  try { if (isMobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); screen.orientation?.lock?.('landscape').catch(() => { }); } catch (e) { }
  if (S.story < STORY.length) nextCallT = 1.2;
  toast('Слева — джойстик, справа — свайп камерой', '', 3500);
};
$('#reset').onclick = () => { if (confirm('Стереть сохранение и начать заново?')) { localStorage.removeItem('gm2save'); location.reload(); } };
window.__gm = { P, S, cars, chars, doors, POI, step, enterCar, exitCar, enterInterior, leaveInterior, spawnChar, addWanted, get FPS() { return FPS; }, get mission() { return mission; }, startMission, input, setCam(y, p) { camYaw = y; camPitch = p; }, render() { for (let i = 0; i < 40; i++) updCamera(.05); updBubbles(.016); drawMap(); renderer.render(scene, camera); }, get playing() { return playing; }, get calls() { return renderer.info.render.calls; } };
