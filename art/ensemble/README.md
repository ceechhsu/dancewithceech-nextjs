# District ensemble

Open Groove-Ensemble.blend with Blender 4.5. Each dancer has an armature and a painted, weighted skin. Choose actions in the Action Editor. Each action carries its beat count. The runtime plays them at the lesson or battle tempo. Dead Fool keeps his separate GD20 asset.

Run `python bake.py` with bpy 4.5 from this directory to rebuild the project and mobile library from the compressed source snapshot. Back up manual Blender edits first. This builder regenerates the scene. It does not read manual edits back from the project. Copy ensemble.bin to ../../district after checking the export. Only that compressed file is served to players.

The snapshot holds the original wardrobe surfaces, pose reference tracks, neutral joint transforms and fitted presets. The bake reduces geometry, preserves dye indices, blends the waist to the thighs, corrects ground contact and loop seams and samples the Blender actions. Keep partKey in city.js in sync with captured surface IDs. Run node --test tests/groove-ensemble.cjs from the project root to validate the asset. If a new part or library is unavailable the renderer keeps the original dancer for that outfit.

## Top Rock

The **Top-Rock.blend** action runs once across all eight bars of Levels 25–28.
Its 512 poses follow the lead dancer in *Old School Dictionary / Sections /
22 - Top Rock to Music* from 00:20.00 to 00:38.82 at 102 BPM. The first nine
frames play during the count-in to align the first foot plant with beat one.
The same clock drives the choreography and both lanes. The exit eases out.

With Blender 4.5's bpy and NumPy installed, run `python art/ensemble/toprock.py`
from the project root. The script opens the ensemble, saves a separate
Blender file and exports the evaluated action to `district/toprock.bin`.
Save manual Blender edits separately before rebuilding.

`toprock-motion.npz` contains the fitted and corrected upper-body curves at 16
samples per beat (yaw/pitch/roll, gaze, right upper and lower arm directions,
then left upper and lower arm directions). The foot plants, kicks, turn and
hip path are keyed in the script. The dancer stays inside the two-hand stage.
Only the compressed action is served to these practice levels.

## Tutting

Levels 29–32 use `Tutting.blend`, an eight-bar study of the lead dancer in
*Old School Dictionary / Sections / 43 - Tutting*, 01:03.00–01:21.24.
The first 1.78 beats play over the count-in. The hands and feet follow
the lesson clock, holding the final shape instead of looping.
The reference video and audio stay outside the game.

Run `python art/ensemble/tutting.py` with Blender 4.5 bpy and NumPy installed.
This rebuilds the separate Blender file from the ensemble and writes
`district/tutting.bin`. The first 13 channels use the ensemble action format.
Two extra wrist quaternions (right then left, packed signed 16-bit XYZW per
sample) follow all 512 body samples. Only the stage player's skeleton needs
these joints. Leave their indices at 13 and 14. Verify the export with
`node --test tests/groove-tutting.cjs tests/groove-toprock.cjs`.

## Party Machine

Levels 33–36 use `Party-Machine.blend`. The source is the lead dancer in
*New School Dictionary / landscape / Party Machine*, 00:20.00–00:37.55
(32 beats at 0.5484 seconds per beat). The first beat falls about 0.09 beats
after the cut. Align that beat with the start of play and keep the existing
lesson tempos. During the two close-ups, the lower body follows the matching
steps from full-body shots. Each phrase has its own arm and travel accents.

Run `python art/ensemble/party_machine.py` with Blender 4.5 bpy and NumPy.
It writes the Blender study and `district/partymachine.bin` using the same
15-joint layout as Tutting. The game loads only the motion data on demand.
Check the export with `node --test tests/groove-party-machine.cjs`.

## Shop wardrobe

Open Groove-Wardrobe.blend in Blender 4.5. The shop pieces are laid out on a display rack. Their origins are local to the matching head, foot, torso or arm bone. Keep the object transforms intact and edit the mesh in Edit Mode. The black hat meshes supply the geometry for every colour. The coloured copies are visual references. Material slot numbers are the runtime fabric indices.

Install `zopfli==0.2.3.post1` alongside bpy 4.5. Run `python wardrobe.py --export` in that environment to export from the saved project into district/ensemble.bin. Repeat this step after copying any new base ensemble from bake.py. Running `python wardrobe.py` without the flag regenerates the Blender project from the procedural patterns and overwrites manual edits.

The exporter replaces the reserved 0xD7C1 parts and preserves the base library and animation clips. It quantizes the new pieces on a 0.001-unit grid. The game binds the garments in wardrobeFor and uses the existing outfit fit controls. Zopfli keeps the combined gzip bundle below 550,000 bytes. Check with `node --test tests/groove-ensemble.cjs tests/groove-basics.cjs` before releasing.

The starter tee uses parts 13–15 for the shell, short sleeve and forearm. Part 16 holds the bare foot and flip-flop. Runtime skin material 3 follows the dancer's complexion and the other foot mirrors the first. The plain starter jeans use cut 5 of the existing animated trouser skin in `tailoredLeg`.

### Purple Sprague loafers

Open `Sprague.blend` in Blender 4.5. Edit the master in Edit Mode and preserve the mesh data's `finish` property. The second shoe instances the master. The Fitting room collection supplies the detailed model and the hidden Street collection supplies walking and dancing geometry. The lighting rig and the two quilting meshes marked `studio_only` stay in Blender. The game shades the 30-unit quilt cells, thread, velvet and reflected light at each pixel in `spragueFinish`.

Run `python sprague.py --export` with bpy 4.5 to pack the saved file into `district/sprague.bin`. Running without the flag regenerates the file from the pattern and overwrites edits. The SPR1 file stores two indexed meshes in fitting and street order, with positions relative to the foot joint. The game loads it once on first wear and keeps wardrobe part 12 available if the request fails. Check with `node --test tests/groove-sprague.cjs tests/groove-mirror.cjs`.

The [purple Sprague gallery at Men's Wearhouse](https://www.menswearhouse.com/p/stacy-adams-sprague-moc-toe-bit-loafers-tmw-43g5?color=purple) supplied visual references. No retailer images ship with the game.

### Formal hats and Oxfords

The [Bailey derby](https://www.nordstrom.com/s/derby-hat/2522359?color=black&size=x-large), [Ferrecci top hat](https://ferrecciusa.com/products/classic-premium-wool-tophat-black?variant=47251904037103) and [Stacy Adams Tinsley Wingtip Oxford](https://www.stacyadams.com/shop/style/25092-111.html) informed the silhouettes, finish and trim. The meshes are original and the game has no dependency on the retail photographs.

Run `python millinery.py --export` and `python tinsley.py --export` in this directory with Blender's bpy 4.5 to repack Derby.blend, TopHat.blend and Tinsley.blend. Omit `--export` only to regenerate the Blender sources from the procedural patterns. Keep the Fitting room and Street collections and the mesh finish indices intact. Both shoe patterns import shoe_tools.py for shared construction and packing. The runtime adds the second shoe and shades each hat variant with the same geometry.

The guest and signed-in routes serve compressed files on first wear. The shop and avatar editor use the fitting mesh, with the street mesh used during play. The standard wardrobe remains available while models load. Run `node --test tests/groove-formal.cjs tests/groove-sprague.cjs tests/groove-mirror.cjs` from the project root after exporting.
