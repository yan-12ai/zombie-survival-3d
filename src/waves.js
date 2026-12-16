import { CONFIG } from './config.js'

/**
 * Pure functions describing how difficulty grows each wave.
 * Kept separate from the game loop so the difficulty curve is easy to test and tweak.
 */

export function zombiesInWave(wave) {
  return CONFIG.waves.baseCount + (wave - 1) * CONFIG.waves.countPerWave
}

export function spawnInterval(wave) {
  const { baseSpawnInterval, minSpawnInterval } = CONFIG.waves
  return Math.max(minSpawnInterval, baseSpawnInterval * 0.88 ** (wave - 1))
}

export function speedMultiplier(wave) {
  const { speedBonusPerWave, maxSpeedMultiplier } = CONFIG.waves
  return Math.min(maxSpeedMultiplier, 1 + (wave - 1) * speedBonusPerWave)
}

/** Which zombie types can appear this wave, weighted so tougher types stay rarer. */
export function zombieTable(wave) {
  const table = []
  for (const [type, stats] of Object.entries(CONFIG.zombies)) {
    if (wave < stats.fromWave) continue
    const weight = type === 'walker' ? 6 : type === 'runner' ? 3 + Math.min(wave - 3, 3) : 1 + Math.floor((wave - 5) / 2)
    for (let i = 0; i < weight; i++) table.push(type)
  }
  return table
}
