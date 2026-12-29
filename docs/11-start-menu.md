# The start menu, and how to host many versions

## What changed

The home page is now a small start menu. The game moved, untouched, to `/v1/`.

- `index.html` (root): the menu. Its script is `src/menu/menuMain.ts`.
- `v1/index.html`: the old home page, which loads `src/main.ts` as before.
- `vite.config.ts` now has **two inputs** (`build.rollupOptions.input`), because
  Vite normally builds one HTML page. Each input becomes its own page in `dist/`,
  and they share the bundled code (Three.js, the CSS).

The menu reuses the game's pieces: `Input` (keys and touch), `AudioEngine`,
the HUD circle, the theme buttons. Only one new thing was needed in `Input`:
`onDirectionPress`, which fires once per *fresh* press (a held key does not
repeat), so holding Down does not race through the list.

Controls: up/down choose a version, right (or Enter, or tapping the selected
row) starts it. V2.0 has no address yet, so it pulses "..." for a moment and
returns to the menu.

The level circle shows your best saved V1 progress, read from `localStorage`
by `src/menu/summary.ts`. It is read leniently: broken or missing saves simply
show level 1.

## Hosting several versions on the free tier

Yes, it is possible, free. Things worth knowing (from GitHub's Pages docs):

- Pages is free for **public** repositories on a free account.
- One repository can be one site. A user site (`<name>.github.io`) can also
  serve project repositories under paths, and with a custom domain they appear
  as `dominicmather.me.uk/<repo>/`.
- A **separate subdomain per repo** (`v1.dominicmather.me.uk`) works too: in
  each repo's Pages settings set the custom domain, and at your DNS provider
  add a `CNAME` record from `v1` to `<account>.github.io`. Verify the domain in
  your GitHub account first, which stops others claiming it.
- Limits are per site: 1 GB published, about 100 GB/month soft bandwidth.
  Fine for this.
- GitHub Pages cannot do real HTTP redirects. The menu page is the redirect:
  it links to wherever each version lives, so only a URL in `versions.ts` changes.
- `localStorage` is per **origin** (the whole subdomain). Moving V1 to its own
  subdomain means saves made at `/v1/` do not follow it. The menu's progress
  summary would then show level 1 unless a hand-over step is added.
- GitHub **organisations** do not unlock anything extra for Pages here; they
  help only for tidiness (one place to group the repos). **Submodules** are not
  needed: each version is simply its own repo with its own deploy workflow.

Recommendation: keep V1 under `/v1/` for now (no DNS work, saves keep working).
When V2 is ready, give it its own repo and subdomain, and point the V2.0 row's
`url` at it.
