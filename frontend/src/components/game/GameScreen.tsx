import type { FC } from 'react'
import { useEffect } from 'react'
import { BoardScene } from '../3d/BoardScene'
import { GameHeader } from '../ui/GameHeader'
import { PlayerBanners } from '../ui/PlayerBanners'
import { GameHUD } from '../ui/GameHUD'
import { GameOverModal } from '../ui/GameOverModal'
import { PromotionModal } from '../ui/PromotionModal'
import { MoveHistoryPanel } from '../ui/MoveHistoryPanel'
import { MatchChatPanel } from '../ui/MatchChatPanel'
import { useGameStore } from '../../state/gameStore'
import { useGameAudio } from '../../audio/useGameAudio'
import { audioSettingsStore } from '../../audio/audioSettingsStore'

const GameScreen: FC = () => {
  const { turn, isCheck, isCheckmate, isDraw, lastMove, capturedPieces, gameOver, pendingPromotion } =
    useGameStore()

  useGameAudio({
    turn,
    isCheck,
    isCheckmate,
    isDraw,
    lastMove,
    capturedPieces,
    gameOver,
    pendingPromotion,
  })

  useEffect(() => {
    audioSettingsStore.startAmbientIfEnabled()
    return () => audioSettingsStore.stopAmbient()
  }, [])

  return (
    <div className="game-container">
      <div className="canvas-wrapper">
        <BoardScene />
      </div>
      <div className="ui-overlay">
        <GameHeader />
        <PlayerBanners />
        <GameHUD />
      </div>
      <GameOverModal />
      <MoveHistoryPanel />
      <MatchChatPanel />
      <PromotionModal />
    </div>
  )
}

export default GameScreen
