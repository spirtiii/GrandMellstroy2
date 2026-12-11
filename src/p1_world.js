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
