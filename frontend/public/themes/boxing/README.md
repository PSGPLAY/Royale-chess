# Boxing Championship theme assets

Place the converted GLB exports in these locations:

- `board/board.glb` (also used as the arena)
- `pieces/king.glb`
- `pieces/queen.glb`
- `pieces/rook.glb`
- `pieces/bishop.glb`
- `pieces/knight.glb`
- `pieces/pawn.glb`

Export one piece model per type with team-specific materials named `TEAM` in Blender. The renderer can then tint that material blue or red while preserving the model's other materials. Keep the model origin at the center of its base and align it upright on the Y axis. The board should be centered at its origin and have its playable 8x8 surface aligned to the existing 8x8 world-space board.

The original FBX files are kept in `Reference img/Boxing`; this folder is the frontend-served runtime asset location. No GLB files have been added yet because the project currently contains only FBX exports.
