import type { FC } from 'react'

/**
 * Balanced 3-point + hemisphere studio lighting rig:
 * - Soft ambient & hemisphere fill so dark navy surfaces never crush to black
 * - Warm key light emphasizing gold metals & casting 2048x2048 soft shadows
 * - Cool royal-blue fill light enhancing blue pieces & steel trim
 * - Subtle rear rim light separating pieces & ring ropes from the arena backdrop
 */
export const Lighting: FC = () => {
  return (
    <>
      <ambientLight color="#dce8ff" intensity={0.45} />

      <hemisphereLight
        color="#a6cbff"
        groundColor="#1a2947"
        intensity={0.75}
      />

      {/* Warm key light casting crisp, soft shadows across the 8x8 board & ring */}
      <directionalLight
        position={[8, 16, 10]}
        intensity={2.1}
        color="#fff2d9"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.00025}
        shadow-normalBias={0.025}
      />

      {/* Cool royal-blue fill light */}
      <directionalLight
        position={[-10, 11, -9]}
        intensity={0.65}
        color="#7ab2ff"
      />

      {/* Subtle warm rim light for silhouette separation */}
      <directionalLight
        position={[0, 8, -13]}
        intensity={0.45}
        color="#ffd9a0"
      />
    </>
  )
}
