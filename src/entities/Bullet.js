let nextId = 1

export class Bullet {
  constructor(x, y, angle, weapon) {
    this.id = nextId++
    this.x = x
    this.y = y
    this.angle = angle
    this.vx = Math.cos(angle) * weapon.speed
    this.vy = Math.sin(angle) * weapon.speed
    this.radius = 3
    this.damage = weapon.damage
    this.knockback = weapon.knockback
    this.pierceLeft = weapon.pierce
    this.hitIds = new Set() // a piercing bullet must not hit the same zombie twice
    this.life = weapon.lifetime
    this.dead = false
  }

  update(dt, world) {
    this.x += this.vx * dt
    this.y += this.vy * dt
    this.life -= dt
    const outside = this.x < -40 || this.y < -40 || this.x > world.width + 40 || this.y > world.height + 40
    if (this.life <= 0 || outside) this.dead = true
  }
}
