export type ThemePiece = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn'
export type ThemeRarity = 'common' | 'rare' | 'epic' | 'legendary'

export interface ThemeManifest {
  theme_id: string
  name: string
  description?: string
  rarity: ThemeRarity
  is_starter: boolean
  is_active: boolean
  price?: number | null
  builtin?: boolean
  piece_scale?: number
  thumbnail_url?: string
  assets: {
    board?: string
    pieces?: Partial<Record<ThemePiece, string>>
    teamPieces?: Partial<Record<ThemePiece, { red: string; blue: string }>>
  }
  board_layout?: {
    scale?: number
    vertical_offset?: number
    hide_nodes?: string[]
    flat_surface_nodes?: string[]
    arena_base?: boolean
  }
}

export interface ThemeCatalogItem {
  theme_id: string
  name: string
  rarity: ThemeRarity
  is_starter: boolean
  is_active: boolean
  price: number | null
  owned: boolean
}
