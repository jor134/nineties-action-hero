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
| `static/assets/models/hero_rambo.glb` | "John Rambo" (https://sketchfab.com/3d-models/john-rambo-d82a5f6418f24667971389705cac054a) | Tremolo_1404_ (https://sketchfab.com/Tremolo_1404_) | CC BY 4.0 | re-rigged with the hero's skeleton fitted to the body (`tools/auto_rig.py rambo`), simplified with seams locked, packed to one texture (`tools/hero_pack.py`) |
| `static/assets/models/hero_noir.glb` | "Spider noir Nicolas Cage 3d model ftu" (https://sketchfab.com/3d-models/spider-noir-nicolas-cage-3d-model-ftu-12b59903f4244bbd8fb9a0a7ce2e6994) | Sunny khude 3d model (https://sketchfab.com/sunnykhude) | CC BY 4.0 | re-rigged with the hero's skeleton fitted to the body (`tools/auto_rig.py noir`), simplified with seams locked, packed to one texture (`tools/hero_pack.py`) |
| `static/assets/models/hero_t800.glb` | "Terminator+lewis-dieselgun" (https://sketchfab.com/3d-models/terminatorlewis-dieselgun-1a46dae072b94d9d833f848481c89e52) | Vasian-Digital3D (https://sketchfab.com/Vasian-Digital3D) | CC BY 4.0 | re-rigged with the hero's skeleton fitted to the body (`tools/auto_rig.py t800`), simplified with seams locked, packed to one texture (`tools/hero_pack.py`) |
| `static/assets/models/hero_cruise.glb` | "tom cruise 3d model fts" (https://sketchfab.com/3d-models/tom-cruise-3d-model-fts-2f850607adac4307ab309fd131f4b4fe) | technical sunny aarti sunil khude (https://sketchfab.com/sunnykhude) | CC BY 4.0 | re-rigged with the hero's skeleton fitted to the body (`tools/auto_rig.py cruise`), simplified with seams locked, packed to one texture (`tools/hero_pack.py`) |
| `static/assets/models/hero_blade.glb` | "01 Blade MUA" (https://sketchfab.com/3d-models/01-blade-mua-c89e5587bea14bc5b2af67ac1166e482) | ak2yny (https://sketchfab.com/ak2yny) | CC BY 4.0 | re-rigged with the hero's skeleton fitted to the body (`tools/auto_rig.py blade`), simplified with seams locked, packed to one texture (`tools/hero_pack.py`) |
| `static/assets/models/hero_predator.glb` | "Predator" (https://sketchfab.com/3d-models/predator-e1d9c2fa134644df9760c9b87b5587ff) | GekWyd (https://sketchfab.com/deanplays) | CC BY 4.0 | re-rigged with the hero's skeleton fitted to the body (`tools/auto_rig.py predator`), simplified with seams locked, packed to one texture (`tools/hero_pack.py`) |
| `static/assets/models/hero_mcclane.glb` | "John Mc Lame Digital Human" (https://sketchfab.com/3d-models/john-mc-lame-digital-human-ed210c32a79747d1ac49331767dc59c9) | Miguelangelo Rosario (https://sketchfab.com/miguelangelo2k) | CC BY 4.0 | re-rigged with the hero's skeleton fitted to the body (`tools/auto_rig.py mcclane`), simplified with seams locked, packed to one texture (`tools/hero_pack.py`) |
| `static/assets/models/mg.glb` | the Lewis-style diesel gun from "TerminatorLewis-dieselgun" | Vasian-Digital3D | CC BY 4.0 | taken out of the Terminator model (its own material), turned straight, 1.25 m, baked to the gun frame, colour texture only (`tools/mg_extract.py`) |
| `static/assets/models/pistol.glb` | "Pistol 9mm Custom" | ~D-Try~ (https://sketchfab.com/DTry) | CC BY 4.0 | from You Can't Hide: the assembled pistol without the suppressor and the red dot's lens, baked to the game's gun frame, base colour only (`tools/pistol9.py`) |
| `static/assets/models/heli.glb` | "Bell Huey helicopter" https://sketchfab.com/3d-models/bell-huey-helicopter-755d8518a06e41b19752c1b54c0da588 | Duane's Mind | CC BY 4.0 | from You Can't Hide |
| `static/assets/sfx/*` | see `static/assets/sfx/CREDITS.md` | Free Firearm Sound Library, Kenney | CC0 | from You Can't Hide |

The dam map (`static/assets/dam.glb`, `dam_height.bin`: model, textures, layout; made by `tools/dam_make.py` and `tools/dam_build.py`),
dojo textures, the Matrix terminal, icons and all code are original to this project.
`tools/qem.c`, `tools/rig_glb.py`, `tools/pack_glb.py` come from You Can't Hide.
