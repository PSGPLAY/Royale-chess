import type { FC } from 'react'
import { useMemo } from 'react'
import { Square } from './Square'
import { BoardCoordinates } from './BoardCoordinates'
import { BoardEnvironment } from './BoardEnvironment'
import { AnimatedPiece } from './AnimatedPiece'
import {
  generateBoardSquares,
  PIRATE_COVE_THEME,
  BOARD_SIZE,
  TILE_SIZE,
  TILE_HEIGHT,
} from '../../utils/boardCoordinates'
import { useGameStore } from '../../state/gameStore'
import { useBoardStore } from '../../state/boardStore'
import { useRoyalModeStore } from '../../royal/royalModeStore'
import { useEquippedThemeId } from './themes/themeStore'
import { BUILT_IN_THEMES } from './themes/registry'
import { GLBModel } from './themes/GLBModel'
import { useMultiplayerStore } from '../../state/multiplayerStore'

const HIDDEN_BOARD_NODES = ['Circle', 'Circle.001']
const FLAT_BOARD_NODES = ['Board_Squares_Dark', 'Board_Squares_Light', 'Ring_Canvas']

export const Chessboard: FC = () => {
  const squares = useMemo(() => generateBoardSquares(), [])
  const { pieces, selectedSquare, validMoves, lastMove, animatingPiece } = useGameStore()
  const { showLabels } = useBoardStore()
  const { placementSquares, selectedShopPiece } = useRoyalModeStore()
  const equippedThemeId = useEquippedThemeId()
  const { isOnlineMatch, activeMatch } = useMultiplayerStore()
  const themeId = isOnlineMatch && activeMatch?.status === 'completed'
    ? (activeMatch.winner === 'w' ? activeMatch.white_theme_id : activeMatch.winner === 'b' ? activeMatch.black_theme_id : 'classic-code')
    : equippedThemeId
  const theme = BUILT_IN_THEMES.find((item) => item.theme_id === themeId)

  // Squares occupied by pieces
  const occupiedSquares = useMemo(() => new Set(pieces.map((p) => p.square)), [pieces])

  const isGlbBoard = Boolean(theme?.theme_id === 'boxing' && theme.assets.board)

  return (
    <group position={[0, 0, 0]}>
      {/* 1. Surrounding 3D Environment (GLB arena + Royal Navy podium, or Pirate Cove) */}
      {isGlbBoard && theme?.assets.board ? (
        <>
          <GLBModel
            url={theme.assets.board}
            scale={TILE_SIZE}
            anchorOrigin={false}
            hideNodes={HIDDEN_BOARD_NODES}
            flatSurfaceNodes={FLAT_BOARD_NODES}
            position={[0, TILE_HEIGHT - 1.55 * TILE_SIZE, 0]}
          />
          {/* Deep Royal-Navy Arena Foundation replacing the raw black ground discs */}
          <group position={[0, TILE_HEIGHT - 1.55 * TILE_SIZE - 0.15, 0]}>
            <mesh position={[0, 0, 0]} receiveShadow>
              <cylinderGeometry args={[12.4, 13.1, 0.35, 64]} />
              <meshStandardMaterial color="#102042" roughness={0.62} metalness={0.18} />
            </mesh>
            <mesh position={[0, -0.22, 0]} receiveShadow>
              <cylinderGeometry args={[14.2, 14.9, 0.25, 64]} />
              <meshStandardMaterial color="#091329" roughness={0.75} metalness={0.12} />
            </mesh>
            <mesh position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[12.42, 0.07, 12, 72]} />
              <meshStandardMaterial color="#d49b35" roughness={0.28} metalness={0.82} />
            </mesh>
          </group>
        </>
      ) : (
        <BoardEnvironment />
      )}

      {/* 2. Solid Wooden Board Frame Tray (classic theme only) */}
      {!isGlbBoard && (
        <mesh position={[0, TILE_HEIGHT / 2 - 0.05, 0]} receiveShadow castShadow>
          <boxGeometry args={[BOARD_SIZE + 0.9, TILE_HEIGHT + 0.06, BOARD_SIZE + 0.9]} />
          <meshStandardMaterial color="#422513" roughness={0.7} />
        </mesh>
      )}

      {/* 3. The 64 Board Checkered Squares */}
      <group position={[0, 0, 0]}>
        {squares.map((sq) => {
          const isSelected = selectedSquare === sq.name
          const isTarget = validMoves.includes(sq.name)
          const isLast = lastMove?.from === sq.name || lastMove?.to === sq.name
          const isCapture = isTarget && occupiedSquares.has(sq.name)
          const isPlacement = selectedShopPiece !== null && placementSquares.includes(sq.name)

          return (
            <Square
              key={sq.name}
              square={sq}
              theme={PIRATE_COVE_THEME}
              transparentBase={isGlbBoard}
              isSelected={isSelected}
              isTarget={isTarget}
              isLastMove={isLast}
              isCaptureTarget={isCapture}
              isPlacementSquare={isPlacement}
            />
          )
        })}
      </group>

      {/* 4. Board Coordinate Labels (A-H, 1-8) */}
      <BoardCoordinates visible={showLabels} />

      {/* 5. The Live Animated 3D Chess Pieces */}
      <group position={[0, 0, 0]}>
        {pieces.map((piece) => (
          <AnimatedPiece
            key={piece.id}
            piece={piece}
            isSelected={selectedSquare === piece.square}
            animatingPiece={animatingPiece}
          />
        ))}
      </group>
    </group>
  )
}
