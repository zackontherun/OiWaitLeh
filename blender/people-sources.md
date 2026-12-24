# People: sources and rights
- Body, face shapes, skinning weights: MakeHuman base mesh, targets and default rig, CC0 1.0 (src_assets/mh/LICENSE.ASSETS.md). Free for commercial use, no credit needed.
- Everything else is ours, made by the scripts in blender/people: clothes (cut from the helper surface, draped with Blender's cloth solver), hair, moustache, cap, tudung, shoes, trolleys, parcel, plant, bags, all textures (painted in code), all movement (src/characters, no recorded motion used).
- No scans, photographs, downloaded models, brands or real people.
Rebuild: `python t2.py <who> 2` (clothes, slow), `python person.py <who> 1024`, `python things.py`; repaint only: `finish.py <who>`, `things_finish.py`. Work files live in $PEOPLE_WORK.
