/* =================== v10: BIG CITY — signs atlas, street plates, roof signs, skyline =================== */
// every sign in the city lives in one canvas atlas and one merged mesh (one draw call)
const DECOR = [
  ['ПРОДУКТЫ', '#2e7d32', '#fff'], ['ОПТИКА', '#0277bd', '#fff'], ['ЦВЕТЫ', '#c2185b', '#fff'], ['РЕМОНТ ОБУВИ', '#5d4037', '#ffe0b2'],
  ['КЛЮЧИ • ЗАМКИ', '#37474f', '#ffeb3b'], ['ФОТО НА ДОКУМЕНТЫ', '#fff', '#c62828'], ['ЗООМАГАЗИН', '#ff8f00', '#fff'], ['СТРОЙМАТЕРИАЛЫ', '#455a64', '#fff'],
  ['ПАРИКМАХЕРСКАЯ', '#6a1b9a', '#fff'], ['СУШИ • РОЛЛЫ', '#212121', '#ff5252'], ['ХОЗТОВАРЫ', '#f9a825', '#212121'], ['КАНЦТОВАРЫ', '#1565c0', '#fff'],
  ['ШАВЕРМА 24', '#ffeb3b', '#b71c1c'], ['МЯСО • КОЛБАСЫ', '#b71c1c', '#fff'], ['СТОЛОВАЯ №5', '#fff3e0', '#4e342e'], ['РЕМОНТ ТЕЛЕФОНОВ', '#00838f', '#fff'],
  ['ДЕТСКИЙ МИР', '#ffca28', '#d81b60'], ['СЕКОНД-ХЕНД', '#7cb342', '#fff'], ['МЕБЕЛЬ', '#6d4c41', '#fff'], ['ЧАЙ • КОФЕ', '#3e2723', '#ffcc80'],
  ['БЫТОВАЯ ХИМИЯ', '#039be5', '#fff'], ['ИГРОВОЙ КЛУБ', '#311b92', '#00e5ff'], ['ТАТУ САЛОН', '#000', '#e53935'], ['ПЕЧАТЬ • КСЕРОКС', '#eceff1', '#263238'],
  ['ПИВО РАЗЛИВНОЕ', '#ff6f00', '#fff'], ['ДОНЕРНАЯ', '#d84315', '#fff'], ['ОВОЩИ • ФРУКТЫ', '#558b2f', '#fffde7'], ['ЮВЕЛИРКА', '#1a237e', '#ffd54f'],
];
const ROOFS = [['МЕЛСТРОЙ БАНК', '#0d47a1', '#ffd54f'], ['КРИВОЗАВОДСК', '#b71c1c', '#fff'], (window.PG_BUILD ? ['КИНО «СНЕГ»', '#000', '#ff1744'] : ['КАЗИНО «ВУЛКАН»?', '#000', '#ff1744']), ['ГЕЛИК — ЭТО МЕЧТА', '#212121', '#ffeb3b'],
  ['СЛАВА ТРУДУ', '#c62828', '#ffeb3b'], ['ДОНАТЬ МЕЛСТРОЮ', '#4a148c', '#fff'], ['ТЦ «ГАЛАКТИКА»', '#00695c', '#fff'], ['МЕЛСТРОЙ ТВ', '#e65100', '#fff']];
const STREETS_X = ['ул. Ленина', 'ул. Мелстроя', 'ул. Гагарина', 'ул. Мира', 'ул. Заводская', 'ул. Садовая', 'ул. Донатная', 'ул. Шаурмичная', 'ул. Кирова'];
const STREETS_Z = ['пр. Стримеров', 'ул. Советская', 'ул. Пушкина', 'ул. Лесная', 'ул. Гоши', 'ул. Рулетки', 'ул. Космонавтов', 'ул. Пельменная', 'ул. Северная'];
const ATL = { cols: 4, rows: 20, cells: [], idx: {} };
function atlasCell(key) { return ATL.idx[key]; }
function buildSignAtlas() {
  const S2 = QUAL === 'low' || isMobile ? .5 : 1, W = 2048 * S2, H = 128 * ATL.rows * S2, cw = W / ATL.cols, ch = H / ATL.rows;
  const list = [];
  SHOPK.forEach((k, i) => list.push(['shop' + i, k.sign, k.bg, k.fg, 'sign']));
  DECOR.forEach((k, i) => list.push(['dec' + i, k[0], k[1], k[2], 'sign']));
  ROOFS.forEach((k, i) => list.push(['roof' + i, k[0], k[1], k[2], 'roof']));
  STREETS_X.forEach((n, i) => list.push(['sx' + i, n, '#1e4fa3', '#fff', 'plate']));
  STREETS_Z.forEach((n, i) => list.push(['sz' + i, n, '#1e4fa3', '#fff', 'plate']));
  const tex = canvasTex(W, H, g => {
    list.forEach(([key, text, bg, fg, kind], i) => {
      const c = i % ATL.cols, r = Math.floor(i / ATL.cols), x = c * cw, y = r * ch;
      g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
      if (kind === 'roof') { g.fillStyle = '#111'; g.fillRect(x, y, cw, ch); }
      else { const gr = g.createLinearGradient(0, y, 0, y + ch); gr.addColorStop(0, bg); gr.addColorStop(1, sgShade(bg, -.18)); g.fillStyle = gr; g.fillRect(x, y, cw, ch); }
      g.strokeStyle = kind === 'plate' ? '#fff' : sgShade(bg, -.35); g.lineWidth = 6 * S2; g.strokeRect(x + 5 * S2, y + 5 * S2, cw - 10 * S2, ch - 10 * S2);
      let fs = (kind === 'plate' ? 64 : 76) * S2; g.font = `900 ${fs}px Russo, Rubik, sans-serif`;
      while (g.measureText(text).width > cw - 40 * S2 && fs > 14) { fs -= 3; g.font = `900 ${fs}px Russo, Rubik, sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (kind === 'roof') { g.shadowColor = fg; g.shadowBlur = 18 * S2; }
      g.fillStyle = fg; g.fillText(text, x + cw / 2, y + ch / 2 + 3 * S2);
      g.restore();
      ATL.idx[key] = [c / ATL.cols + .002, 1 - (r + 1) / ATL.rows + .002, (c + 1) / ATL.cols - .002, 1 - r / ATL.rows - .002];
    });
  }, false);
  tex.anisotropy = isMobile ? 4 : 8; tex.generateMipmaps = true;
  return tex;
}
function sgShade(hex, k) { const c = new THREE.Color(hex); return '#' + (k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color(1, 1, 1), k)).getHexString(); }
// a quad facing normal (nx,nz) centred at (x,y,z)
function signQuad(B, key, x, y, z, nx, nz, w, h, flip = false) {
  const uv = atlasCell(key); if (!uv) return;
  const rx = nz * w / 2, rz = -nx * w / 2, hh = h / 2;
  const [u0, v0, u1, v1] = uv, U = flip ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  B.quad([x - rx, y - hh, z - rz], [x + rx, y - hh, z + rz], [x + rx, y + hh, z + rz], [x - rx, y + hh, z - rz], [nx, 0, nz], U);
}
function sideFrame(L, sd) {
  const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
  if (sd === 'N') return { x: cx, z: L.z0, nx: 0, nz: -1, len: L.x1 - L.x0 };
  if (sd === 'S') return { x: cx, z: L.z1, nx: 0, nz: 1, len: L.x1 - L.x0 };
  if (sd === 'W') return { x: L.x0, z: cz, nx: -1, nz: 0, len: L.z1 - L.z0 };
  return { x: L.x1, z: cz, nx: 1, nz: 0, len: L.z1 - L.z0 };
}
const citySigns = { mesh: null, mat: null, count: 0 };
function initCitySigns() {
  const tex = buildSignAtlas(), B = new GeoBatch(), frame = new GeoBatch(); let n = 0;
  const mat = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .05 });
  nightListeners.push(v => setEmis(mat, .05 + v * .85));
  for (const F of SHOPFAC) {
    for (const sd of F.sides) {
      const f = sideFrame(F, sd), rx = f.nz, rz = -f.nx, ds = F.doors.filter(d => d.nx === f.nx && d.nz === f.nz);
      // shop door signs
      for (const d of ds) { signQuad(B, 'shop' + d.sign, d.x - d.nx * .74, 4.3, d.z - d.nz * .74, f.nx, f.nz, 7, 1.75); n++; }
      // decorative signs along the rest of the shop floor
      const seg = 8.5, k = Math.floor((f.len - 3) / seg);
      for (let i = 0; i < k; i++) {
        const t = -f.len / 2 + 1.5 + seg * (i + .5), x = f.x + rx * t, z = f.z + rz * t;
        if (ds.some(d => Math.hypot(d.x - x - f.nx * .9, d.z - z - f.nz * .9) < 6.2)) continue;
        if (Math.random() < .2) continue;
        const di = irand(0, DECOR.length - 1);
        signQuad(B, 'dec' + di, x + f.nx * .1, 4.15, z + f.nz * .1, f.nx, f.nz, rand(5, 6.8), 1.35); n++;
        // sometimes a blade sign sticking out of the wall above
        if (Math.random() < .3) {
          const bx = x + f.nx * 1.05 + rx * 3, bz = z + f.nz * 1.05 + rz * 3, k2 = 'dec' + irand(0, DECOR.length - 1);
          signQuad(B, k2, bx, 5.6, bz, rx, rz, 1.8, .45); signQuad(B, k2, bx, 5.6, bz, -rx, -rz, 1.8, .45); n += 2;
          const ax = x + rx * 3, az = z + rz * 3, ax1 = ax + f.nx * 1.95, az1 = az + f.nz * 1.95;
          frame.box(Math.min(ax, ax1) - .03, Math.max(ax, ax1) + .03, 5.86, 5.92, Math.min(az, az1) - .03, Math.max(az, az1) + .03);
        }
      }
    }
  }
  // street name plates on block corners + big roof signs on tall buildings
  let roofN = 0;
  for (const L of LOTS) {
    for (const sd of L.sides) {
      const f = sideFrame(L, sd), rx = f.nz, rz = -f.nx;
      const road = sd === 'N' ? L.bz : sd === 'S' ? L.bz + 1 : sd === 'W' ? L.bx : L.bx + 1;
      const key = (sd === 'N' || sd === 'S' ? 'sx' : 'sz') + Math.min(road, 8);
      const t = f.len / 2 - 1.2, x = f.x + rx * t + f.nx * .06, z = f.z + rz * t + f.nz * .06;
      signQuad(B, key, x, 3.1, z, f.nx, f.nz, 1.9, .48); n++;
    }
    if (L.h >= 28 && !L.sp && roofN < 14 && Math.random() < .45) {
      const sd = pick(L.sides), f = sideFrame(L, sd), w = Math.min(f.len - 4, 18), key = 'roof' + irand(0, ROOFS.length - 1), y = L.h + 2.6;
      const x = f.x - f.nx * 1.2, z = f.z - f.nz * 1.2;
      signQuad(B, key, x, y, z, f.nx, f.nz, w, w / 4); signQuad(B, key, x - f.nx * .05, y, z - f.nz * .05, -f.nx, -f.nz, w, w / 4); n += 2; roofN++;
      const rx = f.nz, rz = -f.nx;
      for (const s of [-.4, 0, .4]) { const px = x + rx * w * s, pz = z + rz * w * s; frame.box(px - .08, px + .08, L.h, y - w / 8, pz - .08, pz + .08); }
    }
  }
  const m = B.mesh(mat, false); m.castShadow = false; m.receiveShadow = false; city.add(m);
  city.add(frame.mesh(new THREE.MeshLambertMaterial({ color: 0x37474f })));
  citySigns.mesh = m; citySigns.mat = mat; citySigns.count = n;
}

/* ---------- distant skyline: the city goes on beyond the map ---------- */
const skyline = { g: null };
function initSkyline() {
  const B = new GeoBatch(), T = new GeoBatch(), cols = [];
  const ring = (r0, r1, n, hmin, hmax, shade) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rand(-.02, .02), r = rand(r0, r1), w = rand(24, 55), d = rand(14, 28), h = rand(hmin, hmax);
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, v0 = B.p.length / 3;
      B.boxSides(x0, x1, 0, h, z0, z1, 16, 14); B.top(x0, x1, h, z0, z1);
      for (let k = v0; k < B.p.length / 3; k++) cols.push(shade, shade, shade);
      if (Math.random() < .25) { const cx = x + rand(-5, 5), cz = z + rand(-5, 5); const k0 = B.p.length / 3; B.box(cx - 1.2, cx + 1.2, h, h + rand(4, 9), cz - 1.2, cz + 1.2); for (let k = k0; k < B.p.length / 3; k++) cols.push(shade, shade, shade); }
    }
  };
  ring(620, 680, 60, 30, 85, .74);
  ring(710, 790, 48, 50, 135, .86);
  // power-plant chimneys and a TV tower: landmarks on the horizon
  const tall = (x, z, r, h, s) => { const k0 = B.p.length / 3; B.box(x - r, x + r, 0, h, z - r, z + r); for (let k = k0; k < B.p.length / 3; k++) cols.push(s, s, s); };
  tall(690, -170, 5, 150, .8); tall(705, -140, 5, 150, .8); tall(-500, 470, 4, 220, .8); tall(-500, 470, 12, 16, .8);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(B.idx);
  const sil = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const win = new THREE.MeshBasicMaterial({ map: TX('facade2_e.jpg', 1, true), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const ms = new THREE.Mesh(g, sil), mw = new THREE.Mesh(g, win); ms.renderOrder = -5; mw.renderOrder = -4;
  ms.frustumCulled = mw.frustumCulled = false; ms.matrixAutoUpdate = mw.matrixAutoUpdate = false;
  // red aviation lights on the tall ones
  const red = new THREE.MeshBasicMaterial({ color: 0xff2020, fog: false });
  for (const [x, z, h] of [[690, -170, 151], [705, -140, 151], [-500, 470, 221]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(2, 6, 4), red); l.position.set(x, h, z); scene.add(l); }
  scene.add(ms, mw); skyline.g = [ms, mw];
  // silhouette = fog colour slightly darker; windows light up at night
  nightListeners.push(n => { sil.color.copy(scene.fog.color).multiplyScalar(.92); win.opacity = Math.min(1, n * 1.2) * .9; ms.visible = mw.visible = !P.inside; });
  sky.renderOrder = -10; camera.far = 1300; camera.updateProjectionMatrix();
}

/* ---------- v10.3: roundabouts with a monument to the Gelik ---------- */
function initRoundabouts() {
  const gold = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: .9, roughness: .28 }) : new THREE.MeshLambertMaterial({ color: 0xd4af37 });
  const geo = carGeos('gelik').body, snowMat = new THREE.MeshLambertMaterial({ color: 0xf4f8ff });
  for (const [i, j] of ROUNDS) {
    const cx = roadPos(i), cz = roadPos(j), g = new THREE.Group(); g.position.set(cx, 0, cz);
    const curb = new THREE.Mesh(new THREE.CylinderGeometry(ROUND_ISLAND, ROUND_ISLAND + .1, .3, 32), concreteMat); curb.position.y = .15; curb.receiveShadow = true; g.add(curb);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(ROUND_ISLAND - .2, ROUND_ISLAND - .2, .1, 32), snowMat); top.position.y = .32; g.add(top);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 3.4), concreteMat); ped.position.y = 1.05; ped.castShadow = true; g.add(ped);
    const car = new THREE.Mesh(geo, gold); car.position.y = 1.8; car.rotation.y = Math.PI / 4 + i; car.scale.setScalar(.78); car.castShadow = true; g.add(car);
    const ring = new THREE.Mesh(new THREE.RingGeometry(ROUND_ISLAND + .5, ROUND_ISLAND + .7, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf0f0f0, transparent: true, opacity: .55, depthWrite: false })); ring.position.y = .022; g.add(ring);
    city.add(g);
    addBox(cx - 2.3, cx + 2.3, cz - 2.3, cz + 2.3, 3.2);
  }
}
