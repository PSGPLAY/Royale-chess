import type { FC } from 'react'
import { useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Chessboard } from './Chessboard'
import { Lighting } from './Lighting'
import { useMultiplayerStore } from '../../state/multiplayerStore'

/**
 * Fixed ~44° tactical 3D camera angle so players see full character silhouettes,
 * clear rank depth, and the surrounding arena.
 * When playing online as Black/Red, camera flips to face from their side.
 */
function FixedTacticalCamera() {
  const { camera, size } = useThree()
  const { isOnlineMatch, myRole } = useMultiplayerStore()
  const isFlipped = isOnlineMatch && myRole === 'b'

  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1)
    // Scale distance on narrow/portrait viewports so the full 8x8 board fits horizontally.
    const zoomMultiplier = aspect < 1 ? Math.max(1, 1.12 / aspect) : 1
    const targetY = 16.5 * zoomMultiplier
    const targetZ = (isFlipped ? -17.5 : 17.5) * zoomMultiplier

    camera.position.set(0, targetY, targetZ)
    camera.up.set(0, 1, 0)
    camera.lookAt(0, 0.35, isFlipped ? 0.3 : -0.3)
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height, isFlipped])

  return null
}

/**
 * Main 3D Canvas Scene for Royal Chess:
 * Elevated ~44° tactical 3D view with transparent sky backdrop.
 */
export const BoardScene: FC = () => {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0, 16.5, 17.5],
          fov: 38,
          near: 0.1,
          far: 120,
        }}
        gl={{
          alpha: true,
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        {/* Ambient & Directional Lighting Rig */}
        <Lighting />

        {/* Fixed Tactical 3D Camera */}
        <FixedTacticalCamera />

        {/* The 3D Checkered Board & Environment */}
        <Chessboard />
      </Canvas>
    </div>
  )
}
