/**
 * Review links end to end, against wrangler dev and a site built with
 * PUBLIC_RELAY_URL pointing at it. Playwright is not a dependency here:
 * give the folder of a playwright-core in PLAYWRIGHT_CORE.
 *
 *   PLAYWRIGHT_CORE=/path/to/playwright-core node scripts/e2e.mjs <out-dir> [app-url] [--no-settle]
 *
 * Every screenshot first waits for animations to end, then checks that each
 * pin on the review page is whole: fully opaque at full size. --no-settle
 * skips the wait, to show what the check catches.
 */
const { chromium } = await import(`${process.env.PLAYWRIGHT_CORE}/index.mjs`);
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const OUT = args[0];
const APP = args[1] ?? 'http://localhost:4620/canon/app/';
const SETTLE = !process.argv.includes('--no-settle');

/** Pins enter with a 200ms fade and scale from 0.6; a picture taken during it shows a faint, small pin or none. */
async function shoot(page, name) {
  if (SETTLE) await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  const bad = await page.evaluate(() => [...document.querySelectorAll('#pins-page .pin:not(.draft)')]
    .map((p) => ({ who: p.textContent, op: Number(getComputedStyle(p).opacity), w: Math.round(p.getBoundingClientRect().width), lost: p.classList.contains('lost') }))
    .filter((p) => p.op < (p.lost ? 0.7 : 1) || p.w < 26));
  if (bad.length) throw new Error(`${name}: pins not whole: ${JSON.stringify(bad)}`);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  // The designer, in Canon.
  const designer = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const app = await designer.newPage();
  app.on('console', (m) => m.type() === 'error' && log('app console:', m.text()));
  await app.goto(APP);
  // The button draws before the app has loaded its library, so a click that early does nothing.
  await app.waitForLoadState('networkidle');
  await app.getByRole('button', { name: 'Try the sample project' }).click();
  await app.waitForFunction(() => /#\/f\//.test(location.hash));
  await app.waitForTimeout(1500);
  await app.keyboard.press('Escape');
  await app.getByRole('button', { name: /More actions for Today ring/ }).click();
  await shoot(app, '1-app-more-menu');
  await app.getByRole('menuitem', { name: 'Share for review' }).click();
  const toast = app.getByText(/Review link copied: /);
  await toast.waitFor({ timeout: 15000 });
  const url = (await toast.textContent()).match(/https?:\/\/\S+/)[0];
  log('shared', url, 'clipboard:', await app.evaluate(() => navigator.clipboard.readText()));
  await shoot(app, '2-app-shared-toast');

  // A reviewer on a laptop.
  const ana = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  ana.on('console', (m) => m.type() === 'error' && log('ana console:', m.text()));
  await ana.goto(url);
  await ana.waitForTimeout(1500);
  await shoot(ana, '3-review-desktop');
  await ana.locator('#add').click();
  const box = await ana.locator('#frame').boundingBox();
  // On the ring's number.
  const ring = await ana.frameLocator('#proto').locator('#ring-total').boundingBox();
  log('ring box', JSON.stringify(ring), 'frame box', JSON.stringify(box));
  await ana.mouse.click(ring.x + ring.width / 2, ring.y + ring.height / 2);
  await ana.waitForTimeout(400);
  await ana.fill('#name-field', 'Ana Ruiz');
  await ana.fill('#text-field', 'The number reads well. Could the goal sit closer to it?');
  await shoot(ana, '4-review-desktop-draft');
  await ana.getByRole('button', { name: 'Post' }).click();
  await ana.getByText('Comment posted.').waitFor();
  await ana.waitForTimeout(300);
  await shoot(ana, '5-review-desktop-posted');

  // A second reviewer on a phone, at the same time.
  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const lee = await phoneCtx.newPage();
  lee.on('console', (m) => m.type() === 'error' && log('lee console:', m.text()));
  await lee.goto(url);
  await lee.waitForTimeout(1500);
  await shoot(lee, '6-review-phone');
  log('lee sees pins at load:', await lee.locator('#pins-page .pin').count());
  await lee.locator('#add').tap();
  await shoot(lee, '7-review-phone-placing');
  const fb = await lee.locator('#frame').boundingBox();
  await lee.touchscreen.tap(fb.x + fb.width * 0.5, fb.y + 520);
  await lee.waitForTimeout(400);
  await lee.fill('#name-field', 'Lee Park');
  await lee.fill('#text-field', 'On a phone the button is hard to reach.');
  await shoot(lee, '8-review-phone-sheet');
  await lee.getByRole('button', { name: 'Post' }).tap();
  await lee.getByText('Comment posted.').waitFor();
  await shoot(lee, '9-review-phone-posted');

  // Ana sees Lee's comment within 10 seconds.
  const t0 = Date.now();
  await ana.waitForFunction(() => document.querySelectorAll('#pins-page .pin:not(.draft)').length >= 4, null, { timeout: 12000 });
  log('ana saw lee after', Date.now() - t0, 'ms');
  await shoot(ana, '10-review-desktop-both');

  // Back in Canon: the comments arrive as notes, once each.
  const t1 = Date.now();
  await app.waitForFunction(() => document.querySelectorAll('.pin[data-note^="review-"]').length >= 2, null, { timeout: 40000 });
  log('canon got both after', Date.now() - t1, 'ms');
  await app.waitForTimeout(31000);
  log('review notes in Canon after another pull:', await app.locator('.pin[data-note^="review-"]').count());
  await shoot(app, '11-app-notes-arrived');
  await app.locator('.pin[data-note^="review-"]').first().click();
  await app.waitForTimeout(400);
  await shoot(app, '12-app-review-thread');

  // Dark mode, for a look.
  const dark = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })).newPage();
  await dark.goto(url);
  await dark.waitForTimeout(1500);
  await dark.locator('#pins-page .pin').first().click();
  await dark.waitForTimeout(300);
  await shoot(dark, '13-review-desktop-dark');

  console.log('URL=' + url);
} finally {
  await browser.close();
}
