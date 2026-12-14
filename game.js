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
const SNOW = { ext: 340, res: { low: 512, med: 1024, high: 2048 }[QUAL] || 1024 };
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

/* =================== AUDIO =================== */
let AC = null, master = null, sfxBus = null;
const loops = {};
const music = new Audio(); music.preload = 'none'; music.loop = true; music.volume = .3; const _mp = music.play.bind(music); music.play = () => { if (!music.src) music.src = 'music.mp3'; return _mp(); };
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
  master = AC.createGain(); master.gain.value = .7 * (typeof SET !== 'undefined' ? SET.vol : 1); master.connect(AC.destination);
  mkLoop('engine', 'sawtooth', 60); mkLoop('engine2', 'square', 30); mkLoop('siren', 'triangle', 700);
  // v11: a real recorded engine loop (CC0, domasx2 @ opengameart) replaces the sawtooth once it has loaded
  loadSnd('snd/engine.wav').then(b => { const l = loops.engine; if (!b || !l) return; const src = AC.createBufferSource(); src.buffer = b; src.loop = true; src.connect(l.filt); l.filt.frequency.value = 5200; src.start(); try { l.src.stop(); } catch (e) {} l.src = src; l.base = 95; l.vk = 3.2; });
  loadSnd('snd/start.wav');
  mkLoop('skid', 'noise', 1800, 3); mkLoop('rain', 'noise', 3000, .3); mkLoop('rotor', 'noise', 120, .8); mkLoop('wind', 'noise', 500, .5);
}
const SNDB = {};
function loadSnd(u) { if (SNDB[u]) return SNDB[u]; return SNDB[u] = fetch(u).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no))).catch(() => null); }
function playSnd(u, v = 1) { if (!AC || !SNDB[u]) return; SNDB[u].then(b => { if (!b) return; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(master); s.start(); }); }
function setLoop(name, vol, freq) { const l = loops[name]; if (!l) return; l.g.gain.setTargetAtTime(vol * (l.vk || 1), AC.currentTime, .05); if (l.base && freq !== undefined) { l.src.playbackRate.setTargetAtTime(clamp(freq / l.base, .45, 2.4), AC.currentTime, .05); return; } if (freq !== undefined) { if (l.src.frequency) l.src.frequency.setTargetAtTime(freq, AC.currentTime, .05); else l.filt.frequency.setTargetAtTime(freq, AC.currentTime, .05); } }
// v10.5 sound kit: layered gunshots with a street-echo tail, real-ish pain voices, bone cracks
let revIn = null;
function revBus() {
  if (revIn) return revIn; const c = AC.createConvolver(), len = AC.sampleRate * 1.9 | 0, b = AC.createBuffer(2, len, AC.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4) * (i < 400 ? i / 400 : 1); }
  c.buffer = b; const g = AC.createGain(); g.gain.value = .5; c.connect(g); g.connect(master); return revIn = c;
}
function nz(t, dur, f0, f1, type, v, q = .8, send = 0, d = 0) {
  const s = AC.createBufferSource(); s.buffer = noiseBuffer(); const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t + d); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(.0008, t + d + dur);
  s.connect(f); f.connect(g); g.connect(master); if (send) { const sg = AC.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revBus()); }
  s.start(t + d, Math.random() * .4); s.stop(t + d + dur + .02);
}
function os(t, f0, f1, dur, type, v, send = 0, d = 0) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + d); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d + .005); g.gain.exponentialRampToValueAtTime(.0008, t + d + dur);
  o.connect(g); g.connect(master); if (send) { const sg = AC.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revBus()); } o.start(t + d); o.stop(t + d + dur + .02);
}
function gunshot(t, v, body, dur, thump, crack, send) {
  nz(t, .03, 6000, 3000, 'highpass', v * crack, .7, send);          // sharp crack
  nz(t, dur, body * 3, body * .5, 'lowpass', v * 1.1, .9, send);   // muzzle blast
  os(t, thump, 38, dur * .8, 'sine', v * .9, send * .5);            // chest thump
}
function voice(t, v, fem, len = .55, scream = false) {
  const f0 = (fem ? rand(290, 360) : rand(150, 210)) * (scream ? 1.6 : 1), o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 1.15, t); o.frequency.exponentialRampToValueAtTime(f0 * .72, t + len);
  lfo.frequency.value = 6.5; lg.gain.value = f0 * .04; lfo.connect(lg); lg.connect(o.frequency);
  const out = AC.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v, t + .04); out.gain.setValueAtTime(v, t + len * .6); out.gain.exponentialRampToValueAtTime(.0008, t + len);
  for (const [ff, q, a] of [[fem ? 850 : 730, 6, 1], [fem ? 1350 : 1150, 7, .6], [2600, 8, .25]]) { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const bg = AC.createGain(); bg.gain.value = a; o.connect(b); b.connect(bg); bg.connect(out); }
  out.connect(master); const sg = AC.createGain(); sg.gain.value = .15; out.connect(sg); sg.connect(revBus());
  o.start(t); lfo.start(t); o.stop(t + len + .05); lfo.stop(t + len + .05);
}
const SFX2 = {
  pistol: (t, v) => gunshot(t, v, 1500, .22, 140, .8, .35),
  revolver: (t, v) => { gunshot(t, v * 1.2, 1100, .32, 110, 1, .45); },
  smg: (t, v) => gunshot(t, v * .8, 1800, .11, 160, .6, .22),
  ak: (t, v) => gunshot(t, v * .95, 1300, .16, 120, .8, .3),
  shotgun: (t, v) => { gunshot(t, v * 1.3, 700, .45, 90, 1, .5); nz(t, .25, 900, 300, 'bandpass', v * .5, 1, .2, .02); },
  sniper: (t, v) => { gunshot(t, v * 1.4, 1000, .5, 80, 1.3, .7); nz(t, .9, 600, 120, 'lowpass', v * .35, .7, .6, .08); },
  rpg: (t, v) => { nz(t, .7, 1800, 200, 'bandpass', v * .9, .6, .3); os(t, 220, 60, .5, 'sawtooth', v * .15, .2); },
  boom: (t, v) => { nz(t, 1.8, 900, 40, 'lowpass', v * 1.6, .7, .6); os(t, 90, 28, 1.2, 'sine', v * 1.2, .3); nz(t, .3, 4000, 1500, 'highpass', v * .4, .7, .3); },
  crash: (t, v) => { nz(t, .5, 400, 120, 'lowpass', v * 1.2, .8, .25); nz(t, .35, 3000, 1500, 'bandpass', v * .5, 2, .2, .02); os(t, 700, 420, .25, 'triangle', v * .12, .1, .03); },
  slash: (t, v) => nz(t, .16, 2500, 7000, 'highpass', v * .6, 1.2, .1),
  pain: (t, v) => voice(t, v * .5, Math.random() < .4, rand(.4, .75)),
  scream: (t, v) => voice(t, v * .55, Math.random() < .6, rand(.7, 1.1), true),
  crack: (t, v) => { nz(t, .04, 5000, 3000, 'highpass', v * 1.1, 1, .1); nz(t, .07, 1800, 900, 'bandpass', v * .8, 6, .1, .01); },
};
function sfx(type, vol = 1) {
  if (!AC) return; const t = AC.currentTime; vol = clamp(vol, 0, 1.4); if (vol < .03) return;
  if (SFX2[type]) { SFX2[type](t, vol); return; }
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
    case 'honk': tone(700, 520, .18, 'sawtooth', .16); tone(720, 560, .14, 'square', .08); break;
    case 'jump': tone(300, 600, .15, 'triangle', .2); break;
    case 'door': noiseHit(.25, 900, 3, .5); break;
    case 'click': tone(1200, 800, .05, 'square', .08); break;
    case 'ring': for (let i = 0; i < 3; i++) { tone(880, 880, .2, 'sine', .2, i * .45); tone(660, 660, .2, 'sine', .2, i * .45 + .22); } break;
    case 'scream': tone(900 + Math.random() * 400, 450, .6, 'sawtooth', .07); break;
    case 'star': tone(500, 1000, .3, 'triangle', .2); break;
    case 'win': tone(523, 523, .15, 'triangle', .25); tone(659, 659, .15, 'triangle', .25, .15); tone(784, 1046, .4, 'triangle', .25, .3); break;
    case 'donate': tone(1046, 1046, .12, 'sine', .25); tone(1568, 1568, .25, 'sine', .25, .12); break;
    case 'pickup': tone(600, 1200, .18, 'triangle', .22); break;
    case 'crunch': noiseHit(.09, 2200 + Math.random() * 800, 1.5, .35, 'bandpass'); break;
    case 'whoosh': noiseHit(.9, 1200, .7, .35, 'bandpass'); break;
    case 'pop': noiseHit(.5, 300, .5, 1.1); noiseHit(.9, 3000, .4, .25, 'highpass'); break;
    case 'bark': tone(520, 300, .12, 'sawtooth', .18); tone(480, 280, .12, 'sawtooth', .16, .18); break;
    case 'snowhit': noiseHit(.15, 900, 1, .6, 'lowpass'); break;
    case 'coo': tone(380, 320, .25, 'sine', .08); break;
    case 'nitro': noiseHit(.8, 700, .6, .7, 'lowpass'); tone(90, 220, .6, 'sawtooth', .12); break;
    case 'splash': noiseHit(.5, 2500, .4, .4, 'highpass'); break;
  }
}
const volAt = (x, z) => clamp(1 - Math.hypot(x - P.x, z - P.z) / 70, 0, 1);

/* =================== MATERIAL CACHE =================== */
const matCache = new Map();
const lam = c => { if (!matCache.has(c)) matCache.set(c, Q.pbr ? new THREE.MeshStandardMaterial({ color: c, roughness: .8 }) : new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };
const basic = c => { const k = 'b' + c; if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({ color: c })); return matCache.get(k); };

/* =================== SOFT PARTICLES (one draw call per pool) =================== */
// v10.6: soft sprites are camera-facing instanced quads, not GL points (on iPad the point sprites filled with coloured noise)
function spriteMesh(n, pos, col, al, sz, tex, additive) {
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('ipos', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('icol', new THREE.InstancedBufferAttribute(col, 3));
  g.setAttribute('ial', new THREE.InstancedBufferAttribute(al, 1)); g.setAttribute('isz', new THREE.InstancedBufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, scale: { value: innerHeight / 2 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute vec3 ipos, icol; attribute float ial, isz; uniform float scale; varying float vA; varying vec3 vC; varying vec2 vUv; void main(){ vC = icol; vUv = position.xy + .5; vec4 mv = modelViewMatrix * vec4(ipos, 1.); float z = max(-mv.z, .6); float px = min(isz * scale / z, 90.); float W = px * z / scale * isz / max(isz, 1e-4); vA = ial * clamp((-mv.z - 1.2) / 3., 0., 1.); mv.xy += position.xy * W; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying float vA; varying vec3 vC; varying vec2 vUv; void main(){ vec4 t = texture2D(map, vUv); float a = clamp(t.a * vA, 0., 1.); if (a < .01) discard; gl_FragColor = vec4(clamp(vC * t.rgb, 0., 4.), a); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
class SoftPool {
  constructor(n, tex, additive) {
    this.n = n; this.i = 0; this.life = new Float32Array(n); this.max = new Float32Array(n); this.vel = new Float32Array(n * 3); this.grow = new Float32Array(n); this.s0 = new Float32Array(n); this.a0 = new Float32Array(n);
    this.pos = new Float32Array(n * 3).fill(-9999); this.col = new Float32Array(n * 3); this.al = new Float32Array(n); this.sz = new Float32Array(n);
    this.pts = spriteMesh(n, this.pos, this.col, this.al, this.sz, tex, additive); this.pts.renderOrder = 5; scene.add(this.pts);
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
    const a = this.pts.geometry.attributes; a.ipos.needsUpdate = a.ial.needsUpdate = a.isz.needsUpdate = a.icol.needsUpdate = true;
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
// floating entrance icons: a small pool of sprites follows the nearest doors
const DOOR_ICON = { house: ['🚪', 'ПОДЪЕЗД', '#9ccc65'], mansion: ['🏰', 'ДОМОЙ', '#ffd54a'], police: ['🚓', 'ПОЛИЦИЯ', '#64b5f6'], hospital: ['✚', 'БОЛЬНИЦА', '#ef5350'], guns: ['🔫', 'ОРУЖИЕ', '#ff5252'], food: ['🌯', 'ШАУРМА', '#ffeb3b'], cars: ['🚗', 'АВТОСАЛОН', '#90caf9'], clothes: ['👕', 'ОДЕЖДА', '#f48fb1'], store: ['🛒', 'МАГАЗИН', '#66bb6a'], pharm: ['💊', 'АПТЕКА', '#a5d6a7'], cafe: ['🥟', 'КАФЕ', '#ffcc80'], bar: ['🍺', 'БАР', '#ce93d8'], flowers: ['🌷', 'ЦВЕТЫ', '#f48fb1'], phone: ['📱', 'СВЯЗЬ', '#64b5f6'], pawn: ['💍', 'ЛОМБАРД', '#ffd54f'], barber: ['✂️', 'БАРБЕР', '#bcaaa4'], bakery: ['🥐', 'ПЕКАРНЯ', '#ffcc80'], sushi: ['🍣', 'СУШИ', '#ff8a80'], pet: ['🐾', 'ЗОО', '#ffb74d'], tech: ['🔌', 'ТЕХНИКА', '#fff176'] };
const _iconTex = {};
function doorIconTex(k) {
  if (_iconTex[k]) return _iconTex[k];
  const [ic, label, col] = DOOR_ICON[k] || DOOR_ICON.house;
  return _iconTex[k] = canvasTex(192, 160, g => {
    g.fillStyle = 'rgba(12,16,26,.78)'; g.beginPath(); g.arc(96, 62, 50, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = col; g.stroke();
    g.font = '54px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(ic, 96, 64);
    g.font = '800 26px system-ui'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(label, 96, 138); g.fillStyle = col; g.fillText(label, 96, 138);
  }, false);
}
const doorMarkers = [], DOOR_POOL = 10;
function initDoorMarkers() {
  for (let i = 0; i < DOOR_POOL; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); sp.scale.set(1.5, 1.25, 1); sp.visible = false; sp.renderOrder = 5; scene.add(sp); doorMarkers.push(sp); }
}
let doorIconT = 0;
function updDoorIcons(dt, hide) {
  doorIconT -= dt; const cx = P.x, cz = P.z;
  if (doorIconT <= 0) {
    doorIconT = .4;
    const near = P.inside ? [] : doors.filter(d => d.kind !== 'none' && Math.abs(d.x - cx) + Math.abs(d.z - cz) < 45).sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)).slice(0, DOOR_POOL);
    doorMarkers.forEach((sp, i) => { const d = near[i]; sp.userData.d = d; if (d) { const k = d.kind === 'shop' ? d.shop : d.kind; sp.material.map = doorIconTex(k); sp.material.needsUpdate = true; } });
  }
  for (const sp of doorMarkers) {
    const d = sp.userData.d; sp.visible = !!d && !hide && !P.inside;
    if (!sp.visible) continue;
    const dd = Math.hypot(d.x - cx, d.z - cz), k = clamp(1.2 - dd / 45, .35, 1);
    sp.position.set(d.x + d.nx * .2, 2.45 + Math.sin(GT.t * 2.2 + d.id) * .1, d.z + d.nz * .2); sp.material.opacity = k; sp.scale.set(1.5 * (dd < 6 ? 1.15 : 1), 1.25 * (dd < 6 ? 1.15 : 1), 1);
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
      if (pt.head) { if (hi < HEAD_CAP) { headMesh.setMatrixAt(hi, _hm); headMesh.setColorAt(hi, pt.c); aFaceArr[hi] = pt.tile; hi++; } }
      else if (bi < BODY_CAP) { bodyMesh.setMatrixAt(bi, _hm); bodyMesh.setColorAt(bi, pt.c); aTileArr[bi] = pt.tile; bi++; }
    }
  }
  bodyMesh.count = bi; headMesh.count = hi; bodyGeo.attributes.aTile.needsUpdate = true; headGeo.attributes.aFace.needsUpdate = true;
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
  gelik: { name: 'Гелик Мелстроя', wr: 0.42, L: 4.7, W: 2.0, belt: 1.15, roof: 1.95, cr: -1.9, cf: .65, rs: .08, fs: .3, hood: .0, wb: 2.85, mass: 2400, acc: 12, vmax: 44, grip: 16, steer: .52, hp: 230, price: 25000, col: 0x111111, boxy: true },
  van: { name: 'Газель', wr: 0.4, L: 5.4, W: 2.05, belt: 1.2, roof: 2.45, cr: -2.6, cf: 1.6, rs: .02, fs: .55, hood: .25, wb: 3.3, mass: 2200, acc: 7, vmax: 28, grip: 13, steer: .5, hp: 160, boxy: true, vanBody: true },
  gt: { name: 'Мелстрой GT', L: 4.6, W: 2.0, belt: .72, roof: 1.1, cr: -1.25, cf: .5, rs: .8, fs: .8, hood: .12, wb: 2.7, mass: 1300, acc: 22, vmax: 66, grip: 23, steer: .5, hp: 110, col: 0xffb300 },
  plow: { name: 'Снегоуборщик', wr: 0.52, L: 6.2, W: 2.3, belt: 1.35, roof: 2.9, cr: -2.9, cf: 1.9, rs: .02, fs: .35, hood: .3, wb: 3.6, mass: 5200, acc: 6, vmax: 22, grip: 14, steer: .45, hp: 400, boxy: true, vanBody: true, col: 0xff8f00 },
  dozer: { name: 'Бульдозер Сани', L: 6.4, W: 3, belt: 1.6, roof: 3.4, cr: -1.6, cf: 1.2, rs: .02, fs: .2, hood: .2, wb: 3.8, mass: 9000, acc: 3, vmax: 6.5, grip: 20, steer: .5, hp: 450, boxy: true, vanBody: true, col: 0xffc400 },
  bus: { name: 'Автобус', wr: 0.5, L: 11, W: 2.5, belt: 1.35, roof: 3.0, cr: -5.2, cf: 4.9, rs: .02, fs: .3, hood: .05, wb: 6.2, mass: 11000, acc: 5, vmax: 18, grip: 14, steer: .5, hp: 500, boxy: true, vanBody: true, col: 0xf2f2f2 },
  oka: { name: 'Ока', wr: 0.31, L: 3.3, W: 1.55, belt: .9, roof: 1.42, cr: -1.05, cf: .5, rs: .28, fs: .55, hood: .06, wb: 2.05, mass: 650, acc: 7.5, vmax: 29, grip: 13, steer: .6, hp: 60, boxy: true },
  uaz: { name: 'УАЗ «Буханка»', wr: 0.42, L: 4.4, W: 2.0, belt: 1.15, roof: 2.2, cr: -2.1, cf: 1.25, rs: .05, fs: .35, hood: .14, wb: 2.6, mass: 1900, acc: 8, vmax: 31, grip: 16, steer: .52, hp: 190, boxy: true, vanBody: true, col: 0x5d7a4a },
  kamaz: { name: 'КамАЗ', wr: 0.55, L: 7.6, W: 2.5, belt: 1.65, roof: 3.15, cr: -3.7, cf: 2.3, rs: .02, fs: .3, hood: .1, wb: 4.6, mass: 8000, acc: 5.5, vmax: 25, grip: 15, steer: .45, hp: 340, boxy: true, vanBody: true, col: 0xff7f00 },
  limo: { name: 'Лимузин', wr: 0.37, L: 7.0, W: 1.95, belt: .95, roof: 1.45, cr: -2.6, cf: 1.15, rs: .4, fs: .6, hood: .08, wb: 4.9, mass: 2600, acc: 9, vmax: 38, grip: 15, steer: .5, hp: 170, col: 0xf5f5f5, price: 18000 },
  ambulance: { name: 'Скорая', wr: 0.4, L: 5.4, W: 2.05, belt: 1.2, roof: 2.45, cr: -2.6, cf: 1.6, rs: .02, fs: .55, hood: .25, wb: 3.3, mass: 2300, acc: 9, vmax: 34, grip: 14, steer: .5, hp: 200, boxy: true, vanBody: true, col: 0xf5f5f5 },
  swat: { name: 'Спецназ', wr: 0.44, L: 5.4, W: 2.1, belt: 1.25, roof: 2.5, cr: -2.6, cf: 1.5, rs: .02, fs: .4, hood: .2, wb: 3.3, mass: 3000, acc: 10, vmax: 36, grip: 16, steer: .5, hp: 320, boxy: true, vanBody: true, col: 0x1a237e },
};
const CAR_COLS = [0xc62828, 0x1565c0, 0x2e7d32, 0xeeeeee, 0x424242, 0x6a1b9a, 0xef6c00, 0x00838f, 0x9e9d24, 0x795548, 0x90a4ae, 0x0d47a1, 0x880e4f];
const STD = Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
const glassMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x0c141c, metalness: .9, roughness: .04, envMapIntensity: 1.4 }) : new THREE.MeshPhongMaterial({ color: 0x1c2a38, specular: 0x99aacc, shininess: 120 });
const plastic = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .55 }) : new THREE.MeshLambertMaterial({ color: 0x1d1d1d });
const chromeMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xdde3e6, metalness: 1, roughness: .12 }) : new THREE.MeshPhongMaterial({ color: 0xcfd8dc, specular: 0xffffff, shininess: 90 });
const burntMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 1 }) : new THREE.MeshLambertMaterial({ color: 0x1a1816 });
const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.3) }), tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, .05, .04) });
const WHEEL_CAP = 240;
const tyreMat = Q.pbr ? new THREE.MeshStandardMaterial({ map: TX('tyre.webp', 1, true), roughness: .9 }) : new THREE.MeshLambertMaterial({ map: TX('tyre.webp', 1, true) });
const rimFaceMat = Q.pbr ? new THREE.MeshStandardMaterial({ map: TX('rim.webp', 1, true), metalness: .85, roughness: .25 }) : new THREE.MeshLambertMaterial({ map: TX('rim.webp', 1, true) });
const tyreGeo = new THREE.CylinderGeometry(.37, .37, .26, 18, 1, false).rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(.3, .3, .27, 18).rotateZ(Math.PI / 2);
const tireMesh = new THREE.InstancedMesh(tyreGeo, tyreMat, WHEEL_CAP);
const rimMesh = new THREE.InstancedMesh(rimGeo, [plastic, rimFaceMat, rimFaceMat], WHEEL_CAP);
for (const m of [tireMesh, rimMesh]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
rimMesh.setColorAt(0, new THREE.Color(1, 1, 1)); for (let i = 1; i < WHEEL_CAP; i++) rimMesh.setColorAt(i, new THREE.Color(1, 1, 1));
const _rimC = new THREE.Color();
const geoCache = {};
const BOT = .32;
function topY(T, z) {
  const hl = T.L / 2, b = T.belt, r = T.roof;
  if (T.vanBody) {
    if (z < T.cf - .2) return r - .05;
    if (z < T.cf + .25) return r - .05 + (b + .05 - (r - .05)) * (z - (T.cf - .2)) / .45;
    if (z < hl - .1) return b + .05 + (b - T.hood - b - .05) * (z - T.cf - .25) / Math.max(.01, hl - .1 - T.cf - .25);
    return b - T.hood - .2;
  }
  const { cr, cf, rs, fs } = T;
  if (z < -hl + .2) return b - .12 + .12 * (z + hl) / .2;
  if (z < cr) return b;
  if (z < cr + rs) return b + (r - b) * (z - cr) / rs;
  if (z < cf - fs) return r;
  if (z < cf) return r + (b - .02 - r) * (z - (cf - fs)) / fs;
  if (z < hl - .25) return b - .02 + (b - T.hood - (b - .02)) * (z - cf) / Math.max(.01, hl - .25 - cf);
  return b - T.hood - .18 * (z - (hl - .25)) / .25;
}
// body cross-section helpers shared by the body mesh and the detachable panels
function ynOf(T, top, yy) { const bl = T.belt; return yy <= bl ? .6 * (yy - BOT) / (bl - BOT) : .6 + .4 * (yy - bl) / Math.max(.02, top - bl); }
// v10.4: rounded shoulders — the roof edge and the top of the sides drop together, so the body is no longer a box
function roundDrop(T, s, yn) { const R = T.boxy ? .035 : .085; return R * Math.min(1, s * s * s * s) * clamp((yn - .78) / .22, 0, 1) ** 2; }
function halfW(T, zz, yy, top, yn) {
  const L = T.L, above = yy > T.belt ? clamp((yy - T.belt) / Math.max(.05, top - T.belt), 0, 1) : 0;
  const endK = 1 - .11 * smooth(clamp((Math.abs(zz) - (L / 2 - .85)) / .85, 0, 1)) ** 1.6; // v10.4: rounder nose and tail in plan view
  return T.W * endK * (1 - (T.boxy ? .05 : .14) * above) * (1 - .05 * (1 - smooth(clamp(yn * 4, 0, 1)))) / 2;
}
// a side panel (door) or top panel (hood/trunk) that follows the body surface, with the same atlas UVs
function panelGeo(T, kind, side, z0, z1, y0, topOff, piv) {
  const NZ = 6, NY = 8, pos = [], uv = [], idx = [], L = T.L;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NZ; i++) {
    const zz = z0 + (z1 - z0) * i / NZ, top = topY(T, zz);
    let x, y, u, v;
    if (kind === 'side') {
      y = y0 + (top - topOff - y0) * j / NY; const yn = ynOf(T, top, y); x = side * (halfW(T, zz, y, top, yn) + .012); y -= roundDrop(T, 1, yn);
      u = side > 0 ? 1 - (zz + L / 2) / L : (zz + L / 2) / L; v = (side > 0 ? .5 : .75) + yn * .25;
    } else {
      const w = halfW(T, zz, top, top, 1) * .92; x = -w + 2 * w * j / NY; y = top + .012 - (T.boxy ? .035 : .085) * Math.min(1, (x / halfW(T, zz, top, top, 1)) ** 4);
      u = .5 + x / (2 * halfW(T, zz, top, top, 1)); v = .25 + (zz / L + .5) * .25;
    }
    pos.push(x - piv[0], y - piv[1], zz - piv[2]); uv.push(clamp(u, .001, .999), clamp(v, .001, .999));
  }
  const flipW = kind === 'side' ? side < 0 : true;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NZ; i++) { const a = j * (NZ + 1) + i, b = a + 1, c = a + NZ + 1, d = c + 1; if (flipW) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// which panels a body type has: [name, kind, side, z0, z1]
function panelLayout(T, type) {
  const hl = T.L / 2, out = [];
  if (type === 'dozer') return out;
  if (T.vanBody) {
    for (const sd of [-1, 1]) out.push(['door' + (sd < 0 ? 'L' : 'R'), 'side', sd, T.cf - .15, Math.min(hl - .55, T.cf + .85)]);
    out.push(['hood', 'top', 0, T.cf + .3, hl - .15]);
    return out;
  }
  const pm = (T.cr + T.rs + T.cf - T.fs) / 2 - .1, coupe = type === 'sport' || type === 'gt';
  for (const sd of [-1, 1]) {
    const S = sd < 0 ? 'L' : 'R';
    if (coupe) out.push(['door' + S, 'side', sd, T.cr + .35, T.cf + .05]);
    else { out.push(['doorF' + S, 'side', sd, pm + .03, T.cf + .05]); out.push(['doorB' + S, 'side', sd, T.cr + .12, pm - .01]); }
  }
  out.push(['hood', 'top', 0, T.cf + .06, hl - .14]);
  if (type !== 'gelik') out.push(['trunk', 'top', 0, -hl + .14, T.cr - .04]);
  return out;
}
const holeMat = new THREE.MeshLambertMaterial({ color: 0x141414, side: THREE.DoubleSide });
const engineMat = new THREE.MeshLambertMaterial({ color: 0x3a3a3a, side: THREE.DoubleSide });
function carGeos(type) {
  if (geoCache[type]) return geoCache[type];
  const T = CARS[type], L = T.L, W = T.W;
  const g = new THREE.BoxGeometry(1, 1, 1, 10, 6, Math.ceil(L * 3.6));
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    const zz = z * L, top = topY(T, zz), yn = y + .5, bl = T.belt, yy = yn <= .6 ? Math.min(top, BOT + yn / .6 * (bl - BOT)) : (top >= bl ? bl + (yn - .6) / .4 * (top - bl) : top);
    const w = 2 * halfW(T, zz, yy, top, yn);
    const s2 = Math.abs(nx) > .5 ? 1 : Math.abs(x * 2), yd = ny > .5 ? (T.boxy ? .035 : .085) * Math.min(1, (x * 2) ** 4) : roundDrop(T, s2, yn);
    p.setXYZ(i, x * w, yy - yd, zz);
    let u, v;
    if (nx > .5) { u = 1 - (zz + L / 2) / L; v = .5 + yn * .25; }
    else if (nx < -.5) { u = (zz + L / 2) / L; v = .75 + yn * .25; }
    else if (ny > .5) { u = x + .5; v = .25 + (z + .5) * .25; }
    else if (ny < -.5) { u = .995; v = .003; }
    else if (nz > .5) { u = (x + .5) * .5; v = clamp((yy - BOT) / Math.max(.05, top - BOT), 0, 1) * .25; } // v10.4: the whole nose texture fits the real nose height (headlights were squashed into one line)
    else { u = .5 + (.5 - x) * .5; v = clamp((yy - BOT) / Math.max(.05, top - BOT), 0, 1) * .25; }
    uv.setXY(i, clamp(u, .001, .999), clamp(v, .001, .999));
  }
  g.computeVertexNormals();
  // bumpers sit flush with the nose/tail instead of sticking out
  const bw = W * .9 - .02;
  const fb = rboxGeo(bw, .2, .2, .06).clone(); fb.translate(0, .44, L / 2 - .07);
  const rbm = rboxGeo(bw, .2, .2, .06).clone(); rbm.translate(0, .44, -L / 2 + .07);
  const panels = panelLayout(T, type).map(([name, kind, side, z0, z1]) => {
    const y0 = BOT + .07;
    const piv = kind === 'side' ? [side * halfW(T, z1, T.belt, topY(T, z1), .6), (y0 + T.belt) / 2, z1] : name === 'hood' ? [0, topY(T, z0), z0] : [0, topY(T, z1), z1];
    const geo = panelGeo(T, kind, side, z0, z1, y0, kind === 'side' ? .04 : 0, piv);
    const hole = panelGeo(T, kind, side, z0 + .02, z1 - .02, y0 + .02, kind === 'side' ? .06 : 0, [0, 0, 0]);
    { const a = hole.attributes.position; for (let i = 0; i < a.count; i++) { if (kind === 'side') a.setX(i, a.getX(i) - side * .007); else a.setY(i, a.getY(i) - .007); } }
    return { name, kind, side, z0, z1, piv, geo, hole };
  });
  return geoCache[type] = { body: g, fb, rbm, panels };
}
// car paint shader: albedo alpha = paint mask, ORM: R window, G rough, B metal, A lights
function carMaterial(type, col) {
  const u = { uOrm: { value: TX('car_' + type + '_orm.webp') }, uPaint: { value: new THREE.Color(col) }, uLight: { value: 0 }, uDirt: { value: 0 }, uBroken: { value: 0 } };
  const P0 = { map: TX('car_' + type + '.webp', 1, true), color: 0xffffff };
  const m = Q.phys ? new THREE.MeshPhysicalMaterial({ ...P0, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.2 }) : Q.pbr ? new THREE.MeshStandardMaterial({ ...P0, envMapIntensity: 1.25 }) : new THREE.MeshLambertMaterial(P0);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uOrm; uniform vec3 uPaint; uniform float uLight, uDirt, uBroken;')
      .replace('#include <map_fragment>', `vec4 ct = texture2D(map, vMapUv); vec4 co = texture2D(uOrm, vMapUv);
        vec3 base = mix(ct.rgb, ct.rgb * uPaint, ct.a);
        float crack = step(.8, fract(sin(dot(floor(vMapUv * vec2(160., 80.)), vec2(12.9898, 78.233))) * 43758.5));
        base = mix(base, vec3(.55, .6, .65) * (.6 + crack * .6), co.r * uBroken * .85);
        base *= 1. - uDirt * .62 * (.35 + .65 * ct.a);
        diffuseColor.rgb *= base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(co.g, .26 + uDirt * .5, ct.a); roughnessFactor = mix(roughnessFactor, .75, co.r * uBroken);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(co.b, .45 * (1. - uDirt), ct.a); metalnessFactor *= 1. - co.r * uBroken * .8;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ct.rgb * co.a * uLight * 2.6;');
  };
  m.customProgramCacheKey = () => 'carpaint' + (Q.phys ? 'p' : Q.pbr ? 's' : 'l');
  m.userData.u = u; m.side = THREE.DoubleSide;
  return snowTop(m, type === 'plow' ? .45 : .32, .78, .96);
}
function makeCar(type, col) {
  const T = CARS[type]; col = col ?? T.col ?? pick(CAR_COLS);
  const G0 = carGeos(type);
  const g = new THREE.Group(), vis = new THREE.Group(); g.add(vis);
  const bodyMat = carMaterial(type, col);
  const bodyGeo = G0.body.clone(); const orig = bodyGeo.attributes.position.array.slice();
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.castShadow = true; body.receiveShadow = true; vis.add(body);
  const panels = G0.panels.map(pd => {
    const piv = new THREE.Group(); piv.position.set(...pd.piv); vis.add(piv);
    const geo = pd.geo.clone(); const m = new THREE.Mesh(geo, bodyMat); m.castShadow = false; m.renderOrder = 1; piv.add(m); // drawn after the body: on 16-bit depth phones the overlay used to flicker
    const hole = new THREE.Mesh(pd.hole, pd.name === 'hood' ? engineMat : holeMat); hole.visible = false; vis.add(hole);
    return { ...pd, pivot: piv, mesh: m, holeM: hole, orig: geo.attributes.position.array.slice(), hp: pd.kind === 'side' ? 70 : 60, ang: 0, loose: false, off: false, lz: (pd.z0 + pd.z1) / 2, lx: pd.side * T.W / 2 };
  });
  const bmpMat = type === 'gelik' || type === 'swat' ? chromeMat : plastic;
  const fb = new THREE.Mesh(G0.fb, bmpMat); vis.add(fb);
  const rbm = new THREE.Mesh(G0.rbm, plastic); vis.add(rbm);
  const paintSolid = Q.pbr ? new THREE.MeshStandardMaterial({ color: col, metalness: .45, roughness: .3 }) : new THREE.MeshLambertMaterial({ color: col });
  const mirrors = [];
  if (!['bus', 'dozer', 'plow'].includes(type)) for (const sd of [-1, 1]) {
    const m = new THREE.Group(); const arm = new THREE.Mesh(new THREE.BoxGeometry(.12, .05, .06), plastic); arm.position.x = sd * .06; m.add(arm);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(.08, .13, .2), paintSolid); hd.position.set(sd * .14, .04, 0); m.add(hd);
    m.position.set(sd * (T.W / 2 - .02), T.belt + .08, T.vanBody ? T.cf + .1 : T.cf - .12); vis.add(m); mirrors.push(m);
  }
  let lights = null, extra = [];
  if (type === 'police' || type === 'swat' || type === 'ambulance') {
    const z = type === 'swat' ? 1 : type === 'ambulance' ? T.cf - .5 : (T.cr + T.rs + T.cf - T.fs) / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, .12, .3), plastic); bar.position.set(0, T.roof + .07, z); vis.add(bar);
    const r = new THREE.Mesh(new THREE.BoxGeometry(.46, .14, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, .1, .15) })); r.position.set(-.3, T.roof + .13, z); vis.add(r);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.46, .14, .32), new THREE.MeshBasicMaterial({ color: new THREE.Color(.15, .4, 2.2) })); b.position.set(.3, T.roof + .13, z); vis.add(b);
    lights = [r, b]; extra.push(bar, r, b);
  }
  if (type === 'taxi') { const sg = new THREE.Mesh(new THREE.BoxGeometry(.7, .24, .3), new STD({ color: 0xffffff, emissive: 0xfff59d, emissiveIntensity: .8 })); sg.position.set(0, T.roof + .14, (T.cr + T.rs + T.cf - T.fs) / 2); vis.add(sg); extra.push(sg); }
  if (type === 'gt' || type === 'sport') { const sp = new THREE.Group(); const wng = new THREE.Mesh(new THREE.BoxGeometry(T.W - .1, .05, .42), plastic); wng.position.y = .3; sp.add(wng); for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .1), plastic); st.position.set(sd * .6, .15, 0); sp.add(st); } sp.position.set(0, T.belt, -T.L / 2 + .3); vis.add(sp); extra.push(sp); }
  if (type === 'gelik') { const sw = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .22, 16).rotateX(Math.PI / 2), plastic); sw.position.set(0, 1.2, -T.L / 2 - .12); vis.add(sw); extra.push(sw); }
  if (type === 'plow' || type === 'dozer') {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(T.W + .8, type === 'dozer' ? 1.6 : 1.1, .25), new STD({ color: type === 'dozer' ? 0x424242 : 0xff6d00 })); bl.position.set(0, type === 'dozer' ? .9 : .65, T.L / 2 + .5); bl.rotation.y = type === 'plow' ? -.35 : 0; bl.castShadow = true; vis.add(bl);
    const bec = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1, .1) })); bec.position.set(0, T.roof + .1, T.cf - .4); vis.add(bec); lights = [bec, bec];
    if (type === 'dozer') for (const sd of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(.6, .9, T.L - .4), plastic); tr.position.set(sd * (T.W / 2 - .2), .45, 0); vis.add(tr); }
  }
  if (!Q.shadow) { const bl = new THREE.Mesh(new THREE.PlaneGeometry(T.W + 1, T.L + 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); bl.position.y = .04; g.add(bl); }
  g.visible = false; scene.add(g); // v10.5: hidden until placeCar puts it in place (new cars flashed for one frame at the map centre)
  const wx = T.W / 2 - .12, wz = T.wb / 2;
  return { type, T, g, vis, body, bodyGeo, orig, bodyMat, panels, u: bodyMat.userData.u, fb, rbm, mirrors, extra, paintSolid, hl: { visible: true }, tl: { visible: true }, lights, col,
    wheelsL: [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]], wheelOff: [0, 0, 0, 0], tyrePop: [0, 0, 0, 0], spin: 0,
    x: 0, z: 0, y: 0, vy: 0, yaw: 0, vx: 0, vz: 0, w: 0, mass: T.mass, I: T.mass * (T.L * T.L + T.W * T.W) / 12, com: (T.belt + BOT) / 2,
    thr: 0, steer: 0, brake: 0, hand: false, ground: true, pitch: 0, roll: 0, hp: T.hp, driver: null, dead: false, deadT: 0, burnT: 0, dentCd: 0, lastHitBy: null, skidT: 0, glassOk: true,
    bent: [0, 0, 0, 0], pull: 0, frontDmg: 0, tumble: false, q: new THREE.Quaternion(), av: V3(), cy: 0, restT: 0, flipped: false };
}
function speedOf(c) { return Math.hypot(c.vx, c.vz); }
function fwdSpeed(c) { return c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); }

/* =================== CAR PHYSICS =================== */
const CAR_PTS = c => { const hl = c.T.L / 2, hw = c.T.W / 2; return [[-hw, hl], [hw, hl], [-hw, -hl], [hw, -hl], [0, hl + .05], [0, -hl - .05], [-hw, 0], [hw, 0], [-hw, hl * .5], [hw, hl * .5], [-hw, -hl * .5], [hw, -hl * .5]]; };
function toWorld(c, lx, lz) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw); return [c.x + lx * co + lz * s, c.z - lx * s + lz * co]; }
function toLocal(c, x, z) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return [dx * co - dz * s, dx * s + dz * co]; }
function applyImpulse(c, jx, jz, rx, rz) { c.vx += jx / c.mass; c.vz += jz / c.mass; c.w += (rz * jx - rx * jz) / c.I; }
function carPhysics(c, dt) {
  if (c.dentCd > 0) c.dentCd -= dt;
  if (c.tumble) { if (!c.flipped) tumbleStep(c, dt); else { c.y = groundY(c.x, c.z); } c.x = clamp(c.x, -LIMIT + 2, LIMIT - 2); c.z = clamp(c.z, -LIMIT + 2, LIMIT - 2); return; }
  const T = c.T, s = Math.sin(c.yaw), co = Math.cos(c.yaw);
  const wOff = c.wheelOff[0] + c.wheelOff[1] + c.wheelOff[2] + c.wheelOff[3], wPop = c.tyrePop[0] + c.tyrePop[1] + c.tyrePop[2] + c.tyrePop[3];
  const sideBad = (c.wheelOff[1] + c.wheelOff[3] + (c.tyrePop[1] + c.tyrePop[3]) * .4) - (c.wheelOff[0] + c.wheelOff[2] + (c.tyrePop[0] + c.tyrePop[2]) * .4);
  const fx = s, fz = co, rx = -co, rz = s;
  let vF = c.vx * fx + c.vz * fz, vR = c.vx * rx + c.vz * rz;
  const gnd = groundY(c.x, c.z);
  if (c.ground) {
    const wet = TOD.rain > .3 ? .8 : 1;
    let aF = 0;
    const thr = c.dead ? 0 : c.thr;
    const spdK = (c.hp < T.hp * .3 ? .55 : 1) * (1 - wOff * .2 - wPop * .08);
    if (thr > 0) aF = vF < -.5 ? T.acc * 2.2 * thr : T.acc * thr * clamp(1.15 - vF / (T.vmax * spdK), 0, 1);
    else if (thr < 0) aF = vF > .5 ? T.acc * 2.2 * thr : (vF > -9 ? T.acc * .6 * thr : 0);
    if (c.brake) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 22);
    if (c.dead) aF -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 6);
    aF -= vF * (.12 + wOff * .5 + wPop * .1) + vF * Math.abs(vF) * .0009;
    vF += aF * dt;
    const grip = T.grip * wet * (c.hand ? .22 : 1) * (c.dead ? 2 : 1) * (1 - wOff * .15 - wPop * .08);
    const dR = clamp(vR, -grip * dt, grip * dt); vR -= dR;
    const slip = Math.abs(vR);
    // yaw from steering
    const sa = c.steer * T.steer * (1 - clamp(Math.abs(vF) / 90, 0, .55));
    const tw = -vF / T.wb * Math.tan(sa) * (c.dead ? 0 : 1);
    const k = c.hand ? 2.5 : 7 * wet;
    c.w += (tw - c.w) * Math.min(1, dt * k);
    if (sideBad || c.pull) c.w += (sideBad + c.pull) * clamp(vF / 20, -1, 1) * dt * .9;
    if (wOff && Math.abs(vF) > 3 && Math.random() < dt * 25) { const i = c.wheelOff.findIndex(v => v); const [wx, wz] = toWorld(c, ...c.wheelsL[i]); sparks(wx, c.y + .1, wz, 2); if (c === P.car) setLoop('skid', .4); }
    if (c.hand && Math.abs(vF) > 6) c.w += -c.steer * dt * 2.2;
    c.vx = fx * vF + rx * vR; c.vz = fz * vF + rz * vR;
    if (slip > 21 && !c.hand && c === P.car && Math.random() < dt * (slip - 20) * .2 && T.mass < 4000) { startTumble(c, 0, 4, 0, 2, -Math.sign(vR) * slip * .45); return; }
    c.skid = (slip > 2.6 || (c.hand && Math.abs(vF) > 6) || (c.brake && Math.abs(vF) > 10) || (thr > .8 && vF < 6 && vF > -1 && T.acc > 12)) && !c.dead;
    // ground follow / launch
    const ny = gnd;
    if (ny < c.y - .25) { c.ground = false; } // drove off a ramp
    else {
      // v10.1: only a ramp may give the car upward speed; a curb step is just eased in (it used to launch cars)
      const onRamp = ramps.length && (rampY(c.x, c.z) > .05 || c.y > .3);
      if (onRamp) { c.vy = clamp((ny - c.y) / dt, -3, 30); c.y = ny; }
      else { c.vy = 0; c.y = Math.abs(ny - c.y) < .3 ? lerp(c.y, ny, Math.min(1, dt * 18)) : ny; }
    }
    c.pitch = lerp(c.pitch, clamp(-aF * .009, -.085, .085) + (c.wheelOff[0] + c.wheelOff[1] - c.wheelOff[2] - c.wheelOff[3]) * .07 + (ramps.length ? -(groundY(c.x + fx * 1.5, c.z + fz * 1.5) - groundY(c.x - fx * 1.5, c.z - fz * 1.5)) / 3 : 0), Math.min(1, dt * 8));
    c.roll = lerp(c.roll, clamp(vR * .03 + c.w * vF * .005, -.15, .15) + sideBad * .09, Math.min(1, dt * 6));
  } else {
    c.vy -= 22 * dt; c.y += c.vy * dt; c.w *= Math.pow(.6, dt); c.skid = false;
    c.pitch = lerp(c.pitch, clamp(-c.vy * .035, -.5, .5), Math.min(1, dt * 2));
    if (c.y <= gnd) {
      if (c.vy < -7) { sfx('thud', volAt(c.x, c.z)); sparks(c.x, c.y + .2, c.z, 8); damageCar(c, (-c.vy - 7) * 3, null); shakeIf(c, .3); if (c.vy < -11 && Math.random() < .4) { const i = Math.random() * 4 | 0; detachWheel(c, i); } }
      if ((c.vy < -9 && Math.abs(c.w) > 1.6) || Math.abs(c.roll) > .5) { startTumble(c, 0, 2, 0, 2, c.w * 2); return; }
      c.y = gnd; c.vy = 0; c.ground = true;
      if (c.airT > .5 && c.driver === 'player') { stuntLand(c.airT); if (c.airT > 3) ach('jump'); }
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
  const v = volAt(px, pz) * Math.min(1.2, sp / 18), T = c.T;
  // one impact = one damage event (many contact points hit in the same frame)
  if (c.hitT && GT.t - c.hitT < .2 && sp <= c.hitSp * 1.2) return; c.hitT = GT.t; c.hitSp = sp;
  if (sp > 5) { sfx(snd, v); sparks(px, c.y + .6, pz, Math.min(14, sp | 0)); }
  if (sp > 6) { damageCar(c, (sp - 5) * 2.4, c.driver === 'player' ? 'player' : null); dent(c, lx, lz, (sp - 5) * .03); shakeIf(c, Math.min(.6, sp / 35)); }
  if (sp > 9 && c.glassOk && (c.hp < T.hp * .6 || sp > 16)) breakGlass(c, v);
  if (sp > 11) detachBumper(c, lz > 0 ? 'f' : 'r', sp);
  if (sp > 6) hitPanels(c, lx, lz, (sp - 6) * 3.2);
  // bent wheels, steering pull, broken headlights, flying paint chips, radiator steam
  if (sp > 8) {
    c.wheelsL.forEach(([wx, wz], i) => { if (Math.hypot(wx - lx, wz - lz) < 1.4 && !c.wheelOff[i]) c.bent[i] = Math.min(.24, c.bent[i] + (sp - 8) * .012 * rand(.5, 1.2)); });
    c.pull = clamp(c.pull + (lx > 0 ? -1 : 1) * (sp - 8) * .02 * rand(.3, 1), -.6, .6);
    if (lz > T.L * .3) { c.frontDmg += sp - 8; if (c.frontDmg > 12) c.hl.visible = false; }
    const col = new THREE.Color(c.col);
    for (let k = 0; k < Math.min(10, (sp - 6) | 0); k++) chunk(px, c.y + rand(.4, 1), pz, rand(-3, 3) + c.vx * .3, rand(1.5, 4), rand(-3, 3) + c.vz * .3, Math.random() < .6 ? col.getHex() : 0x222222, rand(.06, .14), rand(.8, 1.6));
  }
  if (sp > 5 && Math.abs(lx) > T.W * .3) for (const m of c.mirrors) if (m.parent && Math.sign(m.position.x) === Math.sign(lx) && Math.abs(m.position.z - lz) < 2.2) detachMirror(c, m);
  if (sp > 13) { let bi = -1, bd = 1.6; c.wheelsL.forEach(([wx, wz], i) => { const d = Math.hypot(wx - lx, wz - lz); if (!c.wheelOff[i] && d < bd) { bd = d; bi = i; } }); if (bi >= 0 && Math.random() < (sp - 12) / 10) detachWheel(c, bi); }
  if (sp > 8 && c.driver === 'player') { hype(Math.min(6, sp / 4), 'crash'); if (sp > 27.5) ach('crash100'); }
  // frontal hard hit -> ejection through the windshield
  if (sp > 23 && lz > T.L * .25 && Math.abs(lx) < T.W * .45 && !c.tumble && T.mass < 4000) ejectDriver(c, sp);
}
// doors, hood, trunk: get loose (flap), then fly off
function hitPanels(c, lx, lz, dmg, R = 1.7) {
  for (const pn of c.panels) {
    if (pn.off) continue;
    const d = pn.kind === 'side' ? Math.hypot((Math.sign(lx) === pn.side ? 0 : c.T.W), lz - pn.lz) : Math.hypot(lx * .4, lz - pn.lz);
    if (d > R) continue;
    pn.hp -= dmg * (1 - d / R) * rand(.7, 1.3) * (c.armor ? .45 : 1);
    if (pn.hp < 35 && !pn.loose) { pn.loose = true; pn.ang = .15; }
    if (pn.hp <= 0) detachPanel(c, pn);
  }
}
function detachPanel(c, pn, boom = false) {
  if (pn.off) return; pn.off = true; pn.holeM.visible = true;
  const m = pn.mesh; m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); pn.pivot.remove(m);
  const out = pn.kind === 'side' ? pn.side : 0, s = Math.sin(c.yaw), co = Math.cos(c.yaw), k = boom ? 2.2 : 1;
  spawnDebris(m, wm, c.vx * .6 + (out * co) * rand(2, 4) * k + rand(-1, 1), rand(2, 5) * k, c.vz * .6 - (out * s) * rand(2, 4) * k + rand(-1, 1));
  sfx('metal', volAt(c.x, c.z));
  if (c === P.car && !boom) toast(pick(['🚪 Дверь отвалилась!', '💥 Минус деталь', '🔧 Гоша плачет']) + '', 'bad', 1200);
}
function breakGlass(c, v = 1) { if (!c.glassOk) return; c.glassOk = false; c.u.uBroken.value = 1; sfx('glass', v); glassBurst(c.x, c.y + c.T.belt + .3, c.z); }
function dent(c, lx, lz, amt) {
  if (c.dentCd > 0 || amt < .02) return; c.dentCd = .1; amt = Math.min(amt * 1.3, .5);
  const pos = c.bodyGeo.attributes.position, a = pos.array, o = c.orig;
  const iy = c.T.belt * .75, R = 1.35;
  const len = Math.hypot(lx, lz) || 1, dx = -lx / len, dz = -lz / len;
  for (let i = 0; i < a.length; i += 3) {
    const vx = a[i], vy = a[i + 1], vz = a[i + 2];
    const d = Math.hypot(vx - lx, (vy - iy) * .7, vz - lz); if (d > R) continue;
    const f = (1 - d / R) ** 2 * amt * (.8 + Math.random() * .4);
    const jt = f * .28; let nx = vx + dx * f + (Math.random() - .5) * jt, ny = vy - f * .35 + (Math.random() - .5) * jt, nz = vz + dz * f + (Math.random() - .5) * jt;
    const ox = o[i], oy = o[i + 1], oz = o[i + 2], dd = Math.hypot(nx - ox, ny - oy, nz - oz);
    if (dd > .6) { const k = .6 / dd; nx = ox + (nx - ox) * k; ny = oy + (ny - oy) * k; nz = oz + (nz - oz) * k; }
    a[i] = nx; a[i + 1] = ny; a[i + 2] = nz;
  }
  pos.needsUpdate = true; c.bodyGeo.computeVertexNormals();
  for (const pn of c.panels) { if (pn.off) continue; const ga = pn.mesh.geometry.attributes.position, b = ga.array, po = pn.orig, [px, py, pz] = pn.piv; let ch = false;
    for (let i = 0; i < b.length; i += 3) { const vx = b[i] + px, vy = b[i + 1] + py, vz = b[i + 2] + pz, d = Math.hypot(vx - lx, (vy - iy) * .7, vz - lz); if (d > R) continue; const f = (1 - d / R) ** 2 * amt; let nx = b[i] + dx * f, ny = b[i + 1] - f * .35, nz = b[i + 2] + dz * f; const dd = Math.hypot(nx - po[i], ny - po[i + 1], nz - po[i + 2]); if (dd > .6) { const k = .6 / dd; nx = po[i] + (nx - po[i]) * k; ny = po[i + 1] + (ny - po[i + 1]) * k; nz = po[i + 2] + (nz - po[i + 2]) * k; } b[i] = nx; b[i + 1] = ny; b[i + 2] = nz; ch = true; }
    if (ch) { ga.needsUpdate = true; pn.mesh.geometry.computeVertexNormals(); } }
}
function detachBumper(c, which, sp) {
  const m = which === 'f' ? c.fb : c.rbm; if (!m.parent) return;
  if (which === 'f') { c.hl.visible = false; } else c.tl.visible = false;
  m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); c.vis.remove(m);
  spawnDebris(m, wm, c.vx * .6 + rand(-2, 2), rand(2, 5), c.vz * .6 + rand(-2, 2));
  sfx('metal', volAt(c.x, c.z));
}
function detachMirror(c, m) {
  m.updateMatrixWorld(true); const wm = m.matrixWorld.clone(); m.parent.remove(m);
  spawnDebris(m, wm, c.vx * .5 + rand(-3, 3), rand(2, 4), c.vz * .5 + rand(-3, 3));
  glassBurst(c.x, c.y + c.T.belt, c.z, 5); sfx('glass', volAt(c.x, c.z) * .5);
}
const wheelGeoT = tyreGeo, wheelGeoR = rimGeo;
function detachWheel(c, i) {
  if (c.wheelOff[i]) return; c.wheelOff[i] = 1;
  const [lx, lz] = c.wheelsL[i];
  const w = new THREE.Group(); w.add(new THREE.Mesh(wheelGeoT, tyreMat)); w.add(new THREE.Mesh(wheelGeoR, [plastic, rimFaceMat, rimFaceMat]));
  c.g.updateMatrixWorld(true); const wr = c.T.wr || .37; const wm = new THREE.Matrix4().compose(_vA.set(lx, wr, lz), _cq.identity(), _sc.set(1, wr / .37, wr / .37)).premultiply(c.g.matrixWorld);
  const [ox, oz] = [Math.sign(lx) * Math.cos(c.yaw), -Math.sign(lx) * Math.sin(c.yaw)];
  spawnDebris(w, wm, c.vx * .9 + ox * rand(3, 7), rand(3, 7), c.vz * .9 + oz * rand(3, 7));
  sparks(c.x, c.y + .3, c.z, 14); sfx('metal', volAt(c.x, c.z));
  if (c === P.car) toast('🛞 Колесо отлетело!', 'bad', 1500);
}
function popTyre(c, i) { if (c.tyrePop[i] || c.wheelOff[i]) return; c.tyrePop[i] = 1; sfx('pop', volAt(c.x, c.z)); smoke(...toWorld(c, ...c.wheelsL[i]).flatMap((v, k) => k ? [v] : [v, c.y + .3]), 0xcccccc, 1.5, .8); }
function ejectDriver(c, sp) {
  breakGlass(c);
  const [fx, fz] = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const [ex, ez] = toWorld(c, 0, c.T.L / 2 + .8);
  if (c.driver === 'player') {
    if (Math.random() < .55) return; // повезло, ремень
    exitCar(false); P.x = ex; P.z = ez; P.y = c.y + c.T.belt + .4;
    if (!pointBlocked(ex, ez)) { startRagdoll(P.h, fx * sp * .75, 5 + sp * .12, fz * sp * .75, rand(-4, 4)); P.downT = 3; }
    hurtPlayer(Math.min(45, sp * 1.1)); sfx('thud', 1); shakeT = .8;
    toast('🤕 Вылетел через лобовое!', 'bad', 2200); hype(8, 'crash');
  } else if (c.dh && (c.driver === 'npc' || c.driver === 'cop') && Math.random() < .5) {
    const kind = c.dhKind === 'cop' ? 'cop' : c.dhKind === 'swat' ? 'swat' : 'ped';
    removeHuman(c.dh); c.dh = null; c.driver = null; c.ai = null; c.thr = 0; c.brake = 0;
    const p = spawnChar(kind, ex, ez); p.y = c.y + 1.2;
    hurtChar(p, sp * 2.2, 'car', c.x, c.z, fx * sp * .7, 5 + sp * .1, fz * sp * .7);
  }
}
/* ---------- 3D tumble (rollover) ---------- */
const _tq = new THREE.Quaternion(), _tv = V3(), _tr = V3(), _tup = V3();
function startTumble(c, ix, iy, iz, spinAxisLocal = 2, spin = 4) {
  if (c.tumble || c.T.mass > 5000) return;
  c.tumble = true; c.restT = 0; c.flipped = false; c.ground = false;
  c.q.setFromEuler(new THREE.Euler(c.pitch, c.yaw, c.roll, 'YXZ')); c.tumT = 0;
  _tv.set(spinAxisLocal === 2 ? 0 : 1, 0, spinAxisLocal === 2 ? 1 : 0).applyQuaternion(c.q);
  c.av.copy(_tv).multiplyScalar(spin).add(_tr.set(0, c.w, 0));
  c.vx += ix; c.vz += iz; c.vy = Math.max(c.vy, iy); c.cy = c.y;
  if (c === P.car) toast('🌀 Переворот!', 'bad', 1400);
}
function tumbleStep(c, dt) {
  const T = c.T, hw = T.W / 2, hl = T.L / 2;
  c.tumT = (c.tumT || 0) + dt;
  if (c.tumT > 4) { c.vx *= .9; c.vz *= .9; c.av.multiplyScalar(.85); if (c.tumT > 5.5) c.restT = 1; }
  c.vy -= 22 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.cy += c.vy * dt;
  const al = c.av.length(); if (al > 1e-4) { _tq.setFromAxisAngle(_tv.copy(c.av).multiplyScalar(1 / al), al * dt); c.q.premultiply(_tq); c.q.normalize(); }
  // contacts with 8 corners of the body box (centre of rotation at com)
  const gy = groundY(c.x, c.z); let hit = false;
  for (let k = 0; k < 8; k++) {
    _tr.set(k & 1 ? hw : -hw, (k & 2 ? T.roof * .92 : BOT * .5) - c.com, k & 4 ? hl : -hl).applyQuaternion(c.q);
    const py = c.cy + c.com + _tr.y, pen = gy - py; if (pen <= 0) continue;
    hit = true; c.cy += pen * .9;
    const vpy = c.vy + (c.av.z * _tr.x - c.av.x * _tr.z), vpx = c.vx + (c.av.y * _tr.z - c.av.z * _tr.y), vpz = c.vz + (c.av.x * _tr.y - c.av.y * _tr.x);
    if (vpy < 0) {
      const j = -vpy * 1.25; c.vy += j * .5;
      // torque = r x (0,j,0)
      c.av.x += -_tr.z * j * .35 / Math.max(1, T.L * .5); c.av.z += _tr.x * j * .35 / Math.max(1, T.W * .5);
      if (vpy < -4) { sfx('crash', volAt(c.x, c.z) * Math.min(1, -vpy / 10)); sparks(c.x + _tr.x, py, c.z + _tr.z, 8); damageCar(c, -vpy * 2.2, c.lastHitBy); dent(c, _tr.x * .8, _tr.z * .8, -vpy * .02); shakeIf(c, .35); if (-vpy > 7 && Math.random() < .3) breakGlass(c); }
    }
    c.vx -= vpx * Math.min(1, dt * 4); c.vz -= vpz * Math.min(1, dt * 4);
  }
  if (hit) { c.av.multiplyScalar(Math.pow(.25, dt)); c.vx *= Math.pow(.5, dt); c.vz *= Math.pow(.5, dt); }
  else c.av.multiplyScalar(Math.pow(.92, dt));
  // yaw from forward axis
  _tv.set(0, 0, 1).applyQuaternion(c.q); if (Math.abs(_tv.y) < .95) c.yaw = Math.atan2(_tv.x, _tv.z);
  c.w = c.av.y; c.y = c.cy;
  carVsWorld(c);
  if ((hit && Math.hypot(c.vx, c.vy, c.vz) < 1.6 && al < 1.4) || c.tumT > 5.5) {
    c.restT += dt;
    if (c.restT > .5) {
      _tup.set(0, 1, 0).applyQuaternion(c.q);
      if (_tup.y > .55) { c.tumble = false; c.flipped = false; c.pitch = c.roll = 0; c.y = gy; c.vy = 0; c.ground = true; c.av.set(0, 0, 0); c.w = 0; }
      else { c.flipped = true; c.vx = c.vz = c.vy = 0; c.av.set(0, 0, 0); c.w = 0; if (c.dh && c.driver !== 'player') exitDriver(c, false); }
    }
  } else c.restT = 0;
}
function unflipCar(c) {
  if (!c.flipped) return;
  c.flipped = false; c.tumble = false; c.pitch = c.roll = 0; c.vy = 4; c.y = groundY(c.x, c.z) + .3; c.ground = false; c.w = 0;
  sfx('thud', volAt(c.x, c.z)); smoke(c.x, c.y + .4, c.z, 0xbbbbbb, 3, 1);
}
function carVsCar(a, b) {
  if ((a.tumble && !a.flipped) || (b.tumble && !b.flipped)) { // v10.5: a tumbling car still bumps hard (it used to slide through)
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3, R = (Math.min(a.T.L, a.T.W * 1.6) + Math.min(b.T.L, b.T.W * 1.6)) / 2;
    if (d < R && Math.abs(a.y - b.y) < 2.4) { const nx = dx / d, nz = dz / d, pen = R - d, ma = a.T.mass, mb = b.T.mass, ka = mb / (ma + mb), kb = ma / (ma + mb);
      a.x -= nx * pen * ka; a.z -= nz * pen * ka; b.x += nx * pen * kb; b.z += nz * pen * kb;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const j = -1.3 * rv; a.vx -= nx * j * ka; a.vz -= nz * j * ka; b.vx += nx * j * kb; b.vz += nz * j * kb; if (-rv > 6) { sfx('crash', volAt(a.x, a.z) * Math.min(1, -rv / 20)); damageCar(a, -rv * 1.5 * ka); damageCar(b, -rv * 1.5 * kb); } } }
    return; }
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
        if (sp > 19 && nlx !== 0 && B.mass < A.mass * 1.6 && (A.driver === 'player' || B.driver === 'player' || A.ai?.mode === 'chase') && Math.random() < (sp - 18) / 16) startTumble(B, -nx * 2, 3 + sp * .12, -nz * 2, 2, -nlx * sp * .32);
        if (sp > 4) { const pl = A.driver === 'player' || B.driver === 'player'; if (pl) { A.lastHitBy = B.lastHitBy = 'player'; const other = A.driver === 'player' ? B : A; carRammed(other, sp); } }
        if (A.ai && A.ai.mode === 'lane') A.ai.bumped = 1.5; if (B.ai && B.ai.mode === 'lane') B.ai.bumped = 1.5;
      }
      return;
    }
  }
}
function damageCar(c, d, by) {
  if (c.dead || d <= 0) return; if (c.driver === 'racer') d *= .25; if (c.armor) d *= .7; c.hp -= d;
  if (by === 'player') c.lastHitBy = 'player';
  const k = clamp(c.hp / c.T.hp, 0, 1); c.u.uDirt.value = Math.max(c.u.uDirt.value, (1 - k) * .75);
  if (c.hp <= 0 && !c.burnT) { c.burnT = 5; if (c.driver === 'player') toast('🔥 Тачка горит! <b>Вылезай!</b>', 'bad'); }
}
function explodeCar(c) {
  c.dead = true; c.deadT = 0; c.burnT = 0;
  c.u.uPaint.value.setHex(0x1a1816); c.u.uDirt.value = 1; c.u.uBroken.value = 1; c.u.uLight.value = 0; c.glassOk = false; c.vis.traverse(m => { if (m.isMesh && m !== c.body) m.material = burntMat; });
  if (c.lights) c.lights.forEach(l => l.visible = false);
  sfx('boom', volAt(c.x, c.z) + .25);
  explosion(c.x, c.y + 1, c.z, 9, c.lastHitBy, c);
  c.vy = 7; c.ground = false; c.w += rand(-2, 2);
  if (Math.random() < .6) startTumble(c, rand(-2, 2), 8, rand(-2, 2), Math.random() < .5 ? 0 : 2, rand(-5, 5));
  for (let i = 0; i < 4; i++) if (Math.random() < .35) detachWheel(c, i);
  for (const pn of c.panels) if (Math.random() < .7) detachPanel(c, pn, true); else { pn.loose = true; pn.ang = .5; }
  if (P.car === c) { exitCar(true); }
}
function explosion(x, y, z, R, by, src) {
  hitCritter(x, z, R, 200);
  for (let i = 0; i < 26; i++) fireP.emit(x + rand(-1, 1), y + rand(-.5, 1.5), z + rand(-1, 1), rand(-7, 7), rand(2, 9), rand(-7, 7), pick([0xff6f00, 0xffd54a, 0xff3d00]), rand(3, 6), rand(.4, .9), 1, 1);
  for (let i = 0; i < 14; i++) smoke(x, y + 1, z, 0x333333, rand(4, 7), rand(2, 3.5));
  debris(x, y, z, 0x2a2a2a, 10, 8);
  scorchD.add(x, groundY(x, z) + .03, z, 0, 1, 0, R * .8);
  flashLight.position.set(x, y + 2, z); flashLight.intensity = 260; shakeT = Math.max(shakeT, clamp(1 - Math.hypot(P.x - x, P.z - z) / 40, 0, .9));
  for (const ch of chars) if (!ch.dead || (ch.h.rd && ch.h.rd.on)) { const d = Math.hypot(ch.x - x, ch.z - z); if (d < R) { const k = 1 - d / R, a = Math.atan2(ch.x - x, ch.z - z); hurtChar(ch, 130 * k, 'boom', x, z, Math.sin(a) * 14 * k, 9 * k, Math.cos(a) * 14 * k); } }
  const dp = Math.hypot(P.x - x, P.z - z);
  if (!P.car && dp < R) { const k = 1 - dp / R, a = Math.atan2(P.x - x, P.z - z); hurtPlayer(85 * k); knockPlayer(Math.sin(a) * 13 * k, 8 * k, Math.cos(a) * 13 * k); }
  for (const o of cars) if (o !== src) { const d = Math.hypot(o.x - x, o.z - z); if (d < R + 1) { const k = 1 - d / (R + 1), a = Math.atan2(o.x - x, o.z - z); o.vx += Math.sin(a) * 12 * k; o.vz += Math.cos(a) * 12 * k; o.vy = 5 * k; o.ground = false; o.w += rand(-2, 2) * k; damageCar(o, 70 * k, by); if (k > .45) startTumble(o, 0, 6 * k, 0, Math.abs(Math.cos(a - o.yaw)) > .7 ? 0 : 2, (Math.random() < .5 ? -1 : 1) * 6 * k); } }
  propsExplosion(x, z, R);
  if (by === 'player') { addCrime('explosion', x, z); hype(10, 'boom'); }
}
const flashLight = new THREE.PointLight(0xffa040, 0, 40, 1.5); scene.add(flashLight);

/* ---------- per-frame visual update ---------- */
const _cq = new THREE.Quaternion(), _ce = new THREE.Euler(), _we = new THREE.Euler(0, 0, 0, 'YXZ');
let wheelI = 0;
const LOD_D = isMobile ? 34 : 48;
function placeCar(c, dt) {
  const md = Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z), near = c.g.visible ? md < 240 : md < 230;
  c.g.visible = near;
  // LOD: far cars draw only the body (panels are an exact overlay of it), no small parts, no shadow
  const det = c.det ? md < LOD_D + 5 : md < LOD_D; // hysteresis: no toggling every frame at the border
  if (c.det !== det) { c.det = det; for (const pn of c.panels) pn.pivot.visible = det; for (const m of c.mirrors) if (m.parent === c.vis) m.visible = det; if (c.fb.parent === c.vis) c.fb.visible = det; if (c.rbm.parent === c.vis) c.rbm.visible = det; }
  const sh = md < (isMobile ? 50 : 80); if (c.body.castShadow !== sh) c.body.castShadow = sh;
  if (c.tumble) { c.g.position.set(c.x, c.y + c.com, c.z); c.g.quaternion.copy(c.q); c.vis.position.y = -c.com; c.vis.rotation.set(0, 0, 0); }
  else { c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.yaw, 0); c.vis.position.y = 0; c.vis.rotation.set(c.pitch, 0, c.roll); }
  if (c.lights && !c.dead) { const on = Math.floor(GT.t * 6) % 2; c.lights[0].visible = !!on; c.lights[1].visible = !on; }
  const vF = fwdSpeed(c); c.spin += vF * dt / (c.T.wr || .37);
  if (!near) return;
  if (c.frontDmg > 20 && !c.dead && Math.random() < dt * 6) { const [sx, sz] = toWorld(c, rand(-.4, .4), c.T.L / 2 - .5); smoke(sx, c.y + c.T.belt, sz, 0xf5f5f5, 1.1, .9); }
  for (const pn of c.panels) if (pn.loose && !pn.off) {
    const flap = Math.min(1, speedOf(c) / 12) * Math.sin(GT.t * 9 + pn.lz) * .18, tgt = clamp(.22 + (1 - pn.hp / 35) * .5, .2, .8) + flap;
    pn.ang += (tgt - pn.ang) * Math.min(1, dt * 6);
    if (pn.kind === 'side') pn.pivot.rotation.y = -pn.side * pn.ang; else pn.pivot.rotation.x = (pn.name === 'hood' ? -1 : 1) * pn.ang * .7;
    if (speedOf(c) > 22 && Math.random() < dt * .25) detachPanel(c, pn);
  }
  if (!c.dead) c.u.uLight.value = (c.driver || c.type === 'plow' ? .25 + TOD.night * .9 : TOD.night * .15) * (c.hl.visible ? 1 : .12) + (c.brake && c.driver ? .4 : 0);
  c.g.updateMatrixWorld(true); // fresh parent matrix: wheels must not lag one frame behind the body
  for (let i = 0; i < 4 && wheelI < WHEEL_CAP; i++) {
    if (c.wheelOff[i]) continue;
    const [lx, lz] = c.wheelsL[i];
    const bend = c.bent ? c.bent[i] : 0; _we.set(c.spin, (i < 2 ? -c.steer * c.T.steer : 0) + bend * Math.sin(c.spin) * .6, bend * Math.cos(c.spin), 'YXZ'); _cq.setFromEuler(_we);
    const sq = c.tyrePop[i] ? .78 : 1, wr = c.T.wr || .37, ws = wr / .37;
    _m4.compose(_vA.set(lx, wr * sq, lz), _cq, _sc.set(ws > 1.2 ? 1.25 : 1, sq * ws, sq * ws)); _m4.premultiply(c.tumble ? c.vis.matrixWorld : c.g.matrixWorld);
    tireMesh.setMatrixAt(wheelI, _m4); rimMesh.setMatrixAt(wheelI, _m4); rimMesh.setColorAt(wheelI, _rimC.setHex(c.rimCol || 0xffffff)); wheelI++;
  }
}
function flushWheels() { tireMesh.count = rimMesh.count = wheelI; tireMesh.instanceMatrix.needsUpdate = rimMesh.instanceMatrix.needsUpdate = true; if (rimMesh.instanceColor) rimMesh.instanceColor.needsUpdate = true; }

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
    propMeshes[t] = T.parts.map(([geo, mat]) => { if (mat !== lampHeadMat) snowTop(mat, .9); const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = true; m.receiveShadow = true; city.add(m); return m; });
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
const LG_N = 1100;
const lgPos = new Float32Array(LG_N * 3), lgCol = new Float32Array(LG_N * 3), lgSz = new Float32Array(LG_N), lgA = new Float32Array(LG_N);
const lgPts = spriteMesh(LG_N, lgPos, lgCol, lgA, lgSz, glowTex, true); lgPts.material.uniforms.scale = fireP.pts.material.uniforms.scale; lgPts.renderOrder = 6; scene.add(lgPts); const lgGeo = lgPts.geometry;
let lgI = 0;
function lg(x, y, z, hex, size, a = 1) { if (lgI >= LG_N) return; const i = lgI++; lgPos[i * 3] = x; lgPos[i * 3 + 1] = y; lgPos[i * 3 + 2] = z; _c1.setHex(hex); lgCol[i * 3] = _c1.r; lgCol[i * 3 + 1] = _c1.g; lgCol[i * 3 + 2] = _c1.b; lgSz[i] = size; lgA[i] = a; }
function flushGlow() { for (let i = lgI; i < LG_N; i++) { lgA[i] = 0; lgPos[i * 3 + 1] = -999; } lgGeo.attributes.ipos.needsUpdate = lgGeo.attributes.icol.needsUpdate = lgGeo.attributes.isz.needsUpdate = lgGeo.attributes.ial.needsUpdate = true; lgI = 0; }
const _ld = V3();
// v10.6: light lying on the snow — headlight beams, red tail glow, lamp pools (one instanced draw call)
const GP_N = 420, gpPos = new Float32Array(GP_N * 4), gpCol = new Float32Array(GP_N * 4); let gpI = 0;
const beamTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const v = j / 127, u = (i - 31.5) / 31.5, w = .18 + v * .82, a = Math.max(0, 1 - Math.abs(u) / w) ** 1.6 * Math.min(1, v * 6) * (1 - v) ** 1.3 * 1.7; im.data.set([255, 255, 255, Math.min(255, a * 255)], (j * 64 + i) * 4); }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; })();
const gpMesh = (() => {
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = 0;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 0, 1, -.5, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(gpPos, 4)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(gpCol, 4));
  const m = new THREE.ShaderMaterial({ uniforms: { beam: { value: beamTex }, glow: { value: glowTex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 ip, ic; varying vec4 vC; varying vec2 vUv; varying float vK; void main(){ float L = abs(ic.a), W = fract(ip.w) * 40., kind = step(0., ic.a); float yaw = floor(ip.w) / 100.; vec2 p = vec2(position.x * W, (kind > .5 ? position.z : position.z - .5) * L); float s = sin(yaw), c = cos(yaw); vec3 wp = vec3(ip.x + p.x * c + p.y * s, ip.y, ip.z - p.x * s + p.y * c); vC = vec4(ic.rgb, 1.); vK = kind; vUv = vec2(position.x + .5, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }',
    fragmentShader: 'uniform sampler2D beam, glow; varying vec4 vC; varying vec2 vUv; varying float vK; void main(){ float a = vK > .5 ? texture2D(beam, vUv).a : texture2D(glow, vUv).a; gl_FragColor = vec4(clamp(vC.rgb * a, 0., 2.), a); }' });
  const ms = new THREE.Mesh(g, m); ms.frustumCulled = false; ms.renderOrder = 2; scene.add(ms); return ms; })();
// kind: beam (starts at x,z and runs along yaw) or pool (centred); width up to 40, intensity folded into colour
function gpool(x, y, z, yaw, len, wid, hex, k, beam) {
  if (gpI >= GP_N || k < .01) return; const o = gpI++ * 4; _gpc.setHex(hex);
  const yw = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  gpPos[o] = x; gpPos[o + 1] = y; gpPos[o + 2] = z; gpPos[o + 3] = Math.floor(yw * 100) + Math.min(.999, wid / 40);
  gpCol[o] = _gpc.r * k; gpCol[o + 1] = _gpc.g * k; gpCol[o + 2] = _gpc.b * k; gpCol[o + 3] = beam ? len : -len;
}
const _gpc = new THREE.Color();
function flushPools() { const g = gpMesh.geometry; g.instanceCount = gpI; g.attributes.ip.needsUpdate = g.attributes.ic.needsUpdate = true; gpI = 0; }
function collectGlows() {
  const n = TOD.night, cx = camera.position.x, cz = camera.position.z;
  if (n > .05 && !P.inside) {
    const gk = Q.post ? 1 : .8;
    for (const p of props) { if (p.t !== 'lamp' || p.broken) continue; if (Math.abs(p.x - cx) + Math.abs(p.z - cz) > 110) continue; _ld.set(0, 5.18, 1.1).applyQuaternion(p.q); gpool(p.x + _ld.x, groundY(p.x + _ld.x, p.z + _ld.z) + .05, p.z + _ld.z, 0, 11, 11, 0xffc46b, n * .55 * gk, false); }
    for (const c of cars) {
      if (!c.g.visible || c.dead || c.tumble || Math.abs(c.x - cx) + Math.abs(c.z - cz) > 120) continue; const T = c.T, gy = c.y + .06;
      if (c.hl.visible) for (const sd of [-1, 1]) { const [hx, hz] = toWorld(c, sd * (T.W / 2 - .35), T.L / 2 + .2); gpool(hx, gy, hz, c.yaw + sd * .06, 17, 7, 0xfff1d0, n * .95 * gk, true); }
      if (c.tl.visible) { const [tx, tz] = toWorld(c, 0, -T.L / 2 - .9); gpool(tx, gy, tz, c.yaw, 3.2, T.W + 1.6, 0xff1a10, n * (c.brake || c.thr < 0 ? .75 : .38) * gk, false); }
    }
  }
  flushPools();
  if (n > .05) for (const p of props) { if (p.t !== 'lamp' || p.broken) continue; if (Math.abs(p.x - cx) + Math.abs(p.z - cz) > 140) continue; _ld.set(0, 5.18, 1.1).applyQuaternion(p.q); lg(p.x + _ld.x, p.y + _ld.y, p.z + _ld.z, 0xffd27a, 3.2, n * .9); }
  for (const c of cars) {
    if (!c.g.visible || c.dead || c.tumble) continue; const T = c.T, s = Math.sin(c.yaw), co = Math.cos(c.yaw);
    for (const sd of [-1, 1]) {
      const x = sd * (T.W / 2 - .32);
      if (c.hl.visible && (n > .1 || c.driver === 'cop')) { const [hx, hz] = toWorld(c, x, T.L / 2 + .1); lg(hx, c.y + T.belt - T.hood - .23, hz, 0xfff6d5, 1.1, .3 + n * .6); }
      if (c.tl.visible) { const [tx, tz] = toWorld(c, x, -T.L / 2 - .1); lg(tx, c.y + T.belt - .26, tz, 0xff2020, (c.brake || c.thr < 0 ? .45 + n * .6 : .3 + n * .4), .12 + n * .6 + (c.brake ? .25 + n * .25 : 0)); }
    }
    if (c.lights && (c.driver || c.type === 'plow')) { const on = Math.floor(GT.t * 6) % 2; const pl = c.type === 'plow' || c.type === 'dozer'; const [lx2, lz2] = toWorld(c, pl ? 0 : on ? -.3 : .3, c.lights[0].position.z); lg(lx2, c.y + T.roof + .2, lz2, pl ? 0xffa000 : on ? 0xff1744 : 0x2979ff, pl ? (on ? 3 : 1.5) : 3.5, .9); }
  }
}

/* =================== STATE =================== */
const WEAPONS = {
  fist: { name: 'Кулаки', icon: '👊', dmg: 22, range: 1.9, rate: .38, melee: true },
  bat: { name: 'Бита', icon: '🏏', dmg: 45, range: 2.3, rate: .6, melee: true, price: 300 },
  pistol: { name: 'Пистолет', icon: '🔫', dmg: 34, range: 45, rate: .3, snd: 'pistol', price: 500, ammoPrice: 100, ammoPack: 36 },
  uzi: { name: 'Узи', icon: '💥', dmg: 17, range: 38, rate: .085, snd: 'smg', price: 2500, ammoPrice: 300, ammoPack: 120 },
  shotgun: { name: 'Дробовик', icon: '🧨', dmg: 20, pellets: 7, range: 22, rate: .85, snd: 'shotgun', price: 4000, ammoPrice: 250, ammoPack: 24 },
  snowball: { name: 'Снежки', icon: '❄️', dmg: 0, range: 30, rate: .55, throw: true },
  rpg: { name: 'РПГ', icon: '🚀', dmg: 200, range: 80, rate: 1.4, snd: 'rpg', price: 9000, ammoPrice: 900, ammoPack: 4, rocket: true },
  knife: { name: 'Нож', icon: '🔪', dmg: 40, range: 1.9, rate: .4, melee: true, price: 150 },
  revolver: { name: 'Наган', icon: '🤠', dmg: 72, range: 50, rate: .75, snd: 'revolver', price: 1800, ammoPrice: 150, ammoPack: 24 },
  ak: { name: 'Калаш', icon: '🪖', dmg: 26, range: 55, rate: .1, snd: 'ak', price: 7000, ammoPrice: 450, ammoPack: 150 },
  sniper: { name: 'Снайперка', icon: '🎯', dmg: 160, range: 140, rate: 1.5, snd: 'sniper', price: 9500, ammoPrice: 600, ammoPack: 20 },
  grenade: { name: 'Граната', icon: '💣', dmg: 0, range: 30, rate: 1, throw: true, proj: 'grenade', price: 1500, ammoPrice: 400, ammoPack: 5 },
  molotov: { name: 'Коктейль Молотова', icon: '🍾', dmg: 0, range: 26, rate: 1, throw: true, proj: 'molotov', price: 1000, ammoPrice: 300, ammoPack: 5 },
};
const OUTFITS = [
  { id: 'gucci', name: 'Классика (чёрная)', shirt: 0x1c1c24, pants: 0x1c1c24, stripes: 0xff7043, price: 0 },
  { id: 'white', name: 'Белый костюм', shirt: 0xf5f5f5, pants: 0xf5f5f5, stripes: 0xd4af37, price: 300 },
  { id: 'red', name: 'Красный адидас', shirt: 0xc62828, pants: 0x111111, stripes: 0xffffff, price: 300 },
  { id: 'gold', name: 'Золотой на стрим', shirt: 0xd4af37, pants: 0x3e2723, stripes: 0x111111, price: 1500 },
  { id: 'pink', name: 'Розовый «для Ники»', shirt: 0xf48fb1, pants: 0xf48fb1, stripes: 0xffffff, price: 700 },
  { id: 'camo', name: 'Камуфляж', shirt: 0x556b2f, pants: 0x4b5320, stripes: 0x222222, price: 900 },
];
const DEF_SAVE = { money: 300, hp: 100, armor: 0, weapons: { fist: 1 }, ammo: { pistol: 0, uzi: 0, shotgun: 0, rpg: 0, revolver: 0, ak: 0, sniper: 0, grenade: 0, molotov: 0 }, cur: 'fist', story: 0, cars: [], outfit: 'gucci', stash: {}, day: 0, wanted: 0, energy: 0, tod: 10 / 24, subs: 1200, stats: { kills: 0, crashes: 0, donates: 0, taxi: 0 } };
let S = JSON.parse(JSON.stringify(DEF_SAVE));
try { const s = JSON.parse(localStorage.getItem('gm2save') || 'null'); if (s) { S = Object.assign(S, s); S.ammo = Object.assign({ pistol: 0, uzi: 0, shotgun: 0, rpg: 0, revolver: 0, ak: 0, sniper: 0, grenade: 0, molotov: 0 }, s.ammo); S.stats = Object.assign(DEF_SAVE.stats, s.stats || {}); } S.wanted = 0; S.cars = [...new Set(S.cars)]; } catch (e) { }
TOD.t = S.tod || TOD.t;
function save() { S.tod = TOD.t; try { localStorage.setItem('gm2save', JSON.stringify(S)); } catch (e) { } }

/* =================== PLAYER =================== */
const P = { getupT: 0, x: 0, z: 0, y: 0, vy: 0, yaw: 0, speed: 0, car: null, inside: null, dead: false, kind: 'player', aimT: 0, fireCd: 0, downT: 0, h: null, air: false };
function buildPlayerModel() {
  const o = OUTFITS.find(o => o.id === S.outfit) || OUTFITS[0];
  if (P.h) removeHuman(P.h);
  P.h = makeHuman({ skin: 0xe8bf98, hair: 0x15110e, hairStyle: 'quiff', face: 8, chain: true, shirt: o.shirt, pants: o.pants, stripes: o.stripes, shoe: 0xf5f5f5 }); // v10.4: Mellstroy — black quiff, beard, gold chain
  P.h.root.position.set(P.x, P.y, P.z);
  humans.splice(humans.indexOf(P.h), 1); humans.unshift(P.h); // drawn first: never dropped when the instance buffers fill up
}
function knockPlayer(vx, vy, vz) {
  if (P.car || P.inside || P.dead) return;
  startRagdoll(P.h, vx, vy, vz, rand(-2, 2)); P.downT = 2.4; sfx('thud', .8);
}

/* =================== INPUT =================== */
const input = { mx: 0, mz: 0, fire: false, jump: false, act: false, keys: {}, gas: false, brk: false, sl: false, sr: false, nitro: false, hand: false };
const SET = Object.assign({ carCtrl: isMobile ? 'buttons' : 'joy', sens: 1, vol: .8 }, JSON.parse(localStorage.getItem('gm2set') || '{}'));
function saveSet() { localStorage.setItem('gm2set', JSON.stringify(SET)); document.body.classList.toggle('joycar', SET.carCtrl !== 'buttons'); if (master) master.gain.value = .7 * SET.vol; }
document.body.classList.toggle('joycar', SET.carCtrl !== 'buttons');
if (!isMobile) { document.body.classList.add('pc', 'unlocked'); document.addEventListener('pointerlockchange', () => document.body.classList.toggle('unlocked', !document.pointerLockElement)); }
let camYaw = Math.PI, camPitch = .26, camDragT = 0, camDist = 0;
const joyEl = $('#joy'), joyKnob = joyEl.firstElementChild;
let joyId = null, joyO = { x: 0, y: 0 }, lookId = null, lookLast = null;
const isBtn = e => e.target.closest && e.target.closest('.btn,#menu,#call,.scr');
addEventListener('pointerdown', e => {
  if (isBtn(e) || !playing) return;
  if (e.pointerType === 'mouse') { if (!document.pointerLockElement && !TEST) canvas.requestPointerLock?.(); else if (document.pointerLockElement) { if (e.button === 2) input.aim = true; else input.fire = true; } return; }
  if (e.clientX < innerWidth * .45 && (joyId === null || performance.now() - joyMoved > 400) && !(P.car && SET.carCtrl === "buttons")) {
    joyId = e.pointerId; joyO = { x: e.clientX, y: e.clientY }; joyMoved = performance.now();
    joyEl.style.display = 'block'; joyEl.style.left = (e.clientX - 60) + 'px'; joyEl.style.top = (e.clientY - 60) + 'px';
  } else { lookId = e.pointerId; lookLast = { x: e.clientX, y: e.clientY }; lookSeen = performance.now(); } // v10.3: a new finger always takes over the look (a lost 'up' used to freeze the camera)
});
let lookSeen = 0, joyMoved = 0;
const resetTouch = () => { if (joyId !== null) { joyId = null; input.mx = input.mz = 0; joyEl.style.display = 'none'; joyKnob.style.transform = ''; } lookId = null; };
addEventListener('touchend', e => { if (!e.touches.length) resetTouch(); }, { passive: true });
addEventListener('touchcancel', e => { if (!e.touches.length) resetTouch(); }, { passive: true });
addEventListener('blur', resetTouch); document.addEventListener('visibilitychange', resetTouch);
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && document.pointerLockElement) { const k = (SET.sens || 1) * (P.aimT > 0 ? .6 : 1); camYaw -= e.movementX * .0036 * k; camPitch = clamp(camPitch + e.movementY * .0026 * k, -.35, 1.1); camDragT = 1.5; return; }
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const d = Math.hypot(dx, dy), m = 50;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    input.mx = dx / m; input.mz = dy / m; joyKnob.style.transform = `translate(${dx}px,${dy}px)`; joyMoved = performance.now();
  } else if (e.pointerId === lookId) {
    camYaw -= (e.clientX - lookLast.x) * .0075 * SET.sens; camPitch = clamp(camPitch + (e.clientY - lookLast.y) * .005 * SET.sens, -.35, 1.1);
    lookLast = { x: e.clientX, y: e.clientY }; camDragT = 1.5; lookSeen = performance.now();
  }
});
const endPtr = e => {
  if (e.pointerType === 'mouse') { if (e.button === 2) input.aim = false; else input.fire = false; }
  if (e.pointerId === joyId) { joyId = null; input.mx = input.mz = 0; joyEl.style.display = 'none'; joyKnob.style.transform = ''; }
  if (e.pointerId === lookId) lookId = null;
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
function holdBtn(id, on, off) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); on(); }); const f = () => { b.classList.remove('on'); off && off(); }; b.addEventListener('pointerup', f); b.addEventListener('pointerleave', f); b.addEventListener('pointercancel', f); }
let hornT = 0;
holdBtn('#bFire', () => input.fire = true, () => input.fire = false);
holdBtn('#bJump', () => input.jump = true);
holdBtn('#bGas', () => input.gas = true, () => input.gas = false);
holdBtn('#bBrake', () => input.brk = true, () => input.brk = false);
holdBtn('#bLeft', () => input.sl = true, () => input.sl = false);
holdBtn('#bRight', () => input.sr = true, () => input.sr = false);
holdBtn('#bNitro', () => input.nitro = true, () => input.nitro = false);
holdBtn('#bHand', () => input.hand = true, () => input.hand = false);
holdBtn('#bAct', () => input.act = true);
holdBtn('#bWep', () => openWheel());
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
  if (e.code === 'Escape' || e.code === 'KeyP') { if (typeof bigEl !== 'undefined' && bigEl.style.display === 'flex') closeBigMap(); else if (pzEl.style.display === 'block') closePause(); else openPause(); }
  if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); if (bigEl.style.display === 'flex') closeBigMap(); else openBigMap(); }
  if (e.code === 'KeyG' && !P.car && !P.inside && !P.dead && P.downT <= 0) { knockPlayer(Math.sin(P.yaw) * 3, 2, Math.cos(P.yaw) * 3); } // ragdoll on demand
  if (/^Digit[1-9]$/.test(e.code)) { const own = Object.keys(WEAPONS).filter(w => S.weapons[w]); const w = own[+e.code.slice(5) - 1]; if (w) { S.cur = w; sfx('click'); updHud(); } }
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (playing && document.pointerLockElement) cycleWeapon(e.deltaY < 0 ? -1 : 1); }, { passive: true });
addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'KeyJ') input.fire = false; });
function readMove() {
  let mx = input.mx, mz = input.mz; const k = input.keys;
  if (k.KeyW || k.ArrowUp) mz = -1; if (k.KeyS || k.ArrowDown) mz = 1; if (k.KeyA || k.ArrowLeft) mx = -1; if (k.KeyD || k.ArrowRight) mx = 1;
  return { mx, mz };
}
function cycleWeapon(dir = 1) {
  const own = Object.keys(WEAPONS).filter(w => S.weapons[w]);
  S.cur = own[(own.indexOf(S.cur) + dir + own.length) % own.length]; sfx('click'); updHud();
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
  const sprint = input.keys.ShiftLeft || input.keys.ShiftRight || input.sprint;
  const kb = input.keys.KeyW || input.keys.KeyA || input.keys.KeyS || input.keys.KeyD || input.keys.ArrowUp || input.keys.ArrowDown || input.keys.ArrowLeft || input.keys.ArrowRight;
  let sp = (S.energy > 0 ? 9.8 : 7.4) * mag; if (mag < .55) sp = mag * 3.2;
  if (kb && !sprint) sp = Math.min(sp, 4.6); // PC: walk/jog by default, Shift = run
  if (sprint && mag > .3) sp = (S.energy > 0 ? 11 : 9) * mag;
  if (P.getupT > 0) { P.getupT -= dt; sp = 0; if (P.getupT <= 0) h.anim.mode = 'idle'; }
  if (P.drunkT > 0) { P.drunkT -= dt; sp *= .8; }
  if (CS.on && !P.auto) sp = 0; // v10.5: no walking away from a cutscene (the camera stayed behind)
  if (P.auto) { // v10: scripted walk (doors, GTA-SA style): controls are ignored meanwhile
    const A2 = P.auto, dx = A2.x - P.x, dz = A2.z - P.z, dd = Math.hypot(dx, dz); A2.t -= dt; input.fire = false; P.jumpBuf = 0; input.jump = false;
    sp = dd > .12 ? Math.min(A2.sp, dd / Math.max(dt, .001)) : 0;
    if (sp > .1) { const a = Math.atan2(dx, dz); P.x += Math.sin(a) * sp * dt; P.z += Math.cos(a) * sp * dt; P.yaw += angDiff(P.yaw, a) * Math.min(1, dt * 10); }
    if (A2.cam != null) camYaw += angDiff(camYaw, A2.cam) * Math.min(1, dt * 4);
    if (A2.t <= 0) { P.auto = null; if (A2.done) A2.done(); }
  } else if (sp > .1) {
    const a = camYaw - Math.atan2(mx, -mz) + (P.drunkT > 0 ? Math.sin(GT.t * 1.4) * .55 : 0);
    P.x += Math.sin(a) * sp * dt; P.z += Math.cos(a) * sp * dt;
    if (P.aimT <= 0) P.yaw += angDiff(P.yaw, a) * Math.min(1, dt * 12);
  }
  if (input.aim && !P.car) { P.aimT = Math.max(P.aimT, .2); P.yaw = camYaw; }
  P.speed = sp;
  const gy = P.inside ? 0 : groundY(P.x, P.z);
  if (input.jump) { P.jumpBuf = .22; input.jump = false; }
  P.jumpBuf = (P.jumpBuf || 0) - dt; P.coyote = P.air ? (P.coyote || 0) - dt : .12;
  if (P.jumpBuf > 0 && (!P.air || P.coyote > 0) && !(P.getupT > 0) && P.vy <= .5) { P.vy = 7.5; P.air = true; P.coyote = 0; P.jumpBuf = 0; sfx('jump', .5); }
  P.vy -= 22 * dt; P.y += P.vy * dt;
  if (P.y <= gy) { if (P.air && P.vy < -14) { hurtPlayer((-P.vy - 14) * 4); if (P.vy < -16) knockPlayer(Math.sin(P.yaw) * 2, 1, Math.cos(P.yaw) * 2); } P.y = gy; P.vy = 0; P.air = false; }
  else if (P.y > gy + .35 && !P.air) P.air = true;
  if (!P.air && P.y > gy) P.y = gy;
  collideCircle(P, .38, P.y + .5);
  for (const c of cars) { if (Math.abs(c.y - P.y) > 1.8) continue; const [lx, lz] = toLocal(c, P.x, P.z); const hw = c.T.W / 2 + .38, hl = c.T.L / 2 + .38; if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
    { const rx = P.x - c.x, rz = P.z - c.z, vpx = c.vx + c.w * rz, vpz = c.vz - c.w * rx, csp = Math.hypot(vpx, vpz);
      if (csp > 4.5 && !c.dead) { hurtPlayer(csp * (csp > 12 ? 3.2 : 1.6)); knockPlayer(vpx * 1.1, 2.5 + csp * .22, vpz * 1.1); c.vx *= .9; c.vz *= .9; sfx('thud', 1); shakeT = .4; if (c.driver === 'npc' && c.dh) bubble(c, pick(['Ой! Мелстрой!', 'Куда прёшь?!', 'Я не видел!']), 1.6); return; } } if (hw - Math.abs(lx) < hl - Math.abs(lz)) { const [wx, wz] = toWorld(c, Math.sign(lx) * hw, lz); P.x = wx; P.z = wz; } else { const [wx, wz] = toWorld(c, lx, Math.sign(lz) * hl); P.x = wx; P.z = wz; } } }
  if (!P.inside) { P.x = clamp(P.x, -LIMIT, LIMIT); P.z = clamp(P.z, -LIMIT, LIMIT); footVsProps(); }
  P.aimT -= dt;
  const A = h.anim; A.speed = P.air ? 0 : sp; A.mode = P.air ? 'air' : P.getupT > 0 ? 'getup' : A.throwT > 0 ? 'throw' : 'idle'; if (A.throwT > 0) A.throwT -= dt; A.weapon = S.cur; A.aim = P.aimT > 0 ? 1 : 0; A.pitch = clamp(-(camPitch - .26) * .8, -.6, .6);
  animate(h, dt);
  if (!P.inside && !P.air) footprints(h, P.x, P.z, P.yaw, sp);
  h.root.position.set(P.x, P.y, P.z); h.root.rotation.y = P.yaw; h.visible = true; h.carMat = null;
  if (h.rd && !(P.downT > 0) && !h.rd.on) h.rd = null; // a stale ragdoll must never draw the body somewhere else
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
  let look = kind === 'ped' ? { rand: !o.kid, ...o, ...(o.look || {}) } : {};
  let role = null; if (kind === 'ped' && Object.keys(o).length === 0) { role = pickRole(); roleLook(role, look); }
  if (kind === 'cop') look = { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111 };
  if (kind === 'swat') look = { shirt: 0x263238, pants: 0x263238, cap: 0x111111, vest: 0x37474f, shoe: 0x111111 };
  if (kind === 'enemy') look = { shirt: o.shirt ?? 0xb71c1c, pants: 0x212121 };
  if (kind === 'gang' && o.gangLook) look = { ...o.gangLook }; else if (kind === 'gang') look = { shirt: pick([0x1c1c1c, 0x283593, 0x37474f]), pants: pick([0x1c1c1c, 0x283593]), stripes: 0xffffff, cap: pick([0x111111, undefined]), shoe: 0xf5f5f5 };
  const h = makeHuman(look);
  const c = { kind, h, x, z, y: groundY(x, z), yaw: rand(0, 6.28), hp: { cop: 80, swat: 140, enemy: o.hp ?? 90, gang: 70 }[kind] ?? 50, dead: false, deadT: 0, state: 'walk', speed: 0, fireCd: rand(.5, 1.5), losT: rand(0, .3), see: false, aggro: false, downT: 0, ...o };
  c.weapon = o.weapon ?? (kind === 'cop' ? 'pistol' : kind === 'swat' ? 'uzi' : kind === 'gang' ? pick(['bat', 'pistol', 'fist']) : kind === 'enemy' ? (o.boss ? 'uzi' : 'pistol') : 'fist');
  if (kind === 'ped') { c.type = Math.random() < .15 ? 'brave' : Math.random() < .12 ? 'fan' : 'normal'; c.node = nearestNode(x, z); c.prev = -1; c.target = c.node; }
  h.root.position.set(c.x, c.y, c.z);
  chars.push(c);
  if (kind === 'ped') { if (role) c.role = role === 'couple' ? 'walker' : role; initRole(c); if (role === 'couple') { const m = spawnChar('ped', x + .8, z, { noRole: true }); m.follow = c; m.role = 'partner'; } }
  return c;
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
    if (src === 'car' && Math.random() < .45) breakBone(c, 'leg');
  } else woundReact(c, src);
}
// v10.5: being shot hurts — they grab the wound, scream at you, limp, fall and crawl away; bats and cars break bones
const PAIN = { leg: ['А-а-а! Нога!!!', 'Моя нога!', 'Ты мне ногу прострелил!'], arm: ['Рука! Моя рука!', 'Ай! Руку задел!', 'Больно же!!!'], torso: ['А-а-а-а!', 'Ты больной?!', 'За что?!', 'Скорую!!!'], head: ['Голова…', 'Я ничего не вижу!', 'Аааай!'] };
const CURSE = ['Мелстрой, ты псих!', 'Я на тебя заяву напишу!', 'Совсем с ума сошёл?!', 'Чтоб тебя!', 'Я тебя запомнил!'];
function woundReact(c, src) {
  if (src === 'fire' || src === 'npc' && c.kind !== 'ped') return;
  const gun = src === 'gun' || src === 'shotgun', z = gun ? pick(['leg', 'leg', 'arm', 'torso', 'torso', 'head']) : src === 'knife' ? pick(['arm', 'torso']) : null;
  if (src === 'bat' && Math.random() < .35) breakBone(c, pick(['leg', 'arm']));
  if (!z) return;
  c.h.wound = z; c.woundT = rand(6, 12); sfx('pain', volAt(c.x, c.z) * (c.h.fem ? 1.1 : 1));
  if (gun && Math.random() < .3) { startRagdoll(c.h, rand(-1, 1), .4, rand(-1, 1), rand(-1, 1)); c.downT = 1.4; }
  bubble(c, Math.random() < .6 ? pick(PAIN[z]) : pick(CURSE), 2);
  if (c.kind === 'ped' && z === 'leg' && Math.random() < .55) { c.crawlT = rand(7, 13); c.state = 'crawl'; }
  else if (z === 'leg') c.limp = true;
}
function breakBone(c, part) {
  if (c.dead) return; sfx('crack', volAt(c.x, c.z)); c.h.wound = part === 'leg' ? 'leg' : 'arm'; c.woundT = 30;
  if (part === 'leg') { c.limp = true; if (c.kind === 'ped' && Math.random() < .6) { c.crawlT = rand(10, 16); c.state = 'crawl'; } }
  bubble(c, part === 'leg' ? pick(['КРАК! Нога сломана!!!', 'Я ногу сломал!', 'Не могу идти!']) : pick(['Рука сломана!', 'Хрусть… моя рука!']), 2.2);
  if (Math.hypot(c.x - P.x, c.z - P.z) < 30 && Math.random() < .5) chatMsg(pick(['ХРУСТ 💀', 'это перелом', 'жёстко']), 'hot');
}
function panicChar(c, x, z) { if (c.kind !== 'ped' || c.dead || c.hidden || c.role === 'busker' || c.state === 'crawl') return; if (c.state !== 'flee' && c.state !== 'cower' && Math.random() < .35) bubble(c, pick(PANIC), 1.4); if (c.state !== 'flee' && Math.random() < .25) sfx('scream', volAt(c.x, c.z) * .5); c.threat = { x, z }; const d = Math.hypot(c.x - x, c.z - z); c.state = d < 7 && Math.random() < .4 ? 'cower' : 'flee'; c.stateT = c.state === 'cower' ? rand(1.5, 3) : 0; }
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
  const lvl = CRIME[type] || 1; filmCrime(x, z);
  if (copSees(x, z, 45)) { if (type === 'copKill') addWanted(S.wanted < 2 ? 2 - S.wanted + 1 : 1); else if (S.wanted < lvl || type === 'murder' || type === 'copAssault') addWanted(S.wanted < lvl ? lvl - S.wanted : (Math.random() < .5 ? 1 : 0)); police.lastX = P.x; police.lastZ = P.z; police.seenT = 0; return; }
  if (type === 'explosion' && S.wanted === 0) { addWanted(1); return; }
  if (crimeCd > 0) return; crimeCd = 1.5;
  let w = null, wd = 26;
  for (const c of chars) { if (c.kind !== 'ped' || c.dead || c.state === 'call') continue; const d = Math.hypot(c.x - x, c.z - z); if (d < wd && d > 2 && Math.random() < .7 && los(c.x, c.z, x, z)) { wd = d; w = c; } }
  if (w && S.wanted < 3) { w.state = 'call'; w.stateT = 4.5; w.callLvl = lvl; bubble(w, 'Алло, полиция?!', 3); }
}
function copSees(x, z, R = 40) {
  for (const c of chars) if ((c.kind === 'cop' || c.kind === 'swat') && !c.dead && c.downT <= 0 && Math.hypot(c.x - x, c.z - z) < R && los(c.x, c.z, x, z)) return true;
  for (const c of cars) if ((c.type === 'police' || c.type === 'swat') && (c.driver === 'cop' || (c.patrol && c.dh && c.driver === 'npc')) && Math.hypot(c.x - x, c.z - z) < R + 10 && los(c.x, c.z, x, z)) return true;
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
  const d = Math.hypot(dx, dz); if (d < 1e-3) return; if (c.limp) sp *= .45;
  c.x += dx / d * sp * dt; c.z += dz / d * sp * dt;
  if (face) c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
  c.speed = sp;
}
function updChar(c, dt) {
  const h = c.h;
  if (c.woundT > 0) { c.woundT -= dt; if (c.woundT <= 0) h.wound = null; }
  if (c.dead) {
    c.deadT += dt; if (h.rd && c.deadT < 8) stepRagdoll(h, dt);
    if (h.rd) { c.x = h.rd.pts[3].p.x; c.z = h.rd.pts[3].p.z; }
    return;
  }
  if (c.downT > 0) {
    c.downT -= dt; stepRagdoll(h, dt); c.x = h.rd.pts[3].p.x; c.z = h.rd.pts[3].p.z;
    if (c.downT <= 0) { h.rd = null; h.anim.mode = 'getup'; h.anim.t = 0; c.getupT = .7; c.y = groundY(c.x, c.z); if (c.foe || c.role === 'worker' || c.role === 'crash') { c.state = 'actor'; } else if (c.kind === 'ped') { if (Math.random() < .4) { c.state = 'fight'; bubble(c, pick(['Ты чё, слепой?!', 'Сейчас получишь!', 'Ну всё!']), 1.8); } else panicChar(c, P.x, P.z); } }
    return;
  }
  // v10.3 police mistakes: a running cop sometimes slips on the ice
  if (c.kind === 'cop' && (c.speed || 0) > 5 && Math.random() < dt * .02) {
    startRagdoll(h, Math.sin(c.yaw) * 4, 1.6, Math.cos(c.yaw) * 4, rand(-2, 2)); c.downT = 1.9; c.speed = 0; sfx('thud', volAt(c.x, c.z) * .6);
    bubble(c, pick(['Ай! Гололёд!', 'Да чтоб тебя…', 'Я в порядке! Я в порядке…']), 1.6); if (Math.hypot(c.x - P.x, c.z - P.z) < 35 && Math.random() < .6) chatMsg(pick(['мент поскользнулся 😂😂', 'ХАХАХА ГОЛОЛЁД', 'полиция на льду 🧊']), 'hot');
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
  // people glance at Mellstroy when he is close and in front of them
  if (near && !c.dead && c.kind !== 'cop') { const dPl = Math.hypot(P.x - c.x, P.z - c.z), rel = angDiff(c.yaw, Math.atan2(P.x - c.x, P.z - c.z)); const tgt = dPl < 9 && Math.abs(rel) < 1.7 && !P.inside ? clamp(rel, -1.1, 1.1) : 0; h.anim.lookY = (h.anim.lookY || 0) + (tgt - (h.anim.lookY || 0)) * Math.min(1, dt * 4); if (dPl < 4 && c.kind === 'ped' && c.state === 'walk' && !c.greetT && Math.random() < dt * .4) { c.greetT = 1; bubble(c, pick(['О, Мелстрой!', 'Можно фотку?', 'Привет, бро!', 'Это реально он?!', 'Донатил тебе вчера!', 'Хаха, привет']), 1.6); } }
  h.visible = !c.hidden; if (near && !c.hidden) { animate(h, dt); if (c.speed > .5 && Math.abs(c.x - camera.position.x) + Math.abs(c.z - camera.position.z) < 40) footprints(h, c.x, c.z, c.yaw, c.speed, c.job === 'kid' ? .7 : 1); }
  h.root.position.set(c.x, c.y, c.z); h.root.rotation.y = c.yaw;
}
function updPed(c, dt, dP) {
  if (c.hidden) return roleThink(c, dt, dP) || 'idle';
  if (gunfireT > 0 && c.state !== 'flee' && c.state !== 'cower' && c.state !== 'fight' && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 32) panicChar(c, gunfireX, gunfireZ);
  if (c.state === 'taxi') { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); return Math.sin(GT.t * 3) > 0 ? 'phone' : 'idle'; }
  if (c.state === 'crawl') { // crawling away from Mellstroy, groaning
    c.crawlT -= dt; const dx = c.x - P.x, dz = c.z - P.z; moveChar(c, dx, dz, .5, dt);
    if (Math.random() < dt * .25) { bubble(c, pick(['Помогите…', 'Скорую…', 'Не добивай!', 'Ох…']), 1.6); sfx('pain', volAt(c.x, c.z) * .5); }
    if (c.crawlT <= 0) { c.state = 'actor'; c.actMode = 'sit'; c.keep = false; setTimeout(() => { if (!c.removed && !c.dead) { c.state = 'flee'; c.threat = { x: P.x, z: P.z }; } }, 9000); }
    return 'crawl';
  }
  if (c.state === 'cower') { c.stateT -= dt; if (c.stateT <= 0) c.state = 'flee'; return 'cower'; }
  if (c.state === 'film') { c.stateT -= dt; c.yaw += angDiff(c.yaw, Math.atan2(c.filmX - c.x, c.filmZ - c.z)) * Math.min(1, dt * 4); if (c.stateT <= 0) c.state = 'walk'; return 'film'; }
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
  if (c.state === 'play') return kidThink(c, dt, dP);
  if (c.state === 'runner') { const F = c.fleeFrom && !c.fleeFrom.dead ? c.fleeFrom : P; const dx = c.x - F.x, dz = c.z - F.z, d = Math.hypot(dx, dz) || 1; c.runA = c.runA ?? Math.atan2(dx, dz); if (Math.random() < dt * .6 || d < 6) c.runA = Math.atan2(dx, dz) + rand(-.7, .7); moveChar(c, Math.sin(c.runA), Math.cos(c.runA), d < 10 ? 6.6 : 5.2, dt); if (collideCircle(c, .38, 1)) c.runA += rand(1.5, 3); if (Math.random() < dt * .15) bubble(c, pick(c.role === 'robber' ? ['Отвали, мент!', 'Не поймаешь!', 'Это не я!'] : c.thief ? ['Не догонишь!', 'Моё теперь!'] : ['Хо-хо-хо!', 'Не догонишь!', 'Я олень! Я быстрый!']), 1.4); return 'panic'; }
  if (c.state === 'actor') return c.actMode || 'idle';
  if (c.state === 'goto') { const dx = c.goto.x - c.x, dz = c.goto.z - c.z, d = Math.hypot(dx, dz); if (d > .9) { moveChar(c, dx, dz, c.goSp || 2, dt); if (collideCircle(c, .38, 1)) { c.x += rand(-.3, .3); c.z += rand(-.3, .3); } return 'idle'; } c.state = 'actor'; c.actMode = c.goMode || 'idle'; c.yaw = Math.atan2(dx, dz); if (c.onArrive) { const f = c.onArrive; c.onArrive = null; f(); } return c.actMode; }
  if (c.state === 'chaser') { const t = c.chase; if (!t || t.dead || t.removed) { c.state = 'walk'; return 'idle'; } const dd = Math.hypot(t.x - c.x, t.z - c.z); if (dd > 1.1) moveChar(c, t.x - c.x, t.z - c.z, c.walkSp || 6.3, dt); else c.yaw = Math.atan2(t.x - c.x, t.z - c.z); if (Math.random() < dt * .2) bubble(c, pick(c.role === 'grandpa' ? ['Стой, щенок!', 'Ах ты ж!', 'Сейчас как дам!', 'Молодёжь пошла…'] : ['Стоять!', 'Полиция!', 'Не уйдёшь!']), 1.3); return c.role === 'grandpa' ? 'idle' : 'panic'; }
  if (c.state === 'fan') {
    c.stateT -= dt; if (dP > 2.2 && c.stateT > 3) moveChar(c, P.x - c.x, P.z - c.z, 2.4, dt); else { c.yaw = Math.atan2(P.x - c.x, P.z - c.z); if (!c.photo) { c.photo = 1; bubble(c, pick(['*щёлк* 📸', 'Скину в тикток!', 'Спасибо, брат!']), 2); hype(1, 'fan'); } }
    if (c.stateT <= 0 || P.car) { c.state = 'walk'; } return c.photo ? 'phone' : 'idle';
  }
  // walk along nav graph
  if (c.job === 'janitor') { const r = janitorThink(c, dt); if (r) return r; }
  if (c.follow) { const r = followThink(c, dt); if (r) return r; }
  if (c.role && c.role !== 'walker' && c.role !== 'partner') { const r = roleThink(c, dt, dP); if (r) return r; }
  let phoneWalk = false;
  if (!c.job && c.type !== 'fan' && c.role !== 'jogger' && c.role !== 'courier' && c.role !== 'drunk') { const am = pedAmbient(c, dt, dP); if (am === 'phonewalk') phoneWalk = true; else if (am) return am; }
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
  moveChar(c, dx, dz, c.crossing ? Math.max(2.3, c.walkSp || 0) : (c.walkSp || 1.6), dt);
  return phoneWalk ? 'phone' : 'idle';
}
function updFighter(c, dt, dP) {
  const isCop = c.kind === 'cop' || c.kind === 'swat';
  let hostile;
  if (isCop) hostile = S.wanted > 0;
  else if (c.kind === 'gang') { if (!c.aggro && dP < 7 && !P.car && !P.dead) { c.warnT = (c.warnT || 0) + dt; if (!c.warned) { c.warned = 1; bubble(c, pick(c.lines || GANG_LINES), 2.2); } if (c.warnT > 3.5) groupAggro(c); } else c.warnT = 0; if (gunfireT > 0 && Math.hypot(gunfireX - c.x, gunfireZ - c.z) < 25) groupAggro(c); hostile = c.aggro && dP < 70; }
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
    // v10.3: a cop who has lost sight of you goes to where you were last seen, he doesn't magically know where you are
    if (isCop && !c.see && police.seenT > 2) { const gx = police.lastX - c.x, gz = police.lastZ - c.z; if (Math.hypot(gx, gz) > 2.5) moveChar(c, gx, gz, 4.8, dt); else c.yaw += dt * .8; return { mode: 'idle', aim: false }; }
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
  c.h.anim.recoil = 1; if (c.h.anim.draw < .9) c.h.anim.draw = .9;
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
  if (isRound(iIdx, jIdx)) {
    // v10.3 roundabout: no light, slow down, drive around the island keeping it on the left
    delete S0.stop; S0.curve = true;
    let a0 = Math.atan2(S0.z - cz, S0.x - cx), a1 = Math.atan2(E.z - cz, E.x - cx), da = a0 - a1; while (da <= .3) da += Math.PI * 2;
    const n = Math.max(3, Math.ceil(da / .32));
    for (let k = 1; k <= n; k++) { const a = a0 - da * k / n; ai.path.push({ x: cx + Math.cos(a) * ROUND_R, z: cz + Math.sin(a) * ROUND_R, curve: true }); }
    ai.path.push({ x: E.x, z: E.z, curve: true });
  } else for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; ai.path.push({ x: u * u * S0.x + 2 * u * t * Cc.x + t * t * E.x, z: u * u * S0.z + 2 * u * t * Cc.z + t * t * E.z, curve: !straight }); }
  ai.dx = nd[0]; ai.dz = nd[1];
}
function initLaneAI(c, dx, dz) { c.ai = { mode: 'lane', dx, dz, path: [], pi: 0, cruise: rand(10, 14), stuckT: 0, bumped: 0, angry: 0 }; planNext(c); }
// back to normal lane driving after chasing someone (pick the road axis we are facing)
function relane(c) { const ai = c.ai, sx = Math.sin(c.yaw), sz = Math.cos(c.yaw); ai.dx = Math.abs(sx) > Math.abs(sz) ? Math.sign(sx) : 0; ai.dz = ai.dx ? 0 : Math.sign(sz); ai.path = []; ai.pi = 0; ai.mode = 'lane'; planNext(c); }
function spawnTraffic(type, nearX, nearZ, minD = 60, maxD = 140, driver = 'npc', force = false) {
  for (let tries = 0; tries < (force ? 300 : 24); tries++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), dirS = Math.random() < .5 ? 1 : -1;
    const dx = horiz ? dirS : 0, dz = horiz ? 0 : dirS;
    const segI = irand(0, NB - 1), along = blockMin(segI) + rand(8, BLK - 8);
    const [rx, rz] = rightOf(dx, dz);
    const x = horiz ? along : roadPos(ri) + rx * LANE, z = horiz ? roadPos(ri) + rz * LANE : along;
    const d = Math.hypot(x - nearX, z - nearZ); if (d < minD || d > maxD) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 9)) continue;
    // avoid popping in right in front of the camera
    if (!force) { _v.set(x, 1, z).project(camera); if (d < 90 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) continue; }
    const c = makeCar(type); c.x = x; c.z = z; c.yaw = Math.atan2(dx, dz); c.driver = driver; c.y = groundY(x, z);
    c.vx = dx * 8; c.vz = dz * 8;
    if (driver === 'npc') { initLaneAI(c, dx, dz); c.seedD = rand(0, 10); if (!force && type !== 'bus' && type !== 'police' && Math.random() < (TOD.night > .5 ? .14 : .06)) c.drunk = true; } else c.ai = { mode: 'chase' };
    addDriver(c, driver === 'cop' ? 'cop' : type === 'swat' ? 'swat' : 'ped');
    cars.push(c); return c;
  }
  return null;
}
function addDriver(c, kind) { const h = makeHuman(kind === 'cop' ? { shirt: 0x1a3d7c, cap: 0x14213d, shoe: 0x111111, top: 14 } : kind === 'swat' ? { shirt: 0x263238, cap: 0x111111, top: 15 } : { rand: true }); h.anim.mode = 'sit'; c.dh = h; c.dhKind = kind; }
function removeCar(c) { if (c.dh) removeHuman(c.dh); scene.remove(c.g); const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); c.removed = true; }
function carRammed(c, sp) {
  if (c.driver === 'cop' || c.patrol) { addCrime('copAssault', c.x, c.z); return; }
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
  // v10.3 drunk drivers weave, speed up and slow down, run red lights
  if (c.drunk) { c.steer = clamp(c.steer + Math.sin(GT.t * 1.7 + c.seedD) * .45 + Math.sin(GT.t * .53 + c.seedD * 2) * .3, -1, 1); if (Math.random() < dt * .15) { sfx('horn', volAt(c.x, c.z) * .4); if (c.dh && Math.random() < .5) bubble(c.dh, pick(['ИК!', 'Я в норме!!!', 'Дорогу королю!', '🍺🍺🍺']), 1.6); } }
  // target speed
  let target = ai.mode === 'flee' ? 24 : ai.cruise * (c.drunk ? 1 + Math.sin(GT.t * .7 + c.seedD) * .45 : 1);
  if (ai.pulled > 0) { ai.pulled -= dt; target = 0; }
  for (let k = ai.pi; k < Math.min(ai.path.length, ai.pi + 4); k++) if (ai.path[k].curve) target = Math.min(target, 7.5);
  // traffic light
  if (ai.mode !== 'flee' && !(c.drunk && c.seedD % 2 < 1)) for (let k = ai.pi; k < Math.min(ai.path.length, ai.pi + 3); k++) {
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
function aiPursue(c, dt, aggressive = 1, T = null) {
  // v10.4: some cop cars aim where you will be (cut you off) instead of tailing you
  if (c.leadK === undefined) c.leadK = Math.random() < .35 ? 1.8 : .6; const lead = c.driver === 'cop' ? c.leadK : .6;
  const tc = T || P.car, tx = T && T.isPt ? T.x : tc ? tc.x + tc.vx * lead : P.x, tz = T && T.isPt ? T.z : tc ? tc.z + tc.vz * lead : P.z;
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
    copSpawnT = 5; // v10.3: police is less sticky
    const wantCars = [0, 1, 2, 3, 5, 6][w], wantFoot = [0, 1, 2, 3, 5, 7][w]; // v10.5: bigger car chases from 2 stars
    if (copCars.length < wantCars) spawnTraffic(w >= 5 && !copCars.some(c => c.type === 'swat') ? 'swat' : 'police', police.lastX, police.lastZ, 60, 120, 'cop');
    if (footCops.length < wantFoot) {
      for (let t = 0; t < 10; t++) { const a = rand(0, 6.28), r = rand(40, 60), x = police.lastX + Math.sin(a) * r, z = police.lastZ + Math.cos(a) * r; if (!pointBlocked(x, z) && Math.abs(x) < HALF && Math.abs(z) < HALF) { _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) continue; spawnChar(w >= 4 && Math.random() < .5 ? 'swat' : 'cop', x, z); break; } }
    }
  }
  // roadblocks
  if (w >= 3 && P.car && speedOf(P.car) > 10) { roadblockT -= dt; if (roadblockT <= 0) { roadblockT = 30; makeRoadblock(); } }
  // helicopter
  if (w >= 3 && !heli) spawnHeli(); if (heli) updHeli(dt);
  // seen / evade
  if (w > 0) {
    const seen = copSees(P.x, P.z, 38);
    if (seen) { police.seenT = 0; police.lastX = P.x; police.lastZ = P.z; police.evadeT = 0; }
    else { police.seenT += dt; police.evadeT += dt; }
    const R = searchR(); const outside = Math.hypot(P.x - police.lastX, P.z - police.lastZ) > R;
    if (police.evadeT > (outside ? 4 : 11 + w * 3)) { S.wanted = 0; police.evadeT = 0; updHud(); toast('😎 Оторвался от мусоров', 'good'); chatMsg('ОТОРВАЛСЯ!!! 🔥', 'hot'); hype(8, 'evade'); }
  }
  if (loops.siren) { let near = 999; for (const c of copCars) near = Math.min(near, Math.hypot(c.x - P.x, c.z - P.z)); setLoop('siren', w > 0 && near < 90 ? .06 * (1 - near / 90) : 0, (GT.t % 1) < .5 ? 720 : 960); }
  if (bustT > 1.6 && w <= 1 && !P.car && P.downT <= 0) { bustT = 0; die('busted'); }
  bustT = Math.max(0, bustT - dt * .4);
}
const searchR = () => 45 + S.wanted * 12;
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
  if (S.wanted >= 2) addSpikes(horiz ? along - Math.sign(vx) * 10 : rp, horiz ? rp : along - Math.sign(vz) * 10, horiz);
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
const flashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, .7), transparent: true, opacity: .95, depthWrite: false, side: THREE.DoubleSide });
const flashGeo = new THREE.ConeGeometry(.09, .4, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, .2);
const flashM = new THREE.Mesh(flashGeo, flashMat); flashM.visible = false; flashM.renderOrder = 6; scene.add(flashM); let flashT = 0;
function muzzleFlash(p, yaw, w) { flashM.position.copy(p); flashM.rotation.set(0, yaw, Math.random() * 6); const k = w === 'shotgun' ? 1.8 : w === 'rpg' ? 2.2 : w === 'uzi' ? 1.1 : 1; flashM.scale.set(k, k, k * rand(.8, 1.3)); flashM.visible = true; flashT = .045; }
function tgtYaw(t) { return t ? Math.atan2(t.x - P.x, t.z - P.z) : null; }
// spent shell casing: a tiny brass box flying to the right
const shellGeo = new THREE.BoxGeometry(.025, .025, .06), shellMat = new THREE.MeshStandardMaterial({ color: 0xd4a537, metalness: .9, roughness: .3 }), shellMatR = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: .5 });
const shells = [];
function ejectShell(yaw, red) {
  const m = new THREE.Mesh(shellGeo, red ? shellMatR : shellMat); if (red) m.scale.set(1.6, 1.6, 1.3);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  m.position.set(P.x + Math.sin(yaw) * .45 + rx * .25, P.y + 1.42, P.z + Math.cos(yaw) * .45 + rz * .25); scene.add(m);
  shells.push({ m, vx: rx * rand(1.5, 2.6), vy: rand(2, 3.2), vz: rz * rand(1.5, 2.6), t: 0 }); if (shells.length > 30) { scene.remove(shells[0].m); shells.shift(); }
}
function updShells(dt) {
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) flashM.visible = false; }
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i]; s.t += dt; const m = s.m; s.vy -= 18 * dt; m.position.x += s.vx * dt; m.position.y += s.vy * dt; m.position.z += s.vz * dt; m.rotation.x += 14 * dt; m.rotation.y += 9 * dt;
    const gy = groundY(m.position.x, m.position.z) + .015; if (m.position.y < gy) { m.position.y = gy; if (s.vy < -1.5) { s.vy *= -.35; s.vx *= .5; s.vz *= .5; if (Math.random() < .5) sfx('click', .12); } else { s.vy = 0; s.vx *= .8; s.vz *= .8; } }
    if (s.t > 6) { scene.remove(m); shells.splice(i, 1); }
  }
}
const rockets = [];
function playerCombat(dt) {
  P.fireCd -= dt;
  const W = WEAPONS[S.cur];
  const inCar = !!P.car;
  if (inCar && (W.melee || W.rocket || W.throw)) { crossEl.style.display = 'none'; return; }
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  curTarget = W.melee ? null : findTarget(W.range, fx, fz, P.x, P.z, inCar ? .6 : .42);
  crossEl.style.display = W.melee ? 'none' : 'block'; crossEl.classList.toggle('lock', !!curTarget);
  if (!input.fire || P.fireCd > 0 || P.downT > 0 || P.getupT > 0) return;
  if (W.throw) {
    if (W.proj && (S.ammo[S.cur] || 0) <= 0) { toast('Кончились — купи в оружейке', 'bad', 1400); S.cur = 'fist'; updHud(); P.fireCd = .5; return; }
    const proj = W.proj || 'snow'; if (W.proj) { S.ammo[S.cur]--; updHud(); }
    P.fireCd = W.rate; P.aimT = .8; const tgt = curTarget; const yaw = tgt ? Math.atan2(tgt.x - P.x, tgt.z - P.z) : camYaw; if (!inCar) P.yaw = yaw; P.h.anim.throwT = .45; P.h.anim.mode = 'throw';
    const d = tgt ? Math.hypot(tgt.x - P.x, tgt.z - P.z) : 18; const tx = tgt ? tgt.x : P.x + Math.sin(yaw) * d, tz = tgt ? tgt.z : P.z + Math.cos(yaw) * d, ty = tgt ? (tgt.y || 0) + 1.2 : P.y + 1.4 - Math.sin(camPitch - .26) * d * .5;
    setTimeout(() => throwSnowball('player', P.x + Math.sin(yaw) * .4, (P.car ? P.car.y + 1.5 : P.y + 1.6), P.z + Math.cos(yaw) * .4, tx, ty, tz, proj), 180); sfx('whoosh', .3);
    input.fire = input.keys.KeyJ || false; return;
  }
  // the weapon is on the back/hip: draw it first, the shot goes off once it's in the hand
  if (!W.throw && S.cur !== 'fist' && !inCar && (P.h.anim.draw || 0) < .97) { P.aimT = Math.max(P.aimT, 1.1); if (tgtYaw(curTarget) !== null) P.yaw = tgtYaw(curTarget); return; }
  if (!W.melee && (S.ammo[S.cur] || 0) <= 0) { toast('Нет патронов — купи у Палыча', 'bad', 1500); S.cur = 'fist'; updHud(); P.fireCd = .5; return; }
  P.fireCd = W.rate * (inCar ? 1.3 : 1); P.aimT = 1;
  const tgt = curTarget;
  const yaw = tgt ? Math.atan2(tgt.x - P.x, tgt.z - P.z) : camYaw; if (!inCar) P.yaw = yaw;
  if (W.melee) {
    P.h.anim.punch = .28; P.h.anim.punchSide = !P.h.anim.punchSide; sfx(S.cur === 'bat' ? 'bat' : S.cur === 'knife' ? 'slash' : 'punch', .6);
    setTimeout(() => {
      for (const c of chars) { if (c.dead) continue; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); if (d < W.range && Math.abs(angDiff(P.yaw, Math.atan2(dx, dz))) < 1) { hurtChar(c, W.dmg, S.cur === 'knife' ? 'knife' : S.cur === 'bat' ? 'bat' : 'punch', P.x, P.z); if (S.cur === 'bat' && c.hp > 0 && Math.random() < .5) { startRagdoll(c.h, dx / d * 5, 3, dz / d * 5, 2); c.downT = 2.2; } break; } }
      for (const p of propsNear(P.x, P.z, 2.5)) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 1.8 && p.T.mass < 50) kickProp(p, Math.sin(P.yaw) * 7, 3, Math.cos(P.yaw) * 7); }
      hitCritter(P.x + Math.sin(P.yaw), P.z + Math.cos(P.yaw), 1.3, S.cur === 'bat' ? 30 : 12);
    }, 120);
    input.fire = input.keys.KeyJ || false;
    return;
  }
  S.ammo[S.cur]--; sfx(W.snd, .9); updHud(); P.h.anim.recoil = 1;
  if (S.cur === 'shotgun') P.h.anim.pump = .5; if (S.cur === 'rpg') P.h.anim.reload = 1.3;
  gunfireT = 2.5; gunfireX = P.x; gunfireZ = P.z; addCrime('shoot', P.x, P.z);
  // camera kick, per weapon
  const KICK = { pistol: [.022, .006, .05], uzi: [.009, .012, .03], shotgun: [.065, .02, .16], rpg: [.09, .01, .3], revolver: [.05, .01, .1], ak: [.014, .016, .05], sniper: [.08, .006, .2] }[S.cur] || [.015, .005, .04];
  camPitch = clamp(camPitch - KICK[0], -.35, 1.1); camYaw += (Math.random() - .5) * KICK[1] * 2; shakeT = Math.max(shakeT, KICK[2]);
  if (S.cur === 'shotgun' || S.cur === 'rpg') { P.x -= Math.sin(yaw) * (S.cur === 'rpg' ? .35 : .12); P.z -= Math.cos(yaw) * (S.cur === 'rpg' ? .35 : .12); }
  if (!inCar && S.cur !== 'rpg') ejectShell(yaw, S.cur === 'shotgun');
  const by = inCar ? P.car.y + 1.4 : P.y + 1.45;
  const fwd = { pistol: .85, uzi: .95, shotgun: 1.25, rpg: 1.1, revolver: .9, ak: 1.3, sniper: 1.55 }[S.cur] || .8, side = S.cur === 'rpg' ? .22 : .3;
  const mz = V3(P.x + Math.sin(yaw) * fwd + Math.cos(yaw) * side, by + (S.cur === 'rpg' ? .2 : 0), P.z + Math.cos(yaw) * fwd - Math.sin(yaw) * side);
  glowAt(mz.x, mz.y, mz.z, 0xffc046, S.cur === 'shotgun' ? 2.4 : S.cur === 'rpg' ? 3 : 1.4, .05); muzzleFlash(mz, yaw, S.cur);
  if (S.cur === 'rpg') { const bx = P.x - Math.sin(yaw) * .9, bz = P.z - Math.cos(yaw) * .9; smoke(bx, by + .2, bz, 0xbdbdbd, 3, 1.4); }
  if (S.cur === 'shotgun') smoke(mz.x, mz.y, mz.z, 0xcfcfcf, 1.2, .6);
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
      if (Math.random() < .15) breakGlass(tgt, .5);
      { const [hl2, hz2] = toLocal(tgt, end.x, end.z); hitPanels(tgt, hl2, hz2, 9, 1.2); }
      if (Math.random() < .22) { const [ql, qz] = toLocal(tgt, P.x, P.z); let bi = 0, bd = 1e9; tgt.wheelsL.forEach(([wx, wz], i) => { const d = Math.hypot(wx - ql, wz - qz); if (d < bd) { bd = d; bi = i; } }); popTyre(tgt, bi); }
      if (Math.random() < .08) for (const m of tgt.mirrors) if (m.parent) { detachMirror(tgt, m); break; }
      if (tgt.driver === 'npc' && Math.random() < .3) { if (Math.random() < .5) exitDriver(tgt, false); else if (tgt.ai) { tgt.ai.mode = 'flee'; tgt.ai.t = 10; } }
      if (tgt.driver === 'cop') addCrime('copAssault', tgt.x, tgt.z);
    } else if (tgt && tgt.T && tgt.T.explosive) { tracer(mz, V3(tgt.x, .6, tgt.z)); explodeBarrel(tgt); }
    else {
      const a = yaw + (n > 1 ? rand(-.14, .14) : rand(-.01, .01)); const sx = Math.sin(a), sz = Math.cos(a);
      const hit = rayBoxes(P.x, P.z, sx, sz, W.range, 1.5);
      const dmax = hit ? hit.d : W.range; let hc = null, hd = dmax;
      for (const c of chars) { if (c.dead) continue; const rx = c.x - P.x, rz = c.z - P.z, f = rx * sx + rz * sz; if (f < .5 || f > hd) continue; if (Math.abs(rx * sz - rz * sx) < .5) { hc = c; hd = f; } }
      if (hc) { hurtChar(hc, W.dmg, n > 1 ? 'shotgun' : 'gun', P.x, P.z, sx * 3, 1, sz * 3); tracer(mz, V3(hc.x, hc.y + 1.3, hc.z)); continue; }
      { let dd = null, df = hd; for (const dg of dogs) { if (dg.dead) continue; const rx = dg.x - P.x, rz = dg.z - P.z, f = rx * sx + rz * sz; if (f < .5 || f > df) continue; if (Math.abs(rx * sz - rz * sx) < .45) { dd = dg; df = f; } } if (dd) { hitDog(dd.x, dd.z, .3, W.dmg); tracer(mz, V3(dd.x, .5, dd.z)); continue; } }
      const ey = clamp(by - Math.sin(camPitch - .26) * dmax * .6, .05, 30);
      const end = V3(P.x + sx * dmax, ey, P.z + sz * dmax); tracer(mz, end);
      if (hit && ey < hit.b.h) { holeD.add(hit.x, ey, hit.z, hit.nx, 0, hit.nz, rand(.12, .2)); sparks(hit.x, ey, hit.z, 3); if (Math.random() < .3) sfx('ric', .3); }
      else if (ey < .3) { holeD.add(end.x, groundY(end.x, end.z) + .02, end.z, 0, 1, 0, .15); smoke(end.x, .2, end.z, 0x8d8d8d, .8, .4); }
    }
  }
  if (S.cur === 'pistol' || S.cur === 'shotgun' || S.cur === 'revolver' || S.cur === 'sniper') { if (!input.keys.KeyJ && !isMobile) input.fire = !!document.pointerLockElement && input.fire; }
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
    if (!boom) for (const c of cars) if (Math.hypot(c.x - r.p.x, c.z - r.p.z) < 2.6 && r.p.y < c.y + c.T.roof + .3 && c !== P.car) { boom = true; damageCar(c, 150, 'player'); break; }
    if (!boom) for (const c of chars) if (!c.dead && Math.hypot(c.x - r.p.x, c.z - r.p.z) < .9 && r.p.y < 2.2) { boom = true; break; }
    if (!boom && heli && !heli.dead && r.p.distanceTo(V3(heli.x, heli.y, heli.z)) < 3) { boom = true; heli.hp = 0; heli.dead = true; heli.vy = 0; }
    if (boom) { sfx('boom', volAt(r.p.x, r.p.z) + .3); explosion(r.p.x, r.p.y, r.p.z, 8, 'player', null); scene.remove(r.m); rockets.splice(i, 1); }
  }
}

/* =================== CARS: enter / exit / player drive =================== */
function nearestCar(r = 3.8) { let b = null, bd = r; for (const c of cars) { if (c.dead || c.burnT) continue; const d = Math.hypot(c.x - P.x, c.z - P.z) - c.T.L / 4; if (d < bd && Math.abs(c.y - P.y) < 2) { bd = d; b = c; } } return b; }
function enterCar(c) {
  if (c.burnT || c.dead) return toast('Она горит, братан!', 'bad', 1500);
  if (!c.owned && !c.keep) ach('firstCar');
  if (c.driver === 'npc' || c.driver === 'cop') {
    const cop = c.driver === 'cop';
    const p = exitDriver(c, false); if (p && !cop && Math.random() < .2) { p.state = 'fight'; bubble(p, 'Моя тачка!!!', 2); } else if (p) bubble(p, pick(['Моя тачка!!!', 'Мелстрой, верни!', 'Ты чё творишь?!', 'Полиция!!!']), 2);
    addCrime(cop ? 'copAssault' : 'carjack', c.x, c.z);
    toast('🚗 Угнал: <b>' + c.T.name + '</b>', '', 1800); hype(2, 'steal');
  }
  c.driver = 'player'; c.ai = null; c.brake = 0; P.car = c; P.h.rd = null; sfx('door'); c.roadblock = false;
  camYaw = c.yaw; camDragT = 0; updControls();
  if (c.onEnter) c.onEnter(c);
}
function exitCar(force) {
  const c = P.car; if (!c) return;
  c.driver = null; P.car = null; c.thr = 0; c.brake = force ? 0 : 1; c.hand = false;
  let [x, z] = toWorld(c, c.T.W / 2 + .9, .4);
  if (pointBlocked(x, z)) [x, z] = toWorld(c, -c.T.W / 2 - .9, .4);
  P.x = x; P.z = z; P.y = groundY(P.x, P.z); P.vy = 0; P.air = false;
  P.yaw = c.yaw; camYaw = c.yaw; sfx('door'); updControls();
  setLoop('engine', 0); setLoop('engine2', 0); setLoop('skid', 0);
  if (force) { const s = speedOf(c); if (s > 6) { P.h.carMat = null; knockPlayer(c.vx * .6, 4, c.vz * .6); } }
}
function updPlayerCar(dt) {
  const c = P.car; const { mx, mz } = readMove();
  let thr = -mz, st = mx;
  if (input.gas) thr = 1; else if (input.brk) thr = -1;
  if (input.sl || input.sr) { P.steerBtn = clamp((P.steerBtn || 0) + ((input.sr ? 1 : 0) - (input.sl ? 1 : 0)) * dt * 5, -1, 1); st = P.steerBtn; } else P.steerBtn = 0;
  c.thr = Math.abs(thr) < .15 ? 0 : thr; c.steer = Math.abs(st) < .1 ? 0 : clamp(st * 1.15, -1, 1);
  c.hand = input.keys.Space || input.hand; c.brake = 0;
  // nitro
  P.nitro = P.nitro ?? 1; const boost = (input.nitro || input.keys.ShiftLeft) && P.nitro > .02 && c.ground && !c.dead;
  if (boost) { const nk = c.nitroK || 1; P.nitro = Math.max(0, P.nitro - dt * .28 / nk); const s0 = Math.sin(c.yaw), c0 = Math.cos(c.yaw); c.vx += s0 * c.T.acc * 1.4 * nk * dt; c.vz += c0 * c.T.acc * 1.4 * nk * dt; const [ex, ez] = toWorld(c, 0, -c.T.L / 2 - .3); fireP.emit(ex, c.y + .4, ez, -s0 * 8, .3, -c0 * 8, pick([0x4fc3f7, 0xffffff, 0x80d8ff]), 1.1, .18, 1, -.5); if (!P.nitroSnd) { sfx('nitro', .6); P.nitroSnd = true; } shakeT = Math.max(shakeT, .05); }
  else { P.nitro = Math.min(1, P.nitro + dt * .06); P.nitroSnd = false; }
  P.boost = boost; $('#bNitro').style.setProperty('--n', Math.round(P.nitro * 100) + '%');
  input.jump = false;
  P.x = c.x; P.z = c.z; P.y = c.y; P.speed = speedOf(c);
  const vF = fwdSpeed(c);
  if (AC) { const gear = Math.min(5, Math.floor(Math.abs(vF) / 11)); const rpm = (Math.abs(vF) - gear * 11) / 11; setLoop('engine', .06 + c.thr * .03, 50 + rpm * 70 + gear * 12 + (c.thr > 0 ? 10 : 0)); setLoop('engine2', .03, 25 + rpm * 35 + gear * 6); setLoop('skid', c.skid && c.ground ? .12 : 0); }
  if (camDragT <= 0 && !c.tumble) { const back = vF < -2; camYaw += angDiff(camYaw, back ? c.yaw : c.yaw + c.w * .25) * Math.min(1, dt * 2.6); }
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
    if (c.driver === 'npc' && c.ai && c.patrol && c.ai.mode === 'lane' && !c.dead) { // v10.3: patrols notice drunk drivers and pull them over
      c.ai.scanT = (c.ai.scanT || 0) - dt;
      if (c.ai.scanT <= 0) { c.ai.scanT = 2; const dc = cars.find(o => o.drunk && !o.dead && !o.removed && o.driver === 'npc' && o.ai && Math.hypot(o.x - c.x, o.z - c.z) < 45 && los(c.x, c.z, o.x, o.z)); if (dc) { c.ai.mode = 'pullover'; c.ai.tgt = dc; c.ai.t = 0; if (c.dh) bubble(c.dh, 'Водитель, прижмитесь к обочине!', 2.2); if (Math.hypot(c.x - P.x, c.z - P.z) < 60) toast('🚓 Патруль погнался за пьяным водителем', '', 1800); } }
    }
    if (c.driver === 'npc' && c.ai && c.ai.mode === 'pullover') {
      const t = c.ai.tgt; c.ai.t += dt;
      if (!t || t.removed || t.dead || t.driver !== 'npc' || c.ai.t > (c.ai.chase ? 130 : 40)) relane(c);
      else { const d = aiPursue(c, dt, c.ai.chase ? 1.15 : .75, t); if (d < 10 && !c.ai.chase) { c.thr = 0; c.brake = 1; t.ai.pulled = 12; if (!c.ai.caught) { c.ai.caught = GT.t; if (t.dh) bubble(t.dh, pick(['Начальник, я трезвый!', 'Это не моя машина!', 'Я только кефир пил!']), 2.4); setTimeout(() => { if (c.dh && !c.removed) bubble(c.dh, pick(['Дыхните!', 'Права и техпаспорт!', 'Выходим из машины!']), 2); }, 1800); } if (GT.t - c.ai.caught > 11) { t.drunk = false; c.ai.caught = 0; relane(c); } } }
    }
    else if (c.driver === 'npc' && c.ai) { if (c.ai.mode === 'angry') { c.ai.t -= dt; aiPursue(c, dt, .85); if (c.ai.t <= 0 || P.inside) c.ai.mode = 'flee', c.ai.t = 5; } else if (c.ai.mode === 'chase') aiPursue(c, dt); else if (c.ai.mode === 'hw') aiHW(c, dt); else if (c.ai.mode === 'tck') aiPursue(c, dt, 1.25, P.car ? null : { isPt: true, x: P.x, z: P.z }); else aiLane(c, dt); }
    else if (c.driver === 'cop') {
      // v10.3: cops chase the player only while someone sees him, otherwise they search around the last known place
      const lost = police.seenT > 2.5, srch = lost ? { isPt: true, x: police.lastX + Math.sin(GT.t * .25 + i) * searchR() * .5, z: police.lastZ + Math.cos(GT.t * .25 + i) * searchR() * .5 } : null;
      const d = aiPursue(c, dt, lost ? .7 : S.wanted <= 2 ? .85 : 1, srch);
      // ...and sometimes they mess up: skid, wrong turn, a sudden handbrake
      if (!c.oopsT && speedOf(c) > 12 && d > 15 && Math.random() < dt * .03) { c.oopsT = rand(.7, 1.2); c.oopsS = pick([-1, 1]); if (Math.hypot(c.x - P.x, c.z - P.z) < 70) { const r = pick(['📻 «Экипаж 0' + irand(1, 9) + ', нас занесло!»', '📻 «Он ушёл влево! Или вправо…»', '📻 «Кто брал ключи от мигалки?»']); toast(r, '', 1600); if (Math.random() < .4) chatMsg(pick(['менты в сугробе 😂', 'ПОЛИЦИЯ ЗАБЛУДИЛАСЬ', 'занос как у Мелстроя']), 'hot'); } }
      if (c.oopsT > 0) { c.oopsT -= dt; c.steer = c.oopsS; c.hand = true; c.thr = .6; if (c.oopsT <= 0) c.oopsT = 0; } if (!P.car && d < 13 && speedOf(c) < 3) { exitDriver(c); } if (P.car && speedOf(P.car) < 1.5 && d < 10) { c.slowT = (c.slowT || 0) + dt; if (c.slowT > 2.5) exitDriver(c); } if (S.wanted === 0) { c.driver = 'npc'; initLaneAI(c, Math.abs(Math.sin(c.yaw)) > .7 ? Math.sign(Math.sin(c.yaw)) : 0, Math.abs(Math.sin(c.yaw)) > .7 ? 0 : Math.sign(Math.cos(c.yaw))); } }
    else if (c.driver === 'racer') aiRace(c, dt);
    else if (c.driver !== 'player' && c.driver !== 'script') { c.thr = 0; c.brake = 1; c.steer = 0; c.hand = false; }
    if (CS.on && c.driver === 'npc' && Math.abs(c.x - P.x) + Math.abs(c.z - P.z) < 55) { c.thr = 0; c.brake = 1; }
    // v10.5: fast cars move in small steps and test other cars in between (at high speed they used to pass through)
    { const sp = speedOf(c), n = Math.min(5, Math.ceil(sp * dt / .55)); if (n > 1) { const nb = cars.filter(o => o !== c && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 30); for (let k = 0; k < n; k++) { carPhysics(c, dt / n); for (const o of nb) carVsCar(c, o); } } else carPhysics(c, dt); }
    carVsProps(c); carPotholes(c); carVsDrifts(c); carVsSnowmen(c); carTracks(c, dt); if (c.type === 'plow') plowWork(c, dt);
    placeCar(c, dt);
    if (c.dh) { c.dh.carMat = seatMatrix(c, c.dh.carMat || new THREE.Matrix4()); c.dh.anim.steer = c.steer; if (c.g.visible) animate(c.dh, dt); c.dh.visible = c.g.visible; }
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) carVsCar(cars[i], cars[j]);
  if (P.car) { P.h.carMat = seatMatrix(P.car, P.h.carMat || new THREE.Matrix4()); }
}

/* =================== POPULATION =================== */
const TRAFFIC_MIX = [['sedan', 36], ['taxi', 13], ['oka', 9], ['van', 8], ['sport', 6], ['uaz', 5], ['kamaz', 4], ['gelik', 3], ['limo', 2], ['bus', 3]];
function wpick(a) { let t = 0; for (const [, w] of a) t += w; let x = Math.random() * t; for (const [k, w] of a) if ((x -= w) <= 0) return k; return a[0][0]; }
let popT = 0;
function populate(dt) {
  if (P.inside || CS.on) return;
  popT -= dt; if (popT > 0) return; popT = .25;
  const near = (o, r) => Math.hypot(o.x - P.x, o.z - P.z) < r;
  for (let i = chars.length - 1; i >= 0; i--) { const c = chars[i]; if (c.keep) continue; if ((c.dead && c.deadT > 30 && !near(c, 40)) || !near(c, 140)) removeChar(c); }
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.keep || c === P.car || c.owned) continue; if (!near(c, 180)) removeCar(c); }
  const peds = chars.filter(c => c.kind === 'ped' && !c.dead).length;
  const want = (TOD.night > .6 ? 34 : TOD.rain > .5 ? 38 : 62) * (isMobile ? .85 : 1.1) * crowdK; // v11.1: busier streets
  if (peds < want) {
    for (let t = 0; t < (peds < want * .6 ? 9 : 5); t++) {
      const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 35 || d > 100) continue;
      _v.set(n.x, 1, n.z).project(camera); if (d < 70 && _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05) continue;
      const c = spawnChar('ped', n.x, n.z); c.node = c.target = NAV.indexOf(n); break;
    }
  }
  const traffic = cars.filter(c => c.driver === 'npc').length;
  if (traffic < Math.round((isMobile ? 22 : 30) * crowdK)) spawnTraffic(wpick(TRAFFIC_MIX), P.x, P.z, 55, 150);
  const parked = cars.filter(c => !c.driver && !c.owned && !c.dead && !c.roadblock).length;
  if (parked < 10) { const s = pick(parkSpots); const d = Math.hypot(s.x - P.x, s.z - P.z); if (d > 40 && d < 130 && !cars.some(c => Math.hypot(c.x - s.x, c.z - s.z) < 6)) { _v.set(s.x, 1, s.z).project(camera); if (!(d < 80 && _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1)) { const c = makeCar(pick(['sedan', 'sedan', 'sedan', 'oka', 'oka', 'uaz', 'sport', 'van', 'taxi', 'gelik', 'limo'])); c.x = s.x; c.z = s.z; c.yaw = s.yaw; c.y = groundY(s.x, s.z); c.brake = 1; cars.push(c); } } }
  if (S.wanted === 0) {
    for (const c of chars) if ((c.kind === 'cop' || c.kind === 'swat') && !c.keep && !near(c, 45)) { removeChar(c); break; }
    for (const c of cars) if (c.roadblock && !near(c, 60)) { removeCar(c); break; }
  }
  updGangs();
  // winter life: janitors, snowplows, kids, dogs
  const jan = chars.filter(c => c.job === 'janitor' && !c.dead).length;
  if (jan < 3) { const n = NAV[irand(0, NAV.length - 1)], d = Math.hypot(n.x - P.x, n.z - P.z); if (d > 35 && d < 90) { const j = spawnChar('ped', n.x, n.z, { shovel: true, vest: 0xff6d00, hat: 'ushanka', winter: false }); j.job = 'janitor'; j.node = j.target = NAV.indexOf(n); } }
  if (cars.filter(c => c.type === 'plow').length < 2) spawnTraffic('plow', P.x, P.z, 60, 140);
  const kidGroups = new Set(chars.filter(c => c.job === 'kid' && !c.dead).map(c => c.group));
  if (kidGroups.size < 2) { const n = NAV[irand(0, NAV.length - 1)], d = Math.hypot(n.x - P.x, n.z - P.z); if (d > 40 && d < 100) spawnKidGroup(n.x, n.z); }
  for (const g of kidGroups) if (g && Math.hypot(g.x - P.x, g.z - P.z) > 130) g.kids.forEach(k => k.removed || removeChar(k));
  if (dogs.length < 5) { const o = chars.find(c => c.kind === 'ped' && !c.job && !c.dog && !c.dead && c.state === 'walk' && Math.hypot(c.x - P.x, c.z - P.z) > 30); if (o) makeDog(o); }
}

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
  const qn = { low: 'низкая', med: 'средняя', high: 'высокая' };
  return [
    ['music', '🎵', 'Музыка', SET.music === 0 ? 'выкл' : SET.music === 1 ? 'в машине' : 'везде', () => { SET.music = ((SET.music ?? 2) + 1) % 3; saveSet(); }],
    ['gfx', '🎨', 'Графика', qn[QUAL] + ' · перезапуск', () => { const n = { low: 'med', med: 'high', high: 'low' }[QUAL]; localStorage.setItem('gm2qual', n); if (playing) save(); location.reload(); }],
    ['car', '🚗', 'Руль', SET.carCtrl === 'buttons' ? 'кнопки' : 'джойстик', () => { SET.carCtrl = SET.carCtrl === 'buttons' ? 'joy' : 'buttons'; saveSet(); }],
    ['sens', '🎯', 'Камера', 'чувств. ' + SET.sens.toFixed(2), () => { SET.sens = SET.sens >= 2 ? .5 : +(SET.sens + .25).toFixed(2); saveSet(); }],
    ['vol', '🔊', 'Звук', Math.round(SET.vol * 100) + '%', () => { SET.vol = SET.vol >= 1 ? 0 : +(SET.vol + .2).toFixed(1); saveSet(); }],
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
    <div style="color:#fff6;font:600 11px Rubik;margin-top:8px">Grand of Melstroy 2 · v11.2</div></div>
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

/* =================== MISSIONS =================== */
const missionHook = {};
let mission = null; const objMarker = makeMarker(0xffd54a, 2.2); objMarker.visible = false;
const callEl = $('#call');
function phone(text, then) {
  sfx('ring'); callEl.querySelector('.txt').textContent = text; callEl.style.display = 'flex';
  const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); then && then(); };
}
let objSub = '';
let storyObj = null;
function setObj(text, x, z, sub) { if (!setObj.job) storyObj = [text, x, z, sub]; if (sub !== undefined) objSub = sub; if (!text) objSub = ''; $('#mission').style.display = text ? 'block' : 'none'; $('#mission span').textContent = text || ''; $('#mission em').textContent = objSub; if (x !== undefined && x !== null) { objMarker.visible = !CS.on; objMarker.position.set(x, groundY(x, z) + 1.2, z); objMarker.userData.x = x; objMarker.userData.z = z; objMarker.userData.has = true; } else { objMarker.visible = false; objMarker.userData.has = false; } }
const nearXZ = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
/* =================== HUD =================== */
function updHud() {
  $('#money').textContent = '₽' + fmt(S.money);
  let st = ''; for (let i = 0; i < 5; i++) st += `<span class="${i < S.wanted ? 'on' : 'off'}">★</span>`; $('#stars').innerHTML = st;
  const W = WEAPONS[S.cur]; $('#weap').innerHTML = `<b>${W.icon}</b><span>${W.name}${W.melee ? '' : ' · ' + (S.ammo[S.cur] || 0)}</span>`;
  $('#hpRing').style.strokeDashoffset = 408 * (1 - clamp(S.hp, 0, 100) / 100); $('#hpRing').style.stroke = S.hp < 30 ? '#ff4d5e' : '#6dff9a'; $('#arRing').style.strokeDashoffset = 374 * (1 - clamp(S.armor, 0, 100) / 100);
}
function updControls() {
  const inCar = !!P.car; document.body.classList.toggle('car', inCar);
  $('#bHorn').style.display = inCar ? '' : 'none';
}
const spC = $('#speedoC'), spG = spC.getContext('2d');
function drawSpeedo() {
  const c = P.car; if (!c) return; const v = Math.abs(fwdSpeed(c)) * 3.6, W = 300, H = 184, cx = 150, cy = 160, R = 128;
  spG.clearRect(0, 0, W, H); spG.lineCap = 'round';
  spG.lineWidth = 14; spG.strokeStyle = 'rgba(10,16,30,.55)'; spG.beginPath(); spG.arc(cx, cy, R, Math.PI, 0); spG.stroke();
  const k = clamp(v / 240, 0, 1), gr = spG.createLinearGradient(30, 0, 270, 0); gr.addColorStop(0, '#7cf7ff'); gr.addColorStop(.6, '#ffd54a'); gr.addColorStop(1, '#ff4d5e');
  spG.strokeStyle = gr; spG.lineWidth = 10; spG.beginPath(); spG.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * k); spG.stroke();
  spG.strokeStyle = 'rgba(255,255,255,.4)'; spG.lineWidth = 2; for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; spG.beginPath(); spG.moveTo(cx + Math.cos(a) * (R - 16), cy + Math.sin(a) * (R - 16)); spG.lineTo(cx + Math.cos(a) * (R - 24), cy + Math.sin(a) * (R - 24)); spG.stroke(); }
  spG.fillStyle = '#fff'; spG.textAlign = 'center'; spG.font = '64px Russo, Rubik'; spG.shadowColor = '#000'; spG.shadowBlur = 8; spG.fillText(Math.round(v), cx, cy - 18); spG.shadowBlur = 0;
  spG.font = '700 20px Rubik'; spG.fillStyle = 'rgba(255,255,255,.75)'; spG.fillText('км/ч', cx, cy + 8);
  spG.fillStyle = 'rgba(255,255,255,.2)'; spG.fillRect(60, cy + 16, 180, 6); spG.fillStyle = c.hp < c.T.hp * .3 ? '#ff4d5e' : '#6dff9a'; spG.fillRect(60, cy + 16, 180 * clamp(c.hp / c.T.hp, 0, 1), 6);
  if (P.boost) { spG.fillStyle = '#7cf7ff'; spG.font = '700 18px Rubik'; spG.fillText('НИТРО', cx, 40); }
}
const clockEl = $('#clock');
function updMiniHud() {
  const h = Math.floor(TOD.t * 24), m = Math.floor((TOD.t * 24 - h) * 60); clockEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${TOD.snow > .3 ? '❄️' : TOD.night > .5 ? '🌙' : '☀️'}`;
  if (P.car) drawSpeedo();
  $('#bFire').style.display = P.car && (WEAPONS[S.cur].melee || WEAPONS[S.cur].rocket) ? 'none' : '';
}

/* =================== MINIMAP =================== */
const mapC = $('#map'), mg = mapC.getContext('2d');
const mapBase = document.createElement('canvas'); const MB = 1800, MS = MB / (2 * LIMIT);
mapBase.width = mapBase.height = MB;
{
  const g = mapBase.getContext('2d'); g.fillStyle = '#5f8f4a'; g.fillRect(0, 0, MB, MB);
  const tx = v => (v + LIMIT) * MS;
  g.fillStyle = '#3c4048'; g.fillRect(tx(-HALF - 7), tx(-HALF - 7), (2 * HALF + 14) * MS, (2 * HALF + 14) * MS);
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) { const sp = special[bx + ',' + bz]; g.fillStyle = sp && sp.startsWith('park') ? '#6fae55' : gangZone(blockMin(bx), blockMin(bz)) ? '#a98f8f' : '#9e9a92'; g.fillRect(tx(blockMin(bx)), tx(blockMin(bz)), BLK * MS, BLK * MS); }
  g.fillStyle = '#d5cfc2'; for (const b of colliders) if (b.h > 2 && Math.abs(b.minx) < LIMIT && b.maxx - b.minx < 80 && b.maxx - b.minx > 2) g.fillRect(tx(b.minx), tx(b.minz), (b.maxx - b.minx) * MS, (b.maxz - b.minz) * MS);
}
let mapT = 0;
function drawMap() {
  const W = mapC.width, sc = P.car ? 1.5 : 2.2, R = W / 2;
  mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(R, R, R, 0, 7); mg.clip();
  mg.fillStyle = '#5f8f4a'; mg.fillRect(0, 0, W, W);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  mg.translate(R, R); mg.rotate(camYaw - Math.PI); mg.scale(sc, sc);
  mg.drawImage(mapBase, -LIMIT - px, -LIMIT - pz, 2 * LIMIT, 2 * LIMIT);
  drawRoute(mg, px, pz, sc);
  if (S.wanted > 0 && police.seenT > 1) { mg.strokeStyle = 'rgba(255,60,60,.9)'; mg.fillStyle = 'rgba(255,40,40,.13)'; mg.lineWidth = 2 / sc; mg.beginPath(); mg.arc(police.lastX - px, police.lastZ - pz, searchR(), 0, 7); mg.fill(); mg.stroke(); }
  const dot = (x, z, col, r = 5) => { mg.fillStyle = col; mg.beginPath(); mg.arc(x - px, z - pz, r / sc, 0, 7); mg.fill(); mg.strokeStyle = '#000'; mg.lineWidth = 1.5 / sc; mg.stroke(); };
  const mr = (R + 10) / sc; for (const d of doors) { if (Math.abs(d.x - px) > mr || Math.abs(d.z - pz) > mr) continue; if (d.shop === 'guns') dot(d.x, d.z, '#ff5252', 6); else if (d.kind === 'shop') dot(d.x, d.z, '#29b6f6', 4); else if (d.kind === 'mansion') dot(d.x, d.z, '#ffd54a', 8); }
  for (const c of cars) if (c.owned && c !== P.car) dot(c.x, c.z, '#7CFC6A', 5); else if (c.driver === 'cop') dot(c.x, c.z, GT.t % .5 < .25 ? '#ff1744' : '#2979ff', 5);
  for (const c of chars) if (!c.dead && (c.kind === 'enemy' || (c.kind === 'gang' && c.aggro) || ((c.kind === 'cop' || c.kind === 'swat') && S.wanted > 0))) dot(c.x, c.z, c.kind === 'cop' || c.kind === 'swat' ? '#448aff' : '#ff5252', 4);
  if (heli) dot(heli.x, heli.z, '#2979ff', 7);
  dot(GARAGE.x, GARAGE.z, '#00e676', 6); if (RACE.start && !RACE.on) dot(RACE.start.x, RACE.start.z, '#ff1744', 6); if (GPS.wp) dot(GPS.wp.x, GPS.wp.z, '#e040fb', 7);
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
  if (nearRaceStart()) return { label: 'ГОНКА', icon: '🏁', fn: startRace };
  if (P.car) return P.car.tumble && !P.car.flipped && (P.car.tumT || 0) < 1 ? null : { label: P.car.flipped ? 'ВЫЛЕЗТИ' : 'ВЫЙТИ', icon: '🚪', fn: () => exitCar() };
  if (P.inside) { for (const s of P.inside.spots) if (nearXZ(s.x, s.z, 1.6)) return s; return null; }
  for (const d of doors) if (d.kind !== 'none' && nearXZ(d.x, d.z, 2.2)) return { label: d.kind === 'mansion' ? 'ДОМОЙ' : 'ВОЙТИ', icon: (DOOR_ICON[d.kind === 'shop' ? d.shop : d.kind] || DOOR_ICON.house)[0], fn: () => enterInterior(d) };
  for (const fc of cars) if (fc.flipped && !fc.dead && !fc.burnT && nearXZ(fc.x, fc.z, 3.5)) return { label: 'ПЕРЕВЕРНУТЬ', icon: '🔄', fn: () => unflipCar(fc) };
  const fn = nearFan(); if (fn) return { label: 'СЕЛФИ', icon: '🤳', fn: doSelfie };
  const bg = nearBeggar(); if (bg) return { label: 'ПОДАТЬ 100₽', icon: '🙏', fn: () => giveBeggar(bg) };
  const kk = nearKiosk(); if (kk) return { label: 'КУПИТЬ', icon: '🛒', fn: () => useKiosk(kk) };
  const bk = nearBusker(); if (bk) return { label: 'ДОНАТ 50₽', icon: '🎸', fn: donateBusker };
  const c = nearestCar(); if (c && !c.tumble) return { label: c.driver ? 'УГНАТЬ' : 'СЕСТЬ', icon: '🚗', fn: () => enterCar(c), car: c };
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
let titleA = 0, camLast = null, camSnap = false, camFy = 0;
function updCamera(dt) {
  if (window.__camO) { const o = window.__camO; camera.position.set(o[0], o[1], o[2]); camera.lookAt(o[3], o[4], o[5]); return; }
  if (!playing) { const Y = POI.yolka || POI.park; titleA += dt * .06; camera.position.set(Y.x + Math.sin(titleA) * 48, 16 + Math.sin(titleA * .7) * 4, Y.z + Math.cos(titleA) * 48); camera.lookAt(Y.x, 7, Y.z); return; }
  if (CS.on && updCutCam()) return;
  camDragT -= dt;
  const inCar = !!P.car;
  let tx = P.x, ty = P.y + 1.6, tz = P.z;
  if (P.downT > 0 && P.h.rd) { const p = P.h.rd.pts[2].p; tx = p.x; ty = p.y + .6; tz = p.z; }
  // v10: teleport (interior, respawn, taxi…) → snap instead of flying the camera through the city
  let jump = !camLast || Math.hypot(tx - camLast.x, tz - camLast.z) > 8 || camSnap; camSnap = false;
  if (!camLast) camLast = V3(); camLast.set(tx, ty, tz);
  // ragdoll body bounces: smooth the focus height a bit
  camFy = jump || !(P.downT > 0) ? ty : lerp(camFy, ty, Math.min(1, dt * 7)); ty = camFy;
  if (inCar) ty = P.car.y + 1.9;
  const sp = inCar ? speedOf(P.car) : 0;
  const dist = inCar ? 7.5 + P.car.T.L * .4 + sp * .06 : P.inside ? 4 : (P.aimT > 0 && S.cur !== 'fist' ? 4.2 : 5.2);
  if (inCar && camDragT <= 0) camPitch = lerp(camPitch, .2, dt * 1.5);
  const pitch = camPitch;
  // v10.1 phones: while running, the camera slowly swings in behind Мелстрой (no need to swipe all the time)
  if (!inCar && isMobile && !document.pointerLockElement && camDragT <= 0 && !P.auto && P.aimT <= 0 && P.speed > 2 && P.downT <= 0) {
    const df = angDiff(camYaw, P.yaw); if (Math.abs(df) < 2.3) camYaw += df * Math.min(1, dt * 1.1 * Math.min(1, P.speed / 6));
  }
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const side = !inCar && P.aimT > 0 ? .6 : 0; tx += -Math.cos(camYaw) * side * -1 * 0 + Math.cos(camYaw) * side * -1; tz += Math.sin(camYaw) * side;
  let d = dist;
  const I = P.inside, inB = (x, z) => !I || (Math.abs(x - I.X) < I.W / 2 - .35 && Math.abs(z - I.Z) < I.D / 2 - .35);
  // v10.2: on foot the camera also stays out of cars (it used to pass through them and the car seemed to blink)
  const nearCars = inCar ? [] : cars.filter(c => Math.abs(c.x - tx) < 9 && Math.abs(c.z - tz) < 9 && !c.removed);
  const carHit = (x, z, y) => { for (const c of nearCars) { if (y > c.y + (c.T.roof || 1.6) + .25) continue; const [lx, lz] = toLocal(c, x, z); if (Math.abs(lx) < c.T.W / 2 + .3 && Math.abs(lz) < c.T.L / 2 + .3) return true; } return false; };
  const blk = (x, z, y) => !inB(x, z) || camBlocked(x, z, y) || (nearCars.length && carHit(x, z, y));
  for (let s = 1; s <= 14; s++) { const t = dist * s / 14; const cx = tx - fx * t * Math.cos(pitch), cz = tz - fz * t * Math.cos(pitch), cy = ty + t * Math.sin(pitch); if (blk(cx, cz, cy) || blk(cx + .3, cz + .3, cy) || blk(cx - .3, cz - .3, cy) || blk(cx + .3, cz - .3, cy) || blk(cx - .3, cz + .3, cy)) { d = Math.max(.9, t - .55); break; } }
  camDist = jump ? d : lerp(camDist || d, d, d < camDist ? 1 : Math.min(1, dt * 3));
  let py = ty + camDist * Math.sin(pitch);
  let px = tx - fx * camDist * Math.cos(pitch), pz = tz - fz * camDist * Math.cos(pitch);
  if (blk(px, pz, py)) { px = tx - fx * .4; pz = tz - fz * .4; py = ty + 1.3; } // jammed into a corner: look from above the head
  if (!inCar && !P.inside) py += clamp((3.4 - camDist) / 1.8, 0, 1) * 1.6; // pushed against a wall: rise over the shoulder
  if (P.inside) py = Math.min(py, 3.7);
  py = Math.max(py, groundY(px, pz) + .35);
  camPos.set(px, py, pz);
  if (shakeT > 0) { shakeT -= dt; camPos.x += rand(-.3, .3) * shakeT; camPos.y += rand(-.3, .3) * shakeT; }
  // v10.6 safety net: whatever happened, a camera far away from Мелстрой jumps back behind him
  if (!jump && Math.hypot(camera.position.x - tx, camera.position.z - tz) > camDist + 7) jump = true;
  if (jump) camera.position.copy(camPos);
  else {
    camera.position.lerp(camPos, Math.min(1, dt * (inCar ? 12 : 18)));
    // the smoothed position may cut a wall corner while turning: never leave it inside geometry
    const cp = camera.position; if (blk(cp.x, cp.z, cp.y) || cp.y < groundY(cp.x, cp.z) + .25) cp.copy(camPos);
  }
  camTgt.set(tx + fx * 2, ty + .1 - (pitch - .26) * 1.2, tz + fz * 2);
  camera.lookAt(camTgt);
  if (P.drunkT > 0) { const k = Math.min(1, P.drunkT / 10); camera.rotateZ(Math.sin(GT.t * 1.1) * .09 * k); camera.position.y += Math.sin(GT.t * .8) * .25 * k; if (P.car) P.car.steer += Math.sin(GT.t * 1.3) * .25 * k; P.drunkT -= P.car ? dt : 0; }
  const baseFov = camera.aspect > 1.8 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(31)) * 1.78 / camera.aspect)) : 62; // wide phones: same horizontal view, no fish-eye
  const fov = baseFov + (inCar ? clamp(sp - 15, 0, 40) * .25 + (P.boost ? 8 : 0) : 0); if (Math.abs(camera.fov - fov) > .1) { camera.fov = lerp(camera.fov, fov, dt * 3); camera.updateProjectionMatrix(); }
  if (!inCar && P.aimT > 0 && S.cur === 'sniper') camera.fov = lerp(camera.fov, 26, Math.min(1, dt * 8)), camera.updateProjectionMatrix(); // scope zoom
}

/* =================== DEATH =================== */
function die(kind) {
  if (kind === 'busted' && !P.bribeAsked && S.wanted <= 3) { P.bribeAsked = true; setTimeout(() => { P.bribeAsked = false; }, 25000); if (offerBribe()) return; }
  if (P.dead) return; P.dead = true; input.fire = false; abortMission('death');
  if (P.car) exitCar(true);
  if (kind === 'wasted' && !P.h.rd) startRagdoll(P.h, rand(-2, 2), 1, rand(-2, 2), rand(-1, 1));
  if (kind === 'busted') P.h.anim.mode = 'cuffed';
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
let weatherT = 90;
function updWeather(dt) {
  weatherT -= dt; if (weatherT <= 0) { weatherT = rand(120, 260); TOD.weather = pick(['snow', 'snow', 'heavy', 'clear']); }
  const tgt = { snow: .55, heavy: 1, clear: .05 }[TOD.weather] ?? .5;
  TOD.snow = lerp(TOD.snow, tgt, dt * .06); TOD.rain = 0;
  setLoop('wind', clamp(TOD.snow * .05, 0, .06) * (P.inside ? .2 : 1), 380 + Math.sin(GT.t * .3) * 120);
}
/* =================== MAIN LOOP =================== */
let playing = false, last = performance.now(), saveT = 0, fpsAcc = 0, fpsN = 0, FPS = 60;
function step(dt) {
  // v10.5 watchdog: if a cutscene got stuck (an actor was shot mid-scene) and you keep pushing the stick, give the camera back
  if (CS.on) { CS.wdT = (CS.wdT || 0) + dt; CS.push = Math.abs(input.mx) + Math.abs(input.mz) > .4 ? (CS.push || 0) + dt : 0; if (CS.push > 2.5 || CS.wdT > 90) { CS.push = 0; csEnd(true); toast('🎬 Сцена пропущена', '', 1200); } } else { CS.wdT = 0; CS.push = 0; }
  if (paused || !playing) return;
  GT.t += dt;
  const hideMk = CS.on; updDoorIcons(dt, hideMk); if (P.inside) for (const sp of P.inside.spots) if (sp.mk) sp.mk.visible = !hideMk; objMarker.userData.hide = hideMk; if (hideMk) objMarker.visible = false;
  if (CS.on) { if (P.car) { P.car.thr = 0; P.car.brake = 1; P.car.steer = 0; } crossEl.style.display = 'none'; actBtn.style.display = 'none'; curAct = null; }
  else if (!P.dead && !menuOpen) {
    if (P.car) updPlayerCar(dt); else updPlayerFoot(dt);
    if (!P.inside && P.downT <= 0) playerCombat(dt); else crossEl.style.display = 'none';
    updAction();
  } else if (P.dead && P.h.rd) { stepRagdoll(P.h, dt); }
  for (const c of chars) updChar(c, dt);
  wheelI = 0; updCars(dt);
  if (P.car) { P.x = P.car.x; P.z = P.car.z; P.y = P.car.y; }
  updProps(dt); updRockets(dt);
  updPolice(dt); populate(dt); updCash(dt); updStory(dt); tickActors(dt); updLife(dt); updShells(dt); updLife2(dt); updGPS(dt); updGarage(dt); updRace(dt); updPart1(dt); updFun(dt); updAction105(dt); updWorld(dt); updZones(dt); updRegion(dt); updDistrictGangs(dt); updTCK(dt); updDrifts(dt); updFireworks(dt); updJob(dt); updPickups(dt); updStream(dt); updWeather(dt);
  if (P.inside) for (const n of P.inside.npcs) { n.anim.mode = n.cow ? 'cower' : 'idle'; animate(n, dt); }
  if (gunfireT > 0) gunfireT -= dt;
  if (hurtFlash > 0) { hurtFlash -= dt; if (hurtFlash <= 0) $('#flash').style.opacity = 0; }
  if (S.energy > 0) S.energy -= dt;
  if (streamCd > 0) streamCd -= dt;
  if (objMarker.visible) { objMarker.material.opacity = .3 + Math.sin(GT.t * 4) * .1; objMarker.rotation.y += dt * 2; objMarker.userData.ar.position.y = 3.2 + Math.sin(GT.t * 3) * .3; }
  if (S.wanted > 0) { const bl = police.seenT > 2 && Math.floor(GT.t * 3) % 2; $('#stars').style.opacity = bl ? .35 : 1; } else $('#stars').style.opacity = 1;
  if (flashLight.intensity > 0) flashLight.intensity = Math.max(0, flashLight.intensity - dt * 900);
  saveT += dt; if (saveT > 20) { saveT = 0; save(); }
}
let headSpot = null;
if (Q.pbr) { headSpot = new THREE.SpotLight(0xfff2d0, 0, 45, .55, .5, 1.2); scene.add(headSpot); scene.add(headSpot.target); } // created up front: a light added later recompiles every shader
function updHeadlight() {
  if (!Q.pbr) return;
  if (!headSpot) { headSpot = new THREE.SpotLight(0xfff2d0, 0, 45, .55, .5, 1.2); scene.add(headSpot); scene.add(headSpot.target); }
  const c = P.car; const on = c && !c.dead && TOD.night > .15 && c.hl.visible;
  headSpot.intensity = on ? 900 * TOD.night : 0;
  if (on) { const [x, z] = toWorld(c, 0, c.T.L / 2); headSpot.position.set(x, c.y + .9, z); const [tx, tz] = toWorld(c, 0, c.T.L / 2 + 15); headSpot.target.position.set(tx, c.y, tz); }
}
function renderFrame(dt) {
  if (!playing) GT.t += dt;
  updCamera(dt);
  updSky(playing && !paused ? dt : 0, camera.position.x, camera.position.z);
  if (!playing) { const n = TOD.night; }
  updLights(); updBubbles(dt); updChunks(dt); smokeP.update(dt); fireP.update(dt); updTracers(dt); updRain(dt, camera.position.x, camera.position.y, camera.position.z);
  collectGlows(); garlandGlows(); flushGlow(); flushWheels(); flushTracks(); updSnowfall(); flushSnow(dt);
  renderHumans();
  if (playing) { mapT -= dt; if (mapT <= 0) { mapT = isMobile ? .05 : 0; drawMap(); } updMiniHud(); }
  SH.time.value = GT.t; updEnv(dt); updPost(); updHeadlight();
  if (waterMat.normalMap) { waterMat.normalMap.offset.x = GT.t * .03; waterMat.normalMap.offset.y = GT.t * .02; }
  if (Q.shadow && !renderer.shadowMap.autoUpdate) { if (++shadowFrame >= shadowEvery) { shadowFrame = 0; renderer.shadowMap.needsUpdate = true; } }
  if (composer) composer.render(dt); else renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (TEST && window.__manual) return;
  step(dt); updMusic(dt); renderFrame(dt);
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { FPS = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; adaptQuality(); }
}
// adaptive resolution: keep the game smooth on weak phones
let curPR = renderer.getPixelRatio(), slowS = 0, fastS = 0, perfStep = 0;
// v11.1: aim for a steady 60 fps. Every 2 slow seconds one cheap thing goes; resolution is the last resort.
const PERF_LADDER = [
  () => { if (!composer || !Q.msaa) return false; for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = 0; rt.dispose(); } Q.msaa = 0; return true; },
  () => { if (crowdK <= .8) return false; crowdK = .8; return true; },
  () => { if (!bloomPass || !bloomPass.enabled) return false; bloomPass.enabled = false; return true; },
  () => { if (!Q.shadow || shadowEvery >= 3) return false; shadowEvery = 3; renderer.shadowMap.autoUpdate = false; if (sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } return true; },
  () => { if (curPR <= 1.2) return false; curPR = Math.max(1.2, curPR - .2); setPR(); return true; },
  () => { if (wFar <= 520) return false; wFar = 520; camera.far = 1200; camera.updateProjectionMatrix(); crowdK = .65; return true; },
  () => { if (curPR <= 1) return false; curPR = Math.max(1, curPR - .1); setPR(); return true; },
  () => { if (crowdK <= .5) return false; crowdK = .5; return true; },
  () => { if (curPR <= .75) return false; curPR = Math.max(.75, curPR - .1); setPR(); return true; },
];
function adaptQuality() {
  if (!playing || paused || document.hidden) return;
  if (FPS < 54) { slowS++; fastS = 0; } else if (FPS > 59) { fastS++; slowS = 0; } else { slowS = Math.max(0, slowS - 1); fastS = 0; }
  if (slowS >= 2) { slowS = 0; for (let i = 0; i < PERF_LADDER.length; i++) if (PERF_LADDER[i]()) { perfStep = Math.max(perfStep, i + 1); break; } }
  if (fastS >= 6) { fastS = 0;
    if (crowdK < .8) crowdK = Math.min(1, crowdK + .1);
    else if (curPR < Math.min(devicePixelRatio, Q.pr) - .05) { curPR = Math.min(Q.pr, curPR + .1); setPR(); }
    else if (crowdK < 1) crowdK = Math.min(1, crowdK + .1); }
}
function setPR() { renderer.setPixelRatio(curPR); if (composer) composer.setPixelRatio(curPR); resize(); }


/* =================== WINTER: snow map painting =================== */
const STAMP_N = 900;
const stampGeo = new THREE.BufferGeometry();
const stPos = new Float32Array(STAMP_N * 4 * 3), stUV = new Float32Array(STAMP_N * 4 * 2), stVal = new Float32Array(STAMP_N * 4), stA = new Float32Array(STAMP_N * 4), stShape = new Float32Array(STAMP_N * 4);
{ const idx = []; for (let i = 0; i < STAMP_N; i++) { const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); stUV.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); } stampGeo.setIndex(idx); }
stampGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3)); stampGeo.setAttribute('uv', new THREE.BufferAttribute(stUV, 2));
stampGeo.setAttribute('val', new THREE.BufferAttribute(stVal, 1)); stampGeo.setAttribute('alpha', new THREE.BufferAttribute(stA, 1)); stampGeo.setAttribute('shape', new THREE.BufferAttribute(stShape, 1));
const stampMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'attribute float val; attribute float alpha; attribute float shape; varying vec2 vUv; varying float vV, vA, vS; void main(){ vUv = uv; vV = val; vA = alpha; vS = shape; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'varying vec2 vUv; varying float vV, vA, vS; void main(){ float d = vS < .5 ? length(vUv) : max(abs(vUv.x), abs(vUv.y)); float a = vA * (1. - smoothstep(.55, 1., d)); gl_FragColor = vec4(vec3(vV), a); }' });
const stampMesh = new THREE.Mesh(stampGeo, stampMat); stampMesh.frustumCulled = false;
const stampScene = new THREE.Scene(); stampScene.add(stampMesh);
const refillMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
const refillMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), refillMat); refillMesh.frustumCulled = false;
const refillScene = new THREE.Scene(); refillScene.add(refillMesh);
const snowCam = new THREE.Camera();
let stN = 0;
// stamp: centre (x,z), half sizes (hw across, hl along), rotation yaw, target value, alpha, shape 0=round 1=rect
function stamp(x, z, hw, hl, yaw, val, alpha, shape = 0) {
  if (stN >= STAMP_N) return; const i = stN++, E = SNOW.ext;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]];
  for (let k = 0; k < 4; k++) { const [lx, lz] = corners[k]; const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c; stPos[(i * 4 + k) * 3] = wx / E; stPos[(i * 4 + k) * 3 + 1] = wz / E; stPos[(i * 4 + k) * 3 + 2] = 0; stVal[i * 4 + k] = val; stA[i * 4 + k] = alpha; stShape[i * 4 + k] = shape; }
}
let refillAcc = 0;
function flushSnow(dt) {
  const prevT = renderer.getRenderTarget(), prevAC = renderer.autoClear;
  renderer.autoClear = false;
  refillAcc += dt * TOD.snow;
  if (refillAcc > 1.2) { refillMat.opacity = .014 * Math.min(2, refillAcc / 1.2); refillAcc = 0; renderer.setRenderTarget(SNOW.rt); renderer.render(refillScene, snowCam); }
  if (stN) {
    stampGeo.setDrawRange(0, stN * 6);
    for (const k of ['position', 'val', 'alpha', 'shape']) stampGeo.attributes[k].needsUpdate = true;
    renderer.setRenderTarget(SNOW.rt); renderer.render(stampScene, snowCam); stN = 0;
  }
  renderer.setRenderTarget(prevT); renderer.autoClear = prevAC;
}
function initSnowMap() {
  const prevT = renderer.getRenderTarget(); const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(SNOW.rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.setClearColor(cc, ca); renderer.setRenderTarget(prevT);
  // roads: lanes partly cleared, slush in wheel tracks
  for (let i = 0; i <= NB; i++) {
    const p = roadPos(i);
    for (const off of [-LANE, LANE]) { stamp(p + off, 0, 1.9, HALF + 7, 0, .12, .85, 1); stamp(0, p + off, 1.9, HALF + 7, Math.PI / 2, .12, .85, 1); if (stN > STAMP_N - 20) flushSnow(0); }
    for (const off of [-LANE - .9, -LANE + .9, LANE - .9, LANE + .9]) { stamp(p + off, 0, .35, HALF + 7, 0, .02, .9, 1); stamp(0, p + off, .35, HALF + 7, Math.PI / 2, .02, .9, 1); }
    flushSnow(0);
  }
  // intersections cleared
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) { stamp(roadPos(i), roadPos(j), 6.5, 6.5, 0, .1, .7, 1); if (stN > STAMP_N - 5) flushSnow(0); }
  // trodden sidewalk paths
  for (const n of NAV) for (const e of n.nb) { const m = NAV[e.n]; if (m.x < n.x || m.z < n.z) continue; const L = Math.hypot(m.x - n.x, m.z - n.z); stamp((n.x + m.x) / 2, (n.z + m.z) / 2, .9, L / 2, Math.atan2(m.x - n.x, m.z - n.z), .35, .6, 1); if (stN > STAMP_N - 5) flushSnow(0); }
  flushSnow(0);
}

/* =================== FOOTPRINTS =================== */
const printTex = canvasTex(32, 64, (g) => { g.clearRect(0, 0, 32, 64); g.fillStyle = 'rgba(70,85,110,.55)'; g.beginPath(); g.ellipse(16, 20, 9, 14, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(16, 48, 7, 9, 0, 0, 7); g.fill(); }, false);
const printD = new DecalPool(700, printTex, { opacity: .8 });
const _stepState = new WeakMap();
function footprints(h, x, z, yaw, speed, big = 1) {
  if (speed < .5) return;
  const ph = Math.sin(h.anim.ph), prev = _stepState.get(h) ?? ph; _stepState.set(h, ph);
  if ((prev < 0) === (ph < 0)) return;
  const side = ph < 0 ? -1 : 1, s = Math.sin(yaw), c = Math.cos(yaw);
  const fx = x + c * .13 * side * -1 + s * .1, fz = z - s * .13 * side * -1 + c * .1;
  _o.position.set(fx, groundY(fx, fz) + .025, fz); _o.rotation.set(-Math.PI / 2, 0, yaw + Math.PI); _o.scale.set(.16 * big, .32 * big, 1); _o.updateMatrix();
  printD.m.setMatrixAt(printD.i, _o.matrix); printD.m.instanceMatrix.needsUpdate = true; printD.i = (printD.i + 1) % printD.n;
  stamp(fx, fz, .22, .22, 0, .55, .12, 0);
  if (h === P.h && AC && Math.random() < .9) sfx('crunch', .25);
}

/* =================== SNOWFALL (GPU) =================== */
const SF_N = { low: 500, med: 1400, high: 2600 }[QUAL] || 1200;
const sfGeo = new THREE.BufferGeometry(); { const seed = new Float32Array(SF_N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); sfGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); sfGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SF_N * 3), 3)); }
const flakeTex = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }, false);
const sfMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: SH.time, uCam: { value: V3() }, uInt: { value: 1 }, uMap: { value: flakeTex }, uScale: { value: 400 }, uWind: { value: new THREE.Vector2(1.2, .4) } },
  vertexShader: `attribute vec4 seed; uniform float uT; uniform vec3 uCam; uniform float uInt; uniform float uScale; uniform vec2 uWind; varying float vA;
    void main(){ float A = 46., H = 26.;
      vec3 p = vec3(seed.x * A + uWind.x * uT + sin(uT * .6 + seed.w * 6.28) * 1.2, 0., seed.z * A + uWind.y * uT + cos(uT * .5 + seed.w * 9.) * 1.2);
      p.xz = uCam.xz + mod(p.xz - uCam.xz + A * .5, A) - A * .5;
      p.y = uCam.y - 6. + H - mod(seed.y * H + uT * (1.1 + seed.w * .9), H);
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = min((.06 + seed.w * .07) * uScale / max(-mv.z, .5), 40.); vA = step(seed.x, uInt) * clamp(-mv.z / 2., 0., 1.); }`,
  fragmentShader: 'uniform sampler2D uMap; varying float vA; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vec3(.96,.98,1.), t.a * vA * .9); if (gl_FragColor.a < .02) discard; }' });
const snowfall = new THREE.Points(sfGeo, sfMat); snowfall.frustumCulled = false; snowfall.renderOrder = 7; scene.add(snowfall);
function updSnowfall() {
  sfMat.uniforms.uCam.value.copy(camera.position); sfMat.uniforms.uInt.value = P.inside ? 0 : TOD.snow;
  sfMat.uniforms.uScale.value = innerHeight * renderer.getPixelRatio() / 2 / Math.tan(camera.fov * Math.PI / 360);
  snowfall.visible = TOD.snow > .02 && !P.inside;
}

/* =================== SNOWDRIFTS =================== */
const drifts = []; let driftMesh = null; const DCELL = 10, driftGrid = new Map();
const driftGeo = (() => { const g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + Math.sin(x * 5.1 + z * 3.7) * .12 + Math.sin(z * 7.3) * .08; p.setXYZ(i, x * k, Math.max(y, -.1) * k, z * k); } g.computeVertexNormals(); return g; })();
const snowMat = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: .75, normalMap: TX('concrete_n.jpg', 2), normalScale: new THREE.Vector2(.25, .25) }) : new THREE.MeshLambertMaterial({ color: 0xe8eef8 });
function initDrifts() {
  for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) {
    const X0 = blockMin(bx), Z0 = blockMin(bz), X1 = X0 + BLK, Z1 = Z0 + BLK;
    const sp = special[bx + ',' + bz]; if (sp === 'park' || sp === 'park2') continue;
    for (let t = 5; t < BLK - 5; t += rand(9, 16)) { drifts.push({ x: X0 + t, z: Z0 + .9, r: 0 }, { x: X0 + t + 3, z: Z1 - .9, r: Math.PI }, { x: X0 + .9, z: Z0 + t, r: 1.57 }, { x: X1 - .9, z: Z0 + t + 4, r: -1.57 }); }
  }
  // big piles at road ends (where plows dump snow)
  for (let i = 0; i <= NB; i++) for (const s of [-1, 1]) { drifts.push({ x: roadPos(i), z: s * (HALF + 3), r: 0, big: 2.2 }); drifts.push({ x: s * (HALF + 3), z: roadPos(i), r: 1.57, big: 2.2 }); }
  driftMesh = new THREE.InstancedMesh(driftGeo, snowMat, drifts.length); driftMesh.castShadow = driftMesh.receiveShadow = true;
  drifts.forEach((d, i) => { d.i = i; d.a = rand(.5, 1.1) * (d.big || 1); d.max = d.a * 1.3; d.s = rand(.8, 1.3); const k = Math.floor(d.x / DCELL) * 1000 + Math.floor(d.z / DCELL); if (!driftGrid.has(k)) driftGrid.set(k, []); driftGrid.get(k).push(d); driftMatrix(d); });
  city.add(driftMesh);
}
function driftMatrix(d) { const a = Math.max(.001, d.a); _o.position.set(d.x, .22 - .25 * (1 - Math.min(1, a)), d.z); _o.rotation.set(0, d.r, 0); _o.scale.set(1.1 * a * d.s + .01, .55 * a + .01, .7 * a + .01); _o.updateMatrix(); driftMesh.setMatrixAt(d.i, _o.matrix); driftMesh.instanceMatrix.needsUpdate = true; }
function driftsNear(x, z) { const out = []; const cx = Math.floor(x / DCELL), cz = Math.floor(z / DCELL); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = driftGrid.get((cx + i) * 1000 + cz + j); if (l) out.push(...l); } return out; }
let driftGrowT = 0;
function updDrifts(dt) {
  driftGrowT += dt; if (driftGrowT > 3 && TOD.snow > .1) { driftGrowT = 0; for (const d of drifts) if (d.a < d.max && Math.abs(d.x - P.x) + Math.abs(d.z - P.z) < 160) { d.a = Math.min(d.max, d.a + .01 * TOD.snow); driftMatrix(d); } }
}
function carVsDrifts(c) {
  const sp = speedOf(c); if (sp < 2) return;
  for (const d of driftsNear(c.x, c.z)) {
    if (d.a < .15) continue; const dd = Math.hypot(d.x - c.x, d.z - c.z); if (dd > 1.4 + d.a) continue;
    const loss = Math.min(.25, d.a * .12); c.vx *= 1 - loss; c.vz *= 1 - loss;
    for (let k = 0; k < 10; k++) chunk(d.x + rand(-.6, .6), .5, d.z + rand(-.6, .6), c.vx * .5 + rand(-3, 3), rand(2, 6), c.vz * .5 + rand(-3, 3), 0xeef3fa, rand(.1, .25), rand(.6, 1.2));
    smoke(d.x, .6, d.z, 0xffffff, 3, .8);
    d.a = Math.max(0, d.a - .45); driftMatrix(d); sfx('thud', volAt(d.x, d.z) * .4);
    if (c.driver === 'player') hype(.5, 'prop');
  }
}

/* =================== JANITORS & SNOWPLOWS =================== */
function janitorThink(c, dt) {
  c.jT = (c.jT || 0) - dt;
  if (!c.drift || c.drift.a < .12) { c.drift = null; let best = null, bd = 30; for (const d of driftsNear(c.x, c.z).concat(driftsNear(c.x + 12, c.z), driftsNear(c.x - 12, c.z))) { if (d.a < .25 || d.big) continue; const dd = Math.hypot(d.x - c.x, d.z - c.z); if (dd < bd) { bd = dd; best = d; } } c.drift = best; }
  if (c.drift) {
    const dx = c.drift.x - c.x, dz = c.drift.z - c.z, d = Math.hypot(dx, dz);
    if (d > 1.6) { moveChar(c, dx, dz, 1.5, dt); return 'idle'; }
    c.yaw = Math.atan2(dx, dz);
    if (c.jT <= 0) { c.jT = 1.1; c.drift.a = Math.max(0, c.drift.a - .07); driftMatrix(c.drift); stamp(c.x + dx * .5, c.z + dz * .5, 1.1, 1.1, 0, .05, .35, 0); const side = c.yaw + 1.57; for (let k = 0; k < 6; k++) chunk(c.x + Math.sin(c.yaw) * 1.2, .9, c.z + Math.cos(c.yaw) * 1.2, Math.sin(side) * rand(2, 4), rand(2, 4), Math.cos(side) * rand(2, 4), 0xeef3fa, rand(.08, .18), 1); }
    return 'shovel';
  }
  // no drift: clear the path along the nav graph
  if (c.jT <= 0) { c.jT = 1.3; stamp(c.x, c.z, 1, 1, 0, .1, .3, 0); }
  return null;
}
function plowWork(c, dt) {
  if (!c.g.visible) return; const sp = speedOf(c); if (sp < 1) return;
  const [fx, fz] = toWorld(c, 0, c.T.L / 2 + .6);
  stamp(fx, fz, 1.9, .4 + sp * dt, c.yaw, .02, .9, 1);
  if (Math.random() < dt * 12) { const [rx, rz] = toWorld(c, -c.T.W / 2 - .4, c.T.L / 2); chunk(rx, .7, rz, Math.cos(c.yaw) * -rand(2, 5) + c.vx * .5, rand(2, 5), Math.sin(c.yaw) * rand(2, 5) + c.vz * .5, 0xeef3fa, rand(.1, .25), 1); }
  for (const d of driftsNear(fx, fz)) if (Math.hypot(d.x - fx, d.z - fz) < 2.4 && !d.big && d.a > .2) { d.a = Math.max(.1, d.a - dt * .4); driftMatrix(d); }
}
function carTracks(c, dt) {
  if (!c.ground || Math.abs(c.x - P.x) + Math.abs(c.z - P.z) > 140) return; const sp = speedOf(c); if (sp < .8) return;
  if (!c.tumble) addTracks(c);
  const L = sp * dt * .55 + .25;
  for (let k = 2; k < 4; k++) { if (c.wheelOff[k]) continue; const [wx, wz] = toWorld(c, ...c.wheelsL[k]); stamp(wx, wz, .3, L, c.yaw + (c.skid ? Math.atan2(c.vx, c.vz) - c.yaw : 0), .3, c.skid ? .6 : .45, 1); }
  // v10.4: the whole car pushes snow away: driving through a yard leaves a visible packed path
  stamp(c.x, c.z, c.T.W * .42, L, c.yaw, .62, .18, 1);
  if (c.skid && Math.random() < .5) { const [wx, wz] = toWorld(c, c.wheelsL[2][0], c.wheelsL[2][1]); chunk(wx, .3, wz, rand(-2, 2), rand(1, 3), rand(-2, 2), 0xeef3fa, .1, .6); }
}

/* =================== DECORATIONS: New Year tree, garlands, snowmen =================== */
const garland = []; // [x,y,z,colorIndex,phase]
const GL_COLS = [0xff3b3b, 0xffd23b, 0x3bff6a, 0x3bb5ff, 0xff7af0, 0xffffff];
function buildYolka() {
  const F = POI.fountain; if (!F) return; const g = new THREE.Group(); g.position.set(F.x, 1, F.z);
  const green = Q.pbr ? new THREE.MeshStandardMaterial({ color: 0x1f5a2c, roughness: .85, flatShading: true }) : new THREE.MeshLambertMaterial({ color: 0x1f5a2c, flatShading: true });
  snowTop(green, .55, .8, .97);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.4, .6, 3, 8), lam(0x4e342e)); trunk.position.y = 1.5; g.add(trunk);
  for (let k = 0; k < 6; k++) { const r = 4.2 - k * .62, h = 3.2 - k * .2; const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), green); c.position.y = 2.6 + k * 1.75; c.rotation.y = k; c.castShadow = true; g.add(c); }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.6, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, .4) })); star.position.y = 13.6; star.scale.set(1, 1.4, .4); g.add(star); g.userData.star = star;
  const om = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 10, 8), Q.pbr ? new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .8, roughness: .2 }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), 70);
  for (let i = 0; i < 70; i++) { const y = rand(2.4, 11.8), r = (4.2 - (y - 2.6) / 1.75 * .62) * .82 - (((y - 1.6) % 1.75) / 1.75) * 1.2, a = rand(0, 6.28); _o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); _o.rotation.set(0, 0, 0); _o.scale.setScalar(rand(.8, 1.3)); _o.updateMatrix(); om.setMatrixAt(i, _o.matrix); om.setColorAt(i, _c1.setHex(pick([0xd32f2f, 0xffc107, 0x1976d2, 0xc0c0c0, 0x8e24aa]))); }
  g.add(om); const yl = new THREE.PointLight(0xffc880, 0, 45, 1.3); yl.position.set(0, 6, 0); g.add(yl); nightListeners.push(n => yl.intensity = n * 35); city.add(g); POI.yolka = { x: F.x, z: F.z, g };
  for (let i = 0; i < 180; i++) { const t = i / 180, y = 2.2 + t * 10.5, r = (4.3 - t * 3.8) * .95, a = t * 6.28 * 7; garland.push([F.x + Math.sin(a) * r, 1 + y, F.z + Math.cos(a) * r, i % GL_COLS.length, i * .37]); }
  addBox(F.x - 2, F.x + 2, F.z - 2, F.z + 2, 14, 'tree');
}
function buildGarlands() {
  // strings of bulbs across streets next to intersections
  for (let i = 0; i <= NB; i++) for (let j = 0; j < NB; j++) {
    if ((i + j) % 2) continue; const x = roadPos(i), z0 = blockMin(j) + BLK / 2;
    for (let k = 0; k <= 16; k++) { const t = k / 16, xx = x - 7 + t * 14, sag = Math.sin(t * Math.PI) * 1.2; garland.push([xx, 6 - sag, z0, k % GL_COLS.length, k * .9 + i]); }
    const z = roadPos(i), x0 = blockMin(j) + BLK / 2;
    for (let k = 0; k <= 16; k++) { const t = k / 16, zz = z - 7 + t * 14, sag = Math.sin(t * Math.PI) * 1.2; garland.push([x0, 6 - sag, zz, (k + 2) % GL_COLS.length, k * .7 + j]); }
  }
}
function garlandGlows() {
  const cx = camera.position.x, cz = camera.position.z, n = Math.max(.35, TOD.night);
  for (const [x, y, z, ci, ph] of garland) { if (Math.abs(x - cx) + Math.abs(z - cz) > 110) continue; const tw = .55 + .45 * Math.sin(GT.t * 2.2 + ph); lg(x, y, z, GL_COLS[ci], .55 + tw * .25, n * tw); }
  if (POI.yolka) { const s = POI.yolka.g.userData.star; s.rotation.y += .02; lg(POI.yolka.x, 14.6, POI.yolka.z, 0xffe082, 5 + Math.sin(GT.t * 3), .5 + n * .5); }
}
const snowmen = [];
function buildSnowmen() {
  const spots = [];
  for (const k of ['park', 'park2']) if (POI[k]) for (let i = 0; i < 4; i++) spots.push([POI[k].x + rand(-24, 24), POI[k].z + rand(-24, 24)]);
  for (let i = 0; i < 8; i++) { const n = pick(NAV); spots.push([n.x + rand(-1.5, 1.5), n.z + rand(-1.5, 1.5)]); }
  for (const [x, z] of spots) {
    if (pointBlocked(x, z) || rampY(x, z) > 0) continue;
    const g = new THREE.Group(); g.position.set(x, groundY(x, z), z); g.rotation.y = rand(0, 6.28);
    [[.55, .5], [.4, 1.25], [.28, 1.8]].forEach(([r, y]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), snowMat); m.position.y = y; m.castShadow = true; g.add(m); });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 6).rotateX(Math.PI / 2), lam(0xff6d00)); nose.position.set(0, 1.8, .32); g.add(nose);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 4), lam(0x111111)); e.position.set(s * .1, 1.9, .25); g.add(e); }
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .3, 10), lam(pick([0xd32f2f, 0x5d4037, 0x1565c0]))); hat.position.y = 2.15; hat.rotation.z = .2; g.add(hat);
    city.add(g); snowmen.push({ x, z, g, alive: true });
  }
}
function smashSnowman(s, vx = 0, vz = 0) {
  if (!s.alive) return; s.alive = false; s.g.visible = false; sfx('thud', volAt(s.x, s.z));
  for (let k = 0; k < 26; k++) chunk(s.x + rand(-.4, .4), rand(.3, 1.8), s.z + rand(-.4, .4), vx * .6 + rand(-3, 3), rand(2, 6), vz * .6 + rand(-3, 3), 0xf3f6fb, rand(.12, .3), rand(1, 2));
  smoke(s.x, 1, s.z, 0xffffff, 4, 1); hype(2, 'prop'); if (Math.random() < .4) chatMsg(pick(['СНЕГОВИК НЕТ 😭', 'за что снеговика', 'ахаха']));
  setTimeout(() => { s.alive = true; s.g.visible = true; }, 120000);
}
function carVsSnowmen(c) { const sp = speedOf(c); if (sp < 3) return; for (const s of snowmen) if (s.alive && Math.abs(s.x - c.x) < 3 && Math.abs(s.z - c.z) < 3 && Math.hypot(s.x - c.x, s.z - c.z) < 1.8) { smashSnowman(s, c.vx, c.vz); c.vx *= .92; c.vz *= .92; } }

/* =================== FIREWORKS =================== */
const fireworks = [];
function firework(x, z, big = 1) {
  fireworks.push({ x, y: 1, z, vy: rand(26, 34), t: rand(1.1, 1.6), col: pick([0xff4040, 0xffd040, 0x40ff80, 0x40b0ff, 0xff60ff, 0xffffff]), big });
  if (Math.hypot(x - P.x, z - P.z) < 150) sfx('whoosh', .3);
}
let fwT = 6;
function updFireworks(dt) {
  if (TOD.night > .6 && !P.inside && (S.story >= 8 || Math.random() < .3)) { fwT -= dt; if (fwT <= 0) { fwT = rand(3, 12); const a = rand(0, 6.28), r = rand(60, 140); firework(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r); } }
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const f = fireworks[i]; f.t -= dt; f.y += f.vy * dt; f.vy -= 9 * dt;
    fireP.emit(f.x + rand(-.1, .1), f.y, f.z + rand(-.1, .1), 0, -2, 0, 0xffc070, .8, .4, .8, -.5);
    if (f.t <= 0) {
      const n = 70 * f.big, sp = 14 * Math.sqrt(f.big);
      for (let k = 0; k < n; k++) { const u = rand(-1, 1), a = rand(0, 6.28), r = Math.sqrt(1 - u * u); fireP.emit(f.x, f.y, f.z, Math.cos(a) * r * sp, u * sp, Math.sin(a) * r * sp, Math.random() < .2 ? 0xffffff : f.col, rand(.9, 1.6), rand(1.2, 2), 1, -.3); }
      flashLight.position.set(f.x, f.y, f.z); flashLight.color.setHex(f.col); flashLight.intensity = 30; setTimeout(() => flashLight.color.setHex(0xffa040), 300);
      sfx('pop', clamp(1 - Math.hypot(f.x - P.x, f.z - P.z) / 220, .1, .9)); fireworks.splice(i, 1);
    }
  }
}

/* =================== INIT =================== */
function initWinter() { initSnowMap(); initDrifts(); buildYolka(); buildGarlands(); buildSnowmen(); TOD.snow = .7; TOD.weather = 'snow'; }

/* =================== LIVING WORLD =================== */
/* ---------- snowballs ---------- */
const snowballs = [];
const sbGeo = new THREE.SphereGeometry(.12, 8, 6);
const grenGeo = new THREE.SphereGeometry(.1, 8, 6), grenMat = lam(0x4e5a3a), molMat = lam(0x2e7d32);
function throwSnowball(from, x, y, z, tx, ty, tz, kind = 'snow') {
  const d = Math.hypot(tx - x, tz - z), t = clamp(d / 16, .35, 1.1);
  const v = V3((tx - x) / t, (ty - y) / t + 9.8 * t * .5, (tz - z) / t);
  const m = new THREE.Mesh(kind === 'snow' ? sbGeo : grenGeo, kind === 'grenade' ? grenMat : kind === 'molotov' ? molMat : snowMat); m.position.set(x, y, z); if (kind === 'molotov') m.scale.set(.8, 1.6, .8); scene.add(m);
  snowballs.push({ m, v, t: kind === 'grenade' ? 2.3 : 3, from, kind });
}
// v10.5: burning puddles from Molotov cocktails
const fires = [];
function fireArea(x, z, from) {
  fires.push({ x, z, t: 7 }); sfx('boom', volAt(x, z) * .35); sfx('glass', volAt(x, z) * .6);
  for (let k = 0; k < 14; k++) fireP.emit(x + rand(-1, 1), .4, z + rand(-1, 1), rand(-3, 3), rand(2, 5), rand(-3, 3), pick([0xff6f00, 0xffd54a, 0xff3d00]), rand(1.5, 3), rand(.4, .8), 1, 1);
  if (from === 'player') addCrime('shoot', x, z);
}
function updFires(dt) {
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i]; f.t -= dt; if (f.t <= 0) { fires.splice(i, 1); continue; }
    if (Math.random() < dt * 30) fire(f.x + rand(-1.6, 1.6), groundY(f.x, f.z) + .2, f.z + rand(-1.6, 1.6), rand(1, 2.2));
    if (Math.random() < dt * 4) smoke(f.x, 1.5, f.z, 0x333333, 2.5, 1.6);
    lg(f.x, .8, f.z, 0xff8a30, 4, .7);
    for (const c of chars) if (!c.dead && Math.hypot(c.x - f.x, c.z - f.z) < 2.4) { hurtChar(c, dt * 30, 'fire', f.x, f.z); if (!c.burnBub) { c.burnBub = 1; bubble(c, pick(['ГОРЮ!!!', 'АААА! ПОМОГИТЕ!', 'Потушите меня!']), 1.6); sfx('scream', volAt(c.x, c.z)); } }
    if (!P.car && !P.inside && Math.hypot(P.x - f.x, P.z - f.z) < 2.2) hurtPlayer(dt * 22);
    for (const c of cars) if (Math.hypot(c.x - f.x, c.z - f.z) < 3) { damageCar(c, dt * 18, 'player'); }
    hitDog(f.x, f.z, 2.4, dt * 40);
  }
}
function updSnowballs(dt) {
  for (let i = snowballs.length - 1; i >= 0; i--) {
    const b = snowballs[i], p = b.m.position; b.t -= dt; b.v.y -= 9.8 * dt; p.addScaledVector(b.v, dt);
    if (b.kind === 'grenade') { // bounces, then goes off
      b.m.rotation.x += dt * 8; const gy = groundY(p.x, p.z) + .1;
      if (p.y < gy) { p.y = gy; b.v.y = Math.abs(b.v.y) * .35; b.v.x *= .55; b.v.z *= .55; if (Math.abs(b.v.y) > 1) sfx('click', volAt(p.x, p.z) * .4); }
      if (pointBlocked(p.x, p.z, p.y)) { b.v.x *= -.4; b.v.z *= -.4; p.addScaledVector(b.v, dt * 2); }
      if (b.t <= 0) { explosion(p.x, p.y, p.z, 7, b.from === 'player' ? 'player' : 'npc'); scene.remove(b.m); snowballs.splice(i, 1); }
      continue;
    }
    let hit = p.y < groundY(p.x, p.z) + .05 || pointBlocked(p.x, p.z, p.y) || b.t <= 0;
    if (b.kind === 'molotov') { if (!hit) for (const c of chars) if (!c.dead && Math.abs(c.x - p.x) < .6 && Math.abs(c.z - p.z) < .6 && p.y < c.y + 2) { hit = true; break; } if (hit) { fireArea(p.x, p.z, b.from); scene.remove(b.m); snowballs.splice(i, 1); } continue; }
    if (!hit && b.from !== 'player' && !P.car && !P.inside && Math.hypot(p.x - P.x, p.z - P.z) < .55 && p.y > P.y + .4 && p.y < P.y + 2.1) { hit = true; snowSplat(); sfx('snowhit', .8); if (Math.random() < .5) chatMsg(pick(['ПОПАЛИ 😂', 'хедшот снежком', 'дети победили'])); }
    if (!hit) for (const c of chars) { if (c === b.from || c.dead || c.downT > 0) continue; if (Math.abs(c.x - p.x) < .5 && Math.abs(c.z - p.z) < .5 && p.y > c.y + .3 && p.y < c.y + 2) { hit = true; snowballHit(c, b); break; } }
    if (!hit && P.car === null) for (const c of cars) if (Math.abs(c.x - p.x) < 2 && Math.abs(c.z - p.z) < 2.5 && p.y < c.y + c.T.roof) { hit = true; break; }
    if (hit) { for (let k = 0; k < 8; k++) chunk(p.x, p.y, p.z, rand(-2, 2) - b.v.x * .1, rand(.5, 3), rand(-2, 2) - b.v.z * .1, 0xf3f6fb, rand(.05, .1), .6); sfx('snowhit', volAt(p.x, p.z) * .5); scene.remove(b.m); snowballs.splice(i, 1); }
  }
}
function snowballHit(c, b) {
  sfx('snowhit', volAt(c.x, c.z) * .7);
  if (c.job === 'kid') { c.hitT = 1.4; c.h.anim.flinch = 1; if (b.from === 'player') { kidHits++; if (Math.random() < .5) bubble(c, pick(['Ай!', 'Ха-ха!', 'Нечестно!', 'Ещё!']), 1.2); } if (Math.random() < .25) { startRagdoll(c.h, b.v.x * .2, 1.5, b.v.z * .2, 1); c.downT = 1.6; } return; }
  if (b.from === 'player') {
    if (c.kind === 'ped') { const r = Math.random(); if (r < .3) { startRagdoll(c.h, b.v.x * .25, 2, b.v.z * .25, 1.5); c.downT = 2; bubble(c, 'Ой!', 1.2); } else if (r < .55 && c.type !== 'normal') { c.state = 'fight'; bubble(c, pick(['Ты чё?!', 'Ну держись!']), 1.5); } else { bubble(c, pick(['Эй!', 'Мелстрой, ну ты чего', 'Холодно же!', 'Ахаха!']), 1.5); c.h.anim.flinch = 1; } hype(1, 'fan'); }
    else if (c.kind === 'cop' && S.wanted === 0) { bubble(c, 'Не балуйся!', 1.5); }
    else if (c.kind === 'gang') groupAggro(c);
  }
}
let splatT = 0;
function snowSplat() { const el = $('#splat'); if (!el) return; el.style.setProperty('--x', rand(20, 80) + '%'); el.style.setProperty('--y', rand(20, 70) + '%'); el.style.opacity = 1; splatT = 1.6; }

/* ---------- kids playing snowballs ---------- */
let kidHits = 0;
function spawnKidGroup(x, z) {
  const g = { x, z, kids: [] };
  for (let i = 0; i < irand(3, 5); i++) { const k = spawnChar('ped', x + rand(-5, 5), z + rand(-5, 5), { kid: true }); k.job = 'kid'; k.group = g; k.state = 'play'; k.hp = 30; k.throwT = rand(1, 4); g.kids.push(k); }
  return g;
}
function kidThink(c, dt, dP) {
  const g = c.group; c.throwT -= dt; if (c.hitT > 0) { c.hitT -= dt; return 'laugh'; }
  if (c.h.anim.throwT > 0) { c.h.anim.throwT -= dt; return 'throw'; }
  // wander around the group centre
  if (!c.goal || Math.hypot(c.goal.x - c.x, c.goal.z - c.z) < .5) c.goal = { x: g.x + rand(-6, 6), z: g.z + rand(-6, 6) };
  if (c.throwT <= 0) {
    c.throwT = rand(1.5, 4);
    const pool = g.kids.filter(k => k !== c && !k.dead && !k.removed);
    let tgt = pick(pool);
    if ((dP < 14 && !P.car && !P.inside && Math.random() < (g.vsPlayer ? .8 : .35)) || !tgt) tgt = P.car || P.inside ? tgt : P;
    if (tgt) { const tx = tgt.x, tz = tgt.z, ty = (tgt.y || 0) + 1.2; c.yaw = Math.atan2(tx - c.x, tz - c.z); c.h.anim.throwT = .45; setTimeout(() => { if (!c.dead && !c.removed) throwSnowball(c, c.x + Math.sin(c.yaw) * .3, c.y + 1.3, c.z + Math.cos(c.yaw) * .3, tx + rand(-.6, .6), ty, tz + rand(-.6, .6)); }, 250); return 'throw'; }
  }
  if (Math.random() < dt * .2 && dP < 20) bubble(c, pick(['Лови!', 'Мелстрой, давай с нами!', 'Ха-ха-ха!', 'Мимо!', 'Я снайпер!']), 1.4);
  moveChar(c, c.goal.x - c.x, c.goal.z - c.z, 3.2, dt);
  return 'idle';
}

/* ---------- pedestrian ambient behaviours ---------- */
function benchNear(x, z) { for (const p of propsNear(x, z, 9)) if (p.t === 'bench' && !p.dyn && !p.taken && Math.hypot(p.x - x, p.z - z) < 9) return p; return null; }
function pedAmbient(c, dt, dP) {
  c.ambT = (c.ambT ?? rand(5, 20)) - dt;
  if (c.amb === 'sit') { const b = c.bench; if (!b || b.dyn) { c.amb = null; if (b) b.taken = false; return null; } const dx = b.x - c.x, dz = b.z - c.z; if (Math.hypot(dx, dz) > .5) { moveChar(c, dx, dz, 1.6, dt); return 'idle'; } c.x = b.x; c.z = b.z; c.yaw = new THREE.Euler().setFromQuaternion(b.q).y; if (c.ambT <= 0) { c.amb = null; b.taken = false; c.ambT = rand(10, 30); } return Math.sin(GT.t * .3 + c.x) > .6 ? 'phone' : 'sitb'; }
  if (c.amb === 'talk') { const o = c.mate; if (!o || o.dead || o.removed || o.state !== 'walk' || c.ambT <= 0) { c.amb = null; if (o) o.amb = null; c.ambT = rand(10, 30); return null; } c.yaw = Math.atan2(o.x - c.x, o.z - c.z); const ph = Math.floor((GT.t + c.x) / 3) % 3; return ph === 0 ? 'talk' : ph === 1 ? 'idle' : (Math.random() < .5 ? 'laugh' : 'talk'); }
  if (c.amb === 'phone') { if (c.ambT <= 0) { c.amb = null; c.ambT = rand(8, 25); } return 'phonewalk'; }
  if (c.ambT > 0) return null;
  c.ambT = rand(8, 25);
  const r = Math.random();
  if (r < .25) { const b = benchNear(c.x, c.z); if (b) { c.amb = 'sit'; c.bench = b; b.taken = true; c.ambT = rand(12, 35); return null; } }
  if (r < .45) { for (const o of chars) if (o !== c && o.kind === 'ped' && !o.dead && o.state === 'walk' && !o.amb && !o.job && Math.hypot(o.x - c.x, o.z - c.z) < 4) { c.amb = o.amb = 'talk'; c.mate = o; o.mate = c; c.ambT = o.ambT = rand(8, 18); if (Math.random() < .4) bubble(c, pick(['Слышал, Мелстрой опять...', 'С наступающим!', 'Холодрыга, а?', 'Ты подарки купил?', 'Опять дороги не чистят']), 2.2); return null; } }
  if (r < .6) { c.amb = 'phone'; c.ambT = rand(5, 12); return null; }
  if (r < .66 && groundY(c.x, c.z) > 0) { startRagdoll(c.h, Math.sin(c.yaw) * 2, 1.5, Math.cos(c.yaw) * 2, rand(-1, 1)); c.downT = 1.8; bubble(c, pick(['Ой-ой-ой!', 'Скользко!', 'Кто посыпал?!']), 1.5); hype(.5, 'fan'); }
  return null;
}

/* ---------- dogs ---------- */
const dogs = [];
function makeDog(owner) {
  const col = pick([0x8d6e63, 0x212121, 0xf5f5f5, 0xffcc80, 0x5d4037]);
  const g = new THREE.Group(); const m = lam(col);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, .7), m); body.position.y = .45; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.26, .26, .3), m); head.position.set(0, .66, .42); g.add(head);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(.14, .12, .14), lam(0x111111)); nose.position.set(0, .62, .6); g.add(nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.07, .14, .06), m); e.position.set(s * .1, .84, .38); g.add(e); }
  const legs = []; for (const [x, z] of [[-.11, .26], [.11, .26], [-.11, -.26], [.11, -.26]]) { const l = new THREE.Group(); l.position.set(x, .32, z); const lm = new THREE.Mesh(new THREE.BoxGeometry(.08, .32, .08), m); lm.position.y = -.16; l.add(lm); g.add(l); legs.push(l); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .3), m); tail.position.set(0, .58, -.45); tail.rotation.x = .6; g.add(tail);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const leash = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3()]), new THREE.LineBasicMaterial({ color: 0x222222 }));
  leash.frustumCulled = false; scene.add(g); scene.add(leash);
  const d = { g, legs, tail, owner, leash, x: owner.x + 1, z: owner.z, yaw: 0, ph: 0, barkT: rand(3, 8), hp: 35 }; owner.dog = d; dogs.push(d); return d;
}
// v10.5: dogs can be hurt and killed (bullets, fists, cars, explosions); the owner is heartbroken
function hitDog(x, z, r, dmg) {
  for (const d of dogs) {
    if (d.dead || Math.hypot(d.x - x, d.z - z) > r) continue;
    d.hp -= dmg; sfx('bark', volAt(d.x, d.z)); blood(d.x, .5, d.z, 6);
    if (d.hp <= 0) {
      d.dead = true; d.g.rotation.z = Math.PI / 2; d.g.position.y = groundY(d.x, d.z) + .18; d.leash.visible = false; addCrime('assault', d.x, d.z);
      const o = d.owner; if (!o.dead && !o.removed) { o.state = 'actor'; o.actMode = 'cry'; o.keep = true; bubble(o, pick(['БОБИК!!! НЕЕЕТ!', 'Ты убил мою собаку!!!', 'Изверг! Полиция!']), 3); setTimeout(() => { if (!o.removed && !o.dead) { o.state = 'call'; o.stateT = 4; o.callLvl = 0; o.keep = false; } }, 3500); }
      if (Math.hypot(d.x - P.x, d.z - P.z) < 40) chatMsg(pick(['СОБАКУ ЗА ЧТО 😡', 'это было жёстко', 'Мелстрой, ну ты чего']), '');
    } else d.fleeT = 4;
    return true;
  }
  return false;
}
function updDogs(dt) {
  for (let i = dogs.length - 1; i >= 0; i--) {
    const d = dogs[i], o = d.owner;
    if (o.removed) { scene.remove(d.g); scene.remove(d.leash); dogs.splice(i, 1); continue; }
    if (d.dead) { d.deadT = (d.deadT || 0) + dt; if (d.deadT > 60 || o.removed) { scene.remove(d.g); scene.remove(d.leash); dogs.splice(i, 1); } continue; }
    for (const c of cars) if (speedOf(c) > 5 && Math.abs(c.x - d.x) + Math.abs(c.z - d.z) < 3) { const [lx, lz] = toLocal(c, d.x, d.z); if (Math.abs(lx) < c.T.W / 2 + .2 && Math.abs(lz) < c.T.L / 2 + .2) { hitDog(d.x, d.z, .5, 99); break; } }
    if (d.dead) continue;
    const free = o.dead || o.downT > 0;
    let tx = o.x + Math.sin(o.yaw + 1.2) * 1.4, tz = o.z + Math.cos(o.yaw + 1.2) * 1.4;
    if (free) { tx = o.x + 2; tz = o.z; }
    if (d.fleeT > 0) { d.fleeT -= dt; tx = d.x + (d.x - P.x); tz = d.z + (d.z - P.z); }
    if (!P.car && !P.inside && Math.hypot(P.x - d.x, P.z - d.z) < 6) { d.barkT -= dt; if (d.barkT <= 0) { d.barkT = rand(1, 3); sfx('bark', volAt(d.x, d.z)); } }
    const dx = tx - d.x, dz = tz - d.z, dd = Math.hypot(dx, dz), sp = dd > .3 ? Math.min(dd * 2.5, 7) : 0;
    if (sp > 0) { d.x += dx / dd * sp * dt; d.z += dz / dd * sp * dt; d.yaw += angDiff(d.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8); }
    d.ph += dt * (sp * 3 + 0); d.legs.forEach((l, k) => l.rotation.x = Math.sin(d.ph + (k % 2 ? Math.PI : 0) + (k > 1 ? Math.PI / 2 : 0)) * .6 * Math.min(1, sp / 2));
    d.tail.rotation.y = Math.sin(GT.t * 12) * .5;
    const y = groundY(d.x, d.z); d.g.position.set(d.x, y, d.z); d.g.rotation.y = d.yaw; d.g.visible = Math.abs(d.x - camera.position.x) + Math.abs(d.z - camera.position.z) < 120;
    const pa = d.leash.geometry.attributes.position; pa.setXYZ(0, d.x + Math.sin(d.yaw) * .4, y + .6, d.z + Math.cos(d.yaw) * .4); pa.setXYZ(1, o.x + Math.cos(o.yaw) * .3, o.y + .95, o.z - Math.sin(o.yaw) * .3); pa.needsUpdate = true; d.leash.visible = d.g.visible && !free;
    if (footprints && d.g.visible && sp > .5 && Math.random() < dt * 6) stamp(d.x, d.z, .12, .12, 0, .5, .1);
  }
}

/* ---------- pigeons ---------- */
const BIRD_N = 90; let birdMesh = null; const birds = [];
function initBirds() {
  const g = mergeGeos([[new THREE.BoxGeometry(.12, .12, .26), M(0, .1, 0)], [new THREE.BoxGeometry(.09, .09, .1), M(0, .2, .14)], [new THREE.BoxGeometry(.34, .02, .12), M(0, .13, -.02)]]);
  birdMesh = new THREE.InstancedMesh(g, lam(0x78909c), BIRD_N); birdMesh.frustumCulled = false; scene.add(birdMesh);
  for (let i = 0; i < BIRD_N; i++) birds.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, fly: 0, flock: Math.floor(i / 10) });
  for (let f = 0; f < BIRD_N / 10; f++) placeFlock(f);
}
function placeFlock(f) { const n = pick(NAV); const cx = n.x + rand(-3, 3), cz = n.z + rand(-3, 3); for (const b of birds) if (b.flock === f) { b.x = cx + rand(-1.5, 1.5); b.z = cz + rand(-1.5, 1.5); b.y = groundY(b.x, b.z); b.fly = 0; b.yaw = rand(0, 6.28); } }
function updBirds(dt) {
  if (!birdMesh) return;
  for (let i = 0; i < BIRD_N; i++) {
    const b = birds[i];
    if (Math.abs(b.x - P.x) + Math.abs(b.z - P.z) > 160 && b.fly === 0 && Math.random() < .002) placeFlock(b.flock);
    if (b.fly === 0) {
      const threat = (!P.inside && Math.hypot(P.x - b.x, P.z - b.z) < (P.car ? 12 : 4.5)) || gunfireT > 0 && Math.hypot(gunfireX - b.x, gunfireZ - b.z) < 30;
      if (threat) { for (const o of birds) if (o.flock === b.flock) { o.fly = rand(5, 9); const a = Math.atan2(o.x - P.x, o.z - P.z) + rand(-.6, .6); o.vx = Math.sin(a) * rand(5, 8); o.vz = Math.cos(a) * rand(5, 8); o.vy = rand(4, 7); } if (Math.random() < .5) sfx('whoosh', volAt(b.x, b.z) * .4); }
      else if (Math.random() < dt * .8) { b.x += Math.sin(b.yaw) * .15; b.z += Math.cos(b.yaw) * .15; b.yaw += rand(-1, 1); }
    } else {
      b.fly -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy *= .985; b.yaw = Math.atan2(b.vx, b.vz);
      if (b.y > 14) b.vy = -.5;
      if (b.fly <= 0) { b.fly = 0; b.y = groundY(b.x, b.z); }
    }
    const flap = b.fly > 0 ? Math.sin(GT.t * 28 + i) * .5 : 0, peck = b.fly === 0 ? Math.max(0, Math.sin(GT.t * 4 + i * 1.7)) * .5 : 0;
    _o.position.set(b.x, b.y, b.z); _o.rotation.set(peck, b.yaw, flap); _o.scale.set(1 + (b.fly > 0 ? Math.abs(flap) : 0), 1, 1); _o.updateMatrix(); birdMesh.setMatrixAt(i, _o.matrix);
  }
  birdMesh.instanceMatrix.needsUpdate = true;
}

/* ---------- breath & exhaust ---------- */
let breathT = 0;
function updBreath(dt) {
  breathT -= dt; if (breathT > 0) return; breathT = .25;
  const cx = camera.position.x, cz = camera.position.z;
  if (!P.car && !P.inside && !CS.on && Math.random() < .5 && camera.position.distanceTo(_v.set(P.x, P.y + 1.7, P.z)) > 3.2) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); smokeP.emit(P.x + s * .4, P.y + 1.75, P.z + c * .4, s * .5, .25, c * .5, 0xffffff, .3, .9, .22, 1.8); }
  let n = 0;
  for (const ch of chars) { if (n > 4) break; if (ch.dead || Math.abs(ch.x - cx) + Math.abs(ch.z - cz) > 25 || Math.random() > .25) continue; n++; const s = Math.sin(ch.yaw), c = Math.cos(ch.yaw), sc = ch.job === 'kid' ? .62 : 1; if (camera.position.distanceTo(_v.set(ch.x, ch.y + 1.7, ch.z)) < 3.5) continue; smokeP.emit(ch.x + s * .35, ch.y + 1.75 * sc, ch.z + c * .35, s * .4, .25, c * .4, 0xffffff, .3, .9, .22, 1.8); }
  for (const c of cars) { if (!c.driver || c.dead || !c.g.visible || Math.abs(c.x - cx) + Math.abs(c.z - cz) > 45 || Math.random() > .6) continue; const [x, z] = toWorld(c, c.T.W / 2 - .4, -c.T.L / 2 - .2); smokeP.emit(x, c.y + .35, z, -Math.sin(c.yaw) * .8, .5, -Math.cos(c.yaw) * .8, 0xe8e8e8, .8, 1.3, .3, 2.5); }
}

function updLife(dt) { updSnowballs(dt); updFires(dt); updDogs(dt); updBirds(dt); updBreath(dt); if (splatT > 0) { splatT -= dt; if (splatT <= 0 || splatT < .8) $('#splat').style.opacity = clamp(splatT / .8, 0, 1); } }

/* =================== STORY RUNTIME: waits, conditions, cutscenes =================== */
const RT = { waits: [], conds: [], run: null };
class Abort { constructor(why) { this.why = why; } }
function chk() { if (RT.run && RT.run.tok.dead) throw new Abort(RT.run.tok.why); }
function wait(sec) { if (CS.skip) return Promise.resolve().then(chk); return new Promise(res => RT.waits.push({ t: GT.t + sec, res })).then(chk); }
function until(cond, every = 0) { const tok = RT.run && RT.run.tok; return new Promise((res, rej) => RT.conds.push({ cond, res, rej, tok })).then(chk); }
function storyTick() {
  for (let i = RT.waits.length - 1; i >= 0; i--) if (RT.waits[i].t <= GT.t || CS.skip) { const w = RT.waits[i]; RT.waits.splice(i, 1); w.res(); }
  for (let i = RT.conds.length - 1; i >= 0; i--) { const c = RT.conds[i]; if (c.tok && c.tok.dead) { RT.conds.splice(i, 1); c.rej(new Abort(c.tok.why)); continue; } let ok = false; try { ok = c.cond(); } catch (e) { ok = false; } if (ok) { RT.conds.splice(i, 1); c.res(); } }
}

/* ---------- cutscene director ---------- */
const CS = { on: false, skip: false, cam: null, actors: [], look: V3(), pos: V3() };
const subEl = $('#sub'), lbEl = $('#lb');
async function csStart() {
  CS.on = true; CS.skip = false; input.fire = false; input.mx = input.mz = 0;
  document.body.classList.add('cine'); if (job.on) endJob();
  CS.pos.copy(camera.position); const d = V3(); camera.getWorldDirection(d); CS.look.copy(camera.position).addScaledVector(d, 10);
  CS.lastCamT = GT.t; CS.speaker = null;
  $('#fade').style.opacity = 1; await wait(.35);
  csClearArea(); $('#fade').style.opacity = 0;
}
// keep the set clean: random passers-by and traffic leave the scene
function csClearArea() {
  for (const c of chars.slice()) if (c.kind === 'ped' && !c.keep && !c.job && c.state !== 'actor' && Math.hypot(c.x - P.x, c.z - P.z) < 22) removeChar(c);
  for (const c of cars.slice()) if (!c.keep && !c.owned && c !== P.car && !c.roadblock && c.driver === 'npc' && Math.hypot(c.x - P.x, c.z - P.z) < 38) removeCar(c);
}
async function csEnd(keepActors = false) {
  if (!CS.skip) { $('#fade').style.opacity = .85; setTimeout(() => { $('#fade').style.opacity = 0; }, 260); }
  subEl.classList.remove('on'); document.body.classList.remove('cine'); CS.on = false; CS.cam = null; CS.skip = false; csLight.intensity = 0;
  if (!keepActors) clearActors();
  P.h.anim.mode = 'idle'; camYaw = P.car ? P.car.yaw : P.yaw; camPitch = .26; camDist = 0; camSnap = true;
}
$('#skip').addEventListener('pointerdown', e => { e.stopPropagation(); if (CS.on) { CS.skip = true; sfx('click'); } });
function cam(px, py, pz, lx, ly, lz, dur = 0) { CS.lastCamT = GT.t; CS.cam = { p0: CS.pos.clone(), p1: V3(px, py, pz), l0: CS.look.clone(), l1: V3(lx, ly, lz), t0: GT.t, dur: CS.skip ? 0 : dur }; return dur && !CS.skip ? wait(dur) : Promise.resolve(); }
function camAt(a, dist = 3.2, h = 1.7, ang = 0, lookH = 1.55, dur = 0) { const yaw = a.yaw + ang; return cam(a.x + Math.sin(yaw) * dist, (a.y || 0) + h, a.z + Math.cos(yaw) * dist, a.x, (a.y || 0) + lookH, a.z, dur); }
function camTwo(a, b, side = 1, dist = 4.5, dur = 0) { const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; return cam(mx - dz / L * dist * side, 1.9, mz + dx / L * dist * side, mx, 1.4, mz, dur); }
const _csP = V3();
const csLight = new THREE.PointLight(0xfff0dd, 0, 14, 1.2); scene.add(csLight);
function updCutCam() {
  const c = CS.cam; csLight.intensity = CS.on ? 1.5 + TOD.night * 4 : 0; if (!c) return false;
  const k = c.dur ? smooth(clamp((GT.t - c.t0) / c.dur, 0, 1)) : 1;
  CS.pos.lerpVectors(c.p0, c.p1, k); CS.look.lerpVectors(c.l0, c.l1, k);
  // camera collision: never end up inside a wall or behind one
  _csP.copy(CS.pos);
  for (let t = 1; t > .15; t -= .08) { _csP.lerpVectors(CS.look, CS.pos, t); if (!camBlocked(_csP.x, _csP.z, _csP.y) && (t < .3 || los(CS.look.x, CS.look.z, _csP.x, _csP.z, Math.min(_csP.y, CS.look.y)))) break; }
  camera.position.copy(_csP); camera.lookAt(CS.look); csLight.position.copy(CS.pos).lerp(CS.look, .25); csLight.position.y += .6; return true;
}
// say(): subtitles with speaker, emotion and typewriter
const MOODS = { sad: '😢', happy: '😄', angry: '😠', laugh: '🤣', shock: '😱', love: '🥺', evil: '😈', drunk: '🥴', cool: '😎', '': '' };
let sayRes = null;
subEl.addEventListener('pointerdown', e => { e.stopPropagation(); if (sayRes) { const r = sayRes; sayRes = null; r(); } });
const SPK = () => ({ [N.g]: ['grandma'], [N.a]: ['ashot', 'ashotHurt'], [N.s]: ['sanya'], [N.v]: ['valera'], [N.d]: ['director'], [N.k]: ['masha'], [N.p]: ['petrov'], [N.o]: ['palych'] });
function speakerOf(who) {
  if (who.includes('по телефону') || who.includes('(')) return null;
  if (who === N.m) return P.car ? null : PA;
  const keys = SPK()[who]; if (!keys) return null;
  let best = null, bd = 30; for (const a of CS.actors) if (keys.includes(a.look)) { const d = Math.hypot(a.x - P.x, a.z - P.z); if (d < bd) { bd = d; best = a; } }
  return best;
}
const CALM = ['idle', 'talk', 'phone', 'sitb'];
async function say(who, text, mood = '', col = '#ffd54a', dur) {
  if (CS.skip) return chk();
  const sp = CS.on ? speakerOf(who) : null, prevMode = sp ? sp.mode : null;
  if (sp && CALM.includes(sp.mode) && !sp.tgt && sp.mode !== 'phone' && sp.mode !== 'sitb') { sp.mode = 'talk'; if (sp === PA) P.h.anim.mode = 'talk'; }
  // auto over-the-shoulder shot when the director has held one static shot for a while
  if (sp && CS.on && CS.speaker !== sp && GT.t - CS.lastCamT > 3.5 && (!CS.cam || !CS.cam.dur || GT.t - CS.cam.t0 > CS.cam.dur)) {
    let li = null, ld = 7; for (const a of [PA, ...CS.actors]) if (a !== sp) { const d = Math.hypot(a.x - sp.x, a.z - sp.z); if (d < ld && d > .5) { ld = d; li = a; } }
    if (li) { const dx = sp.x - li.x, dz = sp.z - li.z, L = Math.hypot(dx, dz), side = CS.alt = -(CS.alt || 1); const bx = li.x - dx / L * 1.6 + (-dz / L) * .7 * side, bz = li.z - dz / L * 1.6 + (dx / L) * .7 * side; cam(bx, (li.y || 0) + 1.75, bz, sp.x, (sp.y || 0) + 1.5, sp.z, .9); CS.lastCamT = GT.t - 2; }
  }
  CS.speaker = sp;
  subEl.innerHTML = `<b style="color:${col}">${who}</b><span class="m">${MOODS[mood] || ''}</span><p></p><i>▶</i>`; subEl.classList.add('on');
  const p = subEl.querySelector('p'); let n = 0;
  const tw = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n >= text.length) clearInterval(tw); }, 22);
  const T = dur ?? clamp(1.4 + text.length * .055, 2.2, 7);
  await Promise.race([wait(T), new Promise(r => sayRes = r)]);
  clearInterval(tw); sayRes = null;
  if (sp && sp.mode === 'talk' && prevMode !== 'talk') { sp.mode = prevMode; if (sp === PA) P.h.anim.mode = prevMode; }
  chk();
}
/* ---------- actors ---------- */
const LOOKS = {
  grandma: { skin: 0xf1c8a8, hair: 0xd8d8d8, shirt: 0x6a4c93, pants: 0x4a3a5a, hat: 'none', scarf: true, scarfCol: 0xc62828, coat: true, winter: true, shoe: 0x3e2723 },
  ashot: { skin: 0xd9a47a, hair: 0x1b1b1b, shirt: 0xf5f5f5, pants: 0x37474f, apron: true, mustache: 0x1b1b1b, hat: 'none', winter: false },
  ashotHurt: { skin: 0xd9a47a, hair: 0x1b1b1b, shirt: 0x546e7a, pants: 0x37474f, mustache: 0x1b1b1b, bandage: true, hat: 'none', winter: false },
  sanya: { skin: 0xf0c9a0, hair: 0xb0884f, shirt: 0x6a1b9a, pants: 0x311b92, glasses: true, hat: 'none', winter: false, shoe: 0x111111 },
  valera: { skin: 0xf2b8a0, hair: 0xffffff, shirt: 0xc62828, pants: 0xc62828, beard: 0xf5f5f5, santa: true, winter: false, shoe: 0x111111, bag: true },
  director: { skin: 0xf5d0b0, hair: 0x8d4b2a, shirt: 0x00796b, pants: 0x263238, scarf: true, coat: true, hat: 'beanie', winter: true },
  masha: { skin: 0xffdbac, hair: 0xf9a825, shirt: 0xec407a, pants: 0x5c6bc0, kid: true, hat: 'beanie', scarf: true, winter: true },
  kid: { kid: true, winter: true },
  petrov: { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, mustache: 0x4e342e, shoe: 0x111111, winter: false },
  palych: { skin: 0xe0b090, hair: 0x9e9e9e, shirt: 0x33691e, pants: 0x3e2723, beard: 0x9e9e9e, hat: 'ushanka', winter: false },
  thug: { shirt: 0x111111, pants: 0x111111, hat: 'beanie', winter: false },
};
function actor(look, x, z, yaw = 0) { const h = makeHuman(LOOKS[look] || look); const a = { h, x, z, y: groundY(x, z), yaw, mode: 'idle', speed: 0, tgt: null, look }; h.root.position.set(x, a.y, z); CS.actors.push(a); return a; }
function clearActors() { for (const a of CS.actors) removeHuman(a.h); CS.actors.length = 0; }
function walkTo(a, x, z, sp = 1.7) { if (CS.skip) { a.x = x; a.z = z; return Promise.resolve(); } a.tgt = { x, z }; a.speed = sp; return until(() => !a.tgt); }
function face(a, b) { a.yaw = Math.atan2(b.x - a.x, b.z - a.z); if (a === PA) P.yaw = a.yaw; }
function mode(a, m) { a.mode = m; const h = a === PA ? P.h : a.h; h.anim.t = 0; if (a === PA) h.anim.mode = m; }
// the player as an actor
const PA = { get x() { return P.x; }, set x(v) { P.x = v; }, get z() { return P.z; }, set z(v) { P.z = v; }, get y() { return P.y; }, get yaw() { return P.yaw; }, set yaw(v) { P.yaw = v; }, h: null, mode: 'idle', tgt: null, speed: 0 };
function tickActors(dt) {
  for (const a of [...CS.actors, ...(CS.on ? [PA] : [])]) {
    const h = a === PA ? P.h : a.h; if (!h) continue;
    let sp = 0;
    if (a.tgt) { const dx = a.tgt.x - a.x, dz = a.tgt.z - a.z, d = Math.hypot(dx, dz); if (d < .25) a.tgt = null; else { sp = a.speed; a.x += dx / d * sp * dt; a.z += dz / d * sp * dt; a.yaw += angDiff(a.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8); } }
    const md = a === PA ? (P.h.anim.mode === 'sit' ? 'sit' : a.mode) : a.mode;
    h.anim.speed = sp; h.anim.mode = sp > 0 ? (md === 'cry' || md === 'drunk' ? md : 'idle') : md; h.anim.aim = 0;
    animate(h, dt);
    if (a === PA) { if (!P.car) { P.y = groundY(P.x, P.z); h.root.position.set(P.x, P.y, P.z); h.root.rotation.y = P.yaw; h.carMat = null; } }
    else { a.y = groundY(a.x, a.z); h.root.position.set(a.x, a.y, a.z); h.root.rotation.y = a.yaw; }
  }
}
// awaitable phone call (portrait = coloured initial)
function phoneCall(who, text, col = '#7CFC6A', img = null) {
  return new Promise(res => {
    sfx('ring'); callEl.querySelector('.who').innerHTML = `📞 ${who}`; callEl.querySelector('.txt').textContent = text;
    const im = callEl.querySelector('img'); if (img) { im.src = img; im.style.display = ''; } else im.style.display = 'none';
    callEl.querySelector('.av').textContent = img ? '' : who[0]; callEl.querySelector('.av').style.background = col; callEl.querySelector('.av').style.display = img ? 'none' : '';
    callEl.style.display = 'flex';
    const btn = callEl.querySelector('button'); btn.onclick = () => { btn.onclick = null; callEl.style.display = 'none'; sfx('click'); res(); };
  }).then(chk);
}

/* =================== STORY: «Новый год в Кривозаводске» =================== */
const SC = { m: '#ffd54a', g: '#ce93d8', a: '#ffab40', s: '#b388ff', v: '#ff5252', d: '#80cbc4', k: '#f48fb1', p: '#64b5f6', o: '#a5d6a7' };
const N = { m: 'Мелстрой', g: 'Бабушка Зина', a: 'Ашот', s: 'Продюсер Саня', v: 'Дед Мороз Валера', d: 'Людмила Петровна', k: 'Маша', p: 'Капитан Петров', o: 'Палыч' };
function blockOfDoor(d) { return [Math.floor((d.x + HALF) / PITCH), Math.floor((d.z + HALF) / PITCH)]; }
function storyPOI() {
  const find = (bx, bz) => doors.find(d => d.kind === 'house' && blockOfDoor(d)[0] === bx && blockOfDoor(d)[1] === bz);
  POI.grandma = find(6, 3) || doors.find(d => d.kind === 'house'); POI.grandma.kind = 'none'; addSign(POI.grandma, 'ДОМ БАБУШКИ ЗИНЫ', '#fff8e1', '#6d4c41', 8, 4.6);
  POI.orphan = find(4, 6) || doors.filter(d => d.kind === 'house')[3]; POI.orphan.kind = 'none'; addSign(POI.orphan, 'ДЕТДОМ «СОЛНЫШКО»', '#fff59d', '#e65100', 10, 4.8);
}
const out = (d, k = 3) => ({ x: d.x + d.nx * k, z: d.z + d.nz * k });
const near = (p, r) => Math.hypot(P.x - p.x, P.z - p.z) < r;
const stopped = () => !P.car || speedOf(P.car) < 3;
function mEnt(e) { if (RT.run) RT.run.ents.push(e); return e; }
function failM(msg) { const r = RT.run; if (r) { r.tok.dead = true; r.tok.why = msg; } throw new Abort(msg); }
// put the player on foot next to a spot, facing it
function placePlayer(x, z, yaw) { if (P.car) { const c = P.car; exitCar(); c.vx = c.vz = 0; } P.x = x; P.z = z; P.y = groundY(x, z); P.yaw = yaw; P.downT = 0; P.h.rd = null; }

const MISSIONS = [
  /* 1 */ { t: '31 декабря', async run() {
    const I = P.inside && P.inside.door.kind === 'mansion' ? P.inside : null;
    if (I) {
      await csStart(); placePlayer(I.X + 7.2, I.Z - I.D / 2 + 3, -Math.PI / 2 + Math.PI); P.inside = I; mode(PA, 'sitb');
      await cam(I.X + 3.5, 2.2, I.Z - I.D / 2 + 6.5, I.X + 7.2, 1, I.Z - I.D / 2 + 3, 0); sfx('ring'); await wait(1.4);
      await cam(I.X + 4.6, 1.6, I.Z - I.D / 2 + 4.4, I.X + 7.2, 1.2, I.Z - I.D / 2 + 3, 2); mode(PA, 'phone');
      await say(N.g + ' (по телефону)', 'Внучек, это бабушка. Ты не спишь?', 'love', SC.g);
      await say(N.m, 'Ба... тридцать первое декабря, семь утра. Что случилось?', '', SC.m);
      await say(N.g + ' (по телефону)', 'Мне письмо пришло. Дом наш сносить будут. Пишут — под какой-то «Мелстрой-Сити»...', 'sad', SC.g);
      mode(PA, 'facepalm'); await camAt(PA, 2.2, 1.7, 0, 1.6, .6);
      await say(N.m, 'Под ЧТО?!', 'shock', SC.m);
      mode(PA, 'phone'); await say(N.g + ' (по телефону)', 'Приезжай, внучек. Я пирожков напекла. С капустой, как ты любишь.', 'love', SC.g);
      await csEnd(); P.x = I.X; P.z = I.Z + I.D / 2 - 2; P.y = 0;
    }
    const G = out(POI.grandma, 2.5);
    setObj('Поезжай к бабушке Зине', G.x, G.z, 'Гелик стоит у входа в особняк');
    await until(() => !P.inside && near(G, 9) && stopped());
    await csStart(); placePlayer(G.x + POI.grandma.nx * 2.5, G.z + POI.grandma.nz * 2.5, Math.atan2(-POI.grandma.nx, -POI.grandma.nz));
    const g = actor('grandma', POI.grandma.x, POI.grandma.z, Math.atan2(POI.grandma.nx, POI.grandma.nz));
    await camTwo(PA, g, 1, 5); walkTo(g, G.x, G.z, 1.1); await wait(1.6); face(g, PA); face(PA, g);
    mode(g, 'talk'); await say(N.g, 'Вот, смотри. «Снос дома в связи со строительством ЖК Мелстрой-Сити». И подпись — твоя, внучек.', 'sad', SC.g);
    mode(g, 'idle'); mode(PA, 'shrug'); await camAt(PA, 2.4, 1.7, .4, 1.6);
    await say(N.m, 'Ба, клянусь, я ничего не подписывал! Ну... может, на стриме. Я на стримах много чего подписывал...', 'shock', SC.m);
    mode(g, 'cry'); await camAt(g, 2.2, 1.55, -.3, 1.4, 1);
    await say(N.g, 'Я здесь пятьдесят лет живу. Дедушка твой каждый Новый год ёлку прямо под окном ставил...', 'sad', SC.g);
    await wait(.8); mode(PA, 'hug'); mode(g, 'hug'); PA.x = g.x - Math.sin(PA.yaw) * .55; PA.z = g.z - Math.cos(PA.yaw) * .55; await camTwo(PA, g, -1, 3.2, 1.2);
    await say(N.m, 'Ба. Никто твой дом не тронет. Слово Мелстроя.', 'love', SC.m);
    mode(g, 'laugh'); mode(PA, 'idle'); await say(N.g, 'Ой, «слово Мелстроя»... Ты мне в прошлом году тоже обещал позвонить на день рождения.', 'laugh', SC.g);
    mode(PA, 'shrug'); await say(N.m, '...Справедливо.', 'cool', SC.m);
    mode(g, 'talk'); await say(N.g, 'На, пирожок. Горячий. Иди разберись, кто тебя так подставил.', 'love', SC.g);
    S.hp = 100; updHud(); await csEnd();
  } },
  /* 2 */ { t: 'Ашот всё знает', async run() {
    await phoneCall(N.a, 'Брат!!! Срочно приезжай! Тут такое! Шаурма горит! Нет, шаурма не горит, это я горю! Приезжай!', SC.a);
    const A = out(POI.shaurma, 3);
    setObj('Приезжай к Ашоту', A.x, A.z, 'Шаурма у Ашота');
    await until(() => near(A, 10) && stopped());
    await csStart(); placePlayer(A.x + POI.shaurma.nx * 3, A.z + POI.shaurma.nz * 3, Math.atan2(-POI.shaurma.nx, -POI.shaurma.nz));
    const a = actor('ashot', A.x, A.z, Math.atan2(POI.shaurma.nx, POI.shaurma.nz)); mode(a, 'dance');
    await camTwo(PA, a, 1, 5); await wait(1.2); mode(a, 'talk');
    await say(N.a, 'Брат! Заходил человек Сани. Хотел купить мою точку. Я сказал: шаурма не продаётся! Он сказал: всё продаётся!', 'angry', SC.a);
    await say(N.m, 'Саня? Мой продюсер Саня?', 'shock', SC.m);
    mode(a, 'laugh'); await say(N.a, 'Твой БЫВШИЙ продюсер Саня. Помнишь стрим, где ты пьяный расписывался на всём подряд? На кепках, на шаурме, на кошке?', 'laugh', SC.a);
    mode(PA, 'facepalm'); await camAt(PA, 2.3, 1.7, .3, 1.6, .5); await say(N.m, '...Помню только начало. И кошку.', 'sad', SC.m);
    mode(a, 'talk'); await camAt(a, 2.6, 1.7, -.3, 1.5); await say(N.a, 'Он тебе договор подсунул! Теперь стройка на месте бабушкиного дома — «по личной просьбе Мелстроя»!', 'angry', SC.a);
    mode(a, 'point'); a.yaw += 1.2; await say(N.a, 'Смотри! Вон его люди на чёрной машине! Листовки клеят! ДЕРЖИ ИХ!', 'shock', SC.a);
    await csEnd();
    const thug = mEnt(spawnTraffic('sedan', P.x, P.z, 25, 80, 'npc', true)); if (!thug) failM('Не нашлось машины'); thug.col = 0x111111; thug.bodyMat.color.setHex(0x111111); thug.keep = true; thug.ai.mode = 'flee'; thug.ai.t = 999; thug.hp = thug.T.hp = 160;
    toast('Разбей машину — тарань её или стреляй', '', 2500);
    await until(() => { setObj(`Разбей машину Саниных людей · ${Math.max(0, Math.round(thug.hp / 1.6))}%`, thug.x, thug.z); if (Math.hypot(thug.x - P.x, thug.z - P.z) > 260) failM('Они уехали. Попробуй ещё раз'); return thug.hp < 55 || thug.dead; });
    thug.burnT = 0; thug.ai = null; thug.driver = null; thug.brake = 1; if (thug.dh) { removeHuman(thug.dh); thug.dh = null; }
    const en = []; for (const s of [-1, 1]) { const [x, z] = toWorld(thug, s * (thug.T.W / 2 + 1), 0); en.push(mEnt(spawnChar('enemy', x, z, { keep: true, hp: 70, group: 'thug2', shirt: 0x111111, weapon: s < 0 ? 'bat' : 'pistol' }))); }
    en.forEach(e => { e.aggro = true; bubble(e, pick(['Ты чё, бессмертный?', 'Саня привет передаёт!']), 2.5); });
    await until(() => { const l = en.filter(e => !e.dead).length; setObj(`Разберись с громилами: ${l}`, en.find(e => !e.dead)?.x, en.find(e => !e.dead)?.z); return l === 0; });
    setObj('');
    await phoneCall(N.s, 'Ну что, звёздочка, поиграл в Брюса Уиллиса? Документы подписаны. Первого января бульдозер приедет к бабке. С наступающим! Ха-ха-ха!', SC.s);
  } },
  /* 3 */ { t: 'Дед Мороз напрокат', async run() {
    await phoneCall(N.d, 'Здравствуйте, это детдом «Солнышко». Вы обещали детям праздник... Дед Мороз пришёл, но он... странный. Он убежал в парк с мешком подарков!', SC.d);
    const Y = POI.yolka || POI.park, B = { x: Y.x + 9, z: Y.z + 3 };
    setObj('Найди Деда Мороза в парке у ёлки', B.x, B.z);
    await until(() => near(B, 22) && !P.car);
    await csStart(); placePlayer(B.x + 6, B.z + 4, Math.atan2(-6, -4));
    const v = actor('valera', B.x, B.z, .9); mode(v, 'drunk');
    await cam(B.x + 3, 1.6, B.z + 3.5, B.x, 1.4, B.z, 0); await wait(.5);
    await say(N.v, '♪ В лесу родилась ёлочка... в лесу она... эээ... росла? ♪', 'drunk', SC.v);
    face(v, PA); await camTwo(PA, v, 1, 6, 1); await say(N.m, 'Дед Мороз! Отдай мешок, это подарки для детей!', 'angry', SC.m);
    mode(v, 'laugh'); await say(N.v, 'Ты кто? Снегурочка? Какая-то ты небритая, Снегурочка...', 'drunk', SC.v);
    mode(PA, 'facepalm'); await wait(1); mode(v, 'idle'); await say(N.v, 'Не догонишь! Хо-хо-хо!', 'laugh', SC.v, 1.6);
    await csEnd();
    const r = mEnt(spawnChar('ped', B.x, B.z, LOOKS.valera)); r.keep = true; r.state = 'runner'; r.job = 'runner'; r.hp = 9999;
    let tLeft = 75, slipT = 5;
    await until(() => {
      tLeft -= 1 / 30; slipT -= 1 / 30; setObj(`Догони Деда Мороза · ${Math.ceil(tLeft)} с`, r.x, r.z);
      if (tLeft <= 0) failM('Валера убежал. Попробуй ещё раз');
      if (slipT <= 0 && r.downT <= 0) { slipT = rand(5, 8); startRagdoll(r.h, Math.sin(r.yaw) * 3, 2, Math.cos(r.yaw) * 3, 1); r.downT = 1.6; bubble(r, pick(['Ой-ой-ой!', 'Скользко!', 'Мои валенки!']), 1.4); }
      return !P.car && Math.hypot(r.x - P.x, r.z - P.z) < 1.8 && r.downT <= 0;
    });
    const vx = r.x, vz = r.z; removeChar(r);
    await csStart(); const v2 = actor('valera', vx, vz, 0); face(v2, PA); face(PA, v2); mode(v2, 'sitb');
    await camTwo(PA, v2, 1, 4);
    mode(v2, 'cry'); await say(N.v, 'Прости, сынок... Меня жена выгнала. Под Новый год. Сказала: «Валера, ты даже Дед Мороз ненастоящий»...', 'sad', SC.v);
    mode(PA, 'kneel'); await camAt(PA, 2.4, 1.2, .5, 1.1, 1);
    await say(N.m, 'Валер... Для этих детей ты будешь самым настоящим. Поехали к ним. Будешь лучшим Дедом Морозом в истории.', 'love', SC.m);
    mode(v2, 'cheer'); mode(PA, 'idle'); await camTwo(PA, v2, -1, 4, .8); await say(N.v, 'А шаурму купишь?', 'happy', SC.v);
    mode(PA, 'laugh'); await say(N.m, 'Куплю. Где мешок?', 'laugh', SC.m);
    mode(v2, 'shrug'); await say(N.v, 'Мешок... Мешок я, кажется, гопникам продал. За сто рублей и пирожок. Я был голоден!', 'drunk', SC.v);
    mode(PA, 'facepalm'); await say(N.m, 'ВАЛЕРА!!!', 'angry', SC.m, 1.6);
    await csEnd();
  } },
  /* 4 */ { t: 'Подарки на районе', async run() {
    const vx = roadPos(1) - 6.1, vz = roadPos(6) + 30;
    const van = mEnt(makeCar('van', 0xc62828)); van.x = vx; van.z = vz; van.yaw = 0; van.y = groundY(vx, vz); van.keep = true; van.brake = 1; cars.push(van);
    const en = []; for (let i = 0; i < 6; i++) { const g = mEnt(spawnChar('gang', vx + rand(-6, 6), vz + rand(-6, 6), { keep: true, group: 'gifts', guard: { x: vx + rand(-4, 4), z: vz + rand(-4, 4) } })); en.push(g); }
    setObj('Забери фургон с подарками у гопников', vx, vz, 'Район гопников, юго-запад');
    await until(() => { if (van.dead) failM('Фургон сгорел вместе с подарками...'); return P.car === van; });
    toast('🎁 Подарки у тебя! Гони в детдом!', 'good'); en.forEach(e => e.aggro = true);
    for (let k = 0; k < 2; k++) { const c = mEnt(spawnTraffic('sedan', P.x, P.z, 25, 70, 'npc', true)); if (c) { c.ai.mode = 'angry'; c.ai.t = 999; c.keep = true; } }
    const O = out(POI.orphan, 4); let tLeft = 160;
    await until(() => { tLeft -= 1 / 30; setObj(`Довези подарки в детдом · ${Math.ceil(tLeft)} с · фургон ${Math.max(0, Math.round(van.hp / van.T.hp * 100))}%`, O.x, O.z); if (van.dead || van.burnT) failM('Фургон разбит... Подарки сгорели'); if (tLeft <= 0) failM('Не успел... Дети ждут, попробуй снова'); return P.car === van && near(O, 10) && speedOf(van) < 3; });
  } },
  /* 5 */ { t: 'Детдом «Солнышко»', async run() {
    const O = out(POI.orphan, 4), yaw = Math.atan2(POI.orphan.nx, POI.orphan.nz);
    await csStart(); placePlayer(O.x + POI.orphan.nx * 2, O.z + POI.orphan.nz * 2, yaw + Math.PI);
    const d = actor('director', POI.orphan.x + POI.orphan.nx, POI.orphan.z + POI.orphan.nz, yaw);
    const kids = []; for (let i = 0; i < 6; i++) kids.push(actor('kid', POI.orphan.x + POI.orphan.nx * 1.2 + rand(-1, 1), POI.orphan.z + POI.orphan.nz * 1.2 + rand(-1, 1), yaw));
    const m = actor('masha', POI.orphan.x + POI.orphan.nx, POI.orphan.z + POI.orphan.nz + .5, yaw);
    const v = actor('valera', O.x - 4 * Math.cos(yaw), O.z + 4 * Math.sin(yaw), yaw);
    kids.forEach((k, i) => { walkTo(k, O.x + Math.sin(i * 1.05) * 2.6, O.z + Math.cos(i * 1.05) * 2.6, 3); });
    await cam(O.x + POI.orphan.nx * 8, 3.2, O.z + POI.orphan.nz * 8, O.x, 1.2, O.z, 0); await wait(1.4);
    kids.forEach(k => { face(k, v); mode(k, 'cheer'); }); walkTo(v, O.x, O.z, 1.5); await wait(1.2); mode(v, 'dance');
    await say(N.v, 'Хо-хо-хо! А кто тут весь год хорошо себя вёл?!', 'happy', SC.v);
    await say('Дети', 'МЫЫЫЫЫ!!!', 'happy', SC.k, 1.8);
    face(d, PA); mode(d, 'talk'); await camTwo(PA, d, 1, 4.5, 1);
    await say(N.d, 'Спасибо вам... Они так ждали. В прошлом году к нам вообще никто не пришёл. Даже Дед Мороз.', 'sad', SC.d);
    mode(d, 'idle'); walkTo(m, P.x + Math.sin(P.yaw) * 1.1, P.z + Math.cos(P.yaw) * 1.1, 1.3); await wait(1.2); face(m, PA); face(PA, m);
    await camAt(m, 2, 1.1, .5, .9, .8);
    await say(N.k, 'Дядя Мелстрой... А вы правда самый богатый?', 'love', SC.k);
    await say(N.m, 'Ну... почти.', 'cool', SC.m);
    await say(N.k, 'Тогда можно мне не подарок... А чтобы вы к нам ещё приходили? Не только на Новый год.', 'love', SC.k);
    mode(PA, 'kneel'); await camTwo(PA, m, 1, 2.6, 1.4); await wait(1);
    await say(N.m, 'Обещаю, Маш. Слово Мелстроя.', 'love', SC.m);
    mode(m, 'hug'); mode(PA, 'hug'); sfx('win', .5); await wait(1.6);
    face(v, PA); mode(v, 'cry'); await camAt(v, 2.4, 1.7, 0, 1.6, .6); await say(N.v, 'Я сейчас тоже заплачу... Всё. Плачу. Где мой пирожок...', 'sad', SC.v);
    kids.forEach(k => mode(k, 'cheer')); await say('Дети', 'В СНЕЖКИ! В СНЕЖКИ С МЕЛСТРОЕМ!', 'happy', SC.k, 2);
    await csEnd();
    S.weapons.snowball = 1; S.cur = 'snowball'; updHud(); toast('❄️ Новое оружие: <b>Снежки</b>', 'good', 2500);
    const g = spawnKidGroup(O.x, O.z); g.vsPlayer = true; g.kids.forEach(k => { k.keep = true; mEnt(k); }); kidHits = 0;
    let tLeft = 60;
    await until(() => { tLeft -= 1 / 30; setObj(`Снежная битва! Попаданий: ${kidHits}/12 · ${Math.ceil(tLeft)} с`, O.x, O.z); return kidHits >= 12 || tLeft <= 0; });
    const won = kidHits >= 12;
    await csStart(); mode(PA, 'lie'); const kk = []; for (let i = 0; i < 4; i++) { const k = actor('kid', P.x + Math.sin(i * 1.6) * 1.6, P.z + Math.cos(i * 1.6) * 1.6, 0); face(k, PA); mode(k, 'laugh'); kk.push(k); }
    await cam(P.x + 2, 3.5, P.z + 2, P.x, .3, P.z, 0); await wait(.6);
    await say(N.m, won ? 'Я победил... но почему мне так хорошо в этом сугробе?' : 'Я проиграл детям. Официально. Чат, не смейтесь.', 'laugh', SC.m);
    await say(N.m, 'Чат... это лучший стрим в моей жизни.', 'love', SC.m);
    chatMsg('ЛУЧШИЙ СТРИМ 😭😭😭', 'hot'); chatMsg('я плачу', ''); chatMsg('💸 донат 5 000 ₽: детдому!', 'donate'); S.money += 5000; hype(30); updHud();
    await csEnd(); g.kids.forEach(k => k.keep = false);
  } },
  /* 6 */ { t: 'Без шаурмы', async run() {
    await phoneCall('Гиви, брат Ашота', 'Мелстрой-джан, беда... Ашота побили люди Сани. Шаурмичную сожгли. Он в больнице, тебя зовёт.', '#ef5350');
    const H = out(POI.hospital, 3.5); setObj('Поезжай в больницу к Ашоту', H.x, H.z);
    await until(() => near(H, 10) && stopped());
    await csStart(); placePlayer(H.x + 1.8, H.z + 1, 0); const a = actor('ashotHurt', H.x, H.z, 0); face(a, PA); face(PA, a); mode(a, 'sitb');
    await camTwo(PA, a, 1, 4.2);
    mode(a, 'cry'); await say(N.a, 'Брат... Шаурмы больше нет. Двадцать лет я её крутил. Двадцать лет!', 'sad', SC.a);
    await say(N.m, 'Ашот... Это из-за меня.', 'sad', SC.m);
    mode(a, 'laugh'); await camAt(a, 2.2, 1.3, .4, 1.1, .6); await say(N.a, 'Не из-за тебя. Из-за Сани. И немножко из-за того, что я назвал его громил «шаурма-головами».', 'laugh', SC.a);
    mode(PA, 'laugh'); await wait(1); mode(a, 'talk');
    await say(N.a, 'Знаешь, что обидно? Соус. Тридцать лет рецепт берёг. Теперь он только в моём сердце... и немножко на куртке.', 'sad', SC.a);
    mode(PA, 'phone'); sfx('ring'); await camAt(PA, 2.2, 1.7, -.5, 1.6, .5);
    await say(N.s + ' (по телефону)', 'Звёздочка! Слышал про Ашота? Несчастный случай. Бывает. Подпиши отказ от особняка — и бабкин дом не тронем.', 'evil', SC.s);
    await say(N.s + ' (по телефону)', 'А, и кстати. Полиция уже едет. Я им сказал, что это ТЫ поджёг шаурмичную. Ха-ха-ха!', 'evil', SC.s);
    mode(PA, 'idle'); await say(N.a, 'Брат, беги! И это... найди мне потом новый вертел.', 'shock', SC.a);
    await csEnd();
    addWanted(3); const en = []; for (let i = 0; i < 3; i++) { const [x, z] = [H.x + rand(-25, 25), H.z + rand(-25, 25)]; if (!pointBlocked(x, z)) en.push(mEnt(spawnChar('enemy', x, z, { keep: true, hp: 70, weapon: 'uzi', shirt: 0x111111, group: 'amb' }))); }
    en.forEach(e => e.aggro = true);
    await until(() => { setObj(S.wanted ? 'Засада! Оторвись от полиции' : ''); return S.wanted === 0; });
    en.forEach(e => e.keep = false);
  } },
  /* 7 */ { t: 'Бабушка', async run() {
    await phoneCall(N.g, '«Внучек...» — Звёздочка, это снова Саня. Бабушка у меня. На стройке. Приезжай один. Будем подписывать бумажки. Ха-ха-ха!', SC.s);
    await fadeTo(() => { TOD.t = 23 / 24; toast('🕚 23:00. Стройка «Мелстрой-Сити»', '', 2500); });
    if (!S.weapons.rpg || S.ammo.rpg < 3) { S.weapons.rpg = 1; S.ammo.rpg = Math.max(S.ammo.rpg || 0, 4); toast('🚀 Палыч передал тебе РПГ: «На всякий случай, сынок»', 'good', 3500); }
    if (S.armor < 60) S.armor = 100; updHud();
    const st = POI.site, gx = st.x, gz = st.z + 4;
    const g = actor('grandma', gx, gz, 0); mode(g, 'sitb');
    const en = []; for (let i = 0; i < 8; i++) en.push(mEnt(spawnChar('enemy', st.x + rand(-22, 22), st.z + rand(-22, 22), { keep: true, hp: 85, group: 'site', weapon: i < 3 ? 'uzi' : 'pistol', shirt: 0x212121, guard: { x: st.x + rand(-16, 16), z: st.z + rand(-16, 16) } })));
    const sx = st.x - 8, sz = st.z - 6; const dz = mEnt(makeCar('dozer')); dz.x = sx; dz.z = sz; dz.yaw = 0; dz.y = groundY(sx, sz); dz.keep = true; dz.brake = 1; cars.push(dz);
    setObj('Спаси бабушку: пробейся на стройку', gx, gz);
    await until(() => { const l = en.filter(e => !e.dead).length; setObj(`Спаси бабушку · охраны: ${l}`, gx, gz); return (l <= 2 && near({ x: gx, z: gz }, 3) && !P.car) || l === 0 && near({ x: gx, z: gz }, 3); });
    await csStart(); placePlayer(gx + 1.2, gz + 1.2, 0); face(PA, g); mode(g, 'cry'); await camTwo(PA, g, 1, 3.5);
    await say(N.g, 'Внучек! Я знала, что ты придёшь! Я им всем сказала, что ты придёшь!', 'love', SC.g);
    mode(g, 'hug'); mode(PA, 'hug'); await wait(1.2);
    const s = actor('sanya', sx, sz + 3, Math.PI); mode(s, 'laugh'); await camAt(s, 4, 2.2, 0, 1.6, 1);
    await say(N.s, 'Как трогательно! Бабушка и внучек. Прямо контент! А теперь — снос по расписанию!', 'evil', SC.s);
    removeHuman(s.h); CS.actors.splice(CS.actors.indexOf(s), 1);
    await cam(dz.x + 8, 4, dz.z + 10, dz.x, 1.5, dz.z, .6); sfx('boom', .4); shakeT = .4; await wait(1);
    mode(g, 'talk'); await camAt(g, 2.5, 1.6, 0, 1.4, .5); await say(N.g, 'Внучек, он к моему дому поехал! Там же дедушкины фотографии!', 'shock', SC.g);
    await csEnd(true); g.x = gx; g.z = gz; mode(g, 'sitb');
    dz.driver = 'script'; dz.brake = 0; addDriver(dz, 'ped');
    const home = out(POI.grandma, 2); let dozerWarn = false;
    await until(() => {
      // bulldozer drives to grandma's house
      const dx = home.x - dz.x, dzz = home.z - dz.z, d = Math.hypot(dx, dzz);
      if (!dz.dead && dz.hp > 0) { const want = Math.atan2(dx, dzz); dz.steer = clamp(-angDiff(dz.yaw, want) * 2, -1, 1); dz.thr = 1; dz.brake = 0; }
      setObj(`Останови бульдозер Сани! ${Math.round(Math.max(0, dz.hp) / 4.5)}% · до дома ${Math.round(d)} м`, dz.x, dz.z);
      if (d < 9 && !dz.dead && dz.hp > 0) failM('Бульдозер снёс бабушкин дом... Попробуй ещё раз');
      if (!dozerWarn && d < 80) { dozerWarn = true; toast('⚠️ Бульдозер почти у дома!', 'bad'); }
      return dz.hp <= 0 || dz.dead;
    });
    dz.thr = 0; dz.brake = 1; dz.driver = null; if (dz.dh) { removeHuman(dz.dh); dz.dh = null; } dz.burnT = 0;
    clearActors();
    await csStart(); const [ox, oz] = toWorld(dz, dz.T.W / 2 + 1.5, 0); placePlayer(ox + 4, oz + 3, 0);
    const s2 = actor('sanya', ox, oz, 0); startRagdoll(s2.h, 0, 2, 2, 0); await cam(ox + 5, 2.5, oz + 5, ox, .5, oz, 0); await wait(1.6); s2.h.rd = null; mode(s2, 'kneel'); face(s2, PA); face(PA, s2);
    await say(N.s, 'Кха-кха... Это... это был КОНТЕНТ! Я же для тебя старался!', 'shock', SC.s);
    const pc = mEnt(makeCar('police')); [pc.x, pc.z] = [ox - 6, oz + 2]; pc.yaw = 1; pc.y = groundY(pc.x, pc.z); pc.brake = 1; cars.push(pc);
    const p = actor('petrov', ox - 4, oz + 3, 0); walkTo(p, ox - 1, oz + 1, 2); await camTwo(p, s2, 1, 5, 1); face(p, s2); mode(p, 'point');
    await say(N.p, 'Александр Санин, вы задержаны. За поджог, похищение бабушки и угон бульдозера.', 'cool', SC.p);
    mode(s2, 'shrug'); await say(N.s, 'Бульдозер мой!', 'angry', SC.s);
    await say(N.p, 'Бульдозер муниципальный.', 'cool', SC.p);
    face(p, PA); mode(p, 'talk'); await camTwo(PA, p, -1, 4.5, 1);
    await say(N.p, 'Мелстрой. Ты, конечно, псих. Полгорода разнёс... Но в этот раз — красавчик. Документы на снос аннулируем.', 'cool', SC.p);
    mode(PA, 'cheer'); await say(N.m, 'Капитан, а штрафы за полгорода тоже аннулируем?', 'happy', SC.m);
    mode(p, 'laugh'); await say(N.p, 'Не наглей.', 'laugh', SC.p);
    S.wanted = 0; updHud(); await csEnd();
  } },
  /* 8 */ { t: 'С Новым годом!', async run() {
    await phoneCall(N.g, 'Внучек! Все собираются в парке у ёлки! Ашота из больницы отпустили, Валера уже там... поёт. Приходи к полуночи!', SC.g);
    if (TOD.t < .9 && TOD.t > .2) await fadeTo(() => { TOD.t = 23.8 / 24; });
    const Y = POI.yolka || POI.park; const E = { x: Y.x, z: Y.z + 8 };
    setObj('Иди к ёлке в парке. Скоро полночь!', E.x, E.z);
    await until(() => near(E, 14) && !P.car);
    TOD.t = 23.92 / 24; TOD.snow = .5;
    await csStart(); placePlayer(E.x, E.z, Math.PI);
    const cast = [['grandma', -2, 1.5], ['ashotHurt', 2, 1.6], ['valera', -3.5, -.5], ['director', 3.5, -.3], ['petrov', 5, 1.5], ['palych', -5, 1.4], ['masha', -1, -1.6]];
    const A = {}; for (const [l, dx, dz] of cast) { const a = actor(l, E.x + dx, E.z + dz, Math.PI); A[l] = a; }
    const kids = []; for (let i = 0; i < 5; i++) { const k = actor('kid', E.x + rand(-4, 4), E.z - 2.5 + rand(-1, 1), Math.PI); kids.push(k); }
    for (const a of [...Object.values(A), ...kids]) face(a, PA);
    await cam(Y.x + 16, 5, Y.z + 20, Y.x, 6, Y.z, 0); await cam(Y.x + 6, 2.4, Y.z + 14, Y.x, 2.2, Y.z + 6, 3);
    mode(A.ashotHurt, 'talk'); await camAt(A.ashotHurt, 2.4, 1.7, -.4, 1.6, .8);
    await say(N.a, 'Брат, я тут подумал. Шаурмичную отстроим. Назовём «Шаурма у Мелстроя»!', 'happy', SC.a);
    await camTwo(PA, A.ashotHurt, 1, 4, .8); await say(N.m, '«У Ашота». Всегда — у Ашота.', 'love', SC.m);
    mode(A.ashotHurt, 'cry'); await wait(1);
    mode(A.valera, 'cheer'); await camAt(A.valera, 3, 2, .3, 1.6, .8); await say(N.v, 'Дети! Считаем до нуля! Громко!', 'happy', SC.v);
    for (const a of [...Object.values(A), ...kids]) { face(a, Y); }
    await cam(Y.x + 2, 1.8, Y.z + 16, Y.x, 8, Y.z, 1);
    for (let n = 10; n >= 1; n--) { await say('Все', `${n}...`, n < 4 ? 'shock' : 'happy', '#ffffff', CS.skip ? 0 : .7); }
    TOD.t = 0; for (let i = 0; i < 14; i++) firework(Y.x + rand(-60, 60), Y.z + rand(-60, 60) - 30, 1.6);
    for (const a of [...Object.values(A), ...kids]) mode(a, Math.random() < .5 ? 'dance' : 'cheer'); mode(PA, 'cheer');
    await say('Все', 'С НОВЫМ ГОДОМ!!!', 'happy', '#ffffff', 2.4);
    let fwI = setInterval(() => firework(Y.x + rand(-70, 70), Y.z + rand(-70, 70) - 20, 1.3), 600);
    await cam(Y.x + 10, 9, Y.z + 22, Y.x, 9, Y.z, 4);
    face(PA, { x: P.x, z: P.z + 5 }); mode(PA, 'talk'); await camAt(PA, 2.6, 1.7, 0, 1.6, 1.2);
    await say(N.m, 'Чат... Я думал, главное — это донаты. Миллионы. Гелики.', 'love', SC.m);
    await say(N.m, 'А оказалось, главное — вот они. Люди рядом. С Новым годом, Кривозаводск!', 'love', SC.m);
    chatMsg('С НОВЫМ ГОДОМ 🎆🎆🎆', 'hot'); chatMsg('💸 донат 10 000 ₽: за бабушку!', 'donate'); chatMsg('я реально плачу', ''); S.money += 10000; hype(40);
    mode(A.grandma, 'talk'); await camTwo(PA, A.grandma, 1, 4, 1); await say(N.g, 'Внучек... а пирожки-то будешь?', 'love', SC.g);
    mode(PA, 'laugh'); for (const a of Object.values(A)) mode(a, 'laugh'); await say(N.m, 'Ба... давай пирожки.', 'laugh', SC.m);
    await cam(Y.x + 30, 18, Y.z + 40, Y.x, 10, Y.z, 4);
    clearInterval(fwI); await csEnd();
    await showCredits();
  } },
];
async function fadeTo(fn) { $('#fade').style.opacity = 1; await wait(.5); fn(); await wait(.3); $('#fade').style.opacity = 0; }
function showCredits() {
  return new Promise(res => {
    const el = $('#credits'); el.style.display = 'flex'; el.scrollTop = 0; sfx('win');
    const close = () => { el.style.display = 'none'; el.onclick = null; res(); };
    el.onclick = close; setTimeout(close, 22000);
  });
}

/* ---------- runner ---------- */
let missionIdx = -1;
async function runMission(i) {
  if (RT.run || i >= MISSIONS.length) return;
  const M = MISSIONS[i]; missionIdx = i;
  RT.run = { i, tok: { dead: false }, ents: [] };
  $('#mtitle').innerHTML = `<small>МИССИЯ ${i + 1} / ${MISSIONS.length}</small>${M.t}`; $('#mtitle').classList.add('on'); setTimeout(() => $('#mtitle').classList.remove('on'), 3500);
  try {
    await M.run();
    if (RT.run && !RT.run.tok.dead) {
      cleanMission(false); S.story = i + 1; save(); sfx('win'); hype(15, 'evade');
      const reward = [800, 2500, 2000, 4000, 3000, 3500, 12000, 20000][i] || 1000; S.money += reward; updHud();
      toast(`✅ <b>${M.t}</b> — пройдено! +${fmt(reward)} ₽`, 'good', 4500);
      if (S.story < MISSIONS.length) nextMissionT = 7;
    }
  } catch (e) {
    if (!(e instanceof Abort)) console.error(e);
    const why = e instanceof Abort ? e.why : 'Ошибка миссии';
    cleanMission(true);
    if (why && why !== 'death') toast('❌ ' + why, 'bad', 3500);
    nextMissionT = why === 'death' ? 5 : 3.5;
  }
}
function cleanMission(failed) {
  const r = RT.run; RT.run = null; if (!r) return;
  if (CS.on) csEnd(); clearActors(); setObj('');
  for (const e of r.ents) { if (!e) continue; if (e.h && chars.includes(e)) { if (failed || e.dead) removeChar(e); else e.keep = false; } else if (e.T && cars.includes(e)) { if (P.car === e && failed) exitCar(); if (failed && P.car !== e) removeCar(e); else e.keep = false; } }
  if (failed) { S.wanted = 0; updHud(); }
}
function abortMission(why) { if (RT.run) { RT.run.tok.dead = true; RT.run.tok.why = why; CS.skip = true; for (const w of RT.waits.splice(0)) w.res(); } }
let nextMissionT = 0;
function updStory(dt) {
  storyTick();
  if (nextMissionT > 0 && !P.dead && !RT.run) { nextMissionT -= dt; if (nextMissionT <= 0) runMission(S.story); }
}

/* =================== v5: LIVING CITY — NPC roles, street events, police life =================== */
// ped roles: each ped gets a daily routine on top of the nav-walk
const ROLES = [['walker', 30], ['shopper', 14], ['jogger', 8], ['smoker', 8], ['courier', 6], ['phoner', 8], ['drunk', 4], ['tourist', 5], ['couple', 9], ['dogwalker', 0]];
function pickRole() {
  let tot = 0; for (const [r, w] of ROLES) tot += r === 'drunk' && TOD.night > .5 ? w * 3 : w;
  let x = Math.random() * tot;
  for (const [r, w0] of ROLES) { const w = r === 'drunk' && TOD.night > .5 ? w0 * 3 : w0; if ((x -= w) <= 0) return r; }
  return 'walker';
}
function roleLook(role, look) {
  if (role === 'jogger') Object.assign(look, { top: 6, bottom: 6, shirt: pick([0x1565c0, 0xd32f2f, 0x212121, 0x6a1b9a, 0x00897b]), pants: 0x212121, shoe: 0xf5f5f5, hat: pick(['beanie', 'none']), coat: false, scarf: false });
  if (role === 'courier') Object.assign(look, { backpack: pick([0xffd600, 0x43a047, 0xff6d00]), shirt: 0x263238, top: 7, hat: 'none', coat: false });
  if (role === 'tourist') Object.assign(look, { top: 4, glasses: Math.random() < .5, backpack: 0x5d4037, hat: 'beanie' });
  if (role === 'drunk') Object.assign(look, { top: 9, hat: pick(['ushanka', 'none']), face: 3 });
  return look;
}
const DRUNK_LINES = ['Ик… С Новым годом, брат!', 'Я тебя уважаю…', 'Где мой подъезд?..', 'Мелстрой, дай сотку…', 'Ёлочка, гори!', 'Всё нормально, я трезвый!'];
const SHOP_LINES = ['Мандарины подорожали…', 'Икру взяла!', 'Шампанское по акции!', 'Подарки, подарки…'];
const FILM_LINES = ['Снимаю! В тикток!', 'Ахах, жесть', 'Это Мелстрой?!', 'Народ, смотрите!'];

function initRole(c) {
  c.role = c.role || 'walker';
  if (c.role === 'jogger') c.walkSp = rand(3.3, 4.1);
  if (c.role === 'courier') c.walkSp = 2.5;
  if (c.role === 'drunk') c.walkSp = 1.0;
  if (c.role === 'tourist') c.walkSp = 1.25;
  c.roleT = rand(6, 25);
}
// returns an anim mode to override the walk, or null to keep walking
function roleThink(c, dt, dP) {
  c.roleT -= dt;
  switch (c.role) {
    case 'shopper': {
      if (c.shopSt === 'go') {
        const d = c.shopDoor, dx = d.x - c.x, dz = d.z - c.z, dd = Math.hypot(dx, dz);
        if (dd > 1.4 && c.roleT > -40) { moveChar(c, dx, dz, 1.7, dt); if (collideCircle(c, .38, 1)) c.roleT -= dt * 8; return 'idle'; }
        c.shopSt = 'in'; c.hidden = true; c.roleT = rand(8, 22); return 'idle';
      }
      if (c.shopSt === 'in') {
        if (c.roleT > 0) return 'idle';
        c.hidden = false; c.shopSt = null; c.h.bagOn = true; c.x += c.shopDoor.nx * 1.6; c.z += c.shopDoor.nz * 1.6; c.node = nearestNode(c.x, c.z); c.target = c.node; c.roleT = rand(30, 60);
        if (Math.random() < .3) bubble(c, pick(SHOP_LINES), 2);
        return 'idle';
      }
      if (c.roleT <= 0 && !c.h.bagOn) {
        let best = null, bd = 45; for (const d of doors) { if (d.kind !== 'shop') continue; const k = Math.hypot(d.x - c.x, d.z - c.z); if (k < bd) { bd = k; best = d; } }
        if (best) { c.shopSt = 'go'; c.shopDoor = best; c.roleT = 0; } else c.roleT = rand(10, 20);
      }
      return null;
    }
    case 'smoker': {
      if (c.smokeT > 0) {
        c.smokeT -= dt;
        if (Math.random() < dt * .9 && Math.sin(c.h.anim.t * .9) < -.5) { const hx = c.x + Math.sin(c.yaw) * .25, hz = c.z + Math.cos(c.yaw) * .25; smokeP.emit(hx, c.y + 1.62, hz, rand(-.2, .2), .5, rand(-.2, .2), 0xdddddd, .5, 1.6, .35, 2); }
        if (TOD.night > .3) { const [cx, cz] = [c.x + Math.sin(c.yaw + .4) * .3, c.z + Math.cos(c.yaw + .4) * .3]; lg(cx, c.y + 1.25 + Math.max(0, Math.sin(c.h.anim.t * .9)) ** 3 * .35, cz, 0xff6f00, .25, .9); }
        return 'smoke';
      }
      if (c.roleT <= 0) { c.smokeT = rand(15, 35); c.roleT = rand(25, 60); c.yaw += rand(-1, 1); }
      return null;
    }
    case 'phoner': {
      if (c.roleT <= 0) { c.callT = rand(6, 14); c.roleT = rand(20, 40); if (dP < 12 && Math.random() < .5) bubble(c, pick(['Да, мам, всё хорошо…', 'Алло? Алло?!', 'Слышь, я Мелстроя видел!', 'Купи хлеба, ага']), 2.5); }
      if (c.callT > 0) { c.callT -= dt; return c.callT % 6 < 3 ? 'phone' : 'talk'; }
      return null;
    }
    case 'drunk': {
      c.yaw += Math.sin(GT.t * 1.3 + c.x) * dt * 1.5;
      if (dP < 6 && c.roleT <= 0 && !P.car) { c.roleT = rand(6, 12); bubble(c, pick(DRUNK_LINES), 2.4); }
      if (Math.random() < dt * .03 && groundY(c.x, c.z) > 0) { startRagdoll(c.h, Math.sin(c.yaw) * 1.5, 1, Math.cos(c.yaw) * 1.5, rand(-1, 1)); c.downT = 2.6; bubble(c, 'Опа…', 1.2); }
      if (Math.floor(GT.t / 7 + c.x) % 3 === 0) return 'drunk';
      return null;
    }
    case 'tourist': {
      if (c.roleT <= 0) { c.photoT = rand(3, 6); c.roleT = rand(14, 30); }
      if (c.photoT > 0) { c.photoT -= dt; if (c.photoT < .1 && Math.random() < .5) sfx('pop', volAt(c.x, c.z) * .3); return 'film'; }
      return null;
    }
  }
  return null;
}
// partner of a couple walks next to the leader
function followThink(c, dt) {
  const L = c.follow; if (!L || L.removed || L.dead || L.state !== 'walk' || L.hidden) { c.follow = null; return null; }
  const tx = L.x + Math.cos(L.yaw) * .75, tz = L.z - Math.sin(L.yaw) * .75, dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  if (d > .15) moveChar(c, dx, dz, clamp(d * 3, .4, (L.walkSp || 1.6) * 1.3), dt, false);
  c.yaw += angDiff(c.yaw, L.yaw) * Math.min(1, dt * 6);
  if (L.speed < .1) { c.yaw += angDiff(c.yaw, Math.atan2(L.x - c.x, L.z - c.z)) * Math.min(1, dt * 4); return Math.floor(GT.t / 3 + c.x) % 2 ? 'talk' : 'idle'; }
  return 'idle';
}
// witnesses film crimes on their phones
function filmCrime(x, z) {
  let n = 0;
  for (const c of chars) { if (c.kind !== 'ped' || c.dead || c.hidden || c.state !== 'walk' || n > 2) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < 22 && d > 5 && Math.random() < .35) { c.state = 'film'; c.stateT = rand(4, 8); c.filmX = x; c.filmZ = z; n++; if (Math.random() < .5) bubble(c, pick(FILM_LINES), 1.8); } }
}

/* ---------- street events ---------- */
let eventT = 45, thief = null, busker = null;
function startThief() {
  const vic = chars.find(c => c.kind === 'ped' && !c.dead && c.state === 'walk' && !c.hidden && c.h.fem && Math.hypot(c.x - P.x, c.z - P.z) < 45 && Math.hypot(c.x - P.x, c.z - P.z) > 12);
  if (!vic) return false;
  const t = spawnChar('ped', vic.x - Math.sin(vic.yaw) * 4, vic.z - Math.cos(vic.yaw) * 4, { look: { shirt: 0x212121, pants: 0x212121, hat: 'hood', top: 8, face: 4, female: false } });
  t.role = 'thief'; t.state = 'runner'; t.runA = Math.atan2(t.x - P.x, t.z - P.z); t.keep = true; t.h.bagOn = true; t.thief = true; t.hp = 40;
  vic.h.bagOn = false; vic.state = 'call'; vic.stateT = 3; vic.callLvl = 0; bubble(vic, 'Держи вора!!! Сумку украли!', 3.5); sfx('scream', volAt(vic.x, vic.z));
  thief = { c: t, t: 40 }; toast('👜 <b>Карманник!</b> Догони и вырубай', '', 3000); hype(2, 'fan');
  return true;
}
function thiefCaught(c) {
  if (!thief || thief.c !== c || thief.done) return;
  thief.done = true; S.money += 400; updHud(); sfx('cash'); toast('🦸 Вор пойман! Бабушка благодарит: <b>+400 ₽</b>', 'good', 3000); hype(10, 'hero'); chatMsg(pick(['ГЕРОЙ!!!', 'Мелстрой — Бэтмен 🦇', 'вот это по-нашему']), 'hot');
}
function initLife2() {
  // a street musician near the yolka
  const Y = POI.yolka || POI.park; if (!Y) return;
  const b = spawnChar('ped', Y.x + 9, Y.z + 7, { look: { guitar: true, hat: 'ushanka', top: 3, shirt: 0x6d4c41, face: 5 } });
  b.role = 'busker'; b.state = 'actor'; b.actMode = 'busk'; b.keep = true; b.yaw = Math.atan2(Y.x - b.x, Y.z - b.z) + Math.PI; b.paid = 0;
  busker = b;
}
function nearBusker() { return busker && !busker.dead && !busker.removed && !P.car && Math.hypot(busker.x - P.x, busker.z - P.z) < 2.6 ? busker : null; }
function donateBusker() {
  if (S.money < 50) return toast('Нет даже полтинника…', 'bad', 1500);
  S.money -= 50; busker.paid++; updHud(); sfx('cash'); hype(2, 'fan'); chEvent('donate');
  bubble(busker, pick(['Спасибо, брат! 🎸', 'Для тебя — хит!', 'Мелстрой, ты легенда!', 'На струны хватит!']), 2.2);
  if (busker.paid === 5) { toast('🎸 Музыкант посвятил тебе песню. Респект района <b>+</b>', 'good', 2600); hype(8, 'fan'); }
}
let noteT = 0;
function updLife2(dt) {
  // events
  eventT -= dt;
  if (thief) {
    const c = thief.c; thief.t -= dt;
    if (!thief.done && (c.dead || c.downT > 0)) { thiefCaught(c); c.keep = false; }
    if (c.removed || thief.t <= 0 || (thief.done && thief.t < 30)) { if (!thief.done && !c.removed && !c.dead) toast('Вор скрылся…', '', 1500); c.keep = false; thief = null; }
    else if (!thief.done && Math.random() < dt * .2) bubble(c, pick(['Не догонишь!', 'Моё теперь!', 'Отвали!']), 1.3);
  }
  // busker notes
  if (busker && !busker.dead && Math.hypot(busker.x - P.x, busker.z - P.z) < 30) { noteT -= dt; if (noteT <= 0) { noteT = rand(1.2, 2.4); bubble(busker, pick(['♪', '♫', '♪♫']), 1.2, 'bub note', 2.4); } }
  updCopsLife(dt); updEvents(dt); updJob2(dt);
}

/* ---------- police life: patrols, megaphone, radio, spikes ---------- */
const MEGA = ['🚨 Водитель, остановитесь!', '🚨 Прижмитесь к обочине!', '🚨 Мелстрой, мы знаем, что это ты!', '🚨 Сопротивление бесполезно!', '🚨 Стой, стрелять буду!'];
const RADIO = { 1: ['📻 Всем постам: нарушитель, приметы — Мелстрой.', '📻 Экипаж 02, проверьте район.'], 2: ['📻 Подозреваемый опасен, работаем по плану «Перехват».'], 3: ['📻 Ставим блокпосты, вертолёт на подходе!'], 4: ['📻 Вызываем спецназ! Повторяю, спецназ!'], 5: ['📻 Все экипажи города — на задержание!!!'] };
let lastWanted = 0, megaT = 4, patrolT = 5;
const spikes = [];
const spikeMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, metalness: .8, roughness: .35 });
function addSpikes(x, z, horiz) {
  const g = new THREE.Group(); const L = 7.5;
  const base = new THREE.Mesh(new THREE.BoxGeometry(horiz ? .5 : L, .06, horiz ? L : .5), lam(0x212121)); base.position.y = .03; g.add(base);
  const sp = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .14, 4), spikeMat, 30);
  for (let i = 0; i < 30; i++) { const t = (i / 29 - .5) * L; _m4.makeTranslation(horiz ? (i % 2 ? .12 : -.12) : t, .12, horiz ? t : (i % 2 ? .12 : -.12)); sp.setMatrixAt(i, _m4); }
  g.add(sp); g.position.set(x, groundY(x, z), z); scene.add(g);
  spikes.push({ g, x, z, horiz, L, t: 90 });
}
function updCopsLife(dt) {
  // radio chatter when stars go up
  if (S.wanted > lastWanted && RADIO[S.wanted]) { toast(pick(RADIO[S.wanted]), 'bad', 2600); for (const c of cars) if (c.patrol && c.driver === 'npc' && Math.hypot(c.x - P.x, c.z - P.z) < 140) { c.driver = 'cop'; c.ai = { mode: 'chase' }; } }
  lastWanted = S.wanted;
  // megaphone from cop cars close behind
  megaT -= dt;
  if (megaT <= 0 && S.wanted > 0) { megaT = rand(6, 10); const cc = cars.find(c => c.driver === 'cop' && Math.hypot(c.x - P.x, c.z - P.z) < 28); if (cc) { bubble(cc, pick(MEGA), 2.4, 'bub mega', 3); sfx('horn', volAt(cc.x, cc.z) * .5); } }
  // patrol cars cruise the streets when calm
  patrolT -= dt;
  if (patrolT <= 0 && !P.inside) {
    patrolT = 8;
    const n = cars.filter(c => c.patrol && !c.dead).length;
    if (S.wanted === 0 && n < 2 && !CS.on) { const c = spawnTraffic('police', P.x, P.z, 70, 150, 'npc'); if (c) { c.patrol = true; if (c.dh) removeHuman(c.dh); addDriver(c, 'cop'); } }
  }
  for (const c of cars) if (c.patrol && c.driver === 'npc' && c.dh && c.dhKind === 'cop' && S.wanted === 0 && Math.random() < dt * .02 && Math.hypot(c.x - P.x, c.z - P.z) < 30) bubble(c, pick(['📻 Тихо в районе.', '📻 Патруль, приём.', '🍩 Пончиков бы…']), 2, 'bub mega', 3);
  // spikes
  for (let i = spikes.length - 1; i >= 0; i--) {
    const s = spikes[i]; s.t -= dt;
    if (s.t <= 0 || Math.hypot(s.x - P.x, s.z - P.z) > 200) { scene.remove(s.g); spikes.splice(i, 1); continue; }
    for (const c of cars) {
      if (c.roadblock || speedOf(c) < 2) continue;
      for (let k = 0; k < 4; k++) { if (c.tyrePop[k] || c.wheelOff[k]) continue; const [wx, wz] = toWorld(c, ...c.wheelsL[k]); if (Math.abs((s.horiz ? wx : wz) - (s.horiz ? s.x : s.z)) < .35 && Math.abs((s.horiz ? wz : wx) - (s.horiz ? s.z : s.x)) < s.L / 2) { popTyre(c, k); if (c === P.car) toast('💥 Шипы! Колёса пробиты', 'bad', 1800); } }
    }
  }
}

/* =================== v5: GPS route, big map with waypoint, «У Гоши» car service =================== */
const GPS = { wp: null, path: null, t: 0, tgt: null };
const NR = NB + 1; // roads per axis
function snapRoad(x, z) {
  x = clamp(x, -HALF, HALF); z = clamp(z, -HALF, HALF);
  const i = clamp(Math.round((x + HALF) / PITCH), 0, NB), j = clamp(Math.round((z + HALF) / PITCH), 0, NB);
  const dv = Math.abs(x - roadPos(i)), dh = Math.abs(z - roadPos(j));
  if (dv < dh) { const j0 = clamp(Math.floor((z + HALF) / PITCH), 0, NB - 1); return { x: roadPos(i), z, a: [i, j0], b: [i, j0 + 1] }; }
  const i0 = clamp(Math.floor((x + HALF) / PITCH), 0, NB - 1); return { x, z: roadPos(j), a: [i0, j], b: [i0 + 1, j] };
}
const nid = (i, j) => i * NR + j, npos = n => [roadPos(Math.floor(n / NR)), roadPos(n % NR)];
function gpsRoute(sx, sz, tx, tz) {
  const S0 = snapRoad(sx, sz), E0 = snapRoad(tx, tz);
  const same = S0.a[0] === E0.a[0] && S0.a[1] === E0.a[1] && S0.b[0] === E0.b[0] && S0.b[1] === E0.b[1];
  if (same) return [[sx, sz], [S0.x, S0.z], [E0.x, E0.z], [tx, tz]];
  const N = NR * NR, dist = new Float32Array(N).fill(1e9), prev = new Int16Array(N).fill(-1), done = new Uint8Array(N);
  for (const e of [S0.a, S0.b]) { const n = nid(...e), [px, pz] = npos(n); dist[n] = Math.hypot(px - S0.x, pz - S0.z); }
  const endD = n => { for (const e of [E0.a, E0.b]) if (nid(...e) === n) { const [px, pz] = npos(n); return Math.hypot(px - E0.x, pz - E0.z); } return -1; };
  let best = 1e9, bestN = -1;
  for (;;) {
    let u = -1, ud = 1e9; for (let n = 0; n < N; n++) if (!done[n] && dist[n] < ud) { ud = dist[n]; u = n; }
    if (u < 0 || ud >= best) break; done[u] = 1;
    const ed = endD(u); if (ed >= 0 && ud + ed < best) { best = ud + ed; bestN = u; }
    const i = Math.floor(u / NR), j = u % NR;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a > NB || b > NB) continue; const v = nid(a, b); if (ud + PITCH < dist[v]) { dist[v] = ud + PITCH; prev[v] = u; } }
  }
  if (bestN < 0) return null;
  const pts = [[tx, tz], [E0.x, E0.z]]; for (let n = bestN; n >= 0; n = prev[n]) pts.push(npos(n));
  pts.push([S0.x, S0.z], [sx, sz]); return pts.reverse();
}
function gpsTarget() {
  if (GPS.wp) return GPS.wp;
  if (objMarker.userData.has && $('#mission').style.display === 'block') return { x: objMarker.userData.x, z: objMarker.userData.z };
  return null;
}
function updGPS(dt) {
  GPS.t -= dt; if (GPS.t > 0) return; GPS.t = .4;
  const t = gpsTarget(); const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  if (GPS.wp && Math.hypot(GPS.wp.x - px, GPS.wp.z - pz) < 14 && !P.inside) { GPS.wp = null; sfx('click'); toast('📍 Ты на месте', 'good', 1400); }
  GPS.path = t && Math.hypot(t.x - px, t.z - pz) > 18 ? gpsRoute(px, pz, t.x, t.z) : null;
  GPS.col = GPS.wp ? '#e040fb' : '#ffd54a';
}
function drawRoute(g, px, pz, sc) {
  if (!GPS.path) return;
  g.strokeStyle = GPS.col; g.lineWidth = 5 / sc; g.lineJoin = 'round'; g.lineCap = 'round'; g.globalAlpha = .9;
  g.beginPath(); GPS.path.forEach(([x, z], k) => k ? g.lineTo(x - px, z - pz) : g.moveTo(x - px, z - pz)); g.stroke(); g.globalAlpha = 1;
}

/* ---------- big map ---------- */
{
  const st = document.createElement('style');
  st.textContent = `#bigmap{position:fixed;inset:0;z-index:60;background:rgba(8,10,16,.92);display:none;align-items:center;justify-content:center;touch-action:none}
#bigmap canvas{max-width:96vw;max-height:92vh;border-radius:18px;box-shadow:0 10px 40px #000a}
#bigmap .x{position:absolute;top:calc(12px + env(safe-area-inset-top));right:calc(14px + env(safe-area-inset-right));width:46px;height:46px;border-radius:50%;border:0;background:#fff2;color:#fff;font-size:22px;backdrop-filter:blur(8px)}
#bigmap .hint{position:absolute;bottom:calc(10px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;color:#fffc;font:600 13px system-ui}`;
  document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'bigmap'; d.innerHTML = '<canvas width="900" height="900"></canvas><button class="x">✕</button><div class="hint">Тапни по карте — поставить метку · тапни по метке — убрать</div>'; document.body.appendChild(d);
}
const bigEl = $('#bigmap'), bigC = bigEl.querySelector('canvas'), bg2 = bigC.getContext('2d');
function openBigMap() { if (!playing || CS.on) return; if (document.pointerLockElement) document.exitPointerLock(); paused = true; bigEl.style.display = 'flex'; GPS.t = 0; updGPS(1); drawBigMap(); sfx('click'); }
function closeBigMap() { bigEl.style.display = 'none'; paused = false; }
bigEl.querySelector('.x').addEventListener('pointerdown', e => { e.stopPropagation(); closeBigMap(); });
const BM = 900, bms = BM / (2 * LIMIT), bx = v => (v + LIMIT) * bms;
bigC.addEventListener('pointerdown', e => {
  e.stopPropagation(); const r = bigC.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * BM / bms - LIMIT, z = (e.clientY - r.top) / r.height * BM / bms - LIMIT;
  if (GPS.wp && Math.hypot(GPS.wp.x - x, GPS.wp.z - z) < 25) GPS.wp = null; else GPS.wp = { x: clamp(x, -HALF, HALF), z: clamp(z, -HALF, HALF) };
  sfx('click'); GPS.t = 0; updGPS(1); drawBigMap();
});
$('#mapw').addEventListener('pointerdown', e => { e.stopPropagation(); openBigMap(); });
function drawBigMap() {
  const g = bg2; g.clearRect(0, 0, BM, BM); g.drawImage(mapBase, 0, 0, BM, BM);
  const px = P.inside ? P.inside.door.x : P.x, pz = P.inside ? P.inside.door.z : P.z;
  g.save(); g.translate(BM / 2, BM / 2); g.scale(bms, bms); g.translate(px, pz); drawRoute(g, px, pz, bms * .6); g.restore();
  const ic = (x, z, t, col = '#fff') => { g.font = '26px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000a'; g.beginPath(); g.arc(bx(x), bx(z), 17, 0, 7); g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); g.fillText(t, bx(x), bx(z) + 1); };
  for (const d of doors) if (d.kind === 'shop') ic(d.x, d.z, { guns: '🔫', food: '🛒', cars: '🚗', clothes: '👕' }[d.shop] || '🏪', '#29b6f6');
  for (const [k, t] of [['mansion', '🏰'], ['police', '🚓'], ['hospital', '✚'], ['shaurma', '🌯'], ['grandma', '👵'], ['orphan', '🧸'], ['yolka', '🎄']]) if (POI[k]) ic(POI[k].x, POI[k].z, t, '#ffd54a');
  ic(GARAGE.x, GARAGE.z, '🔧', '#7CFC6A'); if (RACE.start) ic(RACE.start.x, RACE.start.z, '🏁', '#ff1744');
  const t = gpsTarget(); if (t && !GPS.wp) ic(t.x, t.z, '⭐', '#ffd54a');
  if (GPS.wp) ic(GPS.wp.x, GPS.wp.z, '📍', '#e040fb');
  const yaw = P.car ? P.car.yaw : P.yaw;
  g.save(); g.translate(bx(px), bx(pz)); g.rotate(-yaw + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.fill(); g.stroke(); g.restore();
}

/* ---------- «У Гоши»: repair + respray, loses the cops at 1-2 stars ---------- */
const GARAGE = { x: blockMin(1) + BLK / 2, z: roadPos(4) + 3.5 };
let garageMk = null, garageBusy = false;
function initGarage() {
  garageMk = makeMarker(0x7CFC6A, 2.6); garageMk.position.set(GARAGE.x, 1.2, GARAGE.z);
  const sgn = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6), new THREE.MeshBasicMaterial({ map: signTex('🔧 АВТОСЕРВИС «У ГОШИ»', '#1b5e20', '#fff', 512, 118) }));
  sgn.position.set(GARAGE.x, 4.2, roadPos(4) + ROAD / 2 + 1.2); sgn.rotation.y = Math.PI; scene.add(sgn);
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.25, 4.2, .25), lam(0x37474f)); p.position.set(GARAGE.x + sd * 3.3, 2.1, roadPos(4) + ROAD / 2 + 1.3); p.castShadow = true; scene.add(p); }
}
function rebuildCar(c, col) {
  const n = makeCar(c.type, col); n.x = c.x; n.z = c.z; n.y = c.y; n.yaw = c.yaw; n.owned = c.owned; n.keep = c.keep; n.driver = c.driver; n.onEnter = c.onEnter;
  for (const k of ['neon', 'rimCol', 'armor', 'nitroK']) if (c[k] !== undefined) n[k] = c[k];
  if (n.neon) setNeon(n, n.neon); if (n.armor) { n.hp = n.T.hp * 1.6; }
  const i = cars.indexOf(c); scene.remove(c.g); if (i >= 0) cars[i] = n; return n;
}
// neon underglow: a soft additive light pad under the car
const neonTex = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, false);
function setNeon(c, col) {
  if (c.neonM) { c.vis.remove(c.neonM); c.neonM = null; }
  c.neon = col; if (!col) return;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(c.T.W + 1.6, c.T.L + 1.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: neonTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .9 }));
  m.position.y = .06; m.renderOrder = 2; c.vis.add(m); c.neonM = m;
  // strip lights along the sills
  for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, c.T.L * .7), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.5) })); st.position.set(sd * (c.T.W / 2 - .15), .3, 0); m.add(st); st.position.y = .24; }
}
const PAINTS = [['Красный', 0xc62828], ['Синий', 0x1565c0], ['Чёрный', 0x151515], ['Белый', 0xf2f2f2], ['Золото', 0xd4a537], ['Розовый', 0xec407a], ['Зелёный', 0x2e7d32], ['Оранжевый', 0xef6c00]];
const NEONS = [['Фиолетовый', 0xb000ff], ['Голубой', 0x00e5ff], ['Красный', 0xff1744], ['Зелёный', 0x00e676], ['Розовый', 0xff4fd8]];
const RIMS = [['Хром', 0xffffff], ['Золотые', 0xffc93c], ['Чёрные', 0x3a3a3a], ['Красные', 0xff3030]];
function garageMenu(c) {
  if (document.pointerLockElement) document.exitPointerLock();
  const pay = (price, fn) => () => { if (S.money < price) return 'Не хватает денег'; S.money -= price; updHud(); sfx('cash'); fn(); garageMenu(P.car); return 'keep'; };
  const keepPaint = ['police', 'taxi', 'swat', 'plow', 'ambulance'].includes(c.type);
  const items = [
    ['🔧 Ремонт', c.hp >= c.T.hp * (c.armor ? 1.6 : 1) - 1 && !c.panels.some(p => p.off || p.loose) && c.glassOk && !c.wheelOff.some(v => v) ? 'целая' : '300 ₽', pay(300, () => { const n = rebuildCar(c, c.col); P.car = n; n.driver = 'player'; toast('🔧 Как новая', 'good', 1400); })],
  ];
  if (!keepPaint) items.push(['🎨 Покраска', '400 ₽ · копы теряют след', () => { showMenu('Покраска', 'Гоша: «Какой цвет?»', [...PAINTS.map(([n, col]) => [n, '400 ₽', pay(400, () => { const nc = rebuildCar(c, col); P.car = nc; nc.driver = 'player'; if (S.wanted > 0 && S.wanted <= 2) { S.wanted = 0; updHud(); toast('Копы потеряли след 😎', 'good', 1600); hype(5, 'evade'); } })]), ['Назад', '', () => { garageMenu(P.car); return 'keep'; }]]); return 'keep'; }]);
  items.push(['💜 Неон', c.neon ? 'стоит' : '1 500 ₽', () => { showMenu('Неоновая подсветка', 'Ночью — огонь', [...NEONS.map(([n, col]) => [n, '1 500 ₽', pay(1500, () => setNeon(P.car, col))]), ['Снять неон', '', () => { setNeon(P.car, null); garageMenu(P.car); return 'keep'; }], ['Назад', '', () => { garageMenu(P.car); return 'keep'; }]]); return 'keep'; }]);
  items.push(['🛞 Диски', '600 ₽', () => { showMenu('Диски', 'Гоша: «Золотые — для пацанов»', [...RIMS.map(([n, col]) => [n, '600 ₽', pay(600, () => { P.car.rimCol = col; })]), ['Назад', '', () => { garageMenu(P.car); return 'keep'; }]]); return 'keep'; }]);
  items.push(['🛡 Бронирование', c.armor ? 'есть' : '2 500 ₽', c.armor ? () => 'Уже бронированная' : pay(2500, () => { c.armor = 1; c.hp = c.T.hp * 1.6; toast('🛡 Машина выдержит в 1.6 раза больше', 'good', 1800); })]);
  items.push(['🚀 Нитро+', c.nitroK ? 'стоит' : '1 200 ₽', c.nitroK ? () => 'Уже стоит' : pay(1200, () => { c.nitroK = 1.6; toast('🚀 Нитро мощнее и дольше', 'good', 1600); })]);
  items.push(['Уехать', '', () => { }]);
  showMenu('🔧 Автосервис «У Гоши»', `Тачка: ${c.T.name} · у тебя ${fmt(S.money)} ₽`, items);
}
function updGarage(dt) {
  if (!garageMk) return;
  garageMk.visible = !CS.on && !P.inside; garageMk.rotation.y += dt;
  const c = P.car; if (!c || CS.on) return;
  const inside = Math.hypot(c.x - GARAGE.x, c.z - GARAGE.z) < 3.4;
  if (!inside) { garageBusy = false; return; }
  if (garageBusy || speedOf(c) > 3 || c.type === 'dozer' || c.type === 'bus' || c.tumble) return;
  garageBusy = true; c.vx = c.vz = 0; c.thr = 0; c.w = 0;
  garageMenu(c);
}

/* =================== v6: street events, road works, potholes, ambulance =================== */
// a spot at the roadside (parking strip) somewhere around the player, preferably out of view
function roadSpot(minD, maxD, wantHidden = true) {
  for (let k = 0; k < 60; k++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), side = Math.random() < .5 ? 1 : -1, seg = irand(0, NB - 1), along = blockMin(seg) + rand(12, BLK - 12);
    const x = horiz ? along : roadPos(ri) + side * 5.4, z = horiz ? roadPos(ri) + side * 5.4 : along;
    const d = Math.hypot(x - P.x, z - P.z); if (d < minD || d > maxD) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 8)) continue;
    if (wantHidden && d < 80) { _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) continue; }
    const dx = horiz ? 1 : 0, dz = horiz ? 0 : 1;
    return { x, z, yaw: Math.atan2(dx, dz), dx, dz, sx: horiz ? 0 : side, sz: horiz ? side : 0 };
  }
  return null;
}

/* ---------- static road stuff: road works with cones + workers, potholes ---------- */
const ROADWORK = [], POTHOLES = [];
function initRoadStuff() {
  for (let n = 0; n < 5; n++) {
    const horiz = Math.random() < .5, ri = irand(1, NB - 1), side = Math.random() < .5 ? 1 : -1, seg = irand(0, NB - 1), a0 = blockMin(seg) + 14;
    const sp = special[(horiz ? seg : ri) + ',' + (horiz ? ri : seg)]; if (sp === 'mansion') continue;
    const at = t => horiz ? [a0 + t, roadPos(ri) + side * 5.3] : [roadPos(ri) + side * 5.3, a0 + t];
    for (let t = 0; t <= 24; t += 3) { const [x, z] = at(t); propSpots.cone.push([x + (horiz ? 0 : -side * 1.2), z + (horiz ? -side * 1.2 : 0), 0]); }
    for (const t of [0, 24]) { const [x, z] = at(t); propSpots.box.push([x, z, horiz ? Math.PI / 2 : 0]); }
    const [cx, cz] = at(12); ROADWORK.push({ x: cx, z: cz, horiz, side });
  }
  // potholes: dark patches that shake the car
  const g = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), m = new THREE.MeshLambertMaterial({ color: 0x1c1c1e, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const N = 40, im = new THREE.InstancedMesh(g, m, N); im.receiveShadow = true; const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), along = blockMin(irand(0, NB - 1)) + rand(6, BLK - 6), off = rand(-5, 5);
    const x = horiz ? along : roadPos(ri) + off, z = horiz ? roadPos(ri) + off : along, r = rand(.45, .9);
    q.setFromAxisAngle(V3(0, 1, 0), rand(0, 6)); M.compose(V3(x, .02, z), q, V3(r, 1, r * rand(.6, 1))); im.setMatrixAt(i, M); POTHOLES.push({ x, z, r });
  }
  im.renderOrder = 1; city.add(im);
}
function carPotholes(c) {
  if (!c.ground || c.tumble) return; const sp = speedOf(c); if (sp < 6) return;
  for (const h of POTHOLES) {
    if (Math.abs(h.x - c.x) > 4 || Math.abs(h.z - c.z) > 4) continue;
    for (let k = 0; k < 4; k++) {
      if (c.wheelOff[k]) continue; const [wx, wz] = toWorld(c, ...c.wheelsL[k]);
      if (Math.hypot(wx - h.x, wz - h.z) < h.r * .9 && GT.t - (c.potT || 0) > .35) {
        c.potT = GT.t; c.pitch += (k < 2 ? -1 : 1) * .06 * Math.min(1, sp / 20); c.roll += (k % 2 ? 1 : -1) * .05;
        if (c === P.car) { shakeT = Math.max(shakeT, .25); sfx('thud', .5); if (Math.random() < .4) toast(pick(['🕳 Яма! Дороги в Кривозаводске…', '🕳 Опять ямы', '🕳 Подвеска плачет']), '', 1200); }
        if (sp > 24 && Math.random() < .12) popTyre(c, k); else damageCar(c, 1.5, null);
        return;
      }
    }
  }
}

/* ---------- people for the static stuff ---------- */
function initEvents() {
  for (const r of ROADWORK) {
    for (let i = 0; i < 2; i++) {
      const w = spawnChar('ped', r.x + (r.horiz ? rand(-6, 6) : r.side * .4), r.z + (r.horiz ? r.side * .4 : rand(-6, 6)), { look: { shovel: true, vest: 0xff6d00, hat: 'ushanka', top: 3, female: false } });
      w.role = 'worker'; w.state = 'actor'; w.actMode = Math.random() < .6 ? 'shovel' : 'smoke'; w.keep = true; w.yaw = rand(0, 6);
    }
  }
}

/* ---------- random scenes ---------- */
const SCENES = [];
function sceneCleanup(sc) { for (const c of sc.chars) if (!c.removed) { c.keep = false; if (c.state === 'actor') { c.state = 'walk'; c.node = nearestNode(c.x, c.z); c.target = c.node; } } for (const c of sc.cars) if (!c.removed) c.keep = false; }
function evCrash() {
  const s = roadSpot(45, 110); if (!s) return false;
  const a = makeCar(wpick(TRAFFIC_MIX.filter(t => t[0] !== 'bus' && t[0] !== 'kamaz'))), b = makeCar(pick(['sedan', 'oka', 'taxi', 'van']));
  a.x = s.x; a.z = s.z; a.yaw = s.yaw; b.x = s.x + s.dx * 4.3 + s.sx * -.6; b.z = s.z + s.dz * 4.3 + s.sz * -.6; b.yaw = s.yaw + Math.PI + rand(.4, .8);
  for (const c of [a, b]) { c.y = groundY(c.x, c.z); c.brake = 1; c.keep = true; c.hazard = true; cars.push(c); }
  dent(a, 0, a.T.L / 2, .3); a.dentCd = 0; dent(b, 0, b.T.L / 2, .3); hitPanels(a, 0, a.T.L / 2, 50); hitPanels(b, 0, b.T.L / 2, 50); detachBumper(a, 'f', 12); a.hp *= .5; b.hp *= .6;
  const mid = { x: s.x + s.dx * 2.1 + s.sx * -2.6, z: s.z + s.dz * 2.1 + s.sz * -2.6 };
  const d1 = spawnChar('ped', mid.x - s.dx * .8, mid.z - s.dz * .8, { look: {} }), d2 = spawnChar('ped', mid.x + s.dx * .8, mid.z + s.dz * .8, { look: {} });
  for (const [p, o] of [[d1, d2], [d2, d1]]) { p.state = 'actor'; p.actMode = 'talk'; p.keep = true; p.yaw = Math.atan2(o.x - p.x, o.z - p.z); p.role = 'crash'; }
  SCENES.push({ k: 'crash', x: s.x, z: s.z, t: 0, chars: [d1, d2], cars: [a, b], lines: ['Ты куда смотрел?!', 'У меня каско!', 'Сам виноват, ослеп?!', 'Я гаишников вызываю!', 'Да тут ямы, я не виноват!', 'Мелстрой, будь свидетелем!'] });
  return true;
}
function evFight() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 30 || d > 90) return false;
  const a = spawnChar('ped', n.x, n.z, { look: { top: 6, bottom: 6, shirt: 0x212121, stripes: 0xffffff, hat: 'none', face: 4 } }), b = spawnChar('ped', n.x + 1.1, n.z, { look: { top: 9, shirt: 0x3e2723, hat: 'beanie', face: 4 } });
  for (const [p, o] of [[a, b], [b, a]]) { p.state = 'actor'; p.actMode = 'idle'; p.keep = true; p.foe = o; p.role = 'brawler'; }
  const crowd = [];
  for (let i = 0; i < 3; i++) { const ang = rand(0, 6.28), c = spawnChar('ped', n.x + .5 + Math.sin(ang) * 3.2, n.z + Math.cos(ang) * 3.2, { look: {} }); c.state = 'actor'; c.actMode = pick(['cheer', 'film', 'laugh']); c.keep = true; c.yaw = Math.atan2(n.x - c.x, n.z - c.z); crowd.push(c); }
  SCENES.push({ k: 'fight', x: n.x, z: n.z, t: 0, chars: [a, b, ...crowd], cars: [], lines: ['Ты чё сказал?!', 'За базар ответишь!', 'Давай-давай!', 'Ща как дам!'] });
  return true;
}
function evCopChase() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 25 || d > 70) return false;
  const r = spawnChar('ped', n.x, n.z, { look: { hat: 'hood', top: 8, shirt: 0x37474f, face: 4, backpack: 0x212121 } });
  const c = spawnChar('ped', n.x - 7, n.z, { look: { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111, top: 14, female: false } });
  r.state = 'runner'; r.fleeFrom = c; r.keep = true; r.role = 'robber'; c.state = 'chaser'; c.chase = r; c.keep = true; c.role = 'copfoot';
  bubble(c, 'Стоять! Полиция!', 2);
  SCENES.push({ k: 'chase', x: n.x, z: n.z, t: 0, chars: [r, c], cars: [], lines: [] });
  return true;
}
// v10.3 police mistakes on the street
function evWrongArrest() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 22 || d > 60) return false;
  const r = spawnChar('ped', n.x, n.z, { look: { shirt: 0x111111, cap: 0x111111, top: 3, face: 2, female: false } });
  const c = spawnChar('ped', n.x - 8, n.z, { look: { shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111, top: 14, female: false } });
  r.state = 'runner'; r.fleeFrom = c; r.keep = true; r.role = 'lookalike'; c.state = 'chaser'; c.chase = r; c.keep = true; c.role = 'copfoot'; c.walkSp = 6.8;
  bubble(c, 'Стоять! Мелстрой, я тебя узнал!', 2.2); setTimeout(() => { if (!r.removed && !r.dead) bubble(r, 'Я НЕ МЕЛСТРОЙ!!!', 2); }, 1500);
  SCENES.push({ k: 'chase', wrong: true, x: n.x, z: n.z, t: 0, chars: [r, c], cars: [], lines: [] });
  return true;
}
function evCopCrash() {
  const s = roadSpot(40, 100); if (!s) return false;
  const a = makeCar('police'); a.x = s.x + s.sx * 2.5; a.z = s.z + s.sz * 2.5; a.yaw = s.yaw + rand(.5, .9) * pick([-1, 1]); a.y = groundY(a.x, a.z); a.brake = 1; a.keep = true; a.hazard = true; cars.push(a);
  dent(a, 0, a.T.L / 2, .35); a.dentCd = 0; hitPanels(a, 0, a.T.L / 2, 60); detachBumper(a, 'f', 12); a.hp *= .5;
  const cop = spawnChar('cop', a.x - s.dx * 3, a.z - s.dz * 3); cop.state = 'actor'; cop.actMode = 'facepalm'; cop.keep = true; cop.role = 'crash'; cop.yaw = Math.atan2(a.x - cop.x, a.z - cop.z);
  const w = spawnChar('ped', cop.x + s.sx * 2.5, cop.z + s.sz * 2.5, { look: {} }); w.state = 'actor'; w.actMode = 'laugh'; w.keep = true; w.role = 'crash'; w.yaw = Math.atan2(a.x - w.x, a.z - w.z);
  SCENES.push({ k: 'crash', x: s.x, z: s.z, t: 0, chars: [cop, w], cars: [a], lines: ['Столб сам выскочил!', 'Только начальнику не говорите…', 'Это была учебная авария!', 'Ахаха, полиция!', 'Я на видео снимаю!', 'У меня тормоза… зимние'] , copCalled: true });
  return true;
}
function evBabki() {
  const b = benchNear(P.x + rand(-40, 40), P.z + rand(-40, 40)); if (!b || b.taken || Math.hypot(b.x - P.x, b.z - P.z) < 15) return false;
  const g = spawnChar('ped', b.x + .4, b.z, { look: { female: true, rand: true, face: 3, hair: 0xd8d8d8, hat: pick(['beanie', 'none']), scarf: true, coat: true, top: 1, hairStyle: 'bob' } });
  g.amb = 'sit'; g.bench = b; b.taken = true; g.ambT = 80; g.role = 'babka'; g.walkSp = .9;
  if (Math.random() < .5) bubble(g, pick(['Наркоманы одни кругом…', 'А вот при Союзе…', 'Опять этот Мелстрой!', 'Пенсию задерживают']), 3);
  return true;
}
function evDrunkSanta() {
  const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 20 || d > 70) return false;
  const s = spawnChar('ped', n.x, n.z, { look: { santa: true, beard: 0xf5f5f5, shirt: 0xc62828, pants: 0xc62828, face: 3, bag: true } });
  s.role = 'drunk'; initRole(s); s.walkSp = .9; bubble(s, 'Хо-хо… ик… хо!', 2.5);
  return true;
}
const EVENTS = [['crash', evCrash, 3], ['fight', evFight, 3], ['chase', evCopChase, 2], ['wrong', evWrongArrest, 2], ['copcrash', evCopCrash, 2], ['babki', evBabki, 3], ['santa', evDrunkSanta, 1], ['thief', () => S.wanted === 0 && startThief(), 2]];
let evT = 12;
function updEvents(dt) {
  evT -= dt;
  if (evT <= 0) {
    evT = rand(16, 34);
    if (!P.inside && !CS.on && S.wanted <= 1 && SCENES.length < 3) { const order = [...EVENTS].sort(() => Math.random() - .5); for (const [k, fn, w] of order) if (Math.random() < w / 3 && fn()) break; }
  }
  for (let i = SCENES.length - 1; i >= 0; i--) {
    const sc = SCENES[i]; sc.t += dt; const far = Math.hypot(sc.x - P.x, sc.z - P.z) > 140;
    if (sc.k === 'crash') {
      const [d1, d2] = sc.chars;
      for (const c of sc.cars) if (!c.removed && !c.dead && c.g.visible && Math.floor(GT.t * 2) % 2) for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const [hx, hz] = toWorld(c, lx * (c.T.W / 2 - .2), lz * (c.T.L / 2 + .05)); lg(hx, c.y + c.T.belt - .15, hz, 0xffa000, 1.1, .9); }
      if (Math.random() < dt * 3) { const c = sc.cars[0]; if (!c.removed) { const [sx, sz] = toWorld(c, 0, c.T.L / 2 - .4); smoke(sx, c.y + c.T.belt, sz, 0x9e9e9e, 1.6, 1); } }
      if (Math.random() < dt * .35 && Math.hypot(sc.x - P.x, sc.z - P.z) < 30) { const p = pick([d1, d2]); if (!p.dead && p.state === 'actor') { bubble(p, pick(sc.lines), 2.2); p.actMode = pick(['talk', 'point', 'facepalm', 'shrug']); } }
      if (sc.t > 50 && !sc.copCalled) { sc.copCalled = true; const cop = spawnChar('cop', sc.x + rand(-3, 3), sc.z + rand(-3, 3)); cop.keep = true; sc.chars.push(cop); }
    }
    if (sc.k === 'fight') {
      for (const c of sc.chars) if (c.foe && !c.dead && c.downT <= 0 && c.state === 'actor') {
        const o = c.foe; c.yaw = Math.atan2(o.x - c.x, o.z - c.z);
        if (Math.random() < dt * 1.4) { c.h.anim.punch = .28; c.h.anim.punchSide = !c.h.anim.punchSide; setTimeout(() => { if (!o.dead && Math.hypot(o.x - c.x, o.z - c.z) < 2) { sfx('punch', volAt(o.x, o.z) * .7); o.h.anim.flinch = .4; if (Math.random() < .12) { startRagdoll(o.h, (o.x - c.x) * 3, 2, (o.z - c.z) * 3, rand(-2, 2)); o.downT = 2.5; } } }, 140); }
        if (Math.random() < dt * .25 && Math.hypot(sc.x - P.x, sc.z - P.z) < 25) bubble(c, pick(sc.lines), 1.6);
      }
      if (sc.t > 40) { sceneCleanup(sc); SCENES.splice(i, 1); continue; }
    }
    if (sc.k === 'chase') {
      const [r, c] = sc.chars;
      if (!sc.done && !r.dead && !c.dead && Math.hypot(r.x - c.x, r.z - c.z) < 1.3) { sc.done = true; r.state = 'actor'; r.actMode = 'cuffed'; r.h.bagOn = false; c.state = 'actor'; c.actMode = 'point'; c.yaw = Math.atan2(r.x - c.x, r.z - c.z); bubble(c, 'Попался!', 2); hype(1, 'fan'); }
      if (sc.wrong && sc.done && !sc.freed) { sc.doneT = sc.doneT || sc.t; if (sc.t - sc.doneT > 2) { if (!sc.said) { sc.said = true; bubble(r, 'Да я Валера! Я сантехник!', 2.2); } } if (sc.t - sc.doneT > 4.5) { sc.freed = true; c.actMode = 'facepalm'; bubble(c, 'Ой… обознался. Свободен', 2.2); r.actMode = 'shrug'; if (Math.hypot(sc.x - P.x, sc.z - P.z) < 40) chatMsg(pick(['ХАХА МЕНТ ПЕРЕПУТАЛ', 'двойник Мелстроя 😂', 'полиция лучшая']), 'hot'); } }
      if (r.dead || c.dead || sc.t > 45) { sceneCleanup(sc); SCENES.splice(i, 1); continue; }
    }
    if (far || sc.t > 160) { sceneCleanup(sc); SCENES.splice(i, 1); }
  }
  updAmbulance(dt);
}

/* ---------- ambulance picks up the bodies ---------- */
let amb = null, ambT = 6;
function updAmbulance(dt) {
  if (!amb) {
    ambT -= dt; if (ambT > 0 || P.inside || CS.on) return; ambT = 5;
    const body = chars.find(c => c.dead && c.kind === 'ped' && c.deadT > 10 && !c.ambo && Math.hypot(c.x - P.x, c.z - P.z) < 90);
    if (!body) return;
    // park at the nearest roadside point next to the body
    const i = clamp(Math.round((body.x + HALF) / PITCH), 0, NB), j = clamp(Math.round((body.z + HALF) / PITCH), 0, NB);
    const vx = roadPos(i), vz = roadPos(j); let x, z, yaw;
    if (Math.abs(body.x - vx) < Math.abs(body.z - vz)) { x = vx + Math.sign(body.x - vx || 1) * 5.4; z = body.z; yaw = 0; } else { z = vz + Math.sign(body.z - vz || 1) * 5.4; x = body.x; yaw = Math.PI / 2; }
    _v.set(x, 1, z).project(camera); if (Math.hypot(x - P.x, z - P.z) < 28 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) return;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 6)) return;
    const c = makeCar('ambulance'); c.x = x; c.z = z; c.yaw = yaw; c.y = groundY(x, z); c.brake = 1; c.keep = true; c.driver = null; cars.push(c);
    const m = spawnChar('ped', x + (body.x - x) * .3, z + (body.z - z) * .3, { look: { shirt: 0x1565c0, pants: 0x1565c0, top: 7, hat: 'none', winter: false, female: Math.random() < .4 } });
    m.state = 'actor'; m.actMode = 'idle'; m.keep = true; m.role = 'medic'; body.ambo = true;
    amb = { c, m, body, st: 'walk', t: 0 }; chatMsg(pick(['скорая приехала 🚑', 'вызвали 03', 'врачи тут']), '');
    return;
  }
  const { c, m, body } = amb; amb.t += dt;
  if (!c.removed && !c.dead && Math.floor(GT.t * 4) % 2) { const [lx, lz] = toWorld(c, 0, c.T.cf - .5); lg(lx, c.y + c.T.roof + .2, lz, 0x2979ff, 2.6, .9); }
  if (m.dead || m.removed || c.removed || c.dead || amb.t > 60) { m.keep = false; c.keep = false; if (!c.removed && !c.dead && !c.driver) { c.driver = 'npc'; addDriver(c, 'ped'); initLaneAI(c, Math.round(Math.sin(c.yaw)), Math.round(Math.cos(c.yaw))); } amb = null; return; }
  if (amb.st === 'walk') { amb.st = 'going'; m.state = 'goto'; m.goto = { x: body.x, z: body.z }; m.goSp = 2.6; m.goMode = 'kneel'; m.onArrive = () => { amb.st = 'help'; amb.t2 = 0; }; }
  else if (amb.st === 'help') { amb.t2 += dt; if (amb.t2 > 6) { if (!body.removed) removeChar(body); amb.st = 'backing'; m.state = 'goto'; m.goto = { x: c.x, z: c.z }; m.goMode = 'idle'; m.onArrive = () => { removeChar(m); c.driver = 'npc'; addDriver(c, 'ped'); initLaneAI(c, Math.round(Math.sin(c.yaw)), Math.round(Math.cos(c.yaw))); c.keep = false; amb = null; }; } }
}

/* ---------- jobs from part 1: courier and janitor ---------- */
const job2 = { on: false, kind: null, st: 0, t: 0, from: null, to: null, bags: [], got: 0 };
function endJob2(msg) { for (const b of job2.bags) scene.remove(b.s); job2.bags = []; job2.on = false; if (msg) toast(msg, '', 1800); if (storyObj) setObj(...storyObj); else setObj(''); }
function jobObj(...a) { setObj.job = true; setObj(...a); setObj.job = false; }
function startCourier() {
  const shops = doors.filter(d => d.kind === 'shop' && ['food', 'store', 'cafe'].includes(d.shop)).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
  if (!shops.length) return; Object.assign(job2, { on: true, kind: 'courier', st: 1, from: shops[0], t: 90 + Math.hypot(shops[0].x - P.x, shops[0].z - P.z) / 5 });
  toast('🛵 Курьер: забери заказ в «' + shops[0].name + '»', '', 2400);
}
function startJanitor() {
  Object.assign(job2, { on: true, kind: 'jan', got: 0, t: 120 }); job2.bags = [];
  const tex = canvasTex(64, 64, g => { g.font = '50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🗑', 32, 36); }, false);
  for (let k = 0; k < 200 && job2.bags.length < 7; k++) { const n = NAV[irand(0, NAV.length - 1)], d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 15 || d > 70) continue; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false })); s.scale.setScalar(1); s.position.set(n.x + rand(-1, 1), .9, n.z + rand(-1, 1)); scene.add(s); job2.bags.push({ s, x: s.position.x, z: s.position.z }); }
  toast('🧹 Дворник: собери 7 пакетов мусора 🗑 (на карте)', '', 2600);
}
function updJob2(dt) {
  if (!job2.on) return;
  if (CS.on) { endJob2('Подработку отложим — сюжет'); return; }
  job2.t -= dt; if (job2.t <= 0) { endJob2('⏰ Время вышло. Клиент недоволен'); return; }
  const T = Math.ceil(job2.t);
  if (job2.kind === 'courier') {
    if (job2.st === 1) { const d = job2.from; jobObj(`🛵 Забери заказ · ${T} с`, d.x + d.nx * 2, d.z + d.nz * 2, d.name); if (Math.hypot(d.x - P.x, d.z - P.z) < 4) { const hs = doors.filter(h => h.kind === 'house' && Math.hypot(h.x - P.x, h.z - P.z) > 110 && Math.hypot(h.x - P.x, h.z - P.z) < 300); job2.to = pick(hs); job2.dist = Math.hypot(job2.to.x - P.x, job2.to.z - P.z); job2.st = 2; job2.t = 25 + job2.dist / 6; sfx('click'); toast('📦 Заказ у тебя! Вези клиенту', 'good', 1600); } }
    else { const d = job2.to; jobObj(`📦 Доставь заказ · ${T} с`, d.x + d.nx * 2, d.z + d.nz * 2, 'Подъезд клиента'); if (Math.hypot(d.x - P.x, d.z - P.z) < 4) { const pay = Math.round(90 + job2.dist * .9 + job2.t * 4); S.money += pay; updHud(); sfx('cash'); hype(3, 'fan'); ach('courier'); toast(`📦 Доставлено! <b>+${fmt(pay)} ₽</b>${job2.t > 15 ? ' (чаевые за скорость)' : ''}`, 'good', 2400); endJob2(); setTimeout(startCourier, 1500); } }
  }
  if (job2.kind === 'jan') {
    for (let i = job2.bags.length - 1; i >= 0; i--) { const b = job2.bags[i]; b.s.position.y = .9 + Math.sin(GT.t * 3 + i) * .12; b.s.visible = !P.inside && !CS.on; if (Math.hypot(b.x - P.x, b.z - P.z) < 1.8) { scene.remove(b.s); job2.bags.splice(i, 1); job2.got++; S.money += 45; updHud(); sfx('cash'); toast(`🗑 +45 ₽ (${job2.got}/7)`, 'good', 900); } }
    const nb = job2.bags.slice().sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
    if (nb) jobObj(`🧹 Мусор: ${job2.got}/7 · ${T} с`, nb.x, nb.z, 'Ближайший пакет'); else { S.money += 150; updHud(); toast('🧹 Двор чистый! Премия <b>+150 ₽</b>', 'good', 2200); hype(4, 'fan'); endJob2(); }
  }
}

/* =================== v8: street races against AI racers =================== */
const RACE = { on: false, start: null, cps: [], racers: [], cdT: 0, t: 0, ring: null, ring2: null, mk: null };
function initRace() {
  RACE.start = { x: roadPos(3), z: roadPos(5) + 3.5 };
  const m = makeMarker(0xff1744, 3); m.position.set(RACE.start.x, 1.2, RACE.start.z); RACE.mk = m;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.2), new THREE.MeshBasicMaterial({ map: signTex('🏁 ГОНКИ', '#111', '#fff', 256, 64), side: THREE.DoubleSide })); flag.position.y = 4.6; m.add(flag);
  const rg = new THREE.TorusGeometry(4.6, .32, 8, 40);
  RACE.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, .2) })); RACE.ring.visible = false; scene.add(RACE.ring);
  RACE.ring2 = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 })); RACE.ring2.scale.setScalar(.6); RACE.ring2.visible = false; scene.add(RACE.ring2);
}
function nearRaceStart() { return !RACE.on && RACE.start && P.car && !P.car.dead && !CS.on && Math.hypot(P.car.x - RACE.start.x, P.car.z - RACE.start.z) < 6 && speedOf(P.car) < 4; }
// a loop of 9 intersections, no U-turns, ending back at the start
function raceRoute() {
  let i = 3, j = 5, pi = -1, pj = -1; const pts = [];
  for (let k = 0; k < 9; k++) {
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a * 2, j + b * 2]).filter(([a, b]) => a >= 0 && b >= 0 && a <= NB && b <= NB && !(a === pi && b === pj));
    const [ni, nj] = pick(opts); pi = i; pj = j; i = ni; j = nj; pts.push({ x: roadPos(i), z: roadPos(j) });
  }
  return pts;
}
function startRace() {
  if (document.pointerLockElement) document.exitPointerLock();
  const c = P.car; RACE.cps = raceRoute(); RACE.on = true; RACE.cdT = 3.5; RACE.t = 0; c.cp = 0; RACE.racers = [];
  const s = Math.sin(c.yaw), co = Math.cos(c.yaw);
  for (const [k, type] of [[-1, 'sport'], [1, pick(['gt', 'sport', 'taxi'])]]) {
    const r = makeCar(type, pick([0xff1744, 0x00e5ff, 0xffea00, 0x76ff03])); r.x = c.x + co * k * 3.4; r.z = c.z - s * k * 3.4; r.yaw = c.yaw; r.y = groundY(r.x, r.z);
    r.driver = 'racer'; r.keep = true; r.cp = 0; r.skill = rand(.82, .97); addDriver(r, 'ped'); cars.push(r); RACE.racers.push(r);
  }
  sfx('horn'); toast('🏁 Гонка! 9 чекпоинтов, приходи первым', '', 2200);
}
function endRace(msg, place) {
  RACE.on = false; RACE.ring.visible = RACE.ring2.visible = false;
  for (const r of RACE.racers) if (!r.removed && !r.dead) { r.keep = false; r.driver = 'npc'; initLaneAI(r, Math.round(Math.sin(r.yaw)), Math.round(Math.cos(r.yaw))); }
  RACE.racers = []; if (msg) toast(msg, place === 1 ? 'good' : '', 3200);
  if (storyObj) setObj(...storyObj); else setObj('');
}
function raceProgress(c) { const t = RACE.cps[Math.min(c.cp, RACE.cps.length - 1)]; return c.cp * 1000 - Math.hypot(t.x - c.x, t.z - c.z); }
function aiRace(c, dt) {
  if (!RACE.on || RACE.cdT > 0) { c.thr = 0; c.brake = 1; c.steer = 0; return; }
  const t = RACE.cps[c.cp], nx = RACE.cps[Math.min(c.cp + 1, RACE.cps.length - 1)];
  if (!t) { c.thr = 0; c.brake = 1; return; }
  const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz);
  if (d < 9) { c.cp++; return; }
  let want = Math.atan2(dx, dz);
  const pr = 6 + speedOf(c) * .35, lb = pointBlocked(c.x + Math.sin(c.yaw + .35) * pr, c.z + Math.cos(c.yaw + .35) * pr), rb = pointBlocked(c.x + Math.sin(c.yaw - .35) * pr, c.z + Math.cos(c.yaw - .35) * pr);
  if (lb && !rb) want = c.yaw - .8; else if (rb && !lb) want = c.yaw + .8;
  const diff = angDiff(c.yaw, want), turn = Math.abs(angDiff(Math.atan2(dx, dz), Math.atan2(nx.x - t.x, nx.z - t.z)));
  const vmax = d < 30 && turn > .8 ? 13 : c.T.vmax * c.skill, sp = fwdSpeed(c);
  c.stuckT = (c.stuckT || 0) + (Math.abs(sp) < 1.2 ? dt : -dt); c.stuckT = Math.max(0, c.stuckT);
  if (c.stuckT > 1.4) { c.revT = 1.2; c.stuckT = 0; }
  if (c.revT > 0) { c.revT -= dt; c.thr = -1; c.brake = 0; c.steer = diff > 0 ? 1 : -1; return; }
  c.thr = sp < vmax ? 1 : 0; c.brake = sp > vmax + 2 ? 1 : 0; c.steer = clamp(-diff * 2.4, -1, 1); c.hand = Math.abs(diff) > .9 && sp > 15;
}
function updRace(dt) {
  if (!RACE.start) return;
  RACE.mk.visible = !RACE.on && !CS.on && !P.inside; RACE.mk.rotation.y += dt;
  if (!RACE.on) return;
  const c = P.car;
  if (!c || c.dead || CS.on) { endRace('🏁 Гонка сорвана'); return; }
  if (RACE.cdT > 0) {
    const prev = Math.ceil(RACE.cdT); RACE.cdT -= dt; const now = Math.ceil(RACE.cdT);
    c.vx *= .8; c.vz *= .8;
    if (now !== prev) { if (now > 0) { toast(`<b style="font-size:28px">${now}</b>`, '', 800); sfx('click'); } else { toast('<b style="font-size:28px">ПОГНАЛИ!</b>', 'good', 900); sfx('horn'); } }
  }
  RACE.t += dt;
  const t = RACE.cps[c.cp];
  if (t && Math.hypot(t.x - c.x, t.z - c.z) < 10) { c.cp++; sfx('cash', .5); if (c.cp < RACE.cps.length) toast(`✅ Чекпоинт ${c.cp}/${RACE.cps.length}`, '', 700); }
  if (c.cp >= RACE.cps.length) {
    const place = 1 + RACE.racers.filter(r => r.cp >= RACE.cps.length && r.finT !== undefined && r.finT < RACE.t).length;
    const prize = [0, 2500, 1000, 300][place];
    S.money += prize; updHud(); hype(place === 1 ? 15 : 5, 'fan');
    if (place === 1) ach('race'); if (place === 1) chatMsg(pick(['ЧЕМПИОН 🏆', 'Мелстрой — Доминик Торетто', 'вот это скорость!!!']), 'hot');
    endRace(`🏁 Финиш! Место: <b>${place}</b> · ${RACE.t.toFixed(1)} с · <b>+${fmt(prize)} ₽</b>`, place); return;
  }
  for (const r of RACE.racers) if (r.cp >= RACE.cps.length && r.finT === undefined) r.finT = RACE.t;
  // rings: current checkpoint and the next one
  const nx = RACE.cps[c.cp + 1];
  RACE.ring.visible = !!t; if (t) { RACE.ring.position.set(t.x, 4.2, t.z); RACE.ring.lookAt(nx ? nx.x : c.x, 4.2, nx ? nx.z : c.z); RACE.ring.rotation.z += dt; }
  RACE.ring2.visible = !!nx; if (nx) { RACE.ring2.position.set(nx.x, 3, nx.z); RACE.ring2.lookAt(t.x, 3, t.z); }
  const all = [c, ...RACE.racers.filter(r => !r.removed && !r.dead)].sort((a, b) => raceProgress(b) - raceProgress(a));
  if (t) jobObj(`🏁 Позиция ${all.indexOf(c) + 1}/${all.length} · чекпоинт ${c.cp + 1}/${RACE.cps.length}`, t.x, t.z, `${RACE.t.toFixed(1)} с`);
}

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

/* =================== v9: from part 1 — goose, hares, crazy grandpa, bribes, achievements,
   bus stops + minibus job, kiosks, billboards, phone booths =================== */

/* ---------- critters: an angry goose and park hares ---------- */
const critters = [];
function makeGoose(x, z) {
  const g = new THREE.Group(), W = lam(0xf5f5f5), O = lam(0xff8f00);
  const body = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), W); body.scale.set(1, .8, 1.4); body.position.y = .42; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .45, 6), W); neck.position.set(0, .72, .28); neck.rotation.x = .35; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), W); head.position.set(0, .95, .38); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.05, .16, 6).rotateX(Math.PI / 2), O); beak.position.set(0, .93, .5); g.add(beak);
  const legs = []; for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * .1, .3, 0); const lm = new THREE.Mesh(new THREE.BoxGeometry(.04, .3, .04), O); lm.position.y = -.15; l.add(lm); g.add(l); legs.push(l); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
  const c = { k: 'goose', g, legs, head, neck, x, z, yaw: 0, ph: 0, st: 'graze', t: 0, hp: 30, home: { x, z } }; critters.push(c); return c;
}
function makeHare(x, z) {
  const g = new THREE.Group(), M = lam(pick([0xd7ccc8, 0xbcaaa4, 0xf5f5f5]));
  const body = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), M); body.scale.set(.9, .85, 1.3); body.position.y = .22; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), M); head.position.set(0, .36, .22); g.add(head);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.04, .24, .07), M); e.position.set(s * .05, .55, .18); e.rotation.x = -.2; g.add(e); }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), lam(0xffffff)); tail.position.set(0, .26, -.26); g.add(tail);
  scene.add(g); const c = { k: 'hare', g, x, z, yaw: rand(0, 6), ph: rand(0, 6), st: 'sit', t: rand(1, 4), hp: 10, home: { x, z } }; critters.push(c); return c;
}
function initCritters() {
  const pk = POI.park; if (!pk) return;
  for (let i = 0; i < 2; i++) makeGoose(pk.x + rand(-20, 20), pk.z + rand(-20, 20));
  for (let i = 0; i < 6; i++) makeHare(pk.x + rand(-28, 28), pk.z + rand(-28, 28));
}
function hitCritter(x, z, r, dmg) { if (typeof hitDog === 'function') hitDog(x, z, r, dmg); for (const c of critters) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r) { c.hp -= dmg; if (c.k === 'goose' && c.hp > 0) { c.st = 'attack'; c.t = 12; } if (c.hp <= 0) { c.dead = true; c.g.rotation.z = Math.PI / 2; c.g.position.y = .1; hype(1, 'fun'); } } }
function updCritters(dt) {
  for (const c of critters) {
    if (c.dead) continue;
    const dP = Math.hypot(P.x - c.x, P.z - c.z); c.g.visible = dP < 120 && !P.inside; if (!c.g.visible) continue;
    c.t -= dt; let sp = 0, tx = c.x, tz = c.z;
    if (c.k === 'goose') {
      if (c.st === 'graze') { if (c.t <= 0) { c.t = rand(2, 5); c.gx = c.home.x + rand(-6, 6); c.gz = c.home.z + rand(-6, 6); } tx = c.gx ?? c.x; tz = c.gz ?? c.z; sp = .7; if (dP < 5 && !P.car && Math.random() < dt * .6) { c.st = 'attack'; c.t = rand(7, 12); bubble(c, 'ГА-ГА-ГА!!!', 1.5); sfx('honk', volAt(c.x, c.z) * .8); } }
      else { tx = P.x; tz = P.z; sp = P.car ? 0 : 5.2; if (Math.random() < dt * 1.4) { bubble(c, pick(['ГА!', 'ГАААА!', 'ШШШШ!']), .9); sfx('honk', volAt(c.x, c.z) * .6); }
        if (dP < .9 && !P.car && GT.t - (c.bite || 0) > .8) { c.bite = GT.t; hurtPlayer(4); P.h.anim.flinch = .4; sfx('punch', .5); ach('goose'); if (Math.random() < .25) chatMsg(pick(['ГУСЬ АТАКУЕТ 😂', 'беги от гуся', 'гусь — босс района']), 'hot'); }
        if (c.t <= 0 || dP > 30) c.st = 'graze'; }
      c.neck.rotation.x = c.st === 'attack' ? 1.1 : .35 + Math.sin(GT.t * 2 + c.ph) * .2; c.head.position.set(0, c.st === 'attack' ? .78 : .95, c.st === 'attack' ? .5 : .38);
    } else {
      if (c.st === 'sit') { if (dP < 7 || c.t <= 0) { c.st = 'hop'; c.t = rand(1.5, 3); c.hopA = dP < 7 ? Math.atan2(c.x - P.x, c.z - P.z) + rand(-.6, .6) : rand(0, 6.28); } }
      else { sp = dP < 10 ? 6 : 2.5; tx = c.x + Math.sin(c.hopA) * 5; tz = c.z + Math.cos(c.hopA) * 5; if (Math.hypot(c.x - c.home.x, c.z - c.home.z) > 30) c.hopA = Math.atan2(c.home.x - c.x, c.home.z - c.z); if (c.t <= 0) { c.st = 'sit'; c.t = rand(2, 6); } }
    }
    if (sp > 0) {
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d > .3) { const want = Math.atan2(dx, dz); c.yaw += angDiff(c.yaw, want) * Math.min(1, dt * 8); const nx = c.x + Math.sin(c.yaw) * sp * dt, nz = c.z + Math.cos(c.yaw) * sp * dt; if (!pointBlocked(nx, nz)) { c.x = nx; c.z = nz; } else c.hopA = (c.hopA || 0) + 2; c.ph += dt * sp * 4; }
    }
    // hit by cars
    for (const car of cars) if (speedOf(car) > 5 && Math.abs(car.x - c.x) < 3 && Math.abs(car.z - c.z) < 3) { const [lx, lz] = toLocal(car, c.x, c.z); if (Math.abs(lx) < car.T.W / 2 + .2 && Math.abs(lz) < car.T.L / 2 + .2) { c.hp = 0; c.dead = true; c.g.rotation.z = Math.PI / 2; feathers(c); } }
    const gy = groundY(c.x, c.z), hop = c.k === 'hare' && sp > 0 ? Math.abs(Math.sin(c.ph)) * .25 : 0;
    c.g.position.set(c.x, gy + hop, c.z); c.g.rotation.y = c.yaw;
    if (c.legs) c.legs.forEach((l, i) => l.rotation.x = sp > 0 ? Math.sin(c.ph + i * Math.PI) * .7 : 0);
  }
}
function feathers(c) { for (let i = 0; i < 12; i++) chunk(c.x, .5, c.z, rand(-2, 2), rand(1, 4), rand(-2, 2), c.k === 'goose' ? 0xffffff : 0xd7ccc8, .07, 2, 3); }

/* ---------- crazy grandpa with a stick (part 1 classic) ---------- */
let grandpa = null, gpT = 60;
function updGrandpa(dt) {
  if (grandpa && (grandpa.dead || grandpa.removed)) { grandpa = null; gpT = rand(120, 240); }
  if (!grandpa) { gpT -= dt; if (gpT > 0 || P.inside || CS.on || P.car) return; const n = NAV[irand(0, NAV.length - 1)]; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 18 || d > 40) return;
    const g = spawnChar('ped', n.x, n.z, { look: { face: 3, hair: 0xeeeeee, beard: 0xeeeeee, hat: 'ushanka', coat: true, top: 9, shirt: 0x5d4037, bat: true, female: false } });
    g.state = 'chaser'; g.chase = { get x() { return P.x; }, get z() { return P.z; }, dead: false }; g.keep = true; g.role = 'grandpa'; g.walkSp = 3.2; g.weapon = 'bat'; g.h.anim.weapon = 'bat'; g.h.anim.aim = 1; g.gpT = 25; grandpa = g;
    bubble(g, pick(['Ах ты ж стримерша!!!', 'Я тебе покажу ютуб!', 'Сопляк! Иди сюда!']), 2.5); toast('👴 Безумный дед с палкой!', 'bad', 1800); return; }
  const g = grandpa; g.gpT -= dt;
  if (g.gpT <= 0 || Math.hypot(g.x - P.x, g.z - P.z) > 45) { if (g.gpT <= 0 && !g.dead) ach('grandpa'); g.keep = false; g.state = 'walk'; g.chase = null; bubble(g, 'Тьфу на тебя!', 1.5); grandpa = null; gpT = rand(150, 300); return; }
  if (Math.hypot(g.x - P.x, g.z - P.z) < 1.3 && GT.t - (g.hitT || 0) > 1.1 && !P.car) { g.hitT = GT.t; g.h.anim.punch = .28; hurtPlayer(6); P.h.anim.flinch = .4; sfx('punch', .7); if (Math.random() < .3) bubble(g, pick(['На тебе!', 'Палкой его!', 'В моё время…']), 1.2); }
}

/* ---------- bribes ---------- */
function offerBribe() {
  const price = 600 * S.wanted;
  if (S.wanted > 3 || S.money < price) return false;
  if (document.pointerLockElement) document.exitPointerLock();
  paused = true;
  showMenu('🚓 Задержание', `Мент: «Ну что, Мелстрой… договоримся?»`, [
    [`💸 Дать взятку`, `${fmt(price)} ₽`, () => { S.money -= price; S.wanted = 0; updHud(); sfx('cash'); paused = false; toast('Мент: «Проезжайте, гражданин»', 'good', 2000); hype(5, 'evade'); chatMsg(pick(['коррупция 💀', 'договорились красиво', 'ахахах взятка на стриме']), 'hot'); ach('bribe'); for (const c of chars) if (c.kind === 'cop' && c.state === 'fight') c.state = 'idle'; }],
    ['🤐 Сдаться', 'арест', () => { paused = false; die('busted'); }],
  ]);
  return true;
}

/* ---------- achievements ---------- */
const ACH = {
  firstCar: ['🚗', 'Угонщик', 'Угнать первую машину'], crash100: ['💥', 'Краш-тест', 'Влететь на скорости 100+ км/ч'], flip: ['🌀', 'Каскадёр', 'Перевернуть машину'], wheelOff: ['🛞', 'Без колеса', 'Потерять колесо'],
  goose: ['🦢', 'Гусь — босс', 'Получить от гуся'], grandpa: ['👴', 'Уважай старших', 'Убежать от безумного деда'], race: ['🏁', 'Торетто', 'Выиграть уличную гонку'], neon: ['💜', 'Ночной гонщик', 'Поставить неон'],
  bribe: ['💸', 'Договорился', 'Откупиться от мента'], five: ['⭐', 'Враг государства', 'Получить 5 звёзд'], courier: ['🛵', 'Доставка', 'Доставить заказ'], minibus: ['🚐', 'Маршрутчик', 'Довезти 10 пассажиров'],
  drunk: ['🍺', 'Рюмочная', 'Напиться в баре'], rich: ['💰', 'Миллионер', 'Накопить 100 000 ₽'], jump: ['🛫', 'Полёт', 'Пролететь в машине 3+ секунды'], allIn: ['🏢', 'Ходок', 'Зайти в 10 разных зданий'],
};
const ACHS = JSON.parse(localStorage.getItem('gm2ach') || '{}');
function ach(id) {
  if (ACHS[id] || !ACH[id]) return; ACHS[id] = Date.now(); try { localStorage.setItem('gm2ach', JSON.stringify(ACHS)); } catch (e) { }
  const [ic, name, desc] = ACH[id]; sfx('cash'); toast(`<span style="font-size:22px">${ic}</span> <b>Достижение: ${name}</b><br><small>${desc}</small>`, 'ach', 3200); hype(4, 'fan');
}
function showAchievements(back) {
  const n = Object.keys(ACHS).length, tot = Object.keys(ACH).length;
  showMenu(`🏆 Достижения ${n}/${tot}`, 'Выполняй — хвастайся в чате', [...Object.entries(ACH).map(([k, [ic, name, desc]]) => [`${ACHS[k] ? ic : '🔒'} ${name}`, ACHS[k] ? '✓' : desc, () => 'keep']), ['Назад', '', () => { back && back(); return back ? 'keep' : undefined; }]]);
}
const visited = new Set(JSON.parse(localStorage.getItem('gm2vis') || '[]'));
let achT = 0;
function updAch(dt) {
  achT -= dt; if (achT > 0) return; achT = .5;
  if (P.car && P.car.owned === undefined && P.car.stolen) ach('firstCar');
  if (S.wanted >= 5) ach('five'); if (S.money >= 100000) ach('rich'); if (P.drunkT > 20) ach('drunk');
  if (P.car && P.car.tumble) ach('flip'); if (P.car && P.car.wheelOff.some(v => v)) ach('wheelOff'); if (P.car && P.car.neon) ach('neon');
  if (P.inside) { visited.add(P.inside.door.id); if (visited.size >= 10) ach('allIn'); try { localStorage.setItem('gm2vis', JSON.stringify([...visited])); } catch (e) { } }
}

/* ---------- bus stops + minibus driver job (маршрутчик) ---------- */
const STOPS = [];
function initBusStops() {
  const glass = new THREE.MeshLambertMaterial({ color: 0xb3e5fc, transparent: true, opacity: .45 }), frame = lam(0x37474f), roof = lam(0x1565c0);
  const signM = new THREE.MeshBasicMaterial({ map: signTex('🚌 ОСТАНОВКА', '#1565c0', '#fff', 256, 64) });
  for (let k = 0; k < 120 && STOPS.length < 10; k++) {
    const horiz = Math.random() < .5, ri = irand(1, NB - 1), side = Math.random() < .5 ? 1 : -1, seg = irand(0, NB - 1), along = blockMin(seg) + BLK / 2 + rand(-8, 8);
    const x = horiz ? along : roadPos(ri) + side * (ROAD / 2 + 1.6), z = horiz ? roadPos(ri) + side * (ROAD / 2 + 1.6) : along;
    if (STOPS.some(s => Math.hypot(s.x - x, s.z - z) < 90) || pointBlocked(x, z)) continue;
    const g = new THREE.Group(); g.position.set(x, groundY(x, z), z); g.rotation.y = horiz ? (side > 0 ? 0 : Math.PI) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, .06), glass); back.position.set(0, 1.25, .75); g.add(back);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(3.9, .12, 1.7), roof); rf.position.set(0, 2.4, .1); rf.castShadow = true; g.add(rf);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.4, .08), frame); p.position.set(s * 1.8, 1.2, .75); g.add(p); }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, .1, .45), lam(0x6d4c41)); bench.position.set(0, .5, .45); g.add(bench);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .4), signM); sg.position.set(0, 2.7, -.6); sg.rotation.y = Math.PI; g.add(sg);
    city.add(g);
    STOPS.push({ x, z, horiz, side, sx: horiz ? 0 : -side, sz: horiz ? -side : 0, wait: [] });
  }
}
const mini = { on: false, stop: null, t: 0, carried: 0, total: 0, dwell: 0 };
function startMinibus() {
  if (!P.car || !['van', 'bus', 'uaz'].includes(P.car.type)) return toast('Нужна Газель, Буханка или автобус', 'bad', 1800);
  Object.assign(mini, { on: true, carried: 0, t: 0 }); nextStop(); toast('🚐 Маршрут №7: собирай людей на остановках', '', 2200);
}
function nextStop() { const s = STOPS.filter(s => Math.hypot(s.x - P.x, s.z - P.z) > 120).sort(() => Math.random() - .5)[0] || pick(STOPS); mini.stop = s; mini.t = 25 + Math.hypot(s.x - P.x, s.z - P.z) / 7; spawnWaiting(s); }
function spawnWaiting(s) {
  for (const p of s.wait) if (!p.removed) p.keep = false; s.wait = [];
  const n = irand(2, 4);
  for (let i = 0; i < n; i++) { const p = spawnChar('ped', s.x + (s.horiz ? rand(-1.4, 1.4) : -s.sx * .2), s.z + (s.horiz ? -s.sz * .2 : rand(-1.4, 1.4)), { look: {} }); p.state = 'actor'; p.actMode = pick(['idle', 'phone', 'idle']); p.keep = true; p.yaw = Math.atan2(s.sx, s.sz); s.wait.push(p); }
}
function updMinibus(dt) {
  if (!mini.on) return;
  const c = P.car; if (!c || CS.on || !['van', 'bus', 'uaz'].includes(c.type)) { mini.on = false; toast(`🚐 Смена окончена · пассажиров: ${mini.carried}`, '', 2000); if (storyObj) setObj(...storyObj); else setObj(''); return; }
  mini.t -= dt; const s = mini.stop, d = Math.hypot(c.x - s.x, c.z - s.z);
  jobObj(`🚐 Остановка · ${Math.ceil(Math.max(0, mini.t))} с · везёшь ${mini.carried}`, s.x, s.z, d < 14 ? 'Остановись у остановки' : 'Маршрут №7');
  if (mini.t < -20) { toast('Пассажиры ушли пешком…', 'bad', 1500); nextStop(); return; }
  if (d < 9 && speedOf(c) < 2) {
    mini.dwell += dt;
    for (const p of s.wait) if (!p.removed && !p.hidden) { p.state = 'goto'; p.goto = { x: c.x, z: c.z }; p.goSp = 2; p.onArrive = () => { p.hidden = true; p.keep = false; }; }
    if (mini.dwell > 2.2) { const n = s.wait.length, pay = n * (40 + Math.max(0, mini.t | 0) * 2); for (const p of s.wait) if (!p.removed) { p.hidden = true; removeChar(p); } s.wait = []; mini.carried += n; mini.total += n; S.money += pay; updHud(); sfx('cash'); toast(`🚐 +${n} пассажира · <b>+${fmt(pay)} ₽</b>`, 'good', 1600); if (mini.total >= 10) ach('minibus'); mini.dwell = 0; nextStop(); }
  } else mini.dwell = 0;
}

/* ---------- more stuff in the city: kiosks, billboards, phone booths ---------- */
const ADS = [['МЕЛСТРОЙ ЭНЕРДЖИ ⚡', '#111', '#ffd54a'], ['ПЕЛЬМЕНИ «ЛЕПИ САМ»', '#c62828', '#fff'], ['РЕМОНТ ОБУВИ 24/7', '#2e7d32', '#fff'], ['ГОША — АВТОСЕРВИС 🔧', '#1b5e20', '#ffeb3b'], ['С НОВЫМ ГОДОМ, КРИВОЗАВОДСК! 🎄', '#0d47a1', '#fff'], ['ШАУРМА «У АШОТА» 🌯', '#6d4c41', '#ffe0b2'], ['ГОЛОСУЙ ЗА ВАЛЕРУ', '#4a148c', '#fff'], ['СТРИМ КАЖДЫЙ ДЕНЬ 🔴', '#b71c1c', '#fff'], ['ДОНАТЬ — НЕ ЖАДНИЧАЙ 💸', '#00c853', '#fff'], ['ТАКСИ «ГЕЛИК» 555-55-55', '#ffeb3b', '#111'], ['МОЛОКО «ДОЯРКА МАША» 🥛', '#e3f2fd', '#1565c0'],
  ['ШИНОМОНТАЖ «КРУГЛЫЙ» 🛞', '#263238', '#ff9100'], ['КРЕДИТ ЗА 5 МИНУТ?! НЕ БЕРИ', '#d50000', '#fff'], ['ЁЛКИ ОПТОМ И В РОЗНИЦУ 🎄', '#1b5e20', '#fff'], ['КВАРТИРЫ В ЖК «ПАНЕЛЬКА ЛЮКС»', '#37474f', '#ffd54a'],
  ['ЗИМНЯЯ РЕЗИНА — ЛЕТО НЕ ЖДИ', '#01579b', '#fff'], ['СУШИ «САМУРАЙ» — ДОСТАВКА 🍣', '#111', '#ff5252'], ['РАДИО «КРИВОЗАВОДСК FM» 📻', '#6a1b9a', '#fff'], ['ЗАВОД ИМ. ГОШИ: ТРЕБУЮТСЯ', '#bf360c', '#fff'],
  ['КАТОК В ПАРКЕ ⛸ ВХОД 50 ₽', '#0288d1', '#fff'], ['СТОМАТОЛОГИЯ «ЗУБ ДАЮ» 🦷', '#fff', '#00838f'], ['ПРОДАМ ГАРАЖ. ДОРОГО', '#5d4037', '#fff'], ['МЕЛСТРОЙ МОТОРС: ГЕЛИКИ В КРЕДИТ', '#0d47a1', '#fff']];
const KIOSKS = [['🌸 ЦВЕТЫ', '#ad1457'], ['📰 ПЕЧАТЬ', '#1565c0'], ['🌭 ХОТ-ДОГИ', '#e65100'], ['☕ КОФЕ С СОБОЙ', '#4e342e'], ['🎆 ПИРОТЕХНИКА', '#b71c1c'], ['🍊 ФРУКТЫ', '#2e7d32']];
const BILLBOARDS = [];
function initCityStuff() {
  // v10.3: billboards in one atlas + one merged mesh — corner poles and big two-leg boards along the roads
  const AC = 4, AR = Math.ceil(ADS.length / AC), S2 = isMobile ? .5 : 1, cw = 512 * S2, ch = 200 * S2;
  const atl = canvasTex(cw * AC, ch * AR, g => ADS.forEach(([t, bg, fg], i) => {
    const x = (i % AC) * cw, y = Math.floor(i / AC) * ch;
    g.fillStyle = bg; g.fillRect(x, y, cw, ch);
    g.fillStyle = fg; g.globalAlpha = .14; g.beginPath(); g.arc(x + cw * .86, y + ch * .2, ch * .7, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillRect(x, y + ch - 14 * S2, cw, 6 * S2);
    let fs = 64 * S2; const words = t.split(' '), mid = Math.ceil(words.length / 2), lines = t.length > 18 ? [words.slice(0, mid).join(' '), words.slice(mid).join(' ')] : [t];
    g.font = `900 ${fs}px Russo, Rubik, sans-serif`; while (lines.some(l => g.measureText(l).width > cw - 36 * S2) && fs > 12) { fs -= 3; g.font = `900 ${fs}px Russo, Rubik, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
    lines.forEach((l, k) => g.fillText(l, x + cw / 2, y + ch / 2 + (k - (lines.length - 1) / 2) * fs * 1.08));
  }), false);
  atl.anisotropy = isMobile ? 4 : 8;
  const face = new GeoBatch(), frameB = new GeoBatch();
  const board = (x, z, rot, w, h, y, legs) => {
    BILLBOARDS.push({ x, z, rot, y });
    const i = irand(0, ADS.length - 1), u0 = (i % AC) / AC + .002, u1 = (i % AC + 1) / AC - .002, v1 = 1 - Math.floor(i / AC) / AR - .002, v0 = 1 - (Math.floor(i / AC) + 1) / AR + .002;
    const fx = Math.sin(rot), fz = Math.cos(rot), rx = fz, rz = -fx, hw = w / 2, hh = h / 2;
    for (const s of [1, -1]) { // two faces, each readable from its side
      const nx = fx * s, nz = fz * s, qx = nz, qz = -nx, cx = x + nx * .14, cz = z + nz * .14;
      face.quad([cx - qx * hw, y - hh, cz - qz * hw], [cx + qx * hw, y - hh, cz + qz * hw], [cx + qx * hw, y + hh, cz + qz * hw], [cx - qx * hw, y + hh, cz - qz * hw], [nx, 0, nz], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
    const bx0 = Math.min(x - rx * (hw + .15) - fx * .12, x + rx * (hw + .15) + fx * .12), bx1 = Math.max(x - rx * (hw + .15) - fx * .12, x + rx * (hw + .15) + fx * .12);
    const bz0 = Math.min(z - rz * (hw + .15) - fz * .12, z + rz * (hw + .15) + fz * .12), bz1 = Math.max(z - rz * (hw + .15) - fz * .12, z + rz * (hw + .15) + fz * .12);
    frameB.box(bx0, bx1, y - hh - .15, y + hh + .15, bz0, bz1);
    for (const o of legs) { const lx = x + rx * o, lz = z + rz * o; frameB.box(lx - .17, lx + .17, 0, y - hh, lz - .17, lz + .17); addBox(lx - .25, lx + .25, lz - .25, lz + .25, y, 'pole'); }
  };
  for (let k = 0, n = 0; k < 400 && n < 30; k++) {
    const i = irand(0, NB), j = irand(0, NB), sx = pick([-1, 1]), sz = pick([-1, 1]);
    const x = roadPos(i) + sx * (ROAD / 2 + 3.5), z = roadPos(j) + sz * (ROAD / 2 + 3.5); if (pointBlocked(x, z) || Math.hypot(x - P.x, z - P.z) < 8 || Math.abs(x) > HALF || Math.abs(z) > HALF) continue;
    board(x, z, Math.random() < .5 ? Math.atan2(-sx, 0) : Math.atan2(0, -sz), 6.1, 2.35, 7.2, [0]); n++; // axis-aligned, facing the crossing
  }
  // big boards along the outer roads, facing into the city
  for (let k = 0, n = 0; k < 200 && n < 10; k++) {
    const side = irand(0, 3), t = blockMin(irand(0, NB - 1)) + rand(12, BLK - 12), off = HALF + ROAD / 2 + 5;
    const x = side === 0 ? -off : side === 1 ? off : t, z = side === 2 ? -off : side === 3 ? off : t;
    if (pointBlocked(x, z)) continue;
    board(x, z, side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI, 12, 4.4, 8.5, [-3.6, 3.6]); n++;
  }
  const fm = face.mesh(new THREE.MeshLambertMaterial({ map: atl, emissiveMap: atl, emissive: 0xffffff, emissiveIntensity: .05 }), false); city.add(fm);
  nightListeners.push(v => setEmis(fm.material, .05 + v * .7));
  city.add(frameB.mesh(lam(0x37474f)));
  // kiosks on wide sidewalks
  for (let k = 0, n = 0; k < 200 && n < 10; k++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), side = pick([-1, 1]), along = blockMin(irand(0, NB - 1)) + rand(10, BLK - 10);
    const off = ROAD / 2 + 2.4, x = horiz ? along : roadPos(ri) + side * off, z = horiz ? roadPos(ri) + side * off : along;
    if (pointBlocked(x, z) || STOPS.some(s => Math.hypot(s.x - x, s.z - z) < 10)) continue;
    const [t, col] = pick(KIOSKS), g = new THREE.Group(); g.position.set(x, groundY(x, z), z); g.rotation.y = horiz ? (side > 0 ? Math.PI : 0) : (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 1.8), lam(0xeceff1)); b.position.y = 1.25; b.castShadow = true; g.add(b);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(2.7, .2, 2.1), lam(new THREE.Color(col).getHex())); rf.position.y = 2.6; g.add(rf);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .9), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); win.position.set(0, 1.5, -.91); win.rotation.y = Math.PI; g.add(win);
    const key = 'k' + t; const mat = _signCache[key] || (_signCache[key] = new THREE.MeshBasicMaterial({ map: signTex(t, col, '#fff', 256, 64) }));
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), mat); sg.position.set(0, 2.25, -.92); sg.rotation.y = Math.PI; g.add(sg);
    city.add(g); addBox(x - 1.3, x + 1.3, z - 1.3, z + 1.3, 2.7);
    // a seller inside the window
    KIOSK_SPOTS.push({ x: x - Math.sin(g.rotation.y) * 1.4, z: z - Math.cos(g.rotation.y) * 1.4, t }); n++;
  }
  // phone booths
  const boothM = lam(0xc62828), boothG = new THREE.MeshLambertMaterial({ color: 0xb3e5fc, transparent: true, opacity: .5 });
  for (let k = 0, n = 0; k < 120 && n < 8; k++) {
    const horiz = Math.random() < .5, ri = irand(0, NB), side = pick([-1, 1]), along = blockMin(irand(0, NB - 1)) + rand(8, BLK - 8);
    const off = ROAD / 2 + 3.2, x = horiz ? along : roadPos(ri) + side * off, z = horiz ? roadPos(ri) + side * off : along;
    if (pointBlocked(x, z)) continue;
    const g = new THREE.Group(); g.position.set(x, groundY(x, z), z);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1, 2.4, 1), boothG); fr.position.y = 1.2; g.add(fr);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, .3, 1.1), boothM); top.position.y = 2.5; g.add(top);
    for (const [a, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.4, .08), boothM); p.position.set(a * .48, 1.2, b2 * .48); g.add(p); }
    city.add(g); addBox(x - .55, x + .55, z - .55, z + .55, 2.6); n++;
  }
}
const KIOSK_SPOTS = [];
function nearKiosk() { return !P.car && !P.inside ? KIOSK_SPOTS.find(k => Math.hypot(k.x - P.x, k.z - P.z) < 2.2) : null; }
function useKiosk(k) {
  const H = (p, hp, msg) => () => { if (S.money < p) return 'Не хватает'; S.money -= p; S.hp = Math.min(100, S.hp + hp); updHud(); sfx('cash'); toast(msg, 'good', 1300); };
  const items = k.t.includes('ХОТ') ? [['🌭 Хот-дог', '90 ₽', H(90, 30, 'Вкусно и горячо')]] : k.t.includes('КОФЕ') ? [['☕ Капучино', '150 ₽', () => { if (S.money < 150) return 'Не хватает'; S.money -= 150; S.energy = 45; updHud(); sfx('cash'); toast('Бодрость 45 сек', 'good'); }]]
    : k.t.includes('ПИРО') ? [['🎆 Салют', '500 ₽', () => { if (S.money < 500) return 'Не хватает'; S.money -= 500; updHud(); for (let i = 0; i < 4; i++) setTimeout(() => firework(P.x + rand(-6, 6), P.z + rand(-6, 6), .6), i * 400); hype(6, 'fan'); }]]
    : k.t.includes('ЦВЕТ') ? [['💐 Букет', '700 ₽', () => { if (S.money < 700) return 'Не хватает'; S.money -= 700; updHud(); sfx('cash'); toast('💐 Цветы для… бабушки Зины?', 'good', 1800); hype(3, 'fan'); }]]
    : k.t.includes('ФРУКТ') ? [['🍊 Мандарины', '80 ₽', H(80, 25, 'Пахнет Новым годом')]] : [['📰 Газета «Кривозаводск сегодня»', '30 ₽', () => { if (S.money < 30) return 'Не хватает'; S.money -= 30; updHud(); toast(pick(['«Мелстрой снова разбил ёлку?»', '«Гусь терроризирует парк»', '«Дед с палкой: кто он?»', '«Ямы на дорогах: мэрия молчит»']), '', 2600); }]];
  if (document.pointerLockElement) document.exitPointerLock();
  showMenu(k.t, 'Продавщица: «Чего желаете?»', [...items, ['Уйти', '', () => { }]]);
}
function updPart1(dt) { updCritters(dt); updGrandpa(dt); updAch(dt); updMinibus(dt); }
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
const ROOFS = [['МЕЛСТРОЙ БАНК', '#0d47a1', '#ffd54f'], ['КРИВОЗАВОДСК', '#b71c1c', '#fff'], ['КАЗИНО «ВУЛКАН»?', '#000', '#ff1744'], ['ГЕЛИК — ЭТО МЕЧТА', '#212121', '#ffeb3b'],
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
/* =================== v10.4: THINGS TO DO — gifts, stunt jumps, fans, stream challenges, living NPCs =================== */
// a seeded random so hidden gifts are in the same places every time you play
function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const BUSY_ROLES = ['busker', 'thief', 'lookalike', 'crash', 'copfoot', 'hater'];
const freePed = o => o.kind === 'ped' && !o.dead && !o.hidden && o.state === 'walk' && !o.keep && !BUSY_ROLES.includes(o.role);
/* ---------- 30 hidden golden gifts ---------- */
const GIFTS = [], GIFT_N = 30;
let giftMesh = null;
function initGifts() {
  const r = seeded(2026), spots = [];
  for (let k = 0; k < 600 && spots.length < GIFT_N; k++) {
    const n = NAV[Math.floor(r() * NAV.length)], x = n.x + (r() - .5) * 6, z = n.z + (r() - .5) * 6;
    if (pointBlocked(x, z) || rampY(x, z) > 0 || spots.some(s => Math.hypot(s.x - x, s.z - z) < 40)) continue;
    spots.push({ x, z, id: spots.length });
  }
  for (const s of (POI.park2 ? [POI.park2] : [])) spots[0] && (spots[0].x = s.x + 4, spots[0].z = s.z + 4);
  // a gold box with a red ribbon cross and a bow (one merged geometry with vertex colours)
  const B = new GeoBatch(), cols = [], add = (c) => { while (cols.length / 3 < B.p.length / 3) cols.push(...c); };
  B.box(-.35, .35, 0, .55, -.35, .35); add([1, .78, .16]);
  B.box(-.08, .08, -.005, .565, -.36, .36); add([.85, .08, .1]); B.box(-.36, .36, -.005, .565, -.08, .08); add([.85, .08, .1]);
  B.box(-.16, -.02, .56, .7, -.05, .05); add([.9, .1, .12]); B.box(.02, .16, .56, .7, -.05, .05); add([.9, .1, .12]);
  const box = new THREE.BufferGeometry(); box.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); box.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); box.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); box.setIndex(B.idx); box.translate(0, -.3, 0);
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .35, emissive: 0x442200, emissiveIntensity: .5 });
  giftMesh = new THREE.InstancedMesh(box, gold, GIFT_N); giftMesh.castShadow = true; giftMesh.frustumCulled = false; scene.add(giftMesh);
  for (const s of spots) GIFTS.push({ ...s, got: (S.gifts || []).includes(s.id) });
}
const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gy = V3(0, 1, 0), _gs = V3(1, 1, 1);
function updGifts(dt) {
  if (!giftMesh) return; let i = 0;
  for (const g of GIFTS) {
    if (g.got) continue;
    const y = groundY(g.x, g.z) + .7 + Math.sin(GT.t * 2 + g.id) * .12;
    _gq.setFromAxisAngle(_gy, GT.t * 1.5 + g.id); _gm.compose(_gv.set(g.x, y, g.z), _gq, _gs); giftMesh.setMatrixAt(i++, _gm);
    const d = Math.abs(g.x - P.x) + Math.abs(g.z - P.z);
    if (d < 70 && !P.inside) lg(g.x, y + .2, g.z, 0xffd54f, 1.6 + Math.sin(GT.t * 4 + g.id) * .4, .7);
    if (d < (P.car ? 3 : 1.7) && !P.inside && !P.dead) {
      g.got = true; S.gifts = S.gifts || []; S.gifts.push(g.id); const n = S.gifts.length, v = n === GIFT_N ? 25000 : n % 10 === 0 ? 5000 : 500;
      S.money += v; updHud(); sfx('cash'); hype(5, 'fan'); chEvent('gift');
      toast(`🎁 Подарок <b>${n}/${GIFT_N}</b> · +${fmt(v)} ₽${n === GIFT_N ? ' · ВСЕ НАЙДЕНЫ!' : ''}`, 'good', 2400);
      if (n % 10 === 0) chatMsg(pick(['НАШЁЛ ' + n + ' ПОДАРКОВ!!!', 'кладоискатель 🎁', 'дед мороз завидует']), 'hot');
      save();
    }
  }
  giftMesh.count = i; giftMesh.instanceMatrix.needsUpdate = true;
}
const _gv = V3();

/* ---------- unique stunt jumps (every ramp in the city) ---------- */
const jump = { on: false, t: 0, x: 0, z: 0, ramp: -1, top: 0 };
function updStunts(dt) {
  const c = P.car; if (!c || c.dead) { jump.on = false; return; }
  const ri = ramps.findIndex(r => c.x > r.x0 && c.x < r.x1 && c.z > r.z0 && c.z < r.z1);
  if (ri >= 0 && c.ground) { jump.lastR = ri; jump.lastT = GT.t; }
  if (!jump.on && !c.ground && GT.t - (jump.lastT || -9) < .5 && speedOf(c) > 12) { jump.on = true; jump.t = 0; jump.x = c.x; jump.z = c.z; jump.ramp = jump.lastR; jump.top = c.y; }
  if (jump.on) {
    jump.t += dt; jump.top = Math.max(jump.top, c.y);
    if (c.ground || c.tumble && jump.t > 3) {
      jump.on = false; const dist = Math.hypot(c.x - jump.x, c.z - jump.z);
      if (jump.t > .55 && dist > 8) {
        chEvent('jump', dist); S.stunts = S.stunts || [];
        if (!S.stunts.includes(jump.ramp) && dist > 14) { S.stunts.push(jump.ramp); S.money += 1500; updHud(); sfx('cash'); hype(12, 'fan'); areaTitle('УНИКАЛЬНЫЙ ПРЫЖОК! ' + S.stunts.length + '/' + ramps.length); toast(`🚀 ${dist.toFixed(0)} м, высота ${(jump.top).toFixed(1)} м · <b>+1 500 ₽</b>`, 'good', 2600); chatMsg(pick(['ПОЛЁТ НОРМАЛЬНЫЙ 🚀', 'КАСКАДЁР', 'ВОТ ЭТО ПРЫЖОК']), 'hot'); save(); }
        else toast(`🚀 Прыжок ${dist.toFixed(0)} м · ${jump.t.toFixed(1)} с в воздухе`, '', 1600);
      }
    }
  }
}

/* ---------- fans who want a selfie ---------- */
let fanT = 25, fan = null;
function updFans(dt) {
  if (P.car || P.inside || P.dead || S.wanted > 0 || CS.on) { if (fan && !fan.c.removed) { fan.c.state = 'walk'; fan.c.keep = false; } fan = null; return; }
  if (fan) {
    const c = fan.c; fan.t -= dt;
    if (c.removed || c.dead || c.downT > 0) { fan = null; return; }
    const d = Math.hypot(c.x - P.x, c.z - P.z);
    if (!fan.done && d > 1.6) { c.state = 'goto'; c.goto = { x: P.x, z: P.z }; c.goSp = 3.4; }
    else if (!fan.done) { c.state = 'actor'; c.actMode = 'wave'; c.yaw = Math.atan2(P.x - c.x, P.z - c.z); if (!fan.asked) { fan.asked = true; bubble(c, pick(['Мелстрой!!! Можно селфи?!', 'Это же ты! Сфоткаемся?', 'Брат, фотку для мамы!']), 3); } }
    if (fan.t <= 0 || (fan.done && fan.t < -3)) { if (!fan.done) bubble(c, 'Эх… зазнался', 1.6); c.state = 'walk'; c.keep = false; fan = null; }
    return;
  }
  fanT -= dt; if (fanT > 0) return; fanT = rand(30, 55);
  const c = chars.find(o => freePed(o) && Math.hypot(o.x - P.x, o.z - P.z) > 7 && Math.hypot(o.x - P.x, o.z - P.z) < 28);
  if (!c) { fanT = 4; return; } c.keep = true; fan = { c, t: 18, asked: false, done: false };
  bubble(c, 'ААА! МЕЛСТРОЙ!', 1.8);
}
function nearFan() { return fan && fan.asked && !fan.done && !fan.c.removed && Math.hypot(fan.c.x - P.x, fan.c.z - P.z) < 2.4 ? fan : null; }
function doSelfie() {
  const f = fan; if (!f) return; f.done = true; f.t = 0; const c = f.c;
  c.actMode = 'phone'; c.h.phoneOn = true; P.yaw = Math.atan2(c.x - P.x, c.z - P.z) + Math.PI * .8;
  $('#fade').style.transition = 'opacity .08s'; $('#fade').style.background = '#fff'; $('#fade').style.opacity = .85; sfx('click');
  setTimeout(() => { $('#fade').style.opacity = 0; setTimeout(() => { $('#fade').style.transition = ''; $('#fade').style.background = ''; }, 120); }, 110);
  const don = Math.random() < .45 ? irand(1, 5) * 100 : 0; S.subs += irand(20, 80); hype(6, 'fan'); chEvent('selfie');
  if (don) { S.money += don; updHud(); sfx('cash'); }
  bubble(c, don ? `Спасибо!!! Держи ${don} ₽ на стрим!` : pick(['Спасибо! Выложу в сторис!', 'Мама не поверит!', 'Лучший день в жизни!']), 2.4);
  toast(`🤳 Селфи с фанатом${don ? ` · донат <b>+${don} ₽</b>` : ''}`, 'good', 1800);
  setTimeout(() => { if (!c.removed) { c.h.phoneOn = false; c.state = 'walk'; c.keep = false; } }, 2500);
}

/* ---------- stream challenges: always one goal on screen ---------- */
const CHALLENGES = [
  { t: 'Разгонись до 150 км/ч', k: 'speed', n: 150, r: 800 },
  { t: 'Сделай 2 селфи с фанатами', k: 'selfie', n: 2, r: 600 },
  { t: 'Прыгни на машине на 20+ м', k: 'jump', n: 20, r: 1200 },
  { t: 'Дрифти 3 секунды подряд', k: 'drift', n: 3, r: 900 },
  { t: 'Найди золотой подарок 🎁', k: 'gift', n: 1, r: 700 },
  { t: 'Задонать уличному музыканту', k: 'donate', n: 1, r: 300 },
  { t: 'Перекуси в любой кафешке', k: 'eat', n: 1, r: 300 },
  { t: 'Проедь 2 км за рулём', k: 'drive', n: 2000, r: 700 },
  { t: 'Пробудь 40 с со звездой розыска', k: 'wanted', n: 40, r: 1000 },
  { t: 'Купи что-нибудь в 3 разных магазинах', k: 'shop', n: 3, r: 900 },
];
const chEl = (() => { const e = document.createElement('div'); e.id = 'chall'; document.body.appendChild(e); return e; })();
let chProg = 0, chDrift = 0, chShops = new Set();
function chCur() { return CHALLENGES[(S.chIdx || 0) % CHALLENGES.length]; }
function chShow() { const c = chCur(); const pr = c.k === 'speed' || c.k === 'jump' ? '' : ` ${Math.min(c.n, Math.floor(chProg))}/${c.n}`; chEl.innerHTML = `<b>📺 Челлендж:</b> ${c.t}<span>${c.k === 'drive' ? ` ${(chProg / 1000).toFixed(1)}/2 км` : c.k === 'wanted' ? ` ${Math.floor(chProg)}/40 с` : pr}</span>`; }
function chEvent(k, v = 1) {
  const c = chCur(); if (c.k !== k) return;
  if (k === 'jump' || k === 'speed') { if (v >= c.n) chProg = c.n; } else chProg += v;
  if (chProg >= c.n) { S.chIdx = (S.chIdx || 0) + 1; chProg = 0; chShops.clear(); S.money += c.r; updHud(); sfx('cash'); hype(10, 'fan'); toast(`📺 Челлендж выполнен: <b>${c.t}</b> · +${fmt(c.r)} ₽`, 'good', 2800); chatMsg(pick(['ЧЕЛЛЕНДЖ ВЫПОЛНЕН ✅', 'КРАСАВА', 'изи для Мелстроя']), 'hot'); save(); }
  chShow();
}
let chT = 0;
function updChallenges(dt) {
  chEl.style.display = playing && !CS.on && !P.inside ? '' : 'none';
  const c = P.car; chT += dt;
  if (c && !c.dead) { const sp = speedOf(c) * 3.6; if (sp >= 150) chEvent('speed', sp); if (chCur().k === 'drive') { chProg += speedOf(c) * dt; if (chProg >= 2000) chEvent('drive', 0); } if (c.skid && sp > 25) { chDrift += dt; if (chDrift >= 3) { chEvent('drift', 3); chDrift = 0; } } else chDrift = 0; }
  if (S.wanted > 0 && chCur().k === 'wanted') { chProg += dt; if (chProg >= 40) chEvent('wanted', 0); }
  if (chT > .5) { chT = 0; chShow(); }
}

/* ---------- living NPCs: they chat in pairs, go into buildings and come out of them ---------- */
const TALK = [['Слышал, Мелстрой опять раздаёт деньги?', 'Да ладно! Где?!'], ['Холодрыга сегодня…', 'А завтра ещё хуже обещают'], ['Цены на шаурму видел?', 'Ашот совсем обнаглел'], ['Ты на стрим вчера заходил?', 'Конечно! Донатил даже'],
  ['Гоша опять гелик чинит', 'Он его уже третий раз чинит'], ['Пойдём на каток?', 'Я на льду как корова'], ['Говорят, на окраине трамплины поставили', 'Опять каскадёры понаедут'], ['Мент вчера гуся задержать пытался', 'И как?', 'Гусь победил']];
let talkT = 8, doorT = 3;
function updNpcLife(dt) {
  talkT -= dt;
  if (talkT <= 0) {
    talkT = rand(10, 18);
    const ws = chars.filter(c => freePed(c) && Math.hypot(c.x - P.x, c.z - P.z) < 60);
    for (const a of ws) {
      const b = ws.find(o => o !== a && Math.hypot(o.x - a.x, o.z - a.z) < 7); if (!b) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, ang = Math.atan2(b.x - a.x, b.z - a.z), L = pick(TALK), dur = rand(10, 16);
      for (const [c, sgn] of [[a, -1], [b, 1]]) { c.state = 'goto'; c.goto = { x: mx + Math.sin(ang) * .75 * sgn, z: mz + Math.cos(ang) * .75 * sgn }; c.goSp = 1.6; c.keep = true; c.onArrive = () => { c.state = 'actor'; c.actMode = 'talk'; c.yaw = Math.atan2(mx - c.x, mz - c.z); }; }
      L.forEach((line, k) => setTimeout(() => { const c = k % 2 ? b : a; if (!c.removed && !c.dead && c.state === 'actor') bubble(c, line, 2.6); }, 1500 + k * 2800));
      setTimeout(() => { for (const c of [a, b]) if (!c.removed && !c.dead && c.state === 'actor') { c.state = 'walk'; c.keep = false; } }, dur * 1000);
      break;
    }
  }
  doorT -= dt;
  if (doorT <= 0) {
    doorT = rand(2.5, 5);
    // someone goes home or into a shop…
    const c = chars.find(o => freePed(o) && Math.hypot(o.x - P.x, o.z - P.z) > 14 && Math.hypot(o.x - P.x, o.z - P.z) < 70 && Math.random() < .5);
    if (c) { const d = doors.find(d => d.kind !== 'none' && d.kind !== 'mansion' && Math.hypot(d.x - c.x, d.z - c.z) < 12); if (d) { c.state = 'goto'; c.goto = { x: d.x - d.nx * .5, z: d.z - d.nz * .5 }; c.goSp = 1.8; c.keep = true; c.onArrive = () => removeChar(c); } }
    // …and someone else comes out of a door
    const near = doors.filter(d => d.kind !== 'none' && d.kind !== 'mansion' && Math.hypot(d.x - P.x, d.z - P.z) > 15 && Math.hypot(d.x - P.x, d.z - P.z) < 55);
    if (near.length && chars.filter(c => c.kind === 'ped').length < (isMobile ? 26 : 36)) {
      const d = pick(near), n = spawnChar('ped', d.x - d.nx * .3, d.z - d.nz * .3); n.yaw = Math.atan2(d.nx, d.nz);
      let best = 0, bd = 1e9; NAV.forEach((v, i) => { const q = Math.hypot(v.x - d.x, v.z - d.z); if (q < bd) { bd = q; best = i; } }); n.node = n.target = best;
    }
  }
}
function updFun(dt) { if (!playing) return; updGifts(dt); updStunts(dt); updFans(dt); updChallenges(dt); updNpcLife(dt); }
/* =================== v10.5: weapon picker, street car chases, people with jobs =================== */
/* ---------- weapon picker (tap ПУШКА): a grid of everything you own, with ammo ---------- */
const wheelEl = (() => { const e = document.createElement('div'); e.id = 'wheel'; document.body.appendChild(e); return e; })();
function openWheel() {
  if (P.car || CS.on) { cycleWeapon(); return; }
  const own = Object.keys(WEAPONS).filter(w => S.weapons[w]);
  if (own.length <= 1) { toast('Пока только кулаки — оружие продают в оружейках 🔫', '', 1600); return; }
  wheelEl.innerHTML = own.map(w => { const W = WEAPONS[w], am = W.melee ? '∞' : (S.ammo[w] ?? (W.throw && !W.proj ? '∞' : 0)); return `<button data-w="${w}" class="${w === S.cur ? 'cur' : ''}"><i>${W.icon}</i><b>${W.name}</b><small>${am}</small></button>`; }).join('');
  wheelEl.style.display = 'grid'; paused = true;
}
function closeWheel() { wheelEl.style.display = 'none'; paused = false; }
wheelEl.addEventListener('pointerdown', e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { S.cur = b.dataset.w; sfx('click'); updHud(); } closeWheel(); });

/* ---------- street chases: a robber car runs, police cars hunt it (you can help) ---------- */
const CHASES = [];
function evCarChase() {
  const r = spawnTraffic(pick(['sport', 'sedan', 'gt']), P.x, P.z, 50, 110, 'npc', true); if (!r) return false;
  r.keep = true; r.robber = true; r.ai.mode = 'flee'; r.ai.t = 999; r.ai.cruise = 22; r.drunk = false; if (r.dh) bubble(r.dh, pick(['Не догоните!', 'Газу, газу!!!', 'Меня не возьмёшь!']), 2.5);
  const cops = [];
  for (let k = 0; k < 2; k++) { const back = 14 + k * 9, c = makeCar('police'); c.x = r.x - Math.sin(r.yaw) * back; c.z = r.z - Math.cos(r.yaw) * back; c.yaw = r.yaw; c.y = groundY(c.x, c.z); c.vx = r.vx; c.vz = r.vz; c.driver = 'npc'; c.keep = true; c.patrol = true; c.lightsOn = true;
    initLaneAI(c, 0, 1); c.ai.mode = 'pullover'; c.ai.tgt = r; c.ai.t = 0; c.ai.chase = true; cars.push(c); c.dh = makeHuman({ shirt: 0x1a3d7c, pants: 0x14213d, cap: 0x14213d, shoe: 0x111111 }); cops.push(c); }
  CHASES.push({ r, cops, t: 0 });
  if (Math.hypot(r.x - P.x, r.z - P.z) < 120) toast('🚨 Погоня! Полиция гонится за угонщиком — помоги поймать', '', 2600);
  return true;
}
function updChases(dt) {
  for (let i = CHASES.length - 1; i >= 0; i--) {
    const ch = CHASES[i], r = ch.r; ch.t += dt;
    if (r.removed || ch.t > 120) { for (const c of ch.cops) c.keep = false; r.keep = false; CHASES.splice(i, 1); continue; }
    if (!ch.done && (r.dead || r.hp < r.T.hp * .3 || r.driver !== 'npc' || speedOf(r) < 1 && ch.t > 8)) {
      ch.done = true; r.ai && (r.ai.mode = 'lane'); r.brake = 1; sfx('star', .6);
      const near = Math.hypot(r.x - P.x, r.z - P.z) < 60; if (near) { S.money += 1500; updHud(); sfx('cash'); hype(12, 'hero'); toast('🚔 Угонщик остановлен! Полиция благодарит: <b>+1 500 ₽</b>', 'good', 2600); chatMsg(pick(['МЕЛСТРОЙ — ДПС', 'ПОЙМАЛИ!', 'вот это погоня']), 'hot'); }
      for (const c of ch.cops) { c.ai.mode = 'lane'; relane(c); }
      setTimeout(() => { r.keep = false; for (const c of ch.cops) c.keep = false; }, 20000);
    }
    // robber: swerves through traffic, police rams when close
    if (!ch.done && !r.dead) {
      if (Math.random() < dt * .3) r.steer = clamp(r.steer + rand(-.8, .8), -1, 1);
      for (const c of ch.cops) if (!c.dead && c.ai && c.ai.mode === 'pullover') { c.ai.caught = 0; const d = Math.hypot(c.x - r.x, c.z - r.z); if (d < 9) { c.thr = 1; c.brake = 0; } }
    }
  }
}
// spawned with the other street events
if (typeof EVENTS !== 'undefined') EVENTS.push(['carchase', evCarChase, 2]);

/* ---------- people with jobs: beggars, flyer guys, kiosk sellers, fishermen of the snow ---------- */
const JOBS = [];
function initJobs() {
  const r = seeded(1505);
  for (let k = 0, n = 0; k < 200 && n < 6; k++) { // beggars near shop doors
    const d = doors[Math.floor(r() * doors.length)]; if (!d || d.kind !== 'shop') continue;
    JOBS.push({ k: 'beggar', x: d.x + d.nz * 2.6, z: d.z - d.nx * 2.6, yaw: Math.atan2(d.nx, d.nz) }); n++;
  }
  for (let k = 0; k < 4; k++) { const n = NAV[Math.floor(r() * NAV.length)]; JOBS.push({ k: 'flyer', x: n.x, z: n.z, yaw: 0 }); }
}
const BEG = ['Подайте на шаурму…', 'Мелстрой, брат, помоги!', 'Не местный я…', 'На билет домой не хватает'];
function updJobs(dt) {
  for (const j of JOBS) {
    const d = Math.hypot(j.x - P.x, j.z - P.z);
    if (!j.c && d < 70 && d > 25) {
      if (j.k === 'beggar') { j.c = spawnChar('ped', j.x, j.z, { look: { shirt: 0x5d4037, pants: 0x3e2723, hat: 'ushanka', face: 1, build: 'thin' } }); j.c.state = 'actor'; j.c.actMode = 'sit'; }
      else if (j.k === 'flyer') { j.c = spawnChar('ped', j.x, j.z, { look: { shirt: 0xffeb3b, pants: 0x263238, cap: 0xffeb3b } }); j.c.state = 'walk'; j.c.node = j.c.target = nearestNode(j.x, j.z); }
      else { j.c = spawnChar('ped', j.x + Math.sin(j.yaw) * .1, j.z, { look: { shirt: 0xe53935, pants: 0x263238, hat: 'hood', female: Math.random() < .6 } }); j.c.state = 'actor'; j.c.actMode = 'idle'; }
      j.c.keep = true; j.c.role = 'job'; j.c.yaw = j.yaw; j.gave = false;
    }
    if (!j.c) continue;
    const c = j.c; if (c.removed || c.dead) { j.c = null; continue; }
    if (d > 110) { removeChar(c); j.c = null; continue; }
    const dc = Math.hypot(c.x - P.x, c.z - P.z);
    if (j.k === 'beggar' && dc < 5 && !P.car && Math.random() < dt * .3) bubble(c, pick(BEG), 2);
    if (j.k === 'flyer' && !j.gave && dc < 14 && !P.car && !P.inside) { c.state = 'goto'; c.goto = { x: P.x, z: P.z }; c.goSp = 2.4; c.keep = true;
      if (dc < 1.8) { j.gave = true; c.state = 'actor'; c.actMode = 'wave'; bubble(c, 'Возьмите листовочку!', 2); toast('📄 Листовка: ' + pick(['«Мегавольт» — скидка на микрофоны', 'Суши «Самурай» — второй ролл бесплатно', 'Каток в парке — вход 50 ₽', 'Барбершоп «Борода» — стрижка под Мелстроя']), '', 2400); setTimeout(() => { if (!c.removed) { c.state = 'walk'; c.node = c.target = nearestNode(c.x, c.z); } }, 2500); } }
    if (j.k === 'seller' && dc < 6 && Math.random() < dt * .15) bubble(c, pick(['Горячий чай! Пирожки!', 'Шаурма, хот-доги!', 'Мелстрой, заходи!']), 2);
  }
}
function nearBeggar() { for (const j of JOBS) if (j.k === 'beggar' && j.c && !j.c.dead && !j.done && Math.hypot(j.c.x - P.x, j.c.z - P.z) < 2.2) return j; return null; }
function giveBeggar(j) {
  if (S.money < 100) return toast('Самому бы кто подал…', 'bad', 1400);
  S.money -= 100; j.done = true; updHud(); sfx('cash'); hype(4, 'fan'); S.subs += 15;
  bubble(j.c, pick(['Дай бог тебе здоровья!', 'Спасибо, сынок!', 'Мелстрой — человек!']), 2.4); chatMsg(pick(['доброе дело 🙏', 'респект', 'красава']), '');
}
function updAction105(dt) { if (!playing) return; updChases(dt); updJobs(dt); updRob(dt); }

/* ---------- v10.6: robberies — hold up shops, clean out flats ---------- */
const robEl = (() => { const e = document.createElement('div'); e.id = 'robbar'; e.innerHTML = '<b></b><i><u></u></i>'; document.body.appendChild(e); return e; })();
let rob = null;
const ARMED = w => w && !WEAPONS[w].melee && !WEAPONS[w].throw || w === 'knife';
function startRob(o) { if (rob) return; rob = { t: 0, ...o }; robEl.querySelector('b').textContent = o.title; robEl.style.display = 'block'; }
function updRob(dt) {
  if (!rob) return;
  const r = rob, far = !P.inside || Math.hypot(P.x - r.x, P.z - r.z) > (r.range || 2.6);
  if (far || P.dead) { robEl.style.display = 'none'; if (r.onFail) r.onFail(); rob = null; return; }
  r.t += dt; if (r.onTick) r.onTick(r.t / r.dur, dt);
  robEl.querySelector('u').style.width = Math.min(100, r.t / r.dur * 100) + '%';
  if (r.t >= r.dur) { robEl.style.display = 'none'; rob = null; r.onDone(); }
}
const ROB_CASH = { store: 1800, pharm: 2200, cafe: 1500, bar: 2000, flowers: 1200, phone: 4500, pawn: 6000, barber: 1200, bakery: 900, sushi: 1700, pet: 1400, tech: 5000, food: 1300, clothes: 3000, cars: 8000 };
function addRobSpots(spots, d, kind, X, Z, W, D, npcs) {
  if (kind === 'shop' && d.shop !== 'guns' && d.shop !== 'cars') {
    const clerk = npcs[0];
    spots.push({ x: X + 1.6, z: Z - D / 2 + 4.1, label: 'ОГРАБИТЬ', icon: '💰', fn: () => {
      if (d.robDay === S.day) return toast('Кассу уже вынесли сегодня. Приходи завтра', 'bad', 1800);
      if (!ARMED(S.cur)) return toast('Кассира кулаком не напугаешь — нужен ствол', 'bad', 1800);
      const total = Math.round((ROB_CASH[d.shop] || 1500) * rand(.7, 1.3) / 10) * 10; let got = 0, alarm = false;
      if (clerk) { clerk.cow = true; } P.aimT = 9; sfx('scream', .7);
      toast('💰 Держи кассира на прицеле и не уходи от кассы!', '', 2200); chatMsg(pick(['ОН ЧТО, ГРАБИТ?!', 'Мелстрой, ты куда катишься', 'ЖЕСТЬ 😱']), 'hot');
      startRob({ title: '💰 Ограбление: ' + d.name, x: P.x, z: P.z, dur: 8, range: 3.2,
        onTick: (k) => { P.aimT = Math.max(P.aimT, .5); const want = Math.floor(total * k / 50) * 50; if (want > got) { S.money += want - got; got = want; updHud(); } if (!alarm && k > .45 && Math.random() < .5) { alarm = true; toast('🚨 Кассир нажал тревожную кнопку!', 'bad', 1800); addWanted(1); } },
        onDone: () => { S.money += total - got; d.robDay = S.day; updHud(); sfx('cash'); hype(15, 'kill'); addWanted(alarm ? 1 : 2); toast(`💰 Касса пуста: <b>+${fmt(total)} ₽</b> · уходи, едут менты!`, 'good', 2600); S.stats.robs = (S.stats.robs || 0) + 1; },
        onFail: () => { if (got > 0) { addWanted(1); toast(`Убежал с ${fmt(got)} ₽`, '', 1600); } if (clerk) clerk.cow = false; } });
    } });
  }
  if (kind === 'house') {
    const loot = [
      ['ВЫНЕСТИ ТВ', '📺', X + 1.6, Z - D / 2 + 1.3, 4, () => irand(800, 1600), 'Телевизор ушёл скупщику'],
      ['ПОШАРИТЬ', '🍳', X + W / 2 - 1.3, Z + 1.8, 2.5, () => irand(100, 400), 'Заначка в банке из-под гречки'],
      ['ОБЧИСТИТЬ', '📚', X - W / 2 + 1.2, Z + 1.2, 3, () => irand(200, 900), 'Конверт «на отпуск» за книгами'],
    ];
    const resident = npcs.find(n => n !== undefined);
    for (const [label, icon, x, z, dur, cash, msg] of loot) {
      const key = label;
      spots.push({ x, z, label, icon, fn: () => {
        d.looted = d.looted || {}; if (d.looted[key] === S.day) return toast('Тут уже пусто', '', 1200);
        if (resident && !resident.called) { resident.called = true; resident.cow = true; toast('😱 Хозяин дома! Он звонит в полицию', 'bad', 2000); addWanted(1); }
        startRob({ title: icon + ' ' + label, x: P.x, z: P.z, dur, range: 2.2,
          onDone: () => { const v = cash(); d.looted[key] = S.day; S.money += v; updHud(); sfx('cash'); hype(5, 'kill'); toast(`${icon} ${msg}: <b>+${fmt(v)} ₽</b>`, 'good', 2000);
            if (!resident && Math.random() < .3) { toast('🚪 Соседи услышали шум и вызвали полицию', 'bad', 2000); addWanted(1); } } });
      } });
    }
  }
}
/* =================== v11: THE BIG WORLD ===================
   The square city now sits in the middle of a 2.3 km island-like map: a curved ring highway with
   street lamps and traffic, hills and forests, a northern mountain range with the МЕЛСТРОЙ sign,
   a frozen lake, a village, a gas station and the sea with a beach in the south.
   Textures: Poly Haven scans (CC0). Everything is a handful of draw calls. */
var WH = null; // terrain height grid (filled below); var so groundY can ask before it exists
const WE = 1260, WS = Q.post ? 10 : 14, WN = Math.floor(2 * WE / WS) + 1, WL = -0.4, SKIRT = HALF + 30;
const LAKE = { x: 780, z: -170, r: 135 };
const ws = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const coastZ = x => 735 + 45 * Math.sin(x / 170) + 22 * Math.sin(x / 61 + 1.3);
function wHash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function wNoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = wHash(ix, iz), b = wHash(ix + 1, iz), c = wHash(ix, iz + 1), d = wHash(ix + 1, iz + 1); return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 2 - 1; }
function wFbm(x, z, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * wNoise(x * f, z * f); f *= 2.03; a *= .5; } return s; }
function lakeD(x, z) { return Math.hypot(x - LAKE.x, z - LAKE.z) / (LAKE.r * (1 + .12 * Math.sin(Math.atan2(z - LAKE.z, x - LAKE.x) * 3))); }
function rawTerrain(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z)), d = m - SKIRT; if (d <= 0) return .22;
  const k = ws(110, 300, d); // v11.2: flat suburbs between the city and the ring road, hills beyond
  let h = .22 + k * ((wFbm(x * .0035 + 7, z * .0035 - 3) * .5 + .5) * 30 + wFbm(x * .014, z * .014, 3) * 3.5);
  const ridge = 1 - Math.abs(wFbm(x * .004 + 3, z * .004 + 9, 5)); h += ws(-470, -950, z) * (45 + 150 * ridge * ridge);   // north range
  const cz = coastZ(x), sea = ws(cz - 170, cz - 70, z);
  h += ws(LIMIT - 240, WE, m) * 140 * (1 - sea) * (.6 + .4 * ridge);                                                     // rim
  if (z > cz - 95) { h = lerp(h, .9, ws(cz - 95, cz - 25, z)); if (z > cz - 25) h = Math.max(-14, .9 - (z - cz + 25) * .13); } // beach + sea
  const ld = lakeD(x, z); if (ld < 1.35) { h = lerp(h, 1, ws(1.35, 1, ld)); if (ld < 1) h = WL - .15; }
  for (const D of DISTRICTS) { const e = distE(D, x, z); if (e < 1.1) h = lerp(h, .4, 1 - ws(.82, 1.1, e)); }
  return h;
}
// ---------- v11.2: districts with crooked streets, one per side of the city ----------
var DISTRICTS = [];
const dLoc = (D, x, z) => [x * D.ax + z * D.az, -x * D.az + z * D.ax];               // radial, lateral
const dPt = (D, r, l) => [D.ax * r - D.az * l, D.az * r + D.ax * l];
function distE(D, x, z) { const [r, l] = dLoc(D, x, z); return Math.max(Math.abs(l) / D.lat, Math.abs(r - (D.r0 + D.r1) / 2) / ((D.r1 - D.r0) / 2 + 8)); }
// ---------- roads ----------
const WROADS = [];
function catmull(P, step = 4, closed = false) {
  const out = [], n = P.length, seg = closed ? n : n - 1;
  for (let i = 0; i < seg; i++) {
    const p0 = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(L / step));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]) }); }
  }
  if (!closed) out.push({ x: P[n - 1][0], z: P[n - 1][1] });
  return out;
}
const hwAt = t => { const r = 500 + 28 * Math.sin(3 * t + .5) + 18 * Math.cos(5 * t + 1); return [1.08 * r * Math.cos(t), .98 * r * Math.sin(t)]; };
function addWRoad(name, pts, w, opt = {}) {
  for (const p of pts) p.h = Math.max(rawTerrain(p.x, p.z), WL + 1.1);
  const n = pts.length, loop = !!opt.loop;
  for (let pass = 0; pass < 3; pass++) { const src = pts.map(p => p.h); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -10; k <= 10; k++) { let j = i + k; if (loop) j = (j + n) % n; else if (j < 0 || j >= n) continue; s += src[j]; c++; } pts[i].h = s / c; } }
  if (opt.fromCity) for (let i = 0; i < n; i++) { const m = Math.max(Math.abs(pts[i].x), Math.abs(pts[i].z)); if (m < SKIRT + 60) pts[i].h = lerp(.22, pts[i].h, ws(SKIRT - 5, SKIRT + 60, m)); }
  let len = 0; for (let i = 0; i < n; i++) { pts[i].s = len; const q = pts[(i + 1) % n]; if (i < n - 1 || loop) len += Math.hypot(q.x - pts[i].x, q.z - pts[i].z); }
  const r = { name, pts, w, loop, len, lamps: opt.lamps }; WROADS.push(r); return r;
}
{
  const ring = []; for (let i = 0; i < 64; i++) ring.push(hwAt(i / 64 * Math.PI * 2));
  addWRoad('Кольцевая', catmull(ring, 4, true), 16, { loop: true, lamps: true });
  for (const [dx, dz, t] of [[0, 1, Math.PI / 2], [0, -1, -Math.PI / 2], [1, 0, 0], [-1, 0, Math.PI]]) {
    const [hx, hz] = hwAt(t), s0 = HALF + 6; addWRoad('Выезд', catmull([[dx * s0, dz * s0], [dx * (s0 + 60) , dz * (s0 + 60)], [hx * .9, hz * .9], [hx, hz]], 4), 14, { fromCity: true, lamps: true });
  }
  for (const [id, name, ax, az, t] of [['nah', 'Нахаловка', 0, -1, -Math.PI / 2], ['nov', 'Новостройки', 0, 1, Math.PI / 2], ['prom', 'Промзона', 1, 0, 0], ['shan', 'Шанхай', -1, 0, Math.PI]]) {
    const [hx, hz] = hwAt(t), r1 = Math.hypot(hx, hz) - 30, D = { id, name, ax, az, r0: SKIRT + 18, r1, lat: 150, streets: [] }; DISTRICTS.push(D);
    const wob = (k, a) => Math.sin(k * 1.7 + a) * 9 + Math.sin(k * 3.1 + a * 2) * 5;
    for (const [fk, seed] of [[.3, 1], [.74, 4]]) { const r = D.r0 + (D.r1 - D.r0) * fk, P = []; for (let l = -150; l <= 150; l += 37.5) P.push(dPt(D, r + wob(l / 37.5, seed + ax * 3 + az), l)); D.streets.push(addWRoad('ул. ' + name, catmull(P, 4), 9, { lamps: true })); }
    for (const [l0, seed] of [[-82, 7], [84, 9]]) { const P = []; for (let r = D.r0 - 32, k = 0; r <= D.r1 + 22; r += 30, k++) P.push(dPt(D, r, l0 + (r < D.r0 + 5 || r > D.r1 ? 0 : wob(k, seed + az)))); D.streets.push(addWRoad('пр. ' + name, catmull(P, 4), 9, { lamps: true })); }
  }
  const bt = Math.PI / 2 + .45, [bx, bz] = hwAt(bt);
  addWRoad('Пляжная', catmull([[bx, bz], [bx - 30, bz + 60], [-310, coastZ(-310) - 110], [-250, coastZ(-250) - 55]], 4), 10);
  const mt = -Math.PI / 2 + .3, [mx, mz] = hwAt(mt);
  addWRoad('Серпантин', catmull([[mx, mz], [mx + 10, mz - 70], [190, -650], [70, -660], [190, -720], [70, -760], [0, -790]], 4), 9);
  const vt = Math.PI - .28, [vx, vz] = hwAt(vt);
  addWRoad('Мелстроевка', catmull([[vx, vz], [vx - 70, vz + 10], [-780, 175], [-900, 160]], 4), 10);
}
// ---------- height grid ----------
const WRW = new Float32Array(WN * WN); // road weight per node (trees/houses avoid it)
WH = new Float32Array(WN * WN);
{
  const RH = new Float32Array(WN * WN);
  for (const r of WROADS) { const R = r.w / 2 + 16, rc = Math.ceil(R / WS);
    for (const p of r.pts) { const ci = Math.round((p.x + WE) / WS), cj = Math.round((p.z + WE) / WS);
      for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) { if (i < 0 || j < 0 || i >= WN || j >= WN) continue;
        const d = Math.hypot(i * WS - WE - p.x, j * WS - WE - p.z), w = 1 - ws(r.w / 2 + 1.5, R, d), k = j * WN + i; if (w > WRW[k]) { WRW[k] = w; RH[k] = p.h; } } } }
  for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) { const k = j * WN + i, x = i * WS - WE, z = j * WS - WE; WH[k] = lerp(rawTerrain(x, z), RH[k], WRW[k]); }
}
function worldY(x, z) {
  if (!WH) return .22; if (Math.max(Math.abs(x), Math.abs(z)) < SKIRT) return .22;
  const fx = clamp((x + WE) / WS, 0, WN - 1.001), fz = clamp((z + WE) / WS, 0, WN - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * WN + i;
  const h = (WH[k] * (1 - u) + WH[k + 1] * u) * (1 - v) + (WH[k + WN] * (1 - u) + WH[k + WN + 1] * u) * v;
  return lakeD(x, z) < 1 ? Math.max(h, WL + .02) : h;
}
const roadW = (x, z) => { const i = Math.round((x + WE) / WS), j = Math.round((z + WE) / WS); return i < 0 || j < 0 || i >= WN || j >= WN ? 0 : WRW[j * WN + i]; };
// far-reaching fog for big landscape pieces: the mountains read as hazy silhouettes from the city
function farFog(m, k = 2.6) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev && prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG\n float fF = smoothstep(fogNear, fogFar * ${k.toFixed(2)}, vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fF);\n#endif`); };
  const key = m.customProgramCacheKey; m.customProgramCacheKey = () => (key ? key.call(m) : '') + 'ff' + k; return m;
}
const wMat = (o) => Q.pbr ? new THREE.MeshStandardMaterial(o) : new THREE.MeshLambertMaterial(o);
// ---------- terrain mesh ----------
{
  const pos = new Float32Array(WN * WN * 3), uv = new Float32Array(WN * WN * 2), tw = new Float32Array(WN * WN * 3), col = new Float32Array(WN * WN * 3);
  for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) {
    const k = j * WN + i, x = i * WS - WE, z = j * WS - WE, inCity = Math.max(Math.abs(x), Math.abs(z)) < SKIRT;
    const h = inCity ? -.1 : WH[k] - .35 * ws(.55, .95, WRW[k]); /* dip under the asphalt */ pos.set([x, h, z], k * 3); uv.set([x / 11, z / 11], k * 2);
    const hx = WH[j * WN + Math.min(WN - 1, i + 1)] - WH[j * WN + Math.max(0, i - 1)], hz = WH[Math.min(WN - 1, j + 1) * WN + i] - WH[Math.max(0, j - 1) * WN + i];
    const slope = Math.hypot(hx, hz) / (2 * WS), cz = coastZ(x);
    let rock = ws(.42, .8, slope) + ws(60, 150, h) * ws(.1, .5, wFbm(x * .02, z * .02, 2) + .2);
    let sand = (z > cz - 85 && h < 3.5 ? ws(cz - 85, cz - 45, z) : 0) + (lakeD(x, z) < 1.25 && h < 2.5 ? .5 : 0);
    rock = Math.min(1, rock); sand = Math.min(1 - rock, sand); tw.set([1 - rock - sand, rock, sand], k * 3);
    const v = .9 + .1 * wFbm(x * .01, z * .01, 3); col.set([v, v, v * 1.02], k * 3);
  }
  const idx = [];
  for (let j = 0; j < WN - 1; j++) for (let i = 0; i < WN - 1; i++) {
    const x = i * WS - WE, z = j * WS - WE; if (Math.max(Math.abs(x), Math.abs(z)) < HALF - 20 && Math.max(Math.abs(x + WS), Math.abs(z + WS)) < HALF - 20) continue;
    const a = j * WN + i, b = a + 1, c = a + WN, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('tw', new THREE.BufferAttribute(tw, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = wMat({ map: TX('ph_snow_c.jpg', 1, true), vertexColors: true, ...(Q.pbr ? { normalMap: TX('ph_snow_n.jpg', 1), roughness: .92 } : {}) });
  const rockT = TX('ph_rock_c.jpg', 1, true), sandT = TX('ph_sand_c.jpg', 1, true);
  m.onBeforeCompile = sh => {
    sh.uniforms.rockMap = { value: rockT }; sh.uniforms.sandMap = { value: sandT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tw; varying vec3 vTw;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvTw = tw;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap, sandMap; varying vec3 vTw;')
      .replace('#include <map_fragment>', `vec3 sn = texture2D(map, vMapUv).rgb * 1.08; vec3 rk0 = texture2D(rockMap, vMapUv * .6).rgb; vec3 rk = mix(vec3(dot(rk0, vec3(.3,.5,.2))), rk0, .25) * vec3(.86,.88,.94); vec3 sd = texture2D(sandMap, vMapUv * 1.3).rgb;
        vec3 tc = sn * vTw.x + rk * vTw.y + sd * vTw.z; tc *= mix(.94, 1.04, texture2D(map, vMapUv * .061).r); diffuseColor.rgb *= tc;`);
  };
  m.customProgramCacheKey = () => 'terr';
  farFog(m, 2.4);
  const terr = new THREE.Mesh(g, m); terr.receiveShadow = true; terr.frustumCulled = false; terr.renderOrder = -1; scene.add(terr);
  var TERRAIN = terr;
}
// ---------- road meshes ----------
{
  const P = [], U = [], I = [];
  for (const [ri, r] of WROADS.entries()) {
    const lift = .06 + (r.loop ? .03 : (ri % 7) * .005), n = r.pts.length, segs = r.loop ? n : n - 1, base = P.length / 3, u0 = r.w > 12 ? 0 : .2, u1 = r.w > 12 ? 1 : .8;
    for (let i = 0; i <= segs; i++) {
      const p = r.pts[i % n], pv = r.pts[r.loop ? (i - 1 + n) % n : Math.max(0, i - 1)], nx0 = r.pts[r.loop ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const dx = nx0.x - pv.x, dz = nx0.z - pv.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, v = (i === n ? r.len : p.s) / r.w;
      for (const sd of [-1, 1]) { const x = p.x + nx * sd * r.w / 2, z = p.z + nz * sd * r.w / 2, m = Math.max(Math.abs(x), Math.abs(z));
        P.push(x, (m < SKIRT ? .22 : worldY(x, z)) + lift, z); U.push(sd < 0 ? u0 : u1, v); }
      if (i < segs) { const k = base + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const rt = TX('hw_road_c.jpg', 1, true), rn = TX('hw_road_n.jpg', 1); rt.wrapS = rt.wrapT = rn.wrapS = rn.wrapT = THREE.RepeatWrapping; rt.repeat.set(1, 1);
  const m = farFog(wMat({ map: rt, ...(Q.pbr ? { normalMap: rn, roughness: .8 } : {}), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
}
// ---------- water: the sea and the frozen lake ----------
const seaN = TX('water_n.jpg', 1); seaN.wrapS = seaN.wrapT = THREE.RepeatWrapping; seaN.repeat.set(60, 30);
{
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2 * WE + 900, 1100), farFog(wMat({ color: 0x1b4d5e, ...(Q.pbr ? { roughness: .07, metalness: .25, normalMap: seaN, normalScale: new THREE.Vector2(.6, .6) } : {}), transparent: true, opacity: .93 })));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, WL, 1240); sea.renderOrder = 1; scene.add(sea);
  const ice = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r * 1.16, 48), farFog(wMat({ color: 0xd6ecf5, ...(Q.pbr ? { roughness: .18, metalness: .05, normalMap: seaN, normalScale: new THREE.Vector2(.15, .15) } : {}) })));
  ice.rotation.x = -Math.PI / 2; ice.position.set(LAKE.x, WL + .02, LAKE.z); ice.receiveShadow = true; scene.add(ice);
}
// ---------- forests: snowy spruces, instanced per chunk ----------
function spruceGeo() {
  const parts = [], green = new THREE.Color(0x2f5a3e), snow = new THREE.Color(0xeef4fa), bark = new THREE.Color(0x4a3426);
  const add = (geo, y0, h, snowK, base) => { geo.translate(0, y0 + h / 2, 0); geo = geo.toNonIndexed(); const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const t = clamp((p.getY(i) - y0) / h, 0, 1), cc = base.clone().lerp(snow, ws(.05, .8, t) * snowK); c.set([cc.r, cc.g, cc.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.deleteAttribute('uv'); parts.push(geo); };
  add(new THREE.CylinderGeometry(.16, .26, 1.6, 5), 0, 1.6, 0, bark);
  add(new THREE.ConeGeometry(2.1, 3.2, 7, 1, true), 1.1, 3.2, .85, green);
  add(new THREE.ConeGeometry(1.65, 2.8, 7, 1, true), 2.9, 2.8, .9, green);
  add(new THREE.ConeGeometry(1.05, 2.4, 7, 1, true), 4.5, 2.4, 1, green);
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  for (let i = 0; i < n; i++) { const x = nor[i * 3] * .6, y = nor[i * 3 + 1] * .6 + .55, z = nor[i * 3 + 2] * .6, L = Math.hypot(x, y, z); nor.set([x / L, y / L, z / L], i * 3); } // fluffy: lit from the sky
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const WCH = 420, WCN = Math.ceil(2 * WE / WCH), forestChunks = [];
const VILLAGE = { x: -820, z: 168 }, GAS = (() => { const [x, z] = hwAt(Math.PI * .78); return { x: x * 1.09, z: z * 1.09 }; })();
function freeSpot(x, z, pad = 0) {
  if (Math.max(Math.abs(x), Math.abs(z)) < SKIRT + 25 || Math.max(Math.abs(x), Math.abs(z)) > WE - 10) return false;
  const h = worldY(x, z); if (h < WL + .9 || lakeD(x, z) < 1.15 || roadW(x, z) > .02) return false;
  if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 150 + pad || Math.hypot(x - GAS.x, z - GAS.z) < 45 + pad || (Math.abs(x) < 150 && z < -740 && z > -880)) return false;
  return true;
}
{
  const geo = spruceGeo(), mat = farFog(new THREE.MeshLambertMaterial({ vertexColors: true }), 2.2), want = Q.post ? (isMobile ? 2600 : 3400) : 1500, byChunk = new Map();
  let placed = 0, tries = 0; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();
  while (placed < want && tries++ < want * 12) {
    const x = (wHash(tries, 3.1) * 2 - 1) * WE, z = (wHash(tries, 7.7) * 2 - 1) * WE;
    if (wFbm(x * .006 + 11, z * .006 - 4, 3) < -.05 + (Math.abs(z) > 700 ? -.25 : 0) || !freeSpot(x, z)) continue;
    const h = worldY(x, z); if (h > 210) continue;
    const s = .75 + wHash(tries, 1.3) * .95; _p.set(x, h - .2, z); _q.setFromEuler(_e.set(0, wHash(tries, 9) * 6.28, 0)); _s.set(s, s * (.9 + wHash(tries, 5) * .35), s);
    const key = Math.floor((x + WE) / WCH) + Math.floor((z + WE) / WCH) * WCN; if (!byChunk.has(key)) byChunk.set(key, []); byChunk.get(key).push(_m.compose(_p, _q, _s).clone());
    addBox(x - .45 * s, x + .45 * s, z - .45 * s, z + .45 * s, h + 7 * s, 'tree', h - .5); placed++;
  }
  for (const [key, mats] of byChunk) { const im = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((mm, i) => im.setMatrixAt(i, mm)); im.computeBoundingSphere(); im.castShadow = !!Q.shadow && !isMobile; im.receiveShadow = false;
    scene.add(im); forestChunks.push({ im, cx: (key % WCN + .5) * WCH - WE, cz: (Math.floor(key / WCN) + .5) * WCH - WE }); }
}
// ---------- rocks ----------
{
  const g = new THREE.IcosahedronGeometry(1, 0); const mat = farFog(wMat({ map: TX('ph_rock_c.jpg', 1, true), color: 0xaab0b8, flatShading: true })); const ms = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  for (let t = 0; t < 2500 && ms.length < 260; t++) { const x = (wHash(t, 21) * 2 - 1) * WE, z = (wHash(t, 33) * 2 - 1) * WE; if (!freeSpot(x, z) || (z > -430 && Math.abs(z - coastZ(x) + 40) > 45)) continue;
    const s = 1 + wHash(t, 4) * 3.5, h = worldY(x, z); _q.setFromEuler(_e.set(wHash(t, 1), wHash(t, 2) * 6, wHash(t, 3))); ms.push(_m.compose(new THREE.Vector3(x, h, z), _q, new THREE.Vector3(s, s * .6, s * 1.2)).clone()); addBox(x - s, x + s, z - s, z + s, h + s * .6, 'rock', h - 1); }
  const im = new THREE.InstancedMesh(g, mat, ms.length); ms.forEach((mm, i) => im.setMatrixAt(i, mm)); im.computeBoundingSphere(); scene.add(im);
}
// ---------- highway lamps ----------
const HWLAMPS = [];
{
  const geo = (() => { const B = []; const p = new THREE.CylinderGeometry(.09, .13, 8, 6); p.translate(0, 4, 0); const arm = new THREE.BoxGeometry(.1, .1, 2.2); arm.translate(0, 7.9, -1.05); const hd = new THREE.BoxGeometry(.35, .14, .7); hd.translate(0, 7.8, -2); return [p, arm, hd]; })();
  const mat = farFog(wMat({ color: 0x5b6168, ...(Q.pbr ? { metalness: .6, roughness: .45 } : {}) }));
  for (const r of WROADS) { if (!r.lamps) continue; let next = 20;
    for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i]; if (p.s < next) continue; next = p.s + 48; if (Math.max(Math.abs(p.x), Math.abs(p.z)) < SKIRT + 10) continue;
      const q = r.pts[Math.min(r.pts.length - 1, i + 1)], o = r.pts[Math.max(0, i - 1)], yaw = Math.atan2(q.x - o.x, q.z - o.z), sd = (HWLAMPS.length & 1) ? 1 : -1;
      const nx = Math.cos(yaw) * sd, nz = -Math.sin(yaw) * sd, x = p.x + nx * (r.w / 2 + .9), z = p.z + nz * (r.w / 2 + .9);
      HWLAMPS.push({ x, z, y: worldY(x, z), ry: Math.atan2(nx, nz), hx: x - nx * 2, hz: z - nz * 2 }); addBox(x - .2, x + .2, z - .2, z + .2, worldY(x, z) + 8, 'lamp', worldY(x, z) - .5); } }
  for (const part of geo) { const im = new THREE.InstancedMesh(part, mat, HWLAMPS.length); const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    HWLAMPS.forEach((l, i) => im.setMatrixAt(i, _m.compose(new THREE.Vector3(l.x, l.y, l.z), _q.setFromEuler(_e.set(0, l.ry + Math.PI, 0)), one))); im.computeBoundingSphere(); scene.add(im); }
}
// ---------- canvas text helper ----------
function textTex(lines, w, h, bg, fg, font) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
  lines.forEach((t, i) => g.fillText(t, w / 2, h * (i + .5) / lines.length)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// ---------- the МЕЛСТРОЙ sign on the north hill ----------
{
  const word = 'МЕЛСТРОЙ', post = farFog(wMat({ color: 0x777a7e }));
  let top = 0; for (let i = 0; i < word.length; i++) top = Math.max(top, worldY(-105 + i * 30, -815));
  for (let i = 0; i < word.length; i++) {
    const x = -105 + i * 30, z = -815 + Math.sin(i * .7) * 3, g0 = worldY(x, z), y = Math.max(g0, top - 4);
    const t = textTex([word[i]], 128, 160, null, '#ffffff', '900 150px Rubik, Arial Black, sans-serif');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, fog: false, color: 0xf4f4f4 }));
    m.position.set(x, y + 16, z); m.rotation.x = -.12; scene.add(m);
    for (const px of [-7, 7]) { const ph = y + 12 - g0; const p = new THREE.Mesh(new THREE.BoxGeometry(.4, ph, .4), post); p.position.set(x + px, g0 + ph / 2 - .5, z - 1); scene.add(p); }
    addBox(x - 12, x + 12, z - 1.5, z + .5, y + 20, 'sign', g0 - 1);
  }
}
// ---------- radio mast ----------
const MAST = { x: 330, z: -1010 }; MAST.y = worldY(MAST.x, MAST.z);
{ const g = new THREE.CylinderGeometry(.35, 2.2, 70, 4, 1, true); g.translate(0, 35, 0); const m = new THREE.Mesh(g, farFog(new THREE.MeshLambertMaterial({ color: 0xd9dde2, wireframe: true }), 3)); m.position.set(MAST.x, MAST.y, MAST.z); scene.add(m); }
// ---------- village «Мелстроевка» + gas station ----------
const VHOUSES = [];
{
  const wallB = new GeoBatch(), roofB = new GeoBatch(), road = WROADS.find(r => r.name === 'Мелстроевка');
  const houseAt = (x, z, yaw, W, D) => {
    const y = worldY(x, z) - .3, H = 3.2 + (W > 9 ? 2.8 : 0), c = Math.cos(yaw), s = Math.sin(yaw), R = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const corners = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
    for (let k = 0; k < 4; k++) { const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 4], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L;
      wallB.quad(R(bx, 0, bz), R(ax, 0, az), R(ax, H, az), R(bx, H, bz), [nx * c + nz * s, 0, -nx * s + nz * c], [[0, 0], [L / 3, 0], [L / 3, H / 3], [0, H / 3]]); }
    const rh = W * .32, ov = .5; // gable roof along D
    for (const sd of [-1, 1]) { const ny = W / 2, nn = [sd * rh * c / ny, 1, -sd * rh * s / ny];
      roofB.quad(R(sd * (W / 2 + ov), H - .25, D / 2 + ov), R(sd * (W / 2 + ov), H - .25, -D / 2 - ov), R(0, H + rh, -D / 2 - ov), R(0, H + rh, D / 2 + ov), nn, [[0, 0], [(D + 2 * ov) / 3, 0], [(D + 2 * ov) / 3, W / 4], [0, W / 4]]);
      const gz = sd * D / 2, ga = sd < 0 ? W / 2 : -W / 2; wallB.quad(R(-ga, H, gz), R(ga, H, gz), R(0, H + rh, gz), R(0, H + rh, gz), [s * sd, 0, c * sd], [[0, 0], [W / 3, 0], [W / 6, rh / 3], [W / 6, rh / 3]]); }
    const r = Math.hypot(W, D) / 2; addBox(x - r * .72, x + r * .72, z - r * .72, z + r * .72, y + H + rh, 'house', y - .5); VHOUSES.push({ x, z, y, H });
  };
  for (let i = 0, k = 0; i < road.pts.length; i += 1) { const p = road.pts[i]; if (Math.hypot(p.x - VILLAGE.x, p.z - VILLAGE.z) > 140 || i % 7) continue;
    const q = road.pts[Math.min(road.pts.length - 1, i + 1)], yaw = Math.atan2(q.x - p.x, q.z - p.z);
    for (const sd of [-1, 1]) { const nx = Math.cos(yaw) * sd, nz = -Math.sin(yaw) * sd, W = 7 + wHash(i, sd) * 4, D = 8 + wHash(sd, i) * 3, off = road.w / 2 + 9 + D / 2;
      houseAt(p.x + nx * off, p.z + nz * off, yaw + (sd > 0 ? 0 : Math.PI), W, D); k++;
    } }
  const wall = farFog(wMat({ map: TX('ph_plaster_c.jpg', 1, true), color: 0xf1e6d4, ...(Q.pbr ? { normalMap: TX('ph_plaster_n.jpg', 1) } : {}) }));
  const roof = farFog(wMat({ map: TX('ph_roof_c.jpg', 1, true), color: 0x9a6a5a, side: THREE.DoubleSide, ...(Q.pbr ? { normalMap: TX('ph_roof_n.jpg', 1) } : {}) }));
  for (const t of ['ph_plaster_c.jpg', 'ph_roof_c.jpg']) { const tx = TX(t, 1, true); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; }
  const wm = wallB.mesh(wall, false), rm = roofB.mesh(roof, false); wm.castShadow = rm.castShadow = true; wm.receiveShadow = true; scene.add(wm, rm);
  // gas station
  const gy = worldY(GAS.x, GAS.z), steel = farFog(wMat({ color: 0xe8e8e8, ...(Q.pbr ? { metalness: .5, roughness: .4 } : {}) })), red = farFog(wMat({ color: 0xd32f2f }));
  const can = new THREE.Mesh(new THREE.BoxGeometry(16, .8, 10), red); can.position.set(GAS.x, gy + 5.4, GAS.z); scene.add(can);
  for (const [dx, dz] of [[-6, -3.5], [6, -3.5], [-6, 3.5], [6, 3.5]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 5, .4), steel); p.position.set(GAS.x + dx, gy + 2.5, GAS.z + dz); scene.add(p); addBox(GAS.x + dx - .3, GAS.x + dx + .3, GAS.z + dz - .3, GAS.z + dz + .3, gy + 5, 'gas', gy - .5); }
  for (const dx of [-3, 3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.7, .5), red); p.position.set(GAS.x + dx, gy + .85, GAS.z); scene.add(p); addBox(GAS.x + dx - .5, GAS.x + dx + .5, GAS.z - .4, GAS.z + .4, gy + 1.7, 'pump', gy - .5); }
  const shop = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 7), wall); shop.position.set(GAS.x, gy + 2, GAS.z - 14); scene.add(shop); addBox(GAS.x - 5, GAS.x + 5, GAS.z - 17.5, GAS.z - 10.5, gy + 4, 'gas', gy - .5);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: textTex(['МЕЛ-ОЙЛ  ⛽'], 512, 92, '#c62828', '#ffffff', '900 60px Rubik, sans-serif') }));
  sign.position.set(GAS.x, gy + 5.4, GAS.z + 5.02); scene.add(sign);
  const s2 = sign.clone(); s2.position.z = GAS.z - 5.02; s2.rotation.y = Math.PI; scene.add(s2);
  // big green road signs at the four exits
  for (const [dx, dz, txt] of [[0, 1, ['↓ ПЛЯЖ · МЕЛ-ОЙЛ', '↑ ЦЕНТР']], [0, -1, ['↑ ГОРА МЕЛСТРОЙ', '↓ ЦЕНТР']], [1, 0, ['→ ОЗЕРО', '← ЦЕНТР']], [-1, 0, ['← МЕЛСТРОЕВКА', '→ ЦЕНТР']]]) {
    const d0 = HALF + 70, x = dx * d0, z = dz * d0, y = worldY(x, z), yaw = Math.atan2(dx, dz);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.4), new THREE.MeshLambertMaterial({ map: textTex(txt, 512, 145, '#1b6e3a', '#ffffff', '700 46px Rubik, sans-serif'), side: THREE.DoubleSide }));
    b.position.set(x, y + 6.4, z); b.rotation.y = yaw + Math.PI; scene.add(b);
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.3, 6.4, .3), steel); p.position.set(x + Math.cos(yaw) * sd * 7.6, y + 3.2, z - Math.sin(yaw) * sd * 7.6); scene.add(p); }
  }
}
// ---------- per-frame: culling, lights, water, highway traffic ----------
let wT = 0, hwSpawnT = 0; var wFar = Q.post ? 1000 : 760;
function aiHW(c, dt) {
  const ai = c.ai, r = ai.road, n = r.pts.length, sp = fwdSpeed(c), look = 6 + Math.abs(sp) * .55;
  const nxt = i => r.loop ? (i + n) % n : clamp(i, 0, n - 1);
  for (let k = 0; k < 6; k++) { const p = r.pts[ai.i]; if (Math.hypot(p.x - c.x, p.z - c.z) > look) break; ai.i = nxt(ai.i + ai.dir); }
  if (!r.loop && (ai.i === 0 || ai.i === n - 1)) { ai.dir = -ai.dir; }
  const p = r.pts[ai.i], q = r.pts[nxt(ai.i + ai.dir)], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, off = r.w / 4 + (r.w > 12 ? (ai.lane ? r.w / 8 : -r.w / 8) : 0) - (r.w > 12 ? 0 : 0);
  const tx = p.x + (q.z - p.z) / L * -off, tz = p.z - (q.x - p.x) / L * -off, want = Math.atan2(tx - c.x, tz - c.z);
  c.steer = clamp(-angDiff(c.yaw, want) * 2.2, -1, 1);
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let block = 99;
  for (const o of cars) { if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz; if (f > 0 && f < 30 && Math.abs(dx * fz - dz * fx) < 2.6) block = Math.min(block, f); }
  if (!P.car && !P.inside) { const dx = P.x - c.x, dz = P.z - c.z, f = dx * fx + dz * fz; if (f > 0 && f < 22 && Math.abs(dx * fz - dz * fx) < 2.2) block = Math.min(block, f); }
  const cruise = (ai.cruise || 22) * (1 - Math.abs(c.steer) * .35) * (block < 30 ? clamp((block - 7) / 23, 0, 1) : 1);
  c.thr = clamp((cruise - sp) * .25, -1, 1); c.brake = block < 9 || sp > cruise + 4 ? 1 : 0; if (c.brake) c.thr = 0;
}
function spawnHW() {
  if (cars.filter(c => c.ai && c.ai.mode === 'hw').length >= Math.round((isMobile ? 9 : 13) * crowdK)) return;
  const r = WROADS[Math.random() < .7 ? 0 : irand(1, WROADS.length - 1)], n = r.pts.length;
  for (let t = 0; t < 12; t++) { const i = irand(0, n - 1), p = r.pts[i], d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 70 || d > 170 || Math.max(Math.abs(p.x), Math.abs(p.z)) < SKIRT + 20) continue;
    _v.set(p.x, p.h + 1, p.z).project(camera); if (d < 110 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) continue;
    const dir = Math.random() < .5 ? 1 : -1, q = r.pts[r.loop ? (i + dir + n) % n : clamp(i + dir, 0, n - 1)], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, lane = Math.random() < .5 ? 1 : 0;
    const off = r.w / 4 + (r.w > 12 ? (lane ? r.w / 8 : -r.w / 8) : 0), x = p.x + (q.z - p.z) / L * off, z = p.z - (q.x - p.x) / L * off;
    if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 12)) continue;
    const c = makeCar(wpick(TRAFFIC_MIX)); c.x = x; c.z = z; c.y = worldY(x, z); c.yaw = Math.atan2(q.x - p.x, q.z - p.z); c.driver = 'npc'; const v0 = 14;
    c.vx = Math.sin(c.yaw) * v0; c.vz = Math.cos(c.yaw) * v0; c.ai = { mode: 'hw', road: r, i, dir, lane, cruise: r.loop ? rand(21, 29) : rand(13, 18) }; c.seedD = rand(0, 10);
    addDriver(c, 'ped'); cars.push(c); return c;
  }
}
let swimWarn = 0, wSafe = null;
function updWorld(dt) {
  wT += dt; seaN.offset.x = wT * .006; seaN.offset.y = wT * .004;
  const cx = camera.position.x, cz = camera.position.z, far = wFar;
  for (const f of forestChunks) f.im.visible = Math.hypot(f.cx - cx, f.cz - cz) < far + WCH * .7;
  if (!playing) return;
  const out = Math.max(Math.abs(P.x), Math.abs(P.z)) > HALF + 20;
  if (out && !P.inside && (hwSpawnT -= dt) < 0) { hwSpawnT = .6; spawnHW(); }
  // deep sea: nobody swims or drives in there
  const deep = (x, z) => worldY(x, z) < WL - 1.1;
  if (!P.inside) { const o = P.car || P; if (deep(o.x, o.z)) { if (wSafe) { o.x = wSafe.x; o.z = wSafe.z; } if (P.car) { P.car.vx *= -.2; P.car.vz *= -.2; } if ((swimWarn -= dt) < 0) { swimWarn = 4; toast('🌊 Мелстрой не умеет плавать. Назад!', 'bad', 1600); splash(o.x, WL, o.z + 3); } } else wSafe = { x: o.x, z: o.z }; }
  for (const c of cars) if (c !== P.car && c.ai && c.ai.mode === 'hw' && deep(c.x, c.z)) { c.vx *= .5; c.vz = -5; }
  // night lights out of town
  const n = TOD.night; if (n > .05 && !P.inside) {
    for (const l of HWLAMPS) { if (Math.abs(l.x - cx) + Math.abs(l.z - cz) > 220) continue; lg(l.hx, l.y + 7.7, l.hz, 0xffc46b, 3, n * .9); gpool(l.hx, worldY(l.hx, l.hz) + .1, l.hz, 0, 13, 13, 0xffc46b, n * .5, false); }
    if (Math.floor(wT * 1.2) % 2) lg(MAST.x, MAST.y + 71, MAST.z, 0xff2020, 9, .9);
    if (Math.hypot(GAS.x - cx, GAS.z - cz) < 260) { lg(GAS.x, worldY(GAS.x, GAS.z) + 4.9, GAS.z, 0xfff2d0, 9, n * .8); gpool(GAS.x, worldY(GAS.x, GAS.z) + .1, GAS.z, 0, 22, 22, 0xfff2d0, n * .6, false); }
    for (const h of VHOUSES) if (Math.abs(h.x - cx) + Math.abs(h.z - cz) < 260) lg(h.x, h.y + h.H * .5, h.z, 0xffb74d, 5, n * .55);
  }
}
function splash(x, y, z) { for (let i = 0; i < 6; i++) smoke(x + rand(-1, 1), y + .3, z + rand(-1, 1), 0xdfefff, 1.6, 1); }
// fog opens up out of town so the landscape reads
nightListeners.push(() => { if (indoorSky) return; const m = Math.max(Math.abs(camera.position.x), Math.abs(camera.position.z)), k = ws(HALF - 60, HALF + 180, m); scene.fog.far *= 1 + k * 1.5; scene.fog.near *= 1 + k * 1.6; });
camera.far = 1900; camera.updateProjectionMatrix();
// minimap: paint the landscape under the city
{
  const g = mapBase.getContext('2d'), sc = mapBase.width / (2 * LIMIT), tx = v => (v + LIMIT) * sc;
  const city = document.createElement('canvas'); city.width = city.height = mapBase.width; city.getContext('2d').drawImage(mapBase, 0, 0);
  const st = 3;
  for (let j = 0; j < WN; j += st) for (let i = 0; i < WN; i += st) { const x = i * WS - WE, z = j * WS - WE; if (Math.abs(x) > LIMIT + 30 || Math.abs(z) > LIMIT + 30) continue; const h = WH[j * WN + i];
    g.fillStyle = h < WL - .3 ? '#3f7fa3' : lakeD(x, z) < 1 ? '#cfe6f1' : h < 1.6 && z > coastZ(x) - 90 ? '#e3d29c' : h > 70 ? `rgb(${150 + Math.min(80, h * .4)},${152 + Math.min(80, h * .4)},${160 + Math.min(80, h * .4)})` : '#e9eef2'; g.fillRect(tx(x - WS * st / 2), tx(z - WS * st / 2), WS * st * sc + 1, WS * st * sc + 1); }
  g.fillStyle = 'rgba(40,90,60,.5)'; for (const f of forestChunks) { const a = new THREE.Matrix4(), v = new THREE.Vector3(); for (let i = 0; i < f.im.count; i += 2) { f.im.getMatrixAt(i, a); v.setFromMatrixPosition(a); g.fillRect(tx(v.x) - 1.5, tx(v.z) - 1.5, 3, 3); } }
  g.lineCap = g.lineJoin = 'round';
  for (const [w, col] of [[1.35, '#2a2d33'], [1, '#6c7079']]) for (const r of WROADS) { g.strokeStyle = r.loop ? (w > 1 ? '#2a2d33' : '#e0a030') : col; g.lineWidth = r.w * sc * w; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(tx(p.x), tx(p.z)) : g.moveTo(tx(p.x), tx(p.z))); if (r.loop) g.closePath(); g.stroke(); }
  const a = tx(-HALF - 8), b = (2 * HALF + 16) * sc; g.drawImage(city, a, a, b, b, a, a, b, b);
  g.fillStyle = '#fff'; g.font = `700 ${Math.round(28 * sc * 2)}px Rubik, sans-serif`; g.textAlign = 'center';
  for (const [t, x, z] of [['МЕЛСТРОЕВКА', VILLAGE.x, VILLAGE.z - 60], ['ОЗЕРО', LAKE.x, LAKE.z], ['ПЛЯЖ', -250, coastZ(-250) - 20], ['ГОРА', 0, -860], ...DISTRICTS.map(D => { const [x, z] = dPt(D, (D.r0 + D.r1) / 2, 0); return [D.name.toUpperCase(), x, z]; })]) g.fillText(t, tx(x), tx(z));
}

// v11: the starter cranks when Мелстрой gets into a car (CC0 recording, looneybits @ opengameart)
{ const _ec = enterCar; enterCar = function (c) { const r = _ec.apply(this, arguments); if (P.car === c) playSnd('snd/start.wav', .55); return r; }; }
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
  const cap = { low: 700, med: 2000, high: 3200 }[QUAL] || 2000;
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
/* =================== v11.2: DISTRICTS, THEIR GOPNIKS, AND THE ТЦК ===================
   Four districts on crooked streets around the centre, each with its own look, its own people and its own gang:
   Нахаловка (wooden private sector), Новостройки (colourful towers), Промзона (warehouses, garages, chimneys),
   Шанхай (old two-storey barracks). Then the ТЦК from part one: a khaki van that comes for Мелстрой. */
const DGANG = {
  nah: { name: 'Нахаловские', look: { shirt: 0x111111, pants: 0x111111, stripes: 0xffffff, cap: 0x111111, shoe: 0xffffff }, weap: ['bat', 'fist', 'fist', 'pistol'],
    lines: ['Э, ты с какого района?', 'Нахаловка — наш район, понял?', 'Семки есть?', 'Слышь, позвонить дай', 'Мелстрой, а чё такой дерзкий?'] },
  nov: { name: 'Новостроевские', look: { shirt: 0xf5f5f5, pants: 0x1a237e, stripes: 0x1565c0, cap: undefined, shoe: 0x111111 }, weap: ['fist', 'pistol', 'pistol', 'bat'],
    lines: ['Тут ипотечники живут, вали', 'Наш ЖК, наши правила', 'Ты не из нашего чата дома', 'Самокат не трогай!'] },
  prom: { name: 'Гаражные', look: { shirt: 0x3e2723, pants: 0x263238, cap: 0x212121, shoe: 0x212121 }, weap: ['bat', 'bat', 'pistol', 'shotgun'],
    lines: ['Чё в гаражах забыл?', 'Тут Колян движки перебирает, не мешай', 'Купи аккум, недорого', 'Э, это наш гаражный кооператив'] },
  shan: { name: 'Шанхайские', look: { shirt: 0xb71c1c, pants: 0x111111, stripes: 0xffffff, cap: 0xb71c1c, shoe: 0xffffff }, weap: ['fist', 'bat', 'pistol', 'uzi'],
    lines: ['Шанхай не прощает', 'Ты чё, попутал?', 'Мелстрой, а донатить кто будет?', 'Сюда без пропуска нельзя'] },
};
const DPEOPLE = {
  nah: { look: () => ({ hat: pick(['ushanka', 'none']), coat: true }), lines: ['Опять гопота на лавке', 'Дрова не завезли…', 'Собака соседская всю ночь выла'] },
  nov: { look: () => ({ hat: pick(['beanie', 'none']), glasses: Math.random() < .4, coat: Math.random() < .5 }), lines: ['Ипотека до 2054-го…', 'Где тут парковаться вообще?', 'В чате дома опять срач', 'Купил раф за 450'] },
  prom: { look: () => ({ shirt: pick([0xff6d00, 0x455a64]), vest: 0xff9100, hat: 'none' }), lines: ['Смена до восьми', 'Кто опять трубу спёр?', 'Перекур!', 'Начальник не видит — работаем'] },
  shan: { look: () => ({ hat: pick(['ushanka', 'beanie']), coat: true }), lines: ['Бараки под снос уже 30 лет', 'Тут раньше общага была', 'Мелстрой, займи сотку', 'Отопление опять отключили'] },
};
// ---------- building helpers: rotated boxes that keep the facade window grid (u = m/16, v = y/14) ----------
function rQuads(B, x, z, yaw, W, D, y0, H, tw = 16, th = 14, roof = 'flat', RB = null, rh = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), R = (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
  const C = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  for (let k = 0; k < 4; k++) { const [ax, az] = C[k], [bx, bz] = C[(k + 1) % 4], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L;
    B.quad(R(bx, 0, bz), R(ax, 0, az), R(ax, H, az), R(bx, H, bz), [nx * c + nz * s, 0, -nx * s + nz * c], [[0, y0 / th], [L / tw, y0 / th], [L / tw, (y0 + H) / th], [0, (y0 + H) / th]]); }
  if (roof === 'flat') (RB || B).quad(R(-W / 2, H, D / 2), R(W / 2, H, D / 2), R(W / 2, H, -D / 2), R(-W / 2, H, -D / 2), [0, 1, 0], [[0, 0], [W / 6, 0], [W / 6, D / 6], [0, D / 6]]);
  else { const ov = .45; for (const sd of [-1, 1]) { const L = Math.hypot(W / 2, rh), nn = [sd * rh / L * c, (W / 2) / L, -sd * rh / L * s];
      RB.quad(R(sd * (W / 2 + ov), H - .2, D / 2 + ov), R(sd * (W / 2 + ov), H - .2, -D / 2 - ov), R(0, H + rh, -D / 2 - ov), R(0, H + rh, D / 2 + ov), nn, [[0, 0], [(D + 2 * ov) / 3, 0], [(D + 2 * ov) / 3, L / 3], [0, L / 3]]);
      const gz = sd * D / 2, ga = sd < 0 ? W / 2 : -W / 2; B.quad(R(-ga, H, gz), R(ga, H, gz), R(0, H + rh, gz), R(0, H + rh, gz), [s * sd, 0, c * sd], [[0, H / th], [W / tw, H / th], [W / tw / 2, (H + rh) / th], [W / tw / 2, (H + rh) / th]]); } }
}
function rCollide(x, z, yaw, W, D, y0, H) { // cover a rotated footprint with small axis-aligned boxes
  const L = Math.max(W, D), S = Math.min(W, D), r = S * .45, n = Math.max(1, Math.round(L / (S * .8))), ux = W >= D ? Math.cos(yaw) : Math.sin(yaw), uz = W >= D ? -Math.sin(yaw) : Math.cos(yaw);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n * L - L / 2, cx = x + ux * t, cz = z + uz * t; addBox(cx - r, cx + r, cz - r, cz + r, y0 + H, 'dist', y0 - 1); }
}
const DBLD = [];
function initDistricts() {
  const fac = new Map(), getB = (m) => { if (!fac.has(m)) fac.set(m, new GeoBatch()); return fac.get(m); };
  const roofFlat = new GeoBatch();
  const plank = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 21) { g.fillStyle = `rgba(0,0,0,${.04 + Math.random() * .06})`; g.fillRect(0, y, 256, 21); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 19, 256, 2); }
    g.fillStyle = 'rgba(255,255,255,.9)'; for (const x of [40, 150]) { g.fillRect(x, 70, 56, 74); g.fillStyle = '#5b7486'; g.fillRect(x + 6, 76, 44, 62); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + 26, 76, 4, 62); g.fillRect(x + 6, 100, 44, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const woods = [0x6f9fc8, 0x7fae7a, 0xc8a070, 0xd9c27a].map(col => getB(farFog(wMat({ map: plank, color: col }))));
  const tileM = farFog(wMat({ map: TX('ph_snow_c.jpg', 1, true), color: 0xf2f5f8, side: THREE.DoubleSide })), metalRoof = farFog(wMat({ map: TX('ph_roof_c.jpg', 1, true), color: 0xb4c0c8, side: THREE.DoubleSide }));
  const ware = farFog(wMat({ map: TX('concrete_c.jpg', 1, true), color: 0xb9b4aa })), wareB = getB(ware), garM = farFog(wMat({ map: TX('door_house.jpg', 1, true), color: 0xa0a8b0 })), garB = getB(garM);
  const roofTileB = getB(tileM), metalB = getB(metalRoof);
  const free = (x, z, r) => roadW(x, z) < .97 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => roadW(x + a, z + b) < .97)
    && !DBLD.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * .82) && Math.max(Math.abs(x), Math.abs(z)) > SKIRT + 4 && distE(DISTRICTS.find(D => D.id === curD), x, z) < 1.08;
  let curD = '';
  for (const D of DISTRICTS) { curD = D.id;
    for (const st of D.streets) {
      const pts = st.pts, gap = D.id === 'nov' ? 30 : D.id === 'prom' ? 26 : 15;
      for (let s0 = 6; s0 < st.len - 6; s0 += gap * (.8 + wHash(s0, D.ax * 7 + D.az) * .5)) {
        const i = pts.findIndex(p => p.s >= s0); if (i < 1 || i >= pts.length - 1) continue;
        const p = pts[i], q = pts[i + 1], yaw = Math.atan2(q.x - p.x, q.z - p.z);
        for (const sd of [-1, 1]) for (const row of [0, 1]) {
          if (wHash(s0 * 3.3 + row, sd + D.az * 5 + D.ax * 9) < .1) continue;
          let W, Dp, H, kind = D.id;
          if (D.id === 'nah') { W = 6 + wHash(s0, sd) * 3; Dp = 7 + wHash(sd, s0) * 2; H = 3.1; }
          else if (D.id === 'nov') { W = 16 + wHash(s0, sd) * 6; Dp = 15 + wHash(sd, s0) * 5; H = 3.5 * irand(9, 16); }
          else if (D.id === 'prom') { if (wHash(s0, sd * 2) < .45) { kind = 'garage'; W = 18; Dp = 6; H = 2.6; } else { W = 20 + wHash(s0, sd) * 10; Dp = 14 + wHash(sd, s0) * 6; H = 7 + wHash(s0 * 2, sd) * 4; } }
          else { W = 18 + wHash(s0, sd) * 6; Dp = 10; H = 7; }
          const off = st.w / 2 + (D.id === 'nah' ? 6 : 7) + Dp / 2 + row * (Dp + (D.id === 'nov' ? 14 : 8)), nx = Math.cos(yaw) * sd, nz = -Math.sin(yaw) * sd, x = p.x + nx * off, z = p.z + nz * off, r = Math.hypot(W, Dp) / 2;
          if (!free(x, z, r * .8)) continue;
          const y0 = worldY(x, z) - .25, fy = yaw + (sd > 0 ? Math.PI : 0); // the front faces the street
          DBLD.push({ x, z, r, D: D.id });
          if (kind === 'nah') rQuads(woods[Math.floor(wHash(x, z) * 4)], x, z, fy, W, Dp, y0, H, 6, 3.6, 'gable', roofTileB, W * .34);
          else if (kind === 'nov') { const m = facadeMats[pick([3, 5, 1, 6, 3, 5])]; rQuads(getB(m), x, z, fy, W, Dp, y0, H, 16, 14, 'flat', roofFlat); }
          else if (kind === 'garage') { rQuads(garB, x, z, fy, W, Dp, y0, H, 3, 2.6, 'flat', roofFlat); }
          else if (kind === 'prom') { rQuads(wareB, x, z, fy, W, Dp, y0, H, 6, 6, 'gable', metalB, W * .12);
            if (wHash(x, z) < .35) DBLD.at(-1).chim = [x + Math.cos(fy) * W * .3, y0 + 26 + H, z - Math.sin(fy) * W * .3]; }
          else rQuads(getB(facadeMats[pick([1, 5, 7])]), x, z, fy, W, Dp, y0, H, 16, 14, 'gable', roofTileB, W * .22);
          rCollide(x, z, fy, W, Dp, y0, H + 2);
        }
      }
    }
  }
  for (const [m, B] of fac) if (B.p.length) { const ms = B.mesh(m, false); ms.castShadow = !isMobile; ms.receiveShadow = true; scene.add(ms); }
  if (roofFlat.p.length) scene.add(roofFlat.mesh(concreteMat, false));
  // chimneys of the промзона as one instanced mesh
  const ch = DBLD.filter(b => b.chim); if (ch.length) { const g = new THREE.CylinderGeometry(.9, 1.5, 26, 10, 1, true); g.translate(0, -13, 0); const im = new THREE.InstancedMesh(g, farFog(wMat({ color: 0x8d6e63 })), ch.length); const M = new THREE.Matrix4();
    ch.forEach((b, i) => { im.setMatrixAt(i, M.makeTranslation(b.chim[0], b.chim[1], b.chim[2])); addBox(b.chim[0] - 1.2, b.chim[0] + 1.2, b.chim[2] - 1.2, b.chim[2] + 1.2, b.chim[1], 'chim', b.chim[1] - 27); }); im.computeBoundingSphere(); scene.add(im); }
  { const g = mapBase.getContext('2d'), sc = mapBase.width / (2 * LIMIT), tx = v => (v + LIMIT) * sc; g.fillStyle = 'rgba(120,124,132,.9)';
    for (const b of DBLD) { const r = b.r * .75 * sc; g.fillRect(tx(b.x) - r, tx(b.z) - r, r * 2, r * 2); } }
  // district people walk their own sidewalks
  for (const D of DISTRICTS) {
    const ppl = DPEOPLE[D.id], at = () => { const st = pick(D.streets), p = pick(st.pts.slice(3, -3)), q = st.pts[st.pts.indexOf(p) + 1] || p, yaw = Math.atan2(q.x - p.x, q.z - p.z), sd = pick([-1, 1]); return [p.x + Math.cos(yaw) * sd * (st.w / 2 + 2), p.z - Math.sin(yaw) * sd * (st.w / 2 + 2)]; };
    const [cx, cz] = dPt(D, (D.r0 + D.r1) / 2, 0);
    ZONES.push({ name: 'd_' + D.id, x: cx, z: cz, n: 9, at, look: ppl.look(), R: 210 });
    ZLINES['d_' + D.id] = ppl.lines;
  }
}
// ---------- district gangs ----------
let dGangT = 0;
function districtAt(x, z) { for (const D of DISTRICTS) if (distE(D, x, z) < 1) return D; return null; }
function updDistrictGangs(dt) {
  if ((dGangT -= dt) > 0 || P.inside || CS.on || !playing) return; dGangT = 1.5;
  const D = districtAt(P.x, P.z) || DISTRICTS.find(D => distE(D, P.x, P.z) < 1.35); if (!D) return;
  const G = DGANG[D.id], have = chars.filter(c => c.dgang === D.id && !c.dead).length; if (have >= Math.round(9 * crowdK)) return;
  for (let t = 0; t < 8; t++) {
    const st = pick(D.streets), p = pick(st.pts), x = p.x + rand(-6, 6), z = p.z + rand(-6, 6), d = Math.hypot(x - P.x, z - P.z);
    if (d < 28 || d > 110 || distE(D, x, z) > 1) continue; _v.set(x, 1, z).project(camera); if (d < 65 && _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) continue;
    for (let k = 0; k < 3; k++) { const gx = x + rand(-2, 2), gz = z + rand(-2, 2); const c = spawnChar('gang', gx, gz, { guard: { x: gx, z: gz }, gangLook: G.look, weapon: pick(G.weap) }); c.dgang = D.id; c.lines = G.lines; c.gangName = G.name; }
    break;
  }
}
/* ---------- ТЦК (as in part one) ---------- */
const TCK_LINES = ['Повестка!', 'Ты годен!', 'В бус его!', 'Стоять! Документы!', 'Мелстрой, родина зовёт!', 'Не убежишь!', 'Медкомиссию прошёл? Значит годен!'];
const TCK = { t: 45, van: null, men: [], grabT: 0, on: false, giveUpT: 0 };
function tckSignTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e8f5e9'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1b5e20'; g.font = '900 50px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ТЦК', 128, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let _tckTex = null;
function tckFree() { return S.tckFreeT && GT.t < S.tckFreeT; }
function startTCK(force) {
  if (TCK.on || P.inside || P.car || P.dead || CS.on || (!force && (RT.run || tckFree() || S.banT > 0))) return false;
  // the van comes along a road from behind the camera
  let sx, sz; for (let t = 0; t < 30; t++) { const a = rand(0, 6.28), d = rand(70, 110), x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; if (Math.abs(x) > LIMIT - 20 || Math.abs(z) > LIMIT - 20 || pointBlocked(x, z) || worldY(x, z) < WL) continue;
    _v.set(x, 1, z).project(camera); if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) continue; sx = x; sz = z; break; }
  if (sx === undefined) return false;
  const c = makeCar('van', 0x55603a); c.x = sx; c.z = sz; c.y = groundY(sx, sz); c.yaw = Math.atan2(P.x - sx, P.z - sz); c.driver = 'npc'; c.keep = true; c.tck = true; c.ai = { mode: 'tck' };
  addDriver(c, 'ped'); cars.push(c);
  _tckTex = _tckTex || tckSignTex(); const sign = new THREE.Mesh(new THREE.BoxGeometry(1.5, .45, .35), [0, 1, 2, 3, 4, 5].map(i => i === 4 || i === 5 ? new THREE.MeshBasicMaterial({ map: _tckTex }) : new THREE.MeshBasicMaterial({ color: 0xe8f5e9 })));
  sign.position.set(0, c.T.roof + .3, .4); sign.rotation.y = Math.PI / 2; (c.vis || c.g).add(sign);
  Object.assign(TCK, { on: true, van: c, men: [], grabT: 0, giveUpT: 0, phase: 'drive', driveT: 0 });
  toast('🚐 <b>ТЦК!</b> Бус едет за тобой!', 'bad', 2600); chatMsg(pick(['ЧАТ, ТЦК ЕДЕТ!!!', 'Мелстрой беги!!!', 'Повестку несут 😭', 'ахахах бусификация']), 'hot'); sfx('scream', .4);
  return true;
}
function tckUnload() {
  const c = TCK.van; c.thr = 0; c.brake = 1; TCK.phase = 'foot';
  const n = irand(3, 7);
  for (let i = 0; i < n; i++) { const a = c.yaw + Math.PI / 2 + rand(-.6, .6) * (i % 2 ? 1 : -1) + (i % 2 ? Math.PI : 0), x = c.x + Math.sin(a) * 2.2, z = c.z + Math.cos(a) * 2.2;
    const m = spawnChar('enemy', x, z, { shirt: 0x556b2f, weapon: i % 3 === 0 ? 'pistol' : 'fist', hp: 75 }); m.tck = true; m.keep = true; m.group = 'tck'; m.walkSp = 2.2; m.aggro = true; TCK.men.push(m);
    if (i < 2) bubble(m, pick(TCK_LINES), 2.2); }
}
function tckEnd(msg, kind) {
  for (const m of TCK.men) { m.keep = false; m.tck = false; } if (TCK.van) TCK.van.keep = false;
  TCK.on = false; TCK.t = rand(50, 80); if (msg) toast(msg, kind || '', 2800);
}
function tckGrabbed() {
  // thrown into the van: the stream is banned for 10 minutes
  const fade = document.createElement('div'); fade.style.cssText = 'position:fixed;inset:0;background:#000;z-index:60;display:flex;align-items:center;justify-content:center;color:#fff;font:800 22px Rubik,sans-serif;text-align:center;padding:20px;opacity:0;transition:opacity .4s';
  fade.innerHTML = '🚐 Тебя закинули в бус ТЦК…<br><small style="font-weight:500;font-size:15px;opacity:.8">Пока везли — стрим забанили на 10 минут. На светофоре ты выпрыгнул.</small>'; document.body.appendChild(fade); requestAnimationFrame(() => fade.style.opacity = 1);
  S.banT = 600; S.banPayT = 120; hypeV = 0;
  for (const m of TCK.men) if (!m.dead) removeChar(m); if (TCK.van && !TCK.van.dead && TCK.van !== P.car) removeCar(TCK.van); TCK.men = []; TCK.van = null;
  const n = NAV[irand(0, NAV.length - 1)]; P.x = n.x; P.z = n.z; P.y = groundY(n.x, n.z); if (typeof camSnap !== 'undefined') camSnap = true;
  tckEnd(); setTimeout(() => { fade.style.opacity = 0; setTimeout(() => fade.remove(), 500); }, 2600);
  chatMsg('🚫 СТРИМ ЗАБАНЕН', 'hot'); updHud();
}
function updTCK(dt) {
  if (!playing) return;
  if (!TCK.on) { if (!P.car && !P.inside && !P.dead && (TCK.t -= dt) <= 0) { TCK.t = 60; if (Math.random() < .25) startTCK(); } return; }
  const c = TCK.van;
  if (TCK.phase === 'drive') {
    TCK.driveT += dt;
    if (!c || c.dead || c.driver !== 'npc') { tckEnd(); return; }
    const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < 13 || TCK.driveT > 22) tckUnload();
    else if (P.car && d > 160) tckEnd('Ушёл от ТЦК на машине 😎', 'good');
    return;
  }
  const alive = TCK.men.filter(m => !m.dead);
  if (!alive.length) { const r = 1200; S.money += r; updHud(); hype(18, 'kill'); return tckEnd(`💪 Отбился от ТЦК! <b>+${fmt(r)} ₽</b>`, 'good'); }
  for (const m of alive) { m.aggro = true; if (Math.random() < dt * .15) bubble(m, pick(TCK_LINES), 1.8); }
  const far = Math.min(...alive.map(m => Math.hypot(m.x - P.x, m.z - P.z)));
  if (far > 120) { TCK.giveUpT += dt; if (TCK.giveUpT > 8) { for (const m of alive) removeChar(m); return tckEnd('ТЦК потеряли тебя из виду', 'good'); } } else TCK.giveUpT = 0;
  // grab: two of them right next to you, or one when you are nearly down
  if (!P.car && !P.dead) {
    const close = alive.filter(m => Math.hypot(m.x - P.x, m.z - P.z) < 1.7).length;
    if (close >= 2 || (close >= 1 && S.hp < 25)) { TCK.grabT += dt; if (TCK.grabT > .3 && !TCK.grabMsg) { TCK.grabMsg = true; toast('✋ <b>ХВАТАЮТ!</b> Вырывайся!', 'bad', 1400); } if (TCK.grabT > 1.6) { TCK.grabMsg = false; tckGrabbed(); } }
    else { TCK.grabT = Math.max(0, TCK.grabT - dt * 2); TCK.grabMsg = false; }
  }
}
// stream ban: no donations, no viewers, 3 000 ₽ every 2 minutes
const banEl = (() => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:12px;top:calc(env(safe-area-inset-top) + 196px);z-index:20;background:#c62828;color:#fff;font:800 13px Rubik,sans-serif;padding:5px 10px;border-radius:10px;display:none;pointer-events:none'; document.body.appendChild(e); return e; })();
{ const _us = updStream; updStream = function (dt) {
  if (S.banT > 0) {
    S.banT -= dt; S.banPayT = (S.banPayT || 120) - dt; hypeV = 0;
    if (S.banPayT <= 0) { S.banPayT = 120; if (S.money >= 3000) { S.money -= 3000; toast('🚫 Штраф за бан: <b>−3 000 ₽</b>', 'bad', 1800); } else { S.banT += 60; toast('🚫 Нечем платить — бан продлён на минуту', 'bad', 1800); } updHud(); }
    banEl.style.display = 'block'; banEl.textContent = `🚫 БАН СТРИМА ${Math.floor(S.banT / 60)}:${String(Math.floor(S.banT % 60)).padStart(2, '0')}`;
    if (liveEl) liveEl.innerHTML = '<i></i>БАН · 3 👁'; if (S.banT <= 0) { S.banT = 0; banEl.style.display = 'none'; toast('✅ Бан снят, стрим снова идёт!', 'good', 2000); } return;
  }
  return _us(dt); }; }
/* =================== START =================== */
storyPOI(); initDoorMarkers(); initRoadStuff(); initProps(); initLampPools(); initPickups(); initWinter(); initBirds(); initLife2(); initGarage(); initEvents(); initRace(); initBusStops(); initCityStuff(); initCritters(); initCitySigns(); initRoundabouts(); initGifts(); initHouseDetail(); initZones(); initDistricts(); initJobs();
upgradeMats(city);
buildPlayerModel();
function enterInteriorNow(d) { const I = interiors[d.id] || buildInterior(d); P.inside = I; P.x = I.X; P.z = I.Z + 2; P.yaw = Math.PI; camYaw = Math.PI; setIndoor(true); }
if (!S.cars.length) S.cars = ['gelik'];
S.cars.forEach((t, i) => spawnOwned(t, POI.mansion.x + 4 + i * 5.5, POI.mansion.z + 8, 0));
enterInteriorNow(POI.mansion);
camera.position.set(P.x, 3, P.z + 5);
updHud(); updControls(); setObj('');
for (let i = 0; i < 10; i++) spawnTraffic(pick(['sedan', 'sedan', 'taxi', 'van']), POI.mansion.x, POI.mansion.z, 30, 140);
const savedTOD = TOD.t; TOD.t = 19.6 / 24; TOD.snow = .8;
updEnv(0, true);
requestAnimationFrame(frame);
// loading: textures + shader pre-compile, then enable the play button
const playBtn = $('#play'), progEl = $('#prog i'), loadEl = $('#load');
let readyDone = false;
// v10.4: draw everything once (day and night, nothing culled) into a tiny target, so the phone's driver builds every shader
// variant during loading instead of freezing the first time you look at the tree, a garland or a new car
function warmup() {
  try {
    const rt = new THREE.WebGLRenderTarget(64, 64), culled = [], t0 = TOD.t;
    scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    for (const t of [12 / 24, 22 / 24]) { TOD.t = t; updEnv(0, true); renderer.setRenderTarget(rt); renderer.render(scene, camera); }
    renderer.setRenderTarget(null); for (const o of culled) o.frustumCulled = true; TOD.t = t0; rt.dispose();
  } catch (e) { console.warn('warmup', e); }
}
function setProg(k, txt) { progEl.style.width = Math.round(k * 100) + '%'; if (txt) loadEl.textContent = txt; }
function ready() { if (readyDone) return; readyDone = true; setProg(1, ''); playBtn.disabled = false; playBtn.textContent = S.story > 0 ? '▶ ПРОДОЛЖИТЬ' : '▶ ИГРАТЬ'; $('#prog').style.opacity = 0; loadEl.textContent = ''; }
const loadPoll = setInterval(() => { const k = texTotal ? 1 - texPending / texTotal : 1; setProg(k * .8, `Текстуры ${Math.round(k * 100)}%`); if (texPending <= 0) { clearInterval(loadPoll); setProg(.85, 'Готовим шейдеры…'); const fin = () => { warmup(); updEnv(0, true); ready(); }; (renderer.compileAsync ? renderer.compileAsync(scene, camera).then(fin, fin) : fin()); } }, 120);
setTimeout(ready, 15000);
if (S.story > 0 || S.money !== 300) $('#reset').style.display = '';
$('#play').onclick = () => {
  audioInit(); $('#title').style.display = 'none'; document.body.classList.remove('title'); document.body.classList.add('playing'); playing = true; if (!isMobile && !TEST) canvas.requestPointerLock?.(); TOD.t = savedTOD; TOD.snow = .55; camera.position.set(P.x, 3, P.z + 5); updEnv(0, true);
  try { if (isMobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); screen.orientation?.lock?.('landscape').catch(() => { }); } catch (e) { }
  if (S.story < MISSIONS.length) nextMissionT = 1; else TOD.snow = .5;
  chatMsg('СТРИМ НАЧАЛСЯ 🔴🔴🔴', 'hot', 'Мелстрой');
};
$('#tAch').onclick = () => showAchievements();
$('#tSet').onclick = () => titleSettings();
{ const TIPS = ['Тапни по мини-карте — откроется GPS с меткой', 'У Гоши 🔧 можно поставить неон и золотые диски', 'Красный флажок 🏁 — уличные гонки', 'Не зли гуся в парке. Серьёзно.', 'Пушки висят за спиной — при выстреле Мелстрой их достаёт', 'Курьер, дворник, маршрутчик — кнопка «РАБОТА»', 'В полиции можно оплатить штраф и снять звёзды', 'На ПК: Shift — бег, G — упасть'];
  let ti = 0; const tipEl = $('#tTip'); setInterval(() => { if ($('#title').style.display === 'none') return; ti = (ti + 1) % TIPS.length; tipEl.textContent = TIPS[ti]; }, 4500);
  $('#tSave').textContent = S.story > 0 ? `Сохранение: миссия ${Math.min(S.story + 1, MISSIONS.length)}/${MISSIONS.length} · ₽ ${fmt(S.money)}` : 'Новая игра'; }
$('#reset').onclick = () => { if (confirm('Стереть сохранение и начать заново?')) { localStorage.removeItem('gm2save'); location.reload(); } };
window.__gm = { hurtChar, DISTRICTS, DBLD, TCK, startTCK, tckGrabbed, districtAt, perfSim: (f) => { FPS = f; adaptQuality(); return [perfStep, curPR.toFixed(2), crowdK, !!(bloomPass && bloomPass.enabled), shadowEvery, wFar]; }, BLDS, DETAIL, ZONES, get crowdK() { return crowdK; }, adaptQuality, TERRAIN: () => TERRAIN, WROADS, worldY, HWLAMPS, forestChunks, GAS, LAKE, VILLAGE, aiHW, spawnHW, gpMesh, addRobSpots, buildInterior, interiors, setIndoor, get rob() { return rob; }, CHASES, JOBS, EV2: { evCarChase }, hitDog, dogs, openWheel, woundReact, GIFTS, nearFan, doSelfie, chCur, getFan: () => fan, setFanT: v => { fanT = v; }, lgPts, renderer, BILLBOARDS, ROUNDS, police, openShop, ramps, camBlocked, setCamYaw: v => { camYaw = v; }, SHOPFAC, citySigns, skyline, doorAnim: () => doorAnim, critters, STOPS, mini, startMinibus, ACHS, offerBribe, scene, RACE, startRace, nearRaceStart, garageMenu, setNeon, ROADWORK, job2, startCourier, startJanitor, hitPanels, dent, EV: { evCrash, evFight, evCopChase, evBabki, evDrunkSanta, evWrongArrest, evCopCrash }, SCENES, get amb() { return amb; }, cycleWeapon, GPS, openBigMap, closeBigMap, GARAGE, makeCar, groundY, unflipCar, startTumble, get camera() { return camera; }, P, S, cars, chars, props, doors, POI, TOD, step, renderFrame, enterCar, exitCar, enterInterior, leaveInterior, spawnChar, spawnTraffic, addWanted, input, explosion, knockPlayer, humans, get FPS() { return FPS; }, get mission() { return RT.run; }, runMission, CS, RT, MISSIONS, get kidHits() { return kidHits; }, set kidHits(v) { kidHits = v; }, get heli() { return heli; }, setCam(y, p) { camYaw = y; camPitch = p; }, render() { for (let i = 0; i < 40; i++) updCamera(.05); renderFrame(0); }, get playing() { return playing; }, get calls() { return renderer.info.render.calls; }, get tris() { return renderer.info.render.triangles; } };
