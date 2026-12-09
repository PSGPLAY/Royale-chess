import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Group, Object3D } from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
const cache = new Map<string, Promise<GLTF>>()

export function loadModel(url: string): Promise<GLTF> {
  let request = cache.get(url)
  if (!request) {
    request = loader.loadAsync(url)
    cache.set(url, request)
    request.catch(() => cache.delete(url))
  }
  return request
}

export async function cloneModel(url: string): Promise<Group> {
  const gltf = await loadModel(url)
  return cloneSkeleton(gltf.scene) as Group
}

export function setTeamMaterials(root: Object3D, color: string): void {
  root.traverse((node) => {
    if (!(node as { isMesh?: boolean }).isMesh) return
    const mesh = node as Object3D & { material: import('three').Material | import('three').Material[] }
    const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((material) => material.clone())
    mesh.material = Array.isArray(mesh.material) ? materials : materials[0]
    for (const material of materials) {
      if (material.name.toLowerCase().includes('team')) {
        const mat = material as import('three').MeshStandardMaterial
        mat.color.set(color)
      }
    }
  })
}

export function clearModelCache(): void {
  for (const promise of cache.values()) {
    void promise.then(({ scene }) => scene.traverse((node) => {
      const mesh = node as import('three').Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose()
    })).catch(() => undefined)
  }
  cache.clear()
}
