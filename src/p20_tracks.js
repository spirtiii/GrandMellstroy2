
/* =================== v9: tyre tracks in the snow (ribbon decals with tread) =================== */
// v10.4: a real rut — snow pushed aside into white berms, a shadowed groove, packed grey-blue bottom with tread lugs
const treadTex = canvasTex(64, 128, g => {
  g.clearRect(0, 0, 64, 128);
  const base = g.createLinearGradient(0, 0, 64, 0);
  base.addColorStop(0, 'rgba(255,255,255,0)'); base.addColorStop(.06, 'rgba(255,255,255,.95)'); base.addColorStop(.13, 'rgba(236,242,250,1)');
  base.addColorStop(.17, 'rgba(78,92,116,1)'); base.addColorStop(.26, 'rgba(118,132,154,1)'); base.addColorStop(.74, 'rgba(132,146,166,1)');
  base.addColorStop(.83, 'rgba(160,174,194,1)'); base.addColorStop(.87, 'rgba(250,252,255,1)'); base.addColorStop(.94, 'rgba(255,255,255,.95)'); base.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = base; g.fillRect(0, 0, 64, 128);
  g.fillStyle = 'rgba(52,62,82,.85)';
  for (let y = 0; y < 128; y += 16) { g.beginPath(); g.moveTo(14, y); g.lineTo(31, y + 7); g.lineTo(31, y + 12); g.lineTo(14, y + 5); g.fill(); g.beginPath(); g.moveTo(50, y); g.lineTo(33, y + 7); g.lineTo(33, y + 12); g.lineTo(50, y + 5); g.fill(); }
  g.fillStyle = 'rgba(200,212,228,.55)'; for (let y = 3; y < 128; y += 16) { g.fillRect(16, y + 8, 13, 2); g.fillRect(35, y + 8, 13, 2); }
}, false);
treadTex.wrapT = THREE.RepeatWrapping;
function makeTrackBuf(N, life) {
  const pos = new Float32Array(N * 12), uv = new Float32Array(N * 8), born = new Float32Array(N * 4).fill(-1e4), shade = new Float32Array(N * 4), idx = new Uint32Array(N * 6);
  for (let i = 0; i < N; i++) { const v = i * 4, k = i * 6; idx[k] = v; idx[k + 1] = v + 2; idx[k + 2] = v + 1; idx[k + 3] = v + 1; idx[k + 4] = v + 2; idx[k + 5] = v + 3; }
  const g = new THREE.BufferGeometry(); const nrm = new Float32Array(N * 12); for (let k = 1; k < nrm.length; k += 3) nrm[k] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aBorn', new THREE.BufferAttribute(born, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aShade', new THREE.BufferAttribute(shade, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const uT = { value: 0 };
  const m = new THREE.MeshLambertMaterial({ map: treadTex, color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); // lit: dark at night like the snow around it
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBorn; attribute float aShade; uniform float uT; varying float vFade; varying float vShade;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFade = clamp(1. - (uT - aBorn) / ${life.toFixed(1)}, 0., 1.); vShade = aShade;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; varying float vShade;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5, .5, .52), vShade); diffuseColor.a *= vFade;');
  };
  m.customProgramCacheKey = () => 'tracks';
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.receiveShadow = false; scene.add(mesh);
  return { N, i: 0, g, pos, uv, born, shade, uT, mesh, lo: 1e9, hi: -1, wrap: false };
}
const TRK = { pl: makeTrackBuf(isMobile ? 2500 : 4000, 150), npc: makeTrackBuf(isMobile ? 2000 : 3500, 40) };
function trackSeg(B, ax, az, bx, bz, w, v0, v1, dark) {
  const i = B.i; B.i = (B.i + 1) % B.N; if (B.i === 0) B.wrap = true;
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2;
  const ya = groundY(ax, az) + .03, yb = groundY(bx, bz) + .03, p = B.pos, o = i * 12;
  p[o] = ax + nx; p[o + 1] = ya; p[o + 2] = az + nz; p[o + 3] = ax - nx; p[o + 4] = ya; p[o + 5] = az - nz;
  p[o + 6] = bx + nx; p[o + 7] = yb; p[o + 8] = bz + nz; p[o + 9] = bx - nx; p[o + 10] = yb; p[o + 11] = bz - nz;
  const u = B.uv, q = i * 8; u[q] = 0; u[q + 1] = v0; u[q + 2] = 1; u[q + 3] = v0; u[q + 4] = 0; u[q + 5] = v1; u[q + 6] = 1; u[q + 7] = v1;
  for (let k = 0; k < 4; k++) { B.born[i * 4 + k] = GT.t; B.shade[i * 4 + k] = dark; }
  B.lo = Math.min(B.lo, i); B.hi = Math.max(B.hi, i);
}
function addTracks(c) {
  const pl = c === P.car, B = pl ? TRK.pl : TRK.npc;
  if (!pl && Math.abs(c.x - P.x) + Math.abs(c.z - P.z) > 75) { c.trk = null; return; }
  if (!c.trk) c.trk = [null, null, null, null];
  const w = .3 * ((c.T.wr || .37) / .37), steer = Math.abs(c.steer) > .3 || c.skid;
  for (let k = 0; k < 4; k++) {
    if (c.wheelOff[k]) { c.trk[k] = null; continue; }
    if (k < 2 && !steer && !pl) { c.trk[k] = null; continue; } // front wheels follow the rear ones when going straight
    const [wx, wz] = toWorld(c, ...c.wheelsL[k]), t = c.trk[k];
    if (!t) { c.trk[k] = { x: wx, z: wz, v: 0 }; continue; }
    const d = Math.hypot(wx - t.x, wz - t.z);
    if (d < (pl ? .7 : 1.1)) continue;
    if (d > 4) { c.trk[k] = { x: wx, z: wz, v: 0 }; continue; }
    const v1 = t.v + d / .55; trackSeg(B, t.x, t.z, wx, wz, w, t.v, v1, c.skid ? .55 : c.tyrePop[k] ? .3 : 0);
    t.x = wx; t.z = wz; t.v = v1 % 64;
  }
}
function flushTracks() {
  for (const B of [TRK.pl, TRK.npc]) {
    B.uT.value = GT.t;
    if (B.hi < 0) continue;
    const g = B.g, lo = B.lo, n = B.hi - B.lo + 1;
    const set = (name, per) => { const a = g.attributes[name]; a.clearUpdateRanges(); a.addUpdateRange(lo * per, n * per); a.needsUpdate = true; };
    set('position', 12); set('uv', 8); set('aBorn', 4); set('aShade', 4);
    B.lo = 1e9; B.hi = -1;
  }
}
