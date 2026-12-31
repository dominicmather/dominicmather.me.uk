# dominicmather.me.uk

The start menu for https://dominicmather.me.uk/. It lists each version of the
procedurally generated isometric game and sends you to it:

| Version | Where it lives                                                        |
| ------- | --------------------------------------------------------------------- |
| V1.0    | https://iso-v1.dominicmather.me.uk/ (repo `dominicmather/iso-v1.dominicmather.me.uk`) |
| V2.0    | https://iso-v2.dominicmather.me.uk/ (repo `dominicmather/iso-v2.dominicmather.me.uk`) |

Up and down choose a version; right (or Enter, or tapping the chosen row) starts
it. The list is in `src/menu/versions.ts`: to add a version, add one line there.

The game's earlier history, including the code that used to live here, is in this
repository's git history up to commit
[`e1ac7f2`](https://github.com/dominicmather/dominicmather.me.uk/commit/e1ac7f2d1a3ab92228ee976d0a7c3cf8e560a65abdeb3cba5d3d4d2ea3a7e06d).
How the menu and the separate repositories fit together is explained in
[docs/11-start-menu.md](docs/11-start-menu.md).

## Quick start

You need [Node.js](https://nodejs.org) version 22.18 or newer.

```bash
npm install      # download the dependencies (once)
npm run dev      # start the dev server, then open the address it prints
```

| Command                | What it does                                                    |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev`          | Development server with instant reload                          |
| `npm run typecheck`    | Check the types                                                 |
| `npm test`             | Run the unit tests                                              |
| `npm run check:layout` | Check no menu control overlaps or leaves the screen (needs Playwright, see the script) |
| `npm run build`        | Type check, then build the site into `dist/`                    |
| `npm run preview`      | Serve the built `dist/` locally                                 |

Pushing to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`).

## What is in here

```
index.html                  The start menu page
src/menu/                   Version list and the menu's entry point
src/audio/, src/input/, src/hud.ts, src/theme*.ts, src/hero/direction.ts, src/math/angles.ts
                            The few shared pieces the menu reuses (sound, keys and touch,
                            the level circle, day/night themes)
src/style.css               Page styles
docs/11-start-menu.md       Notes on the menu and on hosting several versions
```
