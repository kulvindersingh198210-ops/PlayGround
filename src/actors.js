// Collectible prisms & the restless wardens that guard them.
import * as THREE from 'three';

const TAU = Math.PI * 2;

export const SHARD_PALETTE = [
  { base: 0x7ff4ff, emissive: 0x28c8f0, bright: 0xe9fdff, css: '#7ff4ff' },
  { base: 0xffd27a, emissive: 0xff9b3d, bright: 0xfff5dc, css: '#ffd27a' },
  { base: 0xb7a2ff, emissive: 0x7c5dff, bright: 0xf1ebff, css: '#b7a2ff' },
  { base: 0xff9a88, emissive: 0xff5763, bright: 0xffe9e2, css: '#ff9a88' },
];

export const WARDEN_DEFS = [
  { type: 'orbit', cx: 0, cz: -0.9, radius: 5.0, speed: 0.42, dir: 1, phase: 0.3, name: 'Halcyon' },
  { type: 'line', ax: -10.4, az: 3.35, bx: -3.3, bz: 3.35, speed: 2.6, phase: 0.9, name: 'Vesper' },
  { type: 'line', ax: 10.9, az: 3.6, bx: 10.9, bz: -5.4, speed: 2.8, phase: 2.2, name: 'Morrow' },
  { type: 'orbit', cx: 0, cz: -6.75, radius: 2.05, speed: 1.02, dir: 1, phase: 1.25, name: 'Umbra' },
];

export function createShards(scene, glowTex, shardDefs) {
  const outerGeo = new THREE.OctahedronGeometry(0.34, 0);
  const innerGeo = new THREE.OctahedronGeometry(0.165, 0);
  const ringGeo = new THREE.TorusGeometry(0.54, 0.022, 6, 30);
  const ring2Geo = new THREE.TorusGeometry(0.42, 0.018, 6, 26);
  const beamGeo = new THREE.CylinderGeometry(0.035, 0.13, 2.9, 8, 1, true);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd48c, roughness: 0.24, metalness: 0.7, emissive: 0x7a4a16, emissiveIntensity: 0.6, flatShading: true });

  const mats = SHARD_PALETTE.map((p) => ({
    outer: new THREE.MeshStandardMaterial({
      color: p.base, emissive: p.emissive, emissiveIntensity: 0.9, metalness: 0.28, roughness: 0.16, flatShading: true,
    }),
    inner: new THREE.MeshBasicMaterial({ color: p.bright, toneMapped: false }),
    ring: new THREE.MeshStandardMaterial({
      color: p.base, emissive: p.emissive, emissiveIntensity: 1.0, metalness: 0.4, roughness: 0.25, flatShading: true,
    }),
    halo: new THREE.SpriteMaterial({
      map: glowTex, color: p.base, transparent: true, opacity: 0.56,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }),
    beam: new THREE.MeshBasicMaterial({
      color: p.base, transparent: true, opacity: 0.13, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }),
  }));

  return shardDefs.map((def, index) => {
    const paletteIndex = (def.accent ?? index) % SHARD_PALETTE.length;
    const m = mats[paletteIndex];
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);
    group.name = `Prism-${index + 1}`;

    const pivot = new THREE.Group();
    group.add(pivot);

    const outer = new THREE.Mesh(outerGeo, m.outer);
    outer.scale.set(0.86, 1.58, 0.86);
    pivot.add(outer);
    const inner = new THREE.Mesh(innerGeo, m.inner);
    inner.scale.set(0.8, 1.62, 0.8);
    pivot.add(inner);

    const ringA = new THREE.Mesh(ringGeo, goldMat);
    ringA.rotation.x = 1.16;
    group.add(ringA);
    const ringB = new THREE.Mesh(ring2Geo, m.ring);
    ringB.rotation.x = -0.86;
    ringB.rotation.y = 0.5;
    group.add(ringB);

    const halo = new THREE.Sprite(m.halo.clone());
    halo.scale.set(2.35, 2.35, 1);
    group.add(halo);
    const beam = new THREE.Mesh(beamGeo, m.beam);
    beam.position.y = 0.82;
    group.add(beam);

    scene.add(group);
    return {
      def, index, group, pivot, ringA, ringB, halo, beam,
      baseY: def.y, collected: false, palette: SHARD_PALETTE[paletteIndex],
    };
  });
}

export function createWardens(scene, glowTex, defs) {
  const coreGeo = new THREE.IcosahedronGeometry(0.42, 1);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x1b1238, roughness: 0.38, metalness: 0.58, emissive: 0x461329, emissiveIntensity: 0.55, flatShading: true,
  });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x2a2050, roughness: 0.34, metalness: 0.62, flatShading: true });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xffc37a, roughness: 0.3, metalness: 0.65, emissive: 0x6a3810, emissiveIntensity: 0.45, flatShading: true });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff6a5e, toneMapped: false });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false });
  const ringMatA = new THREE.MeshStandardMaterial({ color: 0xff7d68, roughness: 0.28, metalness: 0.5, emissive: 0xff3a44, emissiveIntensity: 0.95, flatShading: true });
  const ringMatB = new THREE.MeshStandardMaterial({ color: 0xffc37a, roughness: 0.3, metalness: 0.56, emissive: 0xff6d3c, emissiveIntensity: 0.6, flatShading: true });
  const warningGeo = new THREE.RingGeometry(0.8, 0.95, 44);
  warningGeo.rotateX(-Math.PI / 2);
  const eyeRingGeo = new THREE.TorusGeometry(0.2, 0.055, 8, 22);
  const orbitGeoA = new THREE.TorusGeometry(0.64, 0.036, 6, 34);
  const orbitGeoB = new THREE.TorusGeometry(0.83, 0.03, 6, 34);
  const hornGeo = new THREE.ConeGeometry(0.13, 0.46, 5);
  const eyeGeo = new THREE.SphereGeometry(0.13, 16, 12);
  const pupilGeo = new THREE.SphereGeometry(0.056, 12, 10);
  const finGeo = new THREE.ConeGeometry(0.14, 0.44, 4);

  return defs.map((def, index) => {
    const root = new THREE.Group();
    root.name = `Warden-${def.name}`;

    const warningMat = new THREE.MeshBasicMaterial({
      color: 0xff5d58, transparent: true, opacity: 0.58, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const warning = new THREE.Mesh(warningGeo, warningMat);
    warning.position.y = 0.055;
    root.add(warning);

    const body = new THREE.Group();
    body.position.y = 1.03;
    root.add(body);

    const core = new THREE.Mesh(coreGeo, coreMat);
    core.scale.set(1, 0.95, 1);
    body.add(core);

    const topFin = new THREE.Mesh(finGeo, brassMat);
    topFin.position.set(0, 0.46, -0.02);
    topFin.rotation.y = Math.PI / 4;
    body.add(topFin);
    const hornL = new THREE.Mesh(hornGeo, armorMat);
    hornL.position.set(-0.38, 0.3, 0);
    hornL.rotation.z = 1.0;
    body.add(hornL);
    const hornR = new THREE.Mesh(hornGeo, armorMat);
    hornR.position.set(0.38, 0.3, 0);
    hornR.rotation.z = -1.0;
    body.add(hornR);

    // Single watchful eye facing local +Z
    const eyeRing = new THREE.Mesh(eyeRingGeo, brassMat);
    eyeRing.position.set(0, 0.02, 0.35);
    body.add(eyeRing);
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(0, 0.02, 0.37);
    eye.scale.z = 0.62;
    body.add(eye);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0.02, 0.44);
    pupil.scale.z = 0.55;
    body.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.08), brassMat);
    brow.position.set(0, 0.225, 0.365);
    brow.rotation.z = -0.39;
    body.add(brow);

    const ringA = new THREE.Mesh(orbitGeoA, ringMatA);
    ringA.rotation.x = 1.16;
    body.add(ringA);
    const ringB = new THREE.Mesh(orbitGeoB, ringMatB);
    ringB.rotation.x = 0.55;
    ringB.rotation.y = 0.4;
    body.add(ringB);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xff5f52, transparent: true, opacity: 0.27,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    glow.scale.set(2.5, 2.5, 1);
    glow.position.z = 0.05;
    body.add(glow);

    scene.add(root);
    return {
      def, index, root, body, ringA, ringB, warning, warningMat, glow,
      x: def.cx ?? def.ax ?? 0, z: def.cz ?? def.az ?? 0, dirX: 0, dirZ: 1,
      pulse: 0, baseY: 1.03,
    };
  });
}

export function positionWardens(wardens, time) {
  for (const w of wardens) {
    const def = w.def;
    if (def.type === 'orbit') {
      const a = def.phase + time * def.speed * def.dir;
      w.x = def.cx + Math.cos(a) * def.radius;
      w.z = def.cz + Math.sin(a) * def.radius;
      w.dirX = -Math.sin(a) * def.dir;
      w.dirZ = Math.cos(a) * def.dir;
    } else {
      const vx = def.bx - def.ax; const vz = def.bz - def.az;
      const len = Math.hypot(vx, vz) || 1;
      const u = ((time * def.speed + def.phase) / len) % 2;
      const tri = u < 1 ? u : 2 - u;
      const sign = u < 1 ? 1 : -1;
      w.x = def.ax + vx * tri;
      w.z = def.az + vz * tri;
      w.dirX = (vx / len) * sign;
      w.dirZ = (vz / len) * sign;
    }
    w.root.position.set(w.x, 0, w.z);
    w.root.rotation.y = Math.atan2(w.dirX, w.dirZ);
  }
}

export function updateWardens(wardens, dt, time) {
  positionWardens(wardens, time);
  for (const w of wardens) {
    const i = w.index;
    w.body.position.y = w.baseY + Math.sin(time * 2.25 + i * 1.7) * 0.075;
    w.body.rotation.z = Math.sin(time * 1.5 + i * 1.1) * 0.07;
    w.body.rotation.x = Math.cos(time * 1.2 + i * 0.6) * 0.045;
    w.ringA.rotation.x = 1.16 + Math.sin(time * 0.95 + i) * 0.28;
    w.ringA.rotation.y = time * (1.25 + (i % 2) * 0.3);
    w.ringA.rotation.z = time * 1.1 + i;
    w.ringB.rotation.x = 0.55 + Math.cos(time * 0.8 + i * 1.3) * 0.3;
    w.ringB.rotation.y = -time * 1.35 + i;
    w.ringB.rotation.z = time * 0.8;
    w.pulse = Math.max(0, w.pulse - dt * 3.4);
    const sc = 1 + w.pulse * 0.36;
    w.body.scale.setScalar(sc);
    w.glow.material.opacity = 0.25 + 0.065 * Math.sin(time * 3.0 + i * 1.4) + w.pulse * 0.5;
    const ws = 1 + 0.08 * Math.sin(time * 3.2 + i) + w.pulse * 0.26;
    w.warning.scale.setScalar(ws);
    w.warningMat.opacity = 0.48 + 0.16 * Math.sin(time * 3.2 + i) + w.pulse * 0.25;
  }
}

export function updateShards(shards, time) {
  for (const s of shards) {
    if (s.collected) continue;
    s.group.position.y = s.baseY + Math.sin(time * 2.05 + s.index * 1.35) * 0.12;
    s.pivot.rotation.y = time * 1.25 + s.index * 0.7;
    s.pivot.rotation.z = Math.sin(time * 1.1 + s.index) * 0.14;
    s.ringA.rotation.z = time * 1.6 + s.index * 0.9;
    s.ringA.rotation.y = time * 0.7;
    s.ringA.rotation.x = 1.16 + Math.sin(time * 0.9 + s.index) * 0.22;
    s.ringB.rotation.z = -time * 1.9 + s.index;
    s.ringB.rotation.y = 0.5 + Math.sin(time * 0.8 + s.index * 1.4) * 0.35;
    s.halo.material.opacity = 0.5 + 0.09 * Math.sin(time * 2.6 + s.index);
  }
}
