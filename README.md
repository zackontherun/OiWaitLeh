# Hold the Lift

A one-button horror game set in an old Singapore lift at 12.43 am.
If you leave someone behind, they can take the stairs. If you let them in, why are they waiting downstairs?

Five nights tell one story (`src/story.js`). Between floors the intercom asks questions and the light fails (`src/between.js`).

Play: https://zackontherun.github.io/OiWaitLeh/ (best on a phone, upright, with headphones)

- `main` is the site exactly as it is served. `development` is the source.
- On `development`: `npm install`, `npm run build` (writes `dist/`), `npm test`, `npm run verify` (build, rules, whole nights in a headless browser).
- To release: build, then copy `dist/` over `main`.

All rights reserved, apart from the third-party parts listed in `CREDITS.md`.
