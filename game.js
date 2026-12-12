import * as THREE from 'three';
import { EffectComposer } from './addons/postprocessing/EffectComposer.js';
import { RenderPass } from './addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './addons/postprocessing/OutputPass.js';
import { ShaderPass } from './addons/postprocessing/ShaderPass.js';
/* =====================================================================
   GRAND OF MELSTROY 2 — 3D  (v2: physics, ragdolls, day/night)
   ===================================================================== */
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const TEST = /[?&]test/.test(location.search);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GT = { t: 0 }; // game clock (seconds)

/* ---------- quality ---------- */
const isMobile = matchMedia('(pointer:coarse)').matches;
let QUAL = localStorage.getItem('gm2qual') || (isMobile ? 'med' : 'high');
const QT = {
  low: { pr: 1, shadow: 0, rain: 250, tex: 256, pbr: false, post: false, msaa: 0, env: 0, grass: 0, phys: false },
  med: { pr: 1.25, shadow: 1024, rain: 500, tex: 512, pbr: true, post: true, msaa: 2, env: 128, grass: 7000, phys: false },
  high: { pr: 1.75, shadow: 2048, rain: 900, tex: 512, pbr: true, post: true, msaa: 4, env: 256, grass: 16000, phys: true },
};
if (!QT[QUAL]) QUAL = 'med';
const Q = QT[QUAL];

/* ---------- renderer ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.post && QUAL !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
if (Q.shadow) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfe3ff, 80, 240);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);
let composer = null, bloomPass = null, gradePass = null;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (composer) { composer.setSize(w, h); bloomPass.resolution.set(w / 2, h / 2); } }
addEventListener('resize', resize); resize();
const hemi = new THREE.HemisphereLight(0xdff1ff, 0x5a4a3a, 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); scene.add(sun); scene.add(sun.target);
if (Q.shadow) {
  sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const s = 55; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 320 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
}

/* ---------- sky dome + day/night ---------- */
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: V3() }, sunCol: { value: new THREE.Color() }, night: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float night; varying vec3 vP;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
  void main(){ float y = max(vP.y, 0.); vec3 c = mix(hor, top, pow(y, .55));
    float sd = max(dot(normalize(vP), normalize(sunDir)), 0.); c += sunCol * (pow(sd, 600.) * 4. + pow(sd, 12.) * .35);
    vec3 q = floor(vP * 260.); float st = step(.9975, h(q)) * night * smoothstep(.05,.3,vP.y); c += vec3(st);
    if (vP.y < 0.) c = hor * .9; gl_FragColor = vec4(c, 1.); }`
}));
sky.renderOrder = -10; scene.add(sky);
// clouds
const cloudTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const x = 30 + Math.random() * 196, y = 50 + Math.random() * 40, r = 18 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: .85 });
const clouds = [];
for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), cloudMat); m.rotation.x = Math.PI / 2; m.position.set(rand(-500, 500), rand(120, 170), rand(-500, 500)); m.rotation.z = rand(0, 6); m.scale.setScalar(rand(.7, 1.5)); m.renderOrder = -9; scene.add(m); clouds.push(m); }


/* ---------- texture loading ---------- */
const texLoader = new THREE.TextureLoader(); const texCache = {};
let texPending = 0; const texReady = [];
function TX(name, rep = 1, color = false) {
  const key = name + '|' + rep;
  if (texCache[key]) return texCache[key];
  texPending++;
  const t = texLoader.load('tex/' + name, () => { texPending--; if (!texPending) texReady.forEach(f => f()); }, undefined, () => { texPending--; });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = isMobile ? 4 : 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return texCache[key] = t;
}
// PBR material factory: falls back to Lambert on low quality
function pbr(name, o = {}) {
  const rep = o.rep || 1;
  if (!Q.pbr) { const m = new THREE.MeshLambertMaterial({ map: name ? TX(name + '_c.jpg', rep, true) : null, color: o.color ?? 0xffffff }); if (o.emis) { m.emissiveMap = TX(o.emis, rep, true); m.emissive.setHex(0xffffff); m.emissiveIntensity = 0; } return m; }
  const P = { map: name ? TX(name + '_c.jpg', rep, true) : null, color: o.color ?? 0xffffff, roughness: o.rough ?? 1, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 1 };
  if (name && o.normal !== false) { P.normalMap = TX(name + '_n.jpg', rep); P.normalScale = new THREE.Vector2(o.ns ?? 1, o.ns ?? 1); }
  if (o.orm) { const t = TX(name + '_orm.jpg', rep); P.roughnessMap = t; P.metalnessMap = t; if (o.ao !== false) { P.aoMap = t; P.aoMapIntensity = o.aoI ?? 1; } }
  const m = new THREE.MeshStandardMaterial(P);
  if (o.emis) { m.emissiveMap = TX(o.emis, rep, true); m.emissive.setHex(0xffffff); m.emissiveIntensity = 0; }
  return m;
}
// shader patch: darken near the ground (fake AO) + wetness
const SH = { time: { value: 0 }, wet: { value: 0 } };
function groundAO(m, strength = .45, h = 3.2) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev && prev(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= mix(${(1 - strength).toFixed(2)}, 1.0, smoothstep(0.0, ${h.toFixed(1)}, vWY));`);
  };
  m.customProgramCacheKey = () => 'gao' + strength + h;
  return m;
}
function wetSurface(m, puddleTex) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = SH.wet; sh.uniforms.uPud = { value: puddleTex };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet; uniform sampler2D uPud;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat pud = smoothstep(.35,.7,texture2D(uPud, vMapUv * .31).r) * uWet;\ndiffuseColor.rgb *= mix(1.0, .55, uWet) * mix(1.0, .7, pud);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, roughnessFactor * .45, uWet); roughnessFactor = mix(roughnessFactor, .03, pud);');
  };
  m.customProgramCacheKey = () => 'wet';
  return m;
}
function windSway(m, amp = .12, hMin = 0) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev && prev(sh, r); sh.uniforms.uTime = SH.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz;
      #else
      vec3 ip = vec3(0.);
      #endif
      float sw = max(position.y - ${hMin.toFixed(2)}, 0.0);
      transformed.x += sin(uTime * 1.7 + ip.x * .37 + ip.z * .21) * ${amp.toFixed(3)} * sw;
      transformed.z += cos(uTime * 1.3 + ip.z * .41) * ${amp.toFixed(3)} * .7 * sw;`);
  };
  m.customProgramCacheKey = () => 'wind' + amp + hMin;
  return m;
}

// convert simple Lambert materials to PBR (keeps colour, maps, emissive)
const stdCache = new Map();
function toStd(m) {
  if (!Q.pbr || !m || !m.isMeshLambertMaterial) return m;
  if (stdCache.has(m)) return stdCache.get(m);
  const n = new THREE.MeshStandardMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, depthWrite: m.depthWrite, side: m.side, vertexColors: m.vertexColors, flatShading: m.flatShading, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, roughness: .82, metalness: 0 });
  if (m.onBeforeCompile && m.customProgramCacheKey) { n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; }
  n.userData.from = m; stdCache.set(m, n); return n;
}
function upgradeMats(root) { if (!Q.pbr) return; root.traverse(o => { if (!o.isMesh) return; o.material = Array.isArray(o.material) ? o.material.map(toStd) : toStd(o.material); }); }

/* ---------- sky reflections (environment map) ---------- */
const envScene = new THREE.Scene();
const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), sky.material); envScene.add(envSky);
const envGround = new THREE.Mesh(new THREE.CircleGeometry(49, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a3a3c })); envGround.position.y = -2; envScene.add(envGround);
const pmrem = Q.env ? new THREE.PMREMGenerator(renderer) : null; let envRT = null, envT = 0, envNight = -1;
function updEnv(dt, force) {
  if (!pmrem) return; envT -= dt;
  if (!force && envT > 0 && Math.abs(envNight - TOD.night - TOD.rain) < .08) return;
  envT = 6; envNight = TOD.night + TOD.rain;
  envGround.material.color.setRGB(.18, .18, .19).multiplyScalar(1 - TOD.night * .8);
  const old = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 200, { size: Q.env }); scene.environment = envRT.texture;
  scene.environmentIntensity = indoorSky ? .35 : 1 - TOD.night * .55; if (old) old.dispose();
}

/* ---------- post processing ---------- */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: .28 }, uSat: { value: 1.12 }, uCon: { value: 1.06 }, uTint: { value: new THREE.Color(1.0, .99, .96) }, uRain: { value: 0 }, uTime: SH.time },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uCon, uRain, uTime; uniform vec3 uTint; varying vec2 vUv;
    void main(){ vec2 uv = vUv;
      vec4 c = texture2D(tDiffuse, uv);
      float l = dot(c.rgb, vec3(.2126,.7152,.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb = (c.rgb - .5) * uCon + .5;
      c.rgb *= uTint;
      vec2 d = uv - .5; c.rgb *= 1. - dot(d, d) * uVig * 2.2;
      gl_FragColor = c; }`
};
if (Q.post) {
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: Q.msaa });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .45, .55, .92);
  composer.addPass(bloomPass);
  gradePass = new ShaderPass(GradeShader); composer.addPass(gradePass);
  composer.addPass(new OutputPass());
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
}
function updPost() {
  if (!bloomPass) return;
  const n = TOD.night;
  bloomPass.strength = .25 + n * .32 + TOD.rain * .08; bloomPass.threshold = .92 - n * .1; bloomPass.radius = .45;
  gradePass.uniforms.uSat.value = 1.12 - TOD.rain * .25; gradePass.uniforms.uTint.value.setRGB(1 - n * .06, 1 - n * .02, .96 + n * .08);
}

const TOD = { t: 10 / 24, speed: 1 / (20 * 60), night: 0, weather: 'clear', rain: 0, wetT: 0 };
const C = (h) => new THREE.Color(h);
const SKYK = [ // [time, top, horizon, sunColor, sunInt, hemiInt, fog]
  [0.00, C(0x050a1c), C(0x14203d), C(0x6680cc), .0, .55],
  [0.22, C(0x0a1432), C(0x26304f), C(0x8899cc), .0, .6],
  [0.27, C(0x3a5fa0), C(0xff9a6a), C(0xffb070), .8, .7],
  [0.33, C(0x4a8ee0), C(0xbfe3ff), C(0xfff1d6), 2.2, 1.1],
  [0.70, C(0x4a8ee0), C(0xbfe3ff), C(0xfff1d6), 2.2, 1.1],
  [0.76, C(0x40609e), C(0xff8a50), C(0xff9c5a), .9, .75],
  [0.81, C(0x0e1838), C(0x2a2a48), C(0x8899cc), .0, .6],
  [1.00, C(0x050a1c), C(0x14203d), C(0x6680cc), .0, .55],
];
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color();
let sunInt = 2.2, hemiInt = 1.1;
function skyAt(t) {
  let i = 0; while (i < SKYK.length - 2 && SKYK[i + 1][0] <= t) i++;
  const a = SKYK[i], b = SKYK[i + 1], k = smooth(clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
  _c1.copy(a[1]).lerp(b[1], k); _c2.copy(a[2]).lerp(b[2], k); _c3.copy(a[3]).lerp(b[3], k);
  sunInt = lerp(a[4], b[4], k); hemiInt = lerp(a[5], b[5], k);
}
const nightListeners = [];
let indoorSky = false;
function updSky(dt, px, pz) {
  TOD.t = (TOD.t + dt * TOD.speed) % 1;
  skyAt(TOD.t);
  const ang = (TOD.t - .25) * Math.PI * 2; // sunrise at .25
  const sd = V3(Math.cos(ang) * .8, Math.sin(ang), .45).normalize();
  const night = clamp(1 - (sd.y + .08) * 4, 0, 1); TOD.night = night;
  const wet = TOD.rain; const dim = 1 - wet * .35;
  _c1.multiplyScalar(dim); _c2.lerp(C(0x8c96a3), wet * .6);
  skyU.top.value.copy(_c1); skyU.hor.value.copy(_c2); skyU.sunCol.value.copy(_c3).multiplyScalar(1 - wet); skyU.night.value = night * (1 - wet);
  // moon light at night: sun dir flips
  const ld = sd.y > -.05 ? sd : V3(-sd.x, -sd.y, -sd.z);
  skyU.sunDir.value.copy(sd);
  sun.color.copy(sd.y > -.05 ? _c3 : C(0x8899cc));
  sun.intensity = (sd.y > -.05 ? sunInt : .55) * (1 - wet * .6);
  hemi.intensity = hemiInt * (1 - wet * .25) * (Q.pbr && !indoorSky ? .45 : 1);
  hemi.color.copy(_c2).lerp(C(0xffffff), .4);
  if (!indoorSky) { scene.fog.color.copy(_c2); scene.fog.far = 240 - wet * 90 - night * 40; scene.fog.near = 60 - wet * 30; }
  sun.position.set(px + ld.x * 150, ld.y * 150, pz + ld.z * 150); sun.target.position.set(px, 0, pz);
  sky.position.set(px, 0, pz);
  for (const c of clouds) { c.position.x += dt * 2; if (c.position.x > px + 500) c.position.x -= 1000; if (c.position.x < px - 500) c.position.x += 1000; }
  cloudMat.opacity = .85 - night * .55 + wet * .15; cloudMat.color.setScalar(1 - night * .7 - wet * .35);
  SH.wet.value = clamp(TOD.rain * 1.3, 0, 1);
  for (const f of nightListeners) f(night);
  for (const [a, b] of stdCache) if (a.emissiveMap || a.emissiveIntensity !== 1) b.emissiveIntensity = a.emissiveIntensity;
}

/* ---------- canvas textures ---------- */
function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = isMobile ? 4 : 8; return t;
}
function noise(g, w, h, a, n = 900, s = 2) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, s, s); } }
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }

/* ---------- geometry batch ---------- */
class GeoBatch {
  constructor() { this.p = []; this.n = []; this.uv = []; this.idx = []; }
  quad(a, b, c, d, nrm, uvs) {
    const i = this.p.length / 3;
    for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) this.n.push(nrm[0], nrm[1], nrm[2]);
    for (const u of uvs) this.uv.push(u[0], u[1]);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  boxSides(x0, x1, y0, y1, z0, z1, tw = 4, th = 3.5, uo = 0) {
    const W = (x1 - x0) / tw, D = (z1 - z0) / tw, v0 = y0 / th, v1 = y1 / th, u = uo;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[u, v0], [u + W, v0], [u + W, v1], [u, v1]]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[u, v0], [u + W, v0], [u + W, v1], [u, v1]]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[u, v0], [u + D, v0], [u + D, v1], [u, v1]]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[u, v0], [u + D, v0], [u + D, v1], [u, v1]]);
  }
  top(x0, x1, y, z0, z1, ts = 8) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [[x0 / ts, z1 / ts], [x1 / ts, z1 / ts], [x1 / ts, z0 / ts], [x0 / ts, z0 / ts]]); }
  box(x0, x1, y0, y1, z0, z1, tw = 4, th = 4) { this.boxSides(x0, x1, y0, y1, z0, z1, tw, th); this.top(x0, x1, y1, z0, z1, tw); }
  flat(x0, x1, y, z0, z1, u0, u1, v0, v1) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
  mesh(mat, shadow = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } return m;
  }
}

/* ---------- collision grid (static AABBs) ---------- */
const CELL = 16, grid = new Map(), colliders = [];
function addBox(minx, maxx, minz, maxz, h = 100, tag = null, y0 = 0) {
  const b = { minx, maxx, minz, maxz, h, tag, y0 }; colliders.push(b);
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
function collideCircle(o, r, y = 0) {
  let hit = false;
  for (const b of boxesNear(o.x, o.z, r)) {
    if (y > b.h || y < b.y0 - 1) continue;
    const cx = clamp(o.x, b.minx, b.maxx), cz = clamp(o.z, b.minz, b.maxz);
    const dx = o.x - cx, dz = o.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      hit = true;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); o.x = cx + dx / d * r; o.z = cz + dz / d * r; }
      else {
        const e = [o.x - b.minx, b.maxx - o.x, o.z - b.minz, b.maxz - o.z]; const m = Math.min(...e);
        if (m === e[0]) o.x = b.minx - r; else if (m === e[1]) o.x = b.maxx + r; else if (m === e[2]) o.z = b.minz - r; else o.z = b.maxz + r;
      }
    }
  }
  return hit;
}
function pointBlocked(x, z, y = 1) { for (const b of boxesNear(x, z, 0)) if (y < b.h && y >= b.y0 - .01 && x > b.minx && x < b.maxx && z > b.minz && z < b.maxz) return b; return null; }
function los(ax, az, bx, bz, y = 1.4) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.5);
  for (let i = 1; i < n; i++) { const t = i / n; if (pointBlocked(ax + (bx - ax) * t, az + (bz - az) * t, y)) return false; }
  return true;
}
// ray vs boxes (2D march) -> {d, nx, nz} or null
function rayBoxes(x, z, dx, dz, maxD, y = 1.4) {
  let px = x, pz = z;
  for (let d = .5; d < maxD; d += .5) {
    const qx = x + dx * d, qz = z + dz * d; const b = pointBlocked(qx, qz, y);
    if (b) { // normal
      const e = [Math.abs(qx - b.minx), Math.abs(b.maxx - qx), Math.abs(qz - b.minz), Math.abs(b.maxz - qz)], m = Math.min(...e);
      const n = m === e[0] ? [-1, 0] : m === e[1] ? [1, 0] : m === e[2] ? [0, -1] : [0, 1];
      const hx = n[0] ? (n[0] < 0 ? b.minx : b.maxx) : qx, hz = n[1] ? (n[1] < 0 ? b.minz : b.maxz) : qz;
      return { d, x: hx, z: hz, nx: n[0], nz: n[1], b };
    }
    px = qx; pz = qz;
  }
  return null;
}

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
const shopTex = groundAO(pbr('shop', { orm: true, ao: false, emis: 'shop_e.jpg', ns: 1.2 }), .3, 1.5);
const roofMat = pbr('roof', { rough: .95 });
const concreteMat = pbr('concrete', { rough: .9 });
const asphaltMat = Q.pbr ? wetSurface(pbr('asphalt', { rep: 70, orm: true, ao: false, ns: .8 }), TX('asphalt_orm.jpg', 70)) : pbr('asphalt', { rep: 70 });
const sidewalkMat = Q.pbr ? wetSurface(pbr('sidewalk', { orm: true, ns: 1 }), TX('asphalt_orm.jpg', 70)) : pbr('sidewalk');
const grassMat = (rep) => pbr('grass', { rep, ns: .7, rough: .95 });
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
  const g = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 14, 2 * HALF + 14), asphaltMat);
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; city.add(g);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), grassMat(140));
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
      const w = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, .1, 24), waterMat); w.position.set(cx, .95, cz); city.add(w);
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
city.add(curbB.mesh(pbr('concrete', { color: 0xd8d2c8 })));
{ const m = sideTopB.mesh(sidewalkMat, false); m.receiveShadow = true; city.add(m); }
facB.forEach((b, i) => { if (b.p.length) city.add(b.mesh(facadeMats[i])); });
if (shopB.p.length) city.add(shopB.mesh(shopTex));
city.add(roofB.mesh(roofMat)); city.add(parapetB.mesh(concreteMat)); city.add(roofStuff.mesh(concreteMat));
{ const m = parkB.mesh(grassMat(1), false); m.receiveShadow = true; city.add(m);
  const pm = pathB.mesh(sidewalkMat, false); pm.receiveShadow = true; city.add(pm); }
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
instanced(new THREE.CylinderGeometry(.18, .28, 3, 7), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: .95 }) : new THREE.MeshLambertMaterial({ color: 0x6d4c41 }), treeSpots, (o, p, i) => { o.position.set(p[0], 1.6, p[1]); o.scale.set(1, treeScale[i], 1); });
const crownGeo = new THREE.IcosahedronGeometry(1.6, 1);
{ const pos = crownGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const k = 1 + (Math.sin(i * 12.9898) * 43758.5 % 1) * .18; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * .9, pos.getZ(i) * k); } crownGeo.computeVertexNormals(); }
const leafMat = Q.pbr ? new THREE.MeshStandardMaterial({ map: TX('leaves.png', 1, true), alphaTest: .5, side: THREE.DoubleSide, roughness: .85 }) : new THREE.MeshLambertMaterial({ map: TX('leaves.png', 1, true), alphaTest: .5, side: THREE.DoubleSide });
windSway(leafMat, .05, 2.5);
const innerMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x2f6b28, roughness: .9, flatShading: true }) : new THREE.MeshLambertMaterial({ color: 0x3f8f3a, flatShading: true });
windSway(innerMat, .03, 2.5);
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

/* grass blades in parks (instanced, wind) */
if (Q.grass) {
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute([-.05, 0, 0, .05, 0, 0, .025, .25, 0, -.025, .25, 0, 0, .5, .02], 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute([0, .3, 1, 0, .3, 1, 0, .5, 1, 0, .5, 1, 0, 1, .3], 3));
  bg.setAttribute('color', new THREE.Float32BufferAttribute([.18, .32, .1, .18, .32, .1, .35, .55, .2, .35, .55, .2, .55, .75, .3], 3));
  bg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
  const gm = windSway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), .22, 0);
  const areas = ['park', 'park2'].map(k => POI[k]).filter(Boolean);
  const per = Math.floor(Q.grass / areas.length);
  for (const a of areas) {
    const im = new THREE.InstancedMesh(bg, gm, per), o = new THREE.Object3D(); let n = 0;
    for (let t = 0; t < per * 3 && n < per; t++) {
      const x = a.x + rand(-27, 27), z = a.z + rand(-27, 27);
      if (Math.abs(x - a.x) < 2 || Math.abs(z - a.z) < 2) continue;
      if (POI.fountain && Math.hypot(x - POI.fountain.x, z - POI.fountain.z) < 5) continue;
      if (rampY(x, z) > 0) continue;
      o.position.set(x, .24, z); o.rotation.set(rand(-.2, .2), rand(0, 6.28), rand(-.2, .2)); o.scale.set(rand(.8, 1.4), rand(.6, 1.5), 1); o.updateMatrix();
      im.setMatrixAt(n, o.matrix); im.setColorAt(n, _c1.setHSL(rand(.22, .3), rand(.4, .6), rand(.4, .6))); n++;
    }
    im.count = n; im.receiveShadow = true; im.computeBoundingSphere(); city.add(im);
  }
}

/* =================== AUDIO =================== */
let AC = null, master = null, sfxBus = null;
const loops = {};
const music = new Audio('music.mp3'); music.loop = true; music.volume = .3;
let noiseBuf = null;
function noiseBuffer() { if (noiseBuf) return noiseBuf; const n = AC.sampleRate * 1; noiseBuf = AC.createBuffer(1, n, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return noiseBuf; }
function mkLoop(name, kind, f, q = 1) {
  const g = AC.createGain(); g.gain.value = 0; g.connect(master);
  let src, filt = AC.createBiquadFilter(); filt.type = kind === 'noise' ? 'bandpass' : 'lowpass'; filt.frequency.value = f; filt.Q.value = q;
  if (kind === 'noise') { src = AC.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true; }
  else { src = AC.createOscillator(); src.type = kind; src.frequency.value = f; filt.frequency.value = 900; }
  src.connect(filt); filt.connect(g); src.start();
  loops[name] = { g, src, filt };
}
function audioInit() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = .7; master.connect(AC.destination);
  mkLoop('engine', 'sawtooth', 60); mkLoop('engine2', 'square', 30); mkLoop('siren', 'triangle', 700);
  mkLoop('skid', 'noise', 1800, 3); mkLoop('rain', 'noise', 3000, .3); mkLoop('rotor', 'noise', 120, .8); mkLoop('wind', 'noise', 500, .5);
}
function setLoop(name, vol, freq) { const l = loops[name]; if (!l) return; l.g.gain.setTargetAtTime(vol, AC.currentTime, .05); if (freq !== undefined) { if (l.src.frequency) l.src.frequency.setTargetAtTime(freq, AC.currentTime, .05); else l.filt.frequency.setTargetAtTime(freq, AC.currentTime, .05); } }
function sfx(type, vol = 1) {
  if (!AC) return; const t = AC.currentTime; vol = clamp(vol, 0, 1.4); if (vol < .03) return;
  const g = AC.createGain(); g.connect(master);
  const noiseHit = (dur, f, q = 1, v = .8, type = 'bandpass') => { const s = AC.createBufferSource(); s.buffer = noiseBuffer(); const bp = AC.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q; s.connect(bp); bp.connect(g); g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.start(t, Math.random() * .3); s.stop(t + dur); };
  const tone = (f1, f2, dur, type = 'square', v = .25, d = 0) => { const o = AC.createOscillator(); const gg = AC.createGain(); gg.connect(master); o.type = type; o.frequency.setValueAtTime(f1, t + d); o.frequency.exponentialRampToValueAtTime(f2, t + d + dur); o.connect(gg); gg.gain.setValueAtTime(0, t); gg.gain.setValueAtTime(v * vol, t + d); gg.gain.exponentialRampToValueAtTime(.001, t + d + dur); o.start(t + d); o.stop(t + d + dur); };
  switch (type) {
    case 'pistol': noiseHit(.22, 1200, .6, 1.1); tone(180, 60, .12, 'square', .2); break;
    case 'smg': noiseHit(.1, 1700, .7, .9); tone(160, 70, .06, 'square', .12); break;
    case 'shotgun': noiseHit(.45, 600, .4, 1.4); tone(120, 40, .25, 'sawtooth', .3); break;
    case 'rpg': noiseHit(.6, 900, .5, .9, 'lowpass'); break;
    case 'punch': noiseHit(.08, 300, 1, 1); break;
    case 'bat': noiseHit(.1, 500, 2, 1.1); tone(200, 90, .1, 'triangle', .3); break;
    case 'hit': noiseHit(.12, 500, 2, .7); break;
    case 'ric': tone(2400, 1200, .12, 'sine', .08); break;
    case 'crash': noiseHit(.5, 220, .5, 1.3); noiseHit(.25, 1600, 1, .5); break;
    case 'metal': noiseHit(.2, 2500, 4, .5); tone(700, 500, .2, 'triangle', .1); break;
    case 'glass': noiseHit(.4, 5000, 2, .7); tone(3200, 2600, .3, 'sine', .08); break;
    case 'boom': noiseHit(1.6, 70, .3, 2); noiseHit(.5, 400, .5, .8); break;
    case 'thud': noiseHit(.15, 120, 1, .9); break;
    case 'cash': tone(900, 1800, .15, 'square', .14); tone(1300, 2400, .2, 'square', .1, .09); break;
    case 'horn': tone(420, 410, .45, 'square', .18); tone(520, 510, .45, 'square', .12); break;
    case 'jump': tone(300, 600, .15, 'triangle', .2); break;
    case 'door': noiseHit(.25, 900, 3, .5); break;
    case 'click': tone(1200, 800, .05, 'square', .08); break;
    case 'ring': for (let i = 0; i < 3; i++) { tone(880, 880, .2, 'sine', .2, i * .45); tone(660, 660, .2, 'sine', .2, i * .45 + .22); } break;
    case 'scream': tone(900 + Math.random() * 400, 450, .6, 'sawtooth', .07); break;
    case 'star': tone(500, 1000, .3, 'triangle', .2); break;
    case 'win': tone(523, 523, .15, 'triangle', .25); tone(659, 659, .15, 'triangle', .25, .15); tone(784, 1046, .4, 'triangle', .25, .3); break;
    case 'donate': tone(1046, 1046, .12, 'sine', .25); tone(1568, 1568, .25, 'sine', .25, .12); break;
    case 'pickup': tone(600, 1200, .18, 'triangle', .22); break;
    case 'splash': noiseHit(.5, 2500, .4, .4, 'highpass'); break;
  }
}
const volAt = (x, z) => clamp(1 - Math.hypot(x - P.x, z - P.z) / 70, 0, 1);

/* =================== MATERIAL CACHE =================== */
const matCache = new Map();
const lam = c => { if (!matCache.has(c)) matCache.set(c, Q.pbr ? new THREE.MeshStandardMaterial({ color: c, roughness: .8 }) : new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };
const basic = c => { const k = 'b' + c; if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({ color: c })); return matCache.get(k); };

/* =================== SOFT PARTICLES (one draw call per pool) =================== */
class SoftPool {
  constructor(n, tex, additive) {
    this.n = n; this.i = 0; this.life = new Float32Array(n); this.max = new Float32Array(n); this.vel = new Float32Array(n * 3); this.grow = new Float32Array(n); this.s0 = new Float32Array(n); this.a0 = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3).fill(-9999); this.col = new Float32Array(n * 3); this.al = new Float32Array(n); this.sz = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.al, 1)); g.setAttribute('size', new THREE.BufferAttribute(this.sz, 1));
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, scale: { value: innerHeight / 2 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute float alpha; attribute float size; attribute vec3 color; varying float vA; varying vec3 vC; uniform float scale; void main(){ vA=alpha; vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize = size*scale/ -mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying float vA; varying vec3 vC; void main(){ vec4 t=texture2D(map, gl_PointCoord); gl_FragColor=vec4(vC*t.rgb, t.a*vA); if(gl_FragColor.a<.01) discard; }' });
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, col, size, life, alpha = 1, grow = 1) {
    const i = this.i = (this.i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    _c1.setHex(col); this.col[i * 3] = _c1.r; this.col[i * 3 + 1] = _c1.g; this.col[i * 3 + 2] = _c1.b;
    this.life[i] = this.max[i] = life; this.s0[i] = size; this.sz[i] = size; this.a0[i] = alpha; this.al[i] = alpha; this.grow[i] = grow;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt; const k = this.life[i] / this.max[i];
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; this.al[i] = 0; continue; }
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3] *= .97; this.vel[i * 3 + 2] *= .97;
      this.sz[i] = this.s0[i] * (1 + (1 - k) * this.grow[i]); this.al[i] = this.a0[i] * Math.min(1, k * 2.5) * Math.min(1, (1 - k) * 12 + .3);
    }
    const a = this.pts.geometry.attributes; a.position.needsUpdate = a.alpha.needsUpdate = a.size.needsUpdate = a.color.needsUpdate = true;
    this.pts.material.uniforms.scale.value = innerHeight * renderer.getPixelRatio() / 2 / Math.tan(camera.fov * Math.PI / 360) / 1.6;
  }
}
const smokeP = new SoftPool(260, smokeTex, false), fireP = new SoftPool(220, glowTex, true);
function smoke(x, y, z, col = 0x555555, size = 3, life = 1.6) { smokeP.emit(x + rand(-.4, .4), y, z + rand(-.4, .4), rand(-.4, .4), rand(1.5, 3), rand(-.4, .4), col, size, life, .55, 1.6); }
function fire(x, y, z, size = 1.6) { fireP.emit(x + rand(-.5, .5), y, z + rand(-.5, .5), rand(-.3, .3), rand(2, 4), rand(-.3, .3), pick([0xff6f00, 0xffab00, 0xff3d00]), size, rand(.35, .7), .9, -.4); }
function glowAt(x, y, z, col, size, life = .06) { fireP.emit(x, y, z, 0, 0, 0, col, size, life, 1, 0); }

/* chunks: blood drops, debris, glass (instanced boxes) */
const CH_N = 300, chunkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), CH_N);
chunkMesh.frustumCulled = false; chunkMesh.castShadow = false; scene.add(chunkMesh);
const chunks = []; for (let i = 0; i < CH_N; i++) { chunks.push({ life: 0, p: V3(), v: V3(), r: V3(), w: V3(), s: 1, grav: 18 }); chunkMesh.setColorAt(i, _c1.setHex(0xffffff)); }
let chI = 0; const _o = new THREE.Object3D();
function chunk(x, y, z, vx, vy, vz, col, size = .12, life = 1, grav = 18) {
  const c = chunks[chI]; const i = chI; chI = (chI + 1) % CH_N;
  c.life = life; c.p.set(x, y, z); c.v.set(vx, vy, vz); c.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); c.s = size; c.grav = grav;
  chunkMesh.setColorAt(i, _c1.setHex(col)); chunkMesh.instanceColor.needsUpdate = true;
}
function updChunks(dt) {
  for (let i = 0; i < CH_N; i++) {
    const c = chunks[i];
    if (c.life > 0) {
      c.life -= dt; c.v.y -= c.grav * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt);
      const gy = groundY(c.p.x, c.p.z) + c.s / 2; if (c.p.y < gy) { c.p.y = gy; c.v.multiplyScalar(.4); c.v.y = 0; c.w.multiplyScalar(.5); }
      _o.position.copy(c.p); _o.rotation.set(c.r.x, c.r.y, c.r.z); _o.scale.setScalar(c.life > 0 ? c.s * Math.min(1, c.life * 3) : 0);
    } else _o.scale.setScalar(0), _o.position.set(0, -999, 0);
    _o.updateMatrix(); chunkMesh.setMatrixAt(i, _o.matrix);
  }
  chunkMesh.instanceMatrix.needsUpdate = true;
}
function blood(x, y, z, n = 10, dx = 0, dz = 0) { for (let i = 0; i < n; i++) chunk(x, y, z, rand(-2.5, 2.5) + dx * 3, rand(1, 4.5), rand(-2.5, 2.5) + dz * 3, pick([0xb71c1c, 0x8b0000, 0xd32f2f]), rand(.06, .14), rand(.5, 1)); }
function sparks(x, y, z, n = 6) { for (let i = 0; i < n; i++) fireP.emit(x, y, z, rand(-5, 5), rand(1, 5), rand(-5, 5), pick([0xffeb3b, 0xffa000]), .35, .25, 1, -.5); }
function glassBurst(x, y, z, n = 18) { for (let i = 0; i < n; i++) chunk(x + rand(-.6, .6), y + rand(-.3, .3), z + rand(-.6, .6), rand(-4, 4), rand(1, 4), rand(-4, 4), pick([0xbfe9ff, 0x9fd3f5, 0xe1f5fe]), rand(.05, .12), rand(.8, 1.6)); }
function debris(x, y, z, col, n = 8, f = 6) { for (let i = 0; i < n; i++) chunk(x, y, z, rand(-f, f), rand(2, f * 1.5), rand(-f, f), col, rand(.12, .35), rand(1.2, 2.5)); }

/* decals (instanced) */
class DecalPool {
  constructor(n, tex, opts = {}) {
    this.n = n; this.i = 0;
    const g = new THREE.PlaneGeometry(1, 1);
    this.m = new THREE.InstancedMesh(g, new (Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial)({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, ...opts }), n);
    this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = 2;
    for (let i = 0; i < n; i++) { _o.position.set(0, -999, 0); _o.scale.setScalar(0); _o.updateMatrix(); this.m.setMatrixAt(i, _o.matrix); }
    scene.add(this.m);
  }
  add(x, y, z, nx, ny, nz, s, rot = rand(0, 6)) {
    _o.position.set(x + nx * .02, y + ny * .02, z + nz * .02); if (ny > .9) _o.rotation.set(-Math.PI / 2, 0, rot); else { _o.rotation.set(0, 0, 0); _o.lookAt(x + nx, y + ny, z + nz); _o.rotateZ(rot); } _o.scale.set(s, s, 1); _o.updateMatrix();
    this.m.setMatrixAt(this.i, _o.matrix); this.m.instanceMatrix.needsUpdate = true; this.i = (this.i + 1) % this.n;
  }
}
const bloodD = new DecalPool(50, bloodTex), holeD = new DecalPool(80, holeTex), scorchD = new DecalPool(20, scorchTex), skidD = new DecalPool(500, skidTex, { opacity: .8 });
function bloodPool(x, z, s = 2) { bloodD.add(x, groundY(x, z) + .03, z, 0, 1, 0, s); }
function skid(x, z, yaw) { _o.position.set(x, groundY(x, z) + .03, z); _o.rotation.set(-Math.PI / 2, 0, yaw); _o.scale.set(.28, .9, 1); _o.updateMatrix(); skidD.m.setMatrixAt(skidD.i, _o.matrix); skidD.m.instanceMatrix.needsUpdate = true; skidD.i = (skidD.i + 1) % skidD.n; }

/* tracers & muzzle */
const tracerGeo = new THREE.BufferGeometry(); const TRN = 40; const trPos = new Float32Array(TRN * 6).fill(0); tracerGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
const tracerLines = new THREE.LineSegments(tracerGeo, new THREE.LineBasicMaterial({ color: 0xfff59d, transparent: true, opacity: .85 })); tracerLines.frustumCulled = false; scene.add(tracerLines);
const trLife = new Float32Array(TRN); let trI = 0;
function tracer(a, b) { const i = trI; trI = (trI + 1) % TRN; trPos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); trLife[i] = .06; tracerGeo.attributes.position.needsUpdate = true; glowAt(a.x, a.y, a.z, 0xffd54a, 1.1, .05); }
function updTracers(dt) { let ch = false; for (let i = 0; i < TRN; i++) if (trLife[i] > 0) { trLife[i] -= dt; if (trLife[i] <= 0) { trPos.fill(0, i * 6, i * 6 + 6); ch = true; } } if (ch) tracerGeo.attributes.position.needsUpdate = true; }

/* markers */
function makeMarker(col = 0xffd54a, r = 1.6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.4, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide }));
  const ar = new THREE.Mesh(new THREE.ConeGeometry(.5, .9, 4), basic(col)); ar.rotation.x = Math.PI; ar.position.y = 3.2; m.add(ar); m.userData.ar = ar;
  scene.add(m); return m;
}
const doorMarkers = [];
function initDoorMarkers() {
  for (const d of doors) {
    if (d.kind === 'none') continue;
    const col = d.kind === 'shop' ? 0x29b6f6 : d.kind === 'mansion' ? 0xffd54a : 0x9ccc65;
    const m = makeMarker(col, .8); m.scale.y = .4; m.position.set(d.x, groundY(d.x, d.z) + .5, d.z); d.marker = m; doorMarkers.push(m);
  }
}

/* rain */
const RAIN_N = Q.rain;
const rainGeo = new THREE.BufferGeometry(); const rainPos = new Float32Array(RAIN_N * 6); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaecbe0, transparent: true, opacity: .5 })); rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
const rainV = new Float32Array(RAIN_N * 3);
function updRain(dt, cx, cy, cz) {
  rainLines.visible = TOD.rain > .05; if (!rainLines.visible) return;
  rainLines.material.opacity = .45 * TOD.rain;
  for (let i = 0; i < RAIN_N; i++) {
    let x = rainPos[i * 6], y = rainPos[i * 6 + 1], z = rainPos[i * 6 + 2];
    y -= 28 * dt; x += 2 * dt;
    if (y < 0 || Math.abs(x - cx) > 30 || Math.abs(z - cz) > 30) { x = cx + rand(-30, 30); z = cz + rand(-30, 30); y = cy + rand(-5, 22); if (y < 0) y = rand(5, 20); }
    rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z; rainPos[i * 6 + 3] = x - .06; rainPos[i * 6 + 4] = y + .7; rainPos[i * 6 + 5] = z;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

/* labels / bubbles / toasts */
const labelsEl = $('#labels'); const bubbles = [];
const _v = new THREE.Vector3();
function bubble(obj, text, dur = 2.5, cls = 'bub', yoff = 2.5) {
  const el = document.createElement('div'); el.className = cls; el.textContent = text; labelsEl.appendChild(el);
  const b = { obj, el, t: dur, yoff }; bubbles.push(b); return b;
}
function updBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]; b.t -= dt;
    if (b.t <= 0 || (b.obj.dead && b.el.className === 'tag') || b.obj.removed) { b.el.remove(); bubbles.splice(i, 1); continue; }
    const p = b.obj.rd && b.obj.rd.on ? b.obj.rd.pts[0].p : null;
    _v.set(p ? p.x : b.obj.x, (p ? p.y - 1.6 : (b.obj.y || 0)) + b.yoff, p ? p.z : b.obj.z).project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1 || Math.hypot(b.obj.x - camera.position.x, b.obj.z - camera.position.z) > 60) { b.el.style.display = 'none'; continue; }
    b.el.style.display = ''; b.el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; b.el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
  }
}
function toast(html, cls = '', dur = 3200) {
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.innerHTML = html; $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), dur); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}

/* =================== HUMANS: instanced rig + procedural animation + verlet ragdoll =================== */
const humans = [];
const BODY_CAP = 2400, HEAD_CAP = 140;
const fabricN = Q.pbr ? TX('concrete_n.jpg', 1) : null;
const bodyGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 1, 2, 1); return g; })();
const bodyMesh = new THREE.InstancedMesh(bodyGeo, Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .78, normalMap: fabricN, normalScale: new THREE.Vector2(.35, .35) }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), BODY_CAP);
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
const headMats = [0, 1, 2, 3, 4, 5].map(i => i === 4 ? new HM(Q.pbr ? { map: faceTex, roughness: .6 } : { map: faceTex }) : new HM(Q.pbr ? { color: 0xffffff, roughness: .6 } : { color: 0xffffff }));
const headMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), headMats, HEAD_CAP);
for (const m of [bodyMesh, headMesh]) { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; m.setColorAt(0, new THREE.Color()); scene.add(m); }

const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xf5d0b0];
const SHIRTS = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0xff7043, 0x546e7a, 0xf5f5f5, 0x212121, 0x00acc1, 0xec407a, 0x795548, 0x9ccc65];
const PANTS = [0x263238, 0x1a237e, 0x4e342e, 0x37474f, 0x212121, 0x5d4037, 0x3949ab];
const HAIRS = [0x3e2723, 0x212121, 0x795548, 0xfdd835, 0x5d4037, 0xbdbdbd, 0xbf360c];
const SHOES = [0x212121, 0xf5f5f5, 0x4e342e, 0x263238];

function makeHuman(o = {}) {
  const col = { skin: o.skin ?? pick(SKINS), shirt: o.shirt ?? pick(SHIRTS), pants: o.pants ?? pick(PANTS), hair: o.hair ?? pick(HAIRS), shoe: o.shoe ?? pick(SHOES), cap: o.cap, stripe: o.stripes, sleeve: o.sleeve ?? o.shirt };
  if (col.sleeve === undefined) col.sleeve = col.shirt;
  const root = new THREE.Object3D();
  const B = {};
  const bone = (name, parent, x, y, z) => { const b = new THREE.Object3D(); b.position.set(x, y, z); (parent || root).add(b); B[name] = b; return b; };
  bone('hips', null, 0, .98, 0); bone('spine', B.hips, 0, .1, 0); bone('neck', B.spine, 0, .52, 0); bone('head', B.neck, 0, .06, 0);
  bone('shL', B.spine, -.28, .46, 0); bone('elL', B.shL, 0, -.31, 0); bone('shR', B.spine, .28, .46, 0); bone('elR', B.shR, 0, -.31, 0);
  bone('thL', B.hips, -.11, -.04, 0); bone('knL', B.thL, 0, -.45, 0); bone('thR', B.hips, .11, -.04, 0); bone('knR', B.thR, 0, -.45, 0);
  const parts = [];
  const part = (name, b, size, off, c, seg, head = false) => { const m = new THREE.Matrix4().compose(V3(...off), new THREE.Quaternion(), V3(...size)); parts.push({ name, b: B[b], m, c: new THREE.Color(c), size, off, seg, head }); };
  part('pelvis', 'hips', [.36, .22, .22], [0, 0, 0], col.pants, 'pelvis');
  part('chest', 'spine', [.46, .52, .25], [0, .26, 0], col.shirt, 'chest');
  part('neck', 'neck', [.12, .1, .12], [0, 0, 0], col.skin, 'neck');
  part('head', 'head', [.3, .32, .3], [0, .16, .01], col.skin, 'head', true);
  part('hair', 'head', [.32, .1, .32], [0, .33, -.01], col.hair, 'hair');
  part('hairB', 'head', [.32, .18, .06], [0, .22, -.14], col.hair, 'hairB');
  for (const s of ['L', 'R']) {
    const x = s === 'L' ? -1 : 1;
    part('ua' + s, 'sh' + s, [.14, .32, .15], [0, -.15, 0], col.sleeve, 'ua' + s);
    part('fa' + s, 'el' + s, [.12, .29, .13], [0, -.14, 0], col.sleeve, 'fa' + s);
    part('hand' + s, 'el' + s, [.1, .11, .11], [0, -.33, 0], col.skin, 'hand' + s);
    part('th' + s, 'th' + s, [.17, .45, .19], [0, -.22, 0], col.pants, 'th' + s);
    part('sh' + s, 'kn' + s, [.15, .43, .16], [0, -.21, 0], col.pants, 'sh' + s);
    part('shoe' + s, 'kn' + s, [.16, .1, .28], [0, -.46, .05], col.shoe, 'shoe' + s);
    if (col.stripe) part('st' + s, 'sh' + s, [.02, .31, .08], [x * .075, -.15, 0], col.stripe, 'ua' + s);
  }
  if (col.stripe) { part('zip', 'spine', [.05, .5, .02], [0, .26, .13], col.stripe, 'chest'); part('collar', 'spine', [.4, .06, .26], [0, .53, 0], col.stripe, 'chest'); }
  if (col.cap) { part('cap', 'head', [.34, .1, .34], [0, .36, 0], col.cap, 'hair'); part('visor', 'head', [.3, .03, .16], [0, .32, .22], col.cap, 'hair'); }
  if (o.vest) part('vest', 'spine', [.5, .4, .29], [0, .3, 0], o.vest, 'chest');
  part('gun', 'elR', [.07, .13, .4], [0, -.36, .14], 0x1b1b1b, 'handR');
  part('phone', 'elR', [.06, .14, .02], [.02, -.38, .06], 0x111111, 'handR');
  const h = { root, B, parts, col, anim: { mode: 'idle', speed: 0, ph: Math.random() * 6, t: 0, aim: 0, punch: 0, weapon: null, flinch: 0 }, rd: null, visible: true, gunOn: false, phoneOn: false, scale: o.scale || 1, carMat: null };
  root.scale.setScalar(h.scale);
  humans.push(h); return h;
}
function removeHuman(h) { const i = humans.indexOf(h); if (i >= 0) humans.splice(i, 1); }

/* ---------- procedural animation ---------- */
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
  // upper body overlays
  if (mode !== 'sit' && mode !== 'cower' && mode !== 'getup') {
    const w = a.weapon;
    if (a.aim > 0 && w && w !== 'fist' && w !== 'bat') {
      const two = w !== 'pistol';
      B.shR.rotation.x = -Math.PI / 2 - a.pitch; B.elR.rotation.x = 0; B.shR.rotation.z = two ? -.15 : 0;
      if (two) { B.shL.rotation.x = -1.35 - a.pitch; B.shL.rotation.z = .55; B.elL.rotation.x = -.5; B.spine.rotation.y = -.25; B.head.rotation.y = .2; }
      if (w === 'rpg') { B.shR.rotation.x = -1.2; B.elR.rotation.x = -1.6; B.shR.rotation.z = -.2; B.shL.rotation.x = -1.3; }
      if (a.recoil > 0) B.shR.rotation.x -= a.recoil * .5;
    }
    if (a.punch > 0) {
      const k = Math.sin((1 - a.punch / .28) * Math.PI);
      if (w === 'bat') { B.shR.rotation.x = -1.6; B.shR.rotation.y = 0; B.spine.rotation.y = lerp(1.1, -1.0, 1 - a.punch / .28); B.elR.rotation.x = -.3; B.shL.rotation.x = -1.2; B.shL.rotation.z = .6; }
      else { const R = a.punchSide ? B.shL : B.shR, E = a.punchSide ? B.elL : B.elR; R.rotation.x = -Math.PI / 2 * k - .2; E.rotation.x = -(1 - k) * 1.2; B.spine.rotation.y = (a.punchSide ? -.35 : .35) * k; }
    }
    if (a.flinch > 0) { B.spine.rotation.x -= a.flinch * .6; B.head.rotation.x -= a.flinch * .4; }
  }
  a.punch = Math.max(0, a.punch - dt); a.flinch = Math.max(0, a.flinch - dt * 3); a.recoil = Math.max(0, (a.recoil || 0) - dt * 8);
  h.gunOn = a.weapon && a.weapon !== 'fist' && (a.aim > 0 || a.weapon === 'bat'); h.phoneOn = mode === 'phone';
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
        if ((pt.name === 'gun') || pt.name === 'phone') continue;
        const sg = RD_SEG[pt.seg]; if (!sg) continue;
        if (pt.name.startsWith('st')) continue;
        segMatrix(_hm, pts[sg[0]].p, pts[sg[1]].p, _side, pt.size, sg[2]);
        if (pt.name === 'pelvis') _hm.setPosition(_vA.addVectors(pts[10].p, pts[13].p).multiplyScalar(.5).lerp(pts[3].p, .5));
        if (pt.head) { if (hi < HEAD_CAP) { headMesh.setMatrixAt(hi, _hm); headMesh.setColorAt(hi, pt.c); hi++; } }
        else if (bi < BODY_CAP) { bodyMesh.setMatrixAt(bi, _hm); bodyMesh.setColorAt(bi, pt.c); bi++; }
      }
      continue;
    }
    if (h.carMat) { h.root.matrixAutoUpdate = false; h.root.matrix.copy(h.carMat); h.root.matrixWorldNeedsUpdate = true; }
    else h.root.matrixAutoUpdate = true;
    h.root.updateMatrixWorld(true);
    for (const pt of h.parts) {
      if (pt.name === 'gun' && !h.gunOn) continue; if (pt.name === 'phone' && !h.phoneOn) continue;
      _hm.multiplyMatrices(pt.b.matrixWorld, pt.m);
      if (pt.name === 'gun' && h.anim.weapon) { const w = h.anim.weapon; const sc = w === 'bat' ? [.07, .07, 1.0] : w === 'shotgun' ? [.08, .12, .9] : w === 'uzi' ? [.08, .2, .42] : w === 'rpg' ? [.16, .16, 1.2] : [.07, .13, .32]; _tmpM.makeScale(sc[0] / .07, sc[1] / .13, sc[2] / .4); _hm.multiply(_tmpM); }
      if (pt.head) { if (hi < HEAD_CAP) { headMesh.setMatrixAt(hi, _hm); headMesh.setColorAt(hi, pt.c); hi++; } }
      else if (bi < BODY_CAP) { bodyMesh.setMatrixAt(bi, _hm); bodyMesh.setColorAt(bi, pt.c); bi++; }
    }
  }
  bodyMesh.count = bi; headMesh.count = hi;
  bodyMesh.instanceMatrix.needsUpdate = headMesh.instanceMatrix.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true; if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
}
function setHumanColor(h, name, hex) { for (const p of h.parts) if (p.name === name) p.c.setHex(hex); }

/* =================== CARS: models =================== */
const CARS = {
  sedan: { name: 'Лада Седан', L: 4.3, W: 1.8, belt: .95, roof: 1.42, cr: -1.45, cf: .75, rs: .45, fs: .6, hood: .08, wb: 2.5, mass: 1100, acc: 9, vmax: 34, grip: 15, steer: .55, hp: 100, price: 3000 },
  taxi: { name: 'Такси', L: 4.4, W: 1.82, belt: .95, roof: 1.42, cr: -1.45, cf: .75, rs: .45, fs: .6, hood: .08, wb: 2.6, mass: 1150, acc: 9.5, vmax: 35, grip: 15, steer: .55, hp: 100, col: 0xfdd835 },
  police: { name: 'Полиция', L: 4.7, W: 1.9, belt: .98, roof: 1.47, cr: -1.55, cf: .8, rs: .5, fs: .62, hood: .08, wb: 2.8, mass: 1500, acc: 13, vmax: 44, grip: 18, steer: .55, hp: 150, col: 0xf5f5f5 },
  sport: { name: 'Спорткар', L: 4.4, W: 1.95, belt: .8, roof: 1.18, cr: -1.3, cf: .55, rs: .7, fs: .75, hood: .1, wb: 2.6, mass: 1250, acc: 17, vmax: 55, grip: 20, steer: .5, hp: 90, price: 12000 },
  gelik: { name: 'Гелик Мелстроя', L: 4.7, W: 2.0, belt: 1.15, roof: 1.95, cr: -1.9, cf: .65, rs: .08, fs: .3, hood: .0, wb: 2.85, mass: 2400, acc: 12, vmax: 44, grip: 16, steer: .52, hp: 230, price: 25000, col: 0x111111, boxy: true },
  van: { name: 'Газель', L: 5.4, W: 2.05, belt: 1.2, roof: 2.45, cr: -2.6, cf: 1.6, rs: .02, fs: .55, hood: .25, wb: 3.3, mass: 2200, acc: 7, vmax: 28, grip: 13, steer: .5, hp: 160, boxy: true, vanBody: true },
  gt: { name: 'Мелстрой GT', L: 4.6, W: 2.0, belt: .72, roof: 1.1, cr: -1.25, cf: .5, rs: .8, fs: .8, hood: .12, wb: 2.7, mass: 1300, acc: 22, vmax: 66, grip: 23, steer: .5, hp: 110, col: 0xffb300 },
  swat: { name: 'Спецназ', L: 5.4, W: 2.1, belt: 1.25, roof: 2.5, cr: -2.6, cf: 1.5, rs: .02, fs: .4, hood: .2, wb: 3.3, mass: 3000, acc: 10, vmax: 36, grip: 16, steer: .5, hp: 320, boxy: true, vanBody: true, col: 0x1a237e },
};
const CAR_COLS = [0xc62828, 0x1565c0, 0x2e7d32, 0xeeeeee, 0x424242, 0x6a1b9a, 0xef6c00, 0x00838f, 0x9e9d24, 0x795548, 0x90a4ae, 0x0d47a1, 0x880e4f];
const STD = Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
const glassMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x0c141c, metalness: .9, roughness: .04, envMapIntensity: 1.4 }) : new THREE.MeshPhongMaterial({ color: 0x1c2a38, specular: 0x99aacc, shininess: 120 });
const plastic = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .55 }) : new THREE.MeshLambertMaterial({ color: 0x1d1d1d });
const chromeMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xdde3e6, metalness: 1, roughness: .12 }) : new THREE.MeshPhongMaterial({ color: 0xcfd8dc, specular: 0xffffff, shininess: 90 });
const burntMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 1 }) : new THREE.MeshLambertMaterial({ color: 0x1a1816 });
const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.3) }), tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, .05, .04) });
const WHEEL_CAP = 240;
const tireMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.37, .37, .26, 16).rotateZ(Math.PI / 2), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .92 }) : new THREE.MeshLambertMaterial({ color: 0x151515 }), WHEEL_CAP);
const rimMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .22, .28, 10).rotateZ(Math.PI / 2), chromeMat, WHEEL_CAP);
for (const m of [tireMesh, rimMesh]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
const geoCache = {};
function carGeos(type) {
  if (geoCache[type]) return geoCache[type];
  const T = CARS[type], L = T.L, W = T.W, hl = L / 2;
  const body = new THREE.Shape();
  if (T.vanBody) { body.moveTo(-hl, .32); body.lineTo(-hl, T.roof - .05); body.lineTo(T.cf - .2, T.roof - .05); body.lineTo(T.cf + .25, T.belt + .05); body.lineTo(hl - .1, T.belt - T.hood); body.lineTo(hl, T.belt - T.hood - .2); body.lineTo(hl, .32); }
  else { body.moveTo(-hl, .32); body.lineTo(-hl, T.belt - .12); body.lineTo(-hl + .2, T.belt); body.lineTo(T.cf, T.belt - .02); body.lineTo(hl - .25, T.belt - T.hood); body.lineTo(hl, T.belt - T.hood - .18); body.lineTo(hl, .32); }
  body.lineTo(-hl, .32);
  const bg = new THREE.ExtrudeGeometry(body, { depth: W, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, curveSegments: 4, steps: 3 });
  bg.translate(0, 0, -W / 2); bg.rotateY(-Math.PI / 2);
  const cab = new THREE.Shape(); const cr = T.cr, cf = T.cf;
  if (T.vanBody) { cab.moveTo(T.cf - .15, T.belt + .02); cab.lineTo(T.cf - .15, T.roof - .1); cab.lineTo(T.cf - .1, T.roof - .1); cab.lineTo(T.cf + .2, T.belt + .02); }
  else { cab.moveTo(cr, T.belt - .02); cab.lineTo(cr + T.rs, T.roof); cab.lineTo(cf - T.fs, T.roof); cab.lineTo(cf, T.belt - .02); }
  const cg = new THREE.ExtrudeGeometry(cab, { depth: W - .14, bevelEnabled: false }); cg.translate(0, 0, -(W - .14) / 2); cg.rotateY(-Math.PI / 2);
  // roof + pillar (body coloured)
  const rb = new GeoBatch();
  if (!T.vanBody) { const r0 = cr + T.rs, r1 = cf - T.fs; rb.box(-W / 2 + .06, W / 2 - .06, T.roof, T.roof + .06, r0, r1, 1, 1); const pm = (r0 + r1) / 2 - .1; rb.box(-W / 2 + .05, W / 2 - .05, T.belt, T.roof, pm - .06, pm + .06, 1, 1); }
  else { rb.box(-W / 2 + .05, W / 2 - .05, T.belt + .4, T.belt + .9, -hl + .2, T.cf - .3, 1, 1); }
  const lb = new GeoBatch(), tb = new GeoBatch();
  for (const s of [-1, 1]) { const x = s * (W / 2 - .32); lb.box(x - .2, x + .2, T.belt - T.hood - .32, T.belt - T.hood - .14, hl + .02, hl + .06); tb.box(x - .2, x + .2, T.belt - .35, T.belt - .17, -hl - .06, -hl - .02); }
  const fb = new THREE.BoxGeometry(W + .04, .22, .22); fb.translate(0, .42, hl + .05);
  const rbm = new THREE.BoxGeometry(W + .04, .22, .22); rbm.translate(0, .42, -hl - .05);
  return geoCache[type] = { bg, cg, roof: rb, lb, tb, fb, rbm };
}
const _cm = new THREE.Matrix4();
function makeCar(type, col) {
  const T = CARS[type]; col = col ?? T.col ?? pick(CAR_COLS);
  const G0 = carGeos(type);
  const g = new THREE.Group();
  const bodyMat = Q.phys ? new THREE.MeshPhysicalMaterial({ color: col, metalness: .45, roughness: .32, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.2 })
    : Q.pbr ? new THREE.MeshStandardMaterial({ color: col, metalness: .5, roughness: .26, envMapIntensity: 1.25 }) : new THREE.MeshPhongMaterial({ color: col, specular: 0x777777, shininess: 70 });
  const bodyGeo = G0.bg.clone(); const orig = bodyGeo.attributes.position.array.slice();
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.castShadow = true; body.receiveShadow = true;
  const vis = new THREE.Group(); g.add(vis); vis.add(body);
  const glass = new THREE.Mesh(G0.cg, glassMat); glass.castShadow = true; vis.add(glass);
  const roof = G0.roof.mesh(bodyMat); vis.add(roof);
  const hl = new THREE.Mesh(G0.lb.mesh(headMat, false).geometry, headMat); vis.add(hl);
  const tl = new THREE.Mesh(G0.tb.mesh(tailMat, false).geometry, tailMat); vis.add(tl);
  const fb = new THREE.Mesh(G0.fb, type === 'gelik' || type === 'swat' ? chromeMat : plastic); vis.add(fb);
  const rbm = new THREE.Mesh(G0.rbm, plastic); vis.add(rbm);
  let lights = null;
  if (type === 'police' || type === 'swat') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, .14, .3), plastic); bar.position.set(0, T.roof + .12, type === 'swat' ? 1 : -.2); vis.add(bar);
    const r = new THREE.Mesh(new THREE.BoxGeometry(.45, .16, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, .1, .15) })); r.position.set(-.3, T.roof + .14, bar.position.z); vis.add(r);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.45, .16, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(.15, .4, 2.2) })); b.position.set(.3, T.roof + .14, bar.position.z); vis.add(b);
    lights = [r, b];
    if (type === 'police') { const st = new THREE.Mesh(new THREE.BoxGeometry(T.W + .13, .3, 2.2), new STD({ color: 0x0d47a1 })); st.position.set(0, .62, -.1); vis.add(st); }
  }
  if (type === 'taxi') { const s = new THREE.Mesh(new THREE.BoxGeometry(.7, .24, .3), new STD({ color: 0xffffff, emissive: 0xfff59d, emissiveIntensity: .8 })); s.position.set(0, T.roof + .15, -.3); vis.add(s); const ch = new THREE.Mesh(new THREE.BoxGeometry(T.W + .13, .16, 3), new STD({ color: 0x111111 })); ch.position.set(0, .78, -.1); vis.add(ch); }
  if (type === 'gt' || type === 'sport') { const sp = new THREE.Mesh(new THREE.BoxGeometry(T.W - .1, .06, .45), plastic); sp.position.set(0, T.belt + .32, -T.L / 2 + .3); vis.add(sp); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.06, .3, .1), plastic); p.position.set(s * .6, T.belt + .15, -T.L / 2 + .3); vis.add(p); } }
  if (type === 'gelik') { const sw = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .2), plastic); sw.position.set(0, 1.25, -T.L / 2 - .12); vis.add(sw); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.1, .14, .2), chromeMat); m.position.set(s * (T.W / 2 + .1), T.belt + .15, T.cf - .2); vis.add(m); } }
  if (!Q.shadow) { const bl = new THREE.Mesh(new THREE.PlaneGeometry(T.W + 1, T.L + 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); bl.position.y = .04; g.add(bl); }
  scene.add(g);
  const wx = T.W / 2 - .12, wz = T.wb / 2;
  return { type, T, g, vis, body, bodyGeo, orig, bodyMat, glass, fb, rbm, hl, tl, lights, col,
    wheelsL: [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]], spin: 0,
    x: 0, z: 0, y: 0, vy: 0, yaw: 0, vx: 0, vz: 0, w: 0, mass: T.mass, I: T.mass * (T.L * T.L + T.W * T.W) / 12,
    thr: 0, steer: 0, brake: 0, hand: false, ground: true, pitch: 0, roll: 0, hp: T.hp, driver: null, dead: false, deadT: 0, burnT: 0, dentCd: 0, lastHitBy: null, skidT: 0, glassOk: true };
}
function speedOf(c) { return Math.hypot(c.vx, c.vz); }
function fwdSpeed(c) { return c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); }

/* =================== CAR PHYSICS =================== */
const CAR_PTS = c => { const hl = c.T.L / 2, hw = c.T.W / 2; return [[-hw, hl], [hw, hl], [-hw, -hl], [hw, -hl], [0, hl + .05], [0, -hl - .05], [-hw, 0], [hw, 0], [-hw, hl * .5], [hw, hl * .5], [-hw, -hl * .5], [hw, -hl * .5]]; };
function toWorld(c, lx, lz) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw); return [c.x + lx * co + lz * s, c.z - lx * s + lz * co]; }
function toLocal(c, x, z) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return [dx * co - dz * s, dx * s + dz * co]; }
function applyImpulse(c, jx, jz, rx, rz) { c.vx += jx / c.mass; c.vz += jz / c.mass; c.w += (rz * jx - rx * jz) / c.I; }
function carPhysics(c, dt) {
  const T = c.T, s = Math.sin(c.yaw), co = Math.cos(c.yaw);
  const fx = s, fz = co, rx = -co, rz = s;
  let vF = c.vx * fx + c.vz * fz, vR = c.vx * rx + c.vz * rz;
  const gnd = groundY(c.x, c.z);
  if (c.ground) {
    const wet = TOD.rain > .3 ? .8 : 1;
    let aF = 0;
    const thr = c.dead ? 0 : c.thr;
    const spdK = c.hp < T.hp * .3 ? .55 : 1;
    if (thr > 0) aF = vF < -.5 ? T.acc * 2.2 * thr : T.acc * thr * clamp(1.15 - vF / (T.vmax * spdK), 0, 1);
    else if (thr < 0) aF = vF > .5 ? T.acc * 2.2 * thr : (vF > -9 ? T.acc * .6 * thr : 0);
    if (c.brake) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 22);
    if (c.dead) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 6);
    aF -= vF * .12 + vF * Math.abs(vF) * .0009;
    vF += aF * dt;
    const grip = T.grip * wet * (c.hand ? .22 : 1) * (c.dead ? 2 : 1);
    const dR = clamp(vR, -grip * dt, grip * dt); vR -= dR;
    const slip = Math.abs(vR);
    // yaw from steering
    const sa = c.steer * T.steer * (1 - clamp(Math.abs(vF) / 90, 0, .55));
    const tw = -vF / T.wb * Math.tan(sa) * (c.dead ? 0 : 1);
    const k = c.hand ? 2.5 : 7 * wet;
    c.w += (tw - c.w) * Math.min(1, dt * k);
    if (c.hand && Math.abs(vF) > 6) c.w += -c.steer * dt * 2.2;
    c.vx = fx * vF + rx * vR; c.vz = fz * vF + rz * vR;
    c.skid = (slip > 2.6 || (c.hand && Math.abs(vF) > 6) || (c.brake && Math.abs(vF) > 10) || (thr > .8 && vF < 6 && vF > -1 && T.acc > 12)) && !c.dead;
    // ground follow / launch
    const ny = gnd;
    if (ny < c.y - .25) { c.ground = false; } // drove off a ramp
    else { const vyG = (ny - c.y) / dt; c.vy = clamp(vyG, -3, 30); c.y = ny; }
    c.pitch = lerp(c.pitch, clamp(-aF * .006, -.06, .06) + (ramps.length ? -(groundY(c.x + fx * 1.5, c.z + fz * 1.5) - groundY(c.x - fx * 1.5, c.z - fz * 1.5)) / 3 : 0), Math.min(1, dt * 8));
    c.roll = lerp(c.roll, clamp(vR * .025 + c.w * vF * .004, -.12, .12), Math.min(1, dt * 6));
  } else {
    c.vy -= 22 * dt; c.y += c.vy * dt; c.w *= Math.pow(.6, dt); c.skid = false;
    c.pitch = lerp(c.pitch, clamp(-c.vy * .035, -.5, .5), Math.min(1, dt * 2));
    if (c.y <= gnd) {
      if (c.vy < -7) { sfx('thud', volAt(c.x, c.z)); sparks(c.x, c.y + .2, c.z, 8); damageCar(c, (-c.vy - 7) * 3, null); shakeIf(c, .3); }
      c.y = gnd; c.vy = 0; c.ground = true;
      if (c.airT > .5 && c.driver === 'player') stuntLand(c.airT);
      c.airT = 0;
    } else c.airT = (c.airT || 0) + dt;
  }
  c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.w * dt;
  if (c.y > 6 + gnd && c.vy > 0) c.vy *= .98;
  carVsWorld(c);
  c.x = clamp(c.x, -LIMIT + 2, LIMIT - 2); c.z = clamp(c.z, -LIMIT + 2, LIMIT - 2);
  // skid marks + tire smoke
  if (c.skid && c.ground) {
    c.skidT += dt; if (c.skidT > .04) { c.skidT = 0; for (const [lx, lz] of [c.wheelsL[2], c.wheelsL[3]]) { const [wx, wz] = toWorld(c, lx, lz); skid(wx, wz, -c.yaw); if (Math.random() < .5) smoke(wx, .3, wz, 0xdddddd, 2.2, 1); } }
  }
  if (c.dentCd > 0) c.dentCd -= dt;
}
function shakeIf(c, a) { if (c === P.car) shakeT = Math.max(shakeT, a); }
const _pb = { x: 0, z: 0 };
function carVsWorld(c) {
  const pts = CAR_PTS(c); const yy = c.y + .5;
  for (const [lx, lz] of pts) {
    const [px, pz] = toWorld(c, lx, lz);
    const b = pointBlocked(px, pz, yy); if (!b) continue;
    const e = [px - b.minx, b.maxx - px, pz - b.minz, b.maxz - pz], m = Math.min(...e);
    const n = m === e[0] ? [-1, 0] : m === e[1] ? [1, 0] : m === e[2] ? [0, -1] : [0, 1];
    if (m > 2.5) continue; // deep inside — ignore (spawn glitch)
    c.x += n[0] * (m + .01); c.z += n[1] * (m + .01);
    const rx = px - c.x, rz = pz - c.z;
    const vpx = c.vx + c.w * rz, vpz = c.vz - c.w * rx, vn = vpx * n[0] + vpz * n[1];
    if (vn < 0) {
      const rxn = rz * n[0] - rx * n[1], j = -(1.35) * vn / (1 / c.mass + rxn * rxn / c.I);
      applyImpulse(c, n[0] * j, n[1] * j, rx, rz);
      // tangential friction
      const tx = -n[1], tz = n[0], vt = vpx * tx + vpz * tz; applyImpulse(c, -tx * vt * c.mass * .15, -tz * vt * c.mass * .15, rx, rz);
      impactFx(c, -vn, px, pz, lx, lz, b.tag === 'tree' || b.tag === 'pole' ? 'metal' : 'crash');
    }
  }
}
function impactFx(c, sp, px, pz, lx, lz, snd = 'crash') {
  if (sp < 3) return;
  const v = volAt(px, pz) * Math.min(1.2, sp / 18);
  if (sp > 5) { sfx(snd, v); sparks(px, c.y + .6, pz, Math.min(12, sp | 0)); }
  if (sp > 6) { damageCar(c, (sp - 5) * 2.4, c.driver === 'player' ? 'player' : null); dent(c, lx, lz, (sp - 5) * .025); shakeIf(c, Math.min(.5, sp / 40)); }
  if (sp > 9 && c.glassOk && c.hp < c.T.hp * .5) { c.glassOk = false; c.glass.material = burntGlass; sfx('glass', v); glassBurst(c.x, c.y + c.T.belt + .3, c.z); }
  if (sp > 11) detachBumper(c, lz > 0 ? 'f' : 'r', sp);
  if (sp > 8 && c.driver === 'player') { hype(Math.min(6, sp / 4), 'crash'); }
}
const burntGlass = new STD({ color: 0x0c0c0c, transparent: true, opacity: .4 });
function dent(c, lx, lz, amt) {
  if (c.dentCd > 0 || amt < .02) return; c.dentCd = .12; amt = Math.min(amt, .35);
  const pos = c.bodyGeo.attributes.position, a = pos.array, o = c.orig;
  // local -> geometry space is the same (vis group not scaled); impact point at belt height
  const iy = c.T.belt * .7, R = 1.25;
  const len = Math.hypot(lx, lz) || 1, dx = -lx / len, dz = -lz / len;
  for (let i = 0; i < a.length; i += 3) {
    const vx = a[i], vy = a[i + 1], vz = a[i + 2];
    const d = Math.hypot(vx - lx, (vy - iy) * .8, vz - lz); if (d > R) continue;
    const f = (1 - d / R) ** 2 * amt;
    let nx = vx + dx * f, ny = vy - f * .3, nz = vz + dz * f;
    const ox = o[i], oy = o[i + 1], oz = o[i + 2], dd = Math.hypot(nx - ox, ny - oy, nz - oz);
    if (dd > .5) { const k = .5 / dd; nx = ox + (nx - ox) * k; ny = oy + (ny - oy) * k; nz = oz + (nz - oz) * k; }
    a[i] = nx; a[i + 1] = ny; a[i + 2] = nz;
  }
  pos.needsUpdate = true; c.bodyGeo.computeVertexNormals();
}
function detachBumper(c, which, sp) {
  const m = which === 'f' ? c.fb : c.rbm; if (!m.parent) return;
  if (which === 'f') { c.hl.visible = false; } else c.tl.visible = false;
  m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); c.vis.remove(m);
  spawnDebris(m, wm, c.vx * .6 + rand(-2, 2), rand(2, 5), c.vz * .6 + rand(-2, 2));
  sfx('metal', volAt(c.x, c.z));
}
function carVsCar(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; const R = (a.T.L + b.T.L) / 2 + .3; if (dx * dx + dz * dz > R * R) return;
  if (Math.abs(a.y - b.y) > 2) return;
  for (const [A, B] of [[a, b], [b, a]]) {
    for (const [lx, lz] of CAR_PTS(A)) {
      const [px, pz] = toWorld(A, lx, lz); const [qx, qz] = toLocal(B, px, pz);
      const hw = B.T.W / 2 + .05, hl = B.T.L / 2 + .05; if (Math.abs(qx) > hw || Math.abs(qz) > hl) continue;
      const ex = hw - Math.abs(qx), ez = hl - Math.abs(qz);
      let nlx = 0, nlz = 0, pen; if (ex < ez) { nlx = Math.sign(qx); pen = ex; } else { nlz = Math.sign(qz); pen = ez; }
      const s = Math.sin(B.yaw), co = Math.cos(B.yaw); const nx = nlx * co + nlz * s, nz = -nlx * s + nlz * co; // world normal from B toward A's point
      const tm = A.mass + B.mass; A.x += nx * pen * B.mass / tm; A.z += nz * pen * B.mass / tm; B.x -= nx * pen * A.mass / tm; B.z -= nz * pen * A.mass / tm;
      const rax = px - A.x, raz = pz - A.z, rbx = px - B.x, rbz = pz - B.z;
      const vax = A.vx + A.w * raz, vaz = A.vz - A.w * rax, vbx = B.vx + B.w * rbz, vbz = B.vz - B.w * rbx;
      const vn = (vax - vbx) * nx + (vaz - vbz) * nz;
      if (vn < 0) {
        const ra = raz * nx - rax * nz, rb = rbz * nx - rbx * nz;
        const j = -1.3 * vn / (1 / A.mass + 1 / B.mass + ra * ra / A.I + rb * rb / B.I);
        applyImpulse(A, nx * j, nz * j, rax, raz); applyImpulse(B, -nx * j, -nz * j, rbx, rbz);
        const sp = -vn;
        const [alx, alz] = toLocal(A, px, pz);
        impactFx(A, sp * B.mass / tm * 1.6, px, pz, alx, alz); impactFx(B, sp * A.mass / tm * 1.6, px, pz, qx, qz);
        if (sp > 4) { const pl = A.driver === 'player' || B.driver === 'player'; if (pl) { A.lastHitBy = B.lastHitBy = 'player'; const other = A.driver === 'player' ? B : A; carRammed(other, sp); } }
        if (A.ai && A.ai.mode === 'lane') A.ai.bumped = 1.5; if (B.ai && B.ai.mode === 'lane') B.ai.bumped = 1.5;
      }
      return;
    }
  }
}
function damageCar(c, d, by) {
  if (c.dead || d <= 0) return; c.hp -= d;
  if (by === 'player') c.lastHitBy = 'player';
  const k = clamp(c.hp / c.T.hp, 0, 1); c.bodyMat.color.setHex(c.col).multiplyScalar(.45 + .55 * k);
  if (c.hp <= 0 && !c.burnT) { c.burnT = 5; if (c.driver === 'player') toast('🔥 Тачка горит! <b>Вылезай!</b>', 'bad'); }
}
function explodeCar(c) {
  c.dead = true; c.deadT = 0; c.burnT = 0;
  c.body.material = burntMat; c.vis.traverse(m => { if (m.isMesh && m !== c.glass) m.material = burntMat; }); c.glass.material = burntGlass;
  if (c.lights) c.lights.forEach(l => l.visible = false);
  sfx('boom', volAt(c.x, c.z) + .25);
  explosion(c.x, c.y + 1, c.z, 9, c.lastHitBy, c);
  c.vy = 7; c.ground = false; c.w += rand(-2, 2);
  if (P.car === c) { exitCar(true); }
}
function explosion(x, y, z, R, by, src) {
  for (let i = 0; i < 26; i++) fireP.emit(x + rand(-1, 1), y + rand(-.5, 1.5), z + rand(-1, 1), rand(-7, 7), rand(2, 9), rand(-7, 7), pick([0xff6f00, 0xffd54a, 0xff3d00]), rand(3, 6), rand(.4, .9), 1, 1);
  for (let i = 0; i < 14; i++) smoke(x, y + 1, z, 0x333333, rand(4, 7), rand(2, 3.5));
  debris(x, y, z, 0x2a2a2a, 10, 8);
  scorchD.add(x, groundY(x, z) + .03, z, 0, 1, 0, R * .8);
  flashLight.position.set(x, y + 2, z); flashLight.intensity = 260; shakeT = Math.max(shakeT, clamp(1 - Math.hypot(P.x - x, P.z - z) / 40, 0, .9));
  for (const ch of chars) if (!ch.dead || (ch.h.rd && ch.h.rd.on)) { const d = Math.hypot(ch.x - x, ch.z - z); if (d < R) { const k = 1 - d / R, a = Math.atan2(ch.x - x, ch.z - z); hurtChar(ch, 130 * k, 'boom', x, z, Math.sin(a) * 14 * k, 9 * k, Math.cos(a) * 14 * k); } }
  const dp = Math.hypot(P.x - x, P.z - z);
  if (!P.car && dp < R) { const k = 1 - dp / R, a = Math.atan2(P.x - x, P.z - z); hurtPlayer(85 * k); knockPlayer(Math.sin(a) * 13 * k, 8 * k, Math.cos(a) * 13 * k); }
  for (const o of cars) if (o !== src) { const d = Math.hypot(o.x - x, o.z - z); if (d < R + 1) { const k = 1 - d / (R + 1), a = Math.atan2(o.x - x, o.z - z); o.vx += Math.sin(a) * 12 * k; o.vz += Math.cos(a) * 12 * k; o.vy = 5 * k; o.ground = false; o.w += rand(-2, 2) * k; damageCar(o, 70 * k, by); } }
  propsExplosion(x, z, R);
  if (by === 'player') { addCrime('explosion', x, z); hype(10, 'boom'); }
}
const flashLight = new THREE.PointLight(0xffa040, 0, 40, 1.5); scene.add(flashLight);

/* ---------- per-frame visual update ---------- */
const _cq = new THREE.Quaternion(), _ce = new THREE.Euler();
let wheelI = 0;
function placeCar(c, dt) {
  const near = Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z) < 230;
  c.g.visible = near;
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.yaw, 0);
  c.vis.rotation.set(c.pitch, 0, c.roll);
  if (c.lights && !c.dead) { const on = Math.floor(GT.t * 6) % 2; c.lights[0].visible = !!on; c.lights[1].visible = !on; }
  const vF = fwdSpeed(c); c.spin += vF * dt / .37;
  if (!near) return;
  c.g.updateMatrixWorld(true);
  for (let i = 0; i < 4 && wheelI < WHEEL_CAP; i++) {
    const [lx, lz] = c.wheelsL[i];
    _ce.set(c.spin, i < 2 ? -c.steer * c.T.steer : 0, 0); _cq.setFromEuler(_ce);
    _m4.compose(_vA.set(lx, .37, lz), _cq, _sc.set(1, 1, 1)); _m4.premultiply(c.g.matrixWorld);
    tireMesh.setMatrixAt(wheelI, _m4); rimMesh.setMatrixAt(wheelI, _m4); wheelI++;
  }
}
function flushWheels() { tireMesh.count = rimMesh.count = wheelI; tireMesh.instanceMatrix.needsUpdate = rimMesh.instanceMatrix.needsUpdate = true; }

/* =================== PHYSICS PROPS (instanced) =================== */
function mergeGeos(list) { // [[geo, matrix]] -> one geometry (non-indexed)
  const pos = [], nor = [];
  for (const [g0, m] of list) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(m); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1));
const lampHeadMat = new THREE.MeshLambertMaterial({ color: 0xfff8e1, emissive: 0xffe082, emissiveIntensity: 0 });
nightListeners.push(n => { lampHeadMat.emissiveIntensity = n * 3; const sm = stdCache.get(lampHeadMat); if (sm) sm.emissiveIntensity = n * 3; });
const PROP_T = {
  lamp: { r: .25, h: 5.6, mass: 120, parts: [[mergeGeos([[new THREE.CylinderGeometry(.08, .12, 5.4, 6), M(0, 2.7, 0)], [new THREE.BoxGeometry(.08, .08, 1.2), M(0, 5.35, .55)]]), new THREE.MeshLambertMaterial({ color: 0x37474f })], [new THREE.BoxGeometry(.5, .16, .36).translate(0, 5.26, 1.1), lampHeadMat]] },
  bench: { r: .8, h: .9, mass: 60, parts: [[mergeGeos([[new THREE.BoxGeometry(1.8, .08, .5), M(0, .45, 0)], [new THREE.BoxGeometry(1.8, .45, .07), M(0, .72, -.24, -.15)], [new THREE.BoxGeometry(.08, .45, .45), M(-.8, .22, 0)], [new THREE.BoxGeometry(.08, .45, .45), M(.8, .22, 0)]]), new THREE.MeshLambertMaterial({ color: 0x8d6e63 })]] },
  bin: { r: .35, h: .9, mass: 15, parts: [[new THREE.CylinderGeometry(.3, .26, .9, 10).translate(0, .45, 0), new THREE.MeshLambertMaterial({ color: 0x2e7d32 })]] },
  hydrant: { r: .25, h: .8, mass: 80, parts: [[mergeGeos([[new THREE.CylinderGeometry(.16, .18, .7, 8), M(0, .35, 0)], [new THREE.SphereGeometry(.17, 8, 6), M(0, .72, 0)], [new THREE.CylinderGeometry(.07, .07, .4, 6), M(0, .45, 0, 0, 0, Math.PI / 2)]]), new THREE.MeshLambertMaterial({ color: 0xd32f2f })]] },
  cone: { r: .25, h: .7, mass: 3, parts: [[new THREE.ConeGeometry(.24, .7, 10).translate(0, .35, 0), new THREE.MeshLambertMaterial({ color: 0xff6d00 })]] },
  box: { r: .7, h: 1.2, mass: 40, parts: [[new THREE.BoxGeometry(1.2, 1.2, 1.2).translate(0, .6, 0), new THREE.MeshLambertMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#a1887f'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#6d4c41'; g.lineWidth = 5; g.strokeRect(3, 3, 58, 58); g.beginPath(); g.moveTo(3, 3); g.lineTo(61, 61); g.stroke(); }) })]] },
  barrel: { r: .4, h: 1.1, mass: 30, explosive: true, parts: [[new THREE.CylinderGeometry(.38, .38, 1.1, 12).translate(0, .55, 0), new THREE.MeshLambertMaterial({ color: 0xc62828 })]] },
};
const props = [], propGrid = new Map(), PCELL = 8;
const propMeshes = {};
function pkey(x, z) { return Math.floor(x / PCELL) * 100003 + Math.floor(z / PCELL); }
function phash(p) { const k = pkey(p.x, p.z); p.key = k; if (!propGrid.has(k)) propGrid.set(k, []); propGrid.get(k).push(p); }
function punhash(p) { const l = propGrid.get(p.key); if (l) { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); } }
function propsNear(x, z, r) { const out = []; for (let cx = Math.floor((x - r) / PCELL); cx <= Math.floor((x + r) / PCELL); cx++) for (let cz = Math.floor((z - r) / PCELL); cz <= Math.floor((z + r) / PCELL); cz++) { const l = propGrid.get(cx * 100003 + cz); if (l) out.push(...l); } return out; }
const dynProps = [];
function initProps() {
  for (const t in PROP_T) {
    const T = PROP_T[t], list = propSpots[t]; if (!list.length) continue;
    propMeshes[t] = T.parts.map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = true; m.receiveShadow = true; city.add(m); return m; });
    list.forEach(([x, z, rot], i) => {
      const p = { t, T, i, x, y: groundY(x, z), z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), v: V3(), w: V3(), dyn: false, rest: 0, broken: false, hp: 30 };
      props.push(p); phash(p); propMatrix(p);
    });
  }
}
let lampPools = null;
function initLampPools() {
  const L = propSpots.lamp; if (!L.length) return;
  const mat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  lampPools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, L.length); const o = new THREE.Object3D();
  L.forEach(([x, z, rot], i) => { o.position.set(x + Math.sin(rot) * 1.1, .25, z + Math.cos(rot) * 1.1); o.rotation.set(0, 0, 0); o.scale.set(9, 1, 9); o.updateMatrix(); lampPools.setMatrixAt(i, o.matrix); });
  lampPools.renderOrder = 3; lampPools.frustumCulled = false; city.add(lampPools);
  nightListeners.push(n => { mat.opacity = n * .55; lampPools.visible = n > .03; });
}
function killPool(p) { if (!lampPools || p.t !== 'lamp') return; _m4.makeScale(0, 0, 0); lampPools.setMatrixAt(p.i, _m4); lampPools.instanceMatrix.needsUpdate = true; }
function propMatrix(p) { _m4.compose(_vA.set(p.x, p.y, p.z), p.q, _sc.set(1, 1, 1)); for (const m of propMeshes[p.t]) { m.setMatrixAt(p.i, _m4); m.instanceMatrix.needsUpdate = true; } }
function kickProp(p, vx, vy, vz, spin = 6) {
  if (!p.dyn) { p.dyn = true; punhash(p); dynProps.push(p); }
  p.v.set(vx, vy, vz); p.w.set(rand(-spin, spin), rand(-spin, spin), rand(-spin, spin)); p.rest = 0; p.y += .05;
  if (p.t === 'hydrant' && !p.broken) { p.broken = true; geysers.push({ x: p.x, z: p.z, t: 10 }); sfx('splash', volAt(p.x, p.z)); }
  if (p.t === 'lamp') { if (!p.broken) killPool(p); p.broken = true; }
}
const geysers = [];
const _wq = new THREE.Quaternion();
function updProps(dt) {
  for (let i = dynProps.length - 1; i >= 0; i--) {
    const p = dynProps[i];
    p.v.y -= 20 * dt; p.x += p.v.x * dt; p.y += p.v.y * dt; p.z += p.v.z * dt;
    const gy = groundY(p.x, p.z);
    if (p.y < gy) { p.y = gy; if (p.v.y < -3) { p.v.y *= -.3; if (p.T.mass > 20) sfx('thud', volAt(p.x, p.z) * .5); } else p.v.y = 0; p.v.x *= .82; p.v.z *= .82; p.w.multiplyScalar(.8); }
    const o = { x: p.x, z: p.z }; if (collideCircle(o, p.T.r, p.y + .3)) { p.v.x *= -.4; p.v.z *= -.4; p.x = o.x; p.z = o.z; }
    const wl = p.w.length(); if (wl > 1e-3) { _wq.setFromAxisAngle(_vB.copy(p.w).multiplyScalar(1 / wl), wl * dt); p.q.premultiply(_wq); }
    // settle upright-ish? no: lie as it lands
    if (p.y <= gy + .01 && p.v.lengthSq() < .3) { p.rest += dt; if (p.rest > .6) { p.dyn = false; p.v.set(0, 0, 0); p.w.set(0, 0, 0); dynProps.splice(i, 1); phash(p); } }
    propMatrix(p);
  }
  for (let i = geysers.length - 1; i >= 0; i--) { const g = geysers[i]; g.t -= dt; for (let k = 0; k < 3; k++) chunk(g.x + rand(-.1, .1), .8, g.z + rand(-.1, .1), rand(-1, 1), rand(8, 12), rand(-1, 1), 0x9fd8ff, rand(.08, .16), 1.2); if (Math.random() < dt * 3) smoke(g.x, 3, g.z, 0xddeeff, 2.5, .8); if (g.t <= 0) geysers.splice(i, 1); }
  for (let i = debrisList.length - 1; i >= 0; i--) {
    const d = debrisList[i]; d.t -= dt;
    if (!d.still) { d.v.y -= 20 * dt; d.m.position.addScaledVector(d.v, dt); const gy = groundY(d.m.position.x, d.m.position.z) + .1; if (d.m.position.y < gy) { d.m.position.y = gy; d.v.multiplyScalar(.5); d.v.y = Math.abs(d.v.y) > 2 ? -d.v.y * .3 : 0; d.w.multiplyScalar(.6); if (d.v.lengthSq() < .2) d.still = true; } d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt; }
    if (d.t <= 0) { scene.remove(d.m); debrisList.splice(i, 1); }
  }
}
function carVsProps(c) {
  const sp = speedOf(c); const near = propsNear(c.x, c.z, c.T.L);
  for (const p of near.concat(dynProps)) {
    if (p.y > c.y + 2) continue;
    const [lx, lz] = toLocal(c, p.x, p.z); const hw = c.T.W / 2 + p.T.r, hl = c.T.L / 2 + p.T.r;
    if (Math.abs(lx) > hw || Math.abs(lz) > hl) continue;
    if (sp > 2.5 || p.dyn) {
      if (!p.dyn || p.v.lengthSq() < sp * sp) {
        const k = Math.min(1.6, 1 + c.mass / (p.T.mass * 20));
        kickProp(p, c.vx * k + rand(-1.5, 1.5), 2 + sp * .22, c.vz * k + rand(-1.5, 1.5), 4 + sp * .4);
        const loss = clamp(p.T.mass / c.mass * 3, .01, .35); c.vx *= 1 - loss; c.vz *= 1 - loss;
        sfx(p.t === 'cone' || p.t === 'bin' || p.t === 'box' ? 'thud' : 'metal', volAt(p.x, p.z) * .8);
        if (p.T.mass > 50) { damageCar(c, sp * .6, c.driver === 'player' ? 'player' : null); dent(c, lx, lz, sp * .01); }
        if (c.driver === 'player') hype(.6, 'prop');
        if (p.T.explosive && sp > 12) explodeBarrel(p);
      }
    } else { // push car out slowly
      const [wx, wz] = toWorld(c, Math.sign(lx) * hw, lz); if (Math.abs(lx) / hw > Math.abs(lz) / hl) { c.x += (p.x - wx) * 0; }
    }
  }
}
function explodeBarrel(p) { if (p.gone) return; p.gone = true; p.y = -50; propMatrix(p); const i = dynProps.indexOf(p); if (i >= 0) dynProps.splice(i, 1); punhash(p); explosion(p.x, .6, p.z, 7, 'player', null); }
function propsExplosion(x, z, R) { for (const p of propsNear(x, z, R).concat(dynProps)) { const d = Math.hypot(p.x - x, p.z - z); if (d < R && !p.gone) { const k = 1 - d / R, a = Math.atan2(p.x - x, p.z - z); if (p.T.explosive && d < R * .7) { setTimeout(() => explodeBarrel(p), 150 + Math.random() * 250); continue; } kickProp(p, Math.sin(a) * 16 * k, 6 + 8 * k, Math.cos(a) * 16 * k, 10); } } }
function footVsProps() { // player walks into light props
  for (const p of propsNear(P.x, P.z, 2)) { if (p.T.mass > 45 || p.gone) continue; const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < p.T.r + .4 && P.speed > 2) { const a = Math.atan2(p.x - P.x, p.z - P.z); kickProp(p, Math.sin(a) * P.speed * 1.3, 2.5, Math.cos(a) * P.speed * 1.3, 5); sfx('thud', .4); } }
}
const debrisList = [];
function spawnDebris(mesh, wm, vx, vy, vz) {
  wm.decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.castShadow = true; scene.add(mesh);
  debrisList.push({ m: mesh, v: V3(vx, vy, vz), w: V3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), t: 40 });
  if (debrisList.length > 25) { const d = debrisList.shift(); scene.remove(d.m); }
}

/* =================== LIGHT GLOW POINTS =================== */
const LG_N = 400;
const lgGeo = new THREE.BufferGeometry(); const lgPos = new Float32Array(LG_N * 3), lgCol = new Float32Array(LG_N * 3), lgSz = new Float32Array(LG_N), lgA = new Float32Array(LG_N);
lgGeo.setAttribute('position', new THREE.BufferAttribute(lgPos, 3)); lgGeo.setAttribute('color', new THREE.BufferAttribute(lgCol, 3)); lgGeo.setAttribute('size', new THREE.BufferAttribute(lgSz, 1)); lgGeo.setAttribute('alpha', new THREE.BufferAttribute(lgA, 1));
const lgPts = new THREE.Points(lgGeo, fireP.pts.material.clone()); lgPts.material.uniforms = { map: { value: glowTex }, scale: fireP.pts.material.uniforms.scale }; lgPts.frustumCulled = false; lgPts.renderOrder = 6; scene.add(lgPts);
let lgI = 0;
function lg(x, y, z, hex, size, a = 1) { if (lgI >= LG_N) return; const i = lgI++; lgPos[i * 3] = x; lgPos[i * 3 + 1] = y; lgPos[i * 3 + 2] = z; _c1.setHex(hex); lgCol[i * 3] = _c1.r; lgCol[i * 3 + 1] = _c1.g; lgCol[i * 3 + 2] = _c1.b; lgSz[i] = size; lgA[i] = a; }
function flushGlow() { for (let i = lgI; i < LG_N; i++) { lgA[i] = 0; lgPos[i * 3 + 1] = -999; } lgGeo.attributes.position.needsUpdate = lgGeo.attributes.color.needsUpdate = lgGeo.attributes.size.needsUpdate = lgGeo.attributes.alpha.needsUpdate = true; lgI = 0; }
const _ld = V3();
function collectGlows() {
  const n = TOD.night, cx = camera.position.x, cz = camera.position.z;
  if (n > .05) for (const p of props) { if (p.t !== 'lamp' || p.broken) continue; if (Math.abs(p.x - cx) + Math.abs(p.z - cz) > 140) continue; _ld.set(0, 5.18, 1.1).applyQuaternion(p.q); lg(p.x + _ld.x, p.y + _ld.y, p.z + _ld.z, 0xffd27a, 3.2, n * .9); }
  for (const c of cars) {
    if (!c.g.visible || c.dead) continue; const T = c.T, s = Math.sin(c.yaw), co = Math.cos(c.yaw);
    for (const sd of [-1, 1]) {
      const x = sd * (T.W / 2 - .32);
      if (c.hl.visible && (n > .1 || c.driver === 'cop')) { const [hx, hz] = toWorld(c, x, T.L / 2 + .1); lg(hx, c.y + T.belt - T.hood - .23, hz, 0xfff6d5, 1.6, .3 + n * .7); }
      if (c.tl.visible) { const [tx, tz] = toWorld(c, x, -T.L / 2 - .1); lg(tx, c.y + T.belt - .26, tz, 0xff2020, (c.brake || c.thr < 0 ? 1.2 : .7), .25 + n * .6 + (c.brake ? .5 : 0)); }
    }
    if (c.lights && c.driver) { const on = Math.floor(GT.t * 6) % 2; const [lx2, lz2] = toWorld(c, on ? -.3 : .3, c.lights[0].position.z); lg(lx2, c.y + T.roof + .2, lz2, on ? 0xff1744 : 0x2979ff, 3.5, .9); }
  }
}

/* =================== STATE =================== */
const WEAPONS = {
  fist: { name: 'Кулаки', icon: '👊', dmg: 22, range: 1.9, rate: .38, melee: true },
  bat: { name: 'Бита', icon: '🏏', dmg: 45, range: 2.3, rate: .6, melee: true, price: 300 },
  pistol: { name: 'Пистолет', icon: '🔫', dmg: 34, range: 45, rate: .3, snd: 'pistol', price: 500, ammoPrice: 100, ammoPack: 36 },
  uzi: { name: 'Узи', icon: '💥', dmg: 17, range: 38, rate: .085, snd: 'smg', price: 2500, ammoPrice: 300, ammoPack: 120 },
  shotgun: { name: 'Дробовик', icon: '🧨', dmg: 20, pellets: 7, range: 22, rate: .85, snd: 'shotgun', price: 4000, ammoPrice: 250, ammoPack: 24 },
  rpg: { name: 'РПГ', icon: '🚀', dmg: 200, range: 80, rate: 1.4, snd: 'rpg', price: 9000, ammoPrice: 900, ammoPack: 4, rocket: true },
};
const OUTFITS = [
  { id: 'gucci', name: 'Классика (чёрная)', shirt: 0x1c1c24, pants: 0x1c1c24, stripes: 0xff7043, price: 0 },
  { id: 'white', name: 'Белый костюм', shirt: 0xf5f5f5, pants: 0xf5f5f5, stripes: 0xd4af37, price: 300 },
  { id: 'red', name: 'Красный адидас', shirt: 0xc62828, pants: 0x111111, stripes: 0xffffff, price: 300 },
  { id: 'gold', name: 'Золотой на стрим', shirt: 0xd4af37, pants: 0x3e2723, stripes: 0x111111, price: 1500 },
  { id: 'pink', name: 'Розовый «для Ники»', shirt: 0xf48fb1, pants: 0xf48fb1, stripes: 0xffffff, price: 700 },
  { id: 'camo', name: 'Камуфляж', shirt: 0x556b2f, pants: 0x4b5320, stripes: 0x222222, price: 900 },
];
const DEF_SAVE = { money: 300, hp: 100, armor: 0, weapons: { fist: 1 }, ammo: { pistol: 0, uzi: 0, shotgun: 0, rpg: 0 }, cur: 'fist', story: 0, cars: [], outfit: 'gucci', stash: {}, day: 0, wanted: 0, energy: 0, tod: 10 / 24, subs: 1200, stats: { kills: 0, crashes: 0, donates: 0, taxi: 0 } };
let S = JSON.parse(JSON.stringify(DEF_SAVE));
try { const s = JSON.parse(localStorage.getItem('gm2save') || 'null'); if (s) { S = Object.assign(S, s); S.ammo = Object.assign({ pistol: 0, uzi: 0, shotgun: 0, rpg: 0 }, s.ammo); S.stats = Object.assign(DEF_SAVE.stats, s.stats || {}); } S.wanted = 0; S.cars = [...new Set(S.cars)]; } catch (e) { }
TOD.t = S.tod || TOD.t;
function save() { S.tod = TOD.t; try { localStorage.setItem('gm2save', JSON.stringify(S)); } catch (e) { } }

/* =================== PLAYER =================== */
const P = { x: 0, z: 0, y: 0, vy: 0, yaw: 0, speed: 0, car: null, inside: null, dead: false, kind: 'player', aimT: 0, fireCd: 0, downT: 0, h: null, air: false };
function buildPlayerModel() {
  const o = OUTFITS.find(o => o.id === S.outfit) || OUTFITS[0];
  if (P.h) removeHuman(P.h);
  P.h = makeHuman({ skin: 0xf1c8a0, hair: 0x4e342e, shirt: o.shirt, pants: o.pants, stripes: o.stripes, shoe: 0xf5f5f5 });
  P.h.root.position.set(P.x, P.y, P.z);
}
function knockPlayer(vx, vy, vz) {
  if (P.car || P.inside || P.dead) return;
  startRagdoll(P.h, vx, vy, vz, rand(-2, 2)); P.downT = 2.4; sfx('thud', .8);
}

/* =================== INPUT =================== */
const input = { mx: 0, mz: 0, fire: false, jump: false, act: false, keys: {} };
let camYaw = Math.PI, camPitch = .26, camDragT = 0, camDist = 0;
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
  if (e.pointerType === 'mouse' && document.pointerLockElement) { camYaw -= e.movementX * .0042; camPitch = clamp(camPitch + e.movementY * .003, -.35, 1.1); camDragT = 1.5; return; }
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const d = Math.hypot(dx, dy), m = 50;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    input.mx = dx / m; input.mz = dy / m; joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookId) {
    camYaw -= (e.clientX - lookLast.x) * .0075; camPitch = clamp(camPitch + (e.clientY - lookLast.y) * .005, -.35, 1.1);
    lookLast = { x: e.clientX, y: e.clientY }; camDragT = 1.5;
  }
});
const endPtr = e => {
  if (e.pointerType === 'mouse') input.fire = false;
  if (e.pointerId === joyId) { joyId = null; input.mx = input.mz = 0; joyEl.style.display = 'none'; joyKnob.style.transform = ''; }
  if (e.pointerId === lookId) lookId = null;
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
function holdBtn(id, on, off) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); on(); }); const f = () => { b.classList.remove('on'); off && off(); }; b.addEventListener('pointerup', f); b.addEventListener('pointerleave', f); b.addEventListener('pointercancel', f); }
let hornT = 0;
holdBtn('#bFire', () => input.fire = true, () => input.fire = false);
holdBtn('#bJump', () => input.jump = true);
holdBtn('#bAct', () => input.act = true);
holdBtn('#bWep', () => cycleWeapon());
holdBtn('#bHorn', () => { sfx('horn'); hornT = .6; });
holdBtn('#bPause', () => openPause());
holdBtn('#bJob', () => jobButton());
addEventListener('keydown', e => {
  input.keys[e.code] = true;
  if (e.code === 'Space') input.jump = true;
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') input.act = true;
  if (e.code === 'KeyQ') cycleWeapon();
  if (e.code === 'KeyH') { sfx('horn'); hornT = .6; }
  if (e.code === 'KeyJ') input.fire = true;
  if (e.code === 'KeyT') jobButton();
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

/* =================== PLAYER ON FOOT =================== */
function updPlayerFoot(dt) {
  const h = P.h;
  if (P.downT > 0 || (h.rd && h.rd.on)) { // ragdolled
    P.downT -= dt; stepRagdoll(h, dt); const pv = h.rd.pts[3].p; P.x = pv.x; P.z = pv.z; P.y = groundY(P.x, P.z);
    if (P.downT <= 0 && (h.rd.rest > .2 || P.downT < -2.5)) { h.rd = null; h.anim.mode = 'getup'; h.anim.t = 0; P.getupT = .7; P.downT = 0; P.yaw = camYaw; }
    else if (P.downT <= 0) { h.root.position.set(P.x, P.y, P.z); return; }
    h.root.position.set(P.x, P.y, P.z); return;
  }
  const { mx, mz } = readMove();
  const mag = Math.min(1, Math.hypot(mx, mz));
  let sp = (S.energy > 0 ? 9.8 : 7.4) * mag; if (mag < .55) sp = mag * 3.2;
  if (P.getupT > 0) { P.getupT -= dt; sp = 0; if (P.getupT <= 0) h.anim.mode = 'idle'; }
  if (sp > .1) {
    const a = camYaw - Math.atan2(mx, -mz);
    P.x += Math.sin(a) * sp * dt; P.z += Math.cos(a) * sp * dt;
    if (P.aimT <= 0) P.yaw += angDiff(P.yaw, a) * Math.min(1, dt * 12);
  }
  P.speed = sp;
  const gy = P.inside ? 0 : groundY(P.x, P.z);
  if (input.jump && !P.air && P.getupT <= 0) { P.vy = 7.5; P.air = true; sfx('jump', .5); }
  input.jump = false;
  P.vy -= 22 * dt; P.y += P.vy * dt;
  if (P.y <= gy) { if (P.air && P.vy < -14) { hurtPlayer((-P.vy - 14) * 4); } P.y = gy; P.vy = 0; P.air = false; }
  else if (P.y > gy + .35 && !P.air) P.air = true;
  if (!P.air && P.y > gy) P.y = gy;
  collideCircle(P, .38, P.y + .5);
  for (const c of cars) { if (Math.abs(c.y - P.y) > 1.8) continue; const [lx, lz] = toLocal(c, P.x, P.z); const hw = c.T.W / 2 + .38, hl = c.T.L / 2 + .38; if (Math.abs(lx) < hw && Math.abs(lz) < hl) { if (hw - Math.abs(lx) < hl - Math.abs(lz)) { const [wx, wz] = toWorld(c, Math.sign(lx) * hw, lz); P.x = wx; P.z = wz; } else { const [wx, wz] = toWorld(c, lx, Math.sign(lz) * hl); P.x = wx; P.z = wz; } } }
  if (!P.inside) { P.x = clamp(P.x, -LIMIT, LIMIT); P.z = clamp(P.z, -LIMIT, LIMIT); footVsProps(); }
  P.aimT -= dt;
  const A = h.anim; A.speed = P.air ? 0 : sp; A.mode = P.air ? 'air' : P.getupT > 0 ? 'getup' : 'idle'; A.weapon = S.cur; A.aim = P.aimT > 0 ? 1 : 0; A.pitch = clamp(-(camPitch - .26) * .8, -.6, .6);
  animate(h, dt);
  h.root.position.set(P.x, P.y, P.z); h.root.rotation.y = P.yaw; h.visible = true; h.carMat = null;
}

/* =================== CHARACTERS =================== */
const chars = [], cars = [];
const PED_LINES = ['Это же Мелстрой!', 'Мелстрой, донатни!', 'Можно фотку?', 'Ты лох, Мелстрой!', 'Где мои деньги?', 'Мелстрой, спой!', 'Я твой подписчик с 2019', 'О, стример!', 'Скинь на карту, а?', 'Мама, я в стриме!', 'Подпишись на меня!', 'А правда, что Гелик в кредит?'];
const PANIC = ['А-А-А!', 'Помогите!', 'Он псих!', 'Полиция!!!', 'Мама!', 'Не стреляй!', 'Беги!!!'];
const GANG_LINES = ['Э, ты чё тут забыл?', 'Слышь, стример!', 'Деньги есть? А если найду?', 'Это наш район!', 'Сейчас стрим закончится'];
const COP_LINES = ['Стоять! Полиция!', 'Руки за голову!', 'Мелстрой, сдавайся!', 'Работает ОМОН!', 'Лежать!'];

/* ---------- sidewalk nav graph ---------- */
const NAV = []; // nodes {x,z,nb:[{n, cross:{axis,i,j}|null}]}
{
  const id = (bx, bz, k) => (bx * NB + bz) * 4 + k;
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
    const X0 = blockMin(bx) + 2.2, Z0 = blockMin(bz) + 2.2, X1 = blockMin(bx) + BLK - 2.2, Z1 = blockMin(bz) + BLK - 2.2;
    NAV[id(bx, bz, 0)] = { x: X0, z: Z0, nb: [] }; NAV[id(bx, bz, 1)] = { x: X1, z: Z0, nb: [] }; NAV[id(bx, bz, 2)] = { x: X1, z: Z1, nb: [] }; NAV[id(bx, bz, 3)] = { x: X0, z: Z1, nb: [] };
  }
  const link = (a, b, cross) => { NAV[a].nb.push({ n: b, cross }); NAV[b].nb.push({ n: a, cross }); };
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
    for (let k = 0; k < 4; k++) link(id(bx, bz, k), id(bx, bz, (k + 1) % 4), null);
    if (bx < NB - 1) { link(id(bx, bz, 1), id(bx + 1, bz, 0), { axis: 'z', i: bx + 1, j: bz }); link(id(bx, bz, 2), id(bx + 1, bz, 3), { axis: 'z', i: bx + 1, j: bz + 1 }); }
    if (bz < NB - 1) { link(id(bx, bz, 3), id(bx, bz + 1, 0), { axis: 'x', i: bx, j: bz + 1 }); link(id(bx, bz, 2), id(bx, bz + 1, 1), { axis: 'x', i: bx + 1, j: bz + 1 }); }
  }
}
function nearestNode(x, z) { let b = 0, bd = 1e9; for (let i = 0; i < NAV.length; i++) { const d = Math.abs(NAV[i].x - x) + Math.abs(NAV[i].z - z); if (d < bd) { bd = d; b = i; } } return b; }

function spawnChar(kind, x, z, o = {}) {
  let look = {};
  if (kind === 'cop') look = { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111 };
  if (kind === 'swat') look = { shirt: 0x263238, pants: 0x263238, cap: 0x111111, vest: 0x37474f, shoe: 0x111111 };
  if (kind === 'enemy') look = { shirt: o.shirt ?? 0xb71c1c, pants: 0x212121 };
  if (kind === 'gang') look = { shirt: pick([0x1c1c1c, 0x283593, 0x37474f]), pants: pick([0x1c1c1c, 0x283593]), stripes: 0xffffff, cap: pick([0x111111, undefined]), shoe: 0xf5f5f5 };
  const h = makeHuman(look);
  const c = { kind, h, x, z, y: groundY(x, z), yaw: rand(0, 6.28), hp: { cop: 80, swat: 140, enemy: o.hp ?? 90, gang: 70 }[kind] ?? 50, dead: false, deadT: 0, state: 'walk', speed: 0, fireCd: rand(.5, 1.5), losT: rand(0, .3), see: false, aggro: false, downT: 0, ...o };
  c.weapon = o.weapon ?? (kind === 'cop' ? 'pistol' : kind === 'swat' ? 'uzi' : kind === 'gang' ? pick(['bat', 'pistol', 'fist']) : kind === 'enemy' ? (o.boss ? 'uzi' : 'pistol') : 'fist');
  if (kind === 'ped') { c.type = Math.random() < .15 ? 'brave' : Math.random() < .12 ? 'fan' : 'normal'; c.node = nearestNode(x, z); c.prev = -1; c.target = c.node; }
  h.root.position.set(c.x, c.y, c.z);
  chars.push(c); return c;
}
function removeChar(c) { c.removed = true; removeHuman(c.h); const i = chars.indexOf(c); if (i >= 0) chars.splice(i, 1); }

/* ---------- damage / death ---------- */
function hurtChar(c, dmg, src, sx, sz, vx = 0, vy = 0, vz = 0) {
  if (c.dead) { if (c.h.rd && (vx || vy || vz)) rdImpulse(c.h, vx * .6, vy * .6, vz * .6); return; }
  c.hp -= dmg; c.h.anim.flinch = 1;
  const bx = sx !== undefined ? c.x - sx : 0, bz = sz !== undefined ? c.z - sz : 0, bl = Math.hypot(bx, bz) || 1;
  blood(c.x, c.y + 1.3, c.z, src === 'punch' ? 4 : 9, bx / bl, bz / bl); sfx('hit', volAt(c.x, c.z) * .7);
  const byPlayer = src !== 'npc' && src !== 'cop';
  if (byPlayer) {
    if (c.kind === 'ped') { if (c.type === 'brave' && c.hp > 15 && src === 'punch') { c.state = 'fight'; bubble(c, pick(['Ах ты!', 'Сам напросился!', 'Получай!']), 1.5); } else panicChar(c, sx ?? P.x, sz ?? P.z); }
    if (c.kind === 'gang') groupAggro(c);
    if (c.kind === 'enemy') groupAggro(c);
    if (c.kind === 'cop' || c.kind === 'swat') addCrime('copAssault', c.x, c.z);
    else if (c.kind !== 'enemy') addCrime('assault', c.x, c.z);
  }
  if (c.hp <= 0) {
    c.dead = true; c.deadT = 0; c.state = 'dead';
    const f = src === 'gun' ? 2.5 : src === 'shotgun' ? 6 : 1.5;
    startRagdoll(c.h, vx || bx / bl * f, vy || (src === 'shotgun' ? 2 : .5), vz || bz / bl * f, rand(-1.5, 1.5));
    setTimeout(() => !c.removed && bloodPool(c.h.rd ? c.h.rd.pts[2].p.x : c.x, c.h.rd ? c.h.rd.pts[2].p.z : c.z, rand(1.8, 2.8)), 900);
    if (byPlayer) {
      S.stats.kills++;
      if (c.kind === 'cop' || c.kind === 'swat') addCrime('copKill', c.x, c.z); else if (c.kind !== 'enemy' && c.kind !== 'gang') addCrime('murder', c.x, c.z);
      if (c.kind !== 'enemy' && Math.random() < .65) dropCash(c.x, c.z, irand(20, c.kind === 'cop' ? 160 : c.kind === 'gang' ? 250 : 90));
      hype(c.kind === 'ped' ? 3 : 5, 'kill');
    }
    for (const o of chars) if (!o.dead && o.kind === 'ped' && Math.hypot(o.x - c.x, o.z - c.z) < 14) panicChar(o, c.x, c.z);
    if (c.onDeath) c.onDeath(c);
  } else if ((src === 'car' || src === 'boom') && (Math.abs(vx) + Math.abs(vz) > 3)) {
    startRagdoll(c.h, vx, vy, vz, rand(-2, 2)); c.downT = 2.6;
  }
}
function panicChar(c, x, z) { if (c.kind !== 'ped' || c.dead) return; if (c.state !== 'flee' && c.state !== 'cower' && Math.random() < .35) bubble(c, pick(PANIC), 1.4); if (c.state !== 'flee' && Math.random() < .25) sfx('scream', volAt(c.x, c.z) * .5); c.threat = { x, z }; const d = Math.hypot(c.x - x, c.z - z); c.state = d < 7 && Math.random() < .4 ? 'cower' : 'flee'; c.stateT = c.state === 'cower' ? rand(1.5, 3) : 0; }
function groupAggro(c) { c.aggro = true; for (const o of chars) if (o !== c && !o.dead && ((c.group && o.group === c.group) || (c.kind === 'gang' && o.kind === 'gang' && Math.hypot(o.x - c.x, o.z - c.z) < 30))) o.aggro = true; }
const cashDrops = [];
const cashGeo = new THREE.BoxGeometry(.5, .12, .28), cashMat = new THREE.MeshLambertMaterial({ color: 0x43a047, emissive: 0x1b5e20, emissiveIntensity: .4 });
function dropCash(x, z, v) { const m = new THREE.Mesh(cashGeo, cashMat); m.position.set(x, groundY(x, z) + .3, z); scene.add(m); cashDrops.push({ m, x, z, v, t: 60 }); }
function updCash(dt) {
  for (let i = cashDrops.length - 1; i >= 0; i--) {
    const c = cashDrops[i]; c.t -= dt; c.m.rotation.y += dt * 3; c.m.position.y = groundY(c.x, c.z) + .35 + Math.sin(GT.t * 4 + i) * .08;
    if (!P.car && Math.hypot(P.x - c.x, P.z - c.z) < 1.4) { S.money += c.v; sfx('cash'); toast(`+${c.v} ₽`, 'good', 1200); c.t = 0; updHud(); }
    if (c.t <= 0) { scene.remove(c.m); cashDrops.splice(i, 1); }
  }
}

/* ---------- crimes & witnesses ---------- */
const CRIME = { assault: 1, carjack: 1, shoot: 1, murder: 1, explosion: 1, copAssault: 2, copKill: 2, ram: 1 };
let crimeCd = 0;
function addCrime(type, x, z) {
  const lvl = CRIME[type] || 1;
  if (copSees(x, z, 45)) { if (type === 'copKill') addWanted(S.wanted < 2 ? 2 - S.wanted + 1 : 1); else if (S.wanted < lvl || type === 'murder' || type === 'copAssault') addWanted(S.wanted < lvl ? lvl - S.wanted : (Math.random() < .5 ? 1 : 0)); police.lastX = P.x; police.lastZ = P.z; police.seenT = 0; return; }
  if (type === 'explosion' && S.wanted === 0) { addWanted(1); return; }
  if (crimeCd > 0) return; crimeCd = 1.5;
  let w = null, wd = 26;
  for (const c of chars) { if (c.kind !== 'ped' || c.dead || c.state === 'call') continue; const d = Math.hypot(c.x - x, c.z - z); if (d < wd && d > 2 && Math.random() < .7 && los(c.x, c.z, x, z)) { wd = d; w = c; } }
  if (w && S.wanted < 3) { w.state = 'call'; w.stateT = 4.5; w.callLvl = lvl; bubble(w, 'Алло, полиция?!', 3); }
}
function copSees(x, z, R = 40) {
  for (const c of chars) if ((c.kind === 'cop' || c.kind === 'swat') && !c.dead && c.downT <= 0 && Math.hypot(c.x - x, c.z - z) < R && los(c.x, c.z, x, z)) return true;
  for (const c of cars) if ((c.type === 'police' || c.type === 'swat') && c.driver === 'cop' && Math.hypot(c.x - x, c.z - z) < R + 10 && los(c.x, c.z, x, z)) return true;
  if (heli && !heli.dead && Math.hypot(heli.x - x, heli.z - z) < 70) return true;
  return false;
}

/* ---------- player damage / wanted ---------- */
let hurtFlash = 0;
function hurtPlayer(d) {
  if (P.dead || d <= 0) return;
  if (S.armor > 0) { const a = Math.min(S.armor, d * .7); S.armor -= a; d -= a; }
  S.hp -= d; hurtFlash = .35; $('#flash').style.opacity = clamp(d / 30, .15, .5);
  if (!P.car) blood(P.x, P.y + 1.3, P.z, 5);
  if (S.hp <= 0) { S.hp = 0; die('wasted'); }
  updHud();
}
const police = { lastX: 0, lastZ: 0, seenT: 99, evadeT: 0 };
function addWanted(n) {
  const old = S.wanted; S.wanted = clamp(S.wanted + n, 0, 5); police.evadeT = 0; police.lastX = P.x; police.lastZ = P.z; police.seenT = 0;
  if (S.wanted > old) { sfx('star'); updHud(); if (S.wanted >= 3 && old < 3) chatMsg(pick(['ЖЕСТЬ, ПОГОНЯ!!!', 'три звезды 😱', 'копы!!!']), 'hot'); hype(S.wanted * 2, 'wanted'); }
}

/* =================== CHARACTER UPDATE =================== */
const _tgt = { x: 0, z: 0 };
function moveChar(c, dx, dz, sp, dt, face = true) {
  const d = Math.hypot(dx, dz); if (d < 1e-3) return;
  c.x += dx / d * sp * dt; c.z += dz / d * sp * dt;
  if (face) c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
  c.speed = sp;
}
function updChar(c, dt) {
  const h = c.h;
  if (c.dead) {
    c.deadT += dt; if (h.rd && c.deadT < 8) stepRagdoll(h, dt);
    if (h.rd) { c.x = h.rd.pts[3].p.x; c.z = h.rd.pts[3].p.z; }
    return;
  }
  if (c.downT > 0) {
    c.downT -= dt; stepRagdoll(h, dt); c.x = h.rd.pts[3].p.x; c.z = h.rd.pts[3].p.z;
    if (c.downT <= 0) { h.rd = null; h.anim.mode = 'getup'; h.anim.t = 0; c.getupT = .7; c.y = groundY(c.x, c.z); if (c.kind === 'ped') { if (Math.random() < .4) { c.state = 'fight'; bubble(c, pick(['Ты чё, слепой?!', 'Сейчас получишь!', 'Ну всё!']), 1.8); } else panicChar(c, P.x, P.z); } }
    return;
  }
  c.speed = 0; let mode = 'idle', aim = false;
  if (c.getupT > 0) { c.getupT -= dt; mode = 'getup'; }
  else {
    const dP = Math.hypot(P.x - c.x, P.z - c.z);
    c.losT -= dt; if (c.losT <= 0) { c.losT = .35; c.see = dP < 50 && !P.inside && los(c.x, c.z, P.x, P.z); }
    // dodge fast cars
    if (c.kind !== 'swat') for (const car of cars) { const sp = speedOf(car); if (sp < 7 || car.dead) continue; const rx = c.x - car.x, rz = c.z - car.z, dd = Math.hypot(rx, rz); if (dd > 9 || dd < 1) continue; if ((rx * car.vx + rz * car.vz) / (dd * sp) > .85 && Math.random() < dt * 1.2) { const side = Math.sign(rx * car.vz - rz * car.vx) || 1; c.x += car.vz / sp * side * 1.6; c.z -= car.vx / sp * side * 1.6; if (c.kind === 'ped') { panicChar(c, car.x, car.z); } break; } }
    if (c.kind === 'ped') mode = updPed(c, dt, dP);
    else { const r = updFighter(c, dt, dP); mode = r.mode; aim = r.aim; }
  }
  // collisions
  if (c.speed > 0) collideCircle(c, .38, 1);
  for (const car of cars) {
    if (Math.abs(car.y - c.y) > 2) continue; const [lx, lz] = toLocal(car, c.x, c.z); const hw = car.T.W / 2 + .35, hl = car.T.L / 2 + .35;
    if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
      const s = Math.sin(car.yaw), co = Math.cos(car.yaw), rx = c.x - car.x, rz = c.z - car.z;
      const vpx = car.vx + car.w * rz, vpz = car.vz - car.w * rx, sp = Math.hypot(vpx, vpz);
      if (sp > 4.5 && !car.dead) {
        const by = car.driver === 'player' ? 'car' : 'npc';
        hurtChar(c, sp * (sp > 12 ? 6 : 3.5), by, car.x, car.z, vpx * 1.15, 2.5 + sp * .22, vpz * 1.15);
        sfx('thud', volAt(c.x, c.z)); if (car.driver === 'player') { hype(2, 'hit'); dent(car, lx, lz, sp * .006); }
        car.vx *= .93; car.vz *= .93; return;
      } else if (hw - Math.abs(lx) < hl - Math.abs(lz)) { const [wx, wz] = toWorld(car, Math.sign(lx) * hw, lz); c.x = wx; c.z = wz; } else { const [wx, wz] = toWorld(car, lx, Math.sign(lz) * hl); c.x = wx; c.z = wz; }
    }
  }
  c.x = clamp(c.x, -LIMIT, LIMIT); c.z = clamp(c.z, -LIMIT, LIMIT); c.y = groundY(c.x, c.z);
  const A = h.anim; A.speed = c.speed; A.mode = mode; A.weapon = c.weapon; A.aim = aim ? 1 : 0; A.pitch = 0;
  const near = Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z) < 150;
  h.visible = true; if (near) animate(h, dt);
  h.root.position.set(c.x, c.y, c.z); h.root.rotation.y = c.yaw;
}
function updPed(c, dt, dP) {
  if (gunfireT > 0 && c.state !== 'flee' && c.state !== 'cower' && c.state !== 'fight' && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 32) panicChar(c, gunfireX, gunfireZ);
  if (c.state === 'taxi') { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); return Math.sin(GT.t * 3) > 0 ? 'phone' : 'idle'; }
  if (c.state === 'cower') { c.stateT -= dt; if (c.stateT <= 0) c.state = 'flee'; return 'cower'; }
  if (c.state === 'call') {
    c.stateT -= dt; c.yaw += angDiff(c.yaw, Math.atan2(P.x - c.x, P.z - c.z)) * dt * 3;
    if (c.stateT <= 0) { c.state = 'flee'; c.threat = { x: P.x, z: P.z }; if (S.wanted < c.callLvl + 1) { addWanted(Math.max(1, c.callLvl - S.wanted)); toast('📞 Свидетель вызвал полицию', 'bad', 2000); } }
    return 'phone';
  }
  if (c.state === 'flee') {
    const dx = c.x - c.threat.x, dz = c.z - c.threat.z, d = Math.hypot(dx, dz) || 1;
    moveChar(c, dx, dz, 6.2, dt); if (collideCircle(c, .38, 1)) { c.threat.x += rand(-25, 25); c.threat.z += rand(-25, 25); }
    if (d > 70) { c.state = 'walk'; c.node = nearestNode(c.x, c.z); c.target = c.node; }
    return 'panic';
  }
  if (c.state === 'fight') {
    if (P.dead || P.car || dP > 25) { c.state = 'walk'; c.node = nearestNode(c.x, c.z); c.target = c.node; return 'idle'; }
    if (dP > 1.4) moveChar(c, P.x - c.x, P.z - c.z, 5.5, dt); else { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); c.fireCd -= dt; if (c.fireCd <= 0) { c.fireCd = .8; c.h.anim.punch = .28; c.h.anim.punchSide = !c.h.anim.punchSide; setTimeout(() => { if (!c.dead && Math.hypot(P.x - c.x, P.z - c.z) < 1.8 && !P.car) { hurtPlayer(6); sfx('punch', .6); } }, 140); } }
    return 'idle';
  }
  if (c.state === 'fan') {
    c.stateT -= dt; if (dP > 2.2 && c.stateT > 3) moveChar(c, P.x - c.x, P.z - c.z, 2.4, dt); else { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); if (!c.photo) { c.photo = 1; bubble(c, pick(['*щёлк* 📸', 'Скину в тикток!', 'Спасибо, брат!']), 2); hype(1, 'fan'); } }
    if (c.stateT <= 0 || P.car) { c.state = 'walk'; } return c.photo ? 'phone' : 'idle';
  }
  // walk along nav graph
  if (c.type === 'fan' && !c.fanDone && dP < 10 && !P.car && !P.dead) { c.fanDone = true; c.state = 'fan'; c.stateT = 7; bubble(c, pick(['Мелстрой!!! Можно фотку?', 'О, это же он!', 'Брат, сфоткаемся?']), 2); return 'idle'; }
  if (dP < 4 && !P.car && !c.said && Math.random() < dt * .6) { c.said = true; bubble(c, pick(PED_LINES), 2.2); }
  const N = NAV[c.target];
  const dx = N.x - c.x, dz = N.z - c.z, d = Math.hypot(dx, dz);
  if (d < .6) {
    // choose next edge
    const opts = NAV[c.target].nb.filter(e => e.n !== c.prev); const e = pick(opts.length ? opts : NAV[c.target].nb);
    if (e.cross) { const par = (e.cross.i + e.cross.j) % 2; const st = lightState(e.cross.axis, par); if (st !== 'r') { c.waitT = (c.waitT || 0) + dt; c.yaw += angDiff(c.yaw, Math.atan2(NAV[e.n].x - c.x, NAV[e.n].z - c.z)) * dt * 4; if (c.waitT < 20) return 'idle'; } }
    c.waitT = 0; c.prev = c.target; c.target = e.n; c.crossing = !!e.cross;
    return 'idle';
  }
  moveChar(c, dx, dz, c.crossing ? 2.3 : 1.6, dt);
  return 'idle';
}
function updFighter(c, dt, dP) {
  const isCop = c.kind === 'cop' || c.kind === 'swat';
  let hostile;
  if (isCop) hostile = S.wanted > 0;
  else if (c.kind === 'gang') { if (!c.aggro && dP < 7 && !P.car && !P.dead) { c.warnT = (c.warnT || 0) + dt; if (!c.warned) { c.warned = 1; bubble(c, pick(GANG_LINES), 2.2); } if (c.warnT > 3.5) groupAggro(c); } else c.warnT = 0; if (gunfireT > 0 && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 25) groupAggro(c); hostile = c.aggro && dP < 70; }
  else { if (!c.aggro && dP < 30 && c.see) groupAggro(c); hostile = c.aggro; }
  if (!hostile || P.dead || P.inside) {
    if (c.guard) { const dx = c.guard.x - c.x, dz = c.guard.z - c.z; if (Math.hypot(dx, dz) > 2.5) { moveChar(c, dx, dz, 2, dt); return { mode: 'idle', aim: false }; } }
    if (isCop && c.home) { const dx = c.home.x - c.x, dz = c.home.z - c.z; if (Math.hypot(dx, dz) > 2) moveChar(c, dx, dz, 2.2, dt); }
    return { mode: 'idle', aim: false };
  }
  const tx = P.car ? P.car.x : P.x, tz = P.car ? P.car.z : P.z;
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1;
  if (c.see && isCop) { police.lastX = P.x; police.lastZ = P.z; police.seenT = 0; }
  const W = WEAPONS[c.weapon] || WEAPONS.pistol;
  const arrest = isCop && S.wanted <= 1;
  if (W.melee || arrest) {
    if (d > 1.3) moveChar(c, dx, dz, isCop ? 6.4 : 6, dt);
    else { c.yaw = Math.atan2(dx, dz); c.fireCd -= dt; if (arrest && !P.car) bustT += dt * 1.3; else if (c.fireCd <= 0 && !P.car) { c.fireCd = W.rate * 2.2; c.h.anim.punch = .28; setTimeout(() => { if (!c.dead && Math.hypot(P.x - c.x, P.z - c.z) < 2.2 && !P.car) { hurtPlayer(W.dmg * .35); sfx(c.weapon === 'bat' ? 'bat' : 'punch', .7); if (c.weapon === 'bat' && Math.random() < .25) knockPlayer(dx / d * 4, 3, dz / d * 4); } }, 150); } }
    if (arrest && c.see && d < 2) bustT += 0;
    return { mode: 'idle', aim: false };
  }
  // gunfighter: engage / strafe / cover
  c.tac = c.tac || { m: 'move', t: 0, side: Math.random() < .5 ? 1 : -1 };
  const T = c.tac; T.t -= dt;
  const inRange = c.see && d < (c.kind === 'swat' ? 38 : 32);
  if (!inRange) {
    // approach last known position
    const gx = c.see ? tx : (isCop ? police.lastX : tx), gz = c.see ? tz : (isCop ? police.lastZ : tz);
    if (Math.hypot(gx - c.x, gz - c.z) > 3) moveChar(c, gx - c.x, gz - c.z, 5.6, dt); else if (isCop) { c.yaw += dt; }
    return { mode: 'idle', aim: false };
  }
  if (T.t <= 0) {
    if (T.m === 'shoot') { T.m = c.hp < (c.kind === 'enemy' ? 45 : 35) && Math.random() < .45 ? 'cover' : 'strafe'; T.t = rand(.8, 1.6); T.side = Math.random() < .5 ? 1 : -1; if (T.m === 'cover') T.spot = findCover(c, tx, tz); }
    else { T.m = 'shoot'; T.t = rand(1.2, 2.6); }
  }
  c.yaw = Math.atan2(dx, dz);
  if (T.m === 'strafe') { moveChar(c, -dz / d * T.side, dx / d * T.side, 3.6, dt, false); if (d > 18) moveChar(c, dx, dz, 2.5, dt, false); }
  else if (T.m === 'cover' && T.spot) { const sx = T.spot.x - c.x, sz = T.spot.z - c.z; if (Math.hypot(sx, sz) > .8) { moveChar(c, sx, sz, 5.5, dt); return { mode: 'idle', aim: false }; } return { mode: 'cower', aim: false }; }
  c.fireCd -= dt;
  if (T.m === 'shoot' && c.fireCd <= 0) { c.fireCd = c.boss ? .14 : c.weapon === 'uzi' ? .16 : c.kind === 'swat' ? .2 : rand(.7, 1.2); if (c.weapon === 'uzi' && Math.random() < .25) c.fireCd = .9; npcShoot(c, tx, tz, d); }
  return { mode: 'idle', aim: true };
}
function findCover(c, tx, tz) {
  let best = null, bd = 1e9;
  for (let k = 0; k < 10; k++) { const a = rand(0, 6.28), r = rand(3, 9), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (pointBlocked(x, z)) continue; if (los(x, z, tx, tz)) continue; const dd = Math.hypot(x - c.x, z - c.z); if (dd < bd) { bd = dd; best = { x, z }; } }
  return best;
}
let gunfireT = 0, gunfireX = 0, gunfireZ = 0, bustT = 0;
function npcShoot(c, tx, tz, d) {
  sfx(c.weapon === 'uzi' ? 'smg' : 'pistol', volAt(c.x, c.z) * .8);
  const a = V3(c.x + Math.sin(c.yaw) * .7, c.y + 1.45, c.z + Math.cos(c.yaw) * .7);
  c.h.anim.recoil = 1;
  const moving = P.car ? speedOf(P.car) > 8 : P.speed > 3;
  const base = c.boss ? .42 : c.kind === 'swat' ? .4 : c.kind === 'cop' ? .32 : .3;
  const hitP = base * (moving ? .55 : 1) * clamp(1.4 - d / 28, .25, 1) * (P.downT > 0 ? .5 : 1);
  const hit = Math.random() < hitP;
  const b = V3(tx + (hit ? 0 : rand(-2, 2)), (P.car ? P.car.y + 1 : P.y + 1.2) + (hit ? 0 : rand(-.5, 1)), tz + (hit ? 0 : rand(-2, 2)));
  tracer(a, b);
  if (hit) { if (P.car) { damageCar(P.car, c.boss ? 4 : 7); sparks(b.x, b.y, b.z, 3); sfx('metal', .4); if (Math.random() < .12) { hurtPlayer(5); } } else hurtPlayer(c.boss ? 6 : c.kind === 'swat' ? 8 : 7); }
  else { if (Math.random() < .3) sfx('ric', .3); }
  gunfireT = Math.max(gunfireT, 1); gunfireX = c.x; gunfireZ = c.z;
}

/* =================== TRAFFIC AI =================== */
const LANE = 3.5;
const idxOf = v => clamp(Math.round((v + HALF) / PITCH), 0, NB);
const rightOf = (dx, dz) => [-dz, dx];
function planNext(c) {
  const ai = c.ai, dx = ai.dx, dz = ai.dz;
  const along = dx ? c.x : c.z, dir = dx || dz;
  let ni = idxOf(along + dir * (PITCH / 2 + 4)); if ((roadPos(ni) - along) * dir < 11) ni = clamp(ni + dir, 0, NB);
  const ri = idxOf(dx ? c.z : c.x);
  const cx = dx ? roadPos(ni) : roadPos(ri), cz = dx ? roadPos(ri) : roadPos(ni);
  const [rx, rz] = rightOf(dx, dz);
  const S0 = { x: cx - dx * 10.8 + rx * LANE, z: cz - dz * 10.8 + rz * LANE, stop: { axis: dx ? 'x' : 'z', par: ((dx ? ni : ri) + (dx ? ri : ni)) % 2 } };
  ai.path.push(S0);
  // options
  const opts = [];
  const iIdx = dx ? ni : ri, jIdx = dx ? ri : ni; // intersection grid coords (x index, z index)
  const canGo = (ndx, ndz) => { const ii = iIdx + ndx, jj = jIdx + ndz; return ii >= 0 && ii <= NB && jj >= 0 && jj <= NB; };
  if (canGo(dx, dz)) opts.push([dx, dz], [dx, dz]);
  const [lx, lz] = [-rx, -rz]; if (canGo(rx, rz)) opts.push([rx, rz]); if (canGo(lx, lz)) opts.push([lx, lz]);
  const nd = opts.length ? pick(opts) : [-dx, -dz];
  const [nrx, nrz] = rightOf(nd[0], nd[1]);
  const E = { x: cx + nd[0] * 10.8 + nrx * LANE, z: cz + nd[1] * 10.8 + nrz * LANE };
  const straight = nd[0] === dx && nd[1] === dz;
  const Cc = straight ? { x: (S0.x + E.x) / 2, z: (S0.z + E.z) / 2 } : nd[0] === -dx && nd[1] === -dz ? { x: cx + dx * 4, z: cz + dz * 4 } : { x: cx + rx * LANE + nrx * LANE, z: cz + rz * LANE + nrz * LANE };
  for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; ai.path.push({ x: u * u * S0.x + 2 * u * t * Cc.x + t * t * E.x, z: u * u * S0.z + 2 * u * t * Cc.z + t * t * E.z, curve: !straight }); }
  ai.dx = nd[0]; ai.dz = nd[1];
}
function initLaneAI(c, dx, dz) { c.ai = { mode: 'lane', dx, dz, path: [], pi: 0, cruise: rand(10, 14), stuckT: 0, bumped: 0, angry: 0 }; planNext(c); }
function spawnTraffic(type, nearX, nearZ, minD = 60, maxD = 140, driver = 'npc') {
  for (let tries = 0; tries < 24; tries++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), dirS = Math.random() < .5 ? 1 : -1;
    const dx = horiz ? dirS : 0, dz = horiz ? 0 : dirS;
    const segI = irand(0, NB - 1), along = blockMin(segI) + rand(8, BLK - 8);
    const [rx, rz] = rightOf(dx, dz);
    const x = horiz ? along : roadPos(ri) + rx * LANE, z = horiz ? roadPos(ri) + rz * LANE : along;
    const d = Math.hypot(x - nearX, z - nearZ); if (d < minD || d > maxD) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 9)) continue;
    // avoid popping in right in front of the camera
    _v.set(x, 1, z).project(camera); if (d < 90 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) continue;
    const c = makeCar(type); c.x = x; c.z = z; c.yaw = Math.atan2(dx, dz); c.driver = driver; c.y = groundY(x, z);
    c.vx = dx * 8; c.vz = dz * 8;
    if (driver === 'npc') initLaneAI(c, dx, dz); else c.ai = { mode: 'chase' };
    addDriver(c, driver === 'cop' ? 'cop' : type === 'swat' ? 'swat' : 'ped');
    cars.push(c); return c;
  }
  return null;
}
function addDriver(c, kind) { const h = makeHuman(kind === 'cop' ? { shirt: 0x1a3d7c, cap: 0x14213d } : kind === 'swat' ? { shirt: 0x263238, cap: 0x111111 } : {}); h.anim.mode = 'sit'; c.dh = h; c.dhKind = kind; }
function removeCar(c) { if (c.dh) removeHuman(c.dh); scene.remove(c.g); const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); c.removed = true; }
function carRammed(c, sp) {
  if (c.driver === 'cop') { addCrime('copAssault', c.x, c.z); return; }
  if (c.driver !== 'npc' || !c.ai) return;
  if (c.ai.mode === 'lane' && sp > 4) { const r = Math.random(); if (r < .3) { c.ai.mode = 'angry'; c.ai.t = 15; if (c.dh) bubble(c, pick(['Ты чё творишь?!', 'Стой, урод!', 'Я тебя догоню!']), 2); } else if (r < .55) { c.ai.mode = 'flee'; c.ai.t = 12; } else if (r < .7) { exitDriver(c, true); } else sfx('horn', volAt(c.x, c.z)); }
}
function exitDriver(c, angry) {
  if (!c.dh) return; const [x, z] = toWorld(c, c.T.W / 2 + .9, .5);
  const kind = c.dhKind === 'cop' ? 'cop' : c.dhKind === 'swat' ? 'swat' : 'ped';
  removeHuman(c.dh); c.dh = null; c.driver = null; c.ai = null; c.thr = 0; c.brake = 1;
  const p = spawnChar(kind, x, z); if (kind === 'ped') { if (angry) { p.state = 'fight'; bubble(p, pick(['Вылезай, поговорим!', 'Ты мне машину помял!']), 2); } else panicChar(p, P.x, P.z); }
  return p;
}
function aiLane(c, dt) {
  const ai = c.ai; const sp = fwdSpeed(c);
  if (ai.path.length - ai.pi < 4) planNext(c);
  // pure pursuit
  const look = 3.5 + Math.abs(sp) * .35;
  while (ai.pi < ai.path.length - 1 && Math.hypot(ai.path[ai.pi].x - c.x, ai.path[ai.pi].z - c.z) < look) ai.pi++;
  if (ai.pi > 30) { ai.path.splice(0, ai.pi); ai.pi = 0; }
  const tp = ai.path[ai.pi];
  const want = Math.atan2(tp.x - c.x, tp.z - c.z);
  c.steer = clamp(-angDiff(c.yaw, want) * 2.4, -1, 1);
  // off path -> recover
  if (Math.hypot(tp.x - c.x, tp.z - c.z) > 22) { const dx = Math.abs(Math.sin(c.yaw)) > Math.abs(Math.cos(c.yaw)) ? Math.sign(Math.sin(c.yaw)) : 0, dz = dx ? 0 : Math.sign(Math.cos(c.yaw)); ai.dx = dx; ai.dz = dz; ai.path = []; ai.pi = 0; planNext(c); }
  // target speed
  let target = ai.mode === 'flee' ? 24 : ai.cruise;
  for (let k = ai.pi; k < Math.min(ai.path.length, ai.pi + 4); k++) if (ai.path[k].curve) target = Math.min(target, 7.5);
  // traffic light
  if (ai.mode !== 'flee') for (let k = ai.pi; k < Math.min(ai.path.length, ai.pi + 3); k++) {
    const p = ai.path[k]; if (!p.stop) continue; const dd = Math.hypot(p.x - c.x, p.z - c.z);
    const st = lightState(p.stop.axis, p.stop.par);
    if (st === 'r' || (st === 'y' && dd > 9)) target = Math.min(target, dd < 1.5 ? 0 : Math.sqrt(2 * 5 * Math.max(0, dd - 1.5)));
    if (dd < 1.5 && k === ai.pi && st === 'g') ai.pi++;
    break;
  }
  // obstacles ahead
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let block = 99, blocker = null;
  const chk = (ox, oz, r, who) => { const rx = ox - c.x, rz = oz - c.z; const f = rx * fx + rz * fz, s = Math.abs(rx * fz - rz * fx); if (f > 1 && f < 18 && s < r && f < block) { block = f; blocker = who; } };
  for (const o of cars) if (o !== c) chk(o.x, o.z, 2.2, o);
  if (!P.car && !P.inside) chk(P.x, P.z, 1.5, 'player');
  for (const hch of chars) if (!hch.dead && hch.downT <= 0) chk(hch.x, hch.z, 1.3, hch);
  const gap = c.T.L / 2 + 2.5;
  if (block < 99) target = Math.min(target, Math.max(0, (block - gap) * 1.1));
  if (blocker && block < 9 && Math.abs(sp) < 1) { ai.stuckT += dt; if (ai.stuckT > 3 && Math.random() < dt) sfx('horn', volAt(c.x, c.z) * .5); if (ai.stuckT > 9 && blocker !== 'player' && blocker.dead) { ai.stuckT = 0; } } else ai.stuckT = 0;
  if (ai.mode === 'flee') { ai.t -= dt; if (ai.t <= 0) ai.mode = 'lane'; }
  if (ai.bumped > 0) { ai.bumped -= dt; target = 0; }
  // gunfire -> flee/abandon
  if (gunfireT > 0 && ai.mode === 'lane' && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 30 && Math.random() < dt * 2) { if (Math.random() < .35) { exitDriver(c, false); return; } ai.mode = 'flee'; ai.t = 10; }
  const err = target - sp;
  c.thr = err > .5 ? clamp(err / 4, .25, 1) : err < -1 ? -1 : 0; c.brake = target < .3 && sp < 2 ? 1 : 0; c.hand = false;
}
function aiPursue(c, dt, aggressive = 1) {
  const tc = P.car, tx = tc ? tc.x + tc.vx * .6 : P.x, tz = tc ? tc.z + tc.vz * .6 : P.z;
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  let want = Math.atan2(dx, dz);
  // avoid buildings: probe
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), spd = fwdSpeed(c), pr = 6 + Math.abs(spd) * .4;
  const lb = pointBlocked(c.x + Math.sin(c.yaw + .4) * pr, c.z + Math.cos(c.yaw + .4) * pr), rb = pointBlocked(c.x + Math.sin(c.yaw - .4) * pr, c.z + Math.cos(c.yaw - .4) * pr);
  if (lb && !rb) want = c.yaw - .9; else if (rb && !lb) want = c.yaw + .9;
  const diff = angDiff(c.yaw, want);
  let thr = 1;
  if (!tc && d < 14) thr = d < 9 ? -.6 : .2;
  if (Math.abs(diff) > 1.7 && d < 25) thr = -.7;
  c.stuckT = (c.stuckT || 0) + (Math.abs(spd) < 1.5 && c.thr > .3 ? dt : -dt); c.stuckT = Math.max(0, c.stuckT);
  if (c.stuckT > 1.2) { c.revT = 1.3; c.stuckT = 0; }
  if (c.revT > 0) { c.revT -= dt; c.thr = -1; c.steer = diff > 0 ? 1 : -1; c.brake = 0; return; }
  c.thr = thr * aggressive; c.steer = clamp(-diff * 2.2, -1, 1); c.brake = !tc && d < 10 ? 1 : 0; c.hand = Math.abs(diff) > 1 && spd > 14;
  return d;
}

/* =================== POLICE DIRECTOR =================== */
let copSpawnT = 0, roadblockT = 20, heli = null, bustRelaxT = 0;
function updPolice(dt) {
  if (crimeCd > 0) crimeCd -= dt;
  if (P.inside) { police.seenT += dt; return; }
  const w = S.wanted;
  const copCars = cars.filter(c => (c.type === 'police' || c.type === 'swat') && c.driver === 'cop');
  const footCops = chars.filter(c => (c.kind === 'cop' || c.kind === 'swat') && !c.dead);
  copSpawnT -= dt;
  if (w > 0 && copSpawnT <= 0) {
    copSpawnT = 3.5;
    const wantCars = [0, 1, 2, 3, 4, 5][w], wantFoot = [0, 2, 3, 4, 6, 8][w];
    if (copCars.length < wantCars) spawnTraffic(w >= 5 && !copCars.some(c => c.type === 'swat') ? 'swat' : 'police', police.lastX, police.lastZ, 60, 120, 'cop');
    if (footCops.length < wantFoot) {
      for (let t = 0; t < 10; t++) { const a = rand(0, 6.28), r = rand(40, 60), x = police.lastX + Math.sin(a) * r, z = police.lastZ + Math.cos(a) * r; if (!pointBlocked(x, z) && Math.abs(x) < HALF && Math.abs(z) < HALF) { _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) continue; spawnChar(w >= 4 && Math.random() < .5 ? 'swat' : 'cop', x, z); break; } }
    }
  }
  // roadblocks
  if (w >= 3 && P.car && speedOf(P.car) > 10) { roadblockT -= dt; if (roadblockT <= 0) { roadblockT = 30; makeRoadblock(); } }
  // helicopter
  if (w >= 4 && !heli) spawnHeli(); if (heli) updHeli(dt);
  // seen / evade
  if (w > 0) {
    const seen = copSees(P.x, P.z, 45);
    if (seen) { police.seenT = 0; police.lastX = P.x; police.lastZ = P.z; police.evadeT = 0; }
    else { police.seenT += dt; police.evadeT += dt; }
    const R = searchR(); const outside = Math.hypot(P.x - police.lastX, P.z - police.lastZ) > R;
    if (police.evadeT > (outside ? 6 : 18 + w * 4)) { S.wanted = 0; police.evadeT = 0; updHud(); toast('😎 Оторвался от мусоров', 'good'); chatMsg('ОТОРВАЛСЯ!!! 🔥', 'hot'); hype(8, 'evade'); }
  }
  if (loops.siren) { let near = 999; for (const c of copCars) near = Math.min(near, Math.hypot(c.x - P.x, c.z - P.z)); setLoop('siren', w > 0 && near < 90 ? .06 * (1 - near / 90) : 0, (GT.t % 1) < .5 ? 720 : 960); }
  if (bustT > 1.6 && w <= 1 && !P.car && P.downT <= 0) { bustT = 0; die('busted'); }
  bustT = Math.max(0, bustT - dt * .4);
}
const searchR = () => 50 + S.wanted * 15;
function makeRoadblock() {
  const c = P.car; const s = speedOf(c); const vx = c.vx / s, vz = c.vz / s;
  const ax = P.x + vx * 75, az = P.z + vz * 75; const horiz = Math.abs(vx) > Math.abs(vz);
  const ri = idxOf(horiz ? az : ax); const rp = roadPos(ri);
  const along = horiz ? ax : az; if (Math.abs(along) > HALF - 10) return;
  for (const off of [-2.6, 2.6]) {
    const x = horiz ? along : rp + off, z = horiz ? rp + off : along;
    if (pointBlocked(x, z)) continue;
    const pc = makeCar('police'); pc.x = x; pc.z = z; pc.yaw = horiz ? 0 : Math.PI / 2; pc.y = groundY(x, z); pc.driver = null; pc.roadblock = true; cars.push(pc);
    const cop = spawnChar('cop', x + (horiz ? -3 * Math.sign(vx) : 0), z + (horiz ? 0 : -3 * Math.sign(vz))); cop.home = { x: cop.x, z: cop.z };
  }
  toast('🚧 Впереди блокпост!', 'bad', 1800);
}
function spawnHeli() {
  const g = new THREE.Group(); const m = new THREE.MeshPhongMaterial({ color: 0x1a237e, shininess: 60 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), m); b.scale.set(1, .9, 1.6); g.add(b);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, 4.5), m); tail.position.set(0, .3, -3.6); g.add(tail);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), glassMat); glass.position.set(0, .2, 1.1); glass.scale.set(1, .8, 1); g.add(glass);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(9, .06, .3), plastic); rotor.position.y = 1.5; g.add(rotor);
  const r2 = rotor.clone(); r2.rotation.y = Math.PI / 2; rotor.add(r2);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.4, .15), plastic); tr.position.set(.2, .5, -5.7); g.add(tr);
  for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, 3), plastic); sk.position.set(s * .9, -1.4, 0); g.add(sk); }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(6, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff8d0, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide })); cone.position.y = -15; g.add(cone);
  g.traverse(o => { if (o.isMesh && o !== cone) o.castShadow = true; });
  scene.add(g);
  heli = { g, rotor, tr, cone, x: P.x + 120, z: P.z + 120, y: 35, yaw: 0, hp: 500, dead: false, fireCd: 2, vy: 0, kind: 'heli' };
  toast('🚁 Полицейский вертолёт!', 'bad', 2000); chatMsg('ВЕРТОЛЁТ 😱😱😱', 'hot');
}
function updHeli(dt) {
  const H = heli; H.rotor.rotation.y += dt * 30; H.tr.rotation.x += dt * 40;
  if (H.dead) { H.vy -= 15 * dt; H.y += H.vy * dt; H.yaw += dt * 4; if (Math.random() < dt * 30) fire(H.x, H.y, H.z, 2); if (H.y <= groundY(H.x, H.z) + 1) { explosion(H.x, H.y, H.z, 12, 'player', null); sfx('boom', 1); scene.remove(H.g); heli = null; chatMsg('ВЕРТОЛЁТ СБИТ!!! 💀💀', 'hot'); hype(20, 'heli'); } H.g.position.set(H.x, H.y, H.z); H.g.rotation.set(.3, H.yaw, .4); return; }
  if (S.wanted < 3) { H.y += dt * 6; H.x += dt * 20; if (H.y > 90) { scene.remove(H.g); heli = null; } else H.g.position.set(H.x, H.y, H.z); return; }
  const tx = (P.car ? P.car.x : P.x) - 14, tz = (P.car ? P.car.z : P.z) - 14;
  H.x = lerp(H.x, tx, dt * .35); H.z = lerp(H.z, tz, dt * .35); H.y = lerp(H.y, 28, dt * .5);
  H.yaw += angDiff(H.yaw, Math.atan2(P.x - H.x, P.z - H.z)) * dt;
  H.g.position.set(H.x, H.y, H.z); H.g.rotation.set(.12, H.yaw, Math.sin(GT.t) * .05);
  H.cone.visible = TOD.night > .3; H.cone.lookAt(P.x, 0, P.z); H.cone.rotateX(-Math.PI / 2); H.cone.position.set(0, 0, 0); H.cone.translateY(-15);
  H.fireCd -= dt; if (H.fireCd <= 0 && !P.inside) { H.fireCd = 1.3; const fake = { x: H.x, z: H.z, y: H.y - 3, yaw: H.yaw, h: { anim: {} }, kind: 'cop', weapon: 'uzi' }; npcShoot(fake, P.car ? P.car.x : P.x, P.car ? P.car.z : P.z, 30); }
  if (loops.rotor) setLoop('rotor', clamp(.25 - Math.hypot(H.x - P.x, H.z - P.z) / 400, 0, .25), 90 + Math.sin(GT.t * 40) * 10);
}

/* =================== GANGS =================== */
function updGangs() {
  if (P.inside) return;
  const near = gangZone(P.x, P.z) || (Math.abs(P.x - roadPos(1)) < 120 && P.z > roadPos(5) - 60);
  const gs = chars.filter(c => c.kind === 'gang' && !c.dead);
  if (near && gs.length < 9) {
    const X0 = roadPos(0), X1 = roadPos(2), Z0 = roadPos(5), Z1 = roadPos(8);
    for (let t = 0; t < 6; t++) { const x = rand(X0 + 8, X1 - 8), z = rand(Z0 + 8, Z1 - 8); if (pointBlocked(x, z) || Math.hypot(x - P.x, z - P.z) < 30) continue; _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1 && Math.hypot(x - P.x, z - P.z) < 70) continue; const g = spawnChar('gang', x, z, { guard: { x, z } }); for (let k = 0; k < 2; k++) spawnChar('gang', x + rand(-2, 2), z + rand(-2, 2), { guard: { x: x + rand(-2, 2), z: z + rand(-2, 2) } }); break; }
  }
}

/* =================== PLAYER COMBAT =================== */
const crossEl = $('#cross');
function findTarget(range, fx, fz, ox = P.x, oz = P.z, cone = .42) {
  let best = null, bs = 1e9;
  for (const c of chars) {
    if (c.dead || c.downT > 0) continue; const dx = c.x - ox, dz = c.z - oz, d = Math.hypot(dx, dz); if (d > range || d < .1) continue;
    const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang > cone) continue;
    if (!los(ox, oz, c.x, c.z)) continue;
    const hostile = c.kind === 'enemy' || (c.kind === 'gang' && c.aggro) || ((c.kind === 'cop' || c.kind === 'swat') && S.wanted > 0);
    const sc = (ang * 12 + d * .08) * (hostile ? .45 : 1); if (sc < bs) { bs = sc; best = c; }
  }
  if (heli && !heli.dead) { const dx = heli.x - ox, dz = heli.z - oz, d = Math.hypot(dx, dz); if (d < range + 25) { const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang < .5 && camPitch < .05) return heli; } }
  if (!best) for (const c of cars) {
    if (c.dead || c === P.car) continue; const dx = c.x - ox, dz = c.z - oz, d = Math.hypot(dx, dz); if (d > range) continue;
    const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang > .3) continue; const sc = ang * 12 + d * .08; if (sc < bs) { bs = sc; best = c; }
  }
  if (!best) for (const p of propsNear(ox + fx * 10, oz + fz * 10, 14)) { if (!p.T.explosive || p.gone) continue; const dx = p.x - ox, dz = p.z - oz, d = Math.hypot(dx, dz); const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang < .25 && d < range) { best = p; break; } }
  return best;
}
let curTarget = null;
const rockets = [];
function playerCombat(dt) {
  P.fireCd -= dt;
  const W = WEAPONS[S.cur];
  const inCar = !!P.car;
  if (inCar && (W.melee || W.rocket)) { crossEl.style.display = 'none'; return; }
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  curTarget = W.melee ? null : findTarget(W.range, fx, fz, P.x, P.z, inCar ? .6 : .42);
  crossEl.style.display = W.melee ? 'none' : 'block'; crossEl.classList.toggle('lock', !!curTarget);
  if (!input.fire || P.fireCd > 0 || P.downT > 0 || P.getupT > 0) return;
  if (!W.melee && (S.ammo[S.cur] || 0) <= 0) { toast('Нет патронов — купи у Палыча', 'bad', 1500); S.cur = 'fist'; updHud(); P.fireCd = .5; return; }
  P.fireCd = W.rate * (inCar ? 1.3 : 1); P.aimT = 1;
  const tgt = curTarget;
  const yaw = tgt ? Math.atan2(tgt.x - P.x, tgt.z - P.z) : camYaw; if (!inCar) P.yaw = yaw;
  if (W.melee) {
    P.h.anim.punch = .28; P.h.anim.punchSide = !P.h.anim.punchSide; sfx(S.cur === 'bat' ? 'bat' : 'punch', .6);
    setTimeout(() => {
      for (const c of chars) { if (c.dead) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d < W.range && Math.abs(angDiff(P.yaw, Math.atan2(dx, dz))) < 1) { hurtChar(c, W.dmg, 'punch', P.x, P.z); if (S.cur === 'bat' && c.hp > 0 && Math.random() < .5) { startRagdoll(c.h, dx / d * 5, 3, dz / d * 5, 2); c.downT = 2.2; } break; } }
      for (const p of propsNear(P.x, P.z, 2.5)) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 1.8 && p.T.mass < 50) kickProp(p, Math.sin(P.yaw) * 7, 3, Math.cos(P.yaw) * 7); }
    }, 120);
    input.fire = input.keys.KeyJ || false;
    return;
  }
  S.ammo[S.cur]--; sfx(W.snd, .9); updHud(); P.h.anim.recoil = 1;
  gunfireT = 2.5; gunfireX = P.x; gunfireZ = P.z; addCrime('shoot', P.x, P.z);
  camPitch = clamp(camPitch - (S.cur === 'shotgun' ? .04 : .012), -.35, 1.1); shakeT = Math.max(shakeT, S.cur === 'shotgun' ? .12 : .04);
  const by = inCar ? P.car.y + 1.4 : P.y + 1.45;
  const mz = V3(P.x + Math.sin(yaw) * .8 + Math.cos(yaw) * .3, by, P.z + Math.cos(yaw) * .8 - Math.sin(yaw) * .3);
  glowAt(mz.x, mz.y, mz.z, 0xffc046, S.cur === 'shotgun' ? 2.2 : 1.4, .05);
  if (W.rocket) { fireRocket(mz, tgt, yaw); return; }
  const n = W.pellets || 1;
  for (let i = 0; i < n; i++) {
    if (tgt && tgt.kind !== undefined && tgt.kind !== 'heli' && tgt.h) { // character
      const d = Math.hypot(tgt.x - P.x, tgt.z - P.z), hitP = (n > 1 ? clamp(1.15 - d / 20, .25, .92) : .92) * (inCar ? .7 : 1);
      const end = V3(tgt.x + rand(-.25, .25), tgt.y + rand(.9, 1.6), tgt.z + rand(-.25, .25));
      if (Math.random() < hitP) { const a = Math.atan2(tgt.x - P.x, tgt.z - P.z), f = n > 1 ? 6 : 3; hurtChar(tgt, W.dmg, n > 1 ? 'shotgun' : 'gun', P.x, P.z, Math.sin(a) * f, 1.5, Math.cos(a) * f); }
      else { end.x += rand(-1.5, 1.5); end.z += rand(-1.5, 1.5); }
      tracer(mz, end);
    } else if (tgt && tgt.kind === 'heli') {
      const end = V3(tgt.x, tgt.y, tgt.z); tracer(mz, end); if (Math.random() < .55) { tgt.hp -= W.dmg * .7; sparks(end.x, end.y, end.z, 3); if (tgt.hp <= 0 && !tgt.dead) { tgt.dead = true; tgt.vy = 0; sfx('boom', .8); } }
    } else if (tgt && tgt.T && tgt.T.L) { // car
      const end = V3(tgt.x + rand(-.8, .8), tgt.y + 1, tgt.z + rand(-.8, .8)); tracer(mz, end);
      damageCar(tgt, W.dmg * .5, 'player'); sparks(end.x, end.y, end.z, 3); sfx('metal', volAt(end.x, end.z) * .4);
      if (tgt.glassOk && Math.random() < .15) { tgt.glassOk = false; tgt.glass.material = burntGlass; glassBurst(tgt.x, tgt.y + 1.3, tgt.z, 10); sfx('glass', .5); }
      if (tgt.driver === 'npc' && Math.random() < .3) { if (Math.random() < .5) exitDriver(tgt, false); else if (tgt.ai) { tgt.ai.mode = 'flee'; tgt.ai.t = 10; } }
      if (tgt.driver === 'cop') addCrime('copAssault', tgt.x, tgt.z);
    } else if (tgt && tgt.T && tgt.T.explosive) { tracer(mz, V3(tgt.x, .6, tgt.z)); explodeBarrel(tgt); }
    else {
      const a = yaw + (n > 1 ? rand(-.14, .14) : rand(-.01, .01)); const sx = Math.sin(a), sz = Math.cos(a);
      const hit = rayBoxes(P.x, P.z, sx, sz, W.range, 1.5);
      const dmax = hit ? hit.d : W.range; let hc = null, hd = dmax;
      for (const c of chars) { if (c.dead) continue; const rx = c.x - P.x, rz = c.z - P.z, f = rx * sx + rz * sz; if (f < .5 || f > hd) continue; if (Math.abs(rx * sz - rz * sx) < .5) { hc = c; hd = f; } }
      if (hc) { hurtChar(hc, W.dmg, n > 1 ? 'shotgun' : 'gun', P.x, P.z, sx * 3, 1, sz * 3); tracer(mz, V3(hc.x, hc.y + 1.3, hc.z)); continue; }
      const ey = clamp(by - Math.sin(camPitch - .26) * dmax * .6, .05, 30);
      const end = V3(P.x + sx * dmax, ey, P.z + sz * dmax); tracer(mz, end);
      if (hit && ey < hit.b.h) { holeD.add(hit.x, ey, hit.z, hit.nx, 0, hit.nz, rand(.12, .2)); sparks(hit.x, ey, hit.z, 3); if (Math.random() < .3) sfx('ric', .3); }
      else if (ey < .3) { holeD.add(end.x, groundY(end.x, end.z) + .02, end.z, 0, 1, 0, .15); smoke(end.x, .2, end.z, 0x8d8d8d, .8, .4); }
    }
  }
  if (S.cur === 'pistol' || S.cur === 'shotgun') { if (!input.keys.KeyJ && !isMobile) input.fire = !!document.pointerLockElement && input.fire; }
}
const rocketGeo = new THREE.CylinderGeometry(.08, .1, .8, 8).rotateX(Math.PI / 2);
function fireRocket(from, tgt, yaw) {
  const m = new THREE.Mesh(rocketGeo, lam(0x556b2f)); m.position.copy(from); scene.add(m);
  let dir; if (tgt) { dir = V3(tgt.x - from.x, (tgt.y || 0) + (tgt.kind === 'heli' ? 0 : 1) - from.y, tgt.z - from.z).normalize(); } else dir = V3(Math.sin(yaw), -Math.sin(camPitch - .26) * .7, Math.cos(yaw)).normalize();
  rockets.push({ m, p: from.clone(), v: dir.multiplyScalar(45), t: 3 }); shakeT = Math.max(shakeT, .2);
  for (let i = 0; i < 6; i++) smoke(from.x - Math.sin(yaw) * 1.5, from.y, from.z - Math.cos(yaw) * 1.5, 0xaaaaaa, 2, 1);
}
function updRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i]; r.t -= dt; r.p.addScaledVector(r.v, dt); r.m.position.copy(r.p); r.m.lookAt(r.p.x + r.v.x, r.p.y + r.v.y, r.p.z + r.v.z);
    fire(r.p.x, r.p.y, r.p.z, .9); if (Math.random() < .6) smoke(r.p.x, r.p.y, r.p.z, 0xbbbbbb, 1.6, 1.2);
    let boom = r.t <= 0 || r.p.y < groundY(r.p.x, r.p.z) + .1 || pointBlocked(r.p.x, r.p.z, r.p.y);
    if (!boom) for (const c of cars) if (Math.hypot(c.x - r.p.x, c.z - r.p.z) < 2.3 && r.p.y < c.y + 2.2 && c !== P.car) { boom = true; break; }
    if (!boom) for (const c of chars) if (!c.dead && Math.hypot(c.x - r.p.x, c.z - r.p.z) < .9 && r.p.y < 2.2) { boom = true; break; }
    if (!boom && heli && !heli.dead && r.p.distanceTo(V3(heli.x, heli.y, heli.z)) < 3) { boom = true; heli.hp = 0; heli.dead = true; heli.vy = 0; }
    if (boom) { sfx('boom', volAt(r.p.x, r.p.z) + .3); explosion(r.p.x, r.p.y, r.p.z, 8, 'player', null); scene.remove(r.m); rockets.splice(i, 1); }
  }
}

/* =================== CARS: enter / exit / player drive =================== */
function nearestCar(r = 3.8) { let b = null, bd = r; for (const c of cars) { if (c.dead || c.burnT) continue; const d = Math.hypot(c.x - P.x, c.z - P.z) - c.T.L / 4; if (d < bd && Math.abs(c.y - P.y) < 2) { bd = d; b = c; } } return b; }
function enterCar(c) {
  if (c.burnT || c.dead) return toast('Она горит, братан!', 'bad', 1500);
  if (c.driver === 'npc' || c.driver === 'cop') {
    const cop = c.driver === 'cop';
    const p = exitDriver(c, false); if (p && !cop && Math.random() < .2) { p.state = 'fight'; bubble(p, 'Моя тачка!!!', 2); } else if (p) bubble(p, pick(['Моя тачка!!!', 'Мелстрой, верни!', 'Ты чё творишь?!', 'Полиция!!!']), 2);
    addCrime(cop ? 'copAssault' : 'carjack', c.x, c.z);
    toast('🚗 Угнал: <b>' + c.T.name + '</b>', '', 1800); hype(2, 'steal');
  }
  c.driver = 'player'; c.ai = null; c.brake = 0; P.car = c; P.h.rd = null; sfx('door'); c.roadblock = false;
  camYaw = c.yaw; camDragT = 0; updControls();
  if (radioOn) music.play().catch(() => { });
  if (c.onEnter) c.onEnter(c);
}
function exitCar(force) {
  const c = P.car; if (!c) return;
  c.driver = null; P.car = null; c.thr = 0; c.brake = force ? 0 : 1; c.hand = false;
  let [x, z] = toWorld(c, c.T.W / 2 + .9, .4);
  if (pointBlocked(x, z)) [x, z] = toWorld(c, -c.T.W / 2 - .9, .4);
  P.x = x; P.z = z; P.y = groundY(P.x, P.z); P.vy = 0; P.air = false;
  P.yaw = c.yaw; camYaw = c.yaw; sfx('door'); updControls(); music.pause();
  setLoop('engine', 0); setLoop('engine2', 0); setLoop('skid', 0);
  if (force) { const s = speedOf(c); if (s > 6) { P.h.carMat = null; knockPlayer(c.vx * .6, 4, c.vz * .6); } }
}
function updPlayerCar(dt) {
  const c = P.car; const { mx, mz } = readMove();
  const thr = -mz;
  c.thr = Math.abs(thr) < .15 ? 0 : thr; c.steer = Math.abs(mx) < .1 ? 0 : clamp(mx * 1.15, -1, 1);
  c.hand = input.keys.Space || $('#bJump').classList.contains('on'); c.brake = 0;
  input.jump = false;
  P.x = c.x; P.z = c.z; P.y = c.y; P.speed = speedOf(c);
  const vF = fwdSpeed(c);
  if (AC) { const gear = Math.min(5, Math.floor(Math.abs(vF) / 11)); const rpm = (Math.abs(vF) - gear * 11) / 11; setLoop('engine', .06 + c.thr * .03, 50 + rpm * 70 + gear * 12 + (c.thr > 0 ? 10 : 0)); setLoop('engine2', .03, 25 + rpm * 35 + gear * 6); setLoop('skid', c.skid && c.ground ? .12 : 0); }
  if (camDragT <= 0) { const back = vF < -2; camYaw += angDiff(camYaw, back ? c.yaw : c.yaw + c.w * .25) * Math.min(1, dt * 2.6); }
  if (hornT > 0) { hornT -= dt; for (const o of chars) if (!o.dead && o.kind === 'ped' && Math.hypot(o.x - c.x, o.z - c.z) < 8 && o.state === 'walk' && Math.random() < .5) { o.threat = { x: c.x, z: c.z }; o.state = 'flee'; } }
  // the player sits in the car
  const h = P.h; h.visible = true; h.anim.mode = 'sit'; h.anim.steer = c.steer; h.anim.aim = P.aimT > 0 ? 1 : 0; h.anim.weapon = S.cur; P.aimT -= dt; animate(h, dt);
}
function seatMatrix(c, out, side = -1) { c.g.updateMatrixWorld(true); out.compose(_vA.set(side * .4, c.T.roof - 1.45, c.T.cf - c.T.fs - .35), _q.identity(), _sc.set(.92, .92, .92)); out.premultiply(c.vis.matrixWorld); return out; }

function updCars(dt) {
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    if (c.dead) { c.deadT += dt; if (Math.random() < dt * 8 && c.deadT < 25) smoke(c.x, c.y + 1.6, c.z, 0x222222, 3.5, 2.5); if (c.deadT < 6 && Math.random() < dt * 20) fire(c.x + rand(-1, 1), c.y + 1, c.z + rand(-1.5, 1.5), 2); c.thr = 0; c.brake = 1; carPhysics(c, dt); placeCar(c, dt); if (c.deadT > 50 && Math.hypot(c.x - P.x, c.z - P.z) > 70) removeCar(c); continue; }
    if (c.burnT) { c.burnT -= dt; if (Math.random() < dt * 25) fire(c.x + rand(-.6, .6), c.y + c.T.belt + .3, c.z + Math.cos(c.yaw) * 1.2, 1.6); if (Math.random() < dt * 8) smoke(c.x, c.y + 2, c.z, 0x2a2a2a, 3, 2); if (c.burnT <= 0) { explodeCar(c); continue; } }
    else if (c.hp < c.T.hp * .4 && Math.random() < dt * 5) { const [sx, sz] = toWorld(c, 0, c.T.L / 2 - .5); smoke(sx, c.y + c.T.belt, sz, 0x9e9e9e, 2, 1.2); }
    if (c.driver === 'npc' && c.ai) { if (c.ai.mode === 'angry') { c.ai.t -= dt; aiPursue(c, dt, .85); if (c.ai.t <= 0 || P.inside) c.ai.mode = 'flee', c.ai.t = 5; } else if (c.ai.mode === 'chase') aiPursue(c, dt); else aiLane(c, dt); }
    else if (c.driver === 'cop') { const d = aiPursue(c, dt); if (!P.car && d < 13 && speedOf(c) < 3) { exitDriver(c); } if (P.car && speedOf(P.car) < 1.5 && d < 10) { c.slowT = (c.slowT || 0) + dt; if (c.slowT > 2.5) exitDriver(c); } if (S.wanted === 0) { c.driver = 'npc'; initLaneAI(c, Math.abs(Math.sin(c.yaw)) > .7 ? Math.sign(Math.sin(c.yaw)) : 0, Math.abs(Math.sin(c.yaw)) > .7 ? 0 : Math.sign(Math.cos(c.yaw))); } }
    else if (c.driver !== 'player') { c.thr = 0; c.brake = 1; c.steer = 0; c.hand = false; }
    carPhysics(c, dt);
    carVsProps(c);
    placeCar(c, dt);
    if (c.dh) { c.dh.carMat = seatMatrix(c, c.dh.carMat || new THREE.Matrix4()); c.dh.anim.steer = c.steer; if (c.g.visible) animate(c.dh, dt); c.dh.visible = c.g.visible; }
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) carVsCar(cars[i], cars[j]);
  if (P.car) { P.h.carMat = seatMatrix(P.car, P.h.carMat || new THREE.Matrix4()); }
}

/* =================== POPULATION =================== */
let popT = 0;
function populate(dt) {
  if (P.inside) return;
  popT -= dt; if (popT > 0) return; popT = .25;
  const near = (o, r) => Math.hypot(o.x - P.x, o.z - P.z) < r;
  for (let i = chars.length - 1; i >= 0; i--) { const c = chars[i]; if (c.keep) continue; if ((c.dead && c.deadT > 30 && !near(c, 40)) || !near(c, 140)) removeChar(c); }
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.keep || c === P.car || c.owned) continue; if (!near(c, 180)) removeCar(c); }
  const peds = chars.filter(c => c.kind === 'ped' && !c.dead).length;
  const want = TOD.night > .6 ? 16 : TOD.rain > .5 ? 14 : 26;
  if (peds < want) {
    for (let t = 0; t < 5; t++) {
      const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 35 || d > 100) continue;
      _v.set(n.x, 1, n.z).project(camera); if (d < 70 && _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05) continue;
      const c = spawnChar('ped', n.x, n.z); c.node = c.target = NAV.indexOf(n); break;
    }
  }
  const traffic = cars.filter(c => c.driver === 'npc').length;
  if (traffic < (isMobile ? 12 : 16)) spawnTraffic(Math.random() < .2 ? 'taxi' : Math.random() < .1 ? 'van' : Math.random() < .08 ? 'sport' : 'sedan', P.x, P.z, 55, 150);
  const parked = cars.filter(c => !c.driver && !c.owned && !c.dead && !c.roadblock).length;
  if (parked < 10) { const s = pick(parkSpots); const d = Math.hypot(s.x - P.x, s.z - P.z); if (d > 40 && d < 130 && !cars.some(c => Math.hypot(c.x - s.x, c.z - s.z) < 6)) { _v.set(s.x, 1, s.z).project(camera); if (!(d < 80 && _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1)) { const c = makeCar(pick(['sedan', 'sedan', 'sport', 'van', 'taxi'])); c.x = s.x; c.z = s.z; c.yaw = s.yaw; c.y = groundY(s.x, s.z); c.brake = 1; cars.push(c); } } }
  if (S.wanted === 0) {
    for (const c of chars) if ((c.kind === 'cop' || c.kind === 'swat') && !c.keep && !near(c, 45)) { removeChar(c); break; }
    for (const c of cars) if (c.roadblock && !near(c, 60)) { removeCar(c); break; }
  }
  updGangs();
}

/* =================== INTERIORS =================== */
const interiors = {};
function buildInterior(d) {
  const kind = d.kind === 'shop' ? 'shop' : d.kind;
  const W = kind === 'mansion' ? 26 : kind === 'shop' ? 16 : 12, D = kind === 'mansion' ? 20 : kind === 'shop' ? 12 : 10, H = 4.2;
  const X = 3000 + d.id * 70, Z = 3000;
  const grp = new THREE.Group(); scene.add(grp);
  const floorMat = kind === 'house' ? pbr('wood', { rep: 1, rough: .55 }) : pbr('tiles', { rep: 1, rough: .25, color: kind === 'mansion' ? 0xffffff : 0xdfe6ea });
  const wallCol = kind === 'mansion' ? 0xfff8e1 : kind === 'shop' ? ({ guns: 0x546e7a, food: 0xfff176, cars: 0xe3f2fd, clothes: 0xf8bbd0 })[d.shop] : pick([0xd7ccc8, 0xc5e1a5, 0xb3e5fc, 0xffe0b2, 0xe1bee7]);
  const flg = new THREE.PlaneGeometry(W, D); { const uv = flg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 4, uv.getY(i) * D / 4); } const fl = new THREE.Mesh(flg, floorMat); fl.rotation.x = -Math.PI / 2; fl.position.set(X, 0, Z); fl.receiveShadow = true; grp.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lam(0xfafafa)); ce.rotation.x = Math.PI / 2; ce.position.set(X, H, Z); grp.add(ce);
  const wall = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), lam(wallCol)); m.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2); m.receiveShadow = true; grp.add(m); addBox(x0, x1, z0, z1, 99); };
  wall(X - W / 2 - .4, X + W / 2 + .4, Z - D / 2 - .4, Z - D / 2); wall(X - W / 2 - .4, X + W / 2 + .4, Z + D / 2, Z + D / 2 + .4);
  wall(X - W / 2 - .4, X - W / 2, Z - D / 2, Z + D / 2); wall(X + W / 2, X + W / 2 + .4, Z - D / 2, Z + D / 2);
  const box = (w, h, dd, x, z, col, y = 0, solid = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), lam(col)); m.position.set(X + x, y + h / 2, Z + z); m.castShadow = m.receiveShadow = true; grp.add(m); if (solid) addBox(X + x - w / 2, X + x + w / 2, Z + z - dd / 2, Z + z + dd / 2, y + h); return m; };
  const exitDoor = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), lam(0x5d4037)); exitDoor.position.set(X, 1.5, Z + D / 2 - .02); exitDoor.rotation.y = Math.PI; grp.add(exitDoor);
  const spots = [{ x: X, z: Z + D / 2 - 1.2, label: 'ВЫЙТИ', icon: '🚪', fn: () => leaveInterior() }];
  const lamp = new THREE.PointLight(0xfff3e0, 60, 30, 1.4); lamp.position.set(X, H - .5, Z); grp.add(lamp);
  const npcs = [];
  if (kind === 'house') {
    box(2.2, .5, 3.2, -W / 2 + 1.4, -D / 2 + 2, pick([0x5c6bc0, 0xef5350, 0x26a69a])); box(2.2, .3, .6, -W / 2 + 1.4, -D / 2 + .5, 0xffffff, .5);
    box(3.2, .8, 1, 2, -D / 2 + .8, pick([0x6d4c41, 0x455a64, 0x8d6e63])); box(1.8, 1, .1, 2, 1.5, 0x111111, .8); box(1.6, .5, .6, 2, 1.6, 0x5d4037);
    box(1.4, .8, 1.4, -1, .5, 0x8d6e63); box(.9, 2, .8, W / 2 - .7, -D / 2 + .6, 0xeceff1);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), lam(pick([0xad1457, 0x283593, 0x2e7d32]))); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z); rug.receiveShadow = true; grp.add(rug);
    const key = 'h' + d.id;
    spots.push({ x: X + W / 2 - 1.2, z: Z - D / 2 + 1.6, label: 'ОБЫСК', icon: '🔍', fn: () => {
      if (S.stash[key] === S.day) return toast('Тут уже пусто. Загляни завтра', '', 1600);
      S.stash[key] = S.day; const v = irand(150, 900); S.money += v; sfx('cash'); toast(pick(['Нашёл заначку под матрасом', 'В холодильнике пачка денег', 'Копилка в виде Мелстроя!']) + `: <b>+${v} ₽</b>`, 'good'); updHud(); save();
      if (Math.random() < .35) { toast('Соседи вызвали полицию!', 'bad', 1800); addWanted(1); }
    } });
    if (Math.random() < .5) { const r = makeHuman({}); r.root.position.set(X - 2, 0, Z - 1); r.root.rotation.y = .5; npcs.push(r); }
  } else if (kind === 'shop') {
    box(W - 4, 1.1, 1, 0, -D / 2 + 3, 0x6d4c41);
    const clerk = makeHuman({ shirt: d.shop === 'guns' ? 0x33691e : d.shop === 'food' ? 0xffffff : 0x1565c0 }); clerk.root.position.set(X, 0, Z - D / 2 + 1.8); npcs.push(clerk);
    for (let i = 0; i < 4; i++) box(2.4, 2.6, .6, -W / 2 + 2 + i * 3.6, -D / 2 + .4, 0x8d6e63);
    if (d.shop === 'cars') { const show = makeCar('gt'); scene.remove(show.g); show.g.position.set(X + 3.5, 0, Z + 1); show.g.rotation.y = .6; grp.add(show.g); addBox(X + 2, X + 5, Z - 1.5, Z + 3.5, 2); }
    if (d.shop === 'guns') for (let i = 0; i < 5; i++) box(.15, .3, .9, -W / 2 + 2 + i * 2.4, -D / 2 + .75, 0x212121, 1.5, false);
    spots.push({ x: X, z: Z - D / 2 + 4.1, label: 'КУПИТЬ', icon: '🛒', fn: () => openShop(d.shop) });
  } else if (kind === 'mansion') {
    const gold = 0xd4af37;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), lam(0x8e0000)); rug.rotation.x = -Math.PI / 2; rug.position.set(X, .02, Z + 2); rug.receiveShadow = true; grp.add(rug);
    box(5, .8, 1.4, 0, -1, 0x212121); box(5, 1.2, .4, 0, -1.6, 0x212121);
    box(3, .9, 1.2, -8, -D / 2 + 2, 0x37474f); box(2.6, 1.3, .1, -8, -D / 2 + 1.7, 0x111111, .9, false);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex('LIVE 🔴', '#9146ff', '#fff', 256, 128) })); scr.position.set(X - 8, 1.55, Z - D / 2 + 1.77); grp.add(scr);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .08, 6, 20), basic(0xffffff)); ring.position.set(X - 5.5, 2, Z - D / 2 + 2.5); grp.add(ring);
    box(3, .6, 4, 9, -D / 2 + 3, 0xffffff); box(3, .9, .4, 9, -D / 2 + 1.2, gold);
    for (let i = 0; i < 6; i++) box(.9, .4, .5, -10 + (i % 3) * 1, 6 + Math.floor(i / 3) * .6, 0x43a047, 0, false);
    box(1.2, 2.5, 1.2, -W / 2 + 1, D / 2 - 2, gold); box(1.2, 2.5, 1.2, W / 2 - 1, D / 2 - 2, gold);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load('hero.jpg') })); pic.position.set(X, 2.4, Z - D / 2 + .02); grp.add(pic);
    spots.push({ x: X - 8, z: Z - D / 2 + 3, label: 'СТРИМ', icon: '🎥', fn: doStream });
    spots.push({ x: X + 9, z: Z - D / 2 + 5.6, label: 'СОН', icon: '😴', fn: doSleep });
  }
  for (const s of spots) { const m = makeMarker(s.label === 'ВЫЙТИ' ? 0xffffff : 0x29b6f6, .6); m.scale.y = .3; m.position.set(s.x, .4, s.z); grp.add(m); }
  for (const n of npcs) { n.root.rotation.y = n.root.rotation.y || 0; }
  upgradeMats(grp);
  return interiors[d.id] = { grp, X, Z, W, D, spots, door: d, npcs };
}
let fadeBusy = false;
function fade(fn) { if (fadeBusy) return; fadeBusy = true; $('#fade').style.opacity = 1; setTimeout(() => { fn(); $('#fade').style.opacity = 0; fadeBusy = false; }, 380); }
function setIndoor(on) { indoorSky = on; setTimeout(() => updEnv(0, true), 0); sky.visible = !on; for (const c of clouds) c.visible = !on; if (on) { scene.fog.near = 20; scene.fog.far = 60; scene.fog.color.setHex(0x111111); scene.background = new THREE.Color(0x111111); } else scene.background = null; }
function enterInterior(d) {
  sfx('door');
  fade(() => {
    const I = interiors[d.id] || buildInterior(d);
    P.inside = I; P.x = I.X; P.z = I.Z + I.D / 2 - 2; P.y = 0; P.yaw = Math.PI; camYaw = Math.PI; camPitch = .2; setIndoor(true);
    if (d.kind === 'mansion' && missionHook.enterMansion) missionHook.enterMansion();
  });
}
function leaveInterior() {
  const d = P.inside.door; sfx('door');
  fade(() => { P.inside = null; P.x = d.x + d.nx * 1.2; P.z = d.z + d.nz * 1.2; P.y = groundY(P.x, P.z); P.yaw = Math.atan2(d.nx, d.nz); camYaw = P.yaw; setIndoor(false); });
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
      if (id === 'fist') continue;
      if (!S.weapons[id]) items.push([`${W.icon} ${W.name}`, fmt(W.price) + ' ₽', buy(W.price, () => { S.weapons[id] = 1; if (W.ammoPack) S.ammo[id] = (S.ammo[id] || 0) + W.ammoPack; S.cur = id; toast(`Купил: <b>${W.name}</b>`, 'good'); openShop('guns'); })]);
      else if (W.ammoPack) items.push([`${W.icon} Патроны: ${W.name} (+${W.ammoPack})`, fmt(W.ammoPrice) + ' ₽', buy(W.ammoPrice, () => { S.ammo[id] += W.ammoPack; openShop('guns'); })]);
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
function openPause() {
  if (!playing) return; paused = true;
  const qn = { low: 'низкая', med: 'средняя', high: 'высокая' };
  showMenu('Пауза', `Grand of Melstroy 2 · v3.0 · подписчиков: ${fmt(S.subs)}`, [
    ['▶ Продолжить', '', () => { paused = false; }],
    ['📻 Радио в машине: ' + (radioOn ? 'вкл' : 'выкл'), '', () => { radioOn = !radioOn; if (!radioOn) music.pause(); else if (P.car) music.play().catch(() => { }); paused = false; }],
    ['🎨 Графика: ' + qn[QUAL], 'перезапуск', () => { const n = { low: 'med', med: 'high', high: 'low' }[QUAL]; localStorage.setItem('gm2qual', n); save(); location.reload(); }],
    ['💾 Сохранить', '', () => { save(); toast('Сохранено', 'good'); paused = false; }],
    ['🎮 Управление', '', () => { toast('Слева джойстик, справа свайп камерой. В машине: джойстик вверх — газ, вниз — тормоз, влево-вправо — руль, РУЧНИК — занос. Из машины можно стрелять.', '', 7000); paused = false; }],
  ]);
}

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
  if (!P.car || P.car.type !== 'taxi') return;
  if (job.on) { endJob('Смена закончена'); return; }
  job.on = true; job.stage = 0; nextPax(); toast('🚕 Подработка в такси! Забери пассажира', '', 2200);
}
function nextPax() {
  for (let k = 0; k < 40; k++) { const n = NAV[irand(0, NAV.length - 1)], d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 60 || d > 180) continue; const p = spawnChar('ped', n.x, n.z, { keep: true }); p.state = 'taxi'; p.yaw = 0; job.pax = p; job.stage = 1; job.t = 60 + d / 8; bubble(p, '🚕 Такси!', 9999, 'tag', 2.5); return; }
}
function endJob(msg) { job.on = false; if (job.pax && !job.pax.removed) job.pax.keep = false; job.pax = null; job.stage = 0; if (msg) toast(msg, '', 1800); setObjTaxi(); }
function setObjTaxi() { if (!mission) setObj(job.on ? (job.stage === 1 ? `🚕 Забери пассажира · ${Math.ceil(job.t)} с` : `🚕 Отвези пассажира · ${Math.ceil(job.t)} с`) : '', job.on ? (job.stage === 1 ? job.pax?.x : job.dest?.x) : undefined, job.on ? (job.stage === 1 ? job.pax?.z : job.dest?.z) : undefined); }
function updJob(dt) {
  $('#bJob').style.display = P.car && P.car.type === 'taxi' ? 'flex' : 'none';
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
    const d = Math.abs(p.x - P.x) + Math.abs(p.z - P.z); p.s.visible = d < 90 && !P.inside; if (!p.s.visible) continue;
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

/* =================== MISSIONS =================== */
const missionHook = {};
let mission = null; const objMarker = makeMarker(0xffd54a, 2.2); objMarker.visible = false;
const callEl = $('#call');
function phone(text, then) {
  sfx('ring'); callEl.querySelector('.txt').textContent = text; callEl.style.display = 'flex';
  const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); then && then(); };
}
function setObj(text, x, z) { $('#mission').style.display = text ? 'block' : 'none'; $('#mission span').textContent = text || ''; if (x !== undefined && x !== null) { objMarker.visible = true; objMarker.position.set(x, groundY(x, z) + 1.2, z); objMarker.userData.x = x; objMarker.userData.z = z; } else objMarker.visible = false; }
const nearXZ = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
const STORY = [
  { t: 'Пробуждение', call: 'Братан, ты проснулся? Вчера стрим на 30 лямов был, я всё помню смутно... Чат голодный. Выходи из особняка, Гелик стоит у входа. Сгоняй к Ашоту за шаурмой!', reward: 500,
    start() { setObj('Выйди из особняка'); }, update() {
      if (P.inside) { setObj('Выйди из особняка'); return; }
      if (!P.car || P.car.type !== 'gelik') { const g = cars.find(c => c.type === 'gelik' && c.owned && !c.dead); if (g) setObj('Садись в Гелик', g.x, g.z); else setObj('Едь к Ашоту', POI.shaurma.x, POI.shaurma.z); }
      else setObj('Едь к шаурмичной Ашота', POI.shaurma.x, POI.shaurma.z);
      return nearXZ(POI.shaurma.x, POI.shaurma.z, 7);
    } },
  { t: 'Ствол для стрима', call: 'Чат хочет экшена! Палыч продаёт пушки без лишних вопросов. Я скинул тебе 500 — купи пистолет. Магазин отмечен на карте.', reward: 300,
    start() { S.money += 500; updHud(); }, update() { if (!S.weapons.pistol) setObj('Купи пистолет у Палыча', POI.guns.x, POI.guns.z); return !!S.weapons.pistol; } },
  { t: 'Хейтеры в парке', call: 'Короче, в парке у фонтана собрались хейтеры. Пишут в чат, что я лох и что мой Гелик в кредит. Разберись с ними. Они прячутся за деревьями, так что осторожно.', reward: 2500,
    start() { this.en = []; for (let i = 0; i < 4; i++) { const e = spawnChar('enemy', POI.park.x + rand(-14, 14), POI.park.z + rand(-14, 14), { keep: true, hp: 70, group: 'h', guard: { x: POI.park.x + rand(-8, 8), z: POI.park.z + rand(-8, 8) } }); bubble(e, 'хейтер', 9999, 'tag', 2.4); this.en.push(e); } },
    update() { const left = this.en.filter(e => !e.dead).length; const a = this.en.find(e => !e.dead); setObj(`Разберись с хейтерами: осталось ${left}`, a ? a.x : undefined, a ? a.z : undefined); return left === 0; },
    end() { this.en.forEach(e => e.keep = false); } },
  { t: 'Район гопников', call: 'Брат, на юго-западе гопники отжали телефон у моего фаната. Там их район, они чужих не любят. Вломи им и забери телефон!', reward: 3500,
    start() { this.en = []; const x = roadPos(1) - 30, z = roadPos(6) + 30; for (let i = 0; i < 6; i++) { const e = spawnChar('gang', x + rand(-8, 8), z + rand(-8, 8), { keep: true, group: 'g1', guard: { x: x + rand(-5, 5), z: z + rand(-5, 5) } }); if (i === 0) { e.weapon = 'pistol'; bubble(e, '📱 у него телефон', 9999, 'tag', 2.4); this.boss = e; } this.en.push(e); } },
    update() { const b = this.boss; if (!b.dead) { setObj('Найди гопника с телефоном', b.x, b.z); return false; } if (!this.drop) { this.drop = { x: b.x, z: b.z }; } setObj('Подбери телефон', this.drop.x, this.drop.z); return nearXZ(this.drop.x, this.drop.z, 2.2) && !P.car; },
    end() { this.en.forEach(e => e.keep = false); toast('📱 Телефон у тебя. Фанат счастлив!', 'good'); } },
  { t: 'Мелстрой GT', call: 'Продюсер Саня спрятал мой Мелстрой GT на стройке. Это моя тачка, понял?! Пригони её к особняку. Копы могут не так понять, так что жми газ.', reward: 5000,
    start() { this.gt = spawnOwned('gt', POI.site.x, POI.site.z + 18, Math.PI); this.gt.owned = false; this.gt.keep = true; this.got = false; },
    update() {
      const g = this.gt; if (g.dead) { toast('GT сгорел... Саня притащил ещё один, попробуй снова', 'bad'); removeCar(g); this.start(); return false; }
      if (P.car === g) { if (!this.got) { this.got = true; addWanted(2); toast('🚨 Сигнализация! Копы на хвосте', 'bad'); } setObj('Гони GT в гараж у особняка', POI.garage.x, POI.garage.z); return nearXZ(POI.garage.x, POI.garage.z, 8); }
      setObj('Угони Мелстрой GT на стройке', g.x, g.z); return false;
    }, end() { this.gt.owned = true; this.gt.keep = false; if (!S.cars.includes('gt')) S.cars.push('gt'); } },
  { t: 'Погоня для чата', call: 'Чат орёт: «ПОГОНЮ! ПОГОНЮ!». Устрой им шоу: набери три звезды розыска, а потом оторвись от мусоров. Донаты пойдут рекой!', reward: 4000,
    start() { this.ph = 0; }, update() { if (this.ph === 0) { setObj(`Набери 3 звезды розыска (${S.wanted}/3)`); if (S.wanted >= 3) this.ph = 1; return false; } setObj('Оторвись от полиции: уйди из круга поиска'); return S.wanted === 0; } },
  { t: 'Продюсер Саня', call: 'Всё, Саня перешёл черту. Он украл донаты и засел на стройке с охраной. У него Узи. Купи броник, возьми что-нибудь серьёзное и покажи, кто тут главный!', reward: 20000,
    start() {
      this.en = []; const s = POI.site;
      const boss = spawnChar('enemy', s.x, s.z, { keep: true, hp: 420, boss: true, group: 's', shirt: 0x6a1b9a, guard: { x: s.x, z: s.z } }); bubble(boss, '👑 Продюсер Саня', 9999, 'tag', 2.5); this.boss = boss;
      for (let i = 0; i < 7; i++) { const e = spawnChar('enemy', s.x + rand(-20, 20), s.z + rand(-20, 20), { keep: true, hp: 80, group: 's', shirt: 0x212121, weapon: i < 2 ? 'uzi' : 'pistol', guard: { x: s.x + rand(-15, 15), z: s.z + rand(-15, 15) } }); bubble(e, 'охрана', 9999, 'tag', 2.4); this.en.push(e); }
      if (!S.weapons.uzi && !S.weapons.shotgun && !S.weapons.rpg) toast('Совет: купи Узи, дробовик или РПГ у Палыча и броник', '', 4500);
    },
    update() { const b = this.boss; setObj(b.dead ? '' : 'Убери Продюсера Саню', b.x, b.z); if (b.dead && !this.drop) { this.drop = true; dropCash(b.x, b.z, 5000); } return b.dead; },
    end() { this.en.forEach(e => e.keep = false); this.boss.keep = false; } },
];
function startMission(i) { const m = STORY[i]; if (!m) return; phone(m.call, () => { mission = m; if (job.on) endJob(); m.start(); toast(`<b>${m.t}</b>`, '', 2200); }); }
let nextCallT = 0;
function updMission(dt) {
  if (nextCallT > 0 && !P.dead) { nextCallT -= dt; if (nextCallT <= 0) startMission(S.story); }
  if (!mission) return;
  if (mission.update(dt)) {
    mission.end && mission.end();
    S.money += mission.reward; S.story++; save(); sfx('win'); hype(15, 'evade');
    toast(`✅ <b>${mission.t}</b> — миссия пройдена! +${fmt(mission.reward)} ₽`, 'good', 4500);
    mission = null; setObj(''); updHud();
    if (S.story < STORY.length) nextCallT = 8;
    else setTimeout(() => phone('Братан, ты легенда! Саня сдулся, донаты вернулись, Кривозаводск теперь наш. Катайся, стреляй, стримь, таксуй — а я пока придумаю Grand of Melstroy 3 😎'), 6000);
  }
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
  $('#bWep').style.display = inCar ? 'none' : ''; $('#bHorn').style.display = inCar ? '' : 'none';
  $('#bJump').innerHTML = inCar ? '<b>🅿</b>РУЧНИК' : '<b>⤴</b>ПРЫЖОК';
  $('#speedo').style.display = inCar ? 'block' : 'none';
}
const clockEl = $('#clock');
function updMiniHud() {
  const h = Math.floor(TOD.t * 24), m = Math.floor((TOD.t * 24 - h) * 60); clockEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${TOD.rain > .3 ? '🌧' : TOD.night > .5 ? '🌙' : '☀️'}`;
  if (P.car) $('#speedo').innerHTML = `<b>${Math.round(Math.abs(fwdSpeed(P.car)) * 3.6)}</b> км/ч<i style="width:${clamp(P.car.hp / P.car.T.hp * 100, 0, 100)}%"></i>`;
  $('#bFire').style.display = P.car && (WEAPONS[S.cur].melee || WEAPONS[S.cur].rocket) ? 'none' : '';
}

/* =================== MINIMAP =================== */
const mapC = $('#map'), mg = mapC.getContext('2d');
const mapBase = document.createElement('canvas'); const MB = 600, MS = MB / (2 * LIMIT);
mapBase.width = mapBase.height = MB;
{
  const g = mapBase.getContext('2d'); g.fillStyle = '#5f8f4a'; g.fillRect(0, 0, MB, MB);
  const tx = v => (v + LIMIT) * MS;
  g.fillStyle = '#3c4048'; g.fillRect(tx(-HALF - 7), tx(-HALF - 7), (2 * HALF + 14) * MS, (2 * HALF + 14) * MS);
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) { const sp = special[bx + ',' + bz]; g.fillStyle = sp && sp.startsWith('park') ? '#6fae55' : gangZone(blockMin(bx), blockMin(bz)) ? '#a98f8f' : '#9e9a92'; g.fillRect(tx(blockMin(bx)), tx(blockMin(bz)), BLK * MS, BLK * MS); }
  g.fillStyle = '#d5cfc2'; for (const b of colliders) if (b.h > 2 && Math.abs(b.minx) < LIMIT && b.maxx - b.minx < 80 && b.maxx - b.minx > 2) g.fillRect(tx(b.minx), tx(b.minz), (b.maxx - b.minx) * MS, (b.maxz - b.minz) * MS);
}
function drawMap() {
  const W = mapC.width, sc = P.car ? 1.5 : 2.2, R = W / 2;
  mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(R, R, R, 0, 7); mg.clip();
  mg.fillStyle = '#5f8f4a'; mg.fillRect(0, 0, W, W);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  mg.translate(R, R); mg.rotate(camYaw - Math.PI); mg.scale(sc, sc);
  mg.drawImage(mapBase, -LIMIT - px, -LIMIT - pz, 2 * LIMIT, 2 * LIMIT);
  if (S.wanted > 0 && police.seenT > 1) { mg.strokeStyle = 'rgba(255,60,60,.9)'; mg.fillStyle = 'rgba(255,40,40,.13)'; mg.lineWidth = 2 / sc; mg.beginPath(); mg.arc(police.lastX - px, police.lastZ - pz, searchR(), 0, 7); mg.fill(); mg.stroke(); }
  const dot = (x, z, col, r = 5) => { mg.fillStyle = col; mg.beginPath(); mg.arc(x - px, z - pz, r / sc, 0, 7); mg.fill(); mg.strokeStyle = '#000'; mg.lineWidth = 1.5 / sc; mg.stroke(); };
  for (const d of doors) { if (d.kind === 'shop') dot(d.x, d.z, '#29b6f6', 6); else if (d.kind === 'mansion') dot(d.x, d.z, '#ffd54a', 8); }
  for (const c of cars) if (c.owned && c !== P.car) dot(c.x, c.z, '#7CFC6A', 5); else if (c.driver === 'cop') dot(c.x, c.z, GT.t % .5 < .25 ? '#ff1744' : '#2979ff', 5);
  for (const c of chars) if (!c.dead && (c.kind === 'enemy' || (c.kind === 'gang' && c.aggro) || ((c.kind === 'cop' || c.kind === 'swat') && S.wanted > 0))) dot(c.x, c.z, c.kind === 'cop' || c.kind === 'swat' ? '#448aff' : '#ff5252', 4);
  if (heli) dot(heli.x, heli.z, '#2979ff', 7);
  if (objMarker.visible) { let ox = objMarker.userData.x - px, oz = objMarker.userData.z - pz; const d = Math.hypot(ox, oz), lim = (R - 8) / sc; if (d > lim) { ox = ox / d * lim; oz = oz / d * lim; } dot(px + ox, pz + oz, '#ffd54a', 8); }
  mg.restore();
  mg.save(); mg.translate(R, R); mg.rotate(-(P.car ? P.car.yaw : P.yaw) + camYaw);
  mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -12); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

/* =================== INTERACTION =================== */
const actBtn = $('#bAct');
let curAct = null;
function findAction() {
  if (P.downT > 0) return null;
  if (P.car) return { label: 'ВЫЙТИ', icon: '🚪', fn: () => exitCar() };
  if (P.inside) { for (const s of P.inside.spots) if (nearXZ(s.x, s.z, 1.6)) return s; return null; }
  for (const d of doors) if (d.kind !== 'none' && nearXZ(d.x, d.z, 1.8)) return { label: d.kind === 'mansion' ? 'ДОМОЙ' : 'ВОЙТИ', icon: '🚪', fn: () => enterInterior(d) };
  const c = nearestCar(); if (c) return { label: c.driver ? 'УГНАТЬ' : 'СЕСТЬ', icon: '🚗', fn: () => enterCar(c), car: c };
  return null;
}
function updAction() {
  const a = findAction();
  if ((a && a.label) !== (curAct && curAct.label)) { actBtn.style.display = a ? 'flex' : 'none'; if (a) actBtn.innerHTML = `<b>${a.icon || '✋'}</b><span>${a.label}</span>`; }
  curAct = a;
  if (input.act) { input.act = false; if (a && !fadeBusy && !menuOpen) a.fn(); }
}

/* =================== CAMERA =================== */
const camPos = V3(), camTgt = V3(); let shakeT = 0;
function camBlocked(x, z, y) { const b = pointBlocked(x, z, y); return b && b.tag !== 'pole' && b.tag !== 'tree' && (b.maxx - b.minx) > 1.3 && (b.maxz - b.minz) > 1.3 ? b : null; }
function updCamera(dt) {
  camDragT -= dt;
  const inCar = !!P.car;
  let tx = P.x, ty = P.y + 1.6, tz = P.z;
  if (P.downT > 0 && P.h.rd) { const p = P.h.rd.pts[2].p; tx = p.x; ty = p.y + .6; tz = p.z; }
  if (inCar) ty = P.car.y + 1.9;
  const sp = inCar ? speedOf(P.car) : 0;
  const dist = inCar ? 7.5 + P.car.T.L * .4 + sp * .06 : P.inside ? 4 : (P.aimT > 0 && S.cur !== 'fist' ? 4.2 : 5.2);
  if (inCar && camDragT <= 0) camPitch = lerp(camPitch, .2, dt * 1.5);
  const pitch = camPitch;
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const side = !inCar && P.aimT > 0 ? .6 : 0; tx += -Math.cos(camYaw) * side * -1 * 0 + Math.cos(camYaw) * side * -1; tz += Math.sin(camYaw) * side;
  let d = dist;
  for (let s = 1; s <= 12; s++) { const t = dist * s / 12; const cx = tx - fx * t * Math.cos(pitch), cz = tz - fz * t * Math.cos(pitch), cy = ty + t * Math.sin(pitch); if (camBlocked(cx, cz, cy) || camBlocked(cx + .25, cz + .25, cy) || camBlocked(cx - .25, cz - .25, cy)) { d = Math.max(1.6, t - .6); break; } }
  camDist = lerp(camDist || d, d, d < camDist ? 1 : Math.min(1, dt * 3));
  let py = ty + camDist * Math.sin(pitch);
  const px = tx - fx * camDist * Math.cos(pitch), pz = tz - fz * camDist * Math.cos(pitch);
  if (P.inside) py = Math.min(py, 3.7);
  py = Math.max(py, groundY(px, pz) + .35);
  camPos.set(px, py, pz);
  if (shakeT > 0) { shakeT -= dt; camPos.x += rand(-.3, .3) * shakeT; camPos.y += rand(-.3, .3) * shakeT; }
  camera.position.lerp(camPos, Math.min(1, dt * (inCar ? 12 : 18)));
  camTgt.set(tx + fx * 2, ty + .1 - (pitch - .26) * 1.2, tz + fz * 2);
  camera.lookAt(camTgt);
  const fov = 62 + (inCar ? clamp(sp - 15, 0, 40) * .25 : 0); if (Math.abs(camera.fov - fov) > .1) { camera.fov = lerp(camera.fov, fov, dt * 3); camera.updateProjectionMatrix(); }
}

/* =================== DEATH =================== */
function die(kind) {
  if (P.dead) return; P.dead = true; input.fire = false;
  if (P.car) exitCar(true);
  if (kind === 'wasted' && !P.h.rd) startRagdoll(P.h, rand(-2, 2), 1, rand(-2, 2), rand(-1, 1));
  if (kind === 'busted') P.h.anim.mode = 'cower';
  if (job.on) endJob();
  const loss = Math.floor(S.money * (kind === 'busted' ? .15 : .1));
  $('#dead h1').textContent = kind === 'busted' ? 'ПОВЯЗАЛИ' : 'ПОТРАЧЕНО';
  $('#deadTxt').textContent = kind === 'busted' ? `Мусора забрали ${fmt(loss)} ₽ «на штраф»` : `Больница выставила счёт: ${fmt(loss)} ₽`;
  setTimeout(() => $('#dead').style.display = 'flex', 900); S.money -= loss;
  chatMsg(kind === 'busted' ? 'ПОВЯЗАЛИ 😭' : 'F F F F', 'hot');
  setTimeout(() => {
    $('#dead').style.display = 'none'; P.dead = false; S.hp = 100; S.armor = 0; S.wanted = 0; P.h.rd = null; P.downT = 0; P.getupT = 0;
    const d = kind === 'busted' ? POI.police : POI.hospital; P.x = d.x + d.nx * 2; P.z = d.z + d.nz * 2; P.y = groundY(P.x, P.z); camYaw = Math.atan2(d.nx, d.nz);
    if (P.inside) { P.inside = null; setIndoor(false); }
    for (const c of chars.slice()) if (c.kind === 'cop' || c.kind === 'swat') removeChar(c);
    for (const c of cars.slice()) if (c.driver === 'cop' || c.roadblock) removeCar(c);
    if (heli) { scene.remove(heli.g); heli = null; }
    updHud(); save();
  }, 3600);
}

/* =================== WEATHER =================== */
let weatherT = 120;
function updWeather(dt) {
  weatherT -= dt; if (weatherT <= 0) { weatherT = rand(150, 320); TOD.weather = Math.random() < .3 ? 'rain' : 'clear'; }
  TOD.rain = lerp(TOD.rain, TOD.weather === 'rain' ? 1 : 0, dt * .08);
  setLoop('rain', TOD.rain * .06 * (P.inside ? .2 : 1));
}

/* =================== MAIN LOOP =================== */
let playing = false, last = performance.now(), saveT = 0, fpsAcc = 0, fpsN = 0, FPS = 60;
function step(dt) {
  if (paused || !playing) return;
  GT.t += dt;
  if (!P.dead && !menuOpen) {
    if (P.car) updPlayerCar(dt); else updPlayerFoot(dt);
    if (!P.inside && P.downT <= 0) playerCombat(dt); else crossEl.style.display = 'none';
    updAction();
  } else if (P.dead && P.h.rd) { stepRagdoll(P.h, dt); }
  for (const c of chars) updChar(c, dt);
  wheelI = 0; updCars(dt);
  if (P.car) { P.x = P.car.x; P.z = P.car.z; P.y = P.car.y; }
  updProps(dt); updRockets(dt);
  updPolice(dt); populate(dt); updCash(dt); updMission(dt); updJob(dt); updPickups(dt); updStream(dt); updWeather(dt);
  if (P.inside) for (const n of P.inside.npcs) { n.anim.mode = 'idle'; animate(n, dt); }
  if (gunfireT > 0) gunfireT -= dt;
  if (hurtFlash > 0) { hurtFlash -= dt; if (hurtFlash <= 0) $('#flash').style.opacity = 0; }
  if (S.energy > 0) S.energy -= dt;
  if (streamCd > 0) streamCd -= dt;
  for (const m of doorMarkers) m.rotation.y += dt;
  if (objMarker.visible) { objMarker.rotation.y += dt * 2; objMarker.userData.ar.position.y = 3.2 + Math.sin(GT.t * 3) * .3; }
  if (S.wanted > 0) { const bl = police.seenT > 2 && Math.floor(GT.t * 3) % 2; $('#stars').style.opacity = bl ? .35 : 1; } else $('#stars').style.opacity = 1;
  if (flashLight.intensity > 0) flashLight.intensity = Math.max(0, flashLight.intensity - dt * 900);
  saveT += dt; if (saveT > 20) { saveT = 0; save(); }
}
let headSpot = null;
function updHeadlight() {
  if (!Q.pbr) return;
  if (!headSpot) { headSpot = new THREE.SpotLight(0xfff2d0, 0, 45, .55, .5, 1.2); scene.add(headSpot); scene.add(headSpot.target); }
  const c = P.car; const on = c && !c.dead && TOD.night > .15 && c.hl.visible;
  headSpot.intensity = on ? 900 * TOD.night : 0;
  if (on) { const [x, z] = toWorld(c, 0, c.T.L / 2); headSpot.position.set(x, c.y + .9, z); const [tx, tz] = toWorld(c, 0, c.T.L / 2 + 15); headSpot.target.position.set(tx, c.y, tz); }
}
function renderFrame(dt) {
  updCamera(dt);
  updSky(playing && !paused ? dt : 0, camera.position.x, camera.position.z);
  updLights(); updBubbles(dt); updChunks(dt); smokeP.update(dt); fireP.update(dt); updTracers(dt); updRain(dt, camera.position.x, camera.position.y, camera.position.z);
  collectGlows(); flushGlow(); flushWheels();
  renderHumans();
  if (playing) { drawMap(); updMiniHud(); }
  SH.time.value = GT.t; updEnv(dt); updPost(); updHeadlight();
  if (waterMat.normalMap) { waterMat.normalMap.offset.x = GT.t * .03; waterMat.normalMap.offset.y = GT.t * .02; }
  if (composer) composer.render(dt); else renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (TEST && window.__manual) return;
  step(dt); renderFrame(dt);
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { FPS = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; adaptQuality(); }
}
// adaptive resolution: keep the game smooth on weak phones
let curPR = renderer.getPixelRatio(), slowS = 0, fastS = 0;
function adaptQuality() {
  if (!playing || paused || document.hidden) return;
  if (FPS < 30) { slowS++; fastS = 0; } else if (FPS > 55) { fastS++; slowS = 0; } else { slowS = Math.max(0, slowS - 1); fastS = 0; }
  if (slowS >= 4) { slowS = 0; if (curPR > .8) { curPR = Math.max(.75, curPR - .15); setPR(); } else if (bloomPass && bloomPass.enabled) { bloomPass.enabled = false; } }
  if (fastS >= 8 && curPR < Math.min(devicePixelRatio, Q.pr)) { fastS = 0; curPR = Math.min(Q.pr, curPR + .1); setPR(); }
}
function setPR() { renderer.setPixelRatio(curPR); if (composer) composer.setPixelRatio(curPR); resize(); }

/* =================== START =================== */
initDoorMarkers(); initProps(); initLampPools(); initPickups();
upgradeMats(city);
buildPlayerModel();
function enterInteriorNow(d) { const I = interiors[d.id] || buildInterior(d); P.inside = I; P.x = I.X; P.z = I.Z + 2; P.yaw = Math.PI; camYaw = Math.PI; setIndoor(true); }
if (!S.cars.length) S.cars = ['gelik'];
S.cars.forEach((t, i) => spawnOwned(t, POI.mansion.x + 4 + i * 5.5, POI.mansion.z + 8, 0));
enterInteriorNow(POI.mansion);
camera.position.set(P.x, 3, P.z + 5);
updHud(); updControls(); setObj('');
for (let i = 0; i < 10; i++) spawnTraffic(pick(['sedan', 'sedan', 'taxi', 'van']), POI.mansion.x, POI.mansion.z, 30, 140);
updEnv(0, true);
requestAnimationFrame(frame);
$('#load').textContent = '';
if (S.story > 0 || S.money !== 300) $('#reset').style.display = '';
$('#play').onclick = () => {
  audioInit(); $('#title').style.display = 'none'; playing = true;
  try { if (isMobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); screen.orientation?.lock?.('landscape').catch(() => { }); } catch (e) { }
  if (S.story < STORY.length) nextCallT = 1.2;
  chatMsg('СТРИМ НАЧАЛСЯ 🔴🔴🔴', 'hot', 'Мелстрой');
};
$('#reset').onclick = () => { if (confirm('Стереть сохранение и начать заново?')) { localStorage.removeItem('gm2save'); location.reload(); } };
window.__gm = { P, S, cars, chars, props, doors, POI, TOD, step, renderFrame, enterCar, exitCar, enterInterior, leaveInterior, spawnChar, spawnTraffic, addWanted, startMission, input, explosion, knockPlayer, humans, get FPS() { return FPS; }, get mission() { return mission; }, get heli() { return heli; }, setCam(y, p) { camYaw = y; camPitch = p; }, render() { for (let i = 0; i < 40; i++) updCamera(.05); renderFrame(0); }, get playing() { return playing; }, get calls() { return renderer.info.render.calls; }, get tris() { return renderer.info.render.triangles; } };
