# Sound credits

All recorded sounds here are CC0 (public domain) or under the Pixabay Content License: free to use and change, also commercially, no credit required. Credited anyway.

| Sounds | Source | Licence |
|---|---|---|
| Rifle and pistol shots, magazine in/out, charging handle, bolt and slide release, dry fire, selector (`rifle*`, `pistol*`, `mag*`, `rack`, `bolt*`, `click`, `selector*`, `lock`) | **The Free Firearm Sound Library** (AR-15 and Walther PPQ recordings), mirrored at https://github.com/buddingmonkey/FreeFirearmsSFXLibrary | CC0 |
| Doors, lock rattle, unlock, cuffs, wire snip (`door_*`, `locked*`, `unlock`, `cuff*`, `snip*`) | **RPG Audio** by Kenney (kenney.nl), via https://github.com/Boyquotes/kenney-rpg-audio-for-godot | CC0 |
| Door kicks, bullet impacts, grenade bounces, being hit, breaker clunk, footsteps (`kick*`, `impact*`, `clink*`, `hurt*`, `power*`, `step_*`) | **Impact Sounds** by Kenney, via https://github.com/Boyquotes/kenney-impact-sounds-for-godot | CC0 |
| Explosions, flashbang (`boom*`, `flashbang*`) | **Sci-Fi Sounds** by Kenney, via https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot | CC0 |
| Menu and confirmation tones (`ui*`, `ok`, `error`) | **Interface Sounds** by Kenney, via https://github.com/Calinou/kenney-interface-sounds | CC0 |
| Race-car engine (`engine_f1`) | **grandprix** by freesound_community, from Pixabay (the file was named freesound_community-grandprix-61253) | Pixabay Content License |

Cut, converted to mono MP3 and level-matched by `tools/build_sfx.py`; the engine is cut into a seamless 16 s loop by `tools/engine_loop.py`. Rain, thunder, smoke hiss, ear ringing and the night-vision whine are synthesised in `public/js/audio.js`.

## The city (from You Can't Hide)

| Sounds | Source | Licence |
|---|---|---|
| Hostage sobbing, man (`vo_c_cry_m_*`) | **crying male** by freesound_community, from Pixabay (crying-male-103153) | Pixabay Content License |
| Hostage sobbing, woman (`vo_c_cry_f_*`) | **woman sobbing** by Dragon Studio, from Pixabay (woman-sobbing-372482) | Pixabay Content License |
| Relieved sigh (`vo_c_sigh_*`) | **male sigh** by freesound_community, from Pixabay (male-sigh-6763) | Pixabay Content License |
| Cry when hit (`vo_c_die_*`) | **male death sound** by vinodadora, from Pixabay (male-death-sound-128357) | Pixabay Content License |
| "Help! Help!" (`vo_c_help_*`) | **help help** by u_q2b5lx2vqb, from Pixabay (help-help-322552) | Pixabay Content License |
| The Halcyon's music (`club_music`) | **Lavender**, supplied by Jordan 11 Dec 2026 (a Logic Pro export; replaced Pixabay's *dance* by atlasaudio) | Jordan's to use |
| The dojo's music (`dojo_music`) | **80s Super Hero Retro Synthwave Trailer** by absounds, from Pixabay (272804); the trailer's track too | Pixabay Content License |
| The Battlefield's music (`bf_music`) | **Epic War** by nastelbom, from Pixabay (383905), supplied by Jordan 17 Dec 2026 | Pixabay Content License |
| The Battlefield's battle sounds under it (`bf_war`) | **Modern War** by dennish18, from Pixabay (129016), supplied by Jordan 17 Dec 2026 | Pixabay Content License |
| Cuffs coming off (`cuff_*`) | **RPG Audio** by Kenney | CC0 |

The Pixabay clips ship as obfuscated `.blx` packs (`tools/obf_audio.py`, You Can't Hide's format): the licence asks that they can't be
taken out of the game as plain files. Each voice take is one voice; the other (a woman's or a man's) is the same take pitch-shifted
(You Can't Hide's `tools/build_hostage_vo.py`). Spoken words ("Please help us!", "Thank you!") are the browser's text-to-speech.
