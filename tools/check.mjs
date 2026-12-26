// npm run check   (after npm run build)
// Scrolls to the end and back in both framings, compares the frames pixel for pixel, then opens the still versions.
import fs from 'node:fs';
import { DESKTOP, PHONE, at, launch, open, serve } from './browser.mjs';

const OUT = 'shots/check';
fs.mkdirSync(OUT, { recursive: true });
const { url, close } = await serve();
let failed = 0;
const report = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', name, detail);
};

const scroll = async (page, y) => {
  const from = await page.evaluate(() => scrollY);
  for (let i = 1; i <= 12; i++) {
    await page.evaluate((y) => scrollTo(0, y), from + ((y - from) * i) / 12);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(1500);
};

// every pixel of the frame at the current scroll position, reduced to one number
const frame = (page) =>
  page.evaluate(() => {
    const canvas = document.getElementById('stage');
    const gl = canvas.getContext('webgl2');
    const px = new Uint8Array(canvas.width * canvas.height * 4);
    window.__proto.at(window.__proto.p, 2);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    window.__proto.free();
    let hash = 0;
    for (let i = 0; i < px.length; i++) hash = (hash * 31 + px[i]) | 0;
    return hash;
  });

const browser = await launch();
await Promise.all(
  Object.entries({ desktop: DESKTOP, phone: { ...PHONE, isMobile: true, hasTouch: true } }).map(
    async ([name, options]) => {
      const page = await open(browser, url, options);
      const ready = await page.evaluate(() => document.documentElement.dataset.ready);
      report(`${name}: scene starts`, ready === '1', ready);
      const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const stops = [0, 0.25, 0.5, 0.8, 1];
      const down = [];
      const up = [];
      for (const f of stops) {
        await scroll(page, Math.round(max * f));
        down.push(await frame(page));
      }
      for (const f of [...stops].reverse()) {
        await scroll(page, Math.round(max * f));
        up.unshift(await frame(page));
      }
      report(`${name}: same frames scrolling down and up`, down.join() === up.join(), `${stops.length} stops`);
      report(`${name}: frames differ from each other`, new Set(down).size === stops.length);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      report(`${name}: no sideways scroll`, !wide);
      for (const p of [0, 0.24, 0.43, 0.61, 0.785, 1]) {
        await at(page, p);
        await page.screenshot({ path: `${OUT}/${name}-${String(p * 1000).padStart(4, '0')}.png` });
      }
      if (name === 'desktop') {
        await page.evaluate(() => window.__proto.free());
        await page.setViewportSize({ width: 600, height: 900 }); // loads the tall framing on the fly
        await page.waitForTimeout(2500);
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `${OUT}/resized-1920.png` });
      }
      report(`${name}: console is clean`, !page.log.length, page.log.join(' | '));
    },
  ),
);

const still = async (browser, name, target, options) => {
  const page = await open(browser, target, options);
  const ok = await page.evaluate(
    () =>
      document.documentElement.classList.contains('still') &&
      [...document.querySelectorAll('.beat')].every(
        (e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity === '1',
      ),
  );
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  report(`${name}: still page with every caption`, ok && !page.log.length, page.log.join(' | '));
};
await Promise.all([
  still(browser, 'reduced-motion', url, { ...DESKTOP, reducedMotion: 'reduce' }),
  still(browser, 'still-phone', `${url}?still`, PHONE),
]);
await browser.close();

const noGL = await launch(['--disable-gpu', '--disable-3d-apis']); // WebGL really switched off
await still(noGL, 'webgl-off', url, DESKTOP);
await noGL.close();
await close();
process.exit(failed ? 1 : 0);
