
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
    P.h.anim.punch = .28; P.h.anim.punchSide = !P.h.anim.punchSide; if (S.cur === 'saw') sawSound(); else sfx(S.cur === 'bat' ? 'bat' : S.cur === 'knife' ? 'slash' : 'punch', .6);
    setTimeout(() => {
      for (const c of chars) { if (c.dead && !(c.h.rd && c.deadT < 40)) continue; const cp = c.dead ? c.h.rd.pts[3].p : c, dx = cp.x - P.x, dz = cp.z - P.z, d = Math.hypot(dx, dz) || .1; if (d < W.range && Math.abs(angDiff(P.yaw, Math.atan2(dx, dz))) < 1) { hurtChar(c, W.dmg, S.cur === 'saw' ? 'saw' : S.cur === 'knife' ? 'knife' : S.cur === 'bat' ? 'bat' : 'punch', P.x, P.z, dx / d * 2, .5, dz / d * 2); if (S.cur === 'bat' && c.hp > 0 && Math.random() < .5) { startRagdoll(c.h, dx / d * 5, 3, dz / d * 5, 2); c.downT = 2.2; } break; } }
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
      for (const c of chars) { if (c.dead && !(c.h.rd && c.deadT < 40)) continue; const cp = c.dead ? c.h.rd.pts[3].p : c, rx = cp.x - P.x, rz = cp.z - P.z, f = rx * sx + rz * sz; if (f < .5 || f > hd) continue; if (Math.abs(rx * sz - rz * sx) < (c.dead ? .7 : .5) && (!c.dead || f < 30)) { hc = c; hd = f; } }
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
    else if (c.driver === 'npc' && c.ai) { if (c.ai.mode === 'angry') { c.ai.t -= dt; aiPursue(c, dt, .85); if (c.ai.t <= 0 || P.inside) c.ai.mode = 'flee', c.ai.t = 5; } else if (c.ai.mode === 'chase') aiPursue(c, dt); else if (c.ai.mode === 'hw') aiHW(c, dt); else if (c.ai.mode === 'route') { /* city bus: driven by updBuses */ } else if (c.ai.mode === 'tck') aiPursue(c, dt, 1.25, P.car ? null : { isPt: true, x: P.x, z: P.z }); else aiLane(c, dt); }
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
