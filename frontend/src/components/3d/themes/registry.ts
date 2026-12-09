import type { ThemeManifest } from './types'

const assetBase = (import.meta.env.VITE_THEME_ASSET_BASE_URL || '/themes').replace(/\/$/, '')
const assets = (theme: string, file: string) => `${assetBase}/${theme}/${file}`

export const BUILT_IN_THEME: ThemeManifest = {
  theme_id: 'classic-code',
  name: 'Classic',
  assets: { pieces: { king: '', queen: '', rook: '', bishop: '', knight: '', pawn: '' } },
}

export const BOXING_THEME: ThemeManifest = {
  theme_id: 'boxing',
  name: 'Boxing Championship',
  description: 'A boxing arena theme.',
  assets: {
    // The board model also serves as the theme's arena/environment asset.
    board: assets('boxing', 'board/board.glb'),
    pieces: {
      king: assets('boxing', 'pieces/king.glb'), queen: assets('boxing', 'pieces/queen.glb'),
      rook: assets('boxing', 'pieces/rook.glb'), bishop: assets('boxing', 'pieces/bishop.glb'),
      knight: assets('boxing', 'pieces/knight.glb'), pawn: assets('boxing', 'pieces/pawn.glb'),
    },
  },
}

export const BUILT_IN_THEMES = [BUILT_IN_THEME, BOXING_THEME]
