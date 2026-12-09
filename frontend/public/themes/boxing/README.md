# Boxing Championship theme assets

Place the converted GLB exports in these locations:

- `Board.glb` (used as the arena)
- `Blue_King.glb` and `Red_King.glb`
- `Blue_Queen.glb` and `Red_Queen.glb`
- `Blue_Rook.glb` and `Red_Rook.glb`
- `Blue_Bishop.glb` and `Red_Bishop.glb`
- `Blue_Knight.glb` and `Red_Knight.glb`
- `Blue_pawn.glb` and `Red_pawn.glb`

Export one piece model per type with team-specific materials named `TEAM` in Blender. The renderer can then tint that material blue or red while preserving the model's other materials. Keep the model origin at the center of its base and align it upright on the Y axis. The board should be centered at its origin and have its playable 8x8 surface aligned to the existing 8x8 world-space board.

The original FBX files are kept in `Reference img/Boxing`; the GLB files in this folder are served to the browser.
