import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import type { ThemeManifest, ThemePiece } from './src/components/3d/themes/types.ts'

const root = fileURLToPath(new URL('./public/themes/', import.meta.url))
const pieces: ThemePiece[] = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']

function readManifests(): Array<ThemeManifest & { folder: string }> {
  const ids = new Set<string>()
  const manifests = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, 'theme.json')))
    .map(({ name: folder }) => {
      const directory = join(root, folder)
      const manifest = JSON.parse(readFileSync(join(directory, 'theme.json'), 'utf8')) as ThemeManifest
      if (typeof manifest.theme_id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.theme_id) || manifest.theme_id.length > 50 || ids.has(manifest.theme_id)) {
        throw new Error(`Invalid or duplicate theme_id in ${folder}/theme.json`)
      }
      ids.add(manifest.theme_id)
      if (!manifest.name || !['common', 'rare', 'epic', 'legendary'].includes(manifest.rarity)) {
        throw new Error(`Set name and a valid rarity in ${folder}/theme.json`)
      }
      if (typeof manifest.is_starter !== 'boolean' || typeof manifest.is_active !== 'boolean' || !manifest.assets) {
        throw new Error(`Set is_starter, is_active and assets in ${folder}/theme.json`)
      }
      if (manifest.price != null && (!Number.isInteger(manifest.price) || manifest.price < 0)) {
        throw new Error(`Invalid price in ${folder}/theme.json`)
      }
      for (const scale of [manifest.piece_scale, manifest.board_layout?.scale]) {
        if (scale !== undefined && (!Number.isFinite(scale) || scale <= 0)) throw new Error(`Invalid scale in ${folder}/theme.json`)
      }
      if (manifest.builtin && manifest.theme_id !== 'classic-code') throw new Error(`Only classic-code can be builtin`)
      const files = new Set(readdirSync(directory))
      const checkFile = (file?: string) => {
        if (file && (!files.has(file) || file.includes('/') || file.includes('\\'))) {
          throw new Error(`Missing asset ${folder}/${file} (filenames are case-sensitive)`)
        }
      }
      checkFile(manifest.assets?.board)
      checkFile(manifest.thumbnail_url)
      for (const piece of pieces) {
        const single = manifest.assets?.pieces?.[piece]
        const team = manifest.assets?.teamPieces?.[piece]
        if (team && (!team.blue || !team.red)) throw new Error(`Both team models are required for ${piece} in ${folder}/theme.json`)
        if (!manifest.builtin && !single && !(team?.blue && team?.red)) {
          throw new Error(`Missing ${piece} model in ${folder}/theme.json`)
        }
        checkFile(single)
        checkFile(team?.blue)
        checkFile(team?.red)
      }
      return { ...manifest, folder }
    })
    .sort((a, b) => a.theme_id === 'classic-code' ? -1 : b.theme_id === 'classic-code' ? 1 : a.name.localeCompare(b.name))
  if (!ids.has('classic-code')) throw new Error('The classic-code theme manifest is required')
  return manifests
}

export function themeManifestPlugin(): Plugin {
  return {
    name: 'theme-manifests',
    config() {
      return { define: { __THEME_MANIFESTS__: JSON.stringify(readManifests()) } }
    },
    configureServer(server) {
      server.watcher.add(root)
      server.watcher.on('all', (event, file) => {
        if (['add', 'change', 'unlink'].includes(event) && file.endsWith('theme.json') && resolve(dirname(file)).startsWith(resolve(root))) {
          void server.restart()
        }
      })
    },
  }
}
