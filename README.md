# Iso World

A procedurally generated, isometric exploration game for a small explorer,
built as a learning project with TypeScript, Vite and Three.js.

**Status:** M10, "Sound", plus a start menu (see [docs/11-start-menu.md](docs/11-start-menu.md)). A small pink tetrahedron walks and jumps round a
big wrapping world of blocky hills, valleys, rippling water and snowy peaks
built from a seed (the same seed always makes the same land), in a dark glowing
"Grid night" look or a bright "Toy-box day" look. Spinning Platonic solids
are worth their face count in bits; collecting one adds to a purse, and
progress is saved. Bits are also his level: reaching 40, 110 and 220 bits turns
him into a cube, a tesseract (a cube in a cube) and a sphere, and makes walking
and turning the view finer (4 directions until level 4, then 8, 16 and free). Eleven levels in
all: on up through an octahedron, dodecahedron and icosahedron, a sphere again,
a figure with a spinning octahedron head, and finally a full figure with legs,
shoulders, hands and a head. Friendly flickering glitches cost a third of the
purse if touched (jump over them!), which can drop him back a level, but never
below level 1 (once he has reached level 9, never below level 8). From level 5
the Select button also offers modes that follow or oppose the real day and
night. The camera follows him and you turn the view in steps. M0 ("Hello cube")
proved the build and deploy chain, M1 added the camera, M2 the terrain, M3 the
hero, M4 the wrapping world, M5 the themes, M6 the collectibles and M7 the
levels.

## Controls

| Pad button | Keyboard             | Touch screen        | Does                        |
| ---------- | -------------------- | ------------------- | --------------------------- |
| Move       | W A S D or arrows    | on-screen arrow pad | Walk, relative to the screen|
| A          | Q                    | round red **A** button, right | Turn the view anticlockwise (curved arrow), from level 3 |
| B          | E                    | round green **B** button, bottom | Turn the view clockwise (curved arrow), from level 3 |
| X          | X                    | round blue **X** button, left| Use the machine, from level 9 |
| Y          | Y                    | round yellow **Y** button, top | Jump (about 8 levels high), from level 2 |
| Sound      | M                    | speaker button, top row, above the X button | Sound on / off |
| Select     | Shift    | small half-moon button, top right | Switch night / day (from level 5 also follow / oppose the clock) |
| Start      | Enter    | (later)             | Pause, later               |

Water (the lowest level) and snow-capped peaks (the highest) are off limits, the
levels next to them (mud, deep snow) halve your speed, water shows drifting
ripples and snow twinkles.

Walk onto a spinning shape to collect it (a tetrahedron is 4 bits, cube 6,
octahedron 8, dodecahedron 12, icosahedron 20). The counter in the top-left
only goes up. The game saves in your browser.

URL options: `?reset` (forget the saved game), `?theme=day` (or `night`), `?seed=volcano` (any text picks a different world), `?world=5`
(chunks round the world, 5 to 64, default 8), `?fps` (shows a frames-per-second
readout), `?angles=8`
(also `16`, or `0` for free turning), `?debug`
(exposes `window.iso` in the console for experiments).

## Quick start

You need [Node.js](https://nodejs.org) version 22.18 or newer (the current LTS
version is fine). The tests rely on it being able to run TypeScript directly.

```bash
npm install      # download the dependencies (once)
npm run dev      # start the dev server, then open the address it prints
```

Edit any file in `src/` and save: the browser updates instantly. The start menu
is the home page; the game is at `/v1/` (press right on V1.0).

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `npm run dev`       | Development server with instant reload                          |
| `npm run typecheck` | Check the types (Vite does not do this itself)                  |
| `npm test`          | Run the unit tests                                              |
| `npm run check:layout` | Check no control overlaps or leaves the screen (phones, portrait and landscape; needs Playwright, see the script) |
| `npm run build`     | Type check, then build the finished site into `dist/`           |
| `npm run preview`   | Serve the built `dist/` locally, to check it before deploying   |

## Deploying to GitHub Pages

1. Create a repository and push this project to its `main` branch.
2. In the repository: **Settings -> Pages -> Build and deployment -> Source**,
   choose **GitHub Actions**.
3. Push again (or run the workflow by hand from the **Actions** tab). The
   workflow in `.github/workflows/deploy.yml` builds and publishes the site.
4. Your site appears at `https://<user>.github.io/<repo>/`.

**The previous homepage is gone.** The original page and its assets (favicons,
avatar and web manifest) were removed when this project replaced it, and the
game is now the front page. They are still in the git history if you ever want
them back. Until a new icon is added, the browser tab shows a default icon.
(Static files that should be copied to the site root unchanged, such as an
icon, go in a `public/` folder, which Vite handles automatically.)

This repository already deployed through GitHub Actions, so the Pages source
and the custom domain settings need no change. The new workflow
(`.github/workflows/deploy.yml`) replaces the old `static.yml`, which only
minified and published the files as they were.

## What is in here

```
index.html                  The start menu page (V1.0 / V2.0)
v1/index.html               The game itself, served at /v1/
src/menu/                   The start menu: version list, saved-progress summary, entry point
src/main.ts                 Wires the pieces together
src/math/                   Angle, smoothing, seed and noise maths, with tests
src/iso/                    The isometric camera and its snapped turning
src/input/                  Keyboard and touch -> walking directions and A, B, Select, Start
src/theme.ts, themeStore.ts   The two colour themes, and remembering the choice
src/hero/                   The hero: movement, ground following, spawn finding, and his mesh
src/world/                  Terrain data, the wrapping world, chunk loading, drawing, sparkles,
                            and collectibles
src/progress.ts, save.ts    Bits collected, level, and saving them in the browser
src/levels.ts               Level thresholds, directions per level
src/fx/                     Bursts of dots (confetti for a level up)
src/hud.ts                  The bit counter and the circular level meter
src/style.css               Page styles
vite.config.ts              Build tool settings
tsconfig.json               TypeScript settings
package.json                Dependencies and the npm commands
.github/workflows/          The deploy pipeline
docs/                       Learning notes, one per milestone
```

## Learning notes

Each milestone gets a note in `docs/` explaining the new ideas in plain
words, with experiments to try.

- [`docs/00-hello-cube.md`](docs/00-hello-cube.md): how the cube, the build
  and the deploy fit together.
- [`docs/01-isometric-stage.md`](docs/01-isometric-stage.md): orthographic
  cameras, the isometric angle, snapped and eased turning, input, tests, and
  eight experiments to try.
- [`docs/02-seeded-terrain.md`](docs/02-seeded-terrain.md): seeds, hashing,
  value and fractal noise, heightmaps, instanced meshes, golden tests, and ten
  experiments to try.
- [`docs/03-the-hero-walks.md`](docs/03-the-hero-walks.md): screen-relative
  movement, facing, step-up and sliding, the tetrahedron's geometry, touch pad.
- [`docs/03b-special-terrain.md`](docs/03b-special-terrain.md): water and
  peaks you cannot enter, mud and deep snow, and the sparkle shader.
- [`docs/04-wrapping-world.md`](docs/04-wrapping-world.md): torus noise, the
  wrapping world, chunk loading, camera follow.
- [`docs/05-themes.md`](docs/05-themes.md): the day theme, colour ramps,
  switching themes cleanly, remembering the choice.
- [`docs/07-levels-and-jumping.md`](docs/07-levels-and-jumping.md): levels
  with hysteresis, a jump with real physics, morphing the hero, particles and
  friendly setbacks.
- [`docs/08-body-evolution.md`](docs/08-body-evolution.md): standing solids on
  a face, finding eyes with a ray, parts hung from pivots, the level 8 floor,
  and day and night modes that follow the clock.
- [`docs/09-customise.md`](docs/09-customise.md): gradients as vertex colours,
  per-part materials, swapping shapes at a fixed size, spending rules, and
  making the machine solid by wrapping the map.
- [`docs/10-sound.md`](docs/10-sound.md): synthesised music and effects with
  Web Audio, a scale that has no wrong notes, and the autoplay rules.
- [`docs/06-collect.md`](docs/06-collect.md): hash-placed collectibles, the
  purse, and saving to `localStorage`.
- [`docs/glossary.md`](docs/glossary.md): frontend and 3D terms, with
  comparisons to things you may know from backend and CDK work.

## Roadmap

| #  | Milestone                  | Summary                                           |
| -- | -------------------------- | ------------------------------------------------- |
| M0 | Hello cube                 | Build tools, 3D basics, deployment (done)         |
| M1 | Isometric stage            | Orthographic camera, grid floor, snapped turns (done) |
| M2 | Seeded terrain             | One chunk of procedural terrain (done)            |
| M3 | Tetrahedron walks          | Hero, input layer, collision (done)               |
| M4 | Wrapping world             | Many chunks that wrap round (done)                |
| M5 | Grid night / toy-box day   | Light and dark themes (done)                      |
| M6 | Collect                    | Platonic-solid collectibles, bits, saving (done)  |
| M7 | Levels                     | Direction levels, hero shapes, jump, setbacks (done) |
| M8 | Body evolution             | Levels 5 to 11, the figure, clock theme modes (done) |
| M9 | Customise                  | The machine, colours, gradients, shapes (done)    |
| M10| Sound and polish           | Music, effects, mute button (done)                |
| M11| Tidying up (provisional)   | Clean-up, and a fresh look at keyboard mappings and layouts once every button and feature exists |

**Planned follow-up (with M7):** replace the fixed step-up limit
(`MAX_STEP_UP` in `src/hero/hero.ts`, currently 0.75) with a jumping mechanic.
Still to decide: which button jumps (A and B turn the view), and how to keep
the "never trapped in a pit" guarantee that the generous step limit gives today.
