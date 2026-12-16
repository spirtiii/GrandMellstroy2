
/* =================== HUMANS: instanced rig + procedural animation + verlet ragdoll =================== */
const humans = [];
const BODY_CAP = 3400, HEAD_CAP = 190;
const fabricN = Q.pbr ? TX('concrete_n.jpg', 1) : null;
// v10.4: limbs and torso are rounded (cube pushed towards a sphere), smooth normals — no more Roblox boxes
function roundedUnitBox(seg, kxz, ky) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, y = p.getY(i) * 2, z = p.getZ(i) * 2;
    const sx = x * Math.sqrt(Math.max(0, 1 - y * y / 2 - z * z / 2 + y * y * z * z / 3)), sy = y * Math.sqrt(Math.max(0, 1 - z * z / 2 - x * x / 2 + z * z * x * x / 3)), sz = z * Math.sqrt(Math.max(0, 1 - x * x / 2 - y * y / 2 + x * x * y * y / 3));
    const X = lerp(x, sx, kxz) / 2, Y = lerp(y, sy, ky) / 2, Z = lerp(z, sz, kxz) / 2; p.setXYZ(i, X, Y, Z);
    const l = Math.hypot(X, Y * (1 - ky * .5), Z) || 1; n.setXYZ(i, lerp(n.getX(i), X / l, .75), lerp(n.getY(i), Y / l, .5), lerp(n.getZ(i), Z / l, .75));
  }
  return g;
}
const bodyGeo = roundedUnitBox(3, .62, .3);
const bodyMesh = new THREE.InstancedMesh(bodyGeo, Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, normalMap: fabricN, normalScale: new THREE.Vector2(.3, .3) }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), BODY_CAP);
// clothing pattern atlas: 4x4 grayscale tiles, chosen per instance (aTile)
const clothTex = TX('cloth.webp'); clothTex.wrapS = clothTex.wrapT = THREE.ClampToEdgeWrapping;
const aTileArr = new Float32Array(BODY_CAP); bodyGeo.setAttribute('aTile', new THREE.InstancedBufferAttribute(aTileArr, 1));
bodyMesh.material.onBeforeCompile = (sh) => {
  sh.uniforms.uCloth = { value: clothTex };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTile; varying vec2 vCUv;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float t = aTile; vec2 cu = clamp(uv, .02, .98); vCUv = vec2((cu.x + mod(t, 4.)) * .25, 1. - (floor(t / 4.) + 1. - cu.y) * .25); }');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCloth; varying vec2 vCUv;')
    .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(uCloth, vCUv).r * 2.;');
};
bodyMesh.material.customProgramCacheKey = () => 'cloth';
const faceTex = canvasTex(128, 128, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  const sh = g.createLinearGradient(0, 0, 128, 0); sh.addColorStop(0, 'rgba(0,0,0,.12)'); sh.addColorStop(.25, 'rgba(0,0,0,0)'); sh.addColorStop(.75, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(120,60,40,.18)'; g.beginPath(); g.ellipse(30, 78, 12, 8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(98, 78, 12, 8, 0, 0, 7); g.fill();
  for (const x of [38, 90]) { g.fillStyle = '#fbfbfb'; g.beginPath(); g.ellipse(x, 52, 13, 8, 0, 0, 7); g.fill(); g.fillStyle = '#4a3020'; g.beginPath(); g.arc(x + 1, 52, 6.5, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x + 1, 52, 3.2, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x + 2, 48, 2.5, 2.5); g.strokeStyle = 'rgba(60,30,20,.6)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, 52, 13, 8, 0, Math.PI, 0); g.stroke(); }
  g.fillStyle = '#3a2416'; g.save(); g.translate(38, 37); g.rotate(-.08); g.fillRect(-15, -3, 30, 6); g.restore(); g.save(); g.translate(90, 37); g.rotate(.08); g.fillRect(-15, -3, 30, 6); g.restore();
  g.fillStyle = 'rgba(140,80,60,.35)'; g.beginPath(); g.moveTo(64, 56); g.lineTo(57, 82); g.lineTo(71, 82); g.fill();
  g.fillStyle = 'rgba(90,40,30,.45)'; g.fillRect(56, 82, 16, 3);
  g.fillStyle = '#9b4a3f'; g.beginPath(); g.moveTo(46, 98); g.quadraticCurveTo(64, 108, 82, 98); g.quadraticCurveTo(64, 102, 46, 98); g.fill();
  g.fillStyle = 'rgba(70,40,30,.12)'; g.fillRect(40, 105, 48, 18);
}, false);
const HM = Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
const faceAtlas = TX('faces.webp', 1, true); faceAtlas.wrapS = faceAtlas.wrapT = THREE.ClampToEdgeWrapping;
const headMats = [0, 1, 2, 3, 4, 5].map(i => i === 4 ? new HM(Q.pbr ? { map: faceAtlas, roughness: .6 } : { map: faceAtlas }) : new HM(Q.pbr ? { color: 0xffffff, roughness: .6 } : { color: 0xffffff }));
const headGeo = roundedUnitBox(4, .45, .4);
const aFaceArr = new Float32Array(HEAD_CAP); headGeo.setAttribute('aFace', new THREE.InstancedBufferAttribute(aFaceArr, 1));
headMats[4].onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFace;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x + mod(aFace, 4.)) * .25, (uv.y + 2. - floor(aFace / 4.)) / 3.);');
};
headMats[4].customProgramCacheKey = () => 'faceatlas';
const headMesh = new THREE.InstancedMesh(headGeo, headMats, HEAD_CAP);
for (const m of [bodyMesh, headMesh]) { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; m.setColorAt(0, new THREE.Color()); scene.add(m); }

const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xf5d0b0];
const SHIRTS = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0xff7043, 0x546e7a, 0xf5f5f5, 0x212121, 0x00acc1, 0xec407a, 0x795548, 0x9ccc65];
const PANTS = [0x263238, 0x1a237e, 0x4e342e, 0x37474f, 0x212121, 0x5d4037, 0x3949ab];
const HAIRS = [0x3e2723, 0x212121, 0x795548, 0xfdd835, 0x5d4037, 0xbdbdbd, 0xbf360c];
const SHOES = [0x212121, 0xf5f5f5, 0x4e342e, 0x263238];

// clothing tiles: 0 cotton 1 knit 2 denim 3 puffer 4 plaid 5 stripes 6 track 7 jacket 8 hoodie 9 leather 10 fur 11 hair 12 shoe 13 skin 14 police 15 camo
const TOPS = [0, 1, 1, 4, 5, 7, 8, 8, 3, 9];
function makeHuman(o = {}) {
  const R = !!o.rand;
  const fem = o.female ?? (R && Math.random() < .45);
  const build = o.build ?? (R ? pick(['n', 'n', 'n', 'fat', 'thin', 'tall']) : 'n');
  const hairStyle = o.hairStyle ?? (fem ? pick(['long', 'long', 'pony', 'bob']) : R ? pick(['short', 'short', 'short', 'bald', 'mohawk', 'curly']) : 'short');
  const top = o.top ?? (o.cap !== undefined && o.shoe === 0x111111 && !o.vest ? 14 : o.vest ? 15 : o.stripes ? 6 : R ? pick(TOPS) : 0);
  const bottom = o.bottom ?? (o.stripes ? 6 : top === 14 ? 0 : R ? pick([2, 2, 2, 0, 6]) : 2);
  const face = o.face ?? (fem ? pick([2, 6]) : o.beard || o.mustache ? 0 : R ? pick([0, 0, 1, 1, 3, 4, 5, 7, 9, 10, 11]) : 0);
  if (R && fem && o.shirt === undefined) o.shirt = pick([0xec407a, 0xf48fb1, 0xce93d8, 0xfff59d, 0x80deea, 0xa1887f, 0xf5f5f5, 0x212121, 0xff7043, 0x9575cd]);
  if (R && o.hair === undefined && Math.random() < .25) o.hair = pick([0xd84315, 0xfff176, 0x8d6e63, 0x5d4037, 0x212121]);
  const col = { skin: o.skin ?? pick(SKINS), shirt: o.shirt ?? pick(SHIRTS), pants: o.pants ?? pick(PANTS), hair: o.hair ?? pick(HAIRS), shoe: o.shoe ?? pick(SHOES), cap: o.cap, stripe: o.stripes, sleeve: o.sleeve ?? o.shirt };
  if (col.sleeve === undefined) col.sleeve = col.shirt;
  const root = new THREE.Object3D();
  const B = {};
  const bone = (name, parent, x, y, z) => { const b = new THREE.Object3D(); b.position.set(x, y, z); (parent || root).add(b); B[name] = b; return b; };
  bone('hips', null, 0, .98, 0); bone('spine', B.hips, 0, .1, 0); bone('neck', B.spine, 0, .52, 0); bone('head', B.neck, 0, .06, 0);
  bone('shL', B.spine, -.28, .46, 0); bone('elL', B.shL, 0, -.31, 0); bone('shR', B.spine, .28, .46, 0); bone('elR', B.shR, 0, -.31, 0);
  bone('thL', B.hips, -.11, -.04, 0); bone('knL', B.thL, 0, -.45, 0); bone('thR', B.hips, .11, -.04, 0); bone('knR', B.thR, 0, -.45, 0);
  const parts = [];
  const TILE = { hairF: 11, chain: 0, chainP: 0, pelvis: bottom, chest: top, coatT: 3, coat: 3, th: bottom, sh: bottom, ua: top === 14 ? 0 : top, fa: top === 14 ? 0 : top, shoe: 12, hair: 11, hairB: 11, hairL: 11, hairS: 11, pony: 11, cap: 0, sbag: 9, guitar: 9, gneck: 9, hat: 1, pom: 10, flapL: 10, flapR: 10, hatF: 10, scarf: 5, neck: 13, hand: 13, beard: 10, must: 10, vest: 15, skirt: 4, apron: 0 };
  const part = (name, b, size, off, c, seg, head = false, rot = null) => { const m = new THREE.Matrix4().compose(V3(...off), rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)) : new THREE.Quaternion(), V3(...size)); parts.push({ name, b: B[b], m, c: new THREE.Color(c), size, off, seg, head, tile: head ? face : (TILE[name] ?? TILE[name.replace(/[LR]$/, '')] ?? 0) }); };
  const bw = build === 'fat' ? 1.22 : build === 'thin' ? .86 : 1, bd = build === 'fat' ? 1.4 : build === 'thin' ? .9 : 1, fw = fem ? .88 : 1;
  part('pelvis', 'hips', [.36 * bw * (fem ? 1.06 : 1), .22, .22 * bd], [0, 0, 0], col.pants, 'pelvis');
  part('chest', 'spine', [.46 * bw * fw, .52, .25 * bd], [0, .26, bd > 1 ? .02 : 0], col.shirt, 'chest');
  part('neck', 'neck', [.12, .1, .12], [0, 0, 0], col.skin, 'neck');
  part('head', 'head', [.3, .32, .3], [0, .16, .01], col.skin, 'head', true);
  if (o.chain) { part('chain', 'spine', [.13, .018, .03], [-.07, .43, .132 * bd], 0xd4af37, 'chest', false, [0, 0, -.5]); part('chain', 'spine', [.13, .018, .03], [.07, .43, .132 * bd], 0xd4af37, 'chest', false, [0, 0, .5]); part('chainP', 'spine', [.035, .05, .025], [0, .39, .135 * bd], 0xd4af37, 'chest'); }
  if (hairStyle === 'quiff') part('hairF', 'head', [.3, .09, .14], [0, .37, .08], col.hair, 'hair');
  if (hairStyle !== 'bald') {
    if (hairStyle === 'mohawk') part('hair', 'head', [.08, .16, .3], [0, .36, -.01], col.hair, 'hair');
    else part('hair', 'head', [.32, hairStyle === 'curly' ? .16 : .1, .32], [0, hairStyle === 'curly' ? .35 : .33, -.01], col.hair, 'hair');
    if (hairStyle !== 'mohawk') part('hairB', 'head', [.32, .18, .06], [0, .22, -.14], col.hair, 'hairB');
    if (hairStyle === 'long') { part('hairL', 'head', [.34, .44, .1], [0, .06, -.14], col.hair, 'hairB'); part('hairSL', 'head', [.04, .26, .2], [-.165, .18, -.03], col.hair, 'hairB'); part('hairSR', 'head', [.04, .26, .2], [.165, .18, -.03], col.hair, 'hairB'); }
    if (hairStyle === 'bob') { part('hairSL', 'head', [.05, .24, .3], [-.17, .17, -.02], col.hair, 'hairB'); part('hairSR', 'head', [.05, .24, .3], [.17, .17, -.02], col.hair, 'hairB'); part('hairL', 'head', [.34, .26, .08], [0, .14, -.15], col.hair, 'hairB'); }
    if (hairStyle === 'pony') { part('pony', 'head', [.1, .3, .1], [0, .12, -.2], col.hair, 'hairB'); }
  }
  for (const s of ['L', 'R']) {
    const x = s === 'L' ? -1 : 1;
    part('ua' + s, 'sh' + s, [.14, .32, .15], [0, -.15, 0], col.sleeve, 'ua' + s);
    part('fa' + s, 'el' + s, [.12, .29, .13], [0, -.14, 0], col.sleeve, 'fa' + s);
    part('hand' + s, 'el' + s, [.1, .11, .11], [0, -.33, 0], col.skin, 'hand' + s);
    part('th' + s, 'th' + s, [.17 * (bw > 1 ? 1.15 : bw), .45, .19 * (bd > 1 ? 1.15 : 1)], [0, -.22, 0], col.pants, 'th' + s);
    part('sh' + s, 'kn' + s, [.15, .43, .16], [0, -.21, 0], col.pants, 'sh' + s);
    part('shoe' + s, 'kn' + s, [.16, .1, .28], [0, -.46, .05], col.shoe, 'shoe' + s);
    if (col.stripe) part('st' + s, 'sh' + s, [.02, .31, .08], [x * .075, -.15, 0], col.stripe, 'ua' + s);
  }
  if (col.stripe) { part('zip', 'spine', [.05, .5, .02], [0, .26, .13], col.stripe, 'chest'); part('collar', 'spine', [.4, .06, .26], [0, .53, 0], col.stripe, 'chest'); }
  if (col.cap) { part('cap', 'head', [.34, .1, .34], [0, .36, 0], col.cap, 'hair'); part('visor', 'head', [.3, .03, .16], [0, .32, .22], col.cap, 'hair'); }
  if (fem && R && Math.random() < .35) { part('skirt', 'hips', [.44, .34, .3], [0, -.14, 0], col.pants, 'pelvis'); for (const pt of parts) if (pt.name.startsWith('th') || pt.name.startsWith('sh') && !pt.name.startsWith('sho')) { pt.c.setHex(pick([0x212121, 0x3e2723, col.skin])); pt.tile = 13; } }
  if (o.kid) o.scale = .62;
  else if (build === 'tall') o.scale = o.scale ?? 1.08; else if (fem && R) o.scale = o.scale ?? .95;
  if (o.vest) part('vest', 'spine', [.5, .4, .29], [0, .3, 0], o.vest, 'chest');
  // ---- winter clothes & story costumes ----
  const W = o.winter ?? (o.cap === undefined && !o.santa && !o.stripes && !o.vest);
  const hat = o.hat ?? (W ? pick(['ushanka', 'beanie', 'beanie', 'none', 'hood']) : 'none');
  if (hat === 'ushanka') { const hc = pick([0x5d4037, 0x3e2723, 0x212121, 0x795548]); part('hat', 'head', [.36, .14, .36], [0, .37, 0], hc, 'hair'); part('flapL', 'head', [.06, .2, .26], [-.19, .2, 0], hc, 'hairB'); part('flapR', 'head', [.06, .2, .26], [.19, .2, 0], hc, 'hairB'); part('hatF', 'head', [.36, .1, .06], [0, .36, .17], hc, 'hair'); }
  if (hat === 'beanie') { const hc = pick([0xd32f2f, 0x1565c0, 0xfbc02d, 0x2e7d32, 0x6a1b9a, 0xf5f5f5, 0x212121]); part('hat', 'head', [.34, .16, .34], [0, .36, 0], hc, 'hair'); part('pom', 'head', [.12, .12, .12], [0, .48, 0], 0xf5f5f5, 'hair'); }
  if (hat === 'hood') part('hat', 'head', [.38, .3, .3], [0, .26, -.07], col.shirt, 'hair');
  if (o.scarf ?? (W && Math.random() < .55)) part('scarf', 'neck', [.3, .12, .28], [0, -.02, 0], o.scarfCol ?? pick([0xc62828, 0x283593, 0xf9a825, 0x00695c, 0x6d4c41]), 'neck');
  if (o.coat ?? (W && Math.random() < .6)) { const cc = new THREE.Color(col.shirt).multiplyScalar(.85).getHex(); part('coat', 'hips', [.4, .5, .27], [0, -.12, 0], cc, 'pelvis'); part('coatT', 'spine', [.5, .5, .29], [0, .26, 0], cc, 'chest'); }
  if (o.beard) { part('beard', 'head', [.3, .26, .1], [0, .02, .14], o.beard, 'head'); part('must', 'head', [.2, .05, .06], [0, .1, .17], o.beard, 'head'); }
  if (o.mustache) part('must', 'head', [.18, .05, .05], [0, .1, .16], o.mustache, 'head');
  if (o.glasses) { part('glass', 'head', [.3, .06, .03], [0, .19, .16], 0x111111, 'head'); }
  if (o.santa) { part('hat', 'head', [.34, .14, .34], [0, .37, 0], 0xc62828, 'hair'); part('hatT', 'head', [.22, .14, .22], [.05, .5, -.04], 0xc62828, 'hair'); part('pom', 'head', [.1, .1, .1], [.1, .6, -.06], 0xffffff, 'hair'); part('trim', 'head', [.37, .06, .37], [0, .3, 0], 0xffffff, 'hair'); part('belt', 'hips', [.4, .06, .26], [0, .1, 0], 0x212121, 'pelvis'); part('coat', 'hips', [.42, .5, .28], [0, -.12, 0], 0xc62828, 'pelvis'); }
  if (o.bandage) { part('band', 'head', [.32, .08, .32], [0, .24, 0], 0xffffff, 'hair'); part('band2', 'head', [.08, .2, .02], [.06, .16, .16], 0xffffff, 'head'); }
  if (o.apron) part('apron', 'spine', [.4, .6, .02], [0, .12, .14], 0xfafafa, 'chest');
  if (o.shovel) { part('shaft', 'elR', [.04, .04, 1.3], [0, -.33, .3], 0x8d6e63, 'handR'); part('blade', 'elR', [.32, .03, .36], [0, -.33, .98], 0xff6d00, 'handR'); }
  if (o.bag) part('bag', 'spine', [.5, .6, .4], [0, .35, -.32], 0xc62828, 'chest');
  if (o.guitar) { part('guitar', 'spine', [.36, .44, .1], [.04, .12, .2], 0x8d5524, 'chest'); part('gneck', 'spine', [.07, .07, .5], [-.16, .32, .32], 0x3e2723, 'chest'); }
  if (o.backpack) part('bag', 'spine', [.46, .5, .36], [0, .32, -.3], o.backpack, 'chest');
  part('sbag', 'elL', [.26, .3, .1], [0, -.5, 0], o.sbagCol ?? pick([0xfafafa, 0xc62828, 0x1565c0, 0xffb300]), 'handL');
  part('cig', 'elR', [.025, .025, .1], [0, -.38, .08], 0xfafafa, 'handR');
  // weapons: modelled along the forearm (-y = towards the fingers), +z = up when the arm points forward
  //   in hand (_H) on the forearm / chest, holstered (_B) on the hip or the back
  const wp = (w, hand, name, b, size, off, c, rot) => { part(name, b, size, off, c, hand ? 'handR' : (b === 'hips' ? 'pelvis' : 'chest'), false, rot); const pt = parts[parts.length - 1]; pt.w = w; pt.wHand = hand; pt.tile = 9; };
  const GM = 0x1e1e1e, WD = 0x6d4c41, OL = 0x4e5a3a;
  wp('pistol', 1, 'gP1', 'elR', [.05, .24, .08], [0, -.44, .04], GM); wp('pistol', 1, 'gP2', 'elR', [.045, .07, .14], [0, -.35, -.04], GM);
  wp('pistol', 0, 'gP3', 'hips', [.06, .2, .1], [.25, -.1, .03], 0x3e2723);
  wp('uzi', 1, 'gU1', 'elR', [.06, .28, .11], [0, -.45, .04], GM); wp('uzi', 1, 'gU2', 'elR', [.04, .05, .2], [0, -.38, -.1], 0x111111); wp('uzi', 1, 'gU3', 'elR', [.03, .1, .03], [0, -.62, .06], 0x111111);
  wp('uzi', 0, 'gU4', 'hips', [.07, .28, .12], [.26, -.12, .03], GM);
  wp('shotgun', 1, 'gS1', 'elR', [.055, .85, .06], [0, -.62, .05], GM); wp('shotgun', 1, 'gS2', 'elR', [.065, .3, .12], [0, -.24, .0], WD); wp('shotgun', 1, 'gS3', 'elR', [.07, .14, .07], [0, -.75, -.01], WD);
  wp('shotgun', 0, 'gS4', 'spine', [.06, .95, .07], [0, .32, -.2], GM, [0, 0, .75]); wp('shotgun', 0, 'gS5', 'spine', [.07, .3, .1], [-.2, .1, -.2], WD, [0, 0, .75]);
  wp('rpg', 1, 'gR1', 'spine', [.14, .14, 1.15], [.2, .5, .12], OL); wp('rpg', 1, 'gR2', 'spine', [.2, .2, .32], [.2, .5, .78], OL); wp('rpg', 1, 'gR3', 'spine', [.05, .16, .05], [.2, .37, .25], 0x222222);
  wp('rpg', 0, 'gR4', 'spine', [.13, 1.05, .13], [.02, .35, -.22], OL, [0, 0, -.6]); wp('rpg', 0, 'gR5', 'spine', [.19, .28, .19], [-.25, .72, -.22], OL, [0, 0, -.6]);
  wp('bat', 1, 'gB1', 'elR', [.06, .78, .06], [0, -.68, 0], 0xa1887f); wp('bat', 1, 'gB2', 'elR', [.085, .3, .085], [0, -.95, 0], 0x8d6e63);
  wp('saw', 1, 'gS1', 'elR', [.13, .2, .32], [0, -.42, .08], 0xff6f00); wp('saw', 1, 'gS2', 'elR', [.03, .1, .75], [0, -.42, .58], 0xb0bec5); wp('saw', 0, 'gS3', 'spine', [.13, .2, .5], [0, .3, -.22], 0xff6f00);
  wp('bat', 0, 'gB3', 'spine', [.07, .85, .07], [0, .3, -.19], 0x8d6e63, [0, 0, -.85]);
  wp('knife', 1, 'gK1', 'elR', [.025, .2, .05], [0, -.5, .05], 0xcfd8dc); wp('knife', 1, 'gK2', 'elR', [.035, .1, .045], [0, -.38, .03], 0x3e2723);
  wp('revolver', 1, 'gV1', 'elR', [.05, .28, .07], [0, -.46, .05], 0x5f6368); wp('revolver', 1, 'gV2', 'elR', [.08, .08, .08], [0, -.36, .03], 0x3c4043); wp('revolver', 1, 'gV3', 'elR', [.045, .08, .13], [0, -.32, -.04], 0x6d4c41);
  wp('revolver', 0, 'gV4', 'hips', [.06, .22, .1], [.25, -.1, .03], 0x3e2723);
  wp('ak', 1, 'gA1', 'elR', [.06, .95, .08], [0, -.6, .06], GM); wp('ak', 1, 'gA2', 'elR', [.07, .28, .13], [0, -.22, 0], WD); wp('ak', 1, 'gA3', 'elR', [.05, .1, .16], [0, -.55, .14], 0x111111, [.35, 0, 0]); wp('ak', 1, 'gA4', 'elR', [.065, .22, .07], [0, -.82, .03], WD);
  wp('ak', 0, 'gA5', 'spine', [.06, .95, .08], [0, .32, -.2], GM, [0, 0, .7]); wp('ak', 0, 'gA6', 'spine', [.07, .28, .12], [-.22, .12, -.2], WD, [0, 0, .7]);
  wp('sniper', 1, 'gN1', 'elR', [.05, 1.25, .07], [0, -.75, .05], 0x263238); wp('sniper', 1, 'gN2', 'elR', [.07, .32, .13], [0, -.24, 0], 0x4e342e); wp('sniper', 1, 'gN3', 'elR', [.06, .3, .06], [0, -.5, .14], 0x111111);
  wp('sniper', 0, 'gN4', 'spine', [.05, 1.2, .07], [0, .35, -.2], 0x263238, [0, 0, -.7]);
  wp('grenade', 1, 'gG1', 'elR', [.09, .11, .09], [0, -.44, .05], 0x4e5a3a);
  wp('molotov', 1, 'gM1', 'elR', [.08, .2, .08], [0, -.48, .05], 0x2e7d32); wp('molotov', 1, 'gM2', 'elR', [.04, .08, .04], [0, -.62, .05], 0xfff3e0);
  part('phone', 'elR', [.06, .14, .02], [.02, -.38, .06], 0x111111, 'handR');
  const h = { seed: Math.random() * 100, fem, build, root, B, parts, col, anim: { mode: 'idle', speed: 0, ph: Math.random() * 6, t: 0, aim: 0, punch: 0, weapon: null, flinch: 0 }, rd: null, visible: true, wpn: null, wDrawn: false, phoneOn: false, scale: o.scale || 1, carMat: null };
  root.scale.setScalar(h.scale);
  humans.push(h); return h;
}
function removeHuman(h) { const i = humans.indexOf(h); if (i >= 0) humans.splice(i, 1); }

/* ---------- procedural animation ---------- */
const WDRAW = { pistol: .2, uzi: .24, shotgun: .4, rpg: .55, bat: .24, knife: .15, revolver: .22, ak: .35, sniper: .5 };
const RECOIL_DECAY = { pistol: 7, uzi: 16, shotgun: 3.2, rpg: 2.4, revolver: 4.5, ak: 12, sniper: 2.2 };
// pose = { bone: [x, y, z] } ; values blended onto the walk animation
const RP_BACK = { shR: [-2.85, 0, -.35], elR: [-1.25, 0, 0], spine: [0, .2, 0], head: [0, -.15, 0] };
const RP_HIP = { shR: [.2, 0, -.2], elR: [-.35, 0, 0], spine: [0, .1, 0] };
// arm folded behind the back, weapon in the hand at the lower back
const BEHIND = { // found by a search over joint angles: hand at the lower back, elbow out behind
  pistol: { shR: [.8, -1.2, 0], elR: [-1.2, 0, 0] }, uzi: { shR: [.8, -1.2, 0], elR: [-1.2, 0, 0] },
  shotgun: { shR: [.8, -.8, -.2], elR: [-1, 0, 0] }, bat: { shR: [.8, -.8, -.2], elR: [-1, 0, 0] },
  knife: { shR: [.8, -1.2, 0], elR: [-1.2, 0, 0] }, revolver: { shR: [.8, -1.2, 0], elR: [-1.2, 0, 0] }, ak: { shR: [.8, -.8, -.2], elR: [-1, 0, 0] }, sniper: { shR: [.8, -.8, -.2], elR: [-1, 0, 0] }, grenade: { shR: [.8, -1.2, 0], elR: [-1.2, 0, 0] }, molotov: { shR: [.8, -1.2, 0], elR: [-1.2, 0, 0] },
};
const CARRY = {
  pistol: { shR: [-.35, 0, -.1], elR: [-.55, 0, 0] },
  uzi: { shR: [-.45, -.3, -.12], elR: [-.7, 0, 0] },
  shotgun: { shR: [-.55, 0, -.2], elR: [-.65, 0, 0], shL: [-.75, 0, .55], elL: [-.95, 0, 0], spine: [0, -.15, 0] },
  rpg: { shR: [-1.15, 0, -.25], elR: [-1.7, 0, 0], shL: [-.9, 0, .35], elL: [-.9, 0, 0] },
  bat: { shR: [-.9, 0, -.45], elR: [-2.3, 0, 0] },
  knife: { shR: [-.4, 0, -.15], elR: [-1.1, 0, 0] }, revolver: { shR: [-.35, 0, -.1], elR: [-.55, 0, 0] },
  ak: { shR: [-.55, 0, -.2], elR: [-.65, 0, 0], shL: [-.75, 0, .55], elL: [-.95, 0, 0], spine: [0, -.15, 0] }, sniper: { shR: [-.55, 0, -.2], elR: [-.65, 0, 0], shL: [-.75, 0, .55], elL: [-.95, 0, 0] },
};
function aimPose(w, p) {
  if (w === 'pistol') return { shR: [-Math.PI / 2 - p, -.25, 0], elR: [0, 0, 0], shL: [-1.2 - p, 0, .55], elL: [-.55, 0, 0], spine: [0, -.15, 0] };
  if (w === 'uzi') return { shR: [-Math.PI / 2 - p, -1.25, -.1], elR: [0, 0, 0], shL: [.1, 0, .45], elL: [-1.6, 0, 0], spine: [0, -.1, 0] };
  if (w === 'shotgun') return { shR: [-Math.PI / 2 - p + .15, 0, -.2], elR: [-.25, 0, 0], shL: [-1.4 - p, 0, .62], elL: [-.35, 0, 0], spine: [0, -.35, 0], head: [0, .3, 0] };
  if (w === 'revolver') return aimPose('pistol', p);
  if (w === 'ak' || w === 'sniper') return aimPose('shotgun', p);
  if (w === 'rpg') return { shR: [-1.2, 0, -.25], elR: [-1.65, 0, 0], shL: [-1.35 - p, 0, .45], elL: [-.55, 0, 0], spine: [-p * .8, -.3, 0], head: [0, .25, 0] };
  return CARRY[w] || {};
}
function applyPose(B, pose, t) { for (const k in pose) { const r = B[k].rotation, v = pose[k]; r.x = lerp(r.x, v[0], t); r.y = lerp(r.y, v[1], t); r.z = lerp(r.z, v[2], t); } }
function animate(h, dt) {
  const a = h.anim, B = h.B; a.t += dt;
  const sp = a.speed; a.ph += dt * (sp < .1 ? 0 : 2.4 + sp * .9);
  for (const k in B) B[k].rotation.set(0, 0, 0);
  B.hips.position.y = .98;
  const run = clamp((sp - 2.5) / 4, 0, 1), walk = clamp(sp / 2, 0, 1);
  const ph = a.ph, s = Math.sin(ph), c = Math.cos(ph);
  const mode = a.mode;
  if (mode === 'sit') {
    B.thL.rotation.x = B.thR.rotation.x = -1.45; B.knL.rotation.x = B.knR.rotation.x = 1.4; B.hips.position.y = .55;
    B.shL.rotation.x = B.shR.rotation.x = -1.15; B.elL.rotation.x = B.elR.rotation.x = -.35; B.shL.rotation.z = -.15; B.shR.rotation.z = .15;
    B.spine.rotation.x = -.08; if (a.steer) { B.shL.rotation.x -= a.steer * .2; B.shR.rotation.x += a.steer * .2; B.head.rotation.y = -a.steer * .2; }
    if (a.aim > 0) { B.shR.rotation.x = -Math.PI / 2; B.shR.rotation.z = -.3; B.elR.rotation.x = 0; B.spine.rotation.y = -.3; }
  } else if (mode === 'cower') {
    B.hips.position.y = .5; B.thL.rotation.x = B.thR.rotation.x = -1.6; B.knL.rotation.x = B.knR.rotation.x = 2.2; B.spine.rotation.x = .5;
    B.shL.rotation.x = B.shR.rotation.x = -2.6; B.elL.rotation.x = B.elR.rotation.x = -2.1; B.shL.rotation.z = -.5; B.shR.rotation.z = .5; B.head.rotation.x = .4;
    B.hips.position.y += Math.sin(a.t * 30) * .01;
  } else if (mode === 'getup') {
    const k = clamp(a.t / .7, 0, 1);
    B.hips.position.y = lerp(.45, .98, k); B.thL.rotation.x = B.thR.rotation.x = lerp(-1.5, 0, k); B.knL.rotation.x = B.knR.rotation.x = lerp(2, 0, k); B.spine.rotation.x = lerp(.8, 0, k);
    B.shL.rotation.x = B.shR.rotation.x = lerp(-.5, 0, k);
  } else if (mode === 'air') {
    B.thL.rotation.x = -.7; B.thR.rotation.x = -.15; B.knL.rotation.x = 1.1; B.knR.rotation.x = .5; B.shL.rotation.z = -1; B.shR.rotation.z = 1; B.shL.rotation.x = B.shR.rotation.x = -.5; B.elL.rotation.x = B.elR.rotation.x = -.6;
  } else {
    // locomotion
    const A = lerp(.45, .85, run) * walk;
    B.thL.rotation.x = -s * A; B.thR.rotation.x = s * A;
    B.knL.rotation.x = walk * (lerp(.15, .35, run) + Math.max(0, Math.sin(ph + 1.9)) * lerp(.5, 1.4, run));
    B.knR.rotation.x = walk * (lerp(.15, .35, run) + Math.max(0, Math.sin(ph + 1.9 + Math.PI)) * lerp(.5, 1.4, run));
    B.shL.rotation.x = s * A * .9; B.shR.rotation.x = -s * A * .9;
    B.elL.rotation.x = B.elR.rotation.x = -lerp(.15, 1.4, run) * walk - .1;
    B.spine.rotation.x = run * .22; B.spine.rotation.y = s * .12 * walk;
    B.hips.position.y = .98 - walk * .02 + Math.abs(c) * .06 * walk - run * .05;
    B.shL.rotation.z = -.06; B.shR.rotation.z = .06;
    if (sp < .1) { const br = Math.sin(a.t * 2.2); B.spine.rotation.x = br * .015; B.shL.rotation.z = -.08 - br * .01; B.shR.rotation.z = .08 + br * .01; B.head.rotation.y = Math.sin(a.t * .5) * .25; }
    if (mode === 'panic') { B.shL.rotation.x = -2.7 + s * .3; B.shR.rotation.x = -2.7 - s * .3; B.elL.rotation.x = B.elR.rotation.x = -.7; B.shL.rotation.z = -.3; B.shR.rotation.z = .3; }
    if (mode === 'phone') { B.shR.rotation.x = -.5; B.shR.rotation.z = .35; B.elR.rotation.x = -2.5; B.head.rotation.y = .3; B.head.rotation.z = .15; }
  }
  // emotes (story / ambient)
  const et = a.t, es = Math.sin(et * 6), ec = Math.cos(et * 3);
  if (mode === 'talk') { B.shR.rotation.x = -.6 + Math.sin(et * 2.3) * .35; B.elR.rotation.x = -.9 + Math.sin(et * 3.1) * .3; B.shL.rotation.x = -.3 + Math.sin(et * 1.7 + 1) * .2; B.elL.rotation.x = -.6; B.head.rotation.y = Math.sin(et * 1.3) * .2; B.head.rotation.x = Math.sin(et * 4) * .05; }
  else if (mode === 'cry') { B.shL.rotation.x = B.shR.rotation.x = -2.1; B.elL.rotation.x = B.elR.rotation.x = -2.2; B.shL.rotation.z = .25; B.shR.rotation.z = -.25; B.head.rotation.x = .45; B.spine.rotation.x = .25 + Math.sin(et * 9) * .03; B.hips.position.y += Math.sin(et * 9) * .01; }
  else if (mode === 'laugh') { B.spine.rotation.x = -.25 + Math.abs(es) * .12; B.head.rotation.x = -.35; B.shL.rotation.z = -.4; B.shR.rotation.z = .4; B.elL.rotation.x = B.elR.rotation.x = -1.3; B.shL.rotation.x = B.shR.rotation.x = -.3; B.hips.position.y += Math.abs(es) * .03; }
  else if (mode === 'dance') { const b = Math.abs(Math.sin(et * 5)); B.hips.position.y = .9 + b * .1; B.hips.rotation.y = Math.sin(et * 2.5) * .4; B.spine.rotation.z = Math.sin(et * 5) * .15; B.shL.rotation.z = -1.4 - Math.sin(et * 5) * .8; B.shR.rotation.z = 1.4 - Math.sin(et * 5 + 1) * .8; B.elL.rotation.x = B.elR.rotation.x = -.8; B.thL.rotation.x = -b * .5; B.knL.rotation.x = b; B.thR.rotation.x = -(1 - b) * .4; B.knR.rotation.x = (1 - b) * .8; B.head.rotation.z = Math.sin(et * 5) * .2; }
  else if (mode === 'hug') { B.shL.rotation.x = B.shR.rotation.x = -1.4; B.shL.rotation.z = .5; B.shR.rotation.z = -.5; B.elL.rotation.x = B.elR.rotation.x = -.9; B.spine.rotation.x = .1; B.head.rotation.z = .2; }
  else if (mode === 'point') { B.shR.rotation.x = -1.55; B.elR.rotation.x = 0; B.head.rotation.y = .1; }
  else if (mode === 'facepalm') { B.shR.rotation.x = -2.3; B.elR.rotation.x = -2.3; B.shR.rotation.z = -.35; B.head.rotation.x = .35; B.spine.rotation.x = .12; }
  else if (mode === 'shrug') { B.shL.rotation.z = -.5; B.shR.rotation.z = .5; B.elL.rotation.x = B.elR.rotation.x = -1.4; B.shL.rotation.y = .5; B.shR.rotation.y = -.5; B.head.rotation.z = .2; B.spine.position.y = .1 + .03 * Math.abs(ec); }
  else if (mode === 'wave') { B.shR.rotation.z = 2.5; B.elR.rotation.z = Math.sin(et * 8) * .5; B.elR.rotation.x = -.3; }
  else if (mode === 'cheer') { B.shL.rotation.z = -2.6 - Math.abs(es) * .3; B.shR.rotation.z = 2.6 + Math.abs(es) * .3; B.hips.position.y += Math.abs(Math.sin(et * 7)) * .15; }
  else if (mode === 'drunk') { B.spine.rotation.z = Math.sin(et * 1.3) * .25; B.head.rotation.z = Math.sin(et * 1.1 + 1) * .3; B.hips.rotation.z = Math.sin(et * 1.3) * .08; B.shR.rotation.x = -.8; B.elR.rotation.x = -1.6; }
  else if (mode === 'kneel') { B.hips.position.y = .55; B.thL.rotation.x = -1.6; B.knL.rotation.x = 1.6; B.thR.rotation.x = 0; B.knR.rotation.x = 1.6; B.spine.rotation.x = .1; }
  else if (mode === 'sitb') { B.hips.position.y = .55; B.thL.rotation.x = B.thR.rotation.x = -1.5; B.knL.rotation.x = B.knR.rotation.x = 1.5; B.shL.rotation.x = B.shR.rotation.x = -.3; B.elL.rotation.x = B.elR.rotation.x = -.9; }
  else if (mode === 'lie') { B.hips.position.y = .2; B.hips.rotation.x = -1.5; }
  else if (mode === 'crawl') { // v10.5: wounded, dragging himself along the ground
    const k = Math.sin(a.t * 3.2); B.hips.position.y = .24; B.hips.rotation.x = -1.42; B.head.rotation.x = -.9;
    B.shL.rotation.x = -2.6 + k * .5; B.shR.rotation.x = -2.6 - k * .5; B.elL.rotation.x = -.5 - Math.max(0, k) * .6; B.elR.rotation.x = -.5 - Math.max(0, -k) * .6;
    B.thL.rotation.x = .15 + k * .12; B.thR.rotation.x = .15 - k * .12; B.knL.rotation.x = .3; B.knR.rotation.x = .2; B.spine.rotation.z = k * .08; }
  else if (mode === 'shovel') { const k = (Math.sin(et * 5.5) + 1) / 2; B.spine.rotation.x = .3 + k * .35; B.spine.rotation.y = -.3 + k * .5; B.shR.rotation.x = -.6 - k * .9; B.shL.rotation.x = -.9 - k * .6; B.shL.rotation.z = .5; B.elL.rotation.x = B.elR.rotation.x = -.4; B.thL.rotation.x = -.3; B.knL.rotation.x = .5; B.hips.position.y = .9; }
  else if (mode === 'smoke') { const k = Math.max(0, Math.sin(et * .9)) ** 3; B.shR.rotation.x = -.4 - k * .9; B.shR.rotation.z = .25; B.elR.rotation.x = -1.4 - k * 1.1; B.shL.rotation.x = -.2; B.elL.rotation.x = -.6; B.head.rotation.x = -k * .15; }
  else if (mode === 'busk') { B.shL.rotation.x = -.9; B.shL.rotation.z = -.35; B.elL.rotation.x = -1.2; B.elL.rotation.y = .4; B.shR.rotation.x = -.6; B.elR.rotation.x = -1.1 + Math.sin(et * 11) * .25; B.head.rotation.z = Math.sin(et * 2) * .12; B.hips.position.y += Math.abs(Math.sin(et * 4)) * .015; }
  else if (mode === 'film') { B.shR.rotation.x = B.shL.rotation.x = -1.35; B.elR.rotation.x = B.elL.rotation.x = -.6; B.shR.rotation.z = -.25; B.shL.rotation.z = .25; }
  else if (mode === 'cuffed') { B.shL.rotation.x = B.shR.rotation.x = .5; B.shL.rotation.z = .35; B.shR.rotation.z = -.35; B.elL.rotation.x = B.elR.rotation.x = -.4; B.head.rotation.x = .3; }
  else if (mode === 'handsup') { const tr = Math.sin(a.t * 23) * .05; B.shR.rotation.x = -2.75 + tr; B.shL.rotation.x = -2.75 - tr; B.shR.rotation.z = -.35; B.shL.rotation.z = .35; B.elR.rotation.x = -.55; B.elL.rotation.x = -.55; B.head.rotation.x = .15; }
  else if (mode === 'reach') { const k = Math.sin(a.t * 7); B.spine.rotation.x = .42; B.shR.rotation.x = -1.05 + k * .35; B.shL.rotation.x = -1.05 - k * .35; B.elR.rotation.x = -.5 - k * .2; B.elL.rotation.x = -.5 + k * .2; B.head.rotation.x = .3; }
  else if (mode === 'throw') { const k = clamp(a.throwT / .45, 0, 1); B.shR.rotation.x = lerp(-1.8, -2.9, k); B.elR.rotation.x = lerp(-.1, -1.4, k); B.spine.rotation.y = lerp(.4, -.4, k); }
  // v10.5: hand pressed to the wound (torso / leg / arm / head), bent over in pain
  if (h.wound && mode !== 'crawl' && mode !== 'lie' && mode !== 'sit' && !(a.aim > 0)) {
    const z = h.wound;
    if (z === 'torso') applyPose(B, { shL: [-.75, 0, .95], elL: [-1.7, 0, 0], spine: [.25, 0, 0] }, 1);
    else if (z === 'leg') applyPose(B, { shL: [-.35, 0, .35], elL: [-.3, 0, 0], spine: [.45, 0, 0], head: [.2, 0, 0] }, 1);
    else if (z === 'arm') applyPose(B, { shL: [-1.1, 0, 1.15], elL: [-1.25, 0, 0], shR: [.1, 0, .15], elR: [-.1, 0, 0] }, 1);
    else if (z === 'head') applyPose(B, { shL: [-2.7, 0, .35], elL: [-2.1, 0, 0], head: [.25, .2, 0] }, 1);
  }
  // ---- weapons: holstered on the back/hip, drawn when aiming, put away a few seconds after ----
  const w = a.weapon, armed = w && w !== 'fist' && w !== 'snowball';
  if (armed) {
    const DT = WDRAW[w] || .2;
    if (a.aim > 0 || a.punch > 0) { a.hold = 0; if (mode === 'sit') a.draw = 1; a.draw = Math.min(1, (a.draw || 0) + dt / DT); }
    else { a.hold = (a.hold || 0) + dt; if (a.hold > 2.4) a.draw = Math.max(0, (a.draw || 0) - dt / DT); }
  } else a.draw = 0;
  // v10.4: a picked weapon is held in the hand behind the back; it comes forward only to shoot (the RPG stays slung)
  const behind = armed && w !== 'rpg';
  h.wpn = armed ? w : null; h.wDrawn = behind || (a.draw || 0) >= .5;
  if (mode !== 'sit' && mode !== 'cower' && mode !== 'getup' && mode !== 'lie' && mode !== 'cuffed') {
    if (behind && a.punch <= 0 && !(a.draw > 0)) applyPose(B, BEHIND[w] || BEHIND.pistol, 1);
    if (armed && a.draw > 0 && a.punch <= 0) {
      const k = a.draw, back = w === 'rpg';
      const tgt = a.aim > 0 ? aimPose(w, a.pitch || 0) : CARRY[w];
      if (behind) { applyPose(B, BEHIND[w] || BEHIND.pistol, 1); if (k < .45) applyPose(B, RP_HIP, smooth(k / .45)); else { applyPose(B, RP_HIP, 1); applyPose(B, tgt, smooth((k - .45) / .55)); } }
      else if (k < .5) applyPose(B, RP_BACK, smooth(k / .5));
      else { applyPose(B, RP_BACK, 1); applyPose(B, tgt, smooth((k - .5) / .5)); }
      // recoil, per weapon
      const r = a.recoil || 0;
      if (r > 0 && a.aim > 0) {
        if (w === 'pistol') { B.shR.rotation.x -= r * .3; B.elR.rotation.x -= r * .35; B.head.rotation.x -= r * .05; }
        else if (w === 'uzi') { B.shR.rotation.x -= r * .16 + (Math.random() - .5) * .08 * r; B.shR.rotation.y += (Math.random() - .5) * .12 * r; B.spine.rotation.y += (Math.random() - .5) * .05 * r; }
        else if (w === 'shotgun') { B.shR.rotation.x -= r * .4; B.shL.rotation.x -= r * .35; B.spine.rotation.x -= r * .22; B.head.rotation.x -= r * .15; B.hips.position.z -= r * .05; }
        else if (w === 'rpg') { B.spine.rotation.x -= r * .32; B.shR.rotation.x -= r * .25; B.head.rotation.x -= r * .2; B.hips.position.z -= r * .1; }
      }
      // shotgun pump / rpg reload after the shot
      if (a.pump > 0) { const ph = Math.sin((1 - a.pump / .5) * Math.PI); B.elL.rotation.x += ph * .8; B.shL.rotation.x += ph * .35; }
      if (a.reload > 0) { const ph = Math.sin((1 - a.reload / 1.3) * Math.PI); B.shL.rotation.x = lerp(B.shL.rotation.x, -2.6, ph); B.shL.rotation.z = lerp(B.shL.rotation.z, .2, ph); B.elL.rotation.x = lerp(B.elL.rotation.x, -1.3, ph); B.spine.rotation.y += ph * .25; }
    }
    if (a.punch > 0) {
      const k = Math.sin((1 - a.punch / .28) * Math.PI);
      if (w === 'bat') { const t = 1 - a.punch / .28; B.shR.rotation.x = -1.6; B.shR.rotation.y = 0; B.shR.rotation.z = -.3; B.spine.rotation.y = lerp(1.2, -1.1, t); B.elR.rotation.x = lerp(-1.4, -.1, t); B.shL.rotation.x = -1.3; B.shL.rotation.z = .6; B.hips.rotation.y = lerp(.3, -.3, t); }
      else { const R = a.punchSide ? B.shL : B.shR, E = a.punchSide ? B.elL : B.elR; R.rotation.x = -Math.PI / 2 * k - .2; E.rotation.x = -(1 - k) * 1.2; B.spine.rotation.y = (a.punchSide ? -.35 : .35) * k; }
    }
    if (a.flinch > 0) { B.spine.rotation.x -= a.flinch * .6; B.head.rotation.x -= a.flinch * .4; }
  }
  if (a.lookY && mode !== 'lie' && mode !== 'getup') { B.head.rotation.y += a.lookY * .85; B.spine.rotation.y += a.lookY * .2; }
  // tiny idle life: breathing and weight shift when standing
  if ((a.speed || 0) < .1 && (mode === 'idle' || mode === 'talk' || mode === 'phone')) { const tt = (a.t || 0) + (h.seed || 0); B.spine.rotation.x += Math.sin(tt * 1.6) * .015; B.hips.rotation.z = Math.sin(tt * .35) * .04; B.head.rotation.x += Math.sin(tt * .5 + 1) * .03; }
  a.pump = Math.max(0, (a.pump || 0) - dt); a.reload = Math.max(0, (a.reload || 0) - dt);
  a.recoil = Math.max(0, (a.recoil || 0) - dt * (RECOIL_DECAY[w] || 8));
  a.punch = Math.max(0, a.punch - dt); a.flinch = Math.max(0, a.flinch - dt * 3);
  h.phoneOn = mode === 'phone' || mode === 'film'; h.cigOn = mode === 'smoke';
}

/* ---------- ragdoll ---------- */
const RD_STICKS = [[0, 1], [1, 2], [2, 3], [1, 4], [1, 7], [4, 5], [5, 6], [7, 8], [8, 9], [3, 10], [3, 13], [10, 11], [11, 12], [13, 14], [14, 15],
  [4, 7], [10, 13], [4, 10], [7, 13], [4, 13], [7, 10], [0, 4], [0, 7], [1, 3], [2, 4], [2, 7], [2, 10], [2, 13]];
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _vA = V3(), _vB = V3(), _vX = V3(), _vY = V3(), _vZ = V3(), _sc = V3();
function jointPos(b, x = 0, y = 0, z = 0) { return V3(x, y, z).applyMatrix4(b.matrixWorld); }
function startRagdoll(h, vx = 0, vy = 0, vz = 0, spin = 0) {
  const B = h.B; h.root.updateMatrixWorld(true);
  const ps = [jointPos(B.head, 0, .16, 0), jointPos(B.neck), jointPos(B.spine, 0, .25, 0), jointPos(B.hips),
    jointPos(B.shL), jointPos(B.elL), jointPos(B.elL, 0, -.33, 0), jointPos(B.shR), jointPos(B.elR), jointPos(B.elR, 0, -.33, 0),
    jointPos(B.thL), jointPos(B.knL), jointPos(B.knL, 0, -.45, 0), jointPos(B.thR), jointPos(B.knR), jointPos(B.knR, 0, -.45, 0)];
  const dt = 1 / 60;
  const pts = ps.map((p, i) => { const r = V3(p.x - ps[3].x, 0, p.z - ps[3].z); const sx = -r.z * spin, sz = r.x * spin; return { p, o: V3(p.x - (vx + sx) * dt * (1 + rand(-.1, .1)), p.y - vy * dt * (1 + (i < 3 ? .2 : 0)), p.z - (vz + sz) * dt) }; });
  const len = RD_STICKS.map(([a, b]) => pts[a].p.distanceTo(pts[b].p));
  h.rd = { on: true, pts, len, t: 0, rest: 0 };
}
function rdImpulse(h, vx, vy, vz, idx = null) { if (!h.rd) return; const dt = 1 / 60; for (let i = 0; i < h.rd.pts.length; i++) { if (idx !== null && i !== idx) continue; const q = h.rd.pts[i]; q.o.x -= vx * dt; q.o.y -= vy * dt; q.o.z -= vz * dt; } }
const _tmpC = { x: 0, z: 0 };
function stepRagdoll(h, dt) {
  const rd = h.rd; rd.t += dt; const n = 2, d = dt / n;
  let mv = 0;
  for (let s = 0; s < n; s++) {
    for (const q of rd.pts) {
      const vx = (q.p.x - q.o.x) * .992, vy = (q.p.y - q.o.y) * .992, vz = (q.p.z - q.o.z) * .992;
      q.o.copy(q.p); q.p.x += vx; q.p.y += vy - 20 * d * d; q.p.z += vz; mv += Math.abs(vx) + Math.abs(vy) + Math.abs(vz);
    }
    for (let it = 0; it < 5; it++) {
      for (let k = 0; k < RD_STICKS.length; k++) {
        const [a, b] = RD_STICKS[k], A = rd.pts[a].p, Bp = rd.pts[b].p;
        const dx = Bp.x - A.x, dy = Bp.y - A.y, dz = Bp.z - A.z, dd = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, diff = (dd - rd.len[k]) / dd * .5;
        A.x += dx * diff; A.y += dy * diff; A.z += dz * diff; Bp.x -= dx * diff; Bp.y -= dy * diff; Bp.z -= dz * diff;
      }
      for (const q of rd.pts) {
        const gy = groundY(q.p.x, q.p.z) + .07;
        if (q.p.y < gy) { q.p.y = gy; q.o.x = lerp(q.o.x, q.p.x, .35); q.o.z = lerp(q.o.z, q.p.z, .35); if (q.o.y < q.p.y) q.o.y = q.p.y + (q.o.y - q.p.y) * -.2; }
        _tmpC.x = q.p.x; _tmpC.z = q.p.z; if (collideCircle(_tmpC, .12, q.p.y)) { q.o.x = q.p.x = _tmpC.x; q.o.z = q.p.z = _tmpC.z; }
      }
    }
  }
  rd.rest = mv < .02 * rd.pts.length ? rd.rest + dt : 0;
}
// basis matrix for a part between joints
function segMatrix(out, a, b, side, size, along = 0) {
  _vY.subVectors(a, b); const L = _vY.length() || 1; _vY.multiplyScalar(1 / L);
  _vX.copy(side).addScaledVector(_vY, -side.dot(_vY)); if (_vX.lengthSq() < 1e-6) _vX.set(1, 0, 0); _vX.normalize();
  _vZ.crossVectors(_vX, _vY);
  out.makeBasis(_vX, _vY, _vZ);
  _vA.addVectors(a, b).multiplyScalar(.5).addScaledVector(_vY, along);
  out.scale(_sc.set(size[0], size[1], size[2])); out.setPosition(_vA);
  return out;
}
const RD_SEG = { // part seg -> [a,b, alongOffset]
  pelvis: [2, 3, -.1], chest: [1, 3, .05], neck: [0, 1, -.1], head: [0, 1, .14], hair: [0, 1, .32], hairB: [0, 1, .2],
  uaL: [4, 5, 0], faL: [5, 6, 0], handL: [6, 5, .17], uaR: [7, 8, 0], faR: [8, 9, 0], handR: [9, 8, .17],
  thL: [10, 11, 0], shL: [11, 12, 0], shoeL: [12, 11, .22], thR: [13, 14, 0], shR: [14, 15, 0], shoeR: [15, 14, .22],
};
const _side = V3(), _tmpM = new THREE.Matrix4();

/* ---------- write instances ---------- */
const _hm = new THREE.Matrix4();
function renderHumans() {
  let bi = 0, hi = 0;
  const cx = camera.position.x, cz = camera.position.z;
  for (const h of humans) {
    if (!h.visible) continue;
    const px = h.rd && h.rd.on ? h.rd.pts[3].p.x : h.root.position.x, pz = h.rd && h.rd.on ? h.rd.pts[3].p.z : h.root.position.z;
    if (!h.carMat && Math.abs(px - cx) + Math.abs(pz - cz) > 170) continue;
    if (h.rd && h.rd.on) {
      const pts = h.rd.pts; _side.subVectors(pts[7].p, pts[4].p).add(_vB.subVectors(pts[13].p, pts[10].p));
      for (const pt of h.parts) {
        if (pt.w || pt.name === 'phone' || pt.name === 'cig' || (pt.name === 'sbag' && !h.bagOn)) continue;
        const sg = RD_SEG[pt.seg]; if (!sg) continue;
        if (pt.name.startsWith('st')) continue;
        segMatrix(_hm, pts[sg[0]].p, pts[sg[1]].p, _side, pt.size, sg[2]);
        if (pt.name === 'pelvis') _hm.setPosition(_vA.addVectors(pts[10].p, pts[13].p).multiplyScalar(.5).lerp(pts[3].p, .5));
        if (h.lost && h.lost[limbOf(pt)]) { const L = limbOf(pt); (h.stump || (h.stump = {}))[L] = (h.stump[L] || new THREE.Vector3()).setFromMatrixPosition(_hm); continue; }
        if (pt.head) { if (hi < HEAD_CAP) { headMesh.setMatrixAt(hi, _hm); headMesh.setColorAt(hi, pt.c); aFaceArr[hi] = pt.tile; hi++; } }
        else if (bi < BODY_CAP) { bodyMesh.setMatrixAt(bi, _hm); bodyMesh.setColorAt(bi, pt.c); aTileArr[bi] = pt.tile; bi++; }
      }
      continue;
    }
    if (h.carMat) { h.root.matrixAutoUpdate = false; h.root.matrix.copy(h.carMat); h.root.matrixWorldNeedsUpdate = true; }
    else h.root.matrixAutoUpdate = true;
    h.root.updateMatrixWorld(true);
    for (const pt of h.parts) {
      if (pt.w && (pt.w !== h.wpn || !!pt.wHand !== h.wDrawn)) continue; if (pt.name === 'phone' && !h.phoneOn) continue; if (pt.name === 'sbag' && !h.bagOn) continue; if (pt.name === 'cig' && !h.cigOn) continue;
      _hm.multiplyMatrices(pt.b.matrixWorld, pt.m);
      if (h.lost && h.lost[limbOf(pt)]) { const L = limbOf(pt); (h.stump || (h.stump = {}))[L] = (h.stump[L] || new THREE.Vector3()).setFromMatrixPosition(_hm); continue; }
      if (pt.head) { if (hi < HEAD_CAP) { headMesh.setMatrixAt(hi, _hm); headMesh.setColorAt(hi, pt.c); aFaceArr[hi] = pt.tile; hi++; } }
      else if (bi < BODY_CAP) { bodyMesh.setMatrixAt(bi, _hm); bodyMesh.setColorAt(bi, pt.c); aTileArr[bi] = pt.tile; bi++; }
    }
  }
  bodyMesh.count = bi; headMesh.count = hi; bodyGeo.attributes.aTile.needsUpdate = true; headGeo.attributes.aFace.needsUpdate = true;
  bodyMesh.instanceMatrix.needsUpdate = headMesh.instanceMatrix.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true; if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
}
function setHumanColor(h, name, hex) { for (const p of h.parts) if (p.name === name) p.c.setHex(hex); }
