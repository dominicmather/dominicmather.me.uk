# Glossary

Plain-words definitions, with comparisons to backend and CDK work where there
is one. New terms get added as each milestone introduces them.

**Action.** One of the four pad buttons (A, B, Select, Start). Game code reacts to actions, not to physical keys, so keyboard, touch and later gamepad can all drive the same game.

**Barycentric coordinates.** Describing a point inside a triangle as a weighted mix of its three corners (weights add up to 1). We use them to put the hero's eyes exactly on his front face.

**Additive blending.** Drawing by *adding* a colour to what is already on screen instead of replacing it. It makes glows and sparkles.

**Bundler.** A tool that combines many source files into a few optimised ones
for the browser. Vite is our bundler.

**CSS custom property.** A named value in a stylesheet (`--button-line`) that other rules read with `var(...)`. Change it in one place and everything using it follows. Our themes work this way.

**Chunk.** A square block of terrain (24 x 24 tiles). The world is a grid of chunks, and only those near the hero are drawn.

**Canvas.** An HTML element (`<canvas>`) that code can draw pixels onto. Three.js
draws the 3D scene onto one.

**Draw call.** One instruction to the graphics card to draw something. Each has a fixed cost, so games try to make few (see *Instancing*).

**Ease-out.** Movement that starts fast and slows to a stop, like a ball rolling to rest. Feels natural, and is why camera turns look smooth rather than mechanical.

**Fractal noise.** Several layers of noise added together, each twice as detailed and half as strong as the one before (also called fBm). Gives big shapes with smaller detail on top, like real terrain.

**Lerp (linear interpolation).** Blending two values in a straight line: `a + (b - a) * t`, with t from 0 (all a) to 1 (all b). Used for colour ramps and easing.

**Flood fill.** Starting at one tile and spreading to every connected neighbour that meets a rule. We use it to find connected areas of walkable land.

**Frame.** One drawn picture. A game redraws about 60 frames per second.

**Frame-rate independent.** Movement worked out from elapsed *time*, not from
the number of frames, so the speed is the same on slow and fast screens.

**Geometry.** The shape of a 3D object: its corners (vertices) and faces.

**Golden test.** A test that pins down an exact answer (also called a snapshot test) so an accidental change is caught. Ours stops the default world changing by mistake.

**Hash function.** A function that scrambles its input into a number that looks random but is perfectly repeatable. Same input, same output, always.

**Heightmap.** A grid of numbers saying how high the ground is at each place. Our terrain is a heightmap of whole-number levels.

**Held input.** A key or button that is *down right now* (a state we poll each frame), as opposed to an *event* like "was just pressed". Walking uses held input; turning the view uses events.

**Instancing.** Drawing many copies of one shape in a single draw call, each with its own position, size and colour. Three.js class `InstancedMesh`.

**`localStorage`.** A little text the browser keeps for a site on one device, between visits. It can be missing or blocked, so every use is in `try` / `catch`. Our save file lives there.

**Isometric.** A view from a fixed diagonal angle (a true one is about 35.264 degrees above the horizon) with no perspective shrinking, so all three visible faces of a cube look equally foreshortened.

**Material.** The look of a surface: colour, shininess, and how it reacts to light.

**Matrix.** A grid of numbers (4 by 4 in 3D) that describes where an object is, how it is turned and how big it is. Each instance has one.

**Mesh.** A geometry plus a material: a visible object.

**Module (ES module).** A file that exports things and imports others, using
`import` and `export`. Same as in your TypeScript backend code.

**Node.js / npm.** Node runs JavaScript outside a browser; npm is its package
manager. We use them only as build tools. The finished game needs neither.

**Noise.** Repeatable, smooth pseudo-randomness used to shape terrain. Nothing to do with sound.

**Octave.** One layer of fractal noise. Each octave doubles the detail, as an octave in music doubles the pitch.

**Orthographic camera.** A camera with no perspective: size does not change with distance and parallel lines stay parallel. Three.js class `OrthographicCamera`.

**Perspective camera.** A camera that works like an eye: far things look smaller. Three.js class `PerspectiveCamera`.

**Periodic noise.** Noise that repeats exactly after a set distance, so its two ends join without a seam. It is what lets the world wrap.

**Pitch.** The angle the camera looks down from, above the horizon.

**Point (graphics).** A single position the GPU draws as a small square facing the screen. Cheap, so thousands are fine. Used for sparkles.

**Procedural generation.** Making content by rules and a seed instead of storing it. Our world is computed, not saved.

**Pure function.** A function whose output depends only on its inputs and that changes nothing else. Easy to test. Most of `src/math/` is pure.

**Radian.** An angle unit where a full turn is `2 * Math.PI` (about 6.28).
Three.js uses radians for every rotation.

**Renderer.** The part of Three.js that turns a scene into pixels.

**Scene.** The container for every object in the 3D world.

**Scene graph.** The tree of objects, where a child moves with its parent.

**Seed.** The starting number fed to a generator. The same seed always gives the same result.

**Screen-relative.** Directions measured against what you see (up the screen, down the screen) rather than the world's own axes. Turning the view changes which world direction "up" means.

**Shader.** A small program that runs on the graphics card. Ours turns each sparkle point into a flashing star.

**Snap point.** One of the allowed resting angles for the camera (or, later, the hero's heading). With 4 angles the snap points are 90 degrees apart.

**Spherical coordinates.** Describing a position by distance plus two angles (here pitch and yaw) instead of x, y, z. Handy for orbiting a point.

**Static site.** A website that is only files, with no server-side code. GitHub
Pages hosts these for free.

**Step-up.** The most a walker may climb in one move (`AUTO_STEP`, two levels). Higher than that and the block is a wall unless he jumps; lower and he simply walks up it.

**Hysteresis.** Making a switch happen at a different point going up than going down (a thermostat on at 18, off at 20), so it does not flicker at the boundary. Our level drop lines are lower than the level up lines.

**Particle system.** Many tiny things (dots) each with a position, speed and life, moved a little every frame. Used for the level-up confetti.

**Platonic solid.** One of the five shapes whose faces are all the same regular polygon: tetrahedron (4 faces), cube (6), octahedron (8), dodecahedron (12), icosahedron (20). In the game each is worth its face count in bits.

**Tetrahedron.** The simplest solid: four triangular faces, four corners. The hero's first body.

**Torus.** The shape of a doughnut. A flat map whose opposite edges are joined is a torus: walk off one side, appear on the other.

**Unit test.** A small automatic check of one piece of code. Run all of ours with `npm test`.

**Versioned save.** A save file that records which format it is in (`version: 1`), so future code can recognise, convert or safely ignore old ones.

**Vertex (plural vertices).** A corner point of a shape.

**WebGL.** The browser's built-in API for drawing 3D graphics on the GPU.
Three.js hides most of its complexity.

**Yaw.** A turn about the vertical axis. Our camera's yaw says where round the world it stands.

**z-fighting.** Flickering that happens when two surfaces sit in exactly the
same place and the GPU cannot decide which is in front.
