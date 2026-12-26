# District ensemble

Open Groove-Ensemble.blend with Blender 4.5. Each dancer has an armature and a painted, weighted skin. Choose actions in the Action Editor. Each action carries its beat count. The runtime plays them at the lesson or battle tempo. Dead Fool keeps his separate GD20 asset.

Run `python bake.py` with bpy 4.5 from this directory to rebuild the project and mobile library from the compressed source snapshot. Back up manual Blender edits first. This builder regenerates the scene. It does not read manual edits back from the project. Copy ensemble.bin to ../../district after checking the export. Only that compressed file is served to players.

The snapshot holds the original wardrobe surfaces, pose reference tracks, neutral joint transforms and fitted presets. The bake reduces geometry, preserves dye indices, blends the waist to the thighs, corrects ground contact and loop seams and samples the Blender actions. Keep partKey in city.js in sync with captured surface IDs. Run node --test tests/groove-ensemble.cjs from the project root to validate the asset. If a new part or library is unavailable the renderer keeps the original dancer for that outfit.
