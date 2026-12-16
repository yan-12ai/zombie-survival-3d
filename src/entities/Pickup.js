import { CONFIG } from '../config.js'

let nextId = 1

export class HealthPickup {
  constructor(x, y) {
    this.id = nextId++
    this.x = x
    this.y = y
    this.radius = CONFIG.pickups.radius
    this.life = CONFIG.pickups.lifetime
    this.time = 0
    this.dead = false
  }

  update(dt) {
    this.time += dt
    this.life -= dt
    if (this.life <= 0) this.dead = true
  }

  /** Blink during the last 3 seconds as a warning it's about to vanish. */
  get visible() {
    return this.life > 3 || Math.floor(this.time * 8) % 2 === 0
  }
}
