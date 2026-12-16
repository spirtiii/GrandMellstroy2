/* =================== v11.1: 3D HOUSES, MORE LIFE, 60 FPS ===================
   Balconies (open and glazed), AC units and satellite dishes stick out of the facades, lined up with
   the windows painted in the textures. All of it is three instanced draw calls.
   Country NPCs: fishermen and hockey kids on the lake, villagers, a gas station attendant, hikers at the sign. */
// window grid of the plain facades: first window centre (m), spacing (m), balcony width
const WINGRID = { 1: [2.63, 5.33, 3.0], 3: [1.97, 4, 2.6], 5: [1.97, 4, 2.6] };
const PANEL = [0, 2, 4, 7, 8]; // photo panel houses: only AC units and dishes
function balconyTex(glazed) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  if (glazed) {
    g.fillStyle = '#e9e6df'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#8fa9b8'; for (let i = 0; i < 4; i++) g.fillRect(6 + i * 30.5, 8, 26, 64);       // glass
    g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 4; i++) g.fillRect(8 + i * 30.5, 10, 6, 60);
    g.fillStyle = '#cfcac0'; g.fillRect(0, 76, 128, 52); g.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 0; x < 128; x += 8) g.fillRect(x, 78, 3, 50);
  } else {
    g.fillStyle = '#d9d5cc'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,.16)'; for (let x = 0; x < 128; x += 9) g.fillRect(x, 0, 4, 128);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 128, 7);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// one geometry per balcony type, outward = +z, wall at z = 0, floor at y = 0
function balconyGeo(W, glazed) {
  const B = new GeoBatch(), D = 1.15, t = .07;
  B.box(-W / 2, W / 2, -.16, 0, 0, D);                                        // slab
  const top = glazed ? 2.55 : 1.05;
  B.boxSides(-W / 2, W / 2, 0, top, D - t, D, W, top);                        // front
  B.boxSides(-W / 2, -W / 2 + t, 0, top, 0, D, D * 2.2, top); B.boxSides(W / 2 - t, W / 2, 0, top, 0, D, D * 2.2, top); // sides
  if (glazed) B.top(-W / 2, W / 2, top, 0, D);                                // little roof
  const m = B.mesh(new THREE.MeshBasicMaterial(), false); const g = m.geometry; return g;
}
const DETAIL = { balc: 0, glazed: 0, ac: 0, dish: 0 };
function initHouseDetail() {
  const cap = { low: 700, med: 2000, high: 3200, max: 4200 }[QUAL] || 2000;
  const open = [], glz = [], acs = [], dishes = [];
  const R = (a, b) => a + wHash(open.length * 7.1 + glz.length * 3.3 + acs.length, a * 13 + b) * (b - a);
  let seed = 0; const rnd = () => wHash(seed++, 77.7);
  for (const b of BLDS) {
    const grid = WINGRID[b.pal], panel = PANEL.includes(b.pal); if (!grid && !panel) continue;
    const sides = [ // [u0 corner x, z, dir x, dir z, normal x, normal z, length]
      [b.x0, b.z1, 1, 0, 0, 1, b.x1 - b.x0], [b.x1, b.z0, -1, 0, 0, -1, b.x1 - b.x0],
      [b.x1, b.z1, 0, -1, 1, 0, b.z1 - b.z0], [b.x0, b.z0, 0, 1, -1, 0, b.z1 - b.z0]];
    const floors = Math.floor((b.h - 2.5) / 3.5);
    for (const [cx, cz, dx, dz, nx, nz, L] of sides) {
      const first = grid ? grid[0] : 2, step = grid ? grid[1] : 4;
      for (let u = first; u < L - 1.2; u += step) {
        if (u < 1.6) continue; const wx = cx + dx * u, wz = cz + dz * u;
        if (doors.some(d => Math.hypot(d.x - wx - nx * .9, d.z - wz - nz * .9) < 2.2)) continue;
        if (grid && rnd() < (b.pal === 3 || b.pal === 5 ? .42 : .34)) { // a stack of balconies up this column
          const glazed = rnd() < .55, tint = new THREE.Color().setHSL(rnd() < .6 ? .1 : rnd(), rnd() * .25, .78 + rnd() * .18);
          for (let k = b.shop ? 2 : 1; k <= floors; k++) { if (rnd() > .88) continue; const y = 3.5 * k - .05;
            (glazed ? glz : open).push({ x: wx, z: wz, y, nx, nz, W: grid[2], col: rnd() < .25 ? new THREE.Color().setHSL(rnd(), .2, .8) : tint }); }
        }
        for (let k = b.shop ? 2 : 1; k <= floors; k++) if (rnd() < .07) acs.push({ x: wx + dz * .0 - dx * (grid ? grid[2] / 2 + .6 : 1.2), z: wz - dz * (grid ? grid[2] / 2 + .6 : 1.2), y: 3.5 * k + .3, nx, nz });
      }
    }
    if (rnd() < .35) { const x = lerp(b.x0 + 2, b.x1 - 2, rnd()), z = lerp(b.z0 + 2, b.z1 - 2, rnd()); dishes.push({ x, z, y: b.h + .8, nx: rnd() - .5, nz: -1 }); }
  }
  const sh = (a, n) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(wHash(i, 5.5) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } a.length = Math.min(a.length, n); return a; };
  const nG = Math.round(cap * .5); sh(glz, nG); sh(open, cap - glz.length); sh(acs, Math.round(cap * .3));
  const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Y = V3(0, 1, 0), one = V3(1, 1, 1);
  const inst = (geo, mat, list, castShadow) => {
    if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { Qn.setFromAxisAngle(Y, Math.atan2(o.nx, o.nz)); M.compose(V3(o.x, o.y, o.z), Qn, one); im.setMatrixAt(i, M); if (o.col) im.setColorAt(i, o.col); });
    im.computeBoundingSphere(); im.castShadow = castShadow; im.receiveShadow = !!Q.shadow; city.add(im); return im; };
  // balconies of two widths share a geometry per type: scale by width
  const bal = (list, glazed) => { for (const W of [2.6, 3.0]) { const l = list.filter(o => o.W === W); inst(balconyGeo(W, glazed), new THREE.MeshLambertMaterial({ map: balconyTex(glazed) }), l, !!Q.shadow && !isMobile); } };
  bal(open, false); bal(glz, true);
  const acGeo = new THREE.BoxGeometry(.85, .55, .38); acGeo.translate(0, 0, .19);
  inst(acGeo, new THREE.MeshLambertMaterial({ color: 0xe8e8e8 }), acs, false);
  const dGeo = new THREE.CylinderGeometry(.55, .45, .08, 12); dGeo.rotateX(Math.PI / 2.6); const pole = new THREE.CylinderGeometry(.04, .04, .8, 4); pole.translate(0, -.45, 0);
  inst(dGeo, new THREE.MeshLambertMaterial({ color: 0xd0d0d0 }), dishes, false); inst(pole, new THREE.MeshLambertMaterial({ color: 0x555555 }), dishes, false);
  Object.assign(DETAIL, { balc: open.length, glazed: glz.length, ac: acs.length, dish: dishes.length });
}
// ---------- country life ----------
const ZONES = [];
function initZones() {
  const L = LAKE, ice = (r) => { const a = rand(0, 6.28), d = rand(0, r); return [L.x + Math.cos(a) * d, L.z + Math.sin(a) * d]; };
  ZONES.push({ name: 'fish', x: L.x, z: L.z, n: 5, at: () => ice(LAKE.r * .8), look: { hat: 'ushanka', coat: true, shirt: 0x4e5b31 } });
  ZONES.push({ name: 'hockey', x: L.x - 40, z: L.z + 20, n: 6, at: () => [L.x - 40 + rand(-12, 12), L.z + 20 + rand(-7, 7)], look: { kid: true, hat: 'beanie' } });
  ZONES.push({ name: 'village', x: VILLAGE.x, z: VILLAGE.z, n: 7, at: () => { const r = WROADS.find(r => r.name === 'Мелстроевка'), p = r.pts[irand(Math.floor(r.pts.length * .55), r.pts.length - 1)]; return [p.x + rand(-4, 4), p.z + rand(-4, 4)]; }, look: { hat: pick(['ushanka', 'none']), coat: true } });
  ZONES.push({ name: 'gas', x: GAS.x, z: GAS.z, n: 2, at: () => [GAS.x + rand(-5, 5), GAS.z + rand(-2, 2)], look: { shirt: 0xd32f2f, cap: 0xd32f2f } });
  ZONES.push({ name: 'hike', x: 0, z: -800, n: 4, at: () => [rand(-90, 90), -790 + rand(-6, 6)], look: { backpack: 0x5d4037, hat: 'beanie' } });
  ZONES.push({ name: 'beach', x: -250, z: coastZ(-250) - 40, n: 4, at: () => [-250 + rand(-60, 60), coastZ(-250) - rand(30, 55)], look: { coat: true } });
}
const ZLINES = {
  fish: ['Клюёт!', 'Тише, рыбу распугаешь', 'Третий час сижу…', 'Окунь! Не, коряга'],
  hockey: ['ПАС! ПАС!', 'ГООООЛ!', 'Мелстрой, вставай на ворота!', 'Офсайд!'],
  village: ['Городские понаехали…', 'Мелстрой, а ты к нам надолго?', 'Корову не видел?', 'Дрова сами себя не наколют'],
  gas: ['Девяносто пятый? Полный бак?', 'Шаурма вчерашняя, но вкусная', 'Карта или наличные?'],
  hike: ['Сфоткай меня с буквами!', 'Вот это вид…', 'Еле залез', 'Тут лучший закат'],
  beach: ['Холодно, но красиво', 'Кто в январе на пляж ходит?', 'Моржи вон купаются'],
};
let zoneT = 0;
function updZones(dt) {
  if ((zoneT -= dt) > 0 || P.inside || CS.on) return; zoneT = 1;
  for (const z of ZONES) {
    if (Math.hypot(z.x - P.x, z.z - P.z) > (z.R || 170)) continue;
    const have = chars.filter(c => c.zone === z && !c.dead).length;
    if (have < Math.round(z.n * crowdK)) { const [x, zz] = z.at(); if (Math.hypot(x - P.x, zz - P.z) < 25) continue;
      const c = spawnChar('ped', x, zz, { noRole: true, ...z.look, look: { ...z.look } }); c.zone = z; c.role = 'zone'; c.zp = [x, zz]; c.zT = rand(1, 6); c.walkSp = z.name === 'hockey' ? 3.2 : 1.2; }
  }
}
function zoneThink(c, dt, dP) {
  const z = c.zone, nm = z.name; c.zT -= dt;
  if (dP < 6 && !c.zSaid && Math.random() < dt * .7) { c.zSaid = true; bubble(c, pick(ZLINES[nm]), 2.2); }
  if (nm === 'fish') { if (c.zT < 0) { c.zT = rand(8, 20); if (dP < 20 && Math.random() < .4) bubble(c, pick(ZLINES.fish), 2); } c.yaw = Math.atan2(LAKE.x - c.x, LAKE.z - c.z) + 1; return 'sit'; }
  if (nm === 'gas') return c.zT % 9 < 3 ? 'smoke' : 'idle';
  if (nm === 'hike') return c.zT % 8 < 4 ? 'film' : 'idle';
  // wanderers: hockey kids chase each other, villagers and beach walkers stroll
  if (c.zT < 0) { const [x, zz] = z.at(); c.zp = [x, zz]; c.zT = nm === 'hockey' ? rand(1, 3) : rand(6, 16); }
  const dx = c.zp[0] - c.x, dz = c.zp[1] - c.z; if (Math.hypot(dx, dz) > .8) { moveChar(c, dx, dz, c.walkSp, dt); return 'idle'; }
  if (nm === 'hockey') return Math.random() < .5 ? 'cheer' : 'idle';
  return c.zT % 5 < 2 ? 'talk' : 'idle';
}
{ const _rt = roleThink; roleThink = function (c, dt, dP) { return c.zone ? zoneThink(c, dt, dP) : _rt(c, dt, dP); }; }
// ---------- crowd density follows the frame rate ----------
var crowdK = 1;
// ---------- GTA-style region titles ----------
let regT = 0, regName = '';
function regionAt(x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) < SKIRT) return 'Кривозаводск';
  { const D = districtAt(x, z); if (D) return D.name; }
  if (lakeD(x, z) < 1.5) return 'Озеро Ледяное';
  if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 210) return 'Мелстроевка';
  if (Math.hypot(x - GAS.x, z - GAS.z) < 60) return 'АЗС «МЕЛ-ОЙЛ»';
  if (z > coastZ(x) - 150) return 'Пляж «Морозный»';
  if (z < -640) return 'Гора Мелстрой';
  return 'Пригород';
}
function updRegion(dt) {
  if ((regT -= dt) > 0 || P.inside || CS.on || !playing) return; regT = 1;
  const r = regionAt(P.x, P.z); if (r !== regName) { if (regName) areaTitle(r); regName = r; }
}
