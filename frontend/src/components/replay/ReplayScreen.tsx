import type { FC } from 'react'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, Crown, Shield, Coins, Trophy,
  Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { BoardScene } from '../3d/BoardScene'
import { api } from '../../api/client'
import type { MatchData } from '../../api/client'
import { navigationStore, useNavigationStore } from '../../state/appNavigationStore'
import { gameStore, useGameStore } from '../../state/gameStore'
import { DEFAULT_ROYAL_CONFIG } from '../../royal/royalEconomyConfig'
import type { SquareName } from '../../types/chess'
import { audioEngine } from '../../audio/audioEngine'

const ROYAL_START_FEN = '4k3/8/8/8/8/8/8/4K3 w - - 0 1'
const NORMAL_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const ReplayScreen: FC = () => {
  const { replayMatch, replayMatchId } = useNavigationStore()
  const { turn } = useGameStore()

  const [fetchedMatch, setFetchedMatch] = useState<MatchData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)

  const match = replayMatch || (fetchedMatch?.id === replayMatchId ? fetchedMatch : null)

  // Fetch match by ID if user navigated directly to /watch/:matchId
  useEffect(() => {
    if (replayMatch || !replayMatchId) return
    let cancelled = false
    api.getMatch(replayMatchId)
      .then((data) => {
        if (!cancelled) {
          setFetchedMatch(data)
          setLoadError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Could not load match replay.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [replayMatch, replayMatchId])

  const moves = useMemo(() => match?.moves ?? [], [match])
  const isRoyale = Boolean(match?.mode.includes('royale'))
  const startFen = isRoyale ? ROYAL_START_FEN : NORMAL_START_FEN

  // Sync 3D board state whenever step or match changes
  useEffect(() => {
    if (!match) return
    const activeMove = step > 0 ? moves[step - 1] : null
    const fen = step === 0 ? startFen : activeMove?.fen_after || match.fen || startFen
    const fromSq = activeMove?.from_square && activeMove.from_square !== '--'
      ? (activeMove.from_square.toLowerCase() as SquareName)
      : null
    const toSq = activeMove?.to_square && activeMove.to_square !== '--'
      ? (activeMove.to_square.toLowerCase() as SquareName)
      : null
    const lastMove = fromSq && toSq ? { from: fromSq, to: toSq } : toSq ? { from: toSq, to: toSq } : null
    const statusText = step === 0
      ? 'Start of Match'
      : `Move ${step} / ${moves.length}${activeMove?.san ? ` • ${activeMove.san}` : ''}`

    gameStore.setReplaySnapshot(fen, isRoyale, lastMove, statusText)
  }, [match, moves, step, isRoyale, startFen])

  // Clean up replay mode on unmount
  useEffect(() => {
    return () => {
      gameStore.setReplayMode(false)
    }
  }, [])

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying || !match || step >= moves.length) return
    const timer = window.setTimeout(() => {
      setStep((prev) => {
        const next = Math.min(moves.length, prev + 1)
        if (next >= moves.length) setIsPlaying(false)
        return next
      })
    }, 1050)
    return () => window.clearTimeout(timer)
  }, [isPlaying, step, moves.length, match])

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setIsPlaying(false)
        setStep((s) => Math.max(0, s - 1))
      } else if (e.key === 'ArrowRight') {
        setIsPlaying(false)
        setStep((s) => Math.min(moves.length, s + 1))
      } else if (e.key === ' ') {
        e.preventDefault()
        setIsPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moves.length])

  // Pair moves for Chess.com-style Normal Chess move table
  const normalMovePairs = useMemo(() => {
    const pairs: Array<{
      moveNo: number
      white?: { idx: number; label: string }
      black?: { idx: number; label: string }
    }> = []
    for (let i = 0; i < moves.length; i += 2) {
      const wMove = moves[i]
      const bMove = moves[i + 1]
      pairs.push({
        moveNo: Math.floor(i / 2) + 1,
        white: wMove ? { idx: i + 1, label: wMove.san || wMove.to_square } : undefined,
        black: bMove ? { idx: i + 2, label: bMove.san || bMove.to_square } : undefined,
      })
    }
    return pairs
  }, [moves])

  if (!match) {
    return (
      <div className="game-container rc-replay-loading-screen">
        <div className="rc-replay-loading-card">
          <h3>{loadError ? 'Replay Unavailable' : 'Loading Match Replay...'}</h3>
          <p>{loadError || 'Preparing 3D board and match history.'}</p>
          <button
            className="btn-exit-menu"
            onClick={() => navigationStore.returnToLanding()}
          >
            <ArrowLeft size={15} />
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    )
  }

  const activeMove = step > 0 ? moves[step - 1] : null
  const whiteName = match.white_username || match.white_guest_name || (isRoyale ? 'Blue' : 'White')
  const blackName = match.black_username || match.black_guest_name || (isRoyale ? 'Red' : 'Black')
  const resultLabel =
    match.winner === 'w' ? '1 - 0' : match.winner === 'b' ? '0 - 1' : match.winner === 'draw' ? '½ - ½' : '—'

  // Resolve Royale Shop Snapshot for the current replay step
  const snapshot = activeMove?.shop_snapshot
  const whiteShopSlots =
    snapshot?.white_shop_slots && snapshot.white_shop_slots.length > 0
      ? snapshot.white_shop_slots
      : step === moves.length && match.white_shop_slots?.length
        ? match.white_shop_slots
        : ['p', 'n', 'b']
  const blackShopSlots =
    snapshot?.black_shop_slots && snapshot.black_shop_slots.length > 0
      ? snapshot.black_shop_slots
      : step === moves.length && match.black_shop_slots?.length
        ? match.black_shop_slots
        : ['p', 'n', 'b']
  const whiteCoins =
    snapshot?.white_coins !== undefined
      ? snapshot.white_coins
      : step === 0
        ? 4
        : step === moves.length
          ? match.white_coins
          : 4
  const blackCoins =
    snapshot?.black_coins !== undefined
      ? snapshot.black_coins
      : step === 0
        ? 4
        : step === moves.length
          ? match.black_coins
          : 4

  return (
    <div className="game-container">
      {/* Same 3D Board Canvas as GameScreen */}
      <div className="canvas-wrapper">
        <BoardScene />
      </div>

      <div className="ui-overlay">
        {/* 1. Top Header Bar */}
        <header className="game-header-banner">
          <div className="header-left-actions">
            <button
              className="btn-exit-menu"
              onClick={() => {
                audioEngine.playButtonClick()
                navigationStore.returnToLanding()
              }}
            >
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>

            <div className={`active-mode-badge ${isRoyale ? 'royal-badge' : 'normal-badge'}`}>
              {isRoyale ? <Crown size={14} /> : <Shield size={14} />}
              <span>{isRoyale ? 'Royale Replay' : 'Classic Chess Replay'}</span>
            </div>
          </div>

          <div className="header-status-group">
            <div className="status-pill">
              <span>
                {whiteName} vs {blackName} • {resultLabel}
              </span>
            </div>

            <div className="board-info-pill">
              <span className="label">Step:</span>
              <span className="value">{step} / {moves.length}</span>
            </div>

            <button
              className="btn-exit-menu"
              onClick={() => {
                audioEngine.playButtonClick()
                navigationStore.launchGame(isRoyale ? 'royale' : 'normal')
              }}
            >
              <span>Play New</span>
            </button>
          </div>
        </header>

        {/* 2. Left Player Banners */}
        <div className={`chess-player-banners-container ${isRoyale ? 'has-royal-shop' : ''}`}>
          {/* Top Banner: Red / Black */}
          <div className={`player-banner opponent-banner banner-red ${turn === 'b' ? 'active-turn' : ''}`}>
            <div className="banner-avatar-wrap">
              <div className="banner-avatar">
                <span className="avatar-flag">{isRoyale ? <Shield size={15} /> : <Shield size={15} />}</span>
              </div>
              {turn === 'b' && <div className="turn-pulse-dot" />}
            </div>
            <div className="banner-info">
              <div className="banner-name-row">
                <span className="banner-username">{blackName}</span>
                <span className="banner-elo-tag">
                  <Trophy size={11} /> {match.winner === 'b' ? 'Winner' : 'Black'}
                </span>
              </div>
              <div className="banner-meta-row">
                <span className="banner-team-badge">{isRoyale ? 'Crimson Red' : 'Black'}</span>
                {isRoyale && (
                  <span className="banner-coins-pill">
                    <Coins size={11} className="coin-icon" /> {blackCoins}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Banner: Blue / White */}
          <div className={`player-banner player-banner-bottom banner-blue ${turn === 'w' ? 'active-turn' : ''}`}>
            <div className="banner-avatar-wrap">
              <div className="banner-avatar">
                <span className="avatar-flag">{isRoyale ? <Crown size={15} /> : <Crown size={15} />}</span>
              </div>
              {turn === 'w' && <div className="turn-pulse-dot" />}
            </div>
            <div className="banner-info">
              <div className="banner-name-row">
                <span className="banner-username">{whiteName}</span>
                <span className="banner-elo-tag">
                  <Trophy size={11} /> {match.winner === 'w' ? 'Winner' : 'White'}
                </span>
              </div>
              <div className="banner-meta-row">
                <span className="banner-team-badge">{isRoyale ? 'Royal Blue' : 'White'}</span>
                {isRoyale && (
                  <span className="banner-coins-pill">
                    <Coins size={11} className="coin-icon" /> {whiteCoins}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Right Side Move List Card (Chess.com style for Normal, Action Log for Royale) */}
        <aside className="rc-replay-side-panel">
          <div className="rc-replay-side-head">
            <span>{isRoyale ? 'Battle Moves' : 'Moves'}</span>
            <span className="rc-replay-step-badge">{step} / {moves.length}</span>
          </div>

          {moves.length === 0 ? (
            <div className="rc-replay-moves-empty">
              No moves recorded for this match.
            </div>
          ) : isRoyale ? (
            <div className="rc-replay-royale-list">
              {moves.map((m, idx) => {
                const moveStep = idx + 1
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`rc-replay-royale-row ${step === moveStep ? 'active' : ''}`}
                    onClick={() => {
                      setIsPlaying(false)
                      setStep(moveStep)
                    }}
                  >
                    <span className="rr-num">{moveStep}.</span>
                    <span className={`rr-side ${m.player === 'w' ? 'blue' : 'red'}`}>
                      {m.player === 'w' ? 'B' : 'R'}
                    </span>
                    <span className="rr-desc">{m.description || m.san || m.to_square}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="rc-replay-classic-table">
              {normalMovePairs.map((pair) => (
                <div key={pair.moveNo} className="rc-replay-classic-row">
                  <span className="rc-move-no">{pair.moveNo}.</span>
                  <button
                    type="button"
                    className={`rc-move-cell ${step === pair.white?.idx ? 'active' : ''}`}
                    disabled={!pair.white}
                    onClick={() => {
                      if (!pair.white) return
                      setIsPlaying(false)
                      setStep(pair.white.idx)
                    }}
                  >
                    {pair.white?.label || ''}
                  </button>
                  <button
                    type="button"
                    className={`rc-move-cell ${step === pair.black?.idx ? 'active' : ''}`}
                    disabled={!pair.black}
                    onClick={() => {
                      if (!pair.black) return
                      setIsPlaying(false)
                      setStep(pair.black.idx)
                    }}
                  >
                    {pair.black?.label || ''}
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* 4. Bottom HUD Bar (Both Shops + Playback Controls in Royale, or Pure Playback Controls in Normal) */}
        <footer className={`game-hud-bar ${isRoyale ? 'has-royal-shop rc-replay-dual-shop-hud' : 'classic-hud'}`}>
          {isRoyale && (
            <div className="rc-replay-team-shop blue">
              <div className="rc-replay-shop-team-pill blue">
                <span className="rc-shop-team-name">{whiteName}</span>
                <span className="rc-shop-team-coins"><Coins size={11} /> {whiteCoins}</span>
              </div>
              <div className="hud-cards-tray">
                {whiteShopSlots.map((pieceType, slotIdx) => {
                  const card = DEFAULT_ROYAL_CONFIG.shopItems.find((i) => i.type === pieceType)
                  if (!card) return null
                  const wasDeployed =
                    activeMove?.player === 'w' &&
                    activeMove?.action_type === 'deploy' &&
                    activeMove?.piece_type === pieceType
                  return (
                    <div
                      key={`replay-w-${slotIdx}-${pieceType}`}
                      className={`hud-unit-card affordable ${wasDeployed ? 'selected-shop-card' : ''}`}
                      title={`${whiteName}: ${card.title} (${card.cost} Coins)`}
                    >
                      <div className="card-illustration">{card.icon}</div>
                      <div className="card-footer">
                        <Coins size={12} className="card-coin-icon" />
                        <span className="card-cost">{card.cost}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Playback Controls */}
          <div className="rc-replay-controls-hud">
            <button
              className="rc-replay-ctrl-btn"
              onClick={() => {
                setIsPlaying(false)
                setStep(0)
              }}
              disabled={step === 0}
              title="Start"
            >
              <SkipBack size={16} />
            </button>
            <button
              className="rc-replay-ctrl-btn"
              onClick={() => {
                setIsPlaying(false)
                setStep((s) => Math.max(0, s - 1))
              }}
              disabled={step === 0}
              title="Previous Move"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="rc-replay-play-btn"
              onClick={() => {
                if (step >= moves.length) setStep(0)
                setIsPlaying((p) => !p)
              }}
              disabled={moves.length === 0}
              title={isPlaying ? 'Pause' : 'Play Replay'}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              className="rc-replay-ctrl-btn"
              onClick={() => {
                setIsPlaying(false)
                setStep((s) => Math.min(moves.length, s + 1))
              }}
              disabled={step >= moves.length}
              title="Next Move"
            >
              <ChevronRight size={18} />
            </button>
            <button
              className="rc-replay-ctrl-btn"
              onClick={() => {
                setIsPlaying(false)
                setStep(moves.length)
              }}
              disabled={step >= moves.length}
              title="End"
            >
              <SkipForward size={16} />
            </button>
          </div>

          {isRoyale && (
            <div className="rc-replay-team-shop red">
              <div className="rc-replay-shop-team-pill red">
                <span className="rc-shop-team-name">{blackName}</span>
                <span className="rc-shop-team-coins"><Coins size={11} /> {blackCoins}</span>
              </div>
              <div className="hud-cards-tray">
                {blackShopSlots.map((pieceType, slotIdx) => {
                  const card = DEFAULT_ROYAL_CONFIG.shopItems.find((i) => i.type === pieceType)
                  if (!card) return null
                  const wasDeployed =
                    activeMove?.player === 'b' &&
                    activeMove?.action_type === 'deploy' &&
                    activeMove?.piece_type === pieceType
                  return (
                    <div
                      key={`replay-b-${slotIdx}-${pieceType}`}
                      className={`hud-unit-card affordable ${wasDeployed ? 'selected-shop-card' : ''}`}
                      title={`${blackName}: ${card.title} (${card.cost} Coins)`}
                    >
                      <div className="card-illustration">{card.icon}</div>
                      <div className="card-footer">
                        <Coins size={12} className="card-coin-icon" />
                        <span className="card-cost">{card.cost}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </footer>
      </div>
    </div>
  )
}

export default ReplayScreen
