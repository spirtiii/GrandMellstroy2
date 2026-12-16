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
const isMobile = window.PG_DEVICE ? window.PG_DEVICE !== 'desktop' : matchMedia('(pointer:coarse)').matches;
let QUAL = localStorage.getItem('gm2qual') || (isMobile ? 'med' : 'high');
const QT = {
  low: { pr: 1, shadow: 0, rain: 250, tex: 256, pbr: false, post: false, msaa: 0, env: 0, grass: 0, phys: false },
  med: { pr: 1.25, shadow: 1024, rain: 500, tex: 512, pbr: true, post: true, msaa: 2, env: 128, grass: 7000, phys: false },
  high: { pr: 1.75, shadow: 2048, rain: 900, tex: 512, pbr: true, post: true, msaa: 4, env: 256, grass: 16000, phys: true },
  max: { pr: 2.25, shadow: 4096, rain: 1400, tex: 1024, pbr: true, post: true, msaa: 4, env: 512, grass: 24000, phys: true },
};
if (!QT[QUAL]) QUAL = 'med';
const Q = QT[QUAL];

/* ---------- renderer ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.post && QUAL !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
if (Q.shadow) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = !isMobile; }
let shadowEvery = isMobile ? 2 : 1, shadowFrame = 0; // v10.1: phones redraw the shadow map every 2nd frame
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
let texPending = 0, texTotal = 0; const texReady = [];
function TX(name, rep = 1, color = false) {
  const key = name + '|' + rep;
  if (texCache[key]) return texCache[key];
  texPending++; texTotal++;
  const t = texLoader.load('tex/' + name.replace(/\.(jpg|png)$/, '.webp'), () => { texPending--; if (!texPending) texReady.forEach(f => f()); }, undefined, () => { texPending--; });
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
/* ---------- winter: dynamic snow map (GPU render target, R = snow depth 0..1) ---------- */
const SNOW = { ext: 340, res: { low: 512, med: 1024, high: 2048, max: 2048 }[QUAL] || 1024 };
SNOW.rt = new THREE.WebGLRenderTarget(SNOW.res, SNOW.res, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
SNOW.u = { uSnowMap: { value: SNOW.rt.texture }, uSnowExt: { value: SNOW.ext }, uSnowTop: { value: 1 } };
const SNOW_GLSL = `
uniform sampler2D uSnowMap; uniform float uSnowExt; uniform float uSnowTop; varying vec3 vSWP;
float shash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float snoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(shash(i), shash(i+vec2(1,0)), f.x), mix(shash(i+vec2(0,1)), shash(i+vec2(1,1)), f.x), f.y); }`;
function addSWP(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSWP;').replace('#include <project_vertex>', `#include <project_vertex>
    vec4 swp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
    swp = instanceMatrix * swp;
    #endif
    vSWP = (modelMatrix * swp).xyz;`);
  Object.assign(sh.uniforms, SNOW.u);
}
// ground: puddles in rain + dynamic snow (tracks, cleared lanes, footprints)
function wetSurface(m, puddleTex) {
  m.onBeforeCompile = (sh) => {
    addSWP(sh); sh.uniforms.uWet = SH.wet; sh.uniforms.uPud = { value: puddleTex };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet; uniform sampler2D uPud;' + SNOW_GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float pud = smoothstep(.35,.7,texture2D(uPud, vMapUv * .31).r) * uWet;
        float rawS = texture2D(uSnowMap, vSWP.xz / uSnowExt * .5 + .5).r;
        float nz = snoise(vSWP.xz * 1.7) * .6 + snoise(vSWP.xz * 6.) * .4;
        float sn = smoothstep(.42, .62, rawS + (nz - .5) * .45);
        float slush = (1. - sn) * smoothstep(.04, .4, rawS);
        diffuseColor.rgb *= mix(1.0, .55, max(uWet, slush * .8)) * mix(1.0, .7, pud);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.85,.82,.78) + vec3(.06,.055,.05), slush * .6);
        vec3 snowCol = vec3(.86,.9,.97) * (.9 + nz * .12);
        diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, sn);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, roughnessFactor * .45, max(uWet, slush)); roughnessFactor = mix(roughnessFactor, .03, pud); roughnessFactor = mix(roughnessFactor, .65, sn);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, sn * .85));');
  };
  m.customProgramCacheKey = () => 'wetsnow';
  return m;
}
// snow lying on top of anything facing up (roofs, cars, props, trees)
function snowTop(m, k = 1, lo = .55, hi = .85) {
  if (!m || m.userData.snowTop) return m; m.userData.snowTop = true;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
  m.onBeforeCompile = (sh, r) => {
    prev && prev(sh, r);
    if (!sh.vertexShader.includes('vSWP;')) addSWP(sh);
    if (!sh.fragmentShader.includes('uSnowExt')) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + SNOW_GLSL);
    const hook = sh.fragmentShader.includes('#include <normal_fragment_maps>') ? '#include <normal_fragment_maps>' : '#include <emissivemap_fragment>';
    sh.fragmentShader = sh.fragmentShader.replace(hook, `${hook}
      { vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float stp = smoothstep(${lo.toFixed(2)}, ${hi.toFixed(2)}, wn.y + (snoise(vSWP.xz * 3.) - .5) * .25) * uSnowTop * ${k.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88,.92,.98) * (.92 + snoise(vSWP.xz * 9.) * .1), stp);
        #ifdef STANDARD
        roughnessFactor = mix(roughnessFactor, .7, stp);
        #endif
      }`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + 'snowtop' + k + lo;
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
  envGround.material.color.setRGB(.62, .65, .7).multiplyScalar(1 - TOD.night * .65);
  const old = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 200, { size: Q.env }); scene.environment = envRT.texture;
  scene.environmentIntensity = indoorSky ? .18 : 1 - TOD.night * .35; if (old) old.dispose();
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
  gradePass.uniforms.uSat.value = 1.12 - TOD.rain * .25 - n * .3; gradePass.uniforms.uTint.value.setRGB(1 - n * .06, 1 - n * .02, .96 + n * .08);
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
  sun.intensity = (sd.y > -.05 ? sunInt : 1.1) * (1 - wet * .6);
  // v10.5: nights were pitch black — a brighter moon, a blue city-glow fill and a bit more exposure after dark
  hemi.intensity = Math.max(hemiInt * (Q.pbr && !indoorSky ? .45 : 1), night * (Q.pbr ? .75 : 1.1)) * (1 - wet * .25);
  hemi.color.copy(_c2).lerp(C(0xffffff), .4); if (night > 0) hemi.color.lerp(C(0x9fb4e0), night * .7);
  if (!indoorSky) renderer.toneMappingExposure = 1.05 + night * .5;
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
