# Iso World

A procedurally generated, isometric exploration game for a small explorer,
built as a learning project with TypeScript, Vite and Three.js.

**Status:** M3, "The hero walks". A small pink tetrahedron walks over a chunk
of blocky hills and valleys built from a seed (the same seed always makes the
same land), with twinkling water and snow, seen through an isometric camera whose view you turn in smooth 90
degree steps. M0 ("Hello cube") proved the build and deploy chain, M1 added
the camera and M2 the terrain.

## Controls

| Pad button | Keyboard             | Touch screen        | Does                        |
| ---------- | -------------------- | ------------------- | --------------------------- |
| Move       | W A S D or arrows    | on-screen arrow pad | Walk, relative to the screen|
| A          | E                    | round **A** button  | Turn the view clockwise     |
| B          | Q                    | round **B** button  | Turn the view anticlockwise |
| Select     | Shift    | (later)             | Themes, from M5            |
| Start      | Enter    | (later)             | Pause, later               |

Water (the lowest level) and snow-capped peaks (the highest) are off limits, the
levels next to them (mud, deep snow) halve your speed, and both special levels
sparkle.

URL options: `?seed=volcano` (any text picks a different world), `?angles=8`
(also `16`, or `0` for free turning), `?debug`
(exposes `window.iso` in the console for experiments).

## Quick start

You need [Node.js](https://nodejs.org) version 22.18 or newer (the current LTS
version is fine). The tests rely on it being able to run TypeScript directly.

```bash
npm install      # download the dependencies (once)
npm run dev      # start the dev server, then open the address it prints
```

Edit any file in `src/` and save: the browser updates instantly.

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `npm run dev`       | Development server with instant reload                          |
| `npm run typecheck` | Check the types (Vite does not do this itself)                  |
| `npm test`          | Run the unit tests                                              |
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
index.html                  The page: one empty <div> and one <script>
src/main.ts                 Wires the pieces together
src/theme.ts                Colour themes
src/math/                   Angle, smoothing, seed and noise maths, with tests
src/iso/                    The isometric camera and its snapped turning
src/input/                  Keyboard and touch -> walking directions and A, B, Select, Start
src/hero/                   The hero: movement, ground following, and his mesh
src/world/                  Terrain data, how it is drawn, the stage, and sparkles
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
- [`docs/glossary.md`](docs/glossary.md): frontend and 3D terms, with
  comparisons to things you may know from backend and CDK work.

## Roadmap

| #  | Milestone                  | Summary                                           |
| -- | -------------------------- | ------------------------------------------------- |
| M0 | Hello cube                 | Build tools, 3D basics, deployment (done)         |
| M1 | Isometric stage            | Orthographic camera, grid floor, snapped turns (done) |
| M2 | Seeded terrain             | One chunk of procedural terrain (done)            |
| M3 | Tetrahedron walks          | Hero, input layer, collision (done)               |
| M4 | Wrapping world             | Many chunks that wrap round                       |
| M5 | Grid night / toy-box day   | Light and dark themes                             |
| M6 | Collect and inflate        | Platonic-solid collectibles, bits, saving         |
| M7 | Direction levels           | 4, 8, 16 and free movement                        |
| M8 | Body evolution             | The hero's shapes and levels                      |
| M9 | Customise                  | The machine, colours, gradients, shapes           |
| M10| Sound and polish           | Music, effects, big touch controls                |

**Planned follow-up (with M7):** replace the fixed step-up limit
(`MAX_STEP_UP` in `src/hero/hero.ts`, currently 0.75) with a jumping mechanic.
Still to decide: which button jumps (A and B turn the view), and how to keep
the "never trapped in a pit" guarantee that the generous step limit gives today.
