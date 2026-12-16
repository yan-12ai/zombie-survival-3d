import { CONFIG } from './config.js'
import { circlesOverlap, pick, randomEdgePoint } from './math.js'
import { speedMultiplier, spawnInterval, zombieTable, zombiesInWave } from './waves.js'
import { unlockedWeapons, WEAPONS } from './weapons.js'
import { Player } from './entities/Player.js'
import { Zombie } from './entities/Zombie.js'
import { Bullet } from './entities/Bullet.js'
import { HealthPickup } from './entities/Pickup.js'

/**
 * Game states – exactly one is active at a time:
 *   loading → menu → playing ⇄ paused
 *                       ↓
 *                    gameover → playing (restart)
 */
export const State = Object.freeze({
  LOADING: 'loading',
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  GAMEOVER: 'gameover',
})

const HIGH_SCORE_KEY = 'zombie-survival:high-score'

/**
 * Game owns the rules: movement, AI, waves, weapons, collisions and score.
 * It knows nothing about Three.js. It announces things that happen (shots,
 * hits, kills…) as events, and the renderer turns those into visuals.
 * That separation is why the same logic could drive a 2D or a 3D view.
 */
export class Game {
  constructor({ input, ui, renderer }) {
    this.input = input
    this.ui = ui
    this.renderer = renderer
    this.world = CONFIG.world
    this.listeners = new Map()
    this.state = State.LOADING
    this.highScore = loadHighScore()
    this.accumulator = 0
    this.lastTime = 0
    this.reset()
  }

  // ─── Events ───────────────────────────────────────────────────────

  on(name, fn) {
    if (!this.listeners.has(name)) this.listeners.set(name, [])
    this.listeners.get(name).push(fn)
  }

  emit(name, data) {
    for (const fn of this.listeners.get(name) ?? []) fn(data)
  }

  // ─── Setup & state transitions ────────────────────────────────────

  reset() {
    this.player = new Player(this.world.width / 2, this.world.height / 2)
    this.zombies = []
    this.bullets = []
    this.pickups = []
    this.score = 0
    this.kills = 0
    this.wave = 0
    this.toSpawn = 0
    this.spawnTimer = 0
    this.intermission = 1.2 // short breather before wave 1
    this.time = 0
    this.newHighScore = false
    this.emit('reset')
  }

  start() {
    this.reset()
    this.setState(State.PLAYING)
  }

  pause() {
    if (this.state === State.PLAYING) this.setState(State.PAUSED)
  }

  resume() {
    if (this.state === State.PAUSED) this.setState(State.PLAYING)
  }

  gameOver() {
    if (this.score > this.highScore) {
      this.highScore = this.score
      this.newHighScore = true
      saveHighScore(this.score)
    }
    this.setState(State.GAMEOVER)
  }

  setState(state) {
    this.state = state
    this.ui.showScreen(state, this)
    this.emit('state', state)
  }

  // ─── Main loop ────────────────────────────────────────────────────

  /**
   * Fixed-timestep loop: rendering happens once per animation frame, but the
   * simulation always advances in equal 1/120 s steps. That keeps movement and
   * collisions identical on a 60 Hz laptop and a 144 Hz monitor.
   */
  run() {
    const frame = (now) => {
      const seconds = now / 1000
      const frameTime = Math.min(seconds - (this.lastTime || seconds), CONFIG.maxFrameTime)
      this.lastTime = seconds

      this.input.refreshPointer() // camera may have moved under a still mouse
      this.handleGlobalKeys()

      if (this.state === State.PLAYING) {
        this.accumulator += frameTime
        while (this.accumulator >= CONFIG.fixedStep) {
          this.update(CONFIG.fixedStep)
          this.accumulator -= CONFIG.fixedStep
          if (this.state !== State.PLAYING) break
        }
      }

      // Animations keep playing on menus (idle pose, death animation on game over).
      const animate = this.state === State.PAUSED ? 0 : frameTime
      this.renderer.render(this, animate)
      this.ui.updateHud(this)
      this.input.endFrame()
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }

  handleGlobalKeys() {
    const { input } = this
    if (input.wasPressed('KeyP', 'Escape')) {
      if (this.state === State.PLAYING) this.pause()
      else if (this.state === State.PAUSED) this.resume()
    }
    if (input.wasPressed('Enter')) {
      if (this.state === State.MENU || this.state === State.GAMEOVER) this.start()
      else if (this.state === State.PAUSED) this.resume()
    }
    if (input.wasPressed('KeyR') && (this.state === State.GAMEOVER || this.state === State.PAUSED)) this.start()

    if (this.state === State.PLAYING) {
      for (const weapon of WEAPONS) {
        if (input.wasPressed(`Digit${weapon.key}`)) this.switchWeapon(() => this.player.equip(weapon.id, this.wave))
      }
      if (input.wasPressed('KeyQ')) this.switchWeapon(() => this.player.cycleWeapon(1, this.wave))
      const wheel = input.consumeWheel()
      if (wheel) this.switchWeapon(() => this.player.cycleWeapon(Math.sign(wheel), this.wave))
    }
  }

  switchWeapon(change) {
    if (change()) this.emit('weapon', this.player.weapon)
  }

  update(dt) {
    this.time += dt
    this.updateWaves(dt)

    this.player.update(dt, this.input, this.world)
    if (this.player.wantsToShoot(this.input)) this.fire()

    for (const bullet of this.bullets) bullet.update(dt, this.world)
    for (const zombie of this.zombies) zombie.update(dt, this.player, this.zombies)
    for (const pickup of this.pickups) pickup.update(dt)

    this.handleCollisions()

    // Remove anything that died this step.
    this.bullets = this.bullets.filter((b) => !b.dead)
    this.zombies = this.zombies.filter((z) => !z.dead)
    this.pickups = this.pickups.filter((p) => !p.dead)

    if (!this.player.alive) this.gameOver()
  }

  // ─── Waves & spawning ─────────────────────────────────────────────

  updateWaves(dt) {
    const waveCleared = this.toSpawn === 0 && this.zombies.length === 0

    if (waveCleared && this.intermission <= 0) {
      if (this.wave > 0) this.score += CONFIG.waves.clearBonusPerWave * this.wave
      this.intermission = CONFIG.waves.intermission
      this.ui.announce(`Wave ${this.wave} cleared`, `+${CONFIG.waves.clearBonusPerWave * this.wave} bonus`)
      return
    }

    if (this.intermission > 0) {
      this.intermission -= dt
      if (this.intermission <= 0) this.startNextWave()
      return
    }

    if (this.toSpawn > 0) {
      this.spawnTimer -= dt
      if (this.spawnTimer <= 0) {
        this.spawnZombie()
        this.toSpawn--
        this.spawnTimer = spawnInterval(this.wave)
      }
    }
  }

  startNextWave() {
    this.wave++
    this.toSpawn = zombiesInWave(this.wave)
    this.spawnTimer = 0

    // A new gun unlocks on some waves – equip it straight away so the player notices.
    const unlocked = WEAPONS.find((w) => w.unlockWave === this.wave && w.unlockWave > 1)
    if (unlocked) {
      this.switchWeapon(() => this.player.equip(unlocked.id, this.wave))
      this.ui.announce(`Wave ${this.wave}`, `${unlocked.name} unlocked – press ${unlocked.key}`)
    } else {
      const hints = { 3: 'Runners incoming – they’re fast', 5: 'Brutes have arrived – keep your distance' }
      this.ui.announce(`Wave ${this.wave}`, hints[this.wave] ?? `${this.toSpawn} zombies`)
    }
    this.emit('wave', { wave: this.wave, weapons: unlockedWeapons(this.wave) })
  }

  spawnZombie() {
    const type = pick(zombieTable(this.wave))
    const { x, y } = randomEdgePoint(this.world.width, this.world.height, 70) // just out of view
    this.zombies.push(new Zombie(type, x, y, speedMultiplier(this.wave)))
  }

  // ─── Combat ───────────────────────────────────────────────────────

  fire() {
    const shots = this.player.shoot()
    for (const shot of shots) this.bullets.push(new Bullet(shot.x, shot.y, shot.angle, this.player.weapon))
    this.emit('shot', { player: this.player, weapon: this.player.weapon })
  }

  /**
   * Circle-vs-circle checks between:
   *   bullets ↔ zombies, zombies ↔ player, player ↔ pickups.
   * The fastest bullet moves ~8 px per step at 120 Hz, less than the smallest
   * zombie radius, so bullets can't tunnel through a zombie between steps.
   */
  handleCollisions() {
    for (const bullet of this.bullets) {
      if (bullet.dead) continue
      for (const zombie of this.zombies) {
        if (zombie.dead || bullet.hitIds.has(zombie.id) || !circlesOverlap(bullet, zombie)) continue
        bullet.hitIds.add(zombie.id)
        const killed = zombie.hit(bullet.damage, bullet.angle, bullet.knockback)
        this.emit('hit', { zombie, bullet, killed })
        if (killed) this.killZombie(zombie)
        bullet.pierceLeft--
        if (bullet.pierceLeft <= 0) {
          bullet.dead = true
          break
        }
      }
    }

    for (const zombie of this.zombies) {
      if (zombie.dead || !circlesOverlap(zombie, this.player) || !zombie.canAttack()) continue
      zombie.attacked()
      if (this.player.takeDamage(zombie.damage)) {
        this.ui.flashDamage()
        this.emit('playerHit', { zombie })
      }
    }

    for (const pickup of this.pickups) {
      if (pickup.dead || !circlesOverlap(pickup, this.player)) continue
      pickup.dead = true
      this.player.heal(CONFIG.pickups.healAmount)
      this.emit('pickup', { pickup })
    }
  }

  killZombie(zombie) {
    this.score += zombie.score
    this.kills++
    if (Math.random() < CONFIG.pickups.healthDropChance) this.pickups.push(new HealthPickup(zombie.x, zombie.y))
    this.emit('kill', { zombie })
  }
}

function loadHighScore() {
  try {
    return Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0
  } catch {
    return 0 // storage blocked (private mode etc.) – the game still works
  }
}

function saveHighScore(score) {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(score))
  } catch {
    /* ignore */
  }
}
