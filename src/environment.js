// The floating sanctuary: sky, abyss, arena, pedestals, obelisks, and the gate.
import * as THREE from 'three';
import { makeGlowTexture, makeCloudTexture, makePlanetTexture, makeGroundTextures } from './art.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

function makeSky(env, scene) {
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 deep = vec3(0.014, 0.020, 0.070);
        vec3 mid = vec3(0.062, 0.058, 0.205);
        vec3 horiz = vec3(0.30, 0.16, 0.40);
        vec3 night = vec3(0.018, 0.024, 0.085);
        vec3 col = mix(deep, mid, smoothstep(-0.66, 0.0, h));
        col = mix(col, horiz, smoothstep(-0.14, 0.03, h));
        col = mix(col, night, smoothstep(0.03, 0.42, h));
        float warm = pow(max(dot(d, normalize(vec3(-0.42, 0.02, -0.90))), 0.0), 7.0);
        col += vec3(1.0, 0.34, 0.32) * warm * 0.34;
        float cool = pow(max(dot(d, normalize(vec3(0.42, 0.0, -0.90))), 0.0), 9.0);
        col += vec3(0.18, 0.48, 1.0) * cool * 0.14;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), skyMat);
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  scene.add(sky);

  // Stars scattered across the visible sky band
  const rnd = (() => { let s = 987654321; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  const count = 360;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [0xb8d6ff, 0xffffff, 0xffe2c4, 0xffc0d8, 0xa7f2ff, 0xd8c8ff];
  for (let i = 0; i < count; i++) {
    const az = rnd() * TAU;
    const el = -0.62 + rnd() * 1.2;
    const r = 170 + rnd() * 40;
    positions[i * 3] = Math.cos(el) * Math.cos(az) * r;
    positions[i * 3 + 1] = Math.sin(el) * r;
    positions[i * 3 + 2] = Math.cos(el) * Math.sin(az) * r;
    const c = new THREE.Color(palette[Math.floor(rnd() * palette.length)]);
    const dim = 0.45 + rnd() * 0.55;
    colors[i * 3] = c.r * dim; colors[i * 3 + 1] = c.g * dim; colors[i * 3 + 2] = c.b * dim;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 1.35, map: env.glowTex, transparent: true, opacity: 0.95, vertexColors: true,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false, toneMapped: false,
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  // Drifting nebula clouds
  const cloudDefs = [
    { x: -62, y: 22, z: -150, s: 120, c: 0x6d43ff, o: 0.19, seed: 11, drift: 4 },
    { x: 55, y: 14, z: -140, s: 110, c: 0x27b7ff, o: 0.13, seed: 23, drift: -3 },
    { x: -18, y: 8, z: -170, s: 130, c: 0xff5a8a, o: 0.12, seed: 37, drift: 2.4 },
    { x: 85, y: 36, z: -160, s: 100, c: 0xff9d66, o: 0.09, seed: 41, drift: -2 },
    { x: -105, y: 4, z: -130, s: 120, c: 0x2d7cff, o: 0.12, seed: 53, drift: 3 },
  ];
  env.clouds = [];
  for (const def of cloudDefs) {
    const mat = new THREE.SpriteMaterial({
      map: makeCloudTexture(def.seed), color: def.c, transparent: true, opacity: def.o,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(def.x, def.y, def.z);
    sprite.scale.set(def.s, def.s * 0.62, 1);
    scene.add(sprite);
    env.clouds.push({ sprite, baseX: def.x, drift: def.drift, phase: def.seed });
  }

  // Ringed giant, half-risen behind the sanctuary
  const planet = new THREE.Group();
  planet.position.set(-34, 24, -154);
  scene.add(planet);
  const planetMat = new THREE.MeshBasicMaterial({ map: makePlanetTexture(), fog: false, toneMapped: false });
  const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(22, 48, 32), planetMat);
  planetMesh.rotation.set(0.18, 0.45, 0.3);
  planet.add(planetMesh);

  const ringGroup = new THREE.Group();
  ringGroup.rotation.set(1.08, 0.22, 0.48);
  planet.add(ringGroup);
  const ringStrips = [
    { r0: 27, r1: 33, color: 0xffd9b8, opacity: 0.24 },
    { r0: 34, r1: 38, color: 0xf4b0e4, opacity: 0.34 },
    { r0: 39.5, r1: 41.5, color: 0xb9a4ff, opacity: 0.2 },
    { r0: 42.5, r1: 46, color: 0x86e5ff, opacity: 0.14 },
  ];
  for (const s of ringStrips) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(s.r0, s.r1, 100),
      new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: s.opacity, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false })
    );
    ringGroup.add(ring);
  }
  const planetHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: env.glowTex, color: 0x8b6cff, transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  }));
  planetHalo.position.set(-34, 24, -132);
  planetHalo.scale.set(116, 116, 1);
  scene.add(planetHalo);
  env.planet = planet;
  env.planetMesh = planetMesh;
}

function makeFloatingRocks(env, scene) {
  const rnd = (() => { let s = 24681357; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  const rockMats = [
    new THREE.MeshStandardMaterial({ color: 0x161a44, roughness: 0.9, metalness: 0.08, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x1d2452, roughness: 0.86, metalness: 0.1, flatShading: true }),
  ];
  const crystalMats = [
    new THREE.MeshStandardMaterial({ color: 0x5fe7f5, emissive: 0x27bfe0, emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.25, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xb4a0ff, emissive: 0x755cff, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.25, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xffb98a, emissive: 0xff7b5a, emissiveIntensity: 0.8, roughness: 0.32, metalness: 0.2, flatShading: true }),
  ];
  env.floaters = [];

  // Large scenic islets fading into the sky
  const isles = [
    { x: -27, y: 1.0, z: -37, r: 3.6, h: 6.2, rot: 0.4, crystal: 0 },
    { x: 26, y: 4.2, z: -45, r: 4.2, h: 7.0, rot: 1.8, crystal: 1 },
    { x: -45, y: 11, z: -74, r: 5.2, h: 8.6, rot: 2.4, crystal: 2 },
    { x: 43, y: 8, z: -66, r: 4.6, h: 7.4, rot: 0.9, crystal: 1 },
    { x: 15, y: 14, z: -80, r: 3.4, h: 5.6, rot: 3.3, crystal: 0 },
    { x: -12, y: 18, z: -92, r: 4.4, h: 6.8, rot: 1.2, crystal: 2 },
  ];
  const isleTopMat = new THREE.MeshStandardMaterial({ color: 0x1a5a68, roughness: 0.7, metalness: 0.2, emissive: 0x0d3d52, emissiveIntensity: 0.5 });
  for (const def of isles) {
    const g = new THREE.Group();
    g.position.set(def.x, def.y, def.z);
    const rockGeo = new THREE.CylinderGeometry(def.r, def.r * 0.16, def.h, 7, 2);
    rockGeo.translate(0, -def.h / 2, 0.05);
    const rock = new THREE.Mesh(rockGeo, rockMats[1]);
    g.add(rock);
    const top = new THREE.Mesh(new THREE.CircleGeometry(def.r * 0.88, 7), isleTopMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.02;
    g.add(top);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(def.r * 0.24, 0), crystalMats[def.crystal]);
    crystal.scale.set(0.9, 2.5, 0.9);
    crystal.position.y = def.r * 0.55;
    g.add(crystal);
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(def.r * 0.11, 0), crystalMats[def.crystal]);
    shard.position.set(def.r * 0.55, 0.5, def.r * 0.25);
    shard.scale.y = 1.6;
    g.add(shard);
    g.rotation.y = def.rot;
    scene.add(g);
    env.floaters.push({ obj: g, baseY: def.y, amp: 0.4, speed: 0.35 + rnd() * 0.2, phase: rnd() * TAU, spin: (rnd() - 0.5) * 0.02 });
  }

  // Small drifting stones around the arena rim
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TAU + rnd() * 0.35;
    const rad = 17.5 + rnd() * 6.5;
    const y = -2.8 + rnd() * 4.6;
    const size = 0.45 + rnd() * 0.75;
    const g = new THREE.Group();
    g.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), rockMats[i % 2]);
    rock.scale.set(1.1, 0.8 + rnd() * 0.4, 0.95);
    rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    g.add(rock);
    if (i % 3 === 0) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(size * 0.42, 0), crystalMats[i % 3]);
      c.scale.y = 1.8;
      c.position.y = size * 0.95;
      c.rotation.z = (rnd() - 0.5) * 0.5;
      g.add(c);
    }
    scene.add(g);
    env.floaters.push({ obj: g, baseY: y, amp: 0.35 + rnd() * 0.35, speed: 0.45 + rnd() * 0.3, phase: rnd() * TAU, spin: (rnd() - 0.5) * 0.06 });
  }
}

function makeArena(env, scene) {
  // ── Main disc ────────────────────────────────────────────────
  const { map, emissiveMap } = makeGroundTextures();
  env.groundTextures = { map, emissiveMap };
  const groundMat = new THREE.MeshStandardMaterial({
    map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.85,
    roughness: 0.64, metalness: 0.24,
  });
  const groundGeo = new THREE.CircleGeometry(14.25, 96);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = 0.036;
  scene.add(ground);
  env.groundMaterial = groundMat;

  const rimSideMat = new THREE.MeshStandardMaterial({ color: 0x0c1b35, roughness: 0.62, metalness: 0.42 });
  const darkTopMat = new THREE.MeshStandardMaterial({ color: 0x0a152c, roughness: 0.8, metalness: 0.2 });
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(14.25, 13.45, 1.0, 96, 1, false),
    [rimSideMat, darkTopMat, darkTopMat]
  );
  disc.position.y = -0.475;
  scene.add(disc);

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcb82, roughness: 0.28, metalness: 0.75, emissive: 0x6a3c10, emissiveIntensity: 0.35 });
  const glowCyanMat = new THREE.MeshStandardMaterial({ color: 0x7ef2ff, roughness: 0.25, metalness: 0.35, emissive: 0x2ebfe6, emissiveIntensity: 1.05 });
  const skirt = new THREE.Mesh(new THREE.TorusGeometry(14.31, 0.13, 8, 128), goldMat);
  skirt.rotation.x = Math.PI / 2;
  skirt.position.y = -0.13;
  scene.add(skirt);
  const skirt2 = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.075, 6, 120), new THREE.MeshStandardMaterial({ color: 0x30386f, roughness: 0.4, metalness: 0.6 }));
  skirt2.rotation.x = Math.PI / 2;
  skirt2.position.y = -0.86;
  scene.add(skirt2);
  const innerLine = new THREE.Mesh(new THREE.TorusGeometry(13.86, 0.035, 6, 120), glowCyanMat);
  innerLine.rotation.x = Math.PI / 2;
  innerLine.position.y = 0.06;
  scene.add(innerLine);

  // ── Rim crystal studs (instanced) ────────────────────────────
  const studPositions = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + 0.06;
    const x = Math.cos(a) * 14.02; const z = Math.sin(a) * 14.02;
    if (Math.abs(x) < 2.9 && z < -11.5) continue;
    studPositions.push({ x, z, a });
  }
  const studCrystalGeo = new THREE.OctahedronGeometry(0.125, 0);
  const studBaseGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.17, 6);
  const studCrystals = new THREE.InstancedMesh(studCrystalGeo, glowCyanMat, studPositions.length);
  const studBases = new THREE.InstancedMesh(studBaseGeo, goldMat, studPositions.length);
  const dummy = new THREE.Object3D();
  studPositions.forEach((p, i) => {
    dummy.position.set(p.x, 0.31, p.z);
    dummy.rotation.set(0, p.a, 0);
    dummy.scale.set(1, 1.7, 1);
    dummy.updateMatrix();
    studCrystals.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 0.11, p.z);
    dummy.rotation.set(0, p.a, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    studBases.setMatrixAt(i, dummy.matrix);
  });
  scene.add(studCrystals, studBases);

  // ── Floating island underside ────────────────────────────────
  const underMat = new THREE.MeshStandardMaterial({ color: 0x101638, roughness: 0.92, metalness: 0.14, flatShading: true });
  const underGeo = new THREE.CylinderGeometry(13.45, 4.3, 5.8, 14, 4, false);
  {
    const pos = underGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i);
      if (y < 2.8) {
        const ang = Math.atan2(z, x);
        const depth = (2.9 - y) / 5.8;
        const n = 1 + 0.11 * Math.sin(ang * 3 + y * 1.4) * depth + 0.07 * Math.cos(ang * 5 - y * 2.1) * depth;
        pos.setX(i, x * n); pos.setZ(i, z * n);
      }
    }
    underGeo.computeVertexNormals();
  }
  const under = new THREE.Mesh(underGeo, underMat);
  under.position.y = -3.84;
  scene.add(under);

  const pointGeo = new THREE.ConeGeometry(4.5, 5.6, 9, 2);
  pointGeo.rotateX(Math.PI);
  const point = new THREE.Mesh(pointGeo, new THREE.MeshStandardMaterial({ color: 0x0c112e, roughness: 0.95, metalness: 0.1, flatShading: true }));
  point.position.y = -8.9;
  scene.add(point);

  const underCrystalMats = [
    new THREE.MeshStandardMaterial({ color: 0x5fe7f5, emissive: 0x2dc4e8, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.25, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xa896ff, emissive: 0x7a62ff, emissiveIntensity: 0.8, roughness: 0.32, metalness: 0.25, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xff9f86, emissive: 0xff6758, emissiveIntensity: 0.8, roughness: 0.34, metalness: 0.2, flatShading: true }),
  ];
  const hangCrystals = [
    [-11.4, -1.7, 3.2, 0, 1.0], [-3.9, -2.0, -11.6, 1, 0.8], [8.6, -1.9, 7.2, 2, 0.75],
    [6.5, -3.0, -9.2, 0, 0.95], [-8.0, -3.5, -7.3, 1, 1.1], [2.4, -4.2, 6.0, 2, 0.8],
    [-5.2, -5.4, 2.2, 0, 0.85], [7.4, -5.2, -3.0, 1, 0.75], [0.5, -6.2, -1.6, 0, 0.9],
  ];
  env.underCrystals = [];
  hangCrystals.forEach(([x, y, z, mi, s], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), underCrystalMats[mi]);
    crystal.scale.set(0.85, 2.7 * s, 0.85);
    g.add(crystal);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 0.25, 6), underMat);
    cap.position.y = 0.72 * s + 0.08;
    g.add(cap);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: env.glowTex, color: underCrystalMats[mi].color, transparent: true, opacity: 0.28,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    glow.scale.set(3.0, 3.0, 1);
    g.add(glow);
    g.rotation.set(0.12 * Math.sin(i * 2.1), i * 0.8, 0.16 * Math.cos(i * 1.7));
    scene.add(g);
    env.underCrystals.push({ obj: g, baseY: y, phase: i * 1.3 });
  });

  // Ambient drifting motes
  const moteGeo = new THREE.BufferGeometry();
  const mCount = 110;
  const mPos = new Float32Array(mCount * 3);
  const rnd = (() => { let s = 42424242; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  for (let i = 0; i < mCount; i++) {
    const a = rnd() * TAU; const r = 3.5 + Math.sqrt(rnd()) * 14.5;
    mPos[i * 3] = Math.cos(a) * r; mPos[i * 3 + 1] = 0.4 + rnd() * 6.5; mPos[i * 3 + 2] = Math.sin(a) * r;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    size: 0.2, map: env.glowTex, color: 0x8be9ff, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  scene.add(motes);
  env.motes = motes;
}

function makePads(env, scene, padDefs) {
  env.pads = [];
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x0d1735, roughness: 0.72, metalness: 0.32, flatShading: true });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1c2a57, roughness: 0.56, metalness: 0.4, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcb82, roughness: 0.3, metalness: 0.72, emissive: 0x5d3812, emissiveIntensity: 0.35 });
  padDefs.forEach((p, i) => {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.name = `Pedestal-${p.id}`;
    const accent = new THREE.Color(p.accent);
    const accentMat = new THREE.MeshStandardMaterial({
      color: p.accent, emissive: p.accent, emissiveIntensity: 0.95, roughness: 0.28, metalness: 0.38, flatShading: true,
    });
    const basicMat = new THREE.MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0.74, side: THREE.DoubleSide, toneMapped: false });
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x173246, roughness: 0.5, metalness: 0.3, emissive: accent, emissiveIntensity: 0.1, flatShading: true,
    });

    const pillarH = p.top - 0.5;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.64, p.r * 0.82, pillarH, 6), baseMat);
    base.position.y = pillarH / 2;
    base.rotation.y = Math.PI / 6;
    g.add(base);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 0.86, 0.5, 6), [sideMat, topMat, baseMat]);
    body.position.y = p.top - 0.25;
    body.rotation.y = Math.PI / 6;
    g.add(body);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.99, 0.045, 6, 6), accentMat);
    trim.rotation.x = Math.PI / 2;
    trim.rotation.z = Math.PI / 6;
    trim.position.y = p.top - 0.08;
    g.add(trim);

    const innerRing = new THREE.Mesh(new THREE.RingGeometry(p.r * 0.24, p.r * 0.36, 6), basicMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = p.top + 0.026;
    g.add(innerRing);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.82, 0.055, 6, 6), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = Math.PI / 6;
    collar.position.y = 0.07;
    g.add(collar);

    const underRing = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.9, 0.035, 6, 6), accentMat);
    underRing.rotation.x = Math.PI / 2;
    underRing.position.y = p.top - 0.5;
    g.add(underRing);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: env.glowTex, color: p.accent, transparent: true, opacity: 0.17,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    glow.position.set(0, p.top + 0.1, 0);
    glow.scale.set(p.r * 2.3, p.r * 2.3, 1);
    g.add(glow);

    scene.add(g);
    env.pads.push({ ...p, group: g, accentMat, basicMat, glow });
  });
}

function makeObelisks(env, scene) {
  env.obelisks = [];
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1a2350, roughness: 0.5, metalness: 0.35, flatShading: true });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x121a3d, roughness: 0.62, metalness: 0.35, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcc82, roughness: 0.3, metalness: 0.72, emissive: 0x5a3712, emissiveIntensity: 0.35 });
  const accents = [0x78f0ff, 0xffd07a, 0x78f0ff, 0xff9a88];
  env.obelisks = [];
  env.obeliskDefs = [
    { x: 8.9, z: 8.9, color: accents[0] },
    { x: -8.9, z: 8.9, color: accents[3] },
    { x: -8.9, z: -8.9, color: accents[2] },
    { x: 8.9, z: -8.9, color: accents[1] },
  ];
  env.obeliskDefs.forEach((def, i) => {
    const g = new THREE.Group();
    g.position.set(def.x, 0, def.z);
    g.rotation.y = Math.atan2(-def.x, -def.z) + 0.35 * Math.sin(i * 3.3);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.92, 0.34, 6), baseMat);
    plinth.position.y = 0.17;
    g.add(plinth);
    const step = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.12, 6), goldMat);
    step.position.y = 0.38;
    g.add(step);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.48, 2.72, 4), stoneMat);
    shaft.position.y = 0.44 + 1.36;
    shaft.rotation.y = Math.PI / 4;
    g.add(shaft);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.41, 0.13, 4), goldMat);
    collar.position.y = 2.9;
    collar.rotation.y = Math.PI / 4;
    g.add(collar);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.32, 0.12, 4), goldMat);
    cap.position.y = 3.2;
    cap.rotation.y = Math.PI / 4;
    g.add(cap);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: def.color, emissive: def.color, emissiveIntensity: 1.05, roughness: 0.22, metalness: 0.35, flatShading: true,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.27, 0), crystalMat);
    crystal.scale.set(0.9, 1.75, 0.9);
    crystal.position.y = 3.72;
    g.add(crystal);
    const tinyA = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), crystalMat);
    tinyA.position.set(0.48, 2.45, 0.2);
    g.add(tinyA);
    const tinyB = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), crystalMat);
    tinyB.position.set(-0.4, 3.3, -0.18);
    g.add(tinyB);

    // glowing front rune (camera-facing side)
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.46, 0.035), crystalMat);
    rune.position.set(0, 1.75, 0.37);
    g.add(rune);
    const rune2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.035), crystalMat);
    rune2.position.set(0, 1.92, 0.385);
    g.add(rune2);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: env.glowTex, color: def.color, transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    glow.position.y = 3.75;
    glow.scale.set(2.8, 2.8, 1);
    g.add(glow);

    scene.add(g);
    env.obelisks.push({ group: g, crystal, crystalMat, glow, baseY: 3.72, phase: i * 1.7 });
  });
}

function makeGate(env, scene, gatePos) {
  const g = new THREE.Group();
  g.position.set(gatePos.x, 0, gatePos.z);
  scene.add(g);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1d3155, roughness: 0.56, metalness: 0.4 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x111c3c, roughness: 0.7, metalness: 0.3 });
  const gateMetal = new THREE.MeshStandardMaterial({ color: 0x3a355f, roughness: 0.3, metalness: 0.72, emissive: 0x2a1c3f, emissiveIntensity: 0.4 });
  const gateGold = new THREE.MeshStandardMaterial({ color: 0x6b5d86, roughness: 0.32, metalness: 0.76, emissive: 0x221a32, emissiveIntensity: 0.3 });
  const gateRuneMat = new THREE.MeshStandardMaterial({ color: 0x8e86b0, roughness: 0.3, metalness: 0.5, emissive: 0x3b355e, emissiveIntensity: 0.5, flatShading: true });
  const gateCrystalMat = new THREE.MeshStandardMaterial({ color: 0x8e86b0, roughness: 0.24, metalness: 0.35, emissive: 0x4a4270, emissiveIntensity: 0.5, flatShading: true });

  // Raised dais
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.72, 0.08, 48), stoneDark);
  step1.position.y = 0.04;
  g.add(step1);
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 3.12, 0.16, 48), stoneMat);
  step2.position.y = 0.08;
  g.add(step2);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(2.74, 0.05, 6, 72), gateGold);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.17;
  g.add(trim);
  const daisGlow = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.035, 6, 80), gateRuneMat);
  daisGlow.rotation.x = Math.PI / 2;
  daisGlow.position.y = 0.085;
  g.add(daisGlow);

  // The great ring
  const ringGroup = new THREE.Group();
  ringGroup.position.y = 2.68;
  g.add(ringGroup);
  const ringMain = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.26, 16, 72), gateMetal);
  ringGroup.add(ringMain);
  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.065, 8, 72), gateGold);
  ringGroup.add(ringOuter);
  const ringKeel = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.055, 8, 64), gateGold);
  ringGroup.add(ringKeel);
  const runeGeo = new THREE.OctahedronGeometry(0.115, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rune = new THREE.Mesh(runeGeo, gateRuneMat);
    rune.position.set(Math.cos(a) * 2.08, Math.sin(a) * 2.08, 0.25);
    rune.rotation.z = a;
    ringGroup.add(rune);
    const runeB = new THREE.Mesh(runeGeo, gateRuneMat);
    runeB.position.set(Math.cos(a + 0.26) * 2.42, Math.sin(a + 0.26) * 2.42, 0.02);
    runeB.scale.setScalar(0.72);
    runeB.rotation.z = a + Math.PI / 4;
    ringGroup.add(runeB);
  }

  // Locked veil + swirling portal
  const lockedMat = new THREE.MeshStandardMaterial({
    color: 0x15132f, roughness: 0.55, metalness: 0.5, emissive: 0x2b225a, emissiveIntensity: 0.55,
    transparent: true, opacity: 0.9, side: THREE.DoubleSide,
  });
  const lockedDisc = new THREE.Mesh(new THREE.CircleGeometry(1.78, 56), lockedMat);
  lockedDisc.position.set(0, 2.68, 0.012);
  g.add(lockedDisc);

  const swirlMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uOpen;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);
        float sw = sin(a * 3.0 + r * 7.0 - uTime * 2.3) * 0.5 + 0.5;
        float sw2 = sin(a * 5.0 - r * 11.0 + uTime * 1.4) * 0.5 + 0.5;
        float rings = sin(r * 21.0 - uTime * 4.0) * 0.5 + 0.5;
        vec3 c1 = vec3(0.32, 0.9, 1.0);
        vec3 c2 = vec3(0.64, 0.48, 1.0);
        vec3 c3 = vec3(1.0, 0.72, 0.42);
        vec3 col = mix(c1, c2, sw);
        col = mix(col, c3, smoothstep(0.55, 0.95, sw2) * 0.5);
        col += rings * 0.14;
        float spiral = pow(max(0.0, sin(a * 4.0 + r * 13.0 - uTime * 2.8)), 4.0);
        col += spiral * 0.5;
        float edge = smoothstep(1.0, 0.8, r);
        float core = smoothstep(0.0, 0.55, r);
        float alpha = edge * uOpen * (0.5 + 0.36 * sw * core + 0.26 * spiral);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }`,
  });
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.77, 56), swirlMat);
  swirl.position.set(0, 2.68, 0.03);
  swirl.visible = false;
  g.add(swirl);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: env.glowTex, color: 0x76efff, transparent: true, opacity: 0.045,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  halo.position.set(0, 2.68, 0.1);
  halo.scale.set(8.8, 8.8, 1);
  g.add(halo);

  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float fade = pow(1.0 - vUv.y, 1.65);
        float streak = 0.74 + 0.26 * sin(vUv.x * 39.0 + uTime * 2.2 + vUv.y * 18.0);
        vec3 col = mix(vec3(0.36, 0.9, 1.0), vec3(1.0, 0.83, 0.58), smoothstep(0.12, 0.62, vUv.y));
        gl_FragColor = vec4(col, fade * streak * uOpacity);
      }`,
  });
  const beamHeight = 34;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.12, beamHeight, 28, 1, true), beamMat);
  beam.position.set(0, 2.68 + beamHeight / 2, 0);
  beam.visible = false;
  g.add(beam);

  // Pylons on either side
  const pylonGlowMats = [];
  const pylonXs = [-2.68, 2.68];
  pylonXs.forEach((px) => {
    const p = new THREE.Group();
    p.position.set(px, 0, -0.16);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.78, 0.36, 6), stoneDark);
    base.position.y = 0.18;
    p.add(base);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.14, 6), gateGold);
    plinth.position.y = 0.43;
    p.add(plinth);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 2.5, 4), gateMetal);
    shaft.position.y = 0.5 + 1.25;
    shaft.rotation.y = Math.PI / 4;
    p.add(shaft);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.35, 0.12, 4), gateGold);
    collar.position.y = 2.94;
    collar.rotation.y = Math.PI / 4;
    p.add(collar);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.31, 0), gateCrystalMat);
    crystal.scale.set(0.9, 1.6, 0.9);
    crystal.position.y = 3.48;
    p.add(crystal);
    const pGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: env.glowTex, color: 0x7defff, transparent: true, opacity: 0.06,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    pGlow.position.set(0, 3.46, 0.1);
    pGlow.scale.set(2.6, 2.6, 1);
    p.add(pGlow);
    pylonGlowMats.push(pGlow.material);
    g.add(p);
  });

  const gateLight = new THREE.PointLight(0x66e8ff, 0, 18, 1.8);
  gateLight.position.set(0, 2.8, 1.6);
  g.add(gateLight);

  env.gate = {
    group: g, x: gatePos.x, z: gatePos.z,
    open: false, amount: 0, ringGroup, swirl, swirlMat, lockedDisc, lockedMat, beam, beamMat, halo,
    gateMetal, gateGold, gateRuneMat, gateCrystalMat, gateLight, pylonGlowMats,
    pylonColliders: pylonXs.map((px) => ({ x: gatePos.x + px, z: gatePos.z - 0.16, r: 0.56 })),
    ringY: 2.68,
    colors: {
      metalClosed: new THREE.Color(0x3a355f), metalOpen: new THREE.Color(0x8ff2ff),
      metalEmClosed: new THREE.Color(0x2a1c3f), metalEmOpen: new THREE.Color(0x1fcdeb),
      goldClosed: new THREE.Color(0x6b5d86), goldOpen: new THREE.Color(0xffd37a),
      goldEmClosed: new THREE.Color(0x221a32), goldEmOpen: new THREE.Color(0xffa53d),
      runeClosed: new THREE.Color(0x8e86b0), runeOpen: new THREE.Color(0xbdf9ff),
      runeEmClosed: new THREE.Color(0x3b355e), runeEmOpen: new THREE.Color(0x55e8ff),
      crystalClosed: new THREE.Color(0x8e86b0), crystalOpen: new THREE.Color(0x9df7ff),
      crystalEmClosed: new THREE.Color(0x4a4270), crystalEmOpen: new THREE.Color(0x37d8ff),
    },
  };
}

function applyGateVisual(env, a, time) {
  const gate = env.gate;
  const c = gate.colors;
  gate.gateMetal.color.lerpColors(c.metalClosed, c.metalOpen, a);
  gate.gateMetal.emissive.lerpColors(c.metalEmClosed, c.metalEmOpen, a);
  gate.gateMetal.emissiveIntensity = 0.4 + a * (1.35 + 0.25 * Math.sin(time * 3.1));
  gate.gateGold.color.lerpColors(c.goldClosed, c.goldOpen, a);
  gate.gateGold.emissive.lerpColors(c.goldEmClosed, c.goldEmOpen, a);
  gate.gateGold.emissiveIntensity = 0.3 + a * (1.5 + 0.3 * Math.sin(time * 2.6 + 0.8));
  gate.gateRuneMat.color.lerpColors(c.runeClosed, c.runeOpen, a);
  gate.gateRuneMat.emissive.lerpColors(c.runeEmClosed, c.runeEmOpen, a);
  gate.gateRuneMat.emissiveIntensity = 0.5 + a * (2.0 + 0.45 * Math.sin(time * 4.0));
  gate.gateCrystalMat.color.lerpColors(c.crystalClosed, c.crystalOpen, a);
  gate.gateCrystalMat.emissive.lerpColors(c.crystalEmClosed, c.crystalEmOpen, a);
  gate.gateCrystalMat.emissiveIntensity = 0.5 + a * (2.3 + 0.5 * Math.sin(time * 3.6 + 1.4));

  gate.lockedMat.opacity = 0.9 * (1 - a);
  gate.lockedDisc.visible = a < 0.992;
  gate.swirl.visible = a > 0.004;
  gate.swirlMat.uniforms.uTime.value = time;
  gate.swirlMat.uniforms.uOpen.value = a;

  gate.beam.visible = a > 0.008;
  gate.beamMat.uniforms.uOpacity.value = 0.78 * a;
  gate.beamMat.uniforms.uTime.value = time;
  gate.beam.rotation.y = time * 0.12;

  gate.halo.material.opacity = 0.04 + a * (0.28 + 0.04 * Math.sin(time * 3.0));
  gate.halo.scale.setScalar(8.8 + a * 1.2 + Math.sin(time * 2.2) * 0.2);
  gate.gateLight.intensity = a * (6.8 + 1.2 * Math.sin(time * 3.3));
  for (const m of gate.pylonGlowMats) m.opacity = 0.055 + a * (0.4 + 0.06 * Math.sin(time * 3.0));
}

export function createEnvironment(scene, padDefs, gatePos) {
  scene.fog = new THREE.Fog(0x1b1848, 44, 160);
  const env = { glowTex: makeGlowTexture() };

  // Lighting: cool sky bounce, warm key, blue rim, low violet fill.
  scene.add(new THREE.HemisphereLight(0x9bd8ff, 0x2a1a56, 1.35));
  const key = new THREE.DirectionalLight(0xffefd2, 2.65);
  key.position.set(8, 17, 10);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x74a8ff, 1.25);
  rim.position.set(-10, 8, -12);
  scene.add(rim);
  scene.add(new THREE.AmbientLight(0x4b3d9a, 0.4));

  makeSky(env, scene);
  makeFloatingRocks(env, scene);
  makeArena(env, scene);
  makePads(env, scene, padDefs);
  makeObelisks(env, scene);
  makeGate(env, scene, gatePos);

  env.update = (dt, time) => {
    // clouds
    for (const c of env.clouds) {
      c.sprite.position.x = c.baseX + Math.sin(time * 0.032 + c.phase) * c.drift * 2.4;
    }
    // planet
    env.planetMesh.rotation.y += dt * 0.006;
    // floating islets & stones
    for (const f of env.floaters) {
      f.obj.position.y = f.baseY + Math.sin(time * f.speed + f.phase) * f.amp;
      f.obj.rotation.y += f.spin * dt;
    }
    // hanging crystals
    for (const c of env.underCrystals) {
      c.obj.position.y = c.baseY + Math.sin(time * 0.7 + c.phase) * 0.14;
      c.obj.rotation.y += dt * 0.1;
    }
    // ambient motes
    env.motes.rotation.y = time * 0.02;
    env.motes.position.y = Math.sin(time * 0.3) * 0.22;

    // pad accents
    env.pads.forEach((p, i) => {
      const pulse = 0.84 + 0.24 * Math.sin(time * 2.2 + i * 1.4);
      p.accentMat.emissiveIntensity = pulse;
      p.basicMat.opacity = 0.58 + 0.2 * Math.sin(time * 2.2 + i * 1.4);
      p.glow.material.opacity = 0.14 + 0.045 * Math.sin(time * 2.2 + i * 1.4);
    });

    // obelisks
    env.obelisks.forEach((o, i) => {
      o.crystal.position.y = o.baseY + Math.sin(time * 1.25 + o.phase) * 0.09;
      o.crystal.rotation.y += dt * 0.7;
      o.glow.material.opacity = 0.28 + 0.1 * Math.sin(time * 2.0 + i * 1.5);
      o.crystalMat.emissiveIntensity = 0.95 + 0.22 * Math.sin(time * 2.4 + i);
    });

    // gate
    const gate = env.gate;
    const target = gate.open ? 1 : 0;
    if (dt > 0) {
      const speed = gate.open ? 1.55 : 5.0;
      gate.amount += (target - gate.amount) * (1 - Math.exp(-speed * dt));
      if (gate.open && gate.amount > 0.996) gate.amount = 1;
      if (!gate.open && gate.amount < 0.004) gate.amount = 0;
    }
    const a = gate.amount;
    gate.ringGroup.position.y = gate.ringY + Math.sin(time * 1.1) * 0.04 + a * 0.07;
    gate.ringGroup.rotation.z = (gate.ringGroup.rotation.z + dt * (0.08 + a * 1.45)) % TAU;
    gate.ringGroup.rotation.x = Math.sin(time * 0.7) * 0.022;
    gate.ringGroup.rotation.y = Math.cos(time * 0.55) * 0.022;
    applyGateVisual(env, a, time);
  };

  env.resetGate = () => {
    const gate = env.gate;
    gate.open = false;
    gate.amount = 0;
    gate.ringGroup.rotation.set(0, 0, 0);
    gate.ringGroup.position.y = gate.ringY;
    applyGateVisual(env, 0, 0);
    gate.beam.visible = false;
    gate.swirl.visible = false;
    gate.lockedDisc.visible = true;
  };

  env.openGate = () => { env.gate.open = true; };

  env.resetGate();
  return env;
}
