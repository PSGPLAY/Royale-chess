import type { FC } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { Star, Coins, Search, Check, Crown, Sparkles, SlidersHorizontal, ArrowUpDown } from 'lucide-react'
import { AppHeader } from '../ui/AppHeader'
import { MobileBottomNav } from '../ui/MobileBottomNav'
import { BUILT_IN_THEMES } from '../3d/themes/registry'
import { setEquippedThemeId, useEquippedThemeId } from '../3d/themes/themeStore'
import type { ThemeCatalogItem } from '../3d/themes/types'
import { api } from '../../api/client'
import { authStore, useAuthStore } from '../../state/authStore'
import { audioEngine } from '../../audio/audioEngine'
import { swrFetch, writeCached } from '../../utils/persistentCache'
import { networkStore } from '../../state/networkStore'
import { offlineQueueStore } from '../../state/offlineQueueStore'

type ShopCategory =
  | 'featured'
  | 'board-themes'
  | 'piece-skins'
  | 'emotes'
  | 'profile-cosmetics'
  | 'victory-effects'
  | 'bundles'

type RarityFilter = 'all' | 'common' | 'rare' | 'epic' | 'legendary' | 'mythic'
type SortOption = 'newest' | 'price-asc' | 'price-desc'

interface ShopItem {
  id: string
  name: string
  description: string
  category: Exclude<ShopCategory, 'featured'>
  categoryLabel: string
  rarity: Exclude<RarityFilter, 'all'>
  price: number
  thumbnailUrl?: string
  isStarter: boolean
  owned: boolean
  featured: boolean
}

const CATEGORY_TABS: Array<{ id: ShopCategory; label: string }> = [
  { id: 'featured', label: 'Featured' },
  { id: 'board-themes', label: 'Board Themes' },
  { id: 'piece-skins', label: 'Piece Skins' },
  { id: 'emotes', label: 'Emotes' },
  { id: 'profile-cosmetics', label: 'Profile Cosmetics' },
  { id: 'victory-effects', label: 'Victory Effects' },
  { id: 'bundles', label: 'Bundles' },
]

const RARITY_OPTIONS: Array<{ id: RarityFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'common', label: 'Common' },
  { id: 'rare', label: 'Rare' },
  { id: 'epic', label: 'Epic' },
  { id: 'legendary', label: 'Legendary' },
  { id: 'mythic', label: 'Mythic' },
]

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export const ShopPage: FC = () => {
  const { user, isAuthenticated } = useAuthStore()
  const equippedThemeId = useEquippedThemeId()

  const [catalog, setCatalog] = useState<ThemeCatalogItem[]>([])
  const [activeCategory, setActiveCategory] = useState<ShopCategory>('featured')
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev))
    }, 2800)
  }

  useEffect(() => {
    let cancelled = false
    const cacheKey = user ? `shop_catalog_u_${user.id}` : 'shop_catalog_guest'
    void swrFetch(
      cacheKey,
      () => api.getThemes(),
      {
        ttlMs: 10 * 60 * 1000,
        onData: (items) => {
          if (!cancelled) setCatalog(items)
        },
      }
    )
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, user?.id, user?.equipped_theme_id])

  const allItems = useMemo<ShopItem[]>(() => {
    const serverById = new Map(catalog.map((item) => [item.theme_id, item]))
    return BUILT_IN_THEMES.filter((t) => t.is_active).map((manifest) => {
      const serverItem = serverById.get(manifest.theme_id)
      const isStarter = serverItem?.is_starter ?? manifest.is_starter
      const owned = serverItem ? serverItem.owned : isStarter
      const price = serverItem?.price ?? manifest.price ?? (isStarter ? 0 : 500)
      const rarity = (serverItem?.rarity ?? manifest.rarity ?? 'common') as Exclude<RarityFilter, 'all'>
      return {
        id: manifest.theme_id,
        name: serverItem?.name ?? manifest.name,
        description: manifest.description || '3D arena and sculpted chess piece set.',
        category: 'board-themes',
        categoryLabel: 'Board Themes',
        rarity,
        price,
        thumbnailUrl: manifest.thumbnail_url,
        isStarter,
        owned,
        featured: true,
      }
    })
  }, [catalog])

  const featuredItems = useMemo(() => allItems.filter((item) => item.featured), [allItems])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = allItems.filter((item) => {
      if (activeCategory !== 'featured' && item.category !== activeCategory) return false
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false
      }
      return true
    })

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price)
    return list
  }, [allItems, activeCategory, rarityFilter, searchQuery, sortBy])

  const handleAction = async (item: ShopItem) => {
    audioEngine.playButtonClick()
    if (item.id === equippedThemeId) return

    if (item.owned) {
      // Safe optimistic equip with rollback on server error + offline queue fallback
      const previousThemeId = equippedThemeId
      setBusyId(item.id)
      setEquippedThemeId(item.id)
      if (isAuthenticated && user) {
        authStore.updateUser({ ...user, equipped_theme_id: item.id })
      }
      try {
        if (isAuthenticated && user) {
          if (!networkStore.getState().isOnline) {
            offlineQueueStore.enqueue('profile_update', { equipped_theme_id: item.id })
            showToast(`${item.name} equipped (will sync online)`)
          } else {
            const updated = await api.updateProfile({ equipped_theme_id: item.id })
            authStore.updateUser(updated)
            showToast(`${item.name} equipped`)
          }
        } else {
          showToast(`${item.name} equipped`)
        }
      } catch {
        setEquippedThemeId(previousThemeId)
        if (isAuthenticated && user) {
          authStore.updateUser({ ...user, equipped_theme_id: previousThemeId })
        }
        showToast('Could not equip theme. Reverted.')
      } finally {
        setBusyId(null)
      }
      return
    }

    // Purchases are strictly server-authoritative: never queue offline or deduct optimistically
    if (!networkStore.getState().isOnline) {
      showToast('Connect to the internet to purchase themes.')
      return
    }

    if (!isAuthenticated || !user) {
      authStore.openAuthModal()
      return
    }

    setBusyId(item.id)
    try {
      const res = await api.purchaseTheme(item.id)
      authStore.updateUser({ ...user, persistent_coins: res.persistent_coins })
      setCatalog((prev) => {
        const exists = prev.some((t) => t.theme_id === item.id)
        const next = exists
          ? prev.map((t) => (t.theme_id === item.id ? { ...t, owned: true } : t))
          : [
              ...prev,
              {
                theme_id: item.id,
                name: item.name,
                rarity: item.rarity === 'mythic' ? 'legendary' : item.rarity,
                is_starter: item.isStarter,
                is_active: true,
                price: item.price,
                owned: true,
              },
            ]
        void writeCached(`shop_catalog_u_${user.id}`, next, 10 * 60 * 1000)
        return next
      })
      showToast(`Purchased ${item.name}!`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Purchase failed.')
    } finally {
      setBusyId(null)
    }
  }

  const renderCard = (item: ShopItem) => {
    const isEquipped = equippedThemeId === item.id
    const isBusy = busyId === item.id

    return (
      <article
        key={item.id}
        className={`rc-shop-card rarity-${item.rarity}`}
      >
        <div className="rc-shop-card-preview">
          <span className={`rc-shop-rarity-badge rarity-${item.rarity}`}>
            {capitalize(item.rarity)}
          </span>
          <span className="rc-shop-cat-badge">
            {item.categoryLabel}
          </span>

          {item.thumbnailUrl ? (
            <img
              src={item.thumbnailUrl}
              alt={item.name}
              className="rc-shop-card-img"
            />
          ) : (
            <div className="rc-shop-card-placeholder" aria-hidden="true">
              <Crown size={36} />
            </div>
          )}
        </div>

        <div className="rc-shop-card-body">
          <span className="rc-shop-card-cat-mobile">{item.categoryLabel}</span>
          <h3 className="rc-shop-card-title">{item.name}</h3>
          <p className="rc-shop-card-desc">{item.description}</p>

          <button
            type="button"
            disabled={isEquipped || isBusy}
            className={`rc-shop-action-btn ${
              isEquipped
                ? 'is-equipped'
                : item.owned
                  ? 'is-owned'
                  : 'is-buy'
            }`}
            onClick={() => handleAction(item)}
          >
            {isEquipped ? (
              <>
                <Check size={14} />
                <span>Equipped</span>
              </>
            ) : item.owned ? (
              <>
                <Check size={14} />
                <span>{isBusy ? 'Equipping...' : 'Owned • Equip'}</span>
              </>
            ) : (
              <>
                <Coins size={14} />
                <span>{isBusy ? 'Buying...' : `${item.price.toLocaleString()} Coins`}</span>
              </>
            )}
          </button>
        </div>
      </article>
    )
  }

  return (
    <div className="rc-shop-screen">
      <AppHeader activePage="shop" />

      <main className="rc-shop-main">
        {/* ── Featured & Item of the Day ── */}
        <section className="rc-shop-featured-section">
          <div className="rc-shop-section-head">
            <h1 className="rc-shop-section-title">
              <Star size={20} className="rc-shop-star-icon" />
              <span>Featured &amp; Item of the Day</span>
            </h1>
            <span className="rc-shop-limited-pill">Limited Time</span>
          </div>

          <div className="rc-shop-grid">
            {featuredItems.map(renderCard)}
          </div>
        </section>

        {/* ── Category Tabs ── */}
        <div className="rc-shop-cat-tabs" role="tablist" aria-label="Shop categories">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === tab.id}
              className={`rc-shop-cat-tab ${activeCategory === tab.id ? 'active' : ''}`}
              onClick={() => {
                audioEngine.playButtonClick()
                setActiveCategory(tab.id)
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Search, Rarity & Sort Toolbar ── */}
        <div className="rc-shop-toolbar">
          <div className="rc-shop-search-wrap">
            <Search size={15} className="rc-shop-search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search boards, skins, emotes..."
              className="rc-shop-search-input"
            />
          </div>

          {/* Desktop rarity pills */}
          <div className="rc-shop-rarity-pills">
            {RARITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`rc-shop-rarity-pill ${rarityFilter === opt.id ? 'active' : ''}`}
                onClick={() => setRarityFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Mobile rarity dropdown */}
          <label className="rc-shop-select-wrap rc-shop-mobile-only">
            <SlidersHorizontal size={14} />
            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value as RarityFilter)}
              className="rc-shop-select"
              aria-label="Filter by rarity"
            >
              <option value="all">All Rarities</option>
              {RARITY_OPTIONS.filter((o) => o.id !== 'all').map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </label>

          {/* Sort dropdown */}
          <label className="rc-shop-select-wrap">
            <ArrowUpDown size={14} className="rc-shop-mobile-only" />
            <span className="rc-shop-sort-label rc-shop-desktop-only">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rc-shop-select"
              aria-label="Sort items"
            >
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </label>
        </div>

        {/* ── Catalog Grid ── */}
        {filteredItems.length > 0 ? (
          <div className="rc-shop-grid">
            {filteredItems.map(renderCard)}
          </div>
        ) : (
          <div className="rc-shop-empty">
            <Sparkles size={26} />
            <strong>Coming Soon</strong>
            <span>No items match this category or filter yet. Check back soon for new cosmetics!</span>
          </div>
        )}
      </main>

      <footer className="rc-shop-footer">
        <div className="rc-shop-footer-inner">
          <span className="rc-shop-footer-brand">
            <Crown size={14} /> <strong>Royal Chess</strong> • Official Cosmetic Shop
          </span>
          <span className="rc-shop-footer-note">
            All items are 100% cosmetic and provide no competitive gameplay advantages.
          </span>
        </div>
      </footer>

      {toast && (
        <div className="rc-android-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <MobileBottomNav activeTab="shop" />
    </div>
  )
}
