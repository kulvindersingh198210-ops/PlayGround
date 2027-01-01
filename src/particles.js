// Additive GPU point particles + expanding ground rings.
import * as THREE from 'three';

function rgb(hex) {
  if (typeof hex === 'string') hex = parseInt(hex.replace('#', ''), 16);
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

export class ParticleField {
  constructor(scene, max = 380) {
    this.max = max;
    this.cursor = 0;
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    this.alphas = new Float32Array(max);
    this.data = Array.from({ length: max }, () => ({
      vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 0.3, alpha: 1,
      gravity: 0, drag: 1, r: 1, g: 1, b: 1,
    }));

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geometry = geo;

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: { uScale: { value: 900 } },
      vertexShader: /* glsl */`
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying vec4 vColor;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
          vColor = vec4(aColor, aAlpha);
        }`,
      fragmentShader: /* glsl */`
        varying vec4 vColor;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.04, d);
          a = pow(a, 1.55);
          gl_FragColor = vec4(vColor.rgb, vColor.a * a);
        }`,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    scene.add(this.points);
  }

  setViewport(heightPx, fovDeg) {
    this.material.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
  }

  spawn(x, y, z, vx, vy, vz, color, size, life, opts = {}) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const d = this.data[i];
    d.vx = vx; d.vy = vy; d.vz = vz;
    d.life = life; d.maxLife = life;
    d.size = size; d.alpha = opts.alpha ?? 1;
    d.gravity = opts.gravity ?? 5; d.drag = opts.drag ?? 1.6;
    [d.r, d.g, d.b] = rgb(color);
    this.positions[i * 3] = x; this.positions[i * 3 + 1] = y; this.positions[i * 3 + 2] = z;
    this.sizes[i] = size; this.alphas[i] = 0;
    return i;
  }

  burst(x, y, z, opts = {}) {
    const {
      count = 18, colors = [0x7ff4ff, 0xffffff], speed = 4, life = 0.75, size = 0.36,
      gravity = 5, up = 1.2, spread = 0.12, drag = 1.7, alpha = 1,
    } = opts;
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const elev = Math.random() * 1.4 - 0.35;
      const sp = speed * (0.35 + Math.random() * 0.85);
      const vx = Math.cos(a) * Math.cos(elev) * sp;
      const vz = Math.sin(a) * Math.cos(elev) * sp;
      const vy = (Math.sin(elev) * sp + up) * (0.7 + Math.random() * 0.6);
      const col = colors[Math.floor(Math.random() * colors.length)];
      this.spawn(
        x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread,
        vx, vy, vz, col, size * (0.6 + Math.random() * 0.9), life * (0.65 + Math.random() * 0.65),
        { gravity, drag, alpha }
      );
    }
  }

  update(dt) {
    const { positions, colors, sizes, alphas, data } = this;
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const d = data[i];
      if (d.life <= 0) continue;
      any = true;
      d.life -= dt;
      const i3 = i * 3;
      if (d.life <= 0) {
        alphas[i] = 0; sizes[i] = 0; positions[i3 + 1] = -999;
        continue;
      }
      const damp = Math.exp(-d.drag * dt);
      d.vx *= damp; d.vz *= damp; d.vy -= d.gravity * dt;
      positions[i3] += d.vx * dt; positions[i3 + 1] += d.vy * dt; positions[i3 + 2] += d.vz * dt;
      const fade = Math.min(1, d.life / (d.maxLife * 0.38));
      const age = 1 - d.life / d.maxLife;
      alphas[i] = d.alpha * fade * (1 - age * 0.35);
      sizes[i] = d.size * (0.55 + 0.45 * Math.min(1, age * 6));
      colors[i3] = d.r; colors[i3 + 1] = d.g; colors[i3 + 2] = d.b;
    }
    if (any) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.aColor.needsUpdate = true;
      this.geometry.attributes.aSize.needsUpdate = true;
      this.geometry.attributes.aAlpha.needsUpdate = true;
    }
  }

  clear() {
    for (let i = 0; i < this.max; i++) {
      this.data[i].life = 0; this.alphas[i] = 0; this.sizes[i] = 0; this.positions[i * 3 + 1] = -999;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }
}

export class Shockwaves {
  constructor(scene, count = 12) {
    this.pool = [];
    const geo = new THREE.RingGeometry(0.82, 1.0, 56);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x7ff4ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      this.pool.push({ mesh, mat, active: false, t: 0, dur: 0.5, r0: 0.4, r1: 2.2, alpha: 0.9 });
    }
  }

  spawn({ x, y, z, color = 0x7ff4ff, r0 = 0.35, r1 = 2.4, duration = 0.5, opacity = 0.9 }) {
    let slot = this.pool.find((p) => !p.active) || this.pool[0];
    slot.active = true; slot.t = 0; slot.dur = duration; slot.r0 = r0; slot.r1 = r1; slot.alpha = opacity;
    slot.mesh.position.set(x, y + 0.045, z);
    slot.mesh.visible = true;
    slot.mat.color.setHex(color);
    slot.mat.opacity = opacity;
    slot.mesh.scale.setScalar(r0);
    return slot;
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.t += dt;
      const f = Math.min(1, p.t / p.dur);
      const e = 1 - Math.pow(1 - f, 3);
      const r = p.r0 + (p.r1 - p.r0) * e;
      p.mesh.scale.setScalar(r);
      p.mat.opacity = p.alpha * Math.pow(1 - f, 1.6);
      if (f >= 1) { p.active = false; p.mesh.visible = false; }
    }
  }

  clear() {
    for (const p of this.pool) { p.active = false; p.mesh.visible = false; }
  }
}
