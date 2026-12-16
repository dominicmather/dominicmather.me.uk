# Iso World

A procedurally generated, isometric exploration game for a small explorer,
built as a learning project with TypeScript, Vite and Three.js.

**Status:** M0, "Hello cube". A spinning cube that builds and deploys to
GitHub Pages. Everything else grows from here.

## Quick start

You need [Node.js](https://nodejs.org) (the current LTS version is fine).

```bash
npm install      # download the dependencies (once)
npm run dev      # start the dev server, then open the address it prints
```

Edit `src/main.ts` and save: the browser updates instantly.

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `npm run dev`       | Development server with instant reload                          |
| `npm run typecheck` | Check the types (Vite does not do this itself)                  |
| `npm run build`     | Type check, then build the finished site into `dist/`           |
| `npm run preview`   | Serve the built `dist/` locally, to check it before deploying   |

## Deploying to GitHub Pages

1. Create a repository and push this project to its `main` branch.
2. In the repository: **Settings -> Pages -> Build and deployment -> Source**,
   choose **GitHub Actions**.
3. Push again (or run the workflow by hand from the **Actions** tab). The
   workflow in `.github/workflows/deploy.yml` builds and publishes the site.
4. Your site appears at `https://<user>.github.io/<repo>/`.

**The previous homepage is kept.** Everything the site served before this
project (the original page, favicons, avatar and web manifest) now lives in
`public/`. Vite copies that folder to the site root unchanged, so the old page
is still available at `/home.html` and the icons are still at their old
addresses. The game itself is the new front page. Delete `public/home.html`
whenever you no longer want the old page.

This repository already deployed through GitHub Actions, so the Pages source
and the custom domain settings need no change. The new workflow
(`.github/workflows/deploy.yml`) replaces the old `static.yml`, which only
minified and published the files as they were.

## What is in here

```
index.html                  The page: one empty <div> and one <script>
public/                     Files copied to the site root unchanged
public/home.html            The previous homepage, kept at /home.html
src/main.ts                 The game code (heavily commented)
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
- [`docs/glossary.md`](docs/glossary.md): frontend and 3D terms, with
  comparisons to things you may know from backend and CDK work.

## Roadmap

| #  | Milestone                  | Summary                                           |
| -- | -------------------------- | ------------------------------------------------- |
| M0 | Hello cube                 | This project: build tools, 3D basics, deployment  |
| M1 | Isometric stage            | Orthographic camera, grid floor, snapped turns    |
| M2 | Seeded terrain             | One chunk of procedural terrain                   |
| M3 | Tetrahedron walks          | Hero, input layer, collision                      |
| M4 | Wrapping world             | Many chunks that wrap round                       |
| M5 | Grid night / toy-box day   | Light and dark themes                             |
| M6 | Collect and inflate        | Platonic-solid collectibles, bits, saving         |
| M7 | Direction levels           | 4, 8, 16 and free movement                        |
| M8 | Body evolution             | The hero's shapes and levels                      |
| M9 | Customise                  | The machine, colours, gradients, shapes           |
| M10| Sound and polish           | Music, effects, big touch controls                |
