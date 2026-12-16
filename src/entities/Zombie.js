import { CONFIG } from '../config.js'
import { distanceSq, normalize, randomRange } from '../math.js'

/**
 * Enemy AI is "steering behaviour":
 *   1. SEEK      – head straight for the player
 *   2. SEPARATE  – push away from nearby zombies so the horde spreads out instead of
 *                  merging into one blob
 *   3. WANDER    – a little sideways wobble so they shamble rather than glide
 * The three forces are added together and normalised into one direction each update.
 */
export function steer(zombie, target, others) {
  const seek = normalize(target.x - zombie.x, target.y - zombie.y)

  let sepX = 0
  let sepY = 0
  const range = CONFIG.separationRadius + zombie.radius
  for (const other of others) {
    if (other === zombie) continue
    const d2 = distanceSq(zombie.x, zombie.y, other.x, other.y)
    if (d2 === 0 || d2 > range * range) continue
    const d = Math.sqrt(d2)
    const strength = (range - d) / range // closer → stronger push
    sepX += ((zombie.x - other.x) / d) * strength
    sepY += ((zombie.y - other.y) / d) * strength
  }

  const wobble = Math.sin(zombie.wanderPhase) * 0.35
  // Perpendicular to the seek direction, for side-to-side shambling.
  const wanderX = -seek.y * wobble
  const wanderY = seek.x * wobble

  return normalize(seek.x + sepX * 1.4 + wanderX, seek.y + sepY * 1.4 + wanderY)
}

let nextId = 1

export class Zombie {
  constructor(type, x, y, speedMultiplier = 1) {
    const stats = CONFIG.zombies[type]
    this.id = nextId++
    this.type = type
    this.x = x
    this.y = y
    this.radius = stats.radius
    this.speed = stats.speed * speedMultiplier * randomRange(0.9, 1.1)
    this.maxHealth = stats.health
    this.health = stats.health
    this.damage = stats.damage
    this.score = stats.score
    this.angle = 0
    this.attackCooldown = 0
    this.attacking = 0 // > 0 while the attack animation should play
    this.hitFlash = 0
    this.knockbackX = 0
    this.knockbackY = 0
    this.wanderPhase = randomRange(0, Math.PI * 2)
    this.wanderSpeed = randomRange(2, 4)
    this.dead = false
  }

  update(dt, player, zombies) {
    this.wanderPhase += this.wanderSpeed * dt
    const dir = steer(this, player, zombies)
    this.angle = Math.atan2(player.y - this.y, player.x - this.x)

    this.x += (dir.x * this.speed + this.knockbackX) * dt
    this.y += (dir.y * this.speed + this.knockbackY) * dt

    // Knockback fades out quickly.
    const decay = Math.exp(-10 * dt)
    this.knockbackX *= decay
    this.knockbackY *= decay

    this.attackCooldown = Math.max(0, this.attackCooldown - dt)
    this.attacking = Math.max(0, this.attacking - dt)
    this.hitFlash = Math.max(0, this.hitFlash - dt)
  }

  /** Returns true if this hit killed the zombie. */
  hit(damage, fromAngle, knockback = 180) {
    this.health -= damage
    this.hitFlash = 0.1
    const push = this.type === 'brute' ? knockback * 0.3 : knockback
    this.knockbackX += Math.cos(fromAngle) * push
    this.knockbackY += Math.sin(fromAngle) * push
    if (this.health <= 0) this.dead = true
    return this.dead
  }

  canAttack() {
    return this.attackCooldown === 0
  }

  attacked() {
    this.attackCooldown = CONFIG.zombieAttackCooldown
    this.attacking = 0.6
  }
}
