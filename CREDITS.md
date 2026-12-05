# Credits

All third-party assets are CC BY 4.0 unless noted; changes made for the game are listed. Show these credits in the
game's store listing and in an in-game credits screen before release.

| File | Asset | Author | Licence | Changes |
|---|---|---|---|---|
| `static/assets/models/hero.glb` | "S.W.A.T. Operator" (4k followers special remaster) | Mateusz Woliński | CC BY 4.0 | helmet, goggles and held gun removed, balaclava repainted as a head, headband added, uniform retinted (`tools/hero_restyle.py`, `tools/rig_glb.py`) |
| `static/assets/models/thug.glb` | "terrorist" https://sketchfab.com/3d-models/terrorist-ccce1abd9086451da3bed9ec30c82c37 | DJMaesen | CC BY 4.0 | from You Can't Hide (textures re-encoded, animation removed) |
| `static/assets/models/gunman.glb` | "Terrorist 4" https://sketchfab.com/3d-models/terrorist-4-5c7aa149588f418eacb72adc9beea1ec | Upgrade titan camera man | CC BY 4.0 | from You Can't Hide |
| `static/assets/models/boss.glb` (hostages) | "Business Man" https://sketchfab.com/3d-models/business-man-71abfba65139471dabac10ffeb5bf2bb | qsardor | CC BY 4.0 | from You Can't Hide |
| `static/assets/models/trees.glb` | pine textures from "Circuit de Spa-Francorchamps 1992 layout" | Dave Love (Tyler_Dave, Sketchfab) | CC BY 4.0 | via You Can't Hide's Grand Prix circuit; the two pine pictures only, on crossed cards cut to the tree outline in geometry (`tools/gp_trees.py`) |
| `static/assets/models/pine_lowpoly.glb` | pine_tree_1 from "low poly nature pack" | flo-bit | CC0 | stand-in if trees.glb is missing |
| `static/assets/models/cars.glb` | "Generic passenger car pack" | Comrade1280 | CC BY 4.0 | from You Can't Hide: each car gathered with its wheels into one node, ground disc dropped, textures re-encoded to 512 px JPEG; here the glass is drawn opaque and dark |
| `static/assets/models/rifle.glb`, `rifle_lo.glb` | "Assault rifle M4A1" | bobeer | CC BY 4.0 | simplified (`tools/slim_static.py`) |
| `static/assets/models/neo.glb` | "Neo Pintura" | Nerorule (https://sketchfab.com/Nerorule) | CC BY 4.0 | rigged with the hero's Mixamo skeleton fitted to the body and skin weights by bone distance (`tools/neo_rig.py`), welded, simplified (`tools/rig_glb.py`), back faces added (`tools/double_side.py`) |
| `static/assets/models/pistol.glb` | "Pistol 9mm Custom" | ~D-Try~ (https://sketchfab.com/DTry) | CC BY 4.0 | from You Can't Hide: the assembled pistol without the suppressor and the red dot's lens, baked to the game's gun frame, base colour only (`tools/pistol9.py`) |
| `static/assets/models/heli.glb` | "Bell Huey helicopter" https://sketchfab.com/3d-models/bell-huey-helicopter-755d8518a06e41b19752c1b54c0da588 | Duane's Mind | CC BY 4.0 | from You Can't Hide |
| `static/assets/sfx/*` | see `static/assets/sfx/CREDITS.md` | Free Firearm Sound Library, Kenney | CC0 | from You Can't Hide |

The dam map (`static/assets/dam.glb`, `dam_height.bin`: model, textures, layout; made by `tools/dam_make.py` and `tools/dam_build.py`),
dojo textures, the Matrix terminal, icons and all code are original to this project.
`tools/qem.c`, `tools/rig_glb.py`, `tools/pack_glb.py` come from You Can't Hide.
