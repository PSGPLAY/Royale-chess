import type { FC } from 'react'
import { useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { Chessboard } from './Chessboard'
import { Lighting } from './Lighting'
import { useMultiplayerStore } from '../../state/multiplayerStore'
import { useBoardStore } from '../../state/boardStore'

function ResponsiveFog() {
  const { size } = useThree()
  const aspect = size.width / Math.max(size.height, 1)
  const zoomMultiplier = aspect < 1 ? Math.max(1, 1.14 / aspect) : 1

  return <fog attach="fog" args={['#0b162c', 32 * zoomMultiplier, 68 * zoomMultiplier]} />
}

/**
 * Applies the selected camera mode:
 * - 'locked' (default): Elevated tactical 3D angle framing all 64 squares & ring
 * - 'topDown': Classic overhead view
 * - 'free': Sets initial position then lets OrbitControls take over
 */
function CameraController() {
  const { camera, size } = useThree()
  const { isOnlineMatch, myRole } = useMultiplayerStore()
  const { cameraMode } = useBoardStore()
  const isFlipped = isOnlineMatch && myRole === 'b'

  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1)
    const zoomMultiplier = aspect < 1 ? Math.max(1, 1.14 / aspect) : 1
    camera.far = 120 * zoomMultiplier

    if (cameraMode === 'topDown') {
      const targetY = 25.5 * zoomMultiplier
      const targetZ = (isFlipped ? -2.2 : 2.2) * zoomMultiplier
      camera.position.set(0, targetY, targetZ)
      camera.up.set(0, 1, 0)
      camera.lookAt(0, 0, 0)
    } else {
      const targetY = 15.2 * zoomMultiplier
      const targetZ = (isFlipped ? -16.2 : 16.2) * zoomMultiplier
      camera.position.set(0, targetY, targetZ)
      camera.up.set(0, 1, 0)
      camera.lookAt(0, 0.35, isFlipped ? 0.25 : -0.25)
    }
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height, isFlipped, cameraMode])

  if (cameraMode === 'free') {
    return (
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        target={[0, 0.35, 0]}
        minDistance={8}
        maxDistance={38}
        maxPolarAngle={Math.PI / 2 - 0.08}
      />
    )
  }

  return null
}

/**
 * Main 3D Canvas Scene for Royal Chess:
 * - Consistent sRGB + ACESFilmic color management
 * - Procedural studio IBL (<Environment>) for metallic gold & steel reflections
 * - Atmospheric fog blending into the deep royal-navy arena backdrop
 */
export const BoardScene: FC = () => {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0, 15.2, 16.2],
          fov: 38,
          near: 0.1,
          far: 120,
        }}
        gl={{
          alpha: true,
          antialias: true,
          outputColorSpace: THREE.SRGBColorSpace,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
      >
        {/* Subtle atmospheric depth fog matching deep royal-navy arena, scaled with camera zoom */}
        <ResponsiveFog />

        {/* Lightweight procedural studio environment map for metallic reflections */}
        <Environment resolution={256} frames={1}>
          <color attach="background" args={['#0e1b36']} />
          {/* Overhead soft sky studio panel */}
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#e2eeff"
            scale={[18, 18, 1]}
            position={[0, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          {/* Warm gold key reflection panel */}
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#ffe5b4"
            scale={[10, 8, 1]}
            position={[10, 7, 10]}
            target={[0, 0, 0]}
          />
          {/* Cool royal-blue fill reflection panel */}
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#6ea8ff"
            scale={[12, 8, 1]}
            position={[-12, 6, -8]}
            target={[0, 0, 0]}
          />
          {/* Subtle warm bounce from below */}
          <Lightformer
            form="ring"
            intensity={0.7}
            color="#2b4578"
            scale={16}
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </Environment>

        {/* Ambient & Directional Lighting Rig */}
        <Lighting />

        {/* Camera Controller (Locked default, Free Orbit, or Top-Down) */}
        <CameraController />

        {/* The 3D Checkered Board & Environment */}
        <Chessboard />
      </Canvas>
    </div>
  )
}
