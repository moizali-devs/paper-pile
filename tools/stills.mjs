// npm run stills   (after npm run build, then build again)
// Photographs each beat without its text. The still version of the page uses these as backgrounds.
import { at, launch, open, serve } from './browser.mjs';

const BEATS = { hero: 0, lift: 0.24, flow: 0.44, june: 0.61, november: 0.785, filed: 1 };
const { url, close } = await serve();
const browser = await launch();
await Promise.all(
  Object.entries({
    wide: { viewport: { width: 1600, height: 1000 } },
    tall: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  }).map(async ([name, options]) => {
    const page = await open(browser, url, options);
    await page.addStyleTag({ content: 'main { visibility: hidden } .beat { display: none !important }' });
    for (const [beat, p] of Object.entries(BEATS)) {
      await at(page, p);
      await page.screenshot({ path: `public/stills/${beat}-${name}.jpg`, type: 'jpeg', quality: 82 });
    }
  }),
);
await browser.close();
await close();
process.exit(0);
