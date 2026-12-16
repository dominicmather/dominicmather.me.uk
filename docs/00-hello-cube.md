# M0: Hello cube

**Goal:** a spinning cube on a web page that builds with one command and
deploys by pushing to GitHub. Nothing about the game yet: this milestone is
about getting the whole chain working, from source code to a live site.

## The big picture

```
 you edit src/main.ts
        |
        v
 npm run dev  ------>  browser shows the change instantly   (while building)
        |
 git push to main
        |
        v
 GitHub Actions:  npm ci -> typecheck -> npm run build -> upload dist/
        |
        v
 GitHub Pages serves dist/ as a plain static website
```

There is no server and no database. The browser downloads files and runs the
game on the player's own device. That is why hosting is free and why it will
stay free.

## Ideas in this milestone

### 1. Build tools (Vite, npm, TypeScript)

Browsers understand JavaScript, not TypeScript, and a game made of many files
is slow to load one by one. A **bundler** turns the TypeScript source into a
few optimised files.

| Frontend thing             | A comparison from CDK work                              |
| -------------------------- | ------------------------------------------------------- |
| `package.json`             | The same file you already know                          |
| `npm run build`            | Like `cdk synth`: source in, deployable output out      |
| `dist/` folder             | Like `cdk.out`: the generated result, never edited      |
| `npm run dev`              | Like `cdk watch`, but for a page, and much faster       |
| `tsc --noEmit`             | The type check. Vite compiles TypeScript but does not check it |
| GitHub Actions workflow    | A small pipeline: build stage, then deploy stage        |

### 2. Modules

`import { Scene } from 'three'` is an ES module import, the same idea as in
your CDK code. `index.html` loads `src/main.ts` with `type="module"`, and Vite
follows every import from there.

### 3. The five things every 3D scene needs

Open `src/main.ts` and find each one. They appear in the file in this order:

1. **Renderer:** owns the `<canvas>` and draws with the GPU (through WebGL).
2. **Scene:** the container for everything that exists in the world.
3. **Camera:** where the viewer is and what they are looking at.
4. **Mesh:** a visible thing, made of a *geometry* (shape) and a *material*
   (surface look).
5. **Lights:** shaded materials are black without them.

### 4. The scene graph

Objects can be children of other objects, and a child moves with its parent.
The cyan outline is a child of the cube, so it spins with it for free. Later,
the hero's arms, legs and head will be children of his body.

### 5. The animation loop

Games redraw many times a second. `renderer.setAnimationLoop` calls our
function once per screen refresh. We compute the rotation from the clock, not
from "add a bit each frame", so it spins at the same speed on any screen.

### 6. Coordinates

Three.js: **x is right, y is up, z is towards you**. The cube sits at the
origin, `(0, 0, 0)`. The camera is at `(3, 2.5, 4)` and looks back at it.
Angles are in **radians**: a full turn is `2 * Math.PI`.

## Try this

Change one thing at a time and save; the page updates by itself.

1. **Speed:** change `0.8` in `cube.rotation.y = seconds * 0.8`. What does a
   negative number do?
2. **Colour:** change `cubeEdge` in `PALETTE` to `0xff00aa`. Hex colours are
   `0xRRGGBB`.
3. **Camera:** move `camera.position` to `(0, 0, 5)`. You are now looking
   straight at one face. Try `(0, 6, 0.01)` for a view from above.
4. **Shape:** replace `BoxGeometry(1, 1, 1)` with `BoxGeometry(2, 1, 1)`.
   Does the outline still match? Why?
5. **Break the lights:** comment out the two `scene.add(...)` light lines.
   What colour is the cube now, and why?
6. **Break the resize handler:** comment it out, then resize the window.
7. **Frame rate:** change the loop so it adds `0.01` to the rotation every
   frame instead of using `seconds`. It looks the same on your screen. Why
   would it spin faster on a 144 Hz monitor?
8. **A type error:** write `cube.rotation.y = 'fast'` and run
   `npm run typecheck`. Read the message TypeScript gives you.

## Common problems

- **Black screen:** open the browser's developer tools (F12) and look at the
  Console tab for red error messages.
- **A cube but no colour:** the lights are missing or too dim.
- **Deploy works but the page is blank:** check **Settings -> Pages -> Source**
  is set to **GitHub Actions**, and that `base: './'` is still set in
  `vite.config.ts`.
- **Build warns about a large chunk:** Three.js is big (several hundred KB
  after bundling). That is normal here; we will look at it when we polish.

## Next: M1, the isometric stage

We swap the perspective camera for an orthographic one placed at the classic
isometric angle, add a grid floor, and let two buttons turn the view in
smooth, snapped steps. You will see exactly why parallel lines stay parallel
and what "isometric" means in numbers.
