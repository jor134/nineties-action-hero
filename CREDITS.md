# Credits

All third-party assets are CC BY 4.0 unless noted; changes made for the game are listed. Show these credits in the
game's store listing and in an in-game credits screen before release.

| File | Asset | Author | Licence | Changes |
|---|---|---|---|---|
| `static/assets/dam.glb`, `dam_height.bin` | "gt racing 2 - glen canyon dam" https://sketchfab.com/3d-models/gt-racing-2-glen-canyon-dam-194f8a8c465f4e578ef45e3a4cc3932a | amogusstrikesback2 (https://sketchfab.com/amogusstrikesback2) | labelled CC BY 4.0 (**see warning below**) | meshes merged per material, skybox dropped, doorways and a fence breach cut, textures re-encoded, height field extracted (`tools/dam_build.py`) |
| `static/assets/models/hero.glb` | "S.W.A.T. Operator" (4k followers special remaster) | Mateusz Woliński | CC BY 4.0 | helmet, goggles and held gun removed, balaclava repainted as a head, headband added, uniform retinted (`tools/hero_restyle.py`, `tools/rig_glb.py`) |
| `static/assets/models/thug.glb` | "terrorist" https://sketchfab.com/3d-models/terrorist-ccce1abd9086451da3bed9ec30c82c37 | DJMaesen | CC BY 4.0 | from You Can't Hide (textures re-encoded, animation removed) |
| `static/assets/models/gunman.glb` | "Terrorist 4" https://sketchfab.com/3d-models/terrorist-4-5c7aa149588f418eacb72adc9beea1ec | Upgrade titan camera man | CC BY 4.0 | from You Can't Hide |
| `static/assets/models/boss.glb` (hostages) | "Business Man" https://sketchfab.com/3d-models/business-man-71abfba65139471dabac10ffeb5bf2bb | qsardor | CC BY 4.0 | from You Can't Hide |
| `static/assets/models/rifle.glb`, `rifle_lo.glb` | "Assault rifle M4A1" | bobeer | CC BY 4.0 | simplified (`tools/slim_static.py`) |
| `static/assets/models/pistol.glb` | "tactical pistol with red dot" | N3ON_fx | Sketchfab Standard | simplified |
| `static/assets/models/heli.glb` | "Bell Huey helicopter" https://sketchfab.com/3d-models/bell-huey-helicopter-755d8518a06e41b19752c1b54c0da588 | Duane's Mind | CC BY 4.0 | from You Can't Hide |
| `static/assets/sfx/*` | see `static/assets/sfx/CREDITS.md` | Free Firearm Sound Library, Kenney | CC0 | from You Can't Hide |

**Warning, dam map:** the upload is labelled CC BY 4.0, but it is a model taken from Gameloft's game *GT Racing 2*. The uploader
can't license Gameloft's work, so the CC BY label doesn't make it safe to publish. Fine for private testing; replace it with
a model you have the rights to (or your own) before any store release or public link.

Dojo textures, the Matrix terminal, icons and all code are original to this project.
`tools/qem.c`, `tools/rig_glb.py`, `tools/pack_glb.py` come from You Can't Hide.
