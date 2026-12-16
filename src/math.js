/** Small, pure helpers. No DOM access here, so they can be unit tested in Node. */

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export const distanceSq = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2

/** Circle-vs-circle collision: true when the circles overlap. Uses squared distance to avoid Math.sqrt. */
export function circlesOverlap(a, b) {
  const r = a.radius + b.radius
  return distanceSq(a.x, a.y, b.x, b.y) < r * r
}

/** Returns a unit vector (length 1), or {0,0} for a zero vector. */
export function normalize(x, y) {
  const length = Math.hypot(x, y)
  return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length }
}

export const randomRange = (min, max) => min + Math.random() * (max - min)

export const pick = (items) => items[Math.floor(Math.random() * items.length)]

/** A random point just outside one of the four edges, so zombies walk in from off-screen. */
export function randomEdgePoint(width, height, margin = 30) {
  switch (Math.floor(Math.random() * 4)) {
    case 0:
      return { x: randomRange(0, width), y: -margin }
    case 1:
      return { x: width + margin, y: randomRange(0, height) }
    case 2:
      return { x: randomRange(0, width), y: height + margin }
    default:
      return { x: -margin, y: randomRange(0, height) }
  }
}
