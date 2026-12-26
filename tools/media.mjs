// npm run media   (after npm run build)
// Takes every picture in the README and the social image. Needs ffmpeg on the PATH, or its location in FFMPEG.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DESKTOP, PHONE, at, launch, open, serve } from './browser.mjs';

const OUT = 'docs/images';
const BEATS = {
  '1-pile': 0,
  '2-lift-off': 0.12,
  '3-name': 0.24,
  '4-lanes': 0.43,
  '5-june': 0.61,
  '6-filling': 0.7,
  '7-november': 0.785,
  '8-sorted': 1,
};
const ON_PHONES = ['1-pile', '3-name', '4-lanes', '5-june', '7-november', '8-sorted'];
const FPS = 15;
const ffmpeg = (...args) =>
  execFileSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paper-pile-'));
const { url, close } = await serve();
const browser = await launch();

async function desktop() {
  const page = await open(browser, url, { ...DESKTOP, deviceScaleFactor: 1.25 });
  for (const [name, p] of Object.entries(BEATS)) {
    await at(page, p);
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 86 });
  }
}

// six phones side by side on a transparent strip
async function phones() {
  const page = await open(browser, url, PHONE);
  const shots = [];
  for (const name of ON_PHONES) {
    await at(page, BEATS[name]);
    shots.push((await page.screenshot({ type: 'jpeg', quality: 92 })).toString('base64'));
  }
  const strip = await browser.newPage({ viewport: { width: 1860, height: 660 } });
  await strip.setContent(
    `<body style="margin:0;padding:10px;display:flex;gap:20px;background:transparent">${shots
      .map((s) => `<img style="width:290px;border-radius:26px" src="data:image/jpeg;base64,${s}">`)
      .join('')}`,
  );
  await strip.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await strip.screenshot({ path: `${tmp}/phones.png`, omitBackground: true });
  ffmpeg('-i', `${tmp}/phones.png`, '-quality', '88', `${OUT}/phones.webp`);
}

async function social() {
  const page = await open(browser, url, { viewport: { width: 1200, height: 630 } });
  await at(page, 0);
  await page.screenshot({ path: 'public/social.jpg', type: 'jpeg', quality: 88 });
}

// one trip through the scroll, then a fast rewind, so the clip loops
async function loop() {
  const page = await open(browser, url, { viewport: { width: 1280, height: 800 } });
  const span = (seconds, fn) => {
    const length = Math.round(seconds * FPS);
    return Array.from({ length }, (_, i) => fn(i / length));
  };
  const track = [
    ...span(0.8, () => 0),
    ...span(8.6, (t) => t),
    ...span(1.6, () => 1),
    ...span(1.4, (t) => 1 - t * t * (3 - 2 * t)),
  ];
  for (const [i, p] of track.entries()) {
    await page.evaluate(([p, time]) => window.__proto.at(p, time), [p, i / FPS]);
    await page.screenshot({ path: `${tmp}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
  }
  ffmpeg('-framerate', `${FPS}`, '-i', `${tmp}/%04d.jpg`, '-vf', 'scale=880:-2:flags=lanczos',
    '-c:v', 'libwebp_anim', '-quality', '58', '-compression_level', '6', '-loop', '0', `${OUT}/scroll.webp`); // prettier-ignore
}

await Promise.all([desktop(), phones(), social(), loop()]);
await browser.close();
await close();
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(0);
