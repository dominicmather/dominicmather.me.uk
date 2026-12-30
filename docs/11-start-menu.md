# The start menu, and how to host many versions

## What this repository is

This repository now holds only the start menu. Each version of the game lives in
its own repository and subdomain, and the menu just links to them. (The game's
code used to live here; it is in the git history, and was copied to
`dominicmather/iso-v1.dominicmather.me.uk`.)

- `index.html` (root): the menu. Its script is `src/menu/menuMain.ts`.
- `vite.config.ts` builds that single page into `dist/`.

The menu reuses a few pieces of the game: `Input` (keys and touch), `AudioEngine`,
the HUD circle, the theme buttons. Only one new thing was needed in `Input`:
`onDirectionPress`, which fires once per *fresh* press (a held key does not
repeat), so holding Down does not race through the list.

Controls: up/down choose a version, right (or Enter, or tapping the selected
row) starts it. V2.0 goes to https://iso-v2.dominicmather.me.uk/ (its own repo). A version with
`url: null` would instead pulse "..." for a moment and return to the menu.

The level circle is fixed at L0 and 0 bits (constants in `menuMain.ts`). The
menu does not know about any version's saves, which keeps it independent of
them, and only offers the basic day/night choice.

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
  subdomain means saves made earlier at `/v1/` on this domain do not follow it (a
  hand-over step would be needed).
- GitHub **organisations** do not unlock anything extra for Pages here; they
  help only for tidiness (one place to group the repos). **Submodules** are not
  needed: each version is simply its own repo with its own deploy workflow.

Decision: every version has its own repository and subdomain. V1.0 is
`dominicmather/iso-v1.dominicmather.me.uk` at `https://iso-v1.dominicmather.me.uk/`
and V2.0 is `dominicmather/iso-v2.dominicmather.me.uk` at
`https://iso-v2.dominicmather.me.uk/`.

### One-off setup for the V2 subdomain (done on GitHub and at the DNS host)

1. DNS: add a `CNAME` record, name `iso-v2`, pointing to `dominicmather.github.io`
   (the account that owns the repo).
2. In the V2 repo: Settings > Pages > Source "GitHub Actions" (as this repo does),
   and set Custom domain to `iso-v2.dominicmather.me.uk`, then tick Enforce HTTPS
   once the certificate is ready (can take a little while).
3. Put a `CNAME` file containing that domain in the V2 site's published folder if
   the deploy uses a branch rather than Actions.

Until those are done the V2.0 row will open a "site not found" page.
