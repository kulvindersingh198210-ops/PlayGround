// World assembly + all gameplay layout constants.
import { createEnvironment } from './environment.js';
import { createShards, createWardens, positionWardens, updateShards, updateWardens, WARDEN_DEFS } from './actors.js';

export const ARENA_RADIUS = 14.25;
export const PLAY_RADIUS = 13.5;
export const SPAWN = { x: 0, z: 7.35 };
export const GATE_POS = { x: 0, z: -10.55 };
export const GATE_ENTER_RADIUS = 1.45;

export const PLATFORMS = [
  { id: 'A', x: -7.8, z: -3.3, r: 1.55, top: 1.5, accent: 0x6fefff },
  { id: 'B', x: 8.4, z: -1.4, r: 1.5, top: 1.7, accent: 0xffc46e },
  { id: 'C', x: 4.3, z: -7.9, r: 1.4, top: 2.2, accent: 0xb6a2ff },
  { id: 'D', x: -5.8, z: 6.2, r: 1.45, top: 1.2, accent: 0xff8c7d },
];

const padTop = (id) => PLATFORMS.find((p) => p.id === id).top;
const SHARD_STAND = 1.06;

export const SHARDS_DEF = [
  { x: -3.3, z: 4.8, y: 1.15, accent: 0 },
  { x: 3.9, z: 4.9, y: 1.15, accent: 1 },
  { x: -11.4, z: 2.2, y: 1.15, accent: 2 },
  { x: 12.0, z: 5.0, y: 1.15, accent: 3 },
  { x: -7.8, z: -3.3, y: padTop('A') + SHARD_STAND, accent: 1 },
  { x: 8.4, z: -1.4, y: padTop('B') + SHARD_STAND, accent: 2 },
  { x: 4.3, z: -7.9, y: padTop('C') + SHARD_STAND, accent: 3 },
  { x: -5.8, z: 6.2, y: padTop('D') + SHARD_STAND, accent: 0 },
  { x: -11.6, z: -7.2, y: 1.15, accent: 1 },
  { x: 11.6, z: -7.5, y: 1.15, accent: 2 },
];

export const TOTAL_SHARDS = SHARDS_DEF.length;
export const OBELISK_COLLIDERS = [
  { x: 8.9, z: 8.9, r: 0.66 },
  { x: -8.9, z: 8.9, r: 0.66 },
  { x: -8.9, z: -8.9, r: 0.66 },
  { x: 8.9, z: -8.9, r: 0.66 },
];

export function createWorld(scene) {
  const env = createEnvironment(scene, PLATFORMS, GATE_POS);
  const shards = createShards(scene, env.glowTex, SHARDS_DEF);
  const wardens = createWardens(scene, env.glowTex, WARDEN_DEFS);
  positionWardens(wardens, 0);
  const colliders = [...OBELISK_COLLIDERS, ...env.gate.pylonColliders];

  const world = {
    env,
    platforms: PLATFORMS,
    shards,
    wardens,
    colliders,
    gate: env.gate,
    totalShards: TOTAL_SHARDS,

    update(dt, time) {
      env.update(dt, time);
      updateShards(shards, time);
      updateWardens(wardens, dt, time);
    },

    openGate() {
      env.openGate();
    },

    resetRun() {
      for (const s of shards) {
        s.collected = false;
        s.group.visible = true;
      }
      for (const w of wardens) w.pulse = 0;
      env.resetGate();
    },
  };

  return world;
}
