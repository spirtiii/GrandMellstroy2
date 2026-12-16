
/* =================== INTERIORS =================== */
/* ---------- furniture kit (rounded boxes + fabric/leather/wood materials) ---------- */
const _rbCache = {};
function rboxGeo(w, h, d, r = .06, seg = 3) {
  const key = [w, h, d, r].map(v => v.toFixed(2)).join(','); if (_rbCache[key]) return _rbCache[key];
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r, v = V3(), c = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-8) v.setLength(r); p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z); }
  g.computeVertexNormals(); return _rbCache[key] = g;
}
const _fm = {};
function fmat(kind, col) {
  const key = kind + col; if (_fm[key]) return _fm[key];
  const M = Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
  const o = { color: col };
  if (kind === 'fabric') Object.assign(o, { map: TX('fabric.webp', 2) }, Q.pbr ? { roughness: .95 } : {});
  if (kind === 'quilt') Object.assign(o, { map: TX('quilt.webp', 1.5) }, Q.pbr ? { roughness: .9 } : {});
  if (kind === 'leather') Object.assign(o, { map: TX('leather.webp', 1) }, Q.pbr ? { roughness: .42, metalness: .05 } : {});
  if (kind === 'wood') { const m = pbr('wood', { rep: 1, rough: .5, color: col }); return _fm[key] = m; }
  if (kind === 'metal') Object.assign(o, Q.pbr ? { metalness: .9, roughness: .25 } : {});
  if (kind === 'gloss') Object.assign(o, Q.pbr ? { roughness: .15, metalness: .1 } : {});
  if (kind === 'plain') Object.assign(o, Q.pbr ? { roughness: .7 } : {});
  return _fm[key] = new M(o);
}
function fpart(grp, geo, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; grp.add(m); return m; }
// each builder returns a Group with origin on the floor, facing +z
function fSofa(col, leather = false, n = 3) {
  const g = new THREE.Group(), M = fmat(leather ? 'leather' : 'fabric', col), w = n * .72 + .4;
  fpart(g, rboxGeo(w, .32, .95, .05), M, 0, .3, 0);
  for (let i = 0; i < n; i++) { fpart(g, rboxGeo(.7, .2, .78, .08), M, -w / 2 + .2 + .36 + i * .72, .55, .06); fpart(g, rboxGeo(.7, .55, .24, .1), M, -w / 2 + .2 + .36 + i * .72, .85, -.33).rotation.x = -.12; }
  for (const sd of [-1, 1]) fpart(g, rboxGeo(.2, .62, .95, .08), M, sd * (w / 2 - .1), .45, 0);
  fpart(g, rboxGeo(w, .7, .18, .06), M, 0, .68, -.4);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fpart(g, new THREE.CylinderGeometry(.03, .03, .14, 6), fmat('wood', 0x3e2723), x * (w / 2 - .1), .07, z * .38);
  const pc = fpart(g, rboxGeo(.42, .42, .14, .07), fmat('fabric', pick([0xffb74d, 0xe57373, 0x4db6ac, 0xfff176])), -w / 2 + .45, .78, -.18); pc.rotation.set(-.2, .3, .15);
  g.userData.size = [w, .95]; return g;
}
function fArmchair(col, leather) { const g = fSofa(col, leather, 1); g.userData.size = [1.12, .95]; return g; }
function fBed(col, double = true) {
  const g = new THREE.Group(), w = double ? 1.7 : 1.0, L = 2.1, wood = fmat('wood', 0x8d6e63);
  fpart(g, rboxGeo(w + .1, .3, L + .1, .03), wood, 0, .2, 0);
  fpart(g, rboxGeo(w, .24, L, .08), fmat('fabric', 0xf5f5f5), 0, .47, 0);
  fpart(g, rboxGeo(w + .14, 1.0, .08, .03), wood, 0, .55, -L / 2 - .02);
  fpart(g, rboxGeo(w + .06, .1, L * .66, .05), fmat('quilt', col), 0, .62, L * .17).rotation.x = .01;
  fpart(g, rboxGeo(w + .1, .4, .04, .02), fmat('quilt', col), 0, .45, L / 2 + .02);
  for (const sd of (double ? [-1, 1] : [0])) { const pl = fpart(g, rboxGeo(.6, .14, .38, .07), fmat('fabric', 0xfafafa), sd * w / 4, .66, -L / 2 + .3); pl.rotation.x = -.15; }
  const tbl = fNightstand(); tbl.position.set(w / 2 + .35, 0, -L / 2 + .25); g.add(tbl);
  g.userData.size = [w + .1, L + .1]; return g;
}
function fNightstand() { const g = new THREE.Group(), wd = fmat('wood', 0xa1887f); fpart(g, rboxGeo(.45, .5, .4, .02), wd, 0, .25, 0); fpart(g, new THREE.BoxGeometry(.06, .02, .02), fmat('metal', 0xcccccc), 0, .38, .205); fpart(g, new THREE.CylinderGeometry(.06, .09, .25, 10), fmat('gloss', 0xffcc80), 0, .63, 0); const sh = fpart(g, new THREE.CylinderGeometry(.1, .16, .18, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3e0, side: THREE.DoubleSide }), 0, .82, 0); return g; }
function fTable(w = 1.2, d = .7, h = .45, col = 0x6d4c41) { const g = new THREE.Group(), wd = fmat('wood', col); fpart(g, rboxGeo(w, .05, d, .02), wd, 0, h, 0); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fpart(g, rboxGeo(.05, h, .05, .01), wd, x * (w / 2 - .06), h / 2, z * (d / 2 - .06)); g.userData.size = [w, d]; return g; }
function fChair(col = 0x5d4037) { const g = new THREE.Group(), wd = fmat('wood', col); fpart(g, rboxGeo(.42, .05, .42, .02), wd, 0, .45, 0); fpart(g, rboxGeo(.42, .45, .04, .02), wd, 0, .7, -.19); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fpart(g, new THREE.BoxGeometry(.04, .45, .04), wd, x * .18, .225, z * .18); return g; }
let tvTex = null;
function fTV(w = 1.4) {
  const g = new THREE.Group();
  fpart(g, rboxGeo(w * 1.3, .5, .42, .03), fmat('wood', 0x37474f), 0, .25, 0);
  fpart(g, rboxGeo(w, w * .58, .06, .02), fmat('gloss', 0x111111), 0, .55 + w * .29, 0);
  tvTex = tvTex || signTex('📺 «ПОЛЕ ЧУДЕС»', '#1565c0', '#ffeb3b', 256, 144);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w * .94, w * .52), new THREE.MeshBasicMaterial({ map: tvTex, color: 0xbbbbbb })); scr.position.set(0, .55 + w * .29, .035); g.add(scr);
  g.userData.size = [w * 1.3, .42]; return g;
}
function fWardrobe(col = 0x795548) { const g = new THREE.Group(), wd = fmat('wood', col); fpart(g, rboxGeo(1.2, 2.1, .6, .02), wd, 0, 1.05, 0); fpart(g, new THREE.BoxGeometry(.01, 1.9, .01), fmat('plain', 0x3e2723), 0, 1.05, .305); for (const sd of [-1, 1]) fpart(g, rboxGeo(.03, .22, .03, .01), fmat('metal', 0xd7ccc8), sd * .07, 1.1, .32); g.userData.size = [1.2, .6]; return g; }
function fKitchen(n = 4) {
  const g = new THREE.Group(), w = n * .6;
  for (let i = 0; i < n; i++) { const x = -w / 2 + .3 + i * .6; fpart(g, rboxGeo(.58, .85, .58, .015), fmat('plain', 0xf5f5f5), x, .425, 0); fpart(g, rboxGeo(.25, .02, .02, .008), fmat('metal', 0x9e9e9e), x, .72, .3); fpart(g, rboxGeo(.58, .7, .34, .015), fmat('plain', 0xf5f5f5), x, 1.9, -.12); }
  fpart(g, rboxGeo(w + .04, .04, .62, .01), fmat('gloss', 0x424242), 0, .87, 0);
  for (const [x, z] of [[-.13, -.1], [.13, -.1], [-.13, .13], [.13, .13]]) fpart(g, new THREE.CylinderGeometry(.08, .08, .015, 14), fmat('plain', 0x111111), -w / 2 + .9 + x, .9, z);
  fpart(g, rboxGeo(.45, .05, .38, .02), fmat('metal', 0xbdbdbd), w / 2 - .45, .875, 0);
  const fr = fpart(g, rboxGeo(.7, 1.85, .65, .04), fmat('gloss', 0xfafafa), w / 2 + .4, .925, 0); fpart(g, rboxGeo(.03, .4, .03, .01), fmat('metal', 0x9e9e9e), w / 2 + .1, 1.2, .34);
  g.userData.size = [w + .8, .65]; return g;
}
function fShelf(w = 1.4, h = 1.9, goods = 'books') {
  const g = new THREE.Group(), wd = fmat('wood', 0x8d6e63), rows = 4;
  fpart(g, new THREE.BoxGeometry(w, h, .04), wd, 0, h / 2, -.17); for (const sd of [-1, 1]) fpart(g, new THREE.BoxGeometry(.04, h, .36), wd, sd * w / 2, h / 2, 0);
  for (let r = 0; r <= rows; r++) fpart(g, new THREE.BoxGeometry(w, .03, .36), wd, 0, .05 + r * (h - .1) / rows, 0);
  const cols = goods === 'books' ? [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0x4e342e, 0xeceff1] : goods === 'food' ? [0xff7043, 0xffee58, 0x66bb6a, 0xffffff, 0xd32f2f, 0x8d6e63, 0x29b6f6] : [0x212121, 0x37474f, 0x5d4037];
  for (let r = 0; r < rows; r++) { let x = -w / 2 + .05; while (x < w / 2 - .12) { const bw = goods === 'books' ? rand(.04, .08) : rand(.12, .2), bh = goods === 'books' ? rand(.2, .3) : rand(.15, .3); fpart(g, new THREE.BoxGeometry(bw, bh, goods === 'books' ? .24 : .22), fmat('plain', pick(cols)), x + bw / 2, .065 + r * (h - .1) / rows + bh / 2, 0); x += bw + (goods === 'books' ? .005 : .04); } }
  g.userData.size = [w, .36]; return g;
}
function fPlant(s = 1) { const g = new THREE.Group(); fpart(g, new THREE.CylinderGeometry(.2 * s, .15 * s, .35 * s, 12), fmat('gloss', pick([0xd84315, 0xeceff1, 0x37474f])), 0, .175 * s, 0); for (let i = 0; i < 7; i++) { const l = fpart(g, new THREE.SphereGeometry(.22 * s, 7, 5), fmat('plain', pick([0x2e7d32, 0x388e3c, 0x43a047])), rand(-.15, .15) * s, (.5 + rand(0, .5)) * s, rand(-.15, .15) * s); l.scale.set(1, 1.3, .6); l.rotation.y = rand(0, 6); } return g; }
function fRug(w, d, col) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fmat('quilt', col)); m.rotation.x = -Math.PI / 2; m.position.y = .012; m.receiveShadow = true; return m; }
function fWindow(w = 1.6, h = 1.3) { const g = new THREE.Group(); fpart(g, new THREE.BoxGeometry(w + .12, h + .12, .06), fmat('plain', 0xfafafa), 0, 0, 0); const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: TOD.night > .5 ? 0x1a237e : 0xb3e5fc })); gl.position.z = .035; g.add(gl); fpart(g, new THREE.BoxGeometry(.04, h, .07), fmat('plain', 0xfafafa), 0, 0, .01); for (const sd of [-1, 1]) fpart(g, rboxGeo(.35, h + .5, .05, .02), fmat('fabric', 0xc5cae9), sd * (w / 2 + .15), -.05, .08); return g; }
function fPicture(col) { const g = new THREE.Group(); fpart(g, new THREE.BoxGeometry(.9, .7, .04), fmat('wood', 0x5d4037), 0, 0, 0); const c = new THREE.Mesh(new THREE.PlaneGeometry(.78, .58), fmat('plain', col)); c.position.z = .025; g.add(c); const sun = new THREE.Mesh(new THREE.CircleGeometry(.08, 10), fmat('plain', 0xffeb3b)); sun.position.set(.2, .1, .027); g.add(sun); return g; }
// place a furniture group in an interior + collision box
function placeF(grp, f, X, Z, x, z, ry = 0, solid = true) {
  f.position.set(X + x, 0, Z + z); f.rotation.y = ry; grp.add(f);
  if (solid && f.userData.size) { let [w, d] = f.userData.size; if (Math.abs(Math.sin(ry)) > .7) [w, d] = [d, w]; addBox(X + x - w / 2, X + x + w / 2, Z + z - d / 2, Z + z + d / 2, 1); }
  return f;
}
const interiors = {};
function buildInterior(d) {
  const kind = d.kind === 'shop' ? 'shop' : d.kind;
  const W = kind === 'mansion' ? 26 : kind === 'shop' || kind === 'police' || kind === 'hospital' ? 16 : 12, D = kind === 'mansion' ? 20 : kind === 'shop' || kind === 'police' || kind === 'hospital' ? 12 : 10, H = 4.2;
  const X = 3000 + d.id * 70, Z = 3000;
  const grp = new THREE.Group(); scene.add(grp);
  const floorMat = kind === 'house' ? pbr('wood', { rep: 1, rough: .55 }) : pbr('tiles', { rep: 1, rough: .25, color: kind === 'mansion' ? 0xffffff : 0xdfe6ea });
  const wallCol = kind === 'mansion' ? 0xfff8e1 : kind === 'shop' ? ({ guns: 0x546e7a, food: 0xfff176, cars: 0xe3f2fd, clothes: 0xf8bbd0, store: 0xe8f5e9, pharm: 0xfafafa, cafe: 0xffe0b2, bar: 0x4527a0, flowers: 0xfce4ec, phone: 0xeceff1, pawn: 0xfff8e1, barber: 0x3e2723, bakery: 0xffecb3, sushi: 0x212121, pet: 0xfff3e0, tech: 0xe3f2fd })[d.shop] : kind === 'police' ? 0xbbdefb : kind === 'hospital' ? 0xe0f2f1 : pick([0xd7ccc8, 0xc5e1a5, 0xb3e5fc, 0xffe0b2, 0xe1bee7]);
  const flg = new THREE.PlaneGeometry(W, D); { const uv = flg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 4, uv.getY(i) * D / 4); } const fl = new THREE.Mesh(flg, floorMat); fl.rotation.x = -Math.PI / 2; fl.position.set(X, 0, Z); fl.receiveShadow = true; grp.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(0xfafafa)); ce.rotation.x = Math.PI / 2; ce.position.set(X, H, Z); grp.add(ce);
  const wall = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), lam(wallCol)); m.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2); m.receiveShadow = true; grp.add(m); addBox(x0, x1, z0, z1, 99); };
  wall(X - W / 2 - .4, X + W / 2 + .4, Z - D / 2 - .4, Z - D / 2); wall(X - W / 2 - .4, X + W / 2 + .4, Z + D / 2, Z + D / 2 + .4);
  wall(X - W / 2 - .4, X - W / 2, Z - D / 2, Z + D / 2); wall(X + W / 2, X + W / 2 + .4, Z - D / 2, Z + D / 2);
  const box = (w, h, dd, x, z, col, y = 0, solid = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), lam(col)); m.position.set(X + x, y + h / 2, Z + z); m.castShadow = m.receiveShadow = true; grp.add(m); if (solid) addBox(X + x - w / 2, X + x + w / 2, Z + z - dd / 2, Z + z + dd / 2, y + h); return m; };
  const exitDoor = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), lam(0x5d4037)); exitDoor.position.set(X, 1.5, Z + D / 2 - .02); exitDoor.rotation.y = Math.PI; grp.add(exitDoor);
  const spots = [{ x: X, z: Z + D / 2 - 1.2, label: 'ВЫЙТИ', icon: '🚪', fn: () => leaveInterior() }];
  // v10.4: one shared room light (adding a new light per interior recompiled every shader = a freeze at each new door)
  const npcs = [];
  if (kind === 'house') {
    const soft = pick([0x5c6bc0, 0x8d6e63, 0x546e7a, 0x7b1fa2, 0x2e7d32, 0xb71c1c]);
    placeF(grp, fBed(pick([0xe91e63, 0x3949ab, 0x00897b, 0xffa000])), X, Z, -W / 2 + 1.25, -D / 2 + 1.25, 0);
    placeF(grp, fSofa(soft), X, Z, 1.6, 1.3, Math.PI);
    placeF(grp, fTV(), X, Z, 1.6, -D / 2 + .3, 0);
    placeF(grp, fTable(1.1, .6, .42), X, Z, 1.6, -.6, 0);
    placeF(grp, fWardrobe(), X, Z, W / 2 - .7, -D / 2 + .4, 0);
    placeF(grp, fKitchen(3), X, Z, W / 2 - .38, 1.8, -Math.PI / 2);
    placeF(grp, fTable(.9, .9, .75, 0xa1887f), X, Z, -2.2, 2.6, 0); for (const [cx, cz, r] of [[-2.2, 2.0, 0], [-2.2, 3.2, Math.PI], [-2.85, 2.6, Math.PI / 2]]) placeF(grp, fChair(), X, Z, cx, cz, r, false);
    placeF(grp, fShelf(1.2, 1.8), X, Z, -W / 2 + .2, 1.2, Math.PI / 2);
    placeF(grp, fPlant(), X, Z, W / 2 - .45, -D / 2 + 1.4, 0, false); placeF(grp, fPlant(.8), X, Z, -.6, -D / 2 + .4, 0, false);
    const rug = fRug(3, 2.2, pick([0xad1457, 0x283593, 0x6d4c41])); rug.position.set(X + 1.6, .012, Z + .1); grp.add(rug);
    for (const wx of [-2.5, 2.5]) { const wi = fWindow(); wi.position.set(X + wx, 1.8, Z - D / 2 + .03); grp.add(wi); }
    const pic = fPicture(pick([0x81d4fa, 0xa5d6a7, 0xffcc80])); pic.position.set(X - W / 2 + .03, 2, Z - 1.5); pic.rotation.y = Math.PI / 2; grp.add(pic);
    const key = 'h' + d.id;
    spots.push({ x: X + W / 2 - 1.2, z: Z - D / 2 + 1.6, label: 'ОБЫСК', icon: '🔍', fn: () => {
      if (S.stash[key] === S.day) return toast('Тут уже пусто. Загляни завтра', '', 1600);
      S.stash[key] = S.day; const v = irand(150, 900); S.money += v; sfx('cash'); toast(pick(['Нашёл заначку под матрасом', 'В холодильнике пачка денег', 'Копилка в виде Мелстроя!']) + `: <b>+${v} ₽</b>`, 'good'); updHud(); save();
      if (Math.random() < .35) { toast('Соседи вызвали полицию!', 'bad', 1800); addWanted(1); }
    } });
    if (Math.random() < .5) { const r = makeHuman({ rand: true }); r.root.position.set(X - 2, 0, Z - 1); r.root.rotation.y = .5; npcs.push(r); }
  } else if (kind === 'shop') {
    const cnt = new THREE.Group(); fpart(cnt, rboxGeo(W - 6, 1.05, .9, .04), fmat('wood', 0x6d4c41), 0, .525, 0); fpart(cnt, rboxGeo(W - 5.9, .05, 1, .02), fmat('gloss', 0x263238), 0, 1.07, 0);
    fpart(cnt, rboxGeo(.45, .3, .4, .04), fmat('plain', 0x37474f), 2, 1.25, 0); fpart(cnt, new THREE.BoxGeometry(.4, .25, .02), new THREE.MeshBasicMaterial({ color: 0x4caf50 }), 2, 1.5, -.1);
    cnt.userData.size = [W - 6, .9]; placeF(grp, cnt, X, Z, 0, -D / 2 + 3, 0);
    const clerk = makeHuman({ shirt: d.shop === 'guns' ? 0x33691e : d.shop === 'food' ? 0xffffff : 0x1565c0, rand: true, apron: d.shop === 'food' }); clerk.root.position.set(X, 0, Z - D / 2 + 1.8); npcs.push(clerk);
    const goods = d.shop === 'food' || d.shop === 'store' || d.shop === 'pharm' || d.shop === 'bakery' || d.shop === 'flowers' || d.shop === 'sushi' || d.shop === 'pet' ? 'food' : d.shop === 'guns' || d.shop === 'bar' ? 'guns' : 'books';
    for (let i = 0; i < 4; i++) placeF(grp, fShelf(2.4, 2.4, goods), X, Z, -W / 2 + 2 + i * 3.6, -D / 2 + .35, 0);
    if (d.shop === 'food') { for (let i = 0; i < 2; i++) { const fr = new THREE.Group(); fpart(fr, rboxGeo(1.2, 2, .7, .03), fmat('gloss', 0xeceff1), 0, 1, 0); const gl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.7), new THREE.MeshBasicMaterial({ color: 0xb3e5fc, transparent: true, opacity: .55 })); gl.position.set(0, 1.05, .36); fr.add(gl); for (let k = 0; k < 12; k++) fpart(fr, new THREE.CylinderGeometry(.04, .04, .25, 6), fmat('plain', pick([0xd32f2f, 0x43a047, 0xffb300, 0x1565c0])), -.4 + (k % 6) * .16, .5 + Math.floor(k / 6) * .55, .1); fr.userData.size = [1.2, .7]; placeF(grp, fr, X, Z, -W / 2 + .4, 1 + i * 1.4, Math.PI / 2); } }
    for (let i = 0; i < 2; i++) placeF(grp, fShelf(2.6, 1.4, goods), X, Z, -2 + i * 4, 2.2, 0);
    if (d.shop === 'cafe') for (let i = 0; i < 4; i++) { const tx = -4.5 + (i % 2) * 9, tz = .6 + Math.floor(i / 2) * 3; placeF(grp, fTable(1, 1, .75, 0x8d6e63), X, Z, tx, tz, 0); for (const [cx, cz, r] of [[tx - .8, tz, Math.PI / 2], [tx + .8, tz, -Math.PI / 2]]) placeF(grp, fChair(0xa1887f), X, Z, cx, cz, r, false); }
    if (d.shop === 'bar') { for (let i = 0; i < 6; i++) { const st = new THREE.Group(); fpart(st, new THREE.CylinderGeometry(.22, .22, .06, 12), fmat('leather', 0xb71c1c), 0, .75, 0); fpart(st, new THREE.CylinderGeometry(.04, .04, .75, 6), fmat('metal', 0x9e9e9e), 0, .37, 0); placeF(grp, st, X, Z, -4 + i * 1.6, -D / 2 + 4.1, 0, false); } const neon = new THREE.Mesh(new THREE.PlaneGeometry(3, .8), new THREE.MeshBasicMaterial({ map: signTex('🍺 РЮМОЧНАЯ', '#1a0033', '#ff4fd8', 256, 64) })); neon.position.set(X, 3.2, Z - D / 2 + .05); grp.add(neon); }
    if (d.shop === 'pharm') { const cr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ color: 0x43a047 })); cr.position.set(X, 3.1, Z - D / 2 + .05); grp.add(cr); }
    if (d.shop === 'cars') { const show = makeCar('gt'); scene.remove(show.g); show.g.visible = true; show.g.position.set(X + 3.5, 0, Z + 1); show.g.rotation.y = .6; grp.add(show.g); addBox(X + 2, X + 5, Z - 1.5, Z + 3.5, 2); }
    if (d.shop === 'guns') for (let i = 0; i < 5; i++) box(.15, .3, .9, -W / 2 + 2 + i * 2.4, -D / 2 + .75, 0x212121, 1.5, false);
    if (d.shop === 'clothes') for (let i = 0; i < 3; i++) { const rk = new THREE.Group(); fpart(rk, new THREE.BoxGeometry(1.6, .03, .03), fmat('metal', 0xbdbdbd), 0, 1.5, 0); for (const sd of [-1, 1]) fpart(rk, new THREE.BoxGeometry(.03, 1.5, .03), fmat('metal', 0xbdbdbd), sd * .8, .75, 0); for (let k = 0; k < 7; k++) fpart(rk, rboxGeo(.12, .8, .5, .04), fmat('fabric', pick([0xec407a, 0x29b6f6, 0xffee58, 0x212121, 0xf5f5f5, 0x8e24aa])), -.6 + k * .2, 1.05, 0); rk.userData.size = [1.6, .5]; placeF(grp, rk, X, Z, -4 + i * 4, -1, 0); }
    spots.push({ x: X, z: Z - D / 2 + 4.1, label: 'КУПИТЬ', icon: '🛒', fn: () => openShop(d.shop, d) });
  } else if (kind === 'police') {
    const desk = new THREE.Group(); fpart(desk, rboxGeo(5, 1.1, .9, .03), fmat('wood', 0x37474f), 0, .55, 0); desk.userData.size = [5, .9]; placeF(grp, desk, X, Z, 0, -1, 0);
    const cop = makeHuman({ shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111, top: 14 }); cop.root.position.set(X, 0, Z - 2.2); npcs.push(cop);
    for (let c = 0; c < 2; c++) { const cx = -W / 2 + 2 + c * 3.2; for (let k = 0; k < 9; k++) box(.06, 3, .06, cx - 1.4 + k * .35, -D / 2 + 3, 0x546e7a, 0, false); box(3, .1, 3, cx, -D / 2 + 1.5, 0x546e7a, 3, false); addBox(X + cx - 1.6, X + cx + 1.6, Z - D / 2 + 2.9, Z - D / 2 + 3.1, 3); }
    placeF(grp, fSofa(0x455a64, true, 3), X, Z, W / 2 - 1.6, 2, -Math.PI / 2);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .85), new THREE.MeshBasicMaterial({ map: signTex('ПОЛИЦИЯ КРИВОЗАВОДСКА', '#0d47a1', '#fff', 512, 128) })); sg.position.set(X + 3, 3, Z - D / 2 + .05); grp.add(sg);
    spots.push({ x: X, z: Z + .2, label: 'ШТРАФ', icon: '💸', fn: () => { if (!S.wanted) return toast('Капитан: «Вы ничего не нарушали. Пока.»', '', 2000); const f = 400 * S.wanted; if (S.money < f) return toast(`Штраф ${fmt(f)} ₽. Денег нет`, 'bad', 1800); S.money -= f; S.wanted = 0; updHud(); sfx('cash'); toast(`Оплатил штраф <b>${fmt(f)} ₽</b>. Звёзды сняты`, 'good', 2400); } });
  } else if (kind === 'hospital') {
    for (let i = 0; i < 4; i++) { const b = fBed(0x90caf9, false); b.userData.size = [1.1, 2.2]; placeF(grp, b, X, Z, -W / 2 + 1.5 + i * 2.6, -D / 2 + 1.3, 0); }
    const desk = new THREE.Group(); fpart(desk, rboxGeo(3.5, 1.1, .8, .03), fmat('gloss', 0xffffff), 0, .55, 0); desk.userData.size = [3.5, .8]; placeF(grp, desk, X, Z, 4, 2, 0);
    const doc = makeHuman({ shirt: 0xffffff, pants: 0xffffff, apron: true, glasses: true, hat: 'none', winter: false }); doc.root.position.set(X + 4, 0, Z + 1.2); doc.root.rotation.y = 0; npcs.push(doc);
    placeF(grp, fPlant(1.2), X, Z, W / 2 - .5, -D / 2 + .5, 0, false);
    spots.push({ x: X + .5, z: Z + 3, label: 'СПРАВКА', icon: '📄', fn: () => { if (S.money < 5000) return toast('Справка-отсрочка от ТЦК — 5 000 ₽', 'bad', 1800); S.money -= 5000; S.tckFreeT = GT.t + 900; updHud(); sfx('cash'); toast('📄 Справка «Негоден»: <b>15 минут ТЦК не приедет</b>', 'good', 2400); } });
    spots.push({ x: X + 4, z: Z + 3, label: 'ЛЕЧЕНИЕ', icon: '✚', fn: () => { if (S.hp >= 100) return toast('Врач: «Здоров как бык»', '', 1600); if (S.money < 200) return toast('Лечение 200 ₽', 'bad'); S.money -= 200; S.hp = 100; updHud(); sfx('cash'); toast('Подлатали. <b>HP 100</b>', 'good'); } });
  } else if (kind === 'mansion') {
    const gold = 0xd4af37;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), lam(0x8e0000)); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z + 2); rug.receiveShadow = true; grp.add(rug);
    placeF(grp, fSofa(0x1b1b1b, true, 5), X, Z, 0, -1, 0); placeF(grp, fArmchair(0x1b1b1b, true), X, Z, -3.6, .6, Math.PI / 2); placeF(grp, fArmchair(0x1b1b1b, true), X, Z, 3.6, .6, -Math.PI / 2); placeF(grp, fTable(1.8, 1, .4, 0x212121), X, Z, 0, 1.1, 0);
    box(3, .9, 1.2, -8, -D / 2 + 2, 0x37474f); box(2.6, 1.3, .1, -8, -D / 2 + 1.7, 0x111111, .9, false);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex('LIVE 🔴', '#9146ff', '#fff', 256, 128) })); scr.position.set(X - 8, 1.55, Z - D / 2 + 1.77); grp.add(scr);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .08, 6, 20), basic(0xffffff)); ring.position.set(X - 5.5, 2, Z - D / 2 + 2.5); grp.add(ring);
    { const bed = fBed(0xd4af37); bed.scale.set(1.5, 1, 1.6); bed.userData.size = [2.8, 3.5]; placeF(grp, bed, X, Z, 9, -D / 2 + 2.2, 0); }
    placeF(grp, fTV(2.6), X, Z, 0, 4.4, Math.PI); for (const px of [-11.5, 11.5]) placeF(grp, fPlant(1.4), X, Z, px, -D / 2 + 1, 0, false); placeF(grp, fShelf(2, 2.2), X, Z, W / 2 - .3, 2, -Math.PI / 2); placeF(grp, fKitchen(5), X, Z, -W / 2 + .4, 4, Math.PI / 2);
    for (const wx of [-4, 4]) { const wi = fWindow(2.4, 1.8); wi.position.set(X + wx, 2.2, Z - D / 2 + .03); grp.add(wi); }
    for (let i = 0; i < 6; i++) box(.9, .4, .5, -10 + (i % 3) * 1, 6 + Math.floor(i / 3) * .6, 0x43a047, 0, false);
    box(1.2, 2.5, 1.2, -W / 2 + 1, D / 2 - 2, gold); box(1.2, 2.5, 1.2, W / 2 - 1, D / 2 - 2, gold);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load('hero.jpg') })); pic.position.set(X, 2.4, Z - D / 2 + .02); grp.add(pic);
    spots.push({ x: X - 8, z: Z - D / 2 + 3, label: 'СТРИМ', icon: '🎥', fn: doStream });
    spots.push({ x: X + 9, z: Z - D / 2 + 5.6, label: 'СОН', icon: '😴', fn: doSleep });
  }
  for (const s of spots) { const m = makeMarker(s.label === 'ВЫЙТИ' ? 0xffffff : 0x29b6f6, .6); m.scale.y = .3; m.position.set(s.x, .4, s.z); grp.add(m); s.mk = m; }
  for (const n of npcs) { n.root.rotation.y = n.root.rotation.y || 0; }
  upgradeMats(grp);
  addRobSpots(spots, d, kind, X, Z, W, D, npcs); // v10.6: robberies
  return interiors[d.id] = { grp, X, Z, W, D, spots, door: d, npcs, lampY: H - .5 };
}
let fadeBusy = false;
function fade(fn) { if (fadeBusy) return; fadeBusy = true; $('#fade').style.opacity = 1; setTimeout(() => { fn(); $('#fade').style.opacity = 0; fadeBusy = false; }, 380); }
const roomLight = new THREE.PointLight(0xfff3e0, 0, 30, 1.4); scene.add(roomLight);
function setIndoor(on) { indoorSky = on; if (on && P.inside) { roomLight.position.set(P.inside.X, P.inside.lampY || 3, P.inside.Z); roomLight.intensity = Q.pbr ? 22 : 60; } else roomLight.intensity = 0; setTimeout(() => updEnv(0, true), 0); sky.visible = !on; for (const c of clouds) c.visible = !on; if (on) { scene.fog.near = 20; scene.fog.far = 60; scene.fog.color.setHex(0x111111); scene.background = new THREE.Color(0x111111); } else scene.background = null; }
// v10: GTA-SA style doors — walk up, fade to black, place name in the corner, walk in
let doorAnim = false;
function areaTitle(t) {
  const el = $('#areaT'); if (!el) return; el.textContent = t; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(areaTitle.tm); areaTitle.tm = setTimeout(() => el.classList.remove('on'), 3000);
}
function streetOf(d) {
  const i = clamp(Math.round(((d.nz ? d.z : d.x) + HALF) / PITCH), 0, 8);
  return (d.nz ? STREETS_X : STREETS_Z)[i] + ', Кривозаводск';
}
function doorSeq(walkTo, swap, walkIn) {
  if (doorAnim || fadeBusy) return; doorAnim = fadeBusy = true; sfx('door');
  P.auto = { ...walkTo, t: .75 };
  setTimeout(() => { $('#fade').style.opacity = 1; }, 380);
  setTimeout(() => {
    swap(); camSnap = true; P.vy = 0;
    P.auto = { ...(typeof walkIn === 'function' ? walkIn() : walkIn), t: 1.15 };
    setTimeout(() => { $('#fade').style.opacity = 0; }, 120);
    setTimeout(() => { doorAnim = fadeBusy = false; }, 1200);
  }, 900);
}
function enterInterior(d) {
  const ry = Math.atan2(-d.nx, -d.nz);
  doorSeq({ x: d.x - d.nx * .3, z: d.z - d.nz * .3, sp: 3, cam: ry }, () => {
    const I = interiors[d.id] || buildInterior(d);
    P.inside = I; P.x = I.X; P.z = I.Z + I.D / 2 - .7; P.y = 0; P.yaw = Math.PI; camYaw = Math.PI; camPitch = .22; setIndoor(true);
    areaTitle(d.name || 'Подъезд');
    if (d.kind === 'mansion' && missionHook.enterMansion) missionHook.enterMansion();
  }, () => ({ x: P.inside.X, z: P.inside.Z + P.inside.D / 2 - 3, sp: 2.6, cam: Math.PI }));
}
function leaveInterior() {
  const I = P.inside, d = I.door, oy = Math.atan2(d.nx, d.nz);
  doorSeq({ x: I.X, z: I.Z + I.D / 2 - .5, sp: 3, cam: 0 }, () => {
    P.inside = null; P.x = d.x - d.nx * .35; P.z = d.z - d.nz * .35; P.y = groundY(P.x, P.z); P.yaw = oy; camYaw = Math.atan2(-d.nx, -d.nz) + .55; camPitch = .2; setIndoor(false); // camera on the street, watching him walk out
    areaTitle(streetOf(d));
  }, { x: d.x + d.nx * 1.8, z: d.z + d.nz * 1.8, sp: 2.6 });
}
let streamCd = 0;
function doStream() {
  if (streamCd > 0) return toast(`Чат устал. Следующий стрим через ${Math.ceil(streamCd)} с`, '', 1600);
  streamCd = 90; const v = irand(300, 1500) + Math.floor(S.subs / 50); S.money += v; S.subs += irand(50, 300); sfx('cash');
  toast(pick(['🔴 Стрим: «Мелстрой, спой!» — донат', '🔴 Стрим: казино-рулетка выдала', '🔴 Стрим: чат задонатил на Гелик', '🔴 Стрим: розыгрыш айфона… себе']) + ` <b>+${fmt(v)} ₽</b>`, 'good'); updHud(); save();
}
function doSleep() { fade(() => { S.hp = 100; S.day++; S.wanted = 0; TOD.t = 8 / 24; save(); updHud(); toast('😴 Выспался до утра. Здоровье полное, игра сохранена', 'good'); }); }

/* =================== SHOPS / MENUS =================== */
const menuEl = $('#menu'); let menuOpen = false;
function showMenu(title, sub, items) {
  if (document.pointerLockElement) document.exitPointerLock();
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
let shopKindNow = '';
const buy = (price, fn) => () => { if (S.money < price) return 'Не хватает денег, шеф'; S.money -= price; sfx('cash'); fn(); updHud(); save(); if (shopKindNow && !chShops.has(shopKindNow)) { chShops.add(shopKindNow); chEvent('shop'); } return 'keep'; };
function openShop(kind, d) {
  shopKindNow = d && d.name || kind;
  if (kind === 'guns') {
    // every gun shop is different: its own owner, stock and prices
    const G = (d && d.gun) || {}, M = G.mult || 1, pr = v => Math.round(v * M / 10) * 10, items = [], again = () => openShop('guns', d);
    for (const [id, W] of Object.entries(WEAPONS)) {
      if (id === 'fist' || !W.price || (G.stock && !G.stock.includes(id))) continue;
      if (!S.weapons[id]) items.push([`${W.icon} ${W.name}`, fmt(pr(W.price)) + ' ₽', buy(pr(W.price), () => { S.weapons[id] = 1; if (W.ammoPack) S.ammo[id] = (S.ammo[id] || 0) + W.ammoPack; S.cur = id; toast(`Купил: <b>${W.name}</b>`, 'good'); again(); })]);
      else if (W.ammoPack) items.push([`${W.icon} Патроны: ${W.name} (+${W.ammoPack})`, fmt(pr(W.ammoPrice)) + ' ₽', buy(pr(W.ammoPrice), () => { S.ammo[id] += W.ammoPack; again(); })]);
    }
    if (!G.stock || G.stock.includes('rpg') || M > 1) items.push(['🦺 Бронежилет', fmt(pr(1500)) + ' ₽', buy(pr(1500), () => { S.armor = 100; updHud(); again(); })]);
    if (M < 1) items.push(['🧢 Камуфляжная кепка', '200 ₽', buy(200, () => { hype(3, 'fan'); toast('🧢 Теперь ты охотник. Чат: «МЕЛСТРОЙ НА УТИНОЙ ОХОТЕ»', 'good', 1800); })]);
    items.push(['Уйти', '', () => { }]);
    showMenu(d && d.gun ? d.name : 'Пушки у Палыча', G.hello || 'Палыч: «Лицензия? Какая лицензия? Ты ж Мелстрой»', items);
  } else if (kind === 'food') {
    showMenu('Шаурма у Ашота', 'Ашот: «Брат, для тебя — с двойным соусом»', [
      ['🌯 Шаурма', '100 ₽', buy(100, () => { S.hp = Math.min(100, S.hp + 40); toast('Ням. +40 HP', 'good', 1200); })],
      ['🌯🌯 Шаурма XXL', '180 ₽', buy(180, () => { S.hp = 100; toast('Ты съел шаурму размером с Гелик. HP полное', 'good', 1600); })],
      ['⚡ «Мелстрой Энерджи»', '80 ₽', buy(80, () => { S.energy = 60; toast('Бежишь быстрее 60 секунд', 'good', 1500); })],
      ['Уйти', '', () => { }]]);
  } else if (['store', 'pharm', 'cafe', 'bar', 'flowers', 'phone', 'pawn', 'barber', 'bakery', 'sushi', 'pet', 'tech'].includes(kind)) {
    const H = (price, hp, msg) => buy(price, () => { S.hp = Math.min(100, S.hp + hp); toast(msg + ` +${hp} HP`, 'good', 1300); updHud(); chEvent('eat'); openShop(kind); });
    const D = (price, t, msg) => buy(price, () => { P.drunkT = (P.drunkT || 0) + t; if (P.drunkT > 20) ach('drunk'); S.hp = Math.min(100, S.hp + 10); hype(t / 6, 'fan'); toast(msg, 'good', 1800); });
    const menus = {
      store: ['Продукты 24', 'Продавщица: «Пакет нужен?»', [['🍞 Батон', '30 ₽', H(30, 15, 'Хрустящий.')], ['🍊 Мандарины', '60 ₽', H(60, 25, 'Пахнет Новым годом.')], ['🥟 Пельмени', '150 ₽', H(150, 50, 'Как у бабушки.')], ['⚡ «Мелстрой Энерджи»', '80 ₽', buy(80, () => { S.energy = 60; toast('Бежишь быстрее 60 секунд', 'good', 1500); })], ['🍾 Шампанское', '300 ₽', D(300, 40, '🍾 Шампанское! Голова кружится')]]],
      pharm: ['Аптека', 'Фармацевт: «Рецепт есть?»', [['🩹 Бинт', '80 ₽', H(80, 25, 'Перевязался.')], ['🧰 Аптечка', '250 ₽', H(250, 60, 'Подлечился.')], ['💊 Витамины', '120 ₽', buy(120, () => { S.energy = 40; toast('Витамины! Бодрость 40 секунд', 'good', 1500); })], ['🦺 Бронежилет «Аптечный»', '1 800 ₽', buy(1800, () => { S.armor = 100; updHud(); toast('Броня 100', 'good'); })]]],
      cafe: ['Кафе «Пельмешка»', 'Официантка: «Вам как обычно?»', [['☕ Чай с лимоном', '40 ₽', H(40, 10, 'Согрелся.')], ['🥟 Пельмени со сметаной', '120 ₽', H(120, 45, 'Объедение.')], ['🍲 Борщ', '150 ₽', H(150, 100, 'Борщ — сила.')]]],
      bar: ['Рюмочная', 'Бармен: «Тебе как всегда, Мелстрой?»', [['🍺 Пиво', '100 ₽', D(100, 35, '🍺 Хорошо пошло')], ['🥃 «Кривозаводская»', '250 ₽', D(250, 80, '🥃 Ух… мир качается')], ['🥂 Тост за стрим', '500 ₽', buy(500, () => { hype(15, 'fan'); chatMsg('ЗА СТРИМ!!! 🥂', 'hot'); P.drunkT = (P.drunkT || 0) + 30; })]]],
      flowers: ['Цветы 24', 'Продавщица: «Для девушки или для мамы?»', [['🌹 Роза', '150 ₽', buy(150, () => { hype(4, 'fan'); toast('🌹 Подарил розу первой встречной. Чат: «ДЖЕНТЛЬМЕН»', 'good', 1800); })], ['💐 Букет', '900 ₽', buy(900, () => { hype(8, 'fan'); S.subs += 60; toast('💐 Букет в кадре: +60 подписчиков', 'good', 1800); })], ['🌷 Охапка тюльпанов', '2 500 ₽', buy(2500, () => { hype(18, 'fan'); S.subs += 300; chatMsg('ТЮЛЬПАНЫ ДЛЯ ЧАТА 🌷🌷🌷', 'hot'); })]]],
      phone: ['Салон связи', 'Консультант: «Вам айфон или тоже айфон?»', [['🔋 Повербанк', '1 500 ₽', buy(1500, () => { streamCd = 0; toast('🔋 Заряд 100% — можно сразу стримить', 'good', 1800); })], ['🎧 Наушники', '3 000 ₽', buy(3000, () => { hype(6, 'fan'); toast('🎧 Звук на стриме стал лучше', 'good', 1500); })], ['📱 Новый айфон', '120 000 ₽', buy(120000, () => { S.subs += 2500; hype(30, 'fan'); chatMsg('АЙФОН ЗА 120К?? ЖИРНО 📱', 'hot'); })]]],
      pawn: ['Ломбард «Золотой»', 'Оценщик: «Цепь — китай, но возьму»', [['💍 Сдать цепь', '+3 000 ₽', () => { if (S.pawnDay === S.day) return toast('Оценщик: «Ты сегодня уже сдавал. Завтра приходи»', 'bad', 1800); S.pawnDay = S.day; S.money += 3000; sfx('cash'); updHud(); save(); toast('💍 +3 000 ₽. Чат: «ПРОДАЛ ЦЕПЬ НА СТРИМЕ»', 'good', 1800); }], ['⌚ Выкупить часы', '15 000 ₽', buy(15000, () => { hype(12, 'fan'); toast('⌚ Часы «почти как настоящие»', 'good', 1600); })]]],
      barber: ['Барбершоп «Борода»', 'Мастер: «Как в прошлый раз — под Мелстроя?»', [['✂️ Стрижка', '800 ₽', buy(800, () => { hype(6, 'fan'); toast('✂️ Свежая стрижка. Чат: «КРАСАВЧИК»', 'good', 1600); })], ['🧔 Борода', '600 ₽', buy(600, () => { hype(4, 'fan'); toast('🧔 Борода как у викинга', 'good', 1500); })]]],
      sushi: ['Суши «Самурай»', 'Повар: «Рыба свежая. Вчерашняя, но свежая»', [['🍣 Ролл «Филадельфия»', '350 ₽', H(350, 45, 'Почти как в Японии.')], ['🍱 Сет «Самурай»', '900 ₽', H(900, 100, 'Наелся как сумоист.')], ['🍵 Зелёный чай', '90 ₽', buy(90, () => { S.energy = 30; toast('🍵 Бодрость 30 секунд', 'good', 1400); })]]],
      pet: ['Зоомагазин «Хвост»', 'Продавщица: «Котика? Попугая? Гуся — нет, гусь сам вас найдёт»', [['🐟 Корм для котов', '150 ₽', buy(150, () => { hype(3, 'fan'); toast('🐈 Покормил уличных котов. Чат растаял', 'good', 1600); })], ['🦜 Попугай Кеша', '5 000 ₽', buy(5000, () => { S.subs += 400; hype(15, 'fan'); chatMsg('КЕША, СКАЖИ «ДОНАТ»!!! 🦜', 'hot'); })], ['🐹 Хомяк «Гелик»', '1 200 ₽', buy(1200, () => { S.subs += 120; toast('🐹 Хомяк Гелик теперь звезда стрима', 'good', 1600); })]]],
      tech: ['Электроника «Мегавольт»', 'Консультант: «Берите с гарантией. Гарантия — моё слово»', [['🎤 Микрофон для стрима', '6 000 ₽', buy(6000, () => { S.subs += 500; hype(12, 'fan'); toast('🎤 Звук как на радио: +500 подписчиков', 'good', 1800); })], ['💡 Кольцевая лампа', '2 500 ₽', buy(2500, () => { S.subs += 180; toast('💡 Картинка на стриме стала красивее', 'good', 1600); })], ['🔋 Батарейки', '100 ₽', buy(100, () => toast('🔋 Зачем? Неважно. Купил', '', 1400))]]],
      bakery: ['Пекарня', 'Пекарь: «Только из печи!»', [['🥐 Пирожок', '40 ₽', H(40, 15, 'С капустой.')], ['🍩 Пончик', '60 ₽', H(60, 20, 'Сладко.')], ['🎂 Торт', '900 ₽', H(900, 100, 'Целый торт в одно лицо.')]]],
    };
    const [t, sub, items] = menus[kind]; items.push(['Уйти', '', () => { }]); showMenu(t, sub, items);
  } else if (kind === 'cars') {
    const list = ['sedan', 'sport', 'gelik', 'gt'].map(t => {
      const T = CARS[t], price = T.price || 60000;
      return [`🚗 ${T.name}`, fmt(price) + ' ₽', buy(price, () => { if (!S.cars.includes(t)) S.cars.push(t); spawnOwned(t, POI.cars.x + POI.cars.nx * 7, POI.cars.z + POI.cars.nz * 7); toast(`<b>${T.name}</b> ждёт у входа!`, 'good'); closeMenu(); })];
    });
    list.push(['Уйти', '', () => { }]);
    showMenu('Мелстрой Моторс', 'Менеджер: «Для вас скидка 0%, вы же богатый»', list);
  } else if (kind === 'clothes') {
    showMenu('Гуччи с рынка', 'Продавщица: «Оригинал, мамой клянусь»', [...OUTFITS.map(o => [(S.outfit === o.id ? '✅ ' : '👕 ') + o.name, o.price ? fmt(o.price) + ' ₽' : 'бесплатно', buy(o.price, () => { S.outfit = o.id; buildPlayerModel(); openShop('clothes'); })]), ['Уйти', '', () => { }]]);
  }
}
function spawnOwned(t, x, z, yaw = 0) { const c = makeCar(t); c.x = x; c.z = z; c.yaw = yaw; c.owned = true; c.y = groundY(x, z); c.brake = 1; cars.push(c); placeCar(c, 0); return c; }
let paused = false, radioOn = true;
// music plays on foot too: quieter on the street, louder in a car, very quiet in cutscenes
let musVol = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) music.pause(); });
function updMusic(dt) {
  const m = SET.music ?? 2;
  let tgt = m === 0 || !playing ? 0 : P.car ? .34 : m === 1 ? 0 : P.inside ? .12 : .17;
  if (CS.on) tgt = Math.min(tgt, .08); if (paused) tgt *= .4; if (P.dead) tgt *= .3;
  musVol += (tgt - musVol) * Math.min(1, dt * 1.5);
  music.volume = clamp(musVol * (SET.vol ?? 1) * 1.4, 0, 1);
  if (tgt > .01 && music.paused && !document.hidden) music.play().catch(() => { });
  if (musVol < .005 && tgt === 0 && !music.paused) music.pause();
}
function settingsItems(back) {
  const qn = { low: 'низкая', med: 'средняя', high: 'высокая', max: 'максимальная' };
  return [
    ['music', '🎵', 'Музыка', SET.music === 0 ? 'выкл' : SET.music === 1 ? 'в машине' : 'везде', () => { SET.music = ((SET.music ?? 2) + 1) % 3; saveSet(); }],
    ['gfx', '🎨', 'Графика', qn[QUAL] + ' · перезапуск', () => { const n = { low: 'med', med: 'high', high: 'max', max: 'low' }[QUAL]; localStorage.setItem('gm2qual', n); if (playing) save(); location.reload(); }],
    ['car', '🚗', 'Руль', SET.carCtrl === 'buttons' ? 'кнопки' : 'джойстик', () => { SET.carCtrl = SET.carCtrl === 'buttons' ? 'joy' : 'buttons'; saveSet(); }],
    ['sens', '🎯', 'Камера', 'чувств. ' + SET.sens.toFixed(2), () => { SET.sens = SET.sens >= 2 ? .5 : +(SET.sens + .25).toFixed(2); saveSet(); }],
    ['vol', '🔊', 'Звук', Math.round(SET.vol * 100) + '%', () => { SET.vol = SET.vol >= 1 ? 0 : +(SET.vol + .2).toFixed(1); saveSet(); }],
    ['lang', '🌐', 'Language', LANGS[LANG], () => { const o = Object.keys(LANGS); if (playing) save(); setLang(o[(o.indexOf(LANG) + 1) % o.length]); }],
  ];
}
const pzEl = $('#pz');
function openPause() {
  if (!playing) return; paused = true; if (document.pointerLockElement) document.exitPointerLock();
  const m = MISSIONS[Math.min(S.story, MISSIONS.length - 1)], done = S.story >= MISSIONS.length;
  const tiles = [
    ['go', '▶', 'ПРОДОЛЖИТЬ', '', () => { closePause(); }],
    ['map', '🗺', 'Карта', 'GPS и метка', () => { closePause(); openBigMap(); }],
    ['ach', '🏆', 'Достижения', `${Object.keys(ACHS).length}/${Object.keys(ACH).length}`, () => { pzEl.style.display = 'none'; showAchievements(() => openPause()); }],
    ['job', '💼', 'Подработка', job2.on || mini.on ? 'идёт' : 'курьер, дворник…', () => { closePause(); jobButton(); }],
    ...settingsItems(),
    ['save', '💾', 'Сохранить', '', () => { save(); toast('Сохранено', 'good'); closePause(); }],
    ['help', '🎮', 'Управление', isMobile ? 'сенсор' : 'клавиатура', () => { toast(isMobile ? 'Пешком: слева джойстик, справа свайп камерой. В машине: стрелки — руль, ГАЗ, ТОРМОЗ, НИТРО, РУЧНИК. Тап по мини-карте — GPS.' : 'WASD — идти, Shift — бег, Пробел — прыжок, E — действие, ЛКМ/ПКМ — огонь/прицел, колесо — оружие, M — карта, G — упасть. В машине Пробел — ручник, Shift — нитро.', '', 6000); }],
  ];
  pzEl.innerHTML = `<div class="pw"><div class="ph"><h3>ПАУЗА</h3>
    <div class="mis"><i>${done ? 'Сюжет пройден' : `Миссия ${S.story + 1} из ${MISSIONS.length}`}</i>${done ? 'С Новым годом, Кривозаводск! 🎆' : m.t}<div class="bar"><u style="width:${Math.round(S.story / MISSIONS.length * 100)}%"></u></div></div>
    <div class="stat"><div class="st"><i>Деньги</i><b>₽ ${fmt(S.money)}</b></div><div class="st"><i>Подписчики</i><b>👥 ${fmt(S.subs)}</b></div><div class="st"><i>Здоровье</i><b>❤ ${Math.round(S.hp)}</b></div><div class="st"><i>Розыск</i><b>${'★'.repeat(S.wanted) || '—'}</b></div></div>
    <div style="color:#fff6;font:600 11px Rubik;margin-top:8px">Grand of Melstroy 2 · v12.1</div></div>
    <div class="tiles">${tiles.map(([k, ic, name, sub], i) => `<button class="t ${k === 'go' ? 'go' : ''}" data-i="${i}"><em>${ic}</em><span>${name}${sub && k !== 'go' ? `<br><small>${sub}</small>` : ''}</span></button>`).join('')}</div></div>`;
  pzEl.style.display = 'block';
  pzEl.querySelectorAll('.t').forEach(b => b.addEventListener('pointerup', e => { e.stopPropagation(); sfx('click'); const t = tiles[+b.dataset.i]; t[4](); if (pzEl.style.display === 'block' && !['go', 'map', 'ach', 'job', 'save'].includes(t[0])) openPause(); }));
}
function closePause() { pzEl.style.display = 'none'; paused = false; }
// title screen: settings + achievements before playing
function titleSettings() { showMenu('⚙ Настройки', '', [...settingsItems().map(([k, ic, name, sub, fn]) => [`${ic} ${name}`, sub, () => { fn(); titleSettings(); return 'keep'; }]), ['Готово', '', () => { }]]); }

/* =================== STREAM CHAT / HYPE / DONATIONS =================== */
const chatEl = $('#chat'), liveEl = $('#live');
const NICKS = ['kirill_2009', 'xX_Vadim_Xx', 'mama_mellstroya', 'Олег из Омска', 'GucciBoy', 'tralalero', 'Санёк', 'pupa_lupa', 'ne_bot', 'krutoy_paren', 'Ника', 'BANAN', 'stalker228', 'boss_of_gym', 'Анька', 'dimon_99', 'chill_guy', 'Батя'];
const CHAT_REACT = {
  kill: ['💀💀💀', 'ЖЕСТЬ', 'он реально это сделал', 'ахахах', 'F', 'ну всё, бан', 'это контент'],
  crash: ['АХАХА ТАЧКА', 'права купил?', 'водитель от бога', '💥', 'страховка плачет'],
  boom: ['БАБАХ 💥', '💥💥💥', 'ЭТО КИНО', 'майкл бэй гордится'],
  wanted: ['копы!!!', 'беги брат', '🚓🚓🚓', 'щас повяжут'],
  evade: ['ОТОРВАЛСЯ', 'гений', '🔥🔥🔥'],
  stunt: ['ЛЕТИТ!!!', 'каскадёр', '🛫', 'гравитация в шоке', 'это было красиво'],
  prop: ['разнёс всё', 'бедная урна', '😂'],
  steal: ['угнал красиво', 'это не угон, это тест-драйв'],
  fan: ['наш слоняра 😂', 'фоткайтесь!', 'он добрый'],
  hit: ['АХАХ СБИЛ', 'ну зачем', '🤣'],
  heli: ['ВЕРТОЛЁТ ВСЁ', 'легенда'], taxi: ['таксист года', 'чаевые где?'],
};
const CHAT_IDLE = ['Мелстрой, привет из Омска', 'когда розыгрыш?', 'го в казик', 'спой «Кривые гуси»', 'а где Гелик?', 'лайк если смотришь с телефона', 'кто тут с 2019?', 'донатил бы, но мама не даёт', 'сделай сальто на машине', 'угони автобус', 'покажи особняк', 'зайди к Ашоту'];
let hypeV = 0, donateT = 25, idleChatT = 5;
function chatMsg(text, cls = '', nick) {
  if (!chatEl) return; const el = document.createElement('div'); el.className = 'cm ' + cls; el.innerHTML = `<b style="color:hsl(${Math.random() * 360},80%,65%)">${nick || pick(NICKS)}</b> ${text}`; chatEl.appendChild(el);
  while (chatEl.children.length > 5) chatEl.firstChild.remove(); setTimeout(() => el.classList.add('old'), 9000);
}
function hype(v, kind) { hypeV = clamp(hypeV + v, 0, 100); if (kind && CHAT_REACT[kind] && Math.random() < .55) chatMsg(pick(CHAT_REACT[kind])); }
function updStream(dt) {
  hypeV = Math.max(0, hypeV - dt * .9);
  idleChatT -= dt; if (idleChatT <= 0) { idleChatT = rand(5, 11); chatMsg(pick(CHAT_IDLE)); }
  donateT -= dt * (1 + hypeV / 30);
  if (donateT <= 0) {
    donateT = rand(30, 55);
    const amt = Math.round(rand(50, 180) * (1 + hypeV / 20) / 10) * 10;
    S.money += amt; S.stats.donates += amt; S.subs += Math.round(amt / 20); sfx('donate');
    const msg = pick(['за контент', 'на шаурму', 'сделай ещё так', 'передай привет маме', 'это тебе на бензин', 'на новый Гелик', 'ты лучший', 'спой!!!']);
    chatMsg(`💸 <span class="don">донат ${fmt(amt)} ₽</span>: ${msg}`, 'donate');
    updHud();
  }
  if (liveEl) liveEl.innerHTML = `<i></i>LIVE · ${fmt(S.subs + Math.round(hypeV * 37))} 👁 <span style="width:${hypeV}%"></span>`;
}
function stuntLand(t) { if (t < .6) return; const v = Math.round(t * 120 / 10) * 10; S.money += v; toast(`🛫 Трюк! ${t.toFixed(1)} с в воздухе <b>+${v} ₽</b>`, 'good', 2000); hype(t * 6, 'stunt'); sfx('cash'); updHud(); }

/* =================== TAXI JOB =================== */
const job = { on: false, stage: 0, pax: null, dest: null, t: 0, marker: null };
function jobButton() {
  if (job2.on) { endJob2('Подработка закончена'); return; }
  if (mini.on) { mini.on = false; toast(`🚐 Смена окончена · пассажиров: ${mini.carried}`, '', 1800); if (storyObj) setObj(...storyObj); else setObj(''); return; }
  if (!P.car || P.car.type !== 'taxi') { showMenu('Подработка', 'Как в старые добрые — до стримов', [['🛵 Курьер', 'забрать заказ и отвезти', () => startCourier()], ['🚐 Маршрутчик', 'на Газели, Буханке или автобусе', () => startMinibus()], ['🧹 Дворник', 'собрать мусор во дворах', () => startJanitor()], ['🚕 Таксист', 'сядь в такси и нажми РАБОТА', () => { }], ['Отмена', '', () => { }]]); return; }
  if (job.on) { endJob('Смена закончена'); return; }
  job.on = true; job.stage = 0; nextPax(); toast('🚕 Подработка в такси! Забери пассажира', '', 2200);
}
function nextPax() {
  for (let k = 0; k < 40; k++) { const n = NAV[irand(0, NAV.length - 1)], d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 60 || d > 180) continue; const p = spawnChar('ped', n.x, n.z, { keep: true }); p.state = 'taxi'; p.yaw = 0; job.pax = p; job.stage = 1; job.t = 60 + d / 8; bubble(p, '🚕 Такси!', 9999, 'tag', 2.5); return; }
}
function endJob(msg) { job.on = false; if (job.pax && !job.pax.removed) job.pax.keep = false; job.pax = null; job.stage = 0; if (msg) toast(msg, '', 1800); setObjTaxi(); }
function setObjTaxi() { if (!RT.run) setObj(job.on ? (job.stage === 1 ? `🚕 Забери пассажира · ${Math.ceil(job.t)} с` : `🚕 Отвези пассажира · ${Math.ceil(job.t)} с`) : '', job.on ? (job.stage === 1 ? job.pax?.x : job.dest?.x) : undefined, job.on ? (job.stage === 1 ? job.pax?.z : job.dest?.z) : undefined); }
function updJob(dt) {
  $('#bJob').style.display = (P.car ? P.car.type === 'taxi' : !P.inside) && !CS.on ? 'flex' : 'none';
  if (!job.on) return;
  if (!P.car || P.car.type !== 'taxi') { endJob('Ты бросил такси — смена окончена'); return; }
  job.t -= dt; if (job.t <= 0) { endJob('⏰ Пассажир не дождался'); return; }
  if (job.stage === 1) {
    const p = job.pax; if (!p || p.dead || p.removed) { nextPax(); return; }
    p.h.anim.mode = 'idle'; p.state = 'taxi';
    if (Math.hypot(p.x - P.x, p.z - P.z) < 9 && speedOf(P.car) < 3) { removeChar(p); job.pax = null; job.stage = 2; let dn; for (let k = 0; k < 60; k++) { const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d > 150 && d < 380) { dn = n; break; } } job.dest = dn || NAV[0]; job.dist = Math.hypot(job.dest.x - P.x, job.dest.z - P.z); job.t = 25 + job.dist / 9; toast(pick(['«В центр, и побыстрее!»', '«Ой, а вы Мелстрой? Можно автограф?»', '«Только не как в прошлый раз…»', '«Шеф, гони!»']), '', 2400); sfx('door'); }
  } else if (job.stage === 2) {
    if (Math.hypot(job.dest.x - P.x, job.dest.z - P.z) < 9 && speedOf(P.car) < 3) { const pay = Math.round(40 + job.dist * 1.1 + job.t * 3); S.money += pay; S.stats.taxi++; sfx('cash'); toast(`🚕 Доставлен! <b>+${fmt(pay)} ₽</b>`, 'good'); hype(3, 'taxi'); updHud(); job.stage = 0; nextPax(); }
  }
  setObjTaxi();
}

/* =================== PICKUPS =================== */
const pickups = [];
const PK = { hp: ['❤️', 0xff5252], armor: ['🦺', 0x29b6f6], cash: ['💰', 0x66bb6a], ammo: ['🔫', 0xffca28], bat: ['🏏', 0xa1887f] };
const pkTex = {}; for (const k in PK) pkTex[k] = canvasTex(64, 64, (g) => { g.font = '48px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(PK[k][0], 32, 36); }, false);
function initPickups() {
  const spots = pickupSpots.slice().sort(() => Math.random() - .5).slice(0, 34);
  spots.forEach(([x, z], i) => { const t = gangZone(x, z) ? pick(['ammo', 'bat', 'hp']) : pick(['hp', 'hp', 'armor', 'cash', 'cash', 'ammo']); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pkTex[t], depthWrite: false })); s.scale.setScalar(1.1); s.position.set(x, 1.1, z); scene.add(s); pickups.push({ t, x, z, s, cd: 0 }); });
}
function updPickups(dt) {
  for (const p of pickups) {
    if (p.cd > 0) { p.cd -= dt; p.s.visible = false; continue; }
    const d = Math.abs(p.x - P.x) + Math.abs(p.z - P.z); p.s.visible = d < 90 && !P.inside && !CS.on; if (!p.s.visible) continue;
    p.s.position.y = groundY(p.x, p.z) + 1 + Math.sin(GT.t * 3 + p.x) * .15;
    if (d < 1.8 && !P.car) {
      if (p.t === 'hp') { if (S.hp >= 100) continue; S.hp = Math.min(100, S.hp + 45); toast('❤️ +45 HP', 'good', 1100); }
      if (p.t === 'armor') { if (S.armor >= 100) continue; S.armor = Math.min(100, S.armor + 50); toast('🦺 Броня +50', 'good', 1100); }
      if (p.t === 'cash') { const v = irand(80, 350); S.money += v; toast(`💰 +${v} ₽`, 'good', 1100); }
      if (p.t === 'ammo') { if (!S.weapons.pistol) { S.weapons.pistol = 1; S.ammo.pistol += 24; toast('🔫 Нашёл пистолет!', 'good', 1500); } else { const w = S.cur !== 'fist' && S.cur !== 'bat' && S.cur !== 'rpg' ? S.cur : 'pistol'; S.ammo[w] += Math.ceil(WEAPONS[w].ammoPack / 2); toast(`🔫 Патроны +${Math.ceil(WEAPONS[w].ammoPack / 2)}`, 'good', 1100); } }
      if (p.t === 'bat') { if (S.weapons.bat) continue; S.weapons.bat = 1; S.cur = 'bat'; toast('🏏 Подобрал биту', 'good', 1300); }
      sfx('pickup'); p.cd = 90; updHud();
    }
  }
}
