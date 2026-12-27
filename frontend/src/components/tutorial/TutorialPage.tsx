import type { FC } from 'react'
import {
  BookOpen,
  Crown,
  LayoutGrid,
  EyeOff,
  Cloud,
  Star,
  Shield,
  HelpCircle,
  Lightbulb,
  ArrowRight,
  Pointer,
  Timer,
  Users,
} from 'lucide-react'
import { AppHeader } from '../ui/AppHeader'
import { navigationStore } from '../../state/appNavigationStore'
import { multiplayerStore } from '../../state/multiplayerStore'
import { audioEngine } from '../../audio/audioEngine'

const scrollToSection = (id: string) => {
  audioEngine.playButtonClick()
  const el = document.getElementById(id)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

export const TutorialPage: FC = () => {
  return (
    <div className="rc-tutorial-screen">
      <AppHeader activePage="tutorial" />

      {/* Desktop-only content; mobile/tablet shows a clean notice */}
      <div className="rc-tutorial-mobile-notice">
        <div className="rc-tutorial-notice-card">
          <BookOpen size={28} />
          <h2>Desktop Only</h2>
          <p>The Tutorial guide is currently available on desktop screens.</p>
          <button
            type="button"
            className="rc-tut-btn rc-tut-btn-blue"
            onClick={() => navigationStore.returnToLanding()}
          >
            <span>Back to Home</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <main className="rc-tutorial-main">
        {/* ── Hero Banner ── */}
        <section className="rc-tut-hero-card">
          <span className="rc-tut-hero-badge">
            <BookOpen size={13} />
            <span>LEARN TO PLAY ROYAL CHESS</span>
          </span>

          <h1 className="rc-tut-hero-title">Master Every Mode</h1>
          <p className="rc-tut-hero-sub">
            Learn the rules, economy, and winning strategies for all four Royal Chess battlegrounds.
          </p>

          <div className="rc-tut-pill-row">
            <button
              type="button"
              className="rc-tut-jump-pill is-gold"
              onClick={() => scrollToSection('tut-royale')}
            >
              <Crown size={14} />
              <span>Royale Mode</span>
            </button>
            <button
              type="button"
              className="rc-tut-jump-pill is-blue"
              onClick={() => scrollToSection('tut-normal')}
            >
              <LayoutGrid size={14} />
              <span>Normal Mode</span>
            </button>
            <button
              type="button"
              className="rc-tut-jump-pill is-teal"
              onClick={() => scrollToSection('tut-secret-queen')}
            >
              <EyeOff size={14} />
              <span>Secret Queen</span>
            </button>
            <button
              type="button"
              className="rc-tut-jump-pill is-stone"
              onClick={() => scrollToSection('tut-blind')}
            >
              <Cloud size={14} />
              <span>Blind Mode</span>
            </button>
          </div>
        </section>

        {/* ── 1. Royale Mode ── */}
        <section id="tut-royale" className="rc-tut-mode-card">
          <div className="rc-tut-visual is-royale">
            <div className="rc-tut-visual-inner">
              <Crown size={58} />
              <div className="rc-tut-visual-chips">
                <span>4 Coins</span>
                <span>Recruit Shop</span>
                <span>+1 / Turn</span>
              </div>
              <div className="rc-tut-piece-row" aria-hidden="true">
                <span>♟</span><span>♞</span><span>♝</span><span>♜</span><span>♛</span>
              </div>
            </div>
          </div>

          <div className="rc-tut-body">
            <span className="rc-tut-kicker is-gold">
              <Star size={12} />
              <span>FLAGSHIP ECONOMY MODE</span>
            </span>
            <h2 className="rc-tut-mode-title">1. Royale Mode</h2>

            <ol className="rc-tut-steps">
              <li>
                <span className="rc-tut-step-num is-blue">1</span>
                <span>Start with only your <strong>King</strong> and <strong>4 Coins</strong>.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-blue">2</span>
                <span>Earn <strong>+1 Coin</strong> every turn you make a move.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-blue">3</span>
                <span>Open the <strong>Recruit Shop</strong> at the bottom of the arena to buy Pawns, Knights, Bishops, Rooks, or Queens and deploy them onto your back ranks.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-blue">4</span>
                <span>Checkmate the enemy King to win!</span>
              </li>
            </ol>

            <div className="rc-tut-tip is-gold">
              <Lightbulb size={16} />
              <div>
                <strong>PRO TIP</strong>
                <p>Save your coins early for a Knight or Rook to control the center, or swarm the board with Pawns to protect your King while building your economy.</p>
              </div>
            </div>

            <button
              type="button"
              className="rc-tut-btn rc-tut-btn-gold"
              onClick={() => {
                audioEngine.playButtonClick()
                multiplayerStore.startMatchmaking('unranked_royale')
              }}
            >
              <span>Play Royale Mode</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </section>

        {/* ── 2. Normal Mode ── */}
        <section id="tut-normal" className="rc-tut-mode-card">
          <div className="rc-tut-body">
            <span className="rc-tut-kicker is-blue">
              <Shield size={12} />
              <span>CLASSIC 8×8 CHESS</span>
            </span>
            <h2 className="rc-tut-mode-title">2. Normal Mode</h2>

            <ol className="rc-tut-steps">
              <li>
                <span className="rc-tut-step-num is-blue">1</span>
                <span>Full <strong>32-piece</strong> traditional FIDE chess formation.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-blue">2</span>
                <span>Standard rules apply: <strong>Castling</strong>, <strong>En Passant</strong>, and <strong>Pawn Promotion</strong>.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-blue">3</span>
                <span>Pure tactical skill with no economy or shop.</span>
              </li>
            </ol>

            <div className="rc-tut-tip is-blue">
              <Lightbulb size={16} />
              <div>
                <strong>PRO TIP</strong>
                <p>Develop your Knights and Bishops toward the center in the opening, and castle early to keep your King safe behind a wall of Pawns.</p>
              </div>
            </div>

            <button
              type="button"
              className="rc-tut-btn rc-tut-btn-blue"
              onClick={() => {
                audioEngine.playButtonClick()
                multiplayerStore.startMatchmaking('unranked_normal')
              }}
            >
              <span>Play Normal Mode</span>
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="rc-tut-visual is-normal">
            <div className="rc-tut-visual-inner">
              <LayoutGrid size={56} />
              <div className="rc-tut-visual-chips">
                <span>32 Pieces</span>
                <span>FIDE Rules</span>
                <span>Ranked / Casual</span>
              </div>
              <div className="rc-tut-piece-row" aria-hidden="true">
                <span>♖</span><span>♘</span><span>♗</span><span>♕</span><span>♔</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. Secret Queen Mode ── */}
        <section id="tut-secret-queen" className="rc-tut-mode-card">
          <div className="rc-tut-visual is-teal">
            <div className="rc-tut-visual-inner">
              <EyeOff size={56} />
              <div className="rc-tut-visual-chips">
                <span>Hidden Identity</span>
                <span>Mind Games</span>
                <span>Online Only</span>
              </div>
              <div className="rc-tut-piece-row" aria-hidden="true">
                <span>?</span><span>♛</span><span>?</span>
              </div>
            </div>
          </div>

          <div className="rc-tut-body">
            <span className="rc-tut-kicker is-teal">
              <HelpCircle size={12} />
              <span>HIDDEN IDENTITY</span>
            </span>
            <h2 className="rc-tut-mode-title">3. Secret Queen Mode</h2>

            <ol className="rc-tut-steps">
              <li>
                <span className="rc-tut-step-num is-teal">1</span>
                <span>Before the match begins, secretly select any one of your pieces to become your <strong>Secret Queen</strong>.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-teal">2</span>
                <span>Your opponent cannot see which piece holds the Queen&apos;s power — and neither can you see theirs!</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-teal">3</span>
                <span>Use deception and surprise attacks to catch your opponent off guard.</span>
              </li>
            </ol>

            <div className="rc-tut-tip is-teal">
              <Lightbulb size={16} />
              <div>
                <strong>PRO TIP</strong>
                <p>Disguise your Secret Queen as a humble Pawn on the flank, then unleash a diagonal strike when your opponent leaves their King exposed.</p>
              </div>
            </div>

            <button
              type="button"
              className="rc-tut-btn rc-tut-btn-teal"
              disabled
            >
              <span>Coming Soon</span>
            </button>
          </div>
        </section>

        {/* ── 4. Blind Mode ── */}
        <section id="tut-blind" className="rc-tut-mode-card">
          <div className="rc-tut-body">
            <span className="rc-tut-kicker is-stone">
              <Cloud size={12} />
              <span>FOG OF WAR</span>
            </span>
            <h2 className="rc-tut-mode-title">4. Blind Mode</h2>

            <ol className="rc-tut-steps">
              <li>
                <span className="rc-tut-step-num is-stone">1</span>
                <span>Secretly place all your non-pawn pieces on your <strong>first row</strong> before the match starts.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-stone">2</span>
                <span>Enemy pieces are hidden in the <strong>fog of war</strong>.</span>
              </li>
              <li>
                <span className="rc-tut-step-num is-stone">3</span>
                <span>An enemy piece is only revealed when one of your pieces moves adjacent or near to it — and disappears back into the fog once you move away!</span>
              </li>
            </ol>

            <div className="rc-tut-tip is-stone">
              <Lightbulb size={16} />
              <div>
                <strong>PRO TIP</strong>
                <p>Use fast-moving Knights and Pawns as scouts to illuminate the board and remember where enemy Rooks and Queens were last spotted.</p>
              </div>
            </div>

            <button
              type="button"
              className="rc-tut-btn rc-tut-btn-stone"
              disabled
            >
              <span>Coming Soon</span>
            </button>
          </div>

          <div className="rc-tut-visual is-stone">
            <div className="rc-tut-visual-inner">
              <Cloud size={58} />
              <div className="rc-tut-visual-chips">
                <span>Fog of War</span>
                <span>Hidden Setup</span>
                <span>Online Only</span>
              </div>
              <div className="rc-tut-piece-row" aria-hidden="true">
                <span>♞</span><span>?</span><span>♜</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Bottom Info Trio ── */}
        <section className="rc-tut-info-grid">
          <article className="rc-tut-info-card">
            <div className="rc-tut-info-icon is-blue">
              <Pointer size={18} />
            </div>
            <h3>Controls</h3>
            <p>Click any piece to highlight valid moves, then click the target square. In Royale Mode, select units from the Recruit Shop to deploy them.</p>
          </article>

          <article className="rc-tut-info-card">
            <div className="rc-tut-info-icon is-gold">
              <Timer size={18} />
            </div>
            <h3>Timers &amp; Trophies</h3>
            <p>Ranked matches feature turn timers and award Trophies &amp; Coins (+10 vs lower, +12 vs higher). Climb the Trophy Road across modes.</p>
          </article>

          <article className="rc-tut-info-card">
            <div className="rc-tut-info-icon is-blue">
              <Users size={18} />
            </div>
            <h3>Need Practice?</h3>
            <p>Try <strong>Pass &amp; Play</strong> mode to test strategies locally with a friend on the same device — no timer pressure or Trophy risk!</p>
          </article>
        </section>
      </main>
    </div>
  )
}
