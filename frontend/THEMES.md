# Adding a 3D theme

Create a folder under `frontend/public/themes/`, for example `my-theme/`.
Add the GLB files and a `theme.json` file. Vite discovers the manifest automatically.
No TypeScript registry or Settings changes are needed. File names are case-sensitive.

```json
{
  "theme_id": "my-theme",
  "name": "My Theme",
  "description": "A new chess set.",
  "rarity": "rare",
  "is_starter": true,
  "is_active": true,
  "price": null,
  "thumbnail_url": "preview.png",
  "piece_scale": 1,
  "assets": {
    "board": "Board.glb",
    "pieces": {
      "king": "King.glb", "queen": "Queen.glb", "rook": "Rook.glb",
      "bishop": "Bishop.glb", "knight": "Knight.glb", "pawn": "Pawn.glb"
    }
  },
  "board_layout": { "scale": 1, "vertical_offset": -1.55 }
}
```

`thumbnail_url` and `board` are optional. Omit `board` to use the classic board.
For separate team models, use `assets.teamPieces` instead of `assets.pieces`,
with each piece shaped like `"king": { "blue": "Blue_King.glb", "red": "Red_King.glb" }`.
See the Roman and Boxing manifests for complete examples.

`piece_scale` multiplies the normal tile size. Models are centered and anchored
at their base. `board_layout.scale` and `vertical_offset` are in tile-size units.
Align the GLB playing squares to the 8×8 game grid. For a board with two model
units per square, use scale `0.5`. Set the vertical offset so the square tops
sit at the game’s tile height. Optional `hide_nodes`, `flat_surface_nodes` and
`arena_base` support arena models like Boxing.

Use `common`, `rare`, `epic` or `legendary` for rarity. Set `is_starter: true`
to make a theme immediately available to everyone. Set it to `false` for a
future unlockable theme. `price` is optional persistent-coin metadata. The
backend stores ownership and checks it when equipping. A shop, case-opening
flow, prices and drop probabilities are still to be implemented. Award themes
on the server using a transaction when that feature is added.

## Deploy and synchronize

On Render, leave **Root Directory** empty so the service can read the frontend
manifests. Set the build command to `bash backend/render-build.sh` and the start
command to `bash backend/render-start.sh`. The start script migrates the database
and synchronizes the catalog from the manifests. Render must deploy when
`frontend/public/themes/` changes. See [Render monorepo documentation](https://render.com/docs/monorepo-support).
Vercel can keep `frontend` as its root directory.

For local backend testing, from `backend` run
`python manage.py migrate` and `python manage.py sync_themes`.
Use `python manage.py sync_themes --check` to validate metadata without changing
the database. Local development defaults to SQLite for hosted Neon URLs.

Synchronization preserves ownership records and marks missing themes inactive.
Before changing an existing starter into a paid theme, grant ownership to users
who should retain access. The Django admin can manage ownership records.
