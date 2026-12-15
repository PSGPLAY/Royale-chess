import type { FC } from 'react'
import { useEffect, useState } from 'react'
import { Box3, Group, Vector3 } from 'three'
import type { Material, Mesh, MeshStandardMaterial } from 'three'
import { cloneModel } from './modelCache'

interface GLBModelProps {
  url: string
  position?: [number, number, number]
  fitSize?: number
  scale?: number
  anchorOrigin?: boolean
  hideNodes?: string[]
  flatSurfaceNodes?: string[]
}

export const GLBModel: FC<GLBModelProps> = ({
  url,
  position = [0, 0, 0],
  fitSize,
  scale,
  anchorOrigin = true,
  hideNodes,
  flatSurfaceNodes,
}) => {
  const [loaded, setLoaded] = useState<{ url: string; model: Group } | null>(null)

  useEffect(() => {
    let active = true
    let instance: Group | null = null
    const hiddenSet = new Set(hideNodes ?? [])
    const flatSet = new Set(flatSurfaceNodes ?? [])

    cloneModel(url).then((loadedModel) => {
      if (!active) return
      instance = loadedModel
      instance.traverse((object) => {
        if (hiddenSet.has(object.name)) {
          object.visible = false
          return
        }
        const mesh = object as Mesh
        if (!mesh.isMesh || !mesh.material) return

        const isFlatSurface = flatSet.has(object.name)
        mesh.castShadow = !isFlatSurface
        mesh.receiveShadow = true

        const cloneAndTuneMaterial = (mat: Material): Material => {
          const cloned = mat.clone()
          const std = cloned as MeshStandardMaterial
          if ('envMapIntensity' in std) {
            std.envMapIntensity = (std.metalness ?? 0) > 0.4 ? 1.35 : 1.05
          }
          return cloned
        }

        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(cloneAndTuneMaterial)
          : cloneAndTuneMaterial(mesh.material)
      })

      if (scale !== undefined) {
        instance.scale.setScalar(scale)
      } else if (fitSize) {
        const bounds = new Box3().setFromObject(instance)
        const size = bounds.getSize(new Vector3())
        const maxDimension = Math.max(size.x, size.y, size.z) || 1
        instance.scale.setScalar(fitSize / maxDimension)
      }
      if (anchorOrigin) {
        const fitted = new Box3().setFromObject(instance)
        const center = fitted.getCenter(new Vector3())
        instance.position.set(-center.x, -fitted.min.y, -center.z)
      }
      setLoaded({ url, model: instance })
    }).catch(() => undefined)

    return () => {
      active = false
      instance?.traverse((object) => {
        const mesh = object as Mesh
        if (mesh.isMesh && mesh.material) {
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            material.dispose()
          }
        }
      })
    }
  }, [url, fitSize, scale, anchorOrigin, hideNodes, flatSurfaceNodes])

  const model = loaded?.url === url ? loaded.model : null
  return model ? (
    <group position={position}>
      <primitive object={model} />
    </group>
  ) : null
}
