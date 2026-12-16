/**
 * Tracks which keys are held and where the mouse is.
 * The game reads this state each update instead of reacting to events directly,
 * which keeps movement smooth and independent of keyboard repeat rate.
 *
 * Mouse position is stored in screen pixels and converted to game-world
 * coordinates by a "pointer resolver" – in 3D that's a raycast from the camera
 * onto the ground plane, supplied by the renderer.
 */
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])

export class Input {
  constructor(surface) {
    this.surface = surface
    this.keys = new Set()
    this.pressedThisFrame = new Set()
    this.wheel = 0
    this.client = null
    this.resolvePointer = null
    this.mouse = { x: 0, y: 0, down: false, active: false }

    window.addEventListener('keydown', (e) => {
      if (GAME_KEYS.has(e.code)) e.preventDefault() // stop arrows/space from scrolling the page
      if (!this.keys.has(e.code)) this.pressedThisFrame.add(e.code)
      this.keys.add(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    // If the window loses focus while a key is held, we'd never get the keyup – so clear everything.
    window.addEventListener('blur', () => {
      this.keys.clear()
      this.mouse.down = false
    })

    surface.addEventListener('pointermove', (e) => this.#track(e))
    surface.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      this.#track(e)
      this.mouse.down = true
    })
    window.addEventListener('pointerup', () => (this.mouse.down = false))
    surface.addEventListener('wheel', (e) => (this.wheel += e.deltaY), { passive: true })
    surface.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  #track(e) {
    this.client = { x: e.clientX, y: e.clientY }
    this.mouse.active = true
    this.refreshPointer()
  }

  setPointerResolver(fn) {
    this.resolvePointer = fn
  }

  /** Re-project the last known mouse position into world coordinates. */
  refreshPointer() {
    if (!this.client || !this.resolvePointer) return
    const point = this.resolvePointer(this.client.x, this.client.y)
    if (point) {
      this.mouse.x = point.x
      this.mouse.y = point.y
    }
  }

  isDown(...codes) {
    return codes.some((code) => this.keys.has(code))
  }

  /** True only on the frame the key went down – used for toggles like pause. */
  wasPressed(...codes) {
    return codes.some((code) => this.pressedThisFrame.has(code))
  }

  consumeWheel() {
    const value = Math.abs(this.wheel) >= 40 ? this.wheel : 0
    if (value) this.wheel = 0
    return value
  }

  /** Movement direction from WASD / arrow keys, each axis in -1..1. */
  movement() {
    const x = (this.isDown('KeyD', 'ArrowRight') ? 1 : 0) - (this.isDown('KeyA', 'ArrowLeft') ? 1 : 0)
    const y = (this.isDown('KeyS', 'ArrowDown') ? 1 : 0) - (this.isDown('KeyW', 'ArrowUp') ? 1 : 0)
    return { x, y }
  }

  endFrame() {
    this.pressedThisFrame.clear()
  }
}
