import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  PointsMaterial,
} from 'three'

/**
 * A fixed pool of particles drawn in a single draw call (THREE.Points).
 * Used for blood sprays, muzzle sparks and pickup sparkles.
 * A fixed pool means no allocations while playing – no garbage-collection hitches.
 */
export class ParticlePool {
  constructor(scene, size = 600) {
    this.size = size
    this.next = 0
    this.positions = new Float32Array(size * 3)
    this.colors = new Float32Array(size * 3)
    this.velocities = new Float32Array(size * 3)
    this.life = new Float32Array(size)
    this.maxLife = new Float32Array(size)
    this.gravity = new Float32Array(size)
    this.positions.fill(-999) // park unused particles out of sight

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new BufferAttribute(this.colors, 3))
    this.points = new Points(
      geometry,
      new PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false }),
    )
    this.points.frustumCulled = false
    scene.add(this.points)

    this.tmp = new Color()
  }

  /** Emit `count` particles from a point. `dir` (radians on the ground plane) aims the spray. */
  burst({ x, y = 1, z, count = 10, color = 0x7a1010, speed = 3, life = 0.6, dir = null, spread = Math.PI * 2, up = 2, gravity = 9 }) {
    this.tmp.set(color)
    for (let n = 0; n < count; n++) {
      const i = this.next
      this.next = (this.next + 1) % this.size
      const angle = dir === null ? Math.random() * Math.PI * 2 : dir + (Math.random() - 0.5) * spread
      const v = speed * (0.4 + Math.random() * 0.6)
      this.positions.set([x, y, z], i * 3)
      this.velocities.set([Math.cos(angle) * v, up * Math.random(), Math.sin(angle) * v], i * 3)
      const shade = 0.75 + Math.random() * 0.35
      this.colors.set([this.tmp.r * shade, this.tmp.g * shade, this.tmp.b * shade], i * 3)
      this.life[i] = this.maxLife[i] = life * (0.6 + Math.random() * 0.4)
      this.gravity[i] = gravity
    }
  }

  update(dt) {
    for (let i = 0; i < this.size; i++) {
      if (this.life[i] <= 0) continue
      this.life[i] -= dt
      const p = i * 3
      if (this.life[i] <= 0) {
        this.positions[p + 1] = -999
        continue
      }
      this.velocities[p + 1] -= this.gravity[i] * dt
      this.positions[p] += this.velocities[p] * dt
      this.positions[p + 1] = Math.max(0.02, this.positions[p + 1] + this.velocities[p + 1] * dt)
      this.positions[p + 2] += this.velocities[p + 2] * dt
    }
    this.points.geometry.attributes.position.needsUpdate = true
    this.points.geometry.attributes.color.needsUpdate = true
  }

  clear() {
    this.life.fill(0)
    this.positions.fill(-999)
  }
}
