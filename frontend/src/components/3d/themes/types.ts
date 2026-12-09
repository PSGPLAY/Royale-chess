export type ThemePiece = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn'

export interface ThemeManifest {
  theme_id: string
  name: string
  description?: string
  thumbnail_url?: string
  assets: {
    arena?: string
    board?: string
    pieces: Record<ThemePiece, string>
    effects?: Record<string, string>
  }
}

export interface ThemeCatalogItem extends ThemeManifest {
  is_default: boolean
  is_active: boolean
}
