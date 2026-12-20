# M5: Grid night and toy-box day

**Goal:** a second, light theme, and a clean way to switch between the two.

**Done when:** Select switches themes cleanly. Checked in a headless browser:
the sky, floor, terrain, hero and on-screen buttons all change, the hero does
not move, nothing is left over from the old theme, and the choice is
remembered.

Try it: `npm run dev`, then press **Shift** (the Select button). On a touch
screen use the small half-moon button in the top-right corner. `?theme=day` or
`?theme=night` in the address forces one for that visit.

## The two looks

| | Grid night | Toy-box day |
| - | ---------- | ----------- |
| Mood | Tron: glowing lines on black | Toy catalogue: plastic colours, pale sky |
| Edges | Glowing cyan | Dark navy outlines |
| Lighting | Dim ambient, strong sun | Bright ambient, warm softer sun |
| Water | Deep blue | Bright blue with pale shallows |
| Snow | White | Ice-blue white (so white glints still show) |

## What is new

| File | What it does |
| ---- | ------------ |
| `src/theme.ts` | `toyBoxDay`, the `THEMES` list, `nextTheme`, `themeById`, and `colourRamp` |
| `src/themeStore.ts` | Picks the starting theme and remembers the choice (`localStorage`) |
| `src/world/stage.ts` | `setTheme` recolours sky, floor, grid and lights |
| `src/hero/heroMesh.ts` | `setTheme` recolours his materials |
| `src/world/chunkManager.ts` | `setTheme` rebuilds the loaded chunks in the new colours |
| `src/input/touchButtons.ts`, `src/style.css` | The on-screen Select button, and CSS that follows the theme |

## Idea 1: a theme is only data

Since M0 every colour has come from a `Theme` object. M5 pays that off: the day
theme is a second object of the same shape and no drawing code had to learn
about "day". The `id` field (`'night'` or `'day'`) names a theme in the
address, in storage and in the page's `data-theme` attribute.

## Idea 2: colour ramps

The terrain needs 24 colours, one per level. Writing 24 hex numbers by hand is
easy to get wrong and hard to tune. `colourRamp` takes a few *key colours* at
chosen levels and blends smoothly between them, channel by channel (red, green,
blue each in a straight line): *linear interpolation*, "lerp". The day palette
is twelve key colours: bright water, pale shallows, sandy mud, greens warming
to yellow, orange rock, ice-blue snow. To change the look of a whole band of
levels, move one key colour.

## Idea 3: how to switch "cleanly"

When Select is pressed, `switchTheme` updates every place a colour was baked in:

- **Stage** (sky, floor, lights): change the existing objects' colours. The grid
  is the exception: a `GridHelper` stores its colours in its vertices, so it is
  swapped for a new one and the old one freed.
- **Hero**: change the colours on his four materials.
- **Terrain and sparkles**: colours are written into each chunk's mesh when it
  is built, so the loaded chunks are thrown away (properly freed, as in M4) and
  the next frame rebuilds the same chunks in the new colours. About 25 chunks,
  a few tens of milliseconds, once per switch. Simple and obviously correct
  beats clever and subtly wrong; a smooth cross-fade is a possible later polish.
- **The page**: `data-theme` on `<html>` flips, and the CSS reads it.

## Idea 4: CSS custom properties

The touch buttons are ordinary HTML, not 3D. Cyan buttons on a pale sky would
vanish, so the CSS declares *custom properties* (`--button-line` and friends)
with a night value on `:root` and a day value on `:root[data-theme='day']`.
`main.ts` only has to set one attribute; the browser does the rest.

## Idea 5: remembering, carefully

`localStorage` keeps a little text per site. It can be absent, blocked
(private windows) or full, and in some browsers even *looking* at it throws.
So all access sits in `try / catch` and the game works the same without it. The
order of priority when starting is: `?theme=` in the address, then the
remembered choice, then Grid night. (This is a per-device convenience, not a
save file; saving the game comes with M6.)

## Idea 6: light on light

The ripples and snow glints are drawn *additively*: their colour is added to
what is behind them. Adding white to something already white does nothing, so
on a light theme the glints would vanish. The day snow is therefore a touch
blue and the water a mid blue, so white glints still show. A unit test checks
there is headroom.

## Tests

138 unit tests in all. New: `theme.test.ts` (ramps, one colour per level,
night is dark and day is light, the hero contrasts with every terrain colour in
both themes, glint headroom, Select cycling), `themeStore.test.ts` (priority
order, bad values, blocked storage) and a chunk-manager test that switching
rebuilds everything with nothing left behind.

## Experiments

1. Add a third theme to `THEMES` in `theme.ts`: Select cycles through it
   automatically. (Add its id to the `Theme.id` type.)
2. Move one key colour in `toyBoxDay` and see a band of levels change.
3. `?theme=day`, then press Shift: it goes to night, and the next visit
   remembers night.
4. Block site data in the browser and check the game still works.

## Known limits

- The switch is instant, not a fade.
- Only two themes. The brief's later "follow the day or night cycle" or "oppose
  it" modes arrive with the hero levels that unlock them.
- The sparkle shader colours and the on-screen button colours are chosen per
  theme by hand; no automatic contrast check beyond the unit tests.

## What comes next

M6: collectible Platonic solids, a bit meter, chunks that inflate and deflate,
and saving.
