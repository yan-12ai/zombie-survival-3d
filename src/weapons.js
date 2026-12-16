/**
 * Weapon definitions. Each gun is just data – the same shooting code handles all of them.
 *   fireRate  shots per second
 *   pellets   bullets per shot (shotgun fires a spread)
 *   spread    random cone in radians
 *   pierce    how many zombies one bullet can pass through
 *   unlockWave  the wave at which the gun becomes available
 * `model` is the name of the gun mesh inside the character model.
 */
export const WEAPONS = [
  {
    id: 'pistol',
    name: 'Pistol',
    model: 'Pistol',
    key: '1',
    unlockWave: 1,
    fireRate: 4,
    damage: 1,
    pellets: 1,
    spread: 0.03,
    speed: 760,
    lifetime: 1.1,
    pierce: 1,
    knockback: 170,
    shake: 0.05,
  },
  {
    id: 'smg',
    name: 'SMG',
    model: 'SMG',
    key: '2',
    unlockWave: 2,
    fireRate: 11,
    damage: 0.55,
    pellets: 1,
    spread: 0.13,
    speed: 780,
    lifetime: 0.9,
    pierce: 1,
    knockback: 90,
    shake: 0.04,
  },
  {
    id: 'shotgun',
    name: 'Shotgun',
    model: 'Shotgun',
    key: '3',
    unlockWave: 4,
    fireRate: 1.4,
    damage: 0.8,
    pellets: 7,
    spread: 0.5,
    speed: 660,
    lifetime: 0.42, // short range
    pierce: 1,
    knockback: 260,
    shake: 0.18,
  },
  {
    id: 'rifle',
    name: 'Rifle',
    model: 'Rifle',
    key: '4',
    unlockWave: 6,
    fireRate: 4.5,
    damage: 2.2,
    pellets: 1,
    spread: 0.01,
    speed: 980,
    lifetime: 1.2,
    pierce: 3, // passes through up to 3 zombies
    knockback: 220,
    shake: 0.1,
  },
]

export const weaponById = (id) => WEAPONS.find((w) => w.id === id)

/** Guns available by a given wave. */
export function unlockedWeapons(wave) {
  return WEAPONS.filter((w) => w.unlockWave <= Math.max(1, wave))
}

/**
 * Directions for every pellet in one shot, spread randomly around the aim angle.
 * `random` is injectable so tests can make it deterministic.
 */
export function shotAngles(weapon, aimAngle, random = Math.random) {
  const angles = []
  for (let i = 0; i < weapon.pellets; i++) {
    angles.push(aimAngle + (random() - 0.5) * weapon.spread)
  }
  return angles
}
