import type { FC } from 'react'

export type PageSkeletonKind = 'home' | 'shop' | 'profile' | 'settings' | 'replay'

const pageTitles: Record<PageSkeletonKind, string> = {
  home: 'Loading home',
  shop: 'Loading shop',
  profile: 'Loading profile',
  settings: 'Loading settings',
  replay: 'Loading replay',
}

export const PageSkeleton: FC<{ kind: PageSkeletonKind }> = ({ kind }) => (
  <main className={`rc-page-skeleton rc-page-skeleton-${kind}`} role="status" aria-label={pageTitles[kind]}>
    <span className="rc-skeleton-sr-only">{pageTitles[kind]}…</span>

    {/* Shared top header bar skeleton */}
    <div className="rc-skeleton-header">
      <div className="rc-skeleton-header-left">
        <span className="rc-skeleton-block rc-skeleton-logo" />
        <span className="rc-skeleton-block rc-skeleton-nav-item" />
        <span className="rc-skeleton-block rc-skeleton-nav-item" />
        <span className="rc-skeleton-block rc-skeleton-nav-item" />
      </div>
      <div className="rc-skeleton-header-right">
        <span className="rc-skeleton-block rc-skeleton-pill" />
        <span className="rc-skeleton-block rc-skeleton-user" />
      </div>
    </div>

    <div className="rc-skeleton-content">
      {/* ── HOME SKELETON ── */}
      {kind === 'home' && (
        <div className="rc-sk-home-layout">
          <div className="rc-sk-home-left">
            <section className="rc-sk-panel rc-sk-home-hero">
              <span className="rc-skeleton-block rc-sk-badge" />
              <span className="rc-skeleton-block rc-sk-h1" />
              <span className="rc-skeleton-block rc-sk-line" />
              <span className="rc-skeleton-block rc-sk-line short" />
              <div className="rc-sk-cta-row">
                <span className="rc-skeleton-block rc-sk-btn" />
                <span className="rc-skeleton-block rc-sk-btn" />
              </div>
            </section>
            <div className="rc-sk-modes-grid">
              <section className="rc-sk-panel rc-sk-mode-card">
                <span className="rc-skeleton-block rc-sk-title" />
                <span className="rc-skeleton-block rc-sk-line" />
                <span className="rc-skeleton-block rc-sk-btn full" />
              </section>
              <section className="rc-sk-panel rc-sk-mode-card">
                <span className="rc-skeleton-block rc-sk-title" />
                <span className="rc-skeleton-block rc-sk-line" />
                <span className="rc-skeleton-block rc-sk-btn full" />
              </section>
            </div>
            <section className="rc-sk-panel">
              <span className="rc-skeleton-block rc-sk-title" />
              <span className="rc-skeleton-block rc-sk-line" />
              <span className="rc-skeleton-block rc-sk-line" />
              <span className="rc-skeleton-block rc-sk-line short" />
            </section>
          </div>
          <aside className="rc-sk-home-right">
            <section className="rc-sk-panel rc-sk-loadout">
              <span className="rc-skeleton-block rc-sk-title" />
              <span className="rc-skeleton-block rc-sk-square" />
              <span className="rc-skeleton-block rc-sk-line short" />
            </section>
            <section className="rc-sk-panel">
              <span className="rc-skeleton-block rc-sk-title" />
              <span className="rc-skeleton-block rc-sk-line" />
              <span className="rc-skeleton-block rc-sk-line short" />
            </section>
          </aside>
        </div>
      )}

      {/* ── SHOP SKELETON ── */}
      {kind === 'shop' && (
        <div className="rc-sk-shop-layout">
          <div className="rc-sk-shop-head">
            <span className="rc-skeleton-block rc-sk-h2" />
            <span className="rc-skeleton-block rc-sk-badge" />
          </div>
          <div className="rc-sk-shop-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <section className="rc-sk-shop-card" key={`feat-${i}`}>
                <span className="rc-skeleton-block rc-sk-shop-img" />
                <div className="rc-sk-shop-body">
                  <span className="rc-skeleton-block rc-sk-title" />
                  <span className="rc-skeleton-block rc-sk-line" />
                  <span className="rc-skeleton-block rc-sk-btn full" />
                </div>
              </section>
            ))}
          </div>
          <div className="rc-skeleton-tabs">
            {Array.from({ length: 6 }, (_, i) => <span key={i} />)}
          </div>
          <div className="rc-sk-shop-toolbar">
            <span className="rc-skeleton-block rc-sk-search" />
            <span className="rc-skeleton-block rc-sk-pill" />
            <span className="rc-skeleton-block rc-sk-pill" />
          </div>
          <div className="rc-sk-shop-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <section className="rc-sk-shop-card" key={`cat-${i}`}>
                <span className="rc-skeleton-block rc-sk-shop-img" />
                <div className="rc-sk-shop-body">
                  <span className="rc-skeleton-block rc-sk-title" />
                  <span className="rc-skeleton-block rc-sk-line short" />
                  <span className="rc-skeleton-block rc-sk-btn full" />
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* ── PROFILE SKELETON ── */}
      {kind === 'profile' && (
        <div className="rc-sk-profile-layout">
          <div className="rc-skeleton-hero">
            <span className="rc-skeleton-block rc-skeleton-avatar" />
            <div className="rc-skeleton-lines"><span /><span /><span /></div>
          </div>
          <section className="rc-sk-panel">
            <span className="rc-skeleton-block rc-sk-title" />
            <div className="rc-sk-road-row">
              {Array.from({ length: 6 }, (_, i) => (
                <span className="rc-skeleton-block rc-sk-road-node" key={i} />
              ))}
            </div>
          </section>
          <div className="rc-sk-two-col">
            <section className="rc-sk-panel">
              <span className="rc-skeleton-block rc-sk-title" />
              <span className="rc-skeleton-block rc-sk-line" />
              <span className="rc-skeleton-block rc-sk-line short" />
            </section>
            <section className="rc-sk-panel">
              <span className="rc-skeleton-block rc-sk-title" />
              <span className="rc-skeleton-block rc-sk-line" />
              <span className="rc-skeleton-block rc-sk-line short" />
            </section>
          </div>
        </div>
      )}

      {/* ── SETTINGS SKELETON ── */}
      {kind === 'settings' && (
        <div className="rc-sk-settings-layout">
          <aside className="rc-sk-panel rc-sk-settings-sidebar">
            {Array.from({ length: 6 }, (_, i) => (
              <span className="rc-skeleton-block rc-sk-nav-row" key={i} />
            ))}
          </aside>
          <div className="rc-sk-settings-main">
            <section className="rc-sk-panel">
              <span className="rc-skeleton-block rc-sk-title" />
              <div className="rc-sk-portrait-row">
                <span className="rc-skeleton-block rc-skeleton-avatar" />
                <div className="rc-skeleton-lines"><span /><span /></div>
              </div>
            </section>
            <section className="rc-sk-panel">
              <span className="rc-skeleton-block rc-sk-title" />
              <span className="rc-skeleton-block rc-sk-input" />
              <span className="rc-skeleton-block rc-sk-input" />
              <span className="rc-skeleton-block rc-sk-line short" />
            </section>
          </div>
        </div>
      )}

      {/* ── REPLAY SKELETON ── */}
      {kind === 'replay' && (
        <div className="rc-skeleton-grid rc-sk-replay-grid">
          <section className="rc-sk-panel">
            <span className="rc-skeleton-block rc-sk-title" />
            <span className="rc-skeleton-block rc-sk-line" />
            <span className="rc-skeleton-block rc-sk-line short" />
          </section>
        </div>
      )}
    </div>
  </main>
)
