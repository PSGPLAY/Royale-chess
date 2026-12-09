import type { FC } from 'react'
import { useEffect, useState } from 'react'
import { Box3, Group, Vector3 } from 'three'
import { cloneModel } from './modelCache'

interface GLBModelProps {
  url: string
  position?: [number, number, number]
  fitSize?: number
  scale?: number
  anchorOrigin?: boolean
}

export const GLBModel: FC<GLBModelProps> = ({
  url,
  position = [0, 0, 0],
  fitSize,
  scale,
  anchorOrigin = true,
}) => {
  const [loaded, setLoaded] = useState<{ url: string; model: Group } | null>(null)

  useEffect(() => {
    let active = true
    let instance: Group | null = null
    cloneModel(url).then((loadedModel) => {
      if (!active) return
      instance = loadedModel
      instance.traverse((object) => {
        const mesh = object as typeof object & { isMesh?: boolean; material?: import('three').Material | import('three').Material[] }
        if (!mesh.isMesh || !mesh.material) return
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map((material) => material.clone()) : mesh.material.clone()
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
        const mesh = object as typeof object & { isMesh?: boolean; material?: import('three').Material | import('three').Material[] }
        if (mesh.isMesh && mesh.material) {
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose()
        }
      })
    }
  }, [url, fitSize, scale, anchorOrigin])

  const model = loaded?.url === url ? loaded.model : null
  return model ? (
    <group position={position}>
      <primitive object={model} />
    </group>
  ) : null
}
