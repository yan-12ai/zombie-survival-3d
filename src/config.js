/**
 * Every tunable number in the game lives here, so balancing the game
 * means editing this file rather than hunting through logic.
 *
 * Game logic runs on a flat 960×600 map ("world units"). The 3D renderer maps
 * that onto the ground plane at 40 units = 1 metre (a 24 m × 15 m street).
 */
export const CONFIG = {
  world: { width: 960, height: 600 },
  unitsPerMetre: 40,

  // Physics runs at a fixed 120 updates per second, independent of the monitor's refresh rate.
  fixedStep: 1 / 120,
  maxFrameTime: 0.25, // ignore huge gaps (e.g. tab was in the background)

  player: {
    radius: 17,
    speed: 210,
    maxHealth: 100,
    invulnerableTime: 0.6, // seconds of protection after taking a hit
  },

  zombies: {
    walker: { radius: 17, speed: 58, health: 2, damage: 10, score: 10, fromWave: 1 },
    runner: { radius: 15, speed: 112, health: 1.5, damage: 8, score: 15, fromWave: 3 },
    brute: { radius: 25, speed: 40, health: 10, damage: 22, score: 40, fromWave: 5 },
  },
  zombieAttackCooldown: 0.8,
  separationRadius: 40, // zombies push apart inside this distance so they don't stack

  waves: {
    baseCount: 6,
    countPerWave: 3,
    baseSpawnInterval: 1.1,
    minSpawnInterval: 0.25,
    speedBonusPerWave: 0.06, // +6% zombie speed every wave
    maxSpeedMultiplier: 1.8,
    intermission: 3, // seconds between waves
    clearBonusPerWave: 50,
  },

  pickups: { healthDropChance: 0.12, healAmount: 25, radius: 12, lifetime: 10 },

  characters: [
    { id: 'Matt', name: 'Matt' },
    { id: 'Lis', name: 'Lis' },
    { id: 'Sam', name: 'Sam' },
    { id: 'Shaun', name: 'Shaun' },
  ],
}
