# Sources and rights

| what | from | rights |
|---|---|---|
| Lift, corridors, notices, light | made for this game: modelled and rendered with the scripts in `blender/` | ours |
| Bodies and face shapes | MakeHuman base mesh and targets, then resculpted | CC0 1.0, free for commercial use |
| Clothes, hair, belongings, all textures, all movement | made for this game in code | ours |
| Pontianak and Hantu Tinggi | figures from Southeast Asian folklore; these versions are made for this game | ours |
| Three recorded screams, mixed into the runs | OpenGameArt pack "Female screams": `Girl_Scream` by tcrocker68 (freesound 235592), a scream by pushkin (241591), `WomanScream` by Archeos (261419) | CC0 1.0, free for commercial use |
| Lift motor, doors, trolley wheels, the block at night, the thing on the roof, the running at the end | made with OpenAI Sound for this project and supplied by its owner, then filtered and mixed by `tools-audio/foley.py` (`tools-audio/generated/`) | OpenAI's terms give the person who made it the output; it may not be unique, and must not be described as recorded by a human |
| Every other sound | synthesised by the scripts in `tools-audio/`; since 3.4.0 the screams and one breath use the recordings listed below | ours |
| Lettering of the title | drawn in code | ours |
| Text face | Overpass, Red Hat | SIL Open Font License 1.1 (`assets/fonts/OFL-Overpass.txt`) |
| 3D library | three.js | MIT (`LICENSE-three.txt`) |
| Phone to TV link | PeerJS, and its free public service that introduces the two devices | MIT |
| QR code | qrcode-generator, Kazuhiko Arase | MIT |

No accounts, no tracking. Progress stays on the phone. Nothing is sent anywhere after loading, except when somebody chooses to play on a TV: then the two devices find each other through PeerJS and talk directly.

## Voices and true faces (2.0.0)
- All the voices (the eight neighbours, the intercom, the whispers and the last shout) are AI performances made with OpenAI Sound for this project and supplied by its owner (`tools-audio/generated/voices/`), then levelled and treated by `tools-audio/voices.py`. No person was recorded. OpenAI requires players to be told: Settings says so, under Sound.
- The four true faces were repainted by `tools-faces/faces.py` from this project's own renders.

## New in 3.0.0
- Mrs Devi, Wei Jun, Mr Tan, Kak Yati and the pale woman: MakeHuman base mesh and targets (CC0), then resculpted, dressed and painted by `blender/people/` as the first four were.
- `tools-audio/maul.py`: the screams, the bang and the breath are synthesised by that script. No recordings.

## New in 3.1.0 and 3.2.0
- `assets/faces/`: the four photos on each night's card are this project's own renders of its own characters.

## New in 3.4.0
- The breathing behind you (`tools-audio/recorded/breath*.ogg`): from the "Horror Sound Effects Library" by Little Robot Sound Factory, www.littlerobotsoundfactory.com, licensed CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Cut, filtered and mixed.

## New in 3.5.0
- The CCTV screen and the raincoat: drawn in code, ours.

## New in 3.10.0
- Six machine-generated sounds and 322 machine-generated lines of speech (OpenAI Sound), in `tools-audio/generated/`. See the table.

## New in 3.12.0

- The 148 additional dialogue clips are synthetic performances made for this game using OpenAI Sound with the original cast references. The clips have been trimmed, filtered and mixed into the eight existing character banks.
