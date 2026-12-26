import type { FC } from 'react'
import { Trophy, RotateCcw, Eye, Skull, Scale, Home, Swords, Star, CheckCircle2 } from 'lucide-react'
import { useGameStore, gameStore } from '../../state/gameStore'
import { useMultiplayerStore, multiplayerStore } from '../../state/multiplayerStore'
import { useNavigationStore, navigationStore } from '../../state/appNavigationStore'
import { useAuthStore } from '../../state/authStore'
import { audioEngine } from '../../audio/audioEngine'

const MODE_DISPLAY_NAMES: Record<string, string> = {
  ranked_royale: 'Royale Ranked',
  royale: 'Royale Strategy',
  unranked_royale: 'Royale Casual',
  ranked_normal: 'Classic Ranked',
  normal: 'Classic Normal',
  unranked_normal: 'Classic Casual',
  pvp_royale: 'Royale Pass & Play',
  pvp_normal: 'Classic Pass & Play',
}

function getLeagueName(trophies: number): string {
  if (trophies >= 2500) return 'Legend League'
  if (trophies >= 2000) return 'Champion League'
  if (trophies >= 1700) return 'Grandmaster League'
  if (trophies >= 1400) return 'Master League'
  if (trophies >= 1100) return 'Diamond League'
  if (trophies >= 850) return 'Ruby League'
  if (trophies >= 600) return 'Platinum League'
  if (trophies >= 400) return 'Gold League'
  if (trophies >= 200) return 'Silver League'
  return 'Bronze League'
}

/**
 * Victory / Game Over Popup Modal
 * Displays the winner, how they won (Checkmate, Stalemate, Draw), match stats,
 * and prominent action buttons to play again in the respective mode or return to the main menu.
 */
export const GameOverModal: FC = () => {
  const { gameOver } = useGameStore()
  const { isOnlineMatch, activeMatch, myRole } = useMultiplayerStore()
  const { activeModeId } = useNavigationStore()
  const { user } = useAuthStore()

  if (!gameOver) return null

  const isBlueWin = gameOver.winner === 'w'
  const isRedWin = gameOver.winner === 'b'
  const isDraw = gameOver.winner === 'draw'

  const hasKnownRole = isOnlineMatch && (myRole === 'w' || myRole === 'b')
  const isMyWin = hasKnownRole && gameOver.winner === myRole
  const isMyLoss = hasKnownRole && !isDraw && gameOver.winner !== myRole

  const bannerClass = hasKnownRole
    ? (isMyWin ? 'blue-win' : isMyLoss ? 'red-win' : 'draw-win')
    : (isBlueWin ? 'blue-win' : isRedWin ? 'red-win' : 'draw-win')

  const outcomeSubtitle = isDraw
    ? 'BATTLE CONCLUDED'
    : hasKnownRole
      ? (isMyWin ? 'VICTORY' : 'DEFEAT')
      : 'VICTORY ACHIEVED'

  const outcomeHeadline = isDraw
    ? 'MATCH DRAW!'
    : hasKnownRole
      ? (isMyWin ? 'YOU WIN!' : 'YOU LOST!')
      : gameOver.winnerTitle

  const currentMode = isOnlineMatch
    ? (activeMatch?.mode || 'ranked_royale')
    : (activeModeId || 'pvp_royale')

  const modeTitle = MODE_DISPLAY_NAMES[currentMode] || (currentMode.includes('royale') ? 'Royale Mode' : 'Classic Chess')
  const isRoyaleMode = currentMode.includes('royale')
  const isRankedOnline = isOnlineMatch && (currentMode === 'royale' || currentMode === 'ranked_royale' || currentMode === 'ranked_normal') && Boolean(user)
  const totalTrophies = user
    ? (isRoyaleMode ? user.royale_rating : user.normal_rating) ?? user.rating_elo ?? 0
    : 0
  const leagueName = getLeagueName(totalTrophies)

  const matchTrophyDelta = hasKnownRole
    ? (myRole === 'w' ? activeMatch?.white_trophy_delta : activeMatch?.black_trophy_delta)
    : undefined
  const formattedDelta = typeof matchTrophyDelta === 'number'
    ? (matchTrophyDelta > 0 ? `+${matchTrophyDelta}` : `${matchTrophyDelta}`)
    : null

  const handleNewGame = async () => {
    audioEngine.playButtonClick()

    if (isOnlineMatch) {
      const modeToSearch = activeMatch?.mode || 'ranked_royale'
      // 1. Leave current match connection cleanly
      await multiplayerStore.leaveMatch()
      // 2. Dismiss game over & reset local state
      gameStore.dismissGameOverModal()
      gameStore.resetGame()
      // 3. Return to landing & start matchmaking for the exact same online mode
      navigationStore.returnToLanding()
      multiplayerStore.startMatchmaking(modeToSearch)
    } else {
      // Offline / Pass & Play: Relaunch with the exact same mode definition
      gameStore.dismissGameOverModal()
      navigationStore.launchGame(activeModeId || 'pvp_royale')
    }
  }

  const handleMainMenu = async () => {
    audioEngine.playButtonClick()
    if (isOnlineMatch) {
      await multiplayerStore.leaveMatch()
    }
    gameStore.dismissGameOverModal()
    gameStore.resetGame()
    navigationStore.returnToLanding()
  }

  const handleReviewBoard = () => {
    audioEngine.playButtonClick()
    gameStore.dismissGameOverModal()
  }

  return (
    <div className="game-over-overlay">
      <div className={`game-over-card ${bannerClass}`}>
        {/* Glow effect backdrop */}
        <div className="card-glow" />

        {/* 1. Header Trophy / Faction Crest */}
        <div className="trophy-wrapper">
          {((hasKnownRole && isMyWin) || (!hasKnownRole && isBlueWin)) && <Trophy size={38} className="victory-icon blue" />}
          {((hasKnownRole && isMyLoss) || (!hasKnownRole && isRedWin)) && <Skull size={38} className="victory-icon red" />}
          {isDraw && <Scale size={38} className="victory-icon draw" />}
          <span className="trophy-star-badge" aria-hidden="true">
            <Star size={12} fill="currentColor" strokeWidth={2} />
          </span>
        </div>

        {/* 2. Winner Announcement */}
        <div className="announcement-block">
          <span className="victory-subtitle">
            {outcomeSubtitle}
          </span>
          <h2 className="winner-headline">{outcomeHeadline}</h2>
          <div className="win-reason-badge">
            <CheckCircle2 size={13} />
            <span>By {gameOver.reason}</span>
          </div>
        </div>

        {/* 2b. Ranked Trophy Summary */}
        {isRankedOnline && (
          <div className="game-over-trophy-card">
            <div className="gotc-left">
              <div className="gotc-icon">
                <Trophy size={18} />
              </div>
              <div className="gotc-info">
                <strong className="gotc-title">
                  {formattedDelta !== null ? `${formattedDelta} Trophies` : `${totalTrophies.toLocaleString()} Trophies`}
                </strong>
                <span className="gotc-sub">
                  Total: {totalTrophies.toLocaleString()} • {leagueName}
                </span>
              </div>
            </div>
            <span className="gotc-pill">{leagueName.replace(' League', '').toUpperCase()}</span>
          </div>
        )}

        {/* 3. Match Stats */}
        <div className="match-stats-row">
          <div className="stat-box">
            <span className="stat-label">TOTAL MOVES</span>
            <span className="stat-value">{gameOver.movesCount}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">GAME MODE</span>
            <span className="stat-value">{modeTitle}</span>
          </div>
        </div>

        {/* 4. Action Buttons */}
        <div className="modal-actions-container">
          {/* Primary Action: Search respective mode or play again */}
          <button
            className="btn-primary-newgame"
            onClick={handleNewGame}
          >
            {isOnlineMatch ? <Swords size={18} /> : <RotateCcw size={18} />}
            <span>{isOnlineMatch ? `Find Next Match (${modeTitle})` : `Play Again (${modeTitle})`}</span>
          </button>

          {/* Secondary Actions: Main Menu & Review Board */}
          <div className="modal-secondary-actions-row">
            <button
              className="btn-secondary-menu"
              onClick={handleMainMenu}
              title="Return to Main Menu"
            >
              <Home size={16} />
              <span>Main Menu</span>
            </button>

            <button
              className="btn-secondary-review"
              onClick={handleReviewBoard}
              title="Inspect Final Board Position"
            >
              <Eye size={16} />
              <span>Review Board</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

