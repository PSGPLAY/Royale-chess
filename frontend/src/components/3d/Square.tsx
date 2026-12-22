import type { FC } from 'react'
import { useRef, useState } from 'react'
import type * as THREE from 'three'
import type { BoardSquareInfo, BoardTheme } from '../../types/chess'
import { TILE_SIZE, TILE_HEIGHT } from '../../utils/boardCoordinates'
import { gameStore } from '../../state/gameStore'
import { boardStore } from '../../state/boardStore'

interface SquareProps {
  square: BoardSquareInfo
  theme: BoardTheme
  transparentBase?: boolean
  isSelected: boolean
  isTarget: boolean
  isLastMove?: boolean
  isCaptureTarget?: boolean
  isPlacementSquare?: boolean
}

/**
 * 3D Square tile with tactile beveling, hover highlight,
 * reference-accurate 4-corner selection brackets, and stylized blue 'X' move indicators.
 */
export const Square: FC<SquareProps> = ({
  square,
  theme,
  transparentBase = false,
  isSelected,
  isTarget,
  isLastMove,
  isCaptureTarget,
  isPlacementSquare,
}) => {
  const [isHovered, setIsHovered] = useState(false)
  const meshRef = useRef<THREE.Mesh>(null)

  // Color selection
  let baseColor = square.isDark ? theme.darkSquareColor : theme.lightSquareColor

  if (isSelected) {
    baseColor = theme.selectedSquareColor
  } else if (isTarget && isCaptureTarget) {
    baseColor = transparentBase ? '#ef4444' : (square.isDark ? '#991b1b' : '#fca5a5')
  } else if (isTarget) {
    baseColor = transparentBase ? '#3b82f6' : (square.isDark ? '#2563eb' : '#93c5fd')
  } else if (isPlacementSquare) {
    baseColor = square.isDark ? '#59381c' : '#faedcc'
  } else if (isLastMove) {
    baseColor = square.isDark ? '#a8784e' : '#f7e3c3'
  } else if (isHovered) {
    baseColor = square.isDark ? theme.darkSquareHover : theme.lightSquareHover
  }

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    gameStore.handleSquareClick(square.name)
  }

  const handlePointerOver = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    setIsHovered(true)
    boardStore.setHoveredSquare(square.name)
  }

  const handlePointerOut = () => {
    setIsHovered(false)
    boardStore.setHoveredSquare(null)
  }

  const tileWidth = TILE_SIZE * 0.985
  const halfHeight = TILE_HEIGHT / 2

  const isHighlighted = Boolean(isSelected || isTarget || isPlacementSquare || isLastMove || isHovered)

  return (
    <group position={square.worldPosition}>
      {/* Physical 3D Tile Mesh (transparent hit/highlight overlay when GLB board is active) */}
      <mesh
        ref={meshRef}
        position={[0, transparentBase ? TILE_HEIGHT + 0.002 : halfHeight, 0]}
        rotation={transparentBase ? [-Math.PI / 2, 0, 0] : [0, 0, 0]}
        receiveShadow={!transparentBase}
        castShadow={!transparentBase}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {transparentBase ? (
          <>
            <planeGeometry args={[tileWidth, tileWidth]} />
            <meshStandardMaterial
              color={baseColor}
              transparent
              opacity={isHighlighted ? 0.42 : 0}
              depthWrite={false}
              roughness={0.65}
            />
          </>
        ) : (
          <>
            <boxGeometry args={[tileWidth, TILE_HEIGHT, tileWidth]} />
            <meshStandardMaterial
              color={baseColor}
              roughness={0.65}
              metalness={0.05}
            />
          </>
        )}
      </mesh>

      {/* Selected Tile: Stylized Corner Brackets (matching reference C3 selection) */}
      {isSelected && (
        <group position={[0, TILE_HEIGHT + 0.01, 0]}>
          <BracketCorner posX={-0.5} posZ={-0.5} rotY={0} />
          <BracketCorner posX={0.5} posZ={-0.5} rotY={-Math.PI / 2} />
          <BracketCorner posX={0.5} posZ={0.5} rotY={Math.PI} />
          <BracketCorner posX={-0.5} posZ={0.5} rotY={Math.PI / 2} />
        </group>
      )}

      {/* Target Move Tile: Blue 'O' Ring for moves, Crimson Capture Ring + Brackets for captures */}
      {isTarget && !isCaptureTarget && (
        <group position={[0, TILE_HEIGHT + 0.016, 0]}>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.24, 0.38, 32]} />
            <meshStandardMaterial
              color="#2563eb"
              emissive="#1d4ed8"
              emissiveIntensity={0.45}
              roughness={0.25}
              metalness={0.1}
            />
          </mesh>
        </group>
      )}

      {isTarget && isCaptureTarget && (
        <group position={[0, TILE_HEIGHT + 0.018, 0]}>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.42, 0.56, 32]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={0.85}
              roughness={0.25}
            />
          </mesh>
          <BracketCorner posX={-0.5} posZ={-0.5} rotY={0} color="#ef4444" emissive="#dc2626" />
          <BracketCorner posX={0.5} posZ={-0.5} rotY={-Math.PI / 2} color="#ef4444" emissive="#dc2626" />
          <BracketCorner posX={0.5} posZ={0.5} rotY={Math.PI} color="#ef4444" emissive="#dc2626" />
          <BracketCorner posX={-0.5} posZ={0.5} rotY={Math.PI / 2} color="#ef4444" emissive="#dc2626" />
        </group>
      )}

      {/* Royal Mode: Deployment Placement Ring */}
      {isPlacementSquare && (
        <group position={[0, TILE_HEIGHT + 0.015, 0]}>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.34, 0.46, 24]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#f59e0b"
              emissiveIntensity={0.6}
              roughness={0.2}
            />
          </mesh>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.12, 16]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#f59e0b"
              emissiveIntensity={0.7}
            />
          </mesh>
        </group>
      )}
    </group>
  )
}

function BracketCorner({
  posX,
  posZ,
  rotY,
  color = '#2d72d9',
  emissive = '#1b4991',
}: {
  posX: number
  posZ: number
  rotY: number
  color?: string
  emissive?: string
}) {
  const span = 0.55 * TILE_SIZE
  const thickness = 0.08
  const length = 0.32
  const height = 0.05

  return (
    <group position={[posX * span, 0, posZ * span]} rotation={[0, rotY, 0]}>
      {/* Horizontal segment */}
      <mesh position={[length / 2, height / 2, 0]}>
        <boxGeometry args={[length, height, thickness]} />
        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={0.5} />
      </mesh>
      {/* Vertical segment */}
      <mesh position={[0, height / 2, length / 2]}>
        <boxGeometry args={[thickness, height, length]} />
        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={0.5} />
      </mesh>
    </group>
  )
}
