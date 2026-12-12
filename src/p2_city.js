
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
const WARM = ['#ffd27a', '#ffe7a8', '#ffcf86', '#bfe4ff', '#fff3d1', '#ffb35c'];
function facadeTextures(P) {
  const S = TS, cw = S / 4, ch = S / 4; const lit = [];
  const diff = canvasTex(S, S, (g) => {
    g.fillStyle = P.wall; g.fillRect(0, 0, S, S);
    if (P.style === 'brick') { g.strokeStyle = shade(P.wall, .82); g.lineWidth = Math.max(1, S / 512); for (let y = 0; y < S; y += S / 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); for (let x = ((y / (S / 64)) % 2) * S / 64; x < S; x += S / 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + S / 64); g.stroke(); } } }
    if (P.style === 'panel') { g.strokeStyle = shade(P.wall, .75); g.lineWidth = S / 256; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * ch); g.lineTo(S, i * ch); g.stroke(); g.beginPath(); g.moveTo(i * cw, 0); g.lineTo(i * cw, S); g.stroke(); } }
    noise(g, S, S, .08, S * 3, S / 256);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * cw, y = r * ch;
      if (P.style === 'glass') {
        const gr = g.createLinearGradient(x, y, x + cw, y + ch); gr.addColorStop(0, P.glass); gr.addColorStop(1, '#16283a');
        g.fillStyle = gr; g.fillRect(x + cw * .04, y + ch * .06, cw * .92, ch * .8); g.fillStyle = P.frame; g.fillRect(x, y + ch * .86, cw, ch * .14);
        g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x + cw * .1, y + ch * .06); g.lineTo(x + cw * .4, y + ch * .06); g.lineTo(x + cw * .1, y + ch * .6); g.fill();
        continue;
      }
      // ledge
      g.fillStyle = shade(P.wall, .7); g.fillRect(x, y + ch * .93, cw, ch * .07);
      const wx = x + cw * .22, wy = y + ch * .16, ww = cw * .56, wh = ch * .62;
      g.fillStyle = P.frame; g.fillRect(wx - cw * .03, wy - ch * .03, ww + cw * .06, wh + ch * .08);
      const gr = g.createLinearGradient(wx, wy, wx, wy + wh); gr.addColorStop(0, P.glass); gr.addColorStop(1, '#1b2a3a');
      g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      if (Math.random() < .45) { g.fillStyle = pick(['#e57373', '#fff3e0', '#90caf9', '#a5d6a7', '#ffe082', '#ce93d8']); g.globalAlpha = .75; g.fillRect(wx, wy, ww * rand(.15, .4), wh); g.fillRect(wx + ww * rand(.6, .85), wy, ww, wh); g.globalAlpha = 1; g.fillStyle = P.glass; g.fillRect(wx + ww, wy, ww * .5, wh); g.fillStyle = P.wall; g.fillRect(wx + ww + cw * .03, wy - ch * .03, cw * .2, wh + ch * .08); }
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(wx, wy, ww, wh * .08);
      g.fillStyle = P.frame; g.fillRect(wx + ww / 2 - cw * .015, wy, cw * .03, wh); g.fillRect(wx, wy + wh * .35, ww, ch * .02);
      g.fillStyle = shade(P.wall, .6); g.fillRect(wx - cw * .04, wy + wh + ch * .02, ww + cw * .08, ch * .04);
      if (Math.random() < .22) { g.fillStyle = '#cfd8dc'; g.fillRect(x + cw * .8, y + ch * .55, cw * .16, ch * .16); g.fillStyle = '#90a4ae'; g.beginPath(); g.arc(x + cw * .88, y + ch * .63, cw * .05, 0, 7); g.fill(); }
      if (Math.random() < .2 && P.style !== 'glass') { g.strokeStyle = shade(P.frame, .7); g.lineWidth = S / 256; g.fillStyle = 'rgba(40,40,40,.35)'; g.fillRect(wx - cw * .08, wy + wh * .62, ww + cw * .16, wh * .4); for (let i = 0; i <= 6; i++) { const xx = wx - cw * .08 + i * (ww + cw * .16) / 6; g.beginPath(); g.moveTo(xx, wy + wh * .62); g.lineTo(xx, wy + wh * 1.02); g.stroke(); } }
      lit.push([wx, wy, ww, wh, Math.random()]);
    }
    if (P.style === 'glass') for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) lit.push([c * cw + cw * .04, r * ch + ch * .06, cw * .92, ch * .8, Math.random()]);
  });
  const emis = canvasTex(S, S, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    for (const [x, y, w, h, r] of lit) { if (r < (P.style === 'glass' ? .55 : .4)) { g.fillStyle = P.style === 'glass' ? '#dfefff' : pick(WARM); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + h * .7, w, h * .3); } }
  });
  return { diff, emis };
}
const facadeMats = PALETTES.map(P => { const t = facadeTextures(P); return new THREE.MeshLambertMaterial({ map: t.diff, emissiveMap: t.emis, emissive: 0xffffff, emissiveIntensity: 0 }); });
const shopTex = (() => {
  const W = TS, H = TS / 4; let lits = [];
  const d = canvasTex(W, H, (g) => {
    g.fillStyle = '#5d5148'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const x = i * W / 4, col = pick(['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f', '#f9a825']);
      g.fillStyle = col; g.fillRect(x + W * .01, H * .02, W * .23, H * .2);
      g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) g.fillRect(x + W * .03 + k * W * .05, H * .08, W * .03, H * .07);
      for (let s = 0; s < 6; s++) { g.fillStyle = s % 2 ? col : '#fafafa'; g.beginPath(); g.moveTo(x + W * .01 + s * W * .0383, H * .22); g.lineTo(x + W * .01 + (s + 1) * W * .0383, H * .22); g.lineTo(x + W * .01 + (s + .5) * W * .0383, H * .32); g.fill(); }
      const gr = g.createLinearGradient(0, H * .34, 0, H); gr.addColorStop(0, '#8fbad6'); gr.addColorStop(1, '#2a3a48');
      g.fillStyle = gr; g.fillRect(x + W * .02, H * .36, W * .21, H * .6);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + W * .02, H * .36, W * .21, H * .05);
      g.fillStyle = '#3e2723'; g.fillRect(x + W * .155, H * .45, W * .06, H * .51);
      lits.push([x + W * .02, H * .36, W * .135, H * .6]);
    }
  });
  const e = canvasTex(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (const [x, y, w, h] of lits) { g.fillStyle = pick(['#fff1c4', '#d7f0ff', '#ffe0a0']); g.fillRect(x, y, w, h); } g.fillStyle = '#ffffffaa'; for (let i = 0; i < 4; i++) g.fillRect(i * W / 4 + W * .03, H * .08, W * .2, H * .07); });
  return new THREE.MeshLambertMaterial({ map: d, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0 });
})();
const roofMat = new THREE.MeshLambertMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#62666d'; g.fillRect(0, 0, w, h); noise(g, w, h, .18, 1600); g.strokeStyle = '#555a60'; g.lineWidth = 2; for (let i = 0; i < w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } }) });
const concreteMat = new THREE.MeshLambertMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#9e9e9e'; g.fillRect(0, 0, w, h); noise(g, w, h, .15, 600); }) });
const asphaltTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3b3e44'; g.fillRect(0, 0, w, h); noise(g, w, h, .14, 14000, 2);
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '20,20,25' : '80,80,85'},.25)`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(20, 60), rand(10, 40), rand(0, 3), 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(15,15,18,.5)'; g.lineWidth = 1.5; for (let i = 0; i < 8; i++) { g.beginPath(); let x = rand(0, w), y = rand(0, h); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand(-25, 25); y += rand(-25, 25); g.lineTo(x, y); } g.stroke(); }
});
asphaltTex.repeat.set(70, 70);
const sidewalkTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#aca79e'; g.fillRect(0, 0, w, h); noise(g, w, h, .1, 1200); g.strokeStyle = '#8d887f'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } });
const grassTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5c9a3c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = pick(['#4f8a33', '#6aab48', '#77b552', '#46802d', '#5c9a3c']); g.fillRect(rand(0, w), rand(0, h), 1.5, rand(2, 5)); } });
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
nightListeners.push(n => { const e = n * 1.15; for (const m of facadeMats) m.emissiveIntensity = e; shopTex.emissiveIntensity = n * 1.3; });

/* =================== CITY LAYOUT =================== */
const NB = 8, BLK = 60, ROAD = 14, PITCH = BLK + ROAD, HALF = NB * PITCH / 2;
const roadPos = i => -HALF + i * PITCH;
const blockMin = i => roadPos(i) + ROAD / 2;
const LIMIT = HALF + 28;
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
  if (Math.abs(x) > HALF + 7 || Math.abs(z) > HALF + 7) return 0.22;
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
const propSpots = { bench: [], bin: [], hydrant: [], lamp: [], cone: [], box: [], barrel: [] };
const treeSpots = [], parkSpots = [], pickupSpots = [];

// ground & roads
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 14, 2 * HALF + 14), new THREE.MeshLambertMaterial({ map: asphaltTex }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; city.add(g);
  const gt = grassTex.clone(); gt.repeat.set(140, 140); gt.needsUpdate = true;
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ map: gt }));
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
      sb.flat(cx - 11.2, cx - 10.8, .026, cz, cz + 7, 0, 1, 0, 1); sb.flat(cx + 10.8, cx + 11.2, .026, cz - 7, cz, 0, 1, 0, 1);
      sb.flat(cx - 7, cx, .026, cz - 11.2, cz - 10.8, 0, 1, 0, 1); sb.flat(cx, cx + 7, .026, cz + 10.8, cz + 11.2, 0, 1, 0, 1);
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
function building(x0, x1, z0, z1, h, pal, shopFloor) {
  if (shopFloor) { shopB.boxSides(x0, x1, 0, 3.5, z0, z1, 16, 3.5); facB[pal].boxSides(x0, x1, 3.5, h, z0, z1, 16, 14); }
  else facB[pal].boxSides(x0, x1, 0, h, z0, z1, 16, 14);
  roofB.top(x0, x1, h, z0, z1);
  const t = .35; parapetB.box(x0, x1, h, h + .8, z0, z0 + t); parapetB.box(x0, x1, h, h + .8, z1 - t, z1); parapetB.box(x0, x0 + t, h, h + .8, z0, z1); parapetB.box(x1 - t, x1, h, h + .8, z0, z1);
  const n = irand(1, 3); for (let i = 0; i < n; i++) { const w = rand(1.5, 3.5), d = rand(1.5, 3), x = rand(x0 + 2, x1 - 2 - w), z = rand(z0 + 2, z1 - 2 - d); roofStuff.box(x, x + w, h, h + rand(1, 2.2), z, z + d); }
  if (h > 20 && Math.random() < .5) { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; roofStuff.box(x - 1.5, x + 1.5, h + 2.5, h + 5, z - 1.5, z + 1.5); roofStuff.box(x - 1.3, x - 1.1, h, h + 2.5, z - 1.3, z - 1.1); roofStuff.box(x + 1.1, x + 1.3, h, h + 2.5, z + 1.1, z + 1.3); }
  addBox(x0, x1, z0, z1, h);
}
function addDoor(x, z, nx, nz, kind, name, extra = {}) { const d = { x, z, nx, nz, kind, name, id: doors.length, ...extra }; doors.push(d); return d; }
function facadeDoor(x0, x1, z0, z1, side, kind, name, extra) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (side === 'N') return addDoor(cx, z0 - .9, 0, -1, kind, name, extra);
  if (side === 'S') return addDoor(cx, z1 + .9, 0, 1, kind, name, extra);
  if (side === 'W') return addDoor(x0 - .9, cz, -1, 0, kind, name, extra);
  return addDoor(x1 + .9, cz, 1, 0, kind, name, extra);
}
function addSign(d, text, bg, fg, w = 10, y = 5.2) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: signTex(text, bg, fg) }));
  m.position.set(d.x - d.nx * .8 + d.nx * .06, y, d.z - d.nz * .8 + d.nz * .06);
  m.rotation.y = Math.atan2(d.nx, d.nz); city.add(m); signs.push(m); return m;
}
function doorMesh(d, col = 0x5d4037) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3, .1), new THREE.MeshLambertMaterial({ color: col }));
  m.position.set(d.x - d.nx * .86, 1.72, d.z - d.nz * .86); m.rotation.y = Math.atan2(d.nx, d.nz); city.add(m);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(2.6, .3, .3), concreteMat); fr.position.set(d.x - d.nx * .8, 3.4, d.z - d.nz * .8); fr.rotation.y = m.rotation.y; city.add(fr);
}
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
      const w = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, .1, 24), new THREE.MeshLambertMaterial({ color: 0x4fc3f7 })); w.position.set(cx, .95, cz); city.add(w);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, 3.5, 10), new THREE.MeshLambertMaterial({ color: 0xd4af37 })); st.position.set(cx, 2.5, cz); st.castShadow = true; city.add(st);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.1), new THREE.MeshLambertMaterial({ color: 0xd4af37 })); hd.position.set(cx, 4.7, cz); hd.castShadow = true; city.add(hd);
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
    const pool = new THREE.Mesh(new THREE.BoxGeometry(14, .1, 6), new THREE.MeshLambertMaterial({ color: 0x29b6f6, emissive: 0x0a4a70 })); pool.position.set((x0 + x1) / 2 - 12, .3, z1 + 8); city.add(pool);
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
    const shopFloor = !sp && h >= 10 && nearCenter < 4 && Math.random() < .6;
    building(x0, x1, z0, z1, h, pal, shopFloor);
    if (sp === 'guns') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Пушки у Палыча', { shop: 'guns' }); doorMesh(d); addSign(d, '🔫 ПУШКИ У ПАЛЫЧА', '#212121', '#ff5252'); POI.guns = d; }
    else if (sp === 'shaurma') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Шаурма у Ашота', { shop: 'food' }); doorMesh(d); addSign(d, '🌯 ШАУРМА У АШОТА', '#ffeb3b', '#bf360c'); POI.shaurma = d; }
    else if (sp === 'cars') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Мелстрой Моторс', { shop: 'cars' }); doorMesh(d, 0x90caf9); addSign(d, 'МЕЛСТРОЙ МОТОРС', '#0d47a1', '#fff'); POI.cars = d; }
    else if (sp === 'clothes') { const d = facadeDoor(x0, x1, z0, z1, side, 'shop', 'Гуччи с рынка', { shop: 'clothes' }); doorMesh(d); addSign(d, '👕 ГУЧЧИ С РЫНКА', '#f8bbd0', '#880e4f'); POI.clothes = d; }
    else if (sp === 'police') { const d = facadeDoor(x0, x1, z0, z1, side, 'none', 'Полиция'); doorMesh(d, 0x1a237e); addSign(d, 'ПОЛИЦИЯ', '#0d47a1', '#fff'); POI.police = d; }
    else if (sp === 'hospital') { const d = facadeDoor(x0, x1, z0, z1, side, 'none', 'Больница'); doorMesh(d, 0xeeeeee); addSign(d, '✚ БОЛЬНИЦА', '#fff', '#d32f2f'); POI.hospital = d; }
    else if (sp === 'taxi') { const d = facadeDoor(x0, x1, z0, z1, side, 'none', 'Таксопарк'); doorMesh(d, 0xfdd835); addSign(d, '🚕 ТАКСОПАРК', '#fdd835', '#111'); POI.taxi = d; }
    else if (sp === 'houses' || (Math.random() < .22 && h <= 24)) { const d = facadeDoor(x0, x1, z0, z1, side, 'house', 'Квартира', { stash: true }); doorMesh(d); }
  });
}
// parking spots along curbs (road side), facing traffic direction
for (let i = 0; i <= NB; i++) for (let j = 0; j < NB; j++) {
  const p = roadPos(i), a = blockMin(j);
  for (let t = 14; t < BLK - 10; t += 9) { if (Math.random() < .5) parkSpots.push({ x: p + 6.1, z: a + t, yaw: Math.PI }); if (Math.random() < .5) parkSpots.push({ x: p - 6.1, z: a + t, yaw: 0 }); if (Math.random() < .5) parkSpots.push({ x: a + t, z: p - 6.1, yaw: Math.PI / 2 }); if (Math.random() < .5) parkSpots.push({ x: a + t, z: p + 6.1, yaw: -Math.PI / 2 }); }
}
city.add(curbB.mesh(new THREE.MeshLambertMaterial({ color: 0xbdb7ad })));
{ const m = sideTopB.mesh(new THREE.MeshLambertMaterial({ map: sidewalkTex }), false); m.receiveShadow = true; city.add(m); }
facB.forEach((b, i) => { if (b.p.length) city.add(b.mesh(facadeMats[i])); });
if (shopB.p.length) city.add(shopB.mesh(shopTex));
city.add(roofB.mesh(roofMat)); city.add(parapetB.mesh(concreteMat)); city.add(roofStuff.mesh(concreteMat));
{ const gt = grassTex.clone(); gt.needsUpdate = true; const m = parkB.mesh(new THREE.MeshLambertMaterial({ map: gt }), false); m.receiveShadow = true; city.add(m);
  const pm = pathB.mesh(new THREE.MeshLambertMaterial({ map: sidewalkTex }), false); pm.receiveShadow = true; city.add(pm); }
// ramps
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
instanced(new THREE.CylinderGeometry(.18, .28, 3, 7), new THREE.MeshLambertMaterial({ color: 0x6d4c41 }), treeSpots, (o, p, i) => { o.position.set(p[0], 1.6, p[1]); o.scale.set(1, treeScale[i], 1); });
const crownGeo = new THREE.IcosahedronGeometry(1.6, 1);
{ const pos = crownGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const k = 1 + (Math.sin(i * 12.9898) * 43758.5 % 1) * .18; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * .9, pos.getZ(i) * k); } crownGeo.computeVertexNormals(); }
instanced(crownGeo, new THREE.MeshLambertMaterial({ color: 0x3f8f3a, flatShading: true }), treeSpots, (o, p, i) => { o.position.set(p[0], 3.6 * treeScale[i] + .4, p[1]); o.scale.setScalar(treeScale[i]); o.rotation.y = i; });
instanced(crownGeo, new THREE.MeshLambertMaterial({ color: 0x5aa84a, flatShading: true }), treeSpots, (o, p, i) => { o.position.set(p[0] + .5, 4.5 * treeScale[i] + .3, p[1] - .3); o.scale.setScalar(treeScale[i] * .7); o.rotation.y = i * 2; });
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
    const cx = roadPos(i), cz = roadPos(j), par = (i + j) % 2;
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
