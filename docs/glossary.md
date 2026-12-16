# Glossary

Plain-words definitions, with comparisons to backend and CDK work where there
is one. New terms get added as each milestone introduces them.

**Bundler.** A tool that combines many source files into a few optimised ones
for the browser. Vite is our bundler.

**Canvas.** An HTML element (`<canvas>`) that code can draw pixels onto. Three.js
draws the 3D scene onto one.

**Frame.** One drawn picture. A game redraws about 60 frames per second.

**Frame-rate independent.** Movement worked out from elapsed *time*, not from
the number of frames, so the speed is the same on slow and fast screens.

**Geometry.** The shape of a 3D object: its corners (vertices) and faces.

**Material.** The look of a surface: colour, shininess, and how it reacts to light.

**Mesh.** A geometry plus a material: a visible object.

**Module (ES module).** A file that exports things and imports others, using
`import` and `export`. Same as in your TypeScript backend code.

**Node.js / npm.** Node runs JavaScript outside a browser; npm is its package
manager. We use them only as build tools. The finished game needs neither.

**Radian.** An angle unit where a full turn is `2 * Math.PI` (about 6.28).
Three.js uses radians for every rotation.

**Renderer.** The part of Three.js that turns a scene into pixels.

**Scene.** The container for every object in the 3D world.

**Scene graph.** The tree of objects, where a child moves with its parent.

**Static site.** A website that is only files, with no server-side code. GitHub
Pages hosts these for free.

**Vertex (plural vertices).** A corner point of a shape.

**WebGL.** The browser's built-in API for drawing 3D graphics on the GPU.
Three.js hides most of its complexity.

**z-fighting.** Flickering that happens when two surfaces sit in exactly the
same place and the GPU cannot decide which is in front.
