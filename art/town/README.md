# Midnight Market

Open Midnight-Market.blend in Blender 4.5. The edited district has 28 visibility groups. Each Blender object has a zone, slot and texture index. Material Preview shows the packed surface art and baked vertex tints. One Blender unit corresponds to one gameplay unit. Blender Z maps to game Y and Blender Y maps to negative game Z.

## Rebuild

Run these commands from this directory. The texture scripts use Python with NumPy, Pillow, WebP and the macOS supplemental fonts. The model builder uses Blender 4.5 Python with bpy. Save manual scene edits separately before rebuilding. The script regenerates the Blender scene from the layout and model definitions.

```
python3 textures.py
python3 streets.py
python3 build.py
cp town.bin facades.webp streets.webp ../../district/
```

Run `node --test tests/groove-town.cjs` at the project root after exporting. Keep block order in plan.py aligned with the navigation footprints in city.js.

## Mobile renderer

The GDT2 bundle contains the evaluated triangle data for each object. Positions use 1/320 unit precision, UVs are normalized 16-bit values and tints are encoded in sRGB. The renderer shares one atlas across architecture and a second texture across streets. Market buildings use independent camera culling. The active room controls visibility of the indoor sets. Interaction labels, artwork panels, the plaza logo and player-controlled objects stay in the game layer.
