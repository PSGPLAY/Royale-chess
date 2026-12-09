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

import { useRoyalModeStore } from '../../royal/royalModeStore'
import { Crown, Hand, Flag } from 'lucide-react'

const GameScreen: FC = () => {
  const { turn, isCheck, isCheckmate, isDraw, lastMove, capturedPieces, gameOver, pendingPromotion } =
    useGameStore()
  const { gameMode } = useRoyalModeStore()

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
        {gameMode === 'royal' && (
          <aside className="rc-game-rules-card" aria-label="Battle Rules">
            <div className="rc-game-rules-title">
              <Crown size={15} className="rc-rules-crown" />
              <span>Battle Rules</span>
            </div>
            <ul className="rc-game-rules-list">
              <li>
                <span className="rc-rule-dot gold">★</span>
                <span>Recruit troops from the shop below using Gold Coins.</span>
              </li>
              <li>
                <span className="rc-rule-dot blue"><Hand size={12} /></span>
                <span>Click any square on the board to inspect coordinates.</span>
              </li>
              <li>
                <span className="rc-rule-dot red"><Flag size={12} /></span>
                <span>Capture the enemy King to claim victory!</span>
              </li>
            </ul>
          </aside>
        )}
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
