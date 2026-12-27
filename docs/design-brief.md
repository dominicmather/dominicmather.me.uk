# Isometric world game: design brief and milestones

Dec 13, 2026

> A snapshot of the working design brief, exported from the Claude doc on 2026-12-16. The levels, collectibles and milestones are proposals to tune while playing and building, so the live doc may move ahead of this copy.

## Vision and goals

A small, explorable isometric world where a minifigure-style hero walks around, collects glowing Platonic solids and watches the world grow around him. It lives on a personal website, costs nothing to host, and doubles as a learning project.

- A procedurally generated world that feels endless to walk but is finite in memory.
- A modern-retro look: Tron's glowing grid, SimCity's isometric blocks, Knight Lore's solid shapes, Darwinia's low-poly styling, LEGO-minifigure solidity. Whilst avoiding looking too specifically like any of the above.
- A progression that never punishes: the hero first gains more directions to move and view in, then new body shapes built from the solids, as they collect things.
- Free hosting for good: static files only, no servers.
- Code and docs written to teach, because the project is also a re-learning exercise.

Future scope:

- **Near to mid term:** simple background score and interaction noises.
- **Mid term:** other characters in various shades of baddie, but no specific villain.
- **2 player mode:** local only, as a split-window option on one device (timing to be decided).
- **Long term:** accounts through a passwordless "magic" method (email link, QR code or similar).
- **Future release:** a 4 player mode.
- **Out of scope:** text-heavy menus, backends, full multiplayer.

## Players and how they play

A young child starts by watching an adult play, then plays with a few simple controls, then gradually gets more of them. The design rule: if a very young child can't understand something by watching, simplify it.

1. **Watching:** an adult plays; the world, colours and collecting have to be readable at a glance.
2. **Minimal controls:** arrows or WASD to move, then a few buttons (A, B, Select, Start, etc...).
3. **Later:** mouse and touch.

Consequences for the design: big, obvious controls; no reading required; no way to lose; bright, immediate feedback when he collects something.

## Look and feel

Chunky blocks with crisp edge outlines and (mostly) flat shading, a hero built from simple solids, and a glowing grid that the world grows out of. Every colour comes from a theme palette, so a light and a dark look cost almost nothing extra. The games above are inspiration only: the finished look should not resemble any one of them too closely.

|  | Grid night | Toy-box day |
| --- | --- | --- |
| Mood | Tron: dark ground, neon edges | Bright, friendly, toy-like |
| Ground and sky | Near-black, faint grid lines | Soft pastel, light sky |
| Blocks | Dark with glowing outlines | Saturated primaries, soft shadows |
| Collectibles | Glowing Platonic solids | Candy-coloured Platonic solids |

Theme options grow with the hero's level. He starts with just the two looks above, which Select switches between. At a later level (proposed: level 6) two more modes unlock, both tied to the day and night cycle: follow it (dark at night, light by day) or oppose it (dark by day, light at night). The cycle follows the player's own clock.

## The world

The world wraps around like Pac-Man: walk off one edge and arrive at the opposite one. That makes it endless to walk but finite in size, so memory stays bounded. A true sphere is awkward in isometric (distorted grid, awkward poles), so we wrap a flat world instead and can fake a tiny-planet horizon with a shader later.

- **Chunks:** the world is a fixed grid of square chunks. Starting guess, to be tuned: 16 by 16 tiles per chunk, 32 by 32 chunks in the wrap. As built in M4: 24 by 24 tiles per chunk and 8 by 8 chunks (192 by 192 tiles), with a 5 by 5 window of chunk meshes kept round the hero.
- **Seeded generation:** terrain comes from seeded noise, so the same seed always gives the same world, and a seed can be shared.
- **Seamless wrapping:** noise is sampled on a torus (a 4D trick) so the left and right edges, and top and bottom, match.
- **Inflate and deflate (dropped):** the original idea was bare wireframe space that inflates round collected things while far chunks deflate. It was built in M6, then removed after play-testing: simply collecting into a purse is the better game for now, and the whole world stays visible. The chunk loader still keeps only the chunks near him drawn.
- **Saving:** because terrain regenerates from the seed, only what he has collected needs saving, in the browser's local storage.

## Character, levels and upgrades

The hero starts as a tetrahedron that can face and walk in only 4 directions, like a chess pawn, and the camera turns in 4 steps too. Collecting solids raises his level. The first four levels add direction "bits" for movement and view. His shape follows the same numbers: a solid with 4, 8 or 16 vertices (2 to the power of the bits), then a sphere once movement is free. After that his body passes through the remaining Platonic solids, then becomes a sphere, and finally a figure assembled from several solids. From level 8 he can also spend collectibles to colour his body, with more options at each level up to free play at level 11. Level numbers and thresholds below are a first proposal to tune in play-testing.

| Level | Movement and view | Body | He can choose |
| --- | --- | --- | --- |
| 1 | 4 directions, 4 camera angles (2-bit) | Tetrahedron (4 vertices) | Night or day theme. Walking only: no jump, no view turning |
| 2 | 4 | Cube (8 vertices) | Jump (Y button appears) |
| 3 | 4 | Tesseract: a cube inside a cube (16 vertices) | Turn the view (A and B buttons appear) |
| 4 | 8 directions and angles (3-bit) | Sphere |  |
| 5 | 16 directions and angles (4-bit) | Octahedron | Follow or oppose the day and night cycle |
| 6 | Free (analogue) | Dodecahedron |  |
| 7 | Free | Icosahedron | Compass: a red chevron round the level circle always points north, a blue one shows which way he faces |
| 8 | Free | Sphere | The machine appears, showing what to feed it and how much, but he is too short to operate it yet. A green chevron points to it and blinks faster as he nears it |
| 9 | Free | Octahedron head, spinning around the vertical axis, stacked on top of a dodecahedron body | Solid colours or gradients for each body part, bought at the machine (the X button appears) |
| 10 | Free | Icosahedron body, with legs of 2 cubes each, octahedron shoulders, cube hands and a sphere head | The same, plus changing the shape of each body part |
| 11 | Free | Free play | Everything above stays open |

Body forms are built from simple solids, boxes and spheres, and the hero morphs between them rather than popping. He turns with the same easing as the camera, gliding into the nearest allowed direction. One small function, `quantiseHeading(angle, level)`, is the only place the direction rules live, and the camera uses it too.

## Progression and kid-friendly rules

Collecting things fills a meter of "bits", which acts like health. Filling it past a threshold levels the hero up, and draining it can step him back down, but never below Level 1, and never to a failure state.

- **Level up:** a small celebration (sparkles, a bright chime) when a threshold is crossed. The early direction levels need few bits, so the first upgrades arrive quickly.
- **Body changes:** every level-up also changes his body shape, with a short morph so the change is a treat, not a jolt.
- **Spending:** he spends collectibles at a machine placed in the world. The options (colours, then gradients, then shape changes) grow with his level, as the levels table shows. The machine appears at level 8, showing what to feed it and how much, but it only works from level 9: at level 8 he is too short to operate it. There is one purse, shared with the bit meter, and he can't spend more than half his total, so a purchase never triggers a drop on its own. Spending can also never take him below his current level's drop line.
- **Setbacks:** friendly obstacles, such as a harmless glitch, drain the meter. Below level 8, a low meter drops him one level at a time, gliding back to the previous level, down to level 1. From level 9 or 10, low health instead drops him straight to level 8, not one level at a time, and no further.
- **What is never taken away:** his chosen colours and shapes are kept, so the look he has earned is never lost. When he drops to level 8 he becomes a sphere again and gets them back as he regrows.
- **No dying, no game over:** There is always a floor, so he can always move and always collect: level 1 early on, and level 8 once he has reached level 9 or 10.
- **No harsh feedback:** no red flashes, scary sounds or failure messages. A setback is a gentle "power down" that refills.
- **Suggestion:** make the threshold to level up slightly higher than the one to drop, so the level doesn't flicker back and forth near the boundary.

## Collectibles: the Platonic solids

The collectible things are the five Platonic solids: the only shapes whose faces are all identical regular polygons. They are a recurring theme across the game: the collectibles, parts of the world, and the hero's own shape. They also match the standard tabletop dice (d4, d6, d8, d12, d20).

| Solid | Faces | Vertices | Edges |
| --- | --- | --- | --- |
| Tetrahedron | 4 | 4 | 6 |
| Cube | 6 | 8 | 12 |
| Octahedron | 8 | 6 | 12 |
| Dodecahedron | 12 | 20 | 30 |
| Icosahedron | 20 | 12 | 30 |

Points for each collectible, from the least to the most valuable:

| Shape | Points |
| --- | --- |
| Tetrahedron | 4 |
| Cube | 6 |
| Octahedron | 8 |
| Dodecahedron | 12 |
| Icosahedron | 20 |

Only 4 and 8 are powers of two, so the link to "bits" combines two rules:

- **Directions and shape follow the bits:** 4, 8, 16, then free movement. His shape has 2 to the power of the bits in vertices: tetrahedron (4), cube (8), tesseract (16, a hypercube drawn as a cube inside a cube; not a Platonic solid, but it completes the pattern), then a sphere for free movement.
- **Collectibles carry the numbers:** each solid is worth its face count in bits: tetrahedron 4, cube 6, octahedron 8, dodecahedron 12, icosahedron 20. The more faces, the rarer it is, so the icosahedron is the big prize.
- **Later levels:** his body passes through the three solids he hasn't been yet (octahedron, dodecahedron, icosahedron), so by level 7 he has worn all five. From level 8 he becomes a sphere and then figures assembled from several solids (see the levels table above).

## Camera and controls

The camera is orthographic at the true isometric pitch (about 35.264 degrees), so parallel lines stay parallel and the look is classic isometric. Its rotation snaps to a fixed number of angles with a smooth glide between them. The number follows the hero's level: 4 angles at the start, then 8, 16 and finally free rotation. A debug override is handy while building.

The game never reads the keyboard directly. An input layer turns keyboard, touch and gamepad into five abstract actions, so adding buttons or a mouse later touches one file. The key bindings below are proposals.

| Action | Keyboard | Proposed use |
| --- | --- | --- |
| Move | Arrows or WASD | Walk, relative to the screen |
| A | E | Swing the view one step to the right |
| B | Q | Swing the view one step to the left |
| Select | Shift | Cycle through the unlocked themes |
| Start | Enter | Pause or open a simple menu |

On touch devices, an on-screen pad and two big round buttons stand in for these. Phones are a main target (laptops and desktops too, tablets rarely), so touch controls are built in from the start.

## Tech stack and free hosting

Everything is static files, so hosting stays free and portable.

- **Language:** TypeScript, run through `tsc --noEmit` for type checking (Vite itself does not check types).
- **Build tool:** Vite, with a dev server that reloads instantly and a build that outputs a plain `dist/` folder.
- **3D library:** Three.js with an orthographic camera.
- **Hosting:** GitHub Pages, deployed by a GitHub Actions workflow that builds and publishes `dist/`. Pages is free for public repositories, and a public repository is fine.
- **Where it lives:** the site root.
- **Sound:** low-volume music and effects, on by default. Browsers only allow audio after the player's first tap or key press, so sound starts then.
- **Devices:** phones, laptops and desktops mainly, tablets rarely. The canvas resizes to any screen and touch controls are included.
- **Saving:** the browser's local storage only. No backend, database or accounts for now. Accounts (long term) would be the first feature to need more than static hosting.
- **Fallback:** the same `dist/` folder can be dropped onto Cloudflare Pages or Netlify's free tiers if GitHub ever stops suiting us.

## Learning and documentation approach

Every milestone ships with three things, so the project teaches as it grows:

1. **Teaching comments:** comments explain *why* and name the concept, not just what the line does. They assume familiarity with TypeScript but not with frontend or 3D work.
2. **A docs note** in `docs/`, one per milestone: the concept in plain words, a diagram where it helps, and "try this" experiments (change a number, see what breaks).
3. **A glossary** that maps frontend ideas to ones you already know (for example, Vite's build step compared with the synth step of an infrastructure-as-code tool).

The style of comment to aim for:

```ts
/**
 * Snap a heading (in degrees) to the nearest allowed direction.
 * angles = how many directions the hero may use right now (0 means free).
 * Example: with 4 angles the allowed headings are 0, 90, 180 and 270.
 */
export function quantiseHeading(degrees: number, angles: number): number {
  if (angles === 0) return degrees;          // free movement: nothing to snap
  const step = 360 / angles;                 // size of one step, e.g. 90 degrees for 4 angles
  const snapped = Math.round(degrees / step) * step;
  return ((snapped % 360) + 360) % 360;      // keep the result between 0 and 359
}
```

## Milestones

Each milestone is playable and deployed before the next begins, so there is always something working to show. M0 to M3 is the first playable MVP.

| # | Milestone | You build | You learn | Done when |
| --- | --- | --- | --- | --- |
| M0 | Hello cube | Repo, Vite, TypeScript, Three.js, Pages deploy | Build tools, ES modules, the render loop, deploying | A spinning cube shows on the live site |
| M1 | Isometric stage | Orthographic camera, grid floor, lights, snapped camera turns (4 angles to start, eased) | Projection, camera maths, easing | A and B turn the view in smooth 90 degree steps |
| M2 | Seeded terrain | One chunk of block terrain from seeded noise, theme palette object | Noise, seeds, instanced meshes | The same seed always builds the same terrain |
| M3 | Tetrahedron walks | Tetrahedron hero, input layer, collision and step-up, 4-direction movement | Input abstraction, simple collision | He walks around the terrain without falling through |
| M4 | Wrapping world | Many chunks, wrap-around, seamless noise, chunk loading | Modulo coordinates, torus noise | Walking far enough returns him to where he started |
| M5 | Grid night and toy-box day | Wireframe grid, glowing edges, light and dark themes | Materials, lighting, outlines | Select switches themes cleanly |
| M6 | Collect | Platonic-solid collectibles worth their face count in bits, collected into a purse (bit counter), saving. Inflate and deflate was tried and dropped. The purse is spent at the machine in later milestones | State, local storage | Collected shapes add to the purse, which is still there after a reload |
| M7 | Direction levels | 4, 8, 16 and free movement and camera, hero shapes (tetrahedron, cube, tesseract, sphere), gentle level drops that never go below the floor, celebrations, a jump that replaces the fixed step-up limit (`AUTO_STEP` and `JUMPABLE_RISE`) | Game state design | Levels change smoothly and never fail |
| M8 | Body evolution | Octahedron, dodecahedron and icosahedron forms, the sphere, the spinning-head figure, the final figure with legs, shoulders, hands and head, morphs between forms, day and night theme modes | Procedural meshes, composite models, animation, morphing | Each form appears at its level and morphs smoothly into the next |
| M9 | Customise | The machine, spending from the single purse (capped at half his total) on colours, solid colours and gradients, changing the shape of each body part, free play at level 11 | Materials and gradients, a simple editing screen, saving choices | He can recolour and reshape his figure, and the choices are kept |
| M10 | Sound and polish for a small player | Low-volume music and effects, big touch controls, device testing | Web audio, performance, accessibility | A young child can play it on their own device |
| M11 (provisional) | Tidying up | Code and docs clean-up. Revisit the keyboard mappings and layouts (for example where jump, turn and Select sit, and a layout that suits the left hand on WASD) once all the buttons, features and other milestones exist | Input design, refactoring | Every action has a sensible key and the code is tidy |

## Open questions and next steps

Decided so far:

- The game lives at the site root, in a public repository.
- Phones, laptops and desktops are the main devices; tablets are rare.
- Sound is included: low-volume music and effects.
- The camera and movement start at 4 directions.
- The hero is unnamed and evolves through the body forms in the levels table.
- The day and night theme modes follow the player's own clock.
- Low health drops him straight from level 9 or 10 to level 8, and no further, so he can't die. Below level 8 he drops one level at a time, down to level 1. He keeps his chosen colours and shapes when he drops to level 8.
- Accounts come later, through a passwordless "magic" method (email link, QR code or similar).
- The collectibles are the five Platonic solids, a recurring theme that also shapes the hero's evolution.
- Directions follow the bits (4, 8, 16, free) and his shape follows vertex counts (tetrahedron, cube, tesseract, sphere). Each collected solid is worth its face count in bits.
- 2 player mode is local only, as a split-window option. 4 player mode is moved to a future release.
- Customising the body is paid for with collectibles at a machine placed in the world: the machine appears at level 8, showing what to feed it and how much, but only works from level 9, when he can choose solid colours or gradients. Shape changes come at level 10. There is one purse for the bit meter and spending, and he can't spend more than half his total. Spending can never take him below his current level's drop line.
- Level 11 is free play: no more levels, every option above still open, and collecting continues.

Still open:

Nothing is open at the moment.

Next step: M0 is scaffolded (see the project zip), then M1, the isometric stage (repo, Vite, TypeScript, Three.js, deploy workflow and a spinning cube, fully commented).
