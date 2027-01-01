// Nova-7 — the little star courier. Mesh, squash & stretch, scarf simulation.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.4)');
  g.addColorStop(0.68, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(3,5,18,0.78)');
  g.addColorStop(0.5, 'rgba(3,5,18,0.42)');
  g.addColorStop(1, 'rgba(3,5,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHero() {
  const root = new THREE.Group();
  root.name = 'Nova-7';
  const visual = new THREE.Group();
  root.add(visual);

  const M = {
    cream: new THREE.MeshStandardMaterial({ color: 0xfff2de, roughness: 0.34, metalness: 0.08, emissive: 0x4b2e1c, emissiveIntensity: 0.22 }),
    creamShade: new THREE.MeshStandardMaterial({ color: 0xe9d3b8, roughness: 0.44, metalness: 0.06, emissive: 0x2d1b12, emissiveIntensity: 0.18 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x161b38, roughness: 0.42, metalness: 0.45 }),
    darkSoft: new THREE.MeshStandardMaterial({ color: 0x232a50, roughness: 0.55, metalness: 0.2 }),
    visor: new THREE.MeshStandardMaterial({ color: 0x061228, roughness: 0.12, metalness: 0.72, emissive: 0x0d3a56, emissiveIntensity: 0.55 }),
    eye: new THREE.MeshBasicMaterial({ color: 0x9df8ff, toneMapped: false }),
    coral: new THREE.MeshStandardMaterial({ color: 0xff6a5c, roughness: 0.6, metalness: 0.02, emissive: 0x7a2420, emissiveIntensity: 0.38, side: THREE.DoubleSide }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffcf78, roughness: 0.26, metalness: 0.68, emissive: 0x6b4313, emissiveIntensity: 0.3 }),
    cyan: new THREE.MeshStandardMaterial({ color: 0x7df3ff, roughness: 0.25, metalness: 0.3, emissive: 0x2bbcff, emissiveIntensity: 1.15 }),
  };

  // ── Body ────────────────────────────────────────────────────
  const body = new THREE.Group();
  visual.add(body);

  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.37, 0.62, 8, 22), M.cream);
  capsule.position.y = 0.92;
  capsule.scale.z = 0.95;
  body.add(capsule);

  // Visor & eyes
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.29, 22, 14), M.visor);
  visor.position.set(0, 1.13, 0.258);
  visor.scale.set(1.12, 0.5, 0.66);
  body.add(visor);

  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(0, 1.142, 0.432);
  body.add(eyeGroup);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), M.eye);
    eye.position.set(side * 0.098, 0, 0);
    eye.scale.set(0.92, 1.22, 0.45);
    eyeGroup.add(eye);
  }
  // tiny visor glint
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, toneMapped: false }));
  glint.position.set(-0.2, 1.17, 0.405);
  glint.scale.set(1.6, 0.55, 0.4);
  body.add(glint);

  // Antenna
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.2, 8), M.gold);
  antenna.position.set(0, 1.68, -0.02);
  body.add(antenna);
  const antennaBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), new THREE.MeshStandardMaterial({ color: 0xff8a70, roughness: 0.3, metalness: 0.2, emissive: 0xff5a4a, emissiveIntensity: 1.0 }));
  antennaBall.position.set(0, 1.8, -0.02);
  body.add(antennaBall);

  // Ear bolts
  const earGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.065, 12);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, M.dark);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(side * 0.37, 1.06, -0.01);
    body.add(ear);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), M.gold);
    pin.position.set(side * 0.407, 1.06, -0.01);
    body.add(pin);
  }

  // Chest core
  const chestRing = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), M.gold);
  chestRing.position.set(0, 0.9, 0.34);
  chestRing.scale.z = 0.55;
  body.add(chestRing);
  const chestCore = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), M.cyan);
  chestCore.position.set(0, 0.9, 0.378);
  chestCore.scale.z = 0.55;
  body.add(chestCore);

  // Scarf wrap
  const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.07, 10, 28), M.coral);
  wrap.rotation.x = Math.PI / 2;
  wrap.position.set(0, 1.44, 0.01);
  body.add(wrap);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), M.coral);
  knot.position.set(0.1, 1.42, -0.26);
  body.add(knot);

  // Backpack
  const pack = new THREE.Group();
  pack.position.set(0, 1.0, -0.34);
  body.add(pack);
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.2), M.dark);
  packBody.geometry.translate(0, 0, 0);
  pack.add(packBody);
  const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.22), M.gold);
  packTrim.position.set(0, 0.15, 0);
  pack.add(packTrim);
  const thrusterRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 18), M.gold);
  thrusterRing.position.set(0, -0.07, -0.108);
  pack.add(thrusterRing);
  const thrusterCore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.035, 16), M.cyan);
  thrusterCore.rotation.x = Math.PI / 2;
  thrusterCore.position.set(0, -0.07, -0.102);
  pack.add(thrusterCore);
  const thrusterLight = new THREE.PointLight(0x6feaff, 1.8, 3.2, 2);
  thrusterLight.position.set(0, -0.07, -0.25);
  pack.add(thrusterLight);

  // ── Arms ────────────────────────────────────────────────────
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.2, 6, 12);
  const handGeo = new THREE.SphereGeometry(0.1, 12, 10);
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.39, 1.09, 0.01);
    const upper = new THREE.Mesh(armGeo, M.cream);
    upper.position.y = -0.19;
    pivot.add(upper);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.026, 8, 16), M.coral);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.325;
    pivot.add(cuff);
    const hand = new THREE.Mesh(handGeo, M.dark);
    hand.position.y = -0.405;
    pivot.add(hand);
    body.add(pivot);
    return pivot;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);
  armL.rotation.z = -0.16;
  armR.rotation.z = 0.16;

  // ── Feet ────────────────────────────────────────────────────
  const footGeo = new THREE.CapsuleGeometry(0.105, 0.16, 6, 12);
  footGeo.rotateX(Math.PI / 2);
  function makeFoot(side) {
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(footGeo, M.darkSoft);
    mesh.scale.set(1, 0.88, 1);
    g.add(mesh);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), M.gold);
    toe.position.set(0, -0.005, 0.185);
    toe.scale.set(0.95, 0.8, 0.72);
    g.add(toe);
    g.position.set(side * 0.185, 0.115, 0.02);
    visual.add(g);
    return g;
  }
  const footL = makeFoot(-1);
  const footR = makeFoot(1);

  // ── Scarf ribbons ───────────────────────────────────────────
  function makeRibbon(n, width, side, phase) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array((n + 1) * 2 * 3);
    const indices = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2; const b = a + 1; const c = a + 2; const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    const mesh = new THREE.Mesh(geo, M.coral);
    mesh.frustumCulled = false;
    visual.add(mesh);
    return { geo, pos: geo.attributes.position, n, width, side, phase };
  }
  const ribbonLong = makeRibbon(11, 0.2, 1, 0.4);
  const ribbonShort = makeRibbon(8, 0.16, -0.7, 2.1);

  // Soft glow sprite around the hero
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(), color: 0x68eaff, transparent: true, opacity: 0.14,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  glow.position.set(0, 0.95, 0);
  glow.scale.set(2.6, 2.6, 1);
  root.add(glow);

  // Ground shadow (lives in world space, positioned by the game loop)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 2;

  let runPhase = 0;
  let stretch = 1;
  let flipT = 0;
  let dashT = 0;
  let airT = 0;
  let defeatT = 0;
  let blinkT = 0;
  let blinkNext = 2.4;
  let eyeOpen = 1;

  function updateRibbon(r, time, speedRatio, baseY) {
    const arr = r.pos.array;
    const n = r.n;
    const flow = 0.45 + speedRatio * 0.85;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const wave = Math.sin(time * 4.6 - f * 5.4 + r.phase);
      const wave2 = Math.sin(time * 7.1 - f * 8.0 + r.phase * 1.7);
      const z = -0.24 - f * (0.8 + speedRatio * 0.72);
      const cx = r.side * 0.065 + Math.sin(f * 3.1 - time * 3.8 + r.phase) * 0.14 * f * flow;
      const cy = baseY - f * (0.52 - speedRatio * 0.42) + (wave * 0.075 + wave2 * 0.025) * f;
      const half = r.width * 0.5 * (1 - f * 0.62);
      const twist = Math.sin(f * 4.4 - time * 3.2 + r.phase) * 0.028 * f;
      const k = i * 6;
      arr[k] = cx - half; arr[k + 1] = cy + twist; arr[k + 2] = z;
      arr[k + 3] = cx + half; arr[k + 4] = cy - twist; arr[k + 5] = z - f * 0.035;
    }
    r.pos.needsUpdate = true;
    r.geo.computeVertexNormals();
  }

  return {
    root,
    shadow,

    triggerJump() { stretch = 1.13; },
    triggerDoubleJump() { stretch = 1.16; flipT = 0.0001; },
    triggerLand(impact) { stretch = clamp(1 - impact * 0.027, 0.72, 1); },
    triggerDash() { dashT = 1; stretch = 1.1; },
    triggerHit() { stretch = 0.88; dashT = 0; },

    reset() {
      runPhase = 0; stretch = 1; flipT = 0; dashT = 0; airT = 0; defeatT = 0;
      blinkT = 0; blinkNext = 2.4; eyeOpen = 1;
      visual.position.set(0, 0, 0);
      visual.rotation.set(0, 0, 0);
      visual.scale.set(1, 1, 1);
      root.visible = true;
      body.position.y = 0.92 * 0; // body group origin; children hold offsets
      armL.rotation.set(0, 0, -0.16);
      armR.rotation.set(0, 0, 0.16);
    },

    update(dt, time, s) {
      const speedRatio = clamp(s.speedRatio || 0, 0, 1);
      const grounded = Boolean(s.grounded);
      const vy = s.vy || 0;
      const defeated = Boolean(s.defeated);
      const dashing = Boolean(s.dashing);

      // timers
      stretch += (1 - stretch) * (1 - Math.exp(-12 * dt));
      dashT = Math.max(0, dashT - dt / 0.24);
      airT += ((grounded ? 0 : 1) - airT) * (1 - Math.exp(-11 * dt));
      if (flipT > 0) {
        flipT += dt;
        if (flipT >= 0.58) flipT = 0;
      }
      if (defeated) defeatT = Math.min(1, defeatT + dt * 3.4);
      else defeatT += (0 - defeatT) * (1 - Math.exp(-8 * dt));

      // eyes blink
      blinkNext -= dt;
      if (blinkNext <= 0) { blinkT = 0.13; blinkNext = 2.3 + Math.random() * 3.4; }
      blinkT = Math.max(0, blinkT - dt);
      const targetEye = blinkT > 0 ? 0.12 : 1;
      eyeOpen += (targetEye - eyeOpen) * (1 - Math.exp(-30 * dt));
      eyeGroup.scale.y = eyeOpen;

      // gait
      if (grounded) runPhase += dt * (8.2 + speedRatio * 10.5) * Math.max(speedRatio, 0.001);
      const step = Math.sin(runPhase);
      const cosStep = Math.cos(runPhase);
      const walk = grounded ? speedRatio : 0;

      let bob;
      let leanX;
      let leanZ;
      if (grounded) {
        bob = Math.abs(step) * 0.052 * walk + Math.sin(time * 2.15) * 0.016 * (1 - walk);
        leanX = 0.115 * walk;
        leanZ = step * 0.04 * walk;
      } else {
        bob = 0.015;
        leanX = -clamp(vy / 9, -1, 1) * 0.085;
        leanZ = 0;
      }
      leanX += dashT * 0.16;
      bob += Math.sin(time * 2.4 + 1.2) * 0.035 * airT;

      // forward flip on the second jump
      let flipAngle = 0;
      if (flipT > 0) {
        const p = clamp(flipT / 0.58, 0, 1);
        flipAngle = (1 - Math.pow(1 - p, 3)) * Math.PI * 2;
      }
      if (defeated) {
        const e = 1 - Math.pow(1 - defeatT, 3);
        visual.rotation.x = lerp(leanX, 0.1, e);
        visual.rotation.z = lerp(leanZ, 1.22, e);
        visual.position.y = -0.28 * e;
      } else {
        visual.rotation.x = leanX + flipAngle;
        visual.rotation.z = leanZ;
        visual.position.y = 0;
      }
      const inv = 1 / Math.sqrt(stretch);
      visual.scale.set(inv, stretch, inv * (1 + dashT * 0.24));

      // body bob & squash
      body.position.y = bob;
      body.scale.y = 1 + Math.sin(time * 2.15) * 0.008 * (1 - walk);

      // feet
      const leftZ = Math.sin(runPhase) * 0.23 * walk;
      const rightZ = Math.sin(runPhase + Math.PI) * 0.23 * walk;
      const leftLift = Math.max(0, cosStep) * 0.1 * walk;
      const rightLift = Math.max(0, -cosStep) * 0.1 * walk;
      footL.position.set(-0.185, lerp(0.115 + leftLift, 0.19, airT), lerp(0.02 + leftZ, -0.11, airT));
      footR.position.set(0.185, lerp(0.115 + rightLift, 0.155, airT), lerp(0.02 + rightZ, 0.08, airT));
      footL.rotation.x = lerp(leftLift * -2.2, 0.45, airT);
      footR.rotation.x = lerp(rightLift * -2.2, -0.25, airT);

      // arms
      const swingL = -step * 0.82 * walk;
      const swingR = step * 0.82 * walk;
      const idleSway = Math.sin(time * 2.15) * 0.035 * (1 - walk);
      const airArm = airT * (1 - defeated ? 1 : 0);
      armL.rotation.x = lerp(swingL + idleSway, -1.52 + Math.sin(time * 4.2) * 0.07, airArm) + dashT * 0.95;
      armR.rotation.x = lerp(swingR - idleSway, -1.3 - Math.sin(time * 4.2) * 0.07, airArm) + dashT * 0.95;
      armL.rotation.z = -0.16 - airT * 0.32;
      armR.rotation.z = 0.16 + airT * 0.32;

      // scarf
      const baseY = 1.43 + bob;
      updateRibbon(ribbonLong, time, Math.max(speedRatio, airT * 0.75), baseY);
      updateRibbon(ribbonShort, time + 0.6, Math.max(speedRatio, airT * 0.75), baseY - 0.01);

      // glow & thruster
      const pulse = 0.12 + 0.04 * Math.sin(time * 3.1) + dashT * 0.22 + (flipT > 0 ? 0.2 : 0);
      glow.material.opacity = pulse;
      glow.scale.setScalar(2.5 + dashT * 0.6 + (flipT > 0 ? 0.4 : 0));
      thrusterLight.intensity = 1.4 + dashT * 5.5 + (airT > 0.4 ? 1.2 : 0) + Math.sin(time * 5) * 0.25;
      thrusterCore.scale.y = 1 + dashT * 2.2 + airT * 0.8;
      M.cyan.emissiveIntensity = 0.95 + dashT * 1.8 + Math.sin(time * 4) * 0.12;

      // eyes dim when defeated
      M.eye.color.setHex(defeated ? 0x6d7d9a : 0x9df8ff);
      M.coral.color.setHex(0xff6a5c);
    },
  };
}
