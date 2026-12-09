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
    board: assets('boxing', 'Board.glb'),
    pieces: {
      king: '', queen: '', rook: '', bishop: '', knight: '', pawn: '',
    },
    teamPieces: {
      king: { blue: assets('boxing', 'Blue_King.glb'), red: assets('boxing', 'Red_King.glb') },
      queen: { blue: assets('boxing', 'Blue_Queen.glb'), red: assets('boxing', 'Red_Queen.glb') },
      rook: { blue: assets('boxing', 'Blue_Rook.glb'), red: assets('boxing', 'Red_Rook.glb') },
      bishop: { blue: assets('boxing', 'Blue_Bishop.glb'), red: assets('boxing', 'Red_Bishop.glb') },
      knight: { blue: assets('boxing', 'Blue_Knight.glb'), red: assets('boxing', 'Red_Knight.glb') },
      pawn: { blue: assets('boxing', 'Blue_pawn.glb'), red: assets('boxing', 'Red_pawn.glb') },
    },
  },
}

export const BUILT_IN_THEMES = [BUILT_IN_THEME, BOXING_THEME]
