// LAYOUT CHECK: no control overlaps another and nothing leaves the screen, on
// phones held upright (portrait) and on their side (landscape).
//
// CSS layout cannot be unit tested without a browser, so this opens the built
// game in a headless Chromium at several phone sizes, shows every control (level
// 11, all buttons unlocked), and measures the rectangles with
// getBoundingClientRect(). It checks:
//   1. every control and every compass chevron is fully on the screen;
//   2. no two controls overlap (touching edges is fine);
//   3. the things that should line up do: the level circle with the left walking
//      button, the day / night button with the A button, the sound button with the
//      X button, and the left and right margins are equal.
// It then does checks 1 and 2 for the start menu (its list rows against its controls).
//
// Run:  npm run build && npm run check:layout
// It needs Playwright, which is not a normal dependency of the game:
//   npm install --no-save playwright && npx playwright install chromium
// Optionally pass a folder to also save screenshots there:
//   node scripts/check-layout.mjs shots/

import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('Playwright is not installed. Run: npm install --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

const DIST = process.env.DIST ?? 'dist';
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('No dist/ folder. Run: npm run build');
  process.exit(2);
}
const shotsDir = process.argv[2];
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

// Portrait and landscape sizes of common phones, smallest to largest.
const VIEWPORTS = [
  [320, 568], [360, 640], [390, 844], [430, 932], // portrait
  [568, 320], [667, 375], [844, 390], [932, 430], // landscape
];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  let path = normalize(join(DIST, request.url.split('?')[0]));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html'); // /v1/ -> /v1/index.html
  const file = existsSync(path) ? path : join(DIST, 'index.html');
  response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(readFileSync(file));
}).listen(0);
const site = `http://localhost:${server.address().port}/`;
const base = `${site}v1/`; // the game lives in the v1 folder; the start menu is the site root

const overlaps = (a, b) => a.left < b.right - 0.01 && b.left < a.right - 0.01 && a.top < b.bottom - 0.01 && b.top < a.bottom - 0.01;
let failures = 0;
const check = (ok, message) => {
  if (!ok) failures++;
  if (!ok) console.log(`  FAIL ${message}`);
};

const browser = await chromium.launch();
for (const [width, height] of VIEWPORTS) {
  const page = await (
    await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  ).newPage();
  page.on('pageerror', (error) => check(false, `page error: ${error}`));
  // Level 11, so every button and the whole compass exist.
  await page.goto(`${base}?debug&reset&theme=night`);
  await page.waitForFunction(() => window.iso);
  await page.evaluate(() => {
    window.iso.progress.restore(1700, [], [], 11, 11);
    window.iso.save();
  });
  await page.goto(`${base}?debug&theme=night`);
  await page.waitForFunction(() => window.iso);
  await page.waitForTimeout(400);

  const layout = await page.evaluate(() => {
    const rect = (element) => {
      const r = element.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    const one = (selector) => rect(document.querySelector(selector));
    const controls = {
      'level circle': one('.hud-ring'),
      'day/night': one('.touch-select'),
      sound: one('.sound-button'),
    };
    document.querySelectorAll('.touch-dpad button').forEach((b, i) => (controls[`dpad ${i}`] = rect(b)));
    for (const name of ['y', 'x', 'a', 'b']) controls[`pad ${name.toUpperCase()}`] = one(`.touch-button-${name}`);

    // The compass: put each chevron at 24 headings and take the box round them all.
    const compass = {};
    for (const name of ['north', 'facing', 'machine']) {
      const group = document.querySelector(`.compass-${name}`);
      group.setAttribute('visibility', 'visible');
      let box = null;
      for (let heading = 0; heading < 360; heading += 15) {
        group.setAttribute('transform', `translate(50 50) rotate(${heading})`);
        const r = rect(group);
        box = box
          ? { left: Math.min(box.left, r.left), top: Math.min(box.top, r.top), right: Math.max(box.right, r.right), bottom: Math.max(box.bottom, r.bottom) }
          : r;
      }
      compass[name] = box;
      group.setAttribute('transform', `translate(50 50) rotate(${name === 'north' ? 0 : name === 'facing' ? 150 : 250})`);
      group.setAttribute('opacity', '1');
    }
    const disc = one('.hud-disc');
    const c = (r) => ({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 });
    return { controls, compass, disc, circle: c(one('.hud-disc')), select: c(controls['day/night']), a: c(controls['pad A']), x: c(controls['pad X']), sound: c(controls.sound), dpadLeft: c(controls['dpad 1']), selectTop: controls['day/night'].top, hudCentreY: c(disc).y, selectCentreY: c(controls['day/night']).y };
  });

  const label = `${width}x${height} ${width > height ? 'landscape' : 'portrait'}`;
  const before = failures;
  // 1. On screen.
  const everything = { ...layout.controls, 'compass red': layout.compass.north, 'compass blue': layout.compass.facing, 'compass green': layout.compass.machine };
  for (const [name, r] of Object.entries(everything)) {
    check(r.left >= -0.5 && r.top >= -0.5 && r.right <= width + 0.5 && r.bottom <= height + 0.5, `${label}: ${name} leaves the screen (${JSON.stringify(r)})`);
  }
  // 2. No overlaps. The chevrons orbit the day/night button, so they may sit on it.
  const names = Object.keys(everything);
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const [p, q] = [names[i], names[j]];
      const compassPair = p.startsWith('compass') && q.startsWith('compass');
      const withSelect = (p.startsWith('compass') && q === 'day/night') || (q.startsWith('compass') && p === 'day/night');
      if (compassPair || withSelect) continue;
      check(!overlaps(everything[p], everything[q]), `${label}: ${p} overlaps ${q}`);
    }
  }
  // 3. Alignment and symmetry (within a pixel).
  const near = (a, b) => Math.abs(a - b) <= 1;
  check(near(layout.circle.x, layout.dpadLeft.x), `${label}: level circle is not over the left walking button`);
  check(near(layout.select.x, layout.a.x), `${label}: day/night button is not over the A button`);
  check(near(layout.sound.x, layout.x.x), `${label}: sound button is not over the X button`);
  check(near(layout.hudCentreY, layout.selectCentreY), `${label}: level circle and day/night button are not level`);
  const leftMargin = layout.controls['dpad 1'].left;
  const rightMargin = width - layout.controls['pad A'].right;
  check(near(leftMargin, rightMargin), `${label}: left margin ${leftMargin.toFixed(1)} and right margin ${rightMargin.toFixed(1)} differ`);

  console.log(`${failures === before ? 'PASS' : 'FAIL'} ${label}`);
  if (shotsDir) await page.screenshot({ path: join(shotsDir, `layout-${width}x${height}.png`) });
  await page.context().close();
}

// --- The start menu (site root): rows and controls must not overlap or leave the screen.
for (const [width, height] of VIEWPORTS) {
  const page = await (
    await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  ).newPage();
  page.on('pageerror', (error) => check(false, `menu page error: ${error}`));
  await page.goto(`${site}?theme=night`);
  await page.waitForSelector('.menu-item');
  await page.waitForTimeout(300);
  const found = await page.evaluate(() => {
    const rect = (element) => {
      const r = element.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    const things = { 'level circle': rect(document.querySelector('.hud-ring')), 'day/night': rect(document.querySelector('.touch-select')), sound: rect(document.querySelector('.sound-button')), title: rect(document.querySelector('.menu-title')) };
    document.querySelectorAll('.touch-dpad button').forEach((b, i) => (things[`dpad ${i}`] = rect(b)));
    document.querySelectorAll('.menu-item').forEach((b, i) => (things[`row ${i}`] = rect(b)));
    return things;
  });
  const label = `menu ${width}x${height} ${width > height ? 'landscape' : 'portrait'}`;
  const before = failures;
  for (const [name, r] of Object.entries(found)) {
    check(r.left >= -0.5 && r.top >= -0.5 && r.right <= width + 0.5 && r.bottom <= height + 0.5, `${label}: ${name} leaves the screen`);
  }
  const names = Object.keys(found);
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      check(!overlaps(found[names[i]], found[names[j]]), `${label}: ${names[i]} overlaps ${names[j]}`);
    }
  }
  console.log(`${failures === before ? 'PASS' : 'FAIL'} ${label}`);
  if (shotsDir) await page.screenshot({ path: join(shotsDir, `menu-${width}x${height}.png`) });
  await page.context().close();
}

await browser.close();
server.close();
if (failures > 0) {
  console.log(`\n${failures} problem(s)`);
  process.exit(1);
}
console.log('\nLayout OK');
