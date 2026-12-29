# Road Crosser

**Status: Finished (v1.0, December 2026).** Playable on desktop and phones, installable, plays offline.

A mother duck hops up an endless run of roads, cycle paths, railways and canals. Ducklings she finds follow in a line behind her. Lead the line to a pond to bring them home: a longer line is worth far more, but anything that hits it scares off that duckling and every one behind it.

**Play:** https://zach-shirley.github.io/road-crosser/

![Road Crosser: a duck in a red headscarf crosses a cycle path between roads full of traffic](docs/screenshot.png)

## How to play

- Hop with the arrow keys or WASD. On a phone, tap to hop up and swipe to hop any way.
- Each new row is a point. A pond comes every 15 rows and banks your line: 1 duckling is 5 points, 2 are 15, 3 are 30, 4 are 50, 5 are 75.
- Every pond has a footbridge. Take the bridge to keep your line for the next pond, where it could be worth much more, or could all run off on the way.
- If a vehicle hits your line, that duckling and the ones behind it run off. If it hits the mother duck, the run is over. Ducklings too far back to see are safe.
- Ducks can swim. Canals carry you along, so watch for boats. Red lights flash before a train.
- The view creeps upward, and the fox gets you if you fall off the bottom.
- Traffic gets faster and busier as you go, and the season changes every 30 rows.
- P or Esc pauses, M mutes. Your best score and the number of ducklings you've brought home are saved on this device.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5541
npm test
npm run build      # relative paths, so the build works at any address
```

## How it works

Vite and TypeScript with no runtime dependencies, drawn on a 2D canvas. `src/engine.ts` holds the rules apart from the drawing. Rows are made one at a time from a seeded random source: an open column wanders up the screen and bushes never stand on it, and traffic is spaced around a loop with a minimum gap. Where a vehicle is depends only on the time, so nothing drifts. `src/art.ts` draws everything; `src/audio.ts` synthesises the music and sounds with Web Audio. `build/pwa-plugin.ts` writes a service worker that only touches this game's own cache. GitHub Pages publishes the site from `.github/workflows/pages.yml` after the tests pass.

## Verification

`npm test` checks that bushes never close off the path (30 seeds, 300 rows each), traffic keeps usable gaps, ponds come every 15 rows, how ducklings follow, scatter and bank, hits, the fox, train warnings, and that a careful bot gets a good way up.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, art, synthesised audio and tests. Zach Shirley asked for an original road-crossing game for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.
