import type { FC } from 'react'
import { useState, useEffect, useMemo } from 'react'
import { Chess } from 'chess.js'
import {
  X, Play, Pause, SkipBack, SkipForward,
  ChevronLeft, ChevronRight, ArrowUpDown,
  Crown, Shield, Coins, ShoppingBag,
} from 'lucide-react'
import type { MatchData } from '../../api/client'
import { DEFAULT_ROYAL_CONFIG } from '../../royal/royalEconomyConfig'

interface MatchReplayModalProps {
  match: MatchData | null
  onClose: () => void
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const

const PIECE_GLYPHS: Record<'w' | 'b', Record<string, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
}

const ROYAL_START_FEN = '4k3/8/8/8/8/8/8/4K3 w - - 0 1'
const NORMAL_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export const MatchReplayModal: FC<MatchReplayModalProps> = ({ match, onClose }) => {
  const moves = useMemo(() => match?.moves ?? [], [match])
  const [step, setStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    if (!isPlaying || !match || step >= moves.length) return
    const timer = window.setTimeout(() => {
      setStep((prev) => {
        const next = Math.min(moves.length, prev + 1)
        if (next >= moves.length) {
          setIsPlaying(false)
        }
        return next
      })
    }, 1050)
    return () => window.clearTimeout(timer)
  }, [isPlaying, step, moves.length, match])

  useEffect(() => {
    if (!match) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') {
        setIsPlaying(false)
        setStep((s) => Math.max(0, s - 1))
      }
      if (e.key === 'ArrowRight') {
        setIsPlaying(false)
        setStep((s) => Math.min(moves.length, s + 1))
      }
      if (e.key === ' ') {
        e.preventDefault()
        setIsPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [match, moves.length, onClose])

  const isRoyale = Boolean(match?.mode.includes('royale'))
  const startFen = isRoyale ? ROYAL_START_FEN : NORMAL_START_FEN

  const currentFen = useMemo(() => {
    if (!match) return startFen
    if (step === 0) return startFen
    return moves[step - 1]?.fen_after || match.fen || startFen
  }, [match, step, moves, startFen])

  const boardState = useMemo(() => {
    try {
      const chess = new Chess(currentFen)
      return {
        board: chess.board(),
        turn: chess.turn(),
        inCheck: chess.inCheck(),
      }
    } catch {
      const fallback = new Chess(startFen)
      return {
        board: fallback.board(),
        turn: fallback.turn(),
        inCheck: false,
      }
    }
  }, [currentFen, startFen])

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

  if (!match) return null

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
          : null
  const blackCoins =
    snapshot?.black_coins !== undefined
      ? snapshot.black_coins
      : step === 0
        ? 4
        : step === moves.length
          ? match.black_coins
          : null

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS
  const displayFiles = flipped ? [...FILES].reverse() : FILES

  return (
    <div className="rc-replay-backdrop" onClick={onClose}>
      <div className="rc-replay-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="rc-replay-header">
          <div className="rc-replay-title-group">
            {isRoyale ? (
              <Crown size={18} className="rc-replay-icon-gold" />
            ) : (
              <Shield size={18} className="rc-replay-icon-blue" />
            )}
            <div>
              <h3>{isRoyale ? 'Royale Match Replay' : 'Classic Chess Replay'}</h3>
              <span className="rc-replay-sub">
                {whiteName} vs {blackName} • {resultLabel}
                {match.end_reason ? ` (${match.end_reason})` : ''}
              </span>
            </div>
          </div>

          <div className="rc-replay-header-actions">
            <button
              className="rc-replay-icon-btn"
              onClick={() => setFlipped((f) => !f)}
              title="Flip Board"
            >
              <ArrowUpDown size={15} />
              <span>Flip</span>
            </button>
            <button className="rc-replay-close-btn" onClick={onClose} title="Close Replay">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body: Board + Side Panel */}
        <div className="rc-replay-body">
          {/* Left: 2D Chess Board + Playback Controls */}
          <div className="rc-replay-board-col">
            <div className="rc-replay-player-bar top">
              <span className={`rc-replay-dot ${flipped ? 'blue' : 'red'}`} />
              <span className="rc-replay-pname">{flipped ? whiteName : blackName}</span>
              {isRoyale && (flipped ? whiteCoins : blackCoins) !== null && (
                <span className="rc-replay-coin-tag">
                  <Coins size={12} /> {flipped ? whiteCoins : blackCoins}
                </span>
              )}
            </div>

            <div className={`rc-replay-board ${isRoyale ? 'royale-board' : 'classic-board'}`}>
              {displayRanks.map((rank) =>
                displayFiles.map((file) => {
                  const sqName = `${file}${rank}`
                  const fileIdx = FILES.indexOf(file)
                  const rankRow = 8 - Number(rank)
                  const isDark = (fileIdx + (Number(rank) - 1)) % 2 === 0
                  const cell = boardState.board[rankRow]?.[fileIdx]
                  const isFrom = activeMove?.from_square?.toLowerCase() === sqName
                  const isTo = activeMove?.to_square?.toLowerCase() === sqName
                  const isCheckedKing =
                    boardState.inCheck && cell?.type === 'k' && cell.color === boardState.turn

                  return (
                    <div
                      key={sqName}
                      className={`rc-replay-sq ${isDark ? 'dark' : 'light'} ${
                        isFrom || isTo ? 'last-move' : ''
                      } ${isCheckedKing ? 'in-check' : ''}`}
                    >
                      {file === displayFiles[0] && (
                        <span className="rc-replay-coord-rank">{rank}</span>
                      )}
                      {rank === displayRanks[displayRanks.length - 1] && (
                        <span className="rc-replay-coord-file">{file}</span>
                      )}
                      {cell && (
                        <span
                          className={`rc-replay-piece ${
                            cell.color === 'w' ? 'piece-w' : 'piece-b'
                          } ${isRoyale ? 'royale-piece' : 'classic-piece'}`}
                        >
                          {PIECE_GLYPHS[cell.color][cell.type]}
                        </span>
                      )}
                    </div>
                  )
                })
              )}
            </div>

            <div className="rc-replay-player-bar bottom">
              <span className={`rc-replay-dot ${flipped ? 'red' : 'blue'}`} />
              <span className="rc-replay-pname">{flipped ? blackName : whiteName}</span>
              {isRoyale && (flipped ? blackCoins : whiteCoins) !== null && (
                <span className="rc-replay-coin-tag">
                  <Coins size={12} /> {flipped ? blackCoins : whiteCoins}
                </span>
              )}
            </div>

            {/* Playback Controls */}
            <div className="rc-replay-controls">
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
          </div>

          {/* Right: Shop Options (Royale Only) + Move List */}
          <div className="rc-replay-side-col">
            {isRoyale && (
              <div className="rc-replay-shop-card">
                <div className="rc-replay-shop-header">
                  <ShoppingBag size={15} />
                  <span>Shop Options at Move {step}</span>
                </div>

                <div className="rc-replay-shop-team">
                  <div className="rc-replay-shop-team-head">
                    <span className="rc-team-lbl blue">{whiteName} (Blue)</span>
                    {whiteCoins !== null && (
                      <span className="rc-team-coins">
                        <Coins size={11} /> {whiteCoins}
                      </span>
                    )}
                  </div>
                  <div className="rc-replay-shop-slots">
                    {whiteShopSlots.map((pieceType, idx) => {
                      const item = DEFAULT_ROYAL_CONFIG.shopItems.find((s) => s.type === pieceType)
                      if (!item) return null
                      const wasDeployed =
                        activeMove?.player === 'w' &&
                        activeMove?.action_type === 'deploy' &&
                        activeMove?.piece_type === pieceType
                      return (
                        <div
                          key={`w-${idx}-${pieceType}`}
                          className={`rc-replay-shop-chip ${wasDeployed ? 'bought' : ''}`}
                        >
                          <span className="chip-icon">{item.icon}</span>
                          <span className="chip-name">{item.title}</span>
                          <span className="chip-cost">{item.cost}c</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="rc-replay-shop-team">
                  <div className="rc-replay-shop-team-head">
                    <span className="rc-team-lbl red">{blackName} (Red)</span>
                    {blackCoins !== null && (
                      <span className="rc-team-coins">
                        <Coins size={11} /> {blackCoins}
                      </span>
                    )}
                  </div>
                  <div className="rc-replay-shop-slots">
                    {blackShopSlots.map((pieceType, idx) => {
                      const item = DEFAULT_ROYAL_CONFIG.shopItems.find((s) => s.type === pieceType)
                      if (!item) return null
                      const wasDeployed =
                        activeMove?.player === 'b' &&
                        activeMove?.action_type === 'deploy' &&
                        activeMove?.piece_type === pieceType
                      return (
                        <div
                          key={`b-${idx}-${pieceType}`}
                          className={`rc-replay-shop-chip ${wasDeployed ? 'bought' : ''}`}
                        >
                          <span className="chip-icon">{item.icon}</span>
                          <span className="chip-name">{item.title}</span>
                          <span className="chip-cost">{item.cost}c</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Move List */}
            <div className="rc-replay-moves-card">
              <div className="rc-replay-moves-header">
                <span>{isRoyale ? 'Battle Actions' : 'Moves'}</span>
                <span className="rc-replay-step-badge">
                  {step} / {moves.length}
                </span>
              </div>

              {moves.length === 0 ? (
                <div className="rc-replay-moves-empty">
                  No recorded moves found for this match.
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
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
