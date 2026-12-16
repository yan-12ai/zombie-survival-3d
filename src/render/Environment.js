import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
} from 'three'

/**
 * Builds the static night-time street: ground, lighting and decorative props
 * around the edge of the play area. Nothing here moves, so it's built once.
 *
 * Coordinates are in metres. The play area runs from (0,0) to (24,15) on the X/Z plane.
 */
export const ARENA = { width: 24, depth: 15 }
const CENTER = { x: ARENA.width / 2, z: ARENA.depth / 2 }

export function buildEnvironment(scene, assets) {
  scene.background = new Color(0x0b0d12)
  scene.fog = new Fog(0x0b0d12, 26, 55)

  buildLights(scene)
  buildGround(scene)
  buildProps(scene, assets)
}

function buildLights(scene) {
  scene.add(new HemisphereLight(0x9fb2d6, 0x2b2a26, 1.4))

  // Moonlight – the only shadow-casting light, aimed to cover the whole street.
  const moon = new DirectionalLight(0xd6e0ff, 2.2)
  moon.position.set(CENTER.x - 9, 22, CENTER.z + 7)
  moon.target.position.set(CENTER.x, 0, CENTER.z)
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  Object.assign(moon.shadow.camera, { left: -19, right: 19, top: 15, bottom: -15, near: 1, far: 60 })
  moon.shadow.bias = -0.0005
  moon.shadow.normalBias = 0.02
  scene.add(moon, moon.target)

  // Warm street lamps at the corners. Fixed lights only – adding/removing lights at
  // runtime forces shader recompiles and causes stutter.
  const lamps = [
    [-1.2, -1.2],
    [ARENA.width + 1.2, -1.2],
    [-1.2, ARENA.depth + 1.2],
    [ARENA.width + 1.2, ARENA.depth + 1.2],
  ]
  for (const [x, z] of lamps) {
    const light = new PointLight(0xffb26b, 60, 16, 2)
    light.position.set(x, 5.5, z)
    scene.add(light)
  }
}

/** Road and pavements are painted onto a canvas once and used as the ground texture. */
function buildGround(scene) {
  const W = 64 // metres covered by the ground plane
  const D = 48
  const PX = 32 // texture pixels per metre
  const canvas = document.createElement('canvas')
  canvas.width = W * PX
  canvas.height = D * PX
  const ctx = canvas.getContext('2d')

  // Ground origin in metres (top-left of the texture) so the arena sits in the middle.
  const ox = CENTER.x - W / 2
  const oz = CENTER.z - D / 2
  const px = (x) => (x - ox) * PX
  const pz = (z) => (z - oz) * PX

  // Pavement everywhere…
  ctx.fillStyle = '#4a4a47'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'
  ctx.lineWidth = 2
  for (let x = 0; x < canvas.width; x += PX * 1.5) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, canvas.height)
    ctx.stroke()
  }
  for (let y = 0; y < canvas.height; y += PX * 1.5) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(canvas.width, y)
    ctx.stroke()
  }

  // …with an asphalt crossroads: the play area plus roads leading off each side.
  ctx.fillStyle = '#26272a'
  ctx.fillRect(px(0), pz(0), ARENA.width * PX, ARENA.depth * PX)
  ctx.fillRect(0, pz(4), canvas.width, 7 * PX)
  ctx.fillRect(px(8.5), 0, 7 * PX, canvas.height)

  // Asphalt grain.
  for (let i = 0; i < 26000; i++) {
    const shade = Math.random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)'
    ctx.fillStyle = shade
    ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 2, 2)
  }

  // Kerb along the edge of the play area.
  ctx.strokeStyle = '#8a8a84'
  ctx.lineWidth = 0.25 * PX
  ctx.strokeRect(px(0), pz(0), ARENA.width * PX, ARENA.depth * PX)

  // Lane markings.
  ctx.fillStyle = '#d8c46a'
  for (let x = -20; x < 44; x += 3) {
    if (x > 6.5 && x < 16.5) continue // keep the junction clear
    ctx.fillRect(px(x), pz(CENTER.z - 0.06), 1.6 * PX, 0.12 * PX)
  }
  for (let z = -16; z < 32; z += 3) {
    if (z > 2 && z < 13) continue
    ctx.fillRect(px(CENTER.x - 0.06), pz(z), 0.12 * PX, 1.6 * PX)
  }

  // Zebra crossings on each road into the junction.
  ctx.fillStyle = 'rgba(230,230,220,0.75)'
  const stripes = (x0, z0, horizontal) => {
    for (let i = 0; i < 9; i++) {
      if (horizontal) ctx.fillRect(px(x0 + i * 0.75), pz(z0), 0.4 * PX, 2 * PX)
      else ctx.fillRect(px(x0), pz(z0 + i * 0.75), 2 * PX, 0.4 * PX)
    }
  }
  stripes(8.9, 0.6, true)
  stripes(8.9, ARENA.depth - 2.6, true)
  stripes(0.6, 4.3, false)
  stripes(ARENA.width - 2.6, 4.3, false)

  // Oil stains and cracks for texture.
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.06 + Math.random() * 0.08})`
    ctx.beginPath()
    ctx.ellipse(
      px(Math.random() * ARENA.width),
      pz(Math.random() * ARENA.depth),
      (0.3 + Math.random()) * PX,
      (0.2 + Math.random() * 0.6) * PX,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8

  const ground = new Mesh(new PlaneGeometry(W, D), new MeshStandardMaterial({ map: texture, roughness: 0.92 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.set(CENTER.x, 0, CENTER.z)
  ground.receiveShadow = true
  ground.name = 'ground'
  scene.add(ground)
}

/**
 * Props are placed outside the play area so they frame the scene without
 * blocking movement. Tall props go along the far (top) edge; only low props
 * near the camera so they never hide the action.
 */
function buildProps(scene, assets) {
  const place = (id, x, z, rotY = 0, scale = 1) => {
    const gltf = assets.prop[id]
    if (!gltf) return
    const obj = gltf.scene.clone()
    obj.position.set(x, 0, z)
    obj.rotation.y = rotY
    obj.scale.setScalar(scale)
    scene.add(obj)
  }

  // Far side (top of the screen) – big stuff.
  place('Container_Green', 3.2, -4.2, 0)
  place('Vehicle_Truck', 19.8, -4.6, Math.PI / 2 + 0.15)
  place('WaterTower', 26.5, -7, 0, 1.1)
  place('Barrel', 6.8, -2.6)
  place('Barrel', 7.5, -3.1, 0.6)
  place('Wheels_Stack', 15.9, -2.8)
  place('PlasticBarrier', 12, -2.4)
  place('Pipes', -3.5, -4.5, 0.4)

  // Left side.
  place('Container_Red', -4.6, 12.8, Math.PI / 2)
  place('TrafficBarrier_1', -2.2, 4.4, Math.PI / 2)
  place('TrafficBarrier_1', -2.2, 10.6, Math.PI / 2)
  place('TrashBag_1', -2.1, 1.8)
  place('TrashBag_2', -2.6, 2.6, 1.2)
  place('FireHydrant', -1.8, 13.4)

  // Right side.
  place('Vehicle_Pickup', 27.6, 1.6, 0.25)
  place('Vehicle_Sports', 27.4, 13.2, -0.2)
  place('TrafficBarrier_1', 26.2, 7.5, Math.PI / 2)
  place('Pallet', 26.4, 4.9, 0.3)
  place('Couch', 28.8, 8.6, -Math.PI / 2)

  // Near side (bottom of the screen) – low props only.
  place('TrafficCone_1', 6.5, 16.6)
  place('TrafficCone_1', 7.6, 17, 0.4)
  place('TrafficCone_1', 16.4, 16.7, 0.8)
  place('TrashBag_1', 21.8, 17)
  place('Barrel', 2.4, 17.2)

  // Street lamps at the corners (the light sources themselves are in buildLights).
  place('StreetLights', -1.2, -1.2, Math.PI / 4)
  place('StreetLights', ARENA.width + 1.2, -1.2, -Math.PI / 4)
}
