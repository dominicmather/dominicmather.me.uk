// LAYOUT CHECK: on the start menu no control or list row overlaps another and
// nothing leaves the screen, on phones held upright (portrait) and on their side
// (landscape).
//
// CSS layout cannot be unit tested without a browser, so this opens the built
// menu in a headless Chromium at several phone sizes and measures the rectangles
// of the version rows, title and controls with getBoundingClientRect().
//
// Run:  npm run build && npm run check:layout
// It needs Playwright, which is not a normal dependency of the site:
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

const overlaps = (a, b) => a.left < b.right - 0.01 && b.left < a.right - 0.01 && a.top < b.bottom - 0.01 && b.top < a.bottom - 0.01;
let failures = 0;
const check = (ok, message) => {
  if (!ok) failures++;
  if (!ok) console.log(`  FAIL ${message}`);
};

const browser = await chromium.launch();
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
