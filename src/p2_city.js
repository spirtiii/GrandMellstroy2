
/* =================== TEXTURES =================== */
const TS = Q.tex;
const PALETTES = [
  { wall: '#d8cbb3', glass: '#7fb2d9', frame: '#f5f0e6', style: 'brick' },
  { wall: '#b5543c', glass: '#8fc3e8', frame: '#e8d9c4', style: 'brick' },
  { wall: '#9aa7b1', glass: '#a9d6f5', frame: '#e3e9ee', style: 'panel' },
  { wall: '#e8d27a', glass: '#76a7cf', frame: '#fff6d8', style: 'plaster' },
  { wall: '#6d7f8f', glass: '#9fd0ff', frame: '#c9d3db', style: 'panel' },
  { wall: '#c98d74', glass: '#88bde2', frame: '#f3e2d6', style: 'plaster' },
  { wall: '#3d4a57', glass: '#5fb7e8', frame: '#2b3640', style: 'glass' },
  { wall: '#f0f0f0', glass: '#7cb7e6', frame: '#9aa7b3', style: 'plaster' },
  { wall: '#7e8f6a', glass: '#93c6e6', frame: '#e8ecd8', style: 'panel' },
];
const facadeMats = PALETTES.map((P, i) => groundAO(pbr('facade' + i, { orm: true, emis: 'facade' + i + '_e.jpg', ns: 1.3, aoI: 1 })));
if (Q.pbr) { facadeMats[6].metalness = .5; facadeMats[6].envMapIntensity = .55; } // glass towers no longer mirror the sky so hard they look invisible
const shopTex = groundAO(pbr('shop', { orm: true, ao: false, emis: 'shop_e.jpg', ns: 1.2 }), .3, 1.5);
const roofMat = snowTop(pbr('roof', { rough: .95 }), 1, .3, .5);
const concreteMat = snowTop(pbr('concrete', { rough: .9 }));
const asphaltMat = wetSurface(Q.pbr ? pbr('asphalt', { rep: 70, orm: true, ao: false, ns: .8 }) : pbr('asphalt', { rep: 70 }), TX('asphalt_orm.jpg', 70));
const sidewalkMat = wetSurface(Q.pbr ? pbr('sidewalk', { orm: true, ns: 1 }) : pbr('sidewalk'), TX('asphalt_orm.jpg', 70));
const grassMat = (rep) => wetSurface(pbr('grass', { rep, ns: .7, rough: .95 }), TX('asphalt_orm.jpg', 70));
const grassTex = canvasTex(4, 4, (g) => { g.fillStyle = '#5c9a3c'; g.fillRect(0, 0, 4, 4); });
const waterMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1e88c8, roughness: .04, metalness: .2, normalMap: TX('water_n.jpg', 2), normalScale: new THREE.Vector2(.6, .6), transparent: true, opacity: .88 }) : new THREE.MeshLambertMaterial({ color: 0x29b6f6 });
const lineTex = canvasTex(32, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.fillRect(13, 0, 6, 36); });
const zebraTex = canvasTex(128, 32, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(245,245,245,.92)'; for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 3, 0, 9, h); });
const blobTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
const bloodTex = canvasTex(64, 64, (g) => { g.fillStyle = '#6a0000'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(32 + rand(-14, 14), 32 + rand(-14, 14), rand(5, 14), 0, 7); g.fill(); } g.fillStyle = '#8b0000'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(32 + rand(-10, 10), 32 + rand(-10, 10), rand(3, 8), 0, 7); g.fill(); } }, false);
const holeTex = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.3, 'rgba(30,30,30,.9)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }, false);
const scorchTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(10,8,6,.95)'); r.addColorStop(.6, 'rgba(20,15,10,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
const skidTex = canvasTex(16, 16, (g) => { g.fillStyle = 'rgba(10,10,10,.55)'; g.fillRect(0, 0, 16, 16); }, false);
const glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
const smokeTex = canvasTex(64, 64, (g) => { for (let i = 0; i < 6; i++) { const x = 32 + rand(-8, 8), y = 32 + rand(-8, 8); const r = g.createRadialGradient(x, y, 0, x, y, 22); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); } }, false);
function signTex(text, bg, fg, w = 512, h = 128) {
  return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = fg; let fs = 70; g.font = `900 ${fs}px Russo, Rubik, sans-serif`; while (g.measureText(text).width > w - 40 && fs > 20) { fs -= 4; g.font = `900 ${fs}px Russo, Rubik, sans-serif`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); }, false);
}
nightListeners.push(n => { const e = n * (Q.post ? .75 : 1.15); for (const m of facadeMats) m.emissiveIntensity = e; shopTex.emissiveIntensity = n * (Q.post ? .45 : 1.1); });

/* =================== CITY LAYOUT =================== */
const NB = 8, BLK = 60, ROAD = 14, PITCH = BLK + ROAD, HALF = NB * PITCH / 2;
const roadPos = i => -HALF + i * PITCH;
const blockMin = i => roadPos(i) + ROAD / 2;
const LIMIT = 1150; // v11: the map goes far beyond the city now
const city = new THREE.Group(); scene.add(city);
const ramps = []; // {x0,x1,z0,z1,axis,dir,h}
function rampY(x, z) {
  for (const r of ramps) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) {
    const t = r.axis === 'x' ? (r.dir > 0 ? (x - r.x0) / (r.x1 - r.x0) : (r.x1 - x) / (r.x1 - r.x0)) : (r.dir > 0 ? (z - r.z0) / (r.z1 - r.z0) : (r.z1 - z) / (r.z1 - r.z0));
    return r.h * t;
  }
  return 0;
}
const groundY = (x, z) => {
  if (Math.abs(x) > HALF + 7 || Math.abs(z) > HALF + 7) { const r = ramps.length ? rampY(x, z) : 0, w = worldY(x, z); return r > 0 ? Math.max(r, w) : w; }
  const fx = ((x + HALF) % PITCH + PITCH) % PITCH, fz = ((z + HALF) % PITCH + PITCH) % PITCH;
  const side = (fx > ROAD / 2 && fx < PITCH - ROAD / 2 && fz > ROAD / 2 && fz < PITCH - ROAD / 2) ? 0.22 : 0;
  return side ? Math.max(side, ramps.length ? rampY(x, z) : 0) : 0;
};
const onRoad = (x, z) => groundY(x, z) === 0;
const special = {
  '3,3': 'mansion', '4,3': 'park', '2,5': 'guns', '5,2': 'shaurma', '6,6': 'cars', '1,2': 'clothes',
  '5,5': 'police', '2,1': 'hospital', '7,0': 'site', '0,7': 'park2', '4,6': 'houses', '6,3': 'houses', '1,5': 'houses', '3,6': 'taxi',
};
const gangZone = (x, z) => x < roadPos(2) && z > roadPos(5);
const POI = {};
const doors = [], signs = [];
// v10.3: roundabouts (even grid points, the street race never uses them)
const ROUNDS = [[2, 6], [6, 2], [4, 8]], ROUND_R = 5.4, ROUND_ISLAND = 3.2;
const isRound = (i, j) => ROUNDS.some(r => r[0] === i && r[1] === j);
const propSpots = { bench: [], bin: [], hydrant: [], lamp: [], cone: [], box: [], barrel: [] };
const treeSpots = [], parkSpots = [], pickupSpots = [];

// ground & roads
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 14, 2 * HALF + 14), asphaltMat);
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; city.add(g);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 80, 2 * HALF + 80), grassMat(Math.round((2 * HALF + 80) / 10)));
  gr.rotation.x = -Math.PI / 2; gr.position.y = -0.03; gr.receiveShadow = true; city.add(gr);
  const lb = new GeoBatch(), zb = new GeoBatch(), sb = new GeoBatch();
  for (let i = 0; i <= NB; i++) {
    const p = roadPos(i);
    for (let j = 0; j < NB; j++) {
      const a = blockMin(j) + 4, b = blockMin(j) + BLK - 4, L = (b - a) / 3;
      lb.quad([p - .12, .02, b], [p + .12, .02, b], [p + .12, .02, a], [p - .12, .02, a], [0, 1, 0], [[0, 0], [1, 0], [1, L], [0, L]]);
      lb.quad([a, .02, p + .12], [b, .02, p + .12], [b, .02, p - .12], [a, .02, p - .12], [0, 1, 0], [[0, 0], [0, L], [1, L], [1, 0]]);
    }
    for (let j = 0; j <= NB; j++) { // crosswalks around intersection (i,j)
      const cx = p, cz = roadPos(j);
      zb.flat(cx - 7, cx + 7, .025, cz + 7.6, cz + 10.4, 0, 7, 0, 1); zb.flat(cx - 7, cx + 7, .025, cz - 10.4, cz - 7.6, 0, 7, 0, 1);
      zb.quad([cx - 10.4, .025, cz + 7], [cx - 7.6, .025, cz + 7], [cx - 7.6, .025, cz - 7], [cx - 10.4, .025, cz - 7], [0, 1, 0], [[0, 0], [0, 1], [7, 1], [7, 0]]);
      zb.quad([cx + 7.6, .025, cz + 7], [cx + 10.4, .025, cz + 7], [cx + 10.4, .025, cz - 7], [cx + 7.6, .025, cz - 7], [0, 1, 0], [[0, 0], [0, 1], [7, 1], [7, 0]]);
      // stop lines (right lanes)
      if (!isRound(i, j)) sb.flat(cx - 11.2, cx - 10.8, .026, cz, cz + 7, 0, 1, 0, 1);
      if (!isRound(i, j)) { sb.flat(cx + 10.8, cx + 11.2, .026, cz - 7, cz, 0, 1, 0, 1); sb.flat(cx - 7, cx, .026, cz - 11.2, cz - 10.8, 0, 1, 0, 1); sb.flat(cx, cx + 7, .026, cz + 10.8, cz + 11.2, 0, 1, 0, 1); }
    }
  }
  const lm = new THREE.MeshLambertMaterial({ map: lineTex, transparent: true, depthWrite: false });
  const m1 = lb.mesh(lm, false); m1.receiveShadow = true; city.add(m1);
  const m2 = zb.mesh(new THREE.MeshLambertMaterial({ map: zebraTex, transparent: true, depthWrite: false }), false); m2.receiveShadow = true; city.add(m2);
  const m3 = sb.mesh(new THREE.MeshLambertMaterial({ color: 0xf0f0f0 }), false); m3.receiveShadow = true; city.add(m3);
  const fb = new GeoBatch(), L2 = LIMIT;
  fb.box(-L2 - 1, L2 + 1, 0, 3, -L2 - 1, -L2); fb.box(-L2 - 1, L2 + 1, 0, 3, L2, L2 + 1);
  fb.box(-L2 - 1, -L2, 0, 3, -L2, L2); fb.box(L2, L2 + 1, 0, 3, -L2, L2);
  city.add(fb.mesh(new THREE.MeshLambertMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#8d6e63'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6d4c41'; for (let i = 0; i < 64; i += 8) g.fillRect(i, 0, 2, 64); }) })));
  addBox(-L2 - 5, L2 + 5, -L2 - 5, -L2); addBox(-L2 - 5, L2 + 5, L2, L2 + 5); addBox(-L2 - 5, -L2, -L2, L2); addBox(L2, L2 + 5, -L2, L2);
}

const sideB = new GeoBatch(), sideTopB = new GeoBatch(), curbB = new GeoBatch();
const facB = PALETTES.map(() => new GeoBatch()), shopB = new GeoBatch(), roofB = new GeoBatch(), parapetB = new GeoBatch(), roofStuff = new GeoBatch();
function building(x0, x1, z0, z1, h, pal, shopFloor, sv = 0) {
  if (shopFloor) { const u0 = shopB.uv.length; shopB.boxSides(x0, x1, 0, 3.5, z0, z1, 16, 14); for (let i = u0 + 1; i < shopB.uv.length; i += 2) shopB.uv[i] += sv * .25; facB[pal].boxSides(x0, x1, 3.5, h, z0, z1, 16, 14); }
  else facB[pal].boxSides(x0, x1, 0, h, z0, z1, 16, 14);
  roofB.top(x0, x1, h, z0, z1);
  const t = .35; parapetB.box(x0, x1, h, h + .8, z0, z0 + t); parapetB.box(x0, x1, h, h + .8, z1 - t, z1); parapetB.box(x0, x0 + t, h, h + .8, z0, z1); parapetB.box(x1 - t, x1, h, h + .8, z0, z1);
  const n = irand(1, 3); for (let i = 0; i < n; i++) { const w = rand(1.5, 3.5), d = rand(1.5, 3), x = rand(x0 + 2, x1 - 2 - w), z = rand(z0 + 2, z1 - 2 - d); roofStuff.box(x, x + w, h, h + rand(1, 2.2), z, z + d); }
  if (h > 20 && Math.random() < .5) { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; roofStuff.box(x - 1.5, x + 1.5, h + 2.5, h + 5, z - 1.5, z + 1.5); roofStuff.box(x - 1.3, x - 1.1, h, h + 2.5, z - 1.3, z - 1.1); roofStuff.box(x + 1.1, x + 1.3, h, h + 2.5, z + 1.1, z + 1.3); }
  // v11.1: real relief — plinth, cornice, drainpipes on two corners
  if (pal !== 6) { parapetB.box(x0 - .14, x1 + .14, 0, shopFloor ? .5 : .75, z0 - .14, z1 + .14); parapetB.box(x0 - .32, x1 + .32, h - .42, h - .05, z0 - .32, z1 + .32);
    for (const [px, pz] of [[x0 - .1, z0 - .1], [x1 + .1, z1 + .1]]) roofStuff.box(px - .09, px + .09, .3, h - .4, pz - .09, pz + .09); }
  BLDS.push({ x0, x1, z0, z1, h, pal, shop: !!shopFloor });
  addBox(x0, x1, z0, z1, h);
}
const BLDS = [];
function addDoor(x, z, nx, nz, kind, name, extra = {}) { const d = { x, z, nx, nz, kind, name, id: doors.length, ...extra }; doors.push(d); return d; }
function facadeDoor(x0, x1, z0, z1, side, kind, name, extra, off = 0) {
  const cx = (x0 + x1) / 2 + off * (x1 - x0), cz = (z0 + z1) / 2 + off * (z1 - z0);
  if (side === 'N') return addDoor(cx, z0 - .9, 0, -1, kind, name, extra);
  if (side === 'S') return addDoor(cx, z1 + .9, 0, 1, kind, name, extra);
  if (side === 'W') return addDoor(x0 - .9, cz, -1, 0, kind, name, extra);
  return addDoor(x1 + .9, cz, 1, 0, kind, name, extra);
}
const SHOPFAC = [], LOTS = []; // v10: shop-floor facades (signs) and all lots (street plates, roof signs)
// v: shopfront style (0 grocery photo, 1 dark cladding + shelves, 2 brick cafe, 3 white boutique), dv: door frame (0 green, 1 red, 2 black, 3 white), w: how often
const SHOPK = [
  { id: 'store', name: 'Продукты 24', sign: '🛒 ПРОДУКТЫ 24', bg: '#2e7d32', fg: '#fff', door: 0x1b5e20, v: 0, dv: 0, w: 1.2 },
  { id: 'pharm', name: 'Аптека', sign: '✚ АПТЕКА', bg: '#ffffff', fg: '#2e7d32', door: 0xe0f2f1, v: 3, dv: 3, w: 1 },
  { id: 'cafe', name: 'Кафе «Пельмешка»', sign: '🥟 КАФЕ «ПЕЛЬМЕШКА»', bg: '#6d4c41', fg: '#ffe0b2', door: 0x6d4c41, v: 2, dv: 1, w: .8 },
  { id: 'bar', name: 'Бар «Рюмочная»', sign: '🍺 РЮМОЧНАЯ', bg: '#4a148c', fg: '#ffd54f', door: 0x311b92, v: 2, dv: 2, w: .6 },
  { id: 'store', name: 'Универсам', sign: '🛍 УНИВЕРСАМ', bg: '#c62828', fg: '#fff', door: 0xb71c1c, v: 0, dv: 1, w: .8 },
  { id: 'flowers', name: 'Цветы 24', sign: '🌷 ЦВЕТЫ 24', bg: '#ad1457', fg: '#fff', door: 0x880e4f, v: 3, dv: 3, w: .7 },
  { id: 'phone', name: 'Салон связи', sign: '📱 САЛОН СВЯЗИ', bg: '#1565c0', fg: '#fff', door: 0x0d47a1, v: 1, dv: 3, w: .7 },
  { id: 'pawn', name: 'Ломбард «Золотой»', sign: '💍 ЛОМБАРД', bg: '#212121', fg: '#ffd54f', door: 0x212121, v: 1, dv: 2, w: .6 },
  { id: 'barber', name: 'Барбершоп «Борода»', sign: '✂ БАРБЕРШОП', bg: '#3e2723', fg: '#ffcc80', door: 0x3e2723, v: 2, dv: 2, w: .6 },
  { id: 'bakery', name: 'Пекарня', sign: '🥐 ПЕКАРНЯ', bg: '#ffb300', fg: '#3e2723', door: 0x6d4c41, v: 2, dv: 1, w: .8 },
  { id: 'sushi', name: 'Суши «Самурай»', sign: '🍣 СУШИ «САМУРАЙ»', bg: '#111', fg: '#ff5252', door: 0x111111, v: 1, dv: 2, w: .6 },
  { id: 'pet', name: 'Зоомагазин «Хвост»', sign: '🐾 ЗООМАГАЗИН «ХВОСТ»', bg: '#ff8f00', fg: '#fff', door: 0xff8f00, v: 1, dv: 0, w: .6 },
  { id: 'tech', name: 'Электроника «Мегавольт»', sign: '🔌 МЕГАВОЛЬТ', bg: '#ffeb3b', fg: '#0d47a1', door: 0xffeb3b, v: 3, dv: 3, w: .7 },
  // gun shops: each has its own stock, prices and owner
  { id: 'guns', name: 'Ствол-Маркет', sign: '🔫 СТВОЛ-МАРКЕТ', bg: '#212121', fg: '#ff5252', door: 0x212121, v: 1, dv: 2, w: .9, gun: { mult: 1.1, hello: 'Охранник: «Всё легально. Почти»' } },
  { id: 'guns', name: 'Охотник и рыболов', sign: '🎯 ОХОТНИК И РЫБОЛОВ', bg: '#33691e', fg: '#fff', door: 0x33691e, v: 2, dv: 0, w: .8, gun: { mult: .85, stock: ['pistol', 'shotgun'], hello: 'Дед Егор: «На утку брать будешь? На какую утку…»' } },
  { id: 'guns', name: 'Армейский склад', sign: '🪖 АРМЕЙСКИЙ СКЛАД', bg: '#4e5b31', fg: '#ffeb3b', door: 0x4e5b31, v: 1, dv: 2, w: .8, gun: { mult: 1.25, stock: ['uzi', 'shotgun', 'rpg'], hello: 'Прапорщик: «Списанное. С армии. Не спрашивай»' } },
  { id: 'guns', name: 'Тир «Меткий»', sign: '🎯 ТИР «МЕТКИЙ»', bg: '#b71c1c', fg: '#fff', door: 0xb71c1c, v: 0, dv: 1, w: .6, gun: { mult: 1, stock: ['pistol', 'uzi'], hello: 'Инструктор: «Сначала в тире, потом на район»' } },
];
function pickShop() { let t = 0; for (const k of SHOPK) t += k.w; let x = Math.random() * t; for (const k of SHOPK) if ((x -= k.w) <= 0) return k; return SHOPK[0]; }
function addSign(d, text, bg, fg, w = 10, y = 5.2) {
  const key = text + bg + fg; const mat = _signCache[key] || (_signCache[key] = new THREE.MeshBasicMaterial({ map: signTex(text, bg, fg) }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), mat);
  m.position.set(d.x - d.nx * .8 + d.nx * .06, y, d.z - d.nz * .8 + d.nz * .06);
  m.rotation.y = Math.atan2(d.nx, d.nz); city.add(m); signs.push(m); return m;
}
const DOORI = [];
function doorMesh(d, col = 0x5d4037) { DOORI.push([d, col]); }
// v10: entrances use photo textures — metal door of a panel house / glass door of a shop, a canopy and a lamp above
const doorShopMats = ['', '1', '2', '3'].map(k => new THREE.MeshLambertMaterial({ map: TX(`door_shop${k}.jpg`, 1, true), emissiveMap: TX(`door_shop${k}.jpg`, 1, true), emissive: 0xffffff, emissiveIntensity: 0 }));
const doorHouseMat = new THREE.MeshLambertMaterial({ map: TX('door_house.jpg', 1, true) });
const canopyMat = new THREE.MeshLambertMaterial({ map: TX('canopy.jpg', 1, true), color: 0xcfcfcf });
const doorLampMat = new THREE.MeshBasicMaterial({ color: 0x555555 });
function setEmis(m, v) { m.emissiveIntensity = v; const s = stdCache.get(m); if (s) s.emissiveIntensity = v; }
nightListeners.push(n => { for (const m of doorShopMats) setEmis(m, n * .55); doorLampMat.color.setRGB(.33 + n * .67, .33 + n * .6, .33 + n * .4); });
function buildDoorMeshes() {
  const shopD = DOORI.filter(([d]) => d.kind === 'shop'), houseD = DOORI.filter(([d]) => d.kind !== 'shop'), n = DOORI.length;
  const mk = (geo, mat, k) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, k)); m.count = k; m.castShadow = false; m.receiveShadow = true; city.add(m); return m; };
  const dg = new THREE.BoxGeometry(2.2, 3, .1);
  const sms = doorShopMats.map((m, k) => mk(dg, m, shopD.filter(([d]) => (d.dv || 0) === k).length)), hm = mk(dg, doorHouseMat, houseD.length);
  const cm = mk(new THREE.BoxGeometry(2.9, .14, 1.35), canopyMat, n), lm = mk(new THREE.BoxGeometry(.32, .2, .14), doorLampMat, n);
  cm.castShadow = true;
  const q = new THREE.Quaternion(), qc = new THREE.Quaternion(), up = V3(1, 0, 0), yax = V3(0, 1, 0), one = V3(1, 1, 1), M = new THREE.Matrix4(), C = new THREE.Color(), W = new THREE.Color(1, 1, 1);
  const put = (mesh, list) => list.forEach(([d, col], i) => {
    q.setFromAxisAngle(yax, Math.atan2(d.nx, d.nz));
    M.compose(V3(d.x - d.nx * .86, 1.62, d.z - d.nz * .86), q, one); mesh.setMatrixAt(i, M);
    mesh.setColorAt(i, d.kind === 'shop' ? W : C.setHex(col).lerp(W, .6));
  });
  sms.forEach((m, k) => put(m, shopD.filter(([d]) => (d.dv || 0) === k))); put(hm, houseD);
  DOORI.forEach(([d], i) => {
    q.setFromAxisAngle(yax, Math.atan2(d.nx, d.nz)); qc.setFromAxisAngle(up, .1); qc.premultiply(q);
    M.compose(V3(d.x - d.nx * .2, 3.45, d.z - d.nz * .2), qc, one); cm.setMatrixAt(i, M);
    M.compose(V3(d.x - d.nx * .78, 3.22, d.z - d.nz * .78), q, one); lm.setMatrixAt(i, M);
  });
}
const _signCache = {};
const parkB = new GeoBatch(), pathB = new GeoBatch();
for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
  const X0 = blockMin(bx), Z0 = blockMin(bz), X1 = X0 + BLK, Z1 = Z0 + BLK;
  const sp = special[bx + ',' + bz];
  curbB.boxSides(X0, X1, 0, .22, Z0, Z1, 2, 2); sideTopB.top(X0, X1, .22, Z0, Z1, 4);
  // street furniture along curbs
  for (let t = 8; t < BLK - 4; t += 20) { propSpots.lamp.push([X0 + t, Z0 + .9, 0], [X0 + t, Z1 - .9, Math.PI], [X0 + .9, Z0 + t, Math.PI / 2], [X1 - .9, Z0 + t, -Math.PI / 2]); }
  const furn = (x, z, rot) => { const r = Math.random(); if (r < .3) propSpots.bench.push([x, z, rot]); else if (r < .6) propSpots.bin.push([x, z, rot]); else if (r < .75) propSpots.hydrant.push([x, z, rot]); };
  for (let t = 12; t < BLK - 8; t += 13) { furn(X0 + t, Z0 + 1.6, 0); furn(X0 + t, Z1 - 1.6, Math.PI); furn(X0 + 1.6, Z0 + t, Math.PI / 2); furn(X1 - 1.6, Z0 + t, -Math.PI / 2); }
  pickupSpots.push([X0 + rand(3, BLK - 3), Z0 + 2.6]);
  const inset = 4, a0 = X0 + inset, a1 = X1 - inset, c0 = Z0 + inset, c1 = Z1 - inset;
  if (sp === 'park' || sp === 'park2') {
    parkB.top(X0 + 2.5, X1 - 2.5, .24, Z0 + 2.5, Z1 - 2.5, 6);
    pathB.flat(X0 + 2.5, X1 - 2.5, .25, (Z0 + Z1) / 2 - 1.5, (Z0 + Z1) / 2 + 1.5, 0, 14, 0, 1); pathB.flat((X0 + X1) / 2 - 1.5, (X0 + X1) / 2 + 1.5, .251, Z0 + 2.5, Z1 - 2.5, 0, 1, 0, 14);
    for (let i = 0; i < 16; i++) { const x = rand(X0 + 5, X1 - 5), z = rand(Z0 + 5, Z1 - 5); if (Math.abs(x - (X0 + X1) / 2) < 3 || Math.abs(z - (Z0 + Z1) / 2) < 3) continue; treeSpots.push([x, z]); }
    for (let i = 0; i < 6; i++) propSpots.bench.push([(X0 + X1) / 2 + rand(-20, 20), (Z0 + Z1) / 2 + 2.5, 0]);
    POI[sp] = { x: (X0 + X1) / 2, z: (Z0 + Z1) / 2 };
    if (sp === 'park') {
      const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
      const f = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, .8, 24), concreteMat); f.position.set(cx, .6, cz); f.castShadow = f.receiveShadow = true; city.add(f);
      addBox(cx - 4, cx + 4, cz - 4, cz + 4, 1.2); POI.fountain = { x: cx, z: cz };
    } else { // park2 = skate/stunt park with ramps
      ramps.push({ x0: X0 + 8, x1: X0 + 20, z0: Z0 + 6, z1: Z0 + 12, axis: 'x', dir: 1, h: 2.6 });
      ramps.push({ x0: X1 - 20, x1: X1 - 8, z0: Z1 - 12, z1: Z1 - 6, axis: 'x', dir: -1, h: 2.6 });
    }
    continue;
  }
  if (sp === 'site') {
    POI.site = { x: (X0 + X1) / 2, z: (Z0 + Z1) / 2 };
    const fr = new GeoBatch();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = a0 + 4 + i * 14, z = c0 + 4 + j * 14; if ((i == 1 || i == 2) && (j == 1 || j == 2)) continue; fr.box(x, x + .8, 0, 18, z, z + .8); addBox(x, x + .8, z, z + .8, 18); }
    for (let k = 1; k <= 3; k++) { const y = k * 6; fr.box(a0 + 4, a0 + 46.8, y, y + .6, c0 + 4, c0 + 4.8); fr.box(a0 + 4, a0 + 46.8, y, y + .6, c0 + 46, c0 + 46.8); fr.box(a0 + 4, a0 + 4.8, y, y + .6, c0 + 4, c0 + 46.8); fr.box(a0 + 46, a0 + 46.8, y, y + .6, c0 + 4, c0 + 46.8); }
    city.add(fr.mesh(new THREE.MeshLambertMaterial({ color: 0xffa000 })));
    for (let i = 0; i < 14; i++) propSpots.box.push([rand(a0 + 10, a1 - 10), rand(c0 + 10, c1 - 10), rand(0, 3)]);
    for (let i = 0; i < 8; i++) propSpots.barrel.push([rand(a0 + 8, a1 - 8), rand(c0 + 8, c1 - 8), 0]);
    for (let i = 0; i < 10; i++) propSpots.cone.push([X0 + 3 + i * 5.5, Z1 - 2, 0]);
    ramps.push({ x0: (X0 + X1) / 2 - 3, x1: (X0 + X1) / 2 + 3, z0: Z1 - 22, z1: Z1 - 10, axis: 'z', dir: -1, h: 3 });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: signTex('СТРОЙКА «МЕЛСТРОЙ-СИТИ»', '#ffa000', '#000') }));
    sg.position.set((X0 + X1) / 2, 3, Z1 - .3); city.add(sg);
    continue;
  }
  if (sp === 'mansion') {
    const x0 = a0 + 6, x1 = a1 - 6, z0 = c0 + 8, z1 = c1 - 10;
    const mm = new GeoBatch(); mm.boxSides(x0, x1, 0, 12, z0, z1, 6, 6); mm.top(x0, x1, 12, z0, z1);
    const mt = canvasTex(128, 128, (g) => { g.fillStyle = '#f5f0e1'; g.fillRect(0, 0, 128, 128); noise(g, 128, 128, .05, 300); g.fillStyle = '#d4af37'; g.fillRect(0, 0, 128, 6); g.fillRect(0, 122, 128, 6); g.fillStyle = '#263238'; g.fillRect(28, 24, 72, 80); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(28, 24, 72, 8); g.fillStyle = '#d4af37'; g.fillRect(28, 60, 72, 4); g.fillRect(62, 24, 4, 80); });
    const me = canvasTex(128, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffd88a'; g.fillRect(28, 24, 72, 80); });
    const mmat = new THREE.MeshLambertMaterial({ map: mt, emissiveMap: me, emissive: 0xffffff, emissiveIntensity: 0 }); nightListeners.push(n => mmat.emissiveIntensity = n);
    city.add(mm.mesh(mmat)); addBox(x0, x1, z0, z1, 12);
    for (let i = 0; i < 4; i++) { const col = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 11, 12), new THREE.MeshLambertMaterial({ color: 0xffffff })); col.position.set((x0 + x1) / 2 - 9 + i * 6, 5.75, z1 + 2.5); col.castShadow = true; city.add(col); addBox(col.position.x - .6, col.position.x + .6, col.position.z - .6, col.position.z + .6, 11); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(22, .6, 4), new THREE.MeshLambertMaterial({ color: 0xf5f0e1 })); roof.position.set((x0 + x1) / 2, 11.4, z1 + 2.2); roof.castShadow = true; city.add(roof);
    const d = facadeDoor(x0, x1, z0, z1, 'S', 'mansion', 'Особняк Мелстроя'); doorMesh(d, 0xd4af37);
    addSign(d, 'ОСОБНЯК МЕЛСТРОЯ', '#111', '#d4af37', 12, 9.5);
    POI.mansion = d; POI.garage = { x: (x0 + x1) / 2 + 14, z: z1 + 8 };
    const pool = new THREE.Mesh(new THREE.BoxGeometry(14, .1, 6), waterMat); pool.position.set((x0 + x1) / 2 - 12, .3, z1 + 8); city.add(pool);
    for (let i = 0; i < 8; i++) treeSpots.push([X0 + 3 + i * 7.5, Z0 + 3]);
    continue;
  }
  let lots; const r = Math.random();
  if (sp) lots = [[a0, a1, c0, c1]];
  else if (r < .3) lots = [[a0, a1, c0, c1]];
  else if (r < .6) lots = [[a0, (a0 + a1) / 2 - 2, c0, c1], [(a0 + a1) / 2 + 2, a1, c0, c1]];
  else lots = [[a0, (a0 + a1) / 2 - 2, c0, (c0 + c1) / 2 - 2], [(a0 + a1) / 2 + 2, a1, c0, (c0 + c1) / 2 - 2], [a0, (a0 + a1) / 2 - 2, (c0 + c1) / 2 + 2, c1], [(a0 + a1) / 2 + 2, a1, (c0 + c1) / 2 + 2, c1]];
  const nearCenter = Math.hypot(bx - 3.5, bz - 3.5);
  lots.forEach(L => {
    const [x0, x1, z0, z1] = L; const sides = [];
    if (z0 <= c0 + .1) sides.push('N'); if (z1 >= c1 - .1) sides.push('S'); if (x0 <= a0 + .1) sides.push('W'); if (x1 >= a1 - .1) sides.push('E');
    const side = pick(sides);
    let h;
    if (sp === 'houses' || sp === 'taxi') h = pick([7, 7, 10.5]);
    else if (sp) h = 10.5;
    else h = Math.round(clamp(rand(3, 17) - nearCenter * 1.6 + (lots.length == 1 ? 3 : 0), 2, 16)) * 3.5;
    if (gangZone(X0, Z0)) h = Math.min(h, 17.5);
    const pal = sp === 'police' ? 4 : sp === 'hospital' ? 7 : gangZone(X0, Z0) ? pick([2, 4, 8]) : h > 35 ? pick([6, 2, 4, 7]) : irand(0, PALETTES.length - 1);
    const shopFloor = !sp && h >= 7 && Math.random() < (nearCenter < 2.5 ? .6 : nearCenter < 3.8 ? .38 : .2); // v10.3: most buildings are plain apartment blocks again
    LOTS.push({ x0, x1, z0, z1, h, sides, bx, bz, sp });
    const kinds = shopFloor ? [pickShop(), pickShop(), pickShop()] : null;
    building(x0, x1, z0, z1, h, pal, shopFloor, kinds ? kinds[0].v : 0);
    if (sp === 'guns') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Пушки у Палыча', { shop: 'guns' }); doorMesh(d); addSign(d, '🔫 ПУШКИ У ПАЛЫЧА', '#212121', '#ff5252'); POI.guns = d; }
    else if (sp === 'shaurma') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Шаурма у Ашота', { shop: 'food' }); doorMesh(d); addSign(d, '🌯 ШАУРМА У АШОТА', '#ffeb3b', '#bf360c'); POI.shaurma = d; }
    else if (sp === 'cars') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Мелстрой Моторс', { shop: 'cars' }); doorMesh(d, 0x90caf9); addSign(d, 'МЕЛСТРОЙ МОТОРС', '#0d47a1', '#fff'); POI.cars = d; }
    else if (sp === 'clothes') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Гуччи с рынка', { shop: 'clothes' }); doorMesh(d); addSign(d, '👕 ГУЧЧИ С РЫНКА', '#f8bbd0', '#880e4f'); POI.clothes = d; }
    else if (sp === 'police') { const d = facadeDoor(x0, x1, z0, z1, side, 'police', 'Полиция'); doorMesh(d, 0x1a237e); addSign(d, 'ПОЛИЦИЯ', '#0d47a1', '#fff'); POI.police = d; }
    else if (sp === 'hospital') { const d = facadeDoor(x0, x1, z0, z1, side, 'hospital', 'Больница'); doorMesh(d, 0xeeeeee); addSign(d, '✚ БОЛЬНИЦА', '#fff', '#d32f2f'); POI.hospital = d; }
    else if (sp === 'taxi') { const d = facadeDoor(x0, x1, z0, z1, side, 'none', 'Таксопарк'); doorMesh(d, 0xfdd835); addSign(d, '🚕 ТАКСОПАРК', '#fdd835', '#111'); POI.taxi = d; }
    else if (shopFloor) {
      // v10: 1-3 shops per building, each with its own sign; the rest of the shop floor gets decorative signs
      const sl = sides.slice().sort(() => Math.random() - .5), F = { x0, x1, z0, z1, sides, doors: [] };
      const nS = Math.min(sl.length + 1, irand(1, 3));
      for (let i = 0; i < nS; i++) {
        const sd = sl[i % sl.length], len = sd === 'N' || sd === 'S' ? x1 - x0 : z1 - z0, off = i >= sl.length ? .3 : nS > 1 && len > 22 ? rand(-.28, .28) : 0;
        if (i >= sl.length && len < 26) break;
        const k = kinds[i]; const d = facadeDoor(x0, x1, z0, z1, sd, 'shop', k.name, { shop: k.id, gun: k.gun, dv: k.dv }, off); doorMesh(d, k.door); d.sign = SHOPK.indexOf(k); F.doors.push(d);
      }
      SHOPFAC.push(F);
    }
    else {
      const len = side === 'N' || side === 'S' ? x1 - x0 : z1 - z0, offs = len > 30 ? [-.27, .27] : [0], col = pick([0x5d4037, 0x37474f, 0x1b5e20, 0x4e342e, 0x546e7a]);
      for (const o of offs) { const d = facadeDoor(x0, x1, z0, z1, side, 'house', 'Подъезд', { stash: true }, o); doorMesh(d, col); }
    }
  });
}
buildDoorMeshes();
// parking spots along curbs (road side), facing traffic direction
for (let i = 0; i <= NB; i++) for (let j = 0; j < NB; j++) {
  const p = roadPos(i), a = blockMin(j);
  for (let t = 14; t < BLK - 10; t += 9) { if (Math.random() < .5) parkSpots.push({ x: p + 6.1, z: a + t, yaw: Math.PI }); if (Math.random() < .5) parkSpots.push({ x: p - 6.1, z: a + t, yaw: 0 }); if (Math.random() < .5) parkSpots.push({ x: a + t, z: p - 6.1, yaw: Math.PI / 2 }); if (Math.random() < .5) parkSpots.push({ x: a + t, z: p + 6.1, yaw: -Math.PI / 2 }); }
}
city.add(curbB.mesh(snowTop(pbr('concrete', { color: 0xd8d2c8 }))));
{ const m = sideTopB.mesh(sidewalkMat, false); m.receiveShadow = true; city.add(m); }
facB.forEach((b, i) => { if (b.p.length) city.add(b.mesh(facadeMats[i])); });
if (shopB.p.length) city.add(shopB.mesh(shopTex));
city.add(roofB.mesh(roofMat)); city.add(parapetB.mesh(concreteMat)); city.add(roofStuff.mesh(concreteMat));
{ const m = parkB.mesh(grassMat(1), false); m.receiveShadow = true; city.add(m);
  const pm = pathB.mesh(sidewalkMat, false); pm.receiveShadow = true; city.add(pm); }
// ramps
// v10.4 stunt ramps on the snowy strip outside the outer ring road
{ const o = HALF + ROAD / 2 + 12;
  ramps.push({ x0: -o - 3, x1: -o + 3, z0: 40, z1: 52, axis: 'z', dir: 1, h: 2.4, stunt: true });
  ramps.push({ x0: o - 3, x1: o + 3, z0: -52, z1: -40, axis: 'z', dir: -1, h: 2.4, stunt: true });
  ramps.push({ x0: -52, x1: -40, z0: -o - 3, z1: -o + 3, axis: 'x', dir: 1, h: 2.4, stunt: true });
  ramps.push({ x0: 40, x1: 52, z0: o - 3, z1: o + 3, axis: 'x', dir: -1, h: 2.4, stunt: true }); }
for (const r of ramps) {
  const L = r.axis === 'x' ? r.x1 - r.x0 : r.z1 - r.z0, W = r.axis === 'x' ? r.z1 - r.z0 : r.x1 - r.x0;
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(L, 0); sh.lineTo(L, r.h); sh.lineTo(L - .3, r.h); sh.lineTo(0, .05);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false }); geo.translate(-L / 2, 0, -W / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xe65100 })); m.castShadow = m.receiveShadow = true;
  m.position.set((r.x0 + r.x1) / 2, .22, (r.z0 + r.z1) / 2);
  if (r.axis === 'x') m.rotation.y = r.dir > 0 ? 0 : Math.PI; else m.rotation.y = r.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  city.add(m);
}

/* trees (instanced, shadows) */
function instanced(geo, mat, list, fn, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => { fn(o, p, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = shadow; m.receiveShadow = true; city.add(m); return m;
}
for (let i = 0; i < 80; i++) {
  const bx = irand(0, NB - 1), bz = irand(0, NB - 1); if (special[bx + ',' + bz] === 'mansion') continue;
  const X0 = blockMin(bx), Z0 = blockMin(bz); const s = irand(0, 3), t = rand(6, BLK - 6);
  treeSpots.push(s == 0 ? [X0 + t, Z0 + 2.4] : s == 1 ? [X0 + t, Z0 + BLK - 2.4] : s == 2 ? [X0 + 2.4, Z0 + t] : [X0 + BLK - 2.4, Z0 + t]);
}
const treeScale = treeSpots.map(() => rand(.8, 1.35));
instanced(new THREE.CylinderGeometry(.18, .28, 3, 7), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: .95 }) : new THREE.MeshLambertMaterial({ color: 0x6d4c41 }), treeSpots, (o, p, i) => { o.position.set(p[0], 1.6, p[1]); o.scale.set(1, treeScale[i], 1); });
const crownGeo = new THREE.IcosahedronGeometry(1.6, 1);
{ const pos = crownGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const k = 1 + (Math.sin(i * 12.9898) * 43758.5 % 1) * .18; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * .9, pos.getZ(i) * k); } crownGeo.computeVertexNormals(); }
const leafMat = Q.pbr ? new THREE.MeshStandardMaterial({ map: TX('leaves.png', 1, true), alphaTest: .5, side: THREE.DoubleSide, roughness: .85 }) : new THREE.MeshLambertMaterial({ map: TX('leaves.png', 1, true), alphaTest: .5, side: THREE.DoubleSide });
windSway(leafMat, .05, 2.5); snowTop(leafMat, .9, -.1, .45);
const innerMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x2f6b28, roughness: .9, flatShading: true }) : new THREE.MeshLambertMaterial({ color: 0x3f8f3a, flatShading: true });
windSway(innerMat, .03, 2.5); snowTop(innerMat, 1, .1, .5);
const cardGeo = (() => { // 4 crossed leaf cards around a sphere, centred at 0
  const parts = []; for (let k = 0; k < 4; k++) { const g = new THREE.PlaneGeometry(4.2, 3.6); g.rotateY(k * Math.PI / 4); g.translate(0, 0, 0); parts.push([g, new THREE.Matrix4()]); }
  for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(3.6, 3.6); g.rotateX(-Math.PI / 2 + (k - 1) * .5); g.rotateY(k * 1.1); g.translate(0, .9 - k * .5, 0); parts.push([g, new THREE.Matrix4()]); }
  const pos = [], nor = [], uv = [];
  for (const [g] of parts) { const ng = g.toNonIndexed(); pos.push(...ng.attributes.position.array); nor.push(...ng.attributes.normal.array); uv.push(...ng.attributes.uv.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
})();
// bake world-height offset so wind affects top more (geometry is placed by instance matrix)
instanced(crownGeo, innerMat, treeSpots, (o, p, i) => { o.position.set(p[0], 3.7 * treeScale[i] + .4, p[1]); o.scale.setScalar(treeScale[i] * .85); o.rotation.y = i; });
instanced(cardGeo, leafMat, treeSpots, (o, p, i) => { o.position.set(p[0], 3.9 * treeScale[i] + .5, p[1]); o.scale.setScalar(treeScale[i] * 1.05); o.rotation.y = i * 1.7; });
instanced(cardGeo, leafMat, treeSpots, (o, p, i) => { o.position.set(p[0] + .4, 5.1 * treeScale[i] + .2, p[1] - .3); o.scale.setScalar(treeScale[i] * .75); o.rotation.y = i * 2.3; });
treeSpots.forEach(p => addBox(p[0] - .3, p[0] + .3, p[1] - .3, p[1] + .3, 3, 'tree'));

/* traffic lights */
const TL = { cycle: 24 };
const tlMats = {}; for (const par of [0, 1]) for (const ax of ['x', 'z']) for (const c of ['r', 'y', 'g']) tlMats[par + ax + c] = new THREE.MeshBasicMaterial({ color: { r: 0xff1744, y: 0xffc400, g: 0x00e676 }[c] });
function lightState(axis, par) {
  const t = (GT.t + par * 12) % TL.cycle;
  if (axis === 'x') return t < 10 ? 'g' : t < 12 ? 'y' : 'r';
  return t >= 12 && t < 22 ? 'g' : t >= 22 ? 'y' : 'r';
}
{
  const poleB = new GeoBatch(); const lampB = {}; for (const k in tlMats) lampB[k] = new GeoBatch();
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) {
    const cx = roadPos(i), cz = roadPos(j), par = (i + j) % 2; if (isRound(i, j)) continue; // no lights on a roundabout
    // [px,pz, facing nx,nz, axis]
    const heads = [[cx - 8, cz + 8, -1, 0, 'x'], [cx + 8, cz - 8, 1, 0, 'x'], [cx - 8, cz - 8, 0, -1, 'z'], [cx + 8, cz + 8, 0, 1, 'z']];
    for (const [px, pz, nx, nz, ax] of heads) {
      if (Math.abs(px) > HALF + 2 || Math.abs(pz) > HALF + 2) continue;
      poleB.box(px - .1, px + .1, 0, 4.2, pz - .1, pz + .1);
      // arm toward road
      const ax2 = nz !== 0 ? -Math.sign(px - cx) : 0, az2 = nx !== 0 ? -Math.sign(pz - cz) : 0;
      const ex = px + ax2 * 2.5, ez = pz + az2 * 2.5;
      poleB.box(Math.min(px, ex) - .06, Math.max(px, ex) + .06, 4.1, 4.25, Math.min(pz, ez) - .06, Math.max(pz, ez) + .06);
      poleB.box(ex - .25, ex + .25, 3.1, 4.1, ez - .25, ez + .25);
      ['r', 'y', 'g'].forEach((c, k) => {
        const y = 3.9 - k * .32, s = .12, fx = ex + nx * .27, fz = ez + nz * .27;
        if (nx) lampB[par + ax + c].quad([fx, y - s, fz - s * nx], [fx, y - s, fz + s * nx], [fx, y + s, fz + s * nx], [fx, y + s, fz - s * nx], [nx, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        else lampB[par + ax + c].quad([fx + s * nz, y - s, fz], [fx - s * nz, y - s, fz], [fx - s * nz, y + s, fz], [fx + s * nz, y + s, fz], [0, 0, nz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      });
      addBox(px - .15, px + .15, pz - .15, pz + .15, 4.2, 'pole');
    }
  }
  city.add(poleB.mesh(new THREE.MeshLambertMaterial({ color: 0x263238 })));
  for (const k in lampB) if (lampB[k].p.length) city.add(lampB[k].mesh(tlMats[k], false));
}
function updLights() {
  for (const par of [0, 1]) for (const ax of ['x', 'z']) { const s = lightState(ax, par); for (const c of ['r', 'y', 'g']) tlMats[par + ax + c].color.setHex(c === s ? { r: 0xff1744, y: 0xffc400, g: 0x00e676 }[c] : 0x1a1a1a); }
}

/* billboards with Melstroy */
{
  const heroImg = new Image(); heroImg.src = 'hero.jpg';
  const bbTex = canvasTex(512, 256, (g) => { g.fillStyle = '#111'; g.fillRect(0, 0, 512, 256); }, false);
  heroImg.onload = () => {
    const g = bbTex.image.getContext('2d'); const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#ff6f00'); gr.addColorStop(1, '#d500f9');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.drawImage(heroImg, 6, 6, 244, 244);
    g.fillStyle = '#fff'; g.font = '900 46px Russo, Rubik, sans-serif'; g.fillText('ДОНАТЬ', 270, 90); g.fillText('МЕЛСТРОЮ', 262, 145);
    g.font = '700 26px Rubik, sans-serif'; g.fillText('стрим каждый день', 270, 200); bbTex.needsUpdate = true;
  };
  const mat = new THREE.MeshLambertMaterial({ map: bbTex, emissive: 0xffffff, emissiveMap: bbTex, emissiveIntensity: .25 }), pole = new THREE.MeshLambertMaterial({ color: 0x455a64 });
  nightListeners.push(n => mat.emissiveIntensity = .25 + n * .7);
  for (let i = 0; i < 10; i++) {
    const bx = irand(0, NB - 1), bz = irand(0, NB - 1);
    if (special[bx + ',' + bz]) continue;
    const x = blockMin(bx) + 2.6, z = blockMin(bz) + rand(10, 50);
    const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 6, .4), pole); p.position.set(x, 3, z); p.castShadow = true; city.add(p);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.2, 4, 8), [pole, pole, pole, pole, pole, pole]); b.position.set(x, 7, z); b.castShadow = true; city.add(b);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), mat); f.position.set(x - .11, 7, z); f.rotation.y = -Math.PI / 2; city.add(f);
    addBox(x - .3, x + .3, z - .3, z + .3, 6);
  }
}

/* grass blades in parks (instanced, wind) */
if (Q.grass && false) { // winter: grass is under the snow
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute([-.05, 0, 0, .05, 0, 0, .025, .25, 0, -.025, .25, 0, 0, .5, .02], 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute([0, .3, 1, 0, .3, 1, 0, .5, 1, 0, .5, 1, 0, 1, .3], 3));
  bg.setAttribute('color', new THREE.Float32BufferAttribute([.18, .32, .1, .18, .32, .1, .35, .55, .2, .35, .55, .2, .55, .75, .3], 3));
  bg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
  const gm = windSway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), .22, 0);
  const areas = ['park', 'park2'].map(k => POI[k]).filter(Boolean);
  const per = Math.floor(Q.grass / areas.length / 4);
  for (const a of areas) {
    const im = new THREE.InstancedMesh(bg, gm, per), o = new THREE.Object3D(); let n = 0;
    for (let t = 0; t < per * 3 && n < per; t++) {
      const x = a.x + rand(-27, 27), z = a.z + rand(-27, 27);
      if (Math.abs(x - a.x) < 2 || Math.abs(z - a.z) < 2) continue;
      if (POI.fountain && Math.hypot(x - POI.fountain.x, z - POI.fountain.z) < 5) continue;
      if (rampY(x, z) > 0) continue;
      o.position.set(x, .24, z); o.rotation.set(rand(-.2, .2), rand(0, 6.28), rand(-.2, .2)); o.scale.set(rand(.8, 1.4), rand(.6, 1.5), 1); o.updateMatrix();
      im.setMatrixAt(n, o.matrix); im.setColorAt(n, _c1.setHSL(rand(.1, .14), rand(.3, .45), rand(.45, .65))); n++;
    }
    im.count = n; im.receiveShadow = true; im.computeBoundingSphere(); city.add(im);
  }
}
