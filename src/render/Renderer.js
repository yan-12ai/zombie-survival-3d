import {
  ACESFilmicToneMapping,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PointLight,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { CONFIG } from '../config.js'
import { WEAPONS } from '../weapons.js'
import { Actor } from './Actor.js'
import { ARENA, buildEnvironment } from './Environment.js'
import { ParticlePool } from './Effects.js'

const U = CONFIG.unitsPerMetre
const GUN_MESHES = ['Axe', 'Guitar', 'Knife', 'Pistol', 'Rifle', 'Shotgun', 'SMG', 'Spear', 'WoodenBat_Barbed', 'WoodenBat_Saw']
const GUN_HEIGHT = 1.05 // metres – roughly where the character holds the gun

/** Which model and animations each zombie type uses. */
const ZOMBIE_LOOKS = {
  walker: [
    { model: 'Basic', scale: 1, move: 'Walk', attack: 'Run_Attack', baseSpeed: 1.2 },
    { model: 'Arm', scale: 1, move: 'Walk', attack: 'Run_Attack', baseSpeed: 1.2 },
  ],
  runner: [{ model: 'Ribcage', scale: 1.3, move: 'Run', attack: 'Run', baseSpeed: 2.8 }],
  brute: [{ model: 'Chubby', scale: 1.2, move: 'Walk', attack: 'Run_Attack', baseSpeed: 1.1 }],
}

/**
 * Characters are drawn a bit larger than life so they read clearly from the
 * overhead camera. Collision radii in config.js are sized to match.
 */
const CHARACTER_SCALE = 1.4

/** Game coordinates (960×600 units, y down the screen) → metres on the ground plane (X/Z). */
const toX = (x) => x / U
const toZ = (y) => y / U
/** A 2D game angle → rotation around the Y axis (models face +Z by default). */
const toYaw = (angle) => Math.atan2(Math.cos(angle), Math.sin(angle))

/**
 * Turns game state into a 3D scene each frame. It owns everything Three.js-related:
 * the camera, models, animations and visual effects. It never changes game state.
 */
export class Renderer {
  constructor(container, assets) {
    this.container = container
    this.assets = assets

    this.webgl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.webgl.outputColorSpace = SRGBColorSpace
    this.webgl.toneMapping = ACESFilmicToneMapping
    this.webgl.toneMappingExposure = 1.3
    this.webgl.shadowMap.enabled = true
    this.webgl.shadowMap.type = PCFShadowMap
    this.webgl.domElement.setAttribute('aria-label', 'Game area')
    container.prepend(this.webgl.domElement)

    this.scene = new Scene()
    this.camera = new PerspectiveCamera(42, 16 / 10, 0.5, 120)
    this.cameraBase = new Vector3(ARENA.width / 2, 16, ARENA.depth / 2 + 11.5)
    this.cameraLook = new Vector3(ARENA.width / 2, 0, ARENA.depth / 2 + 0.6)
    this.cameraFollow = new Vector3()
    this.shake = 0

    buildEnvironment(this.scene, assets)
    this.particles = new ParticlePool(this.scene)

    this.zombies = new Map() // zombie id → { actor, look }
    this.corpses = []
    this.decals = []
    this.bullets = new Map()
    this.pickups = new Map()
    this.player = null

    // Bullets are short glowing tracers; one shared geometry and material for all of them.
    this.bulletGeometry = new BoxGeometry(0.05, 0.05, 0.55)
    this.bulletMaterial = new MeshBasicMaterial({ color: 0xffd98a })

    // One muzzle-flash light that's re-used for every shot (adding lights at runtime causes stutter).
    this.muzzleLight = new PointLight(0xffb347, 0, 7, 2)
    this.scene.add(this.muzzleLight)

    this.pickupTemplate = buildMedkit()

    this.raycaster = new Raycaster()
    this.groundPlane = new Plane(new Vector3(0, 1, 0), 0)
    this.ndc = new Vector2()
    this.hitPoint = new Vector3()

    new ResizeObserver(() => this.resize()).observe(container)
    this.resize()
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container
    if (!w || !h) return
    this.webgl.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** Converts a mouse position on screen to a point on the ground, in game coordinates. */
  screenToWorld = (clientX, clientY) => {
    const rect = this.webgl.domElement.getBoundingClientRect()
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.ndc, this.camera)
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint)) return null
    return { x: this.hitPoint.x * U, y: this.hitPoint.z * U }
  }

  // ─── Wiring to game events ─────────────────────────────────────────

  attach(game) {
    game.on('reset', () => this.clear())
    game.on('weapon', (weapon) => this.showWeapon(weapon))
    game.on('shot', ({ player, weapon }) => {
      const x = toX(player.x) + Math.cos(player.angle) * 0.75
      const z = toZ(player.y) + Math.sin(player.angle) * 0.75
      this.muzzleLight.position.set(x, GUN_HEIGHT + 0.1, z)
      this.muzzleLight.intensity = 25 + weapon.pellets * 4
      this.particles.burst({ x, y: GUN_HEIGHT, z, count: 4, color: 0xffc46b, speed: 4, life: 0.1, dir: player.angle, spread: 0.5, up: 0.4, gravity: 0 })
      this.shake = Math.max(this.shake, weapon.shake)
    })
    game.on('hit', ({ zombie, bullet }) => {
      this.particles.burst({ x: toX(zombie.x), y: 1, z: toZ(zombie.y), count: 8, color: 0x8a0d0d, speed: 3, dir: bullet.angle, spread: 1.4, life: 0.5 })
    })
    game.on('kill', ({ zombie }) => this.killZombie(zombie))
    game.on('playerHit', () => {
      this.shake = 0.35
      if (this.player) this.particles.burst({ x: toX(game.player.x), y: 1.1, z: toZ(game.player.y), count: 14, color: 0xb31414, speed: 3 })
    })
    game.on('pickup', ({ pickup }) => {
      this.particles.burst({ x: toX(pickup.x), y: 0.5, z: toZ(pickup.y), count: 24, color: 0x4dff88, speed: 2.5, up: 3, life: 0.7, gravity: 4 })
    })
  }

  setCharacter(id, weapon) {
    this.player?.dispose()
    this.player = new Actor(this.assets.character[id], { scale: CHARACTER_SCALE })
    this.scene.add(this.player.root)
    this.showWeapon(weapon)
  }

  showWeapon(weapon) {
    this.player?.showOnly([weapon.model], GUN_MESHES)
  }

  clear() {
    for (const { actor } of this.zombies.values()) actor.dispose()
    for (const corpse of this.corpses) corpse.actor.dispose()
    for (const decal of this.decals) decal.removeFromParent()
    for (const mesh of this.bullets.values()) mesh.removeFromParent()
    for (const group of this.pickups.values()) group.removeFromParent()
    this.zombies.clear()
    this.bullets.clear()
    this.pickups.clear()
    this.corpses = []
    this.decals = []
    this.particles.clear()
    if (this.player) {
      this.player.currentName = ''
      this.player.current = null
      this.player.mixer.stopAllAction()
      this.showWeapon(WEAPONS[0])
    }
  }

  // ─── Per-frame update ─────────────────────────────────────────────

  render(game, dt) {
    this.syncPlayer(game, dt)
    this.syncZombies(game, dt)
    this.syncBullets(game)
    this.syncPickups(game, dt)
    this.updateCorpses(dt)
    this.particles.update(dt)
    this.muzzleLight.intensity *= Math.exp(-40 * dt)
    this.updateCamera(game, dt)
    this.webgl.render(this.scene, this.camera)
  }

  syncPlayer(game, dt) {
    const actor = this.player
    if (!actor) return
    const { player } = game
    actor.root.position.set(toX(player.x), 0, toZ(player.y))
    // On the menu the character turns to face the camera.
    actor.root.rotation.y = game.state === 'menu' ? 0 : toYaw(player.angle)

    if (!player.alive) actor.play('Death', { once: true, fade: 0.1 })
    else if (game.state === 'menu') actor.play('Idle_Gun')
    else if (player.moving) actor.play('Run_Gun', { timeScale: 1.1 })
    else actor.play('Idle_Gun')

    // Flicker while invulnerable after a hit.
    actor.setFlash(player.invulnerable > 0 && player.alive ? 0.6 * (Math.sin(game.time * 60) > 0 ? 1 : 0) : 0)
    actor.update(dt)
  }

  syncZombies(game, dt) {
    const alive = new Set()
    for (const zombie of game.zombies) {
      alive.add(zombie.id)
      let entry = this.zombies.get(zombie.id)
      if (!entry) {
        const looks = ZOMBIE_LOOKS[zombie.type]
        const look = looks[zombie.id % looks.length]
        const actor = new Actor(this.assets.zombie[look.model], { scale: look.scale * CHARACTER_SCALE })
        this.scene.add(actor.root)
        entry = { actor, look, age: 0 }
        this.zombies.set(zombie.id, entry)
      }
      const { actor, look } = entry
      entry.age += dt
      actor.root.position.set(toX(zombie.x), 0, toZ(zombie.y))
      actor.root.rotation.y = toYaw(zombie.angle)

      // Match animation speed to movement speed so feet don't slide.
      const metresPerSecond = zombie.speed / U
      const timeScale = Math.min(1.8, Math.max(0.6, metresPerSecond / (look.baseSpeed * CHARACTER_SCALE)))
      if (zombie.attacking > 0) actor.play(look.attack, { fade: 0.1 })
      else actor.play(look.move, { timeScale })

      actor.setFlash(zombie.hitFlash > 0 ? 1 : 0)
      actor.update(dt)
    }

    // Zombies that vanished from the game this frame were either killed (handled in killZombie) or reset.
    for (const [id, entry] of this.zombies) {
      if (alive.has(id)) continue
      entry.actor.dispose()
      this.zombies.delete(id)
    }
  }

  /** A killed zombie's model is handed over to a corpse that plays its death animation, then sinks away. */
  killZombie(zombie) {
    const entry = this.zombies.get(zombie.id)
    const x = toX(zombie.x)
    const z = toZ(zombie.y)
    this.particles.burst({ x, y: 1, z, count: 22, color: 0x6e0b0b, speed: 4, life: 0.8 })
    this.addBloodDecal(x, z)
    if (!entry) return
    this.zombies.delete(zombie.id)
    entry.actor.setFlash(0)
    entry.actor.play('Death', { once: true, fade: 0.08 })
    this.corpses.push({ actor: entry.actor, age: 0 })
    if (this.corpses.length > 25) this.corpses.shift().actor.dispose()
  }

  addBloodDecal(x, z) {
    const id = ['Blood_1', 'Blood_2', 'Blood_3'][Math.floor(Math.random() * 3)]
    const decal = this.assets.prop[id].scene.clone()
    decal.position.set(x, 0.01 + this.decals.length * 0.0005, z)
    decal.rotation.y = Math.random() * Math.PI * 2
    decal.scale.setScalar(0.2 + Math.random() * 0.12)
    this.scene.add(decal)
    this.decals.push(decal)
    if (this.decals.length > 40) this.decals.shift().removeFromParent()
  }

  updateCorpses(dt) {
    this.corpses = this.corpses.filter((corpse) => {
      corpse.age += dt
      corpse.actor.update(dt)
      if (corpse.age > 2.5) corpse.actor.root.position.y -= dt * 0.6 // sink into the ground
      if (corpse.age > 4.5) {
        corpse.actor.dispose()
        return false
      }
      return true
    })
  }

  syncBullets(game) {
    const alive = new Set()
    for (const bullet of game.bullets) {
      alive.add(bullet.id)
      let mesh = this.bullets.get(bullet.id)
      if (!mesh) {
        mesh = new Mesh(this.bulletGeometry, this.bulletMaterial)
        mesh.rotation.y = toYaw(bullet.angle)
        this.scene.add(mesh)
        this.bullets.set(bullet.id, mesh)
      }
      mesh.position.set(toX(bullet.x), GUN_HEIGHT, toZ(bullet.y))
    }
    for (const [id, mesh] of this.bullets) {
      if (alive.has(id)) continue
      mesh.removeFromParent()
      this.bullets.delete(id)
    }
  }

  syncPickups(game) {
    const alive = new Set()
    for (const pickup of game.pickups) {
      alive.add(pickup.id)
      let group = this.pickups.get(pickup.id)
      if (!group) {
        group = this.pickupTemplate.clone()
        this.scene.add(group)
        this.pickups.set(pickup.id, group)
      }
      group.position.set(toX(pickup.x), 0.45 + Math.sin(pickup.time * 4) * 0.08, toZ(pickup.y))
      group.rotation.y = pickup.time * 1.8
      group.visible = pickup.visible
    }
    for (const [id, group] of this.pickups) {
      if (alive.has(id)) continue
      group.removeFromParent()
      this.pickups.delete(id)
    }
  }

  updateCamera(game, dt) {
    // Drift slightly towards the player so the view feels alive, but keep the whole street in frame.
    const { player } = game
    const followX = (toX(player.x) - ARENA.width / 2) * 0.22
    const followZ = (toZ(player.y) - ARENA.depth / 2) * 0.18
    this.cameraFollow.x += (followX - this.cameraFollow.x) * Math.min(1, dt * 4)
    this.cameraFollow.z += (followZ - this.cameraFollow.z) * Math.min(1, dt * 4)

    this.camera.position.copy(this.cameraBase).add(this.cameraFollow)
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake
      this.camera.position.y += (Math.random() - 0.5) * this.shake
      this.shake = Math.max(0, this.shake - dt * 1.6)
    }
    this.camera.lookAt(this.cameraLook.x + this.cameraFollow.x, 0, this.cameraLook.z + this.cameraFollow.z)
  }
}

/** A small first-aid box built from boxes (no model needed). */
function buildMedkit() {
  const group = new Group()
  const box = new Mesh(
    new BoxGeometry(0.42, 0.3, 0.32),
    new MeshStandardMaterial({ color: 0xf2f2f2, emissive: 0x2a6b3a, emissiveIntensity: 0.6, roughness: 0.5 }),
  )
  box.castShadow = true
  const crossMat = new MeshBasicMaterial({ color: 0xe23b3b })
  const a = new Mesh(new BoxGeometry(0.06, 0.2, 0.33), crossMat)
  const b = new Mesh(new BoxGeometry(0.2, 0.06, 0.33), crossMat)
  const c = new Mesh(new BoxGeometry(0.43, 0.2, 0.06), crossMat)
  const d = new Mesh(new BoxGeometry(0.43, 0.06, 0.2), crossMat)
  group.add(box, a, b, c, d)
  return group
}
