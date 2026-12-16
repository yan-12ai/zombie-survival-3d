import { AnimationMixer, Color, LoopOnce } from 'three'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'

const FLASH = new Color(0xff2a2a)

/**
 * One animated character in the scene (the player or a zombie).
 * Wraps a cloned model, its animation mixer and smooth cross-fading between clips.
 */
export class Actor {
  constructor(gltf, { scale = 1 } = {}) {
    // SkeletonUtils.clone is needed for skinned meshes – a plain .clone() would share one skeleton.
    this.root = cloneSkinned(gltf.scene)
    this.root.scale.setScalar(scale)
    this.mixer = new AnimationMixer(this.root)
    this.clips = new Map(gltf.animations.map((clip) => [clip.name, clip]))
    this.current = null
    this.currentName = ''

    // Each actor gets its own material copies so one zombie can flash red without affecting the rest.
    this.materials = []
    this.root.traverse((obj) => {
      if (!obj.isMesh) return
      obj.material = obj.material.clone()
      this.materials.push(obj.material)
      obj.frustumCulled = false // skinned meshes can animate outside their bind-pose bounds
    })
  }

  has(name) {
    return this.clips.has(name)
  }

  /** Cross-fade to an animation clip. `once` clips stop on their last frame (e.g. Death). */
  play(name, { fade = 0.2, timeScale = 1, once = false } = {}) {
    if (!this.clips.has(name)) return
    if (this.currentName === name) {
      this.current.timeScale = timeScale
      return
    }
    const action = this.mixer.clipAction(this.clips.get(name))
    action.reset()
    action.timeScale = timeScale
    if (once) {
      action.setLoop(LoopOnce, 1)
      action.clampWhenFinished = true
    }
    action.play()
    if (this.current) this.current.crossFadeTo(action, fade, false)
    this.current = action
    this.currentName = name
  }

  /** Red tint when hit. 0 = normal, 1 = full flash. */
  setFlash(amount) {
    for (const material of this.materials) {
      if (!material.emissive) continue
      material.emissive.copy(FLASH).multiplyScalar(amount)
    }
  }

  setOpacity(value) {
    for (const material of this.materials) {
      material.transparent = value < 1
      material.opacity = value
    }
  }

  /** Show only the named child meshes (used to pick which gun is in the hand). */
  showOnly(names, allNames) {
    this.root.traverse((obj) => {
      if (allNames.includes(obj.name)) obj.visible = names.includes(obj.name)
    })
  }

  update(dt) {
    this.mixer.update(dt)
  }

  dispose() {
    this.mixer.stopAllAction()
    this.root.removeFromParent()
    for (const material of this.materials) material.dispose()
  }
}
