import type { ThemeManifest, ThemePiece } from './types'

// Injected by the Vite theme manifest plugin at build time.
declare const __THEME_MANIFESTS__: Array<ThemeManifest & { folder: string }>

const assetBase = (import.meta.env.VITE_THEME_ASSET_BASE_URL || '/themes').replace(/\/$/, '')
const pieceNames: ThemePiece[] = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']

export const BUILT_IN_THEMES: ThemeManifest[] = __THEME_MANIFESTS__.map(({ folder, ...manifest }) => {
  const assetUrl = (file: string) => `${assetBase}/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`
  const pieces: Partial<Record<ThemePiece, string>> = {}
  const teamPieces: NonNullable<ThemeManifest['assets']['teamPieces']> = {}
  for (const piece of pieceNames) {
    const single = manifest.assets.pieces?.[piece]
    const team = manifest.assets.teamPieces?.[piece]
    if (single) pieces[piece] = assetUrl(single)
    if (team) teamPieces[piece] = { blue: assetUrl(team.blue), red: assetUrl(team.red) }
  }
  return {
    ...manifest,
    thumbnail_url: manifest.thumbnail_url ? assetUrl(manifest.thumbnail_url) : undefined,
    assets: {
      board: manifest.assets.board ? assetUrl(manifest.assets.board) : undefined,
      pieces,
      teamPieces,
    },
  }
})
