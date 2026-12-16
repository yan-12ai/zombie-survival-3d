import { CONFIG } from '../config.js'
import { clamp, normalize } from '../math.js'
import { shotAngles, unlockedWeapons, WEAPONS } from '../weapons.js'

/** Player logic only – the 3D renderer reads this state to pose the character model. */
export class Player {
  constructor(x, y) {
    this.x = x
    this.y = y
    this.radius = CONFIG.player.radius
    this.health = CONFIG.player.maxHealth
    this.angle = -Math.PI / 2 // facing direction in radians (start facing "up" the street)
    this.moving = false
    this.weapon = WEAPONS[0]
    this.fireCooldown = 0
    this.invulnerable = 0
  }

  get alive() {
    return this.health > 0
  }

  update(dt, input, world) {
    // Move. Normalising stops diagonal movement being ~41% faster than straight.
    const move = input.movement()
    const dir = normalize(move.x, move.y)
    this.moving = dir.x !== 0 || dir.y !== 0
    this.x = clamp(this.x + dir.x * CONFIG.player.speed * dt, this.radius, world.width - this.radius)
    this.y = clamp(this.y + dir.y * CONFIG.player.speed * dt, this.radius, world.height - this.radius)

    // Aim at the mouse; with no mouse yet, face the direction of travel.
    if (input.mouse.active) {
      this.angle = Math.atan2(input.mouse.y - this.y, input.mouse.x - this.x)
    } else if (this.moving) {
      this.angle = Math.atan2(dir.y, dir.x)
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt)
    this.invulnerable = Math.max(0, this.invulnerable - dt)
  }

  /** Switch to a weapon if it's unlocked. Returns true if the weapon changed. */
  equip(weaponId, wave) {
    const weapon = unlockedWeapons(wave).find((w) => w.id === weaponId)
    if (!weapon || weapon === this.weapon) return false
    this.weapon = weapon
    this.fireCooldown = Math.min(this.fireCooldown, 0.15)
    return true
  }

  /** Cycle forwards/backwards through unlocked weapons (mouse wheel / Q). */
  cycleWeapon(direction, wave) {
    const available = unlockedWeapons(wave)
    const index = available.indexOf(this.weapon)
    const next = available[(index + direction + available.length) % available.length]
    return this.equip(next.id, wave)
  }

  wantsToShoot(input) {
    return (input.mouse.down || input.isDown('Space')) && this.fireCooldown === 0
  }

  /** Returns one entry per pellet: where the bullet starts and which way it flies. */
  shoot() {
    this.fireCooldown = 1 / this.weapon.fireRate
    const muzzle = this.radius + 18
    const x = this.x + Math.cos(this.angle) * muzzle
    const y = this.y + Math.sin(this.angle) * muzzle
    return shotAngles(this.weapon, this.angle).map((angle) => ({ x, y, angle }))
  }

  /** Returns true if the hit landed (false while briefly invulnerable). */
  takeDamage(amount) {
    if (this.invulnerable > 0 || !this.alive) return false
    this.health = Math.max(0, this.health - amount)
    this.invulnerable = CONFIG.player.invulnerableTime
    return true
  }

  heal(amount) {
    this.health = Math.min(CONFIG.player.maxHealth, this.health + amount)
  }
}
