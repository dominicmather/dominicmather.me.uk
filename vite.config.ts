// Vite configuration.
//
// Vite has two jobs:
//   1. `npm run dev`   : a development server with instant reload.
//   2. `npm run build` : bundle everything into plain static files in `dist/`.
//
// You can think of the build step a bit like `cdk synth`: it turns your
// source into the thing that actually gets deployed.

import { defineConfig } from 'vite';

export default defineConfig({
  // `base` is the URL prefix the built files are served from.
  //
  // './' means "relative to wherever index.html is". That makes the build
  // work at a site root (https://yourdomain/) AND in a sub-folder
  // (https://user.github.io/repo/) without changing anything. If we hard-coded
  // '/' it would break the moment we tested on a sub-folder URL.
  base: './',

  build: {
    // Modern browsers only; no need to translate to older JavaScript.
    target: 'es2022',

    // Source maps let your browser's developer tools show the original
    // TypeScript when you debug, instead of the bundled output.
    sourcemap: true,
  },
});
