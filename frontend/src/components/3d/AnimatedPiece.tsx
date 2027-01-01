import type { FC } from 'react'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PlacedChessPiece } from '../../types/chess'
import { squareToWorld, TILE_HEIGHT, TILE_SIZE } from '../../utils/boardCoordinates'
import { ChessPiece } from './pieces'
import { gameStore } from '../../state/gameStore'
import type { AnimatingPiece } from '../../state/gameStore'
import { useEquippedThemeId } from './themes/themeStore'
import { BUILT_IN_THEMES } from './themes/registry'
import { GLBModel } from './themes/GLBModel'
import { useMultiplayerStore } from '../../state/multiplayerStore'

interface AnimatedPieceProps {
  piece: PlacedChessPiece
  isSelected: boolean
  animatingPiece: AnimatingPiece | null
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

let cachedShadowTexture: THREE.CanvasTexture | null = null
function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (cachedShadowTexture) return cachedShadowTexture
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30)
  grad.addColorStop(0, 'rgba(4, 9, 20, 0.58)')
  grad.addColorStop(0.55, 'rgba(4, 9, 20, 0.28)')
  grad.addColorStop(1, 'rgba(4, 9, 20, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  cachedShadowTexture = new THREE.CanvasTexture(canvas)
  return cachedShadowTexture
}

/**
 * 3D Chess Piece with smooth cubic interpolation and parabolic jump arc
 */
export const AnimatedPiece: FC<AnimatedPieceProps> = ({
  piece,
  isSelected,
  animatingPiece,
}) => {
  const themeId = useEquippedThemeId()
  const { isOnlineMatch, activeMatch } = useMultiplayerStore()
  let visibleThemeId = themeId
  // During an active match, each player sees their own equipped theme on both sides.
  // Once the match is completed, the winner's theme is shown to both players.
  if (isOnlineMatch && activeMatch?.status === 'completed') {
    visibleThemeId = activeMatch.winner === 'w'
      ? activeMatch.white_theme_id
      : activeMatch.winner === 'b'
        ? activeMatch.black_theme_id
        : 'classic-code'
  }
  const theme = BUILT_IN_THEMES.find((item) => item.theme_id === visibleThemeId)
  const pieceName = ({ k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' } as const)[piece.type]
  const team = piece.color === 'w' ? 'blue' : 'red'
  const modelUrl = theme?.assets.teamPieces?.[pieceName]?.[team] || theme?.assets.pieces?.[pieceName]
  const groupRef = useRef<THREE.Group>(null)
  const isMoving = animatingPiece?.pieceId === piece.id

  const basePos = squareToWorld(piece.square, TILE_HEIGHT)
  const contactShadowTex = getContactShadowTexture()

  useFrame(() => {
    if (!groupRef.current) return

    if (isMoving && animatingPiece) {
      const elapsed = performance.now() - animatingPiece.startTime
      const linearProgress = Math.min(1, Math.max(0, elapsed / animatingPiece.duration))
      const progress = easeInOutCubic(linearProgress)

      // Linear interpolation between starting position and target position
      const x = THREE.MathUtils.lerp(animatingPiece.fromPos[0], animatingPiece.toPos[0], progress)
      const z = THREE.MathUtils.lerp(animatingPiece.fromPos[2], animatingPiece.toPos[2], progress)

      // Parabolic jump arc: lifts the piece during transit like a real player moving it
      const jumpHeight = Math.sin(progress * Math.PI) * 0.45
      const y = TILE_HEIGHT + jumpHeight

      groupRef.current.position.set(x, y, z)
    } else {
      // Resting position (with slight float if selected)
      const targetY = isSelected ? TILE_HEIGHT + 0.28 : TILE_HEIGHT
      groupRef.current.position.set(basePos[0], targetY, basePos[2])
    }
  })

  return (
    <group
      ref={groupRef}
      position={[basePos[0], basePos[1] + (isSelected ? 0.28 : 0), basePos[2]]}
      onClick={(e) => {
        e.stopPropagation()
        gameStore.handleSquareClick(piece.square)
      }}
    >
      {modelUrl ? <GLBModel url={modelUrl} scale={TILE_SIZE * (theme?.piece_scale ?? 1)} /> : <ChessPiece
        type={piece.type}
        color={piece.color}
        position={[0, 0, 0]}
        isSelected={false} // Position handled at group level
      />}
      {contactShadowTex && (
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.56, 24]} />
          <meshBasicMaterial map={contactShadowTex} transparent depthWrite={false} opacity={isSelected ? 0.45 : 0.85} />
        </mesh>
      )}
    </group>
  )
}

