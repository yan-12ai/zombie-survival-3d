import { LoadingManager } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { CONFIG } from '../config.js'

const BASE = './assets/models'

export const ZOMBIE_MODELS = ['Basic', 'Arm', 'Chubby', 'Ribcage']

export const PROP_MODELS = [
  'Barrel',
  'Container_Green',
  'Container_Red',
  'TrafficBarrier_1',
  'TrafficCone_1',
  'TrashBag_1',
  'TrashBag_2',
  'Pallet',
  'Pipes',
  'PlasticBarrier',
  'StreetLights',
  'FireHydrant',
  'Wheels_Stack',
  'WaterTower',
  'Couch',
  'Vehicle_Pickup',
  'Vehicle_Sports',
  'Vehicle_Truck',
  'Blood_1',
  'Blood_2',
  'Blood_3',
]

/**
 * Loads every 3D model up front (≈11 MB of .glb files) and reports progress,
 * so the game never stutters mid-wave waiting for a download.
 */
export async function loadAssets(onProgress) {
  const manager = new LoadingManager()
  manager.onProgress = (_url, loaded, total) => onProgress(loaded / total)
  const loader = new GLTFLoader(manager)

  const jobs = [
    ...CONFIG.characters.map(({ id }) => ['character', id, `${BASE}/characters/${id}.glb`]),
    ...ZOMBIE_MODELS.map((id) => ['zombie', id, `${BASE}/zombies/${id}.glb`]),
    ...PROP_MODELS.map((id) => ['prop', id, `${BASE}/props/${id}.glb`]),
  ]

  const assets = { character: {}, zombie: {}, prop: {} }
  await Promise.all(
    jobs.map(async ([kind, id, url]) => {
      const gltf = await loader.loadAsync(url)
      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = kind !== 'prop' || !id.startsWith('Blood')
          obj.receiveShadow = true
        }
      })
      assets[kind][id] = gltf
    }),
  )
  return assets
}
