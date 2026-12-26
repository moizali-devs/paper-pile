# Paper pile

![A hill of colourful paper buries the giant words Moiz Ali. The sheets lift off, stream into lanes and fill a filing wall. One red card ends up stamped SORTED.](docs/images/scroll.webp)

**A name buried under 8,204 sheets of paper. Scroll, and the pile sorts itself.**

This is a portfolio concept built with Three.js. The page opens on a heap of index cards, envelopes and sticky notes. As you scroll, the heap lifts off, flows into lanes and files itself into a wall. One red card asks "Can you make this pile sort itself?" and you follow it the whole way.

It is a fun alternate design, not my official portfolio.

## The scroll, beat by beat

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/1-pile.jpg" alt="A slope of paper in white, pink, yellow, blue, mint, lilac and orange, half covering the white 3D letters of Moiz Ali"><br><b>1. The pile.</b> The name is half buried. The red card sits in the heap.</td>
    <td width="50%" valign="top"><img src="docs/images/2-lift-off.jpg" alt="Sheets rising off the heap and filling the air in front of the letters"><br><b>2. Lift-off.</b> The top sheets leave first, then the rest.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/3-name.jpg" alt="All the paper hangs in the air above the uncovered letters, with the line Nobody should sort this by hand"><br><b>3. The name.</b> The paper hangs overhead and throws its shadow on the letters.</td>
    <td valign="top"><img src="docs/images/4-lanes.jpg" alt="Bands of paper sorted by colour curve around the camera towards an empty filing wall"><br><b>4. The lanes.</b> Eight lanes form a tunnel around the camera, sorted by colour.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/5-june.jpg" alt="One full tray of white envelopes in the wall beside the number 29,184"><br><b>5. June.</b> One full tray: 29,184 companies.</td>
    <td valign="top"><img src="docs/images/6-filling.jpg" alt="Coloured cards landing in the trays of the filing wall row by row"><br><b>6. Filling up.</b> The other trays fill row by row.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/7-november.jpg" alt="The filing wall almost full, one colour per tray, beside the number 393,836"><br><b>7. November.</b> The same wall at 393,836 companies.</td>
    <td valign="top"><img src="docs/images/8-sorted.jpg" alt="The red card face-on in its slot, stamped SORTED"><br><b>8. Sorted.</b> The red card takes the last slot and gets its stamp.</td>
  </tr>
</table>

### On a phone

Narrow screens get their own set, not a crop: a taller heap, the name on two lines, a wall two trays wide and seven high, and a separate camera path.

![Six phone screens side by side: the pile, the uncovered name, the lanes, the June count, the November count and the stamped red card](docs/images/phones.webp)

## Quick start

You need Node 20.19 or newer in the 20 line, or 22.12 and up.

```sh
npm ci
npm run dev
```

For the production build:

```sh
npm run build
npm run preview    # http://127.0.0.1:5192
```

The baked heap is in the repo, so there is nothing else to generate.

## How it works

### The heap is real physics, done once

[`bake/bake.mjs`](bake/bake.mjs) runs offline. It turns the letters into solid shapes, then drops 8,204 thin bodies onto them with the Rapier physics engine and lets them settle. A hidden slope behind the letters gives the heap its height.

It then fires 20 short rays from four corners on both sides of every sheet to see how much its neighbours cover it. That is where the soft shade between the sheets comes from.

The result is 22 bytes per sheet: position, rotation and eight shade values. Each framing is one 180 KB file.

### No physics in the browser

At runtime every sheet's pose is a function of scroll progress. Each sheet has four stages: where it lies in the heap, where it hovers, its lane, and its slot in the wall. Smooth curves join them, and each sheet starts at its own moment.

- **One small pass works out the poses.** A 92 x 90 pixel render target holds one sheet per pixel. A shader writes each position and rotation there once a frame.
- **One draw call shows the paper.** The 8,204 instances look up their pose, bend a little, and take their print from a texture atlas that is drawn on a canvas at load.
- **Nothing hits the lens.** While the camera flies through the lanes, sheets move aside around the view axis.

Because nothing is simulated, scrolling back plays the same film in reverse. `npm run check` scrolls to the end and back and compares five stops pixel for pixel, with the idle motion frozen.

The camera, the shadow area and the red card follow the same scroll value. The camera path is a smooth spline through 12 keyframes. A short damped follow evens out the steps of a mouse wheel.

### One card is 48 companies

The wall is a chart. It shows a company database I built growing from 29,184 to 393,836 companies between June and November 2026.

| | Cards | Companies |
| --- | --- | --- |
| One tray, June | 608 | 608 x 48 = 29,184 exactly |
| The whole wall, November | 8,204 plus the red one | 8,205 x 48 = 393,840, four more than the real 393,836 |

## Project structure

```text
index.html            the text of all six captions, readable without the scene
src/
  main.js             start-up, render loop, choice of framing, fallbacks
  spec.js             counts, paper types, tray colours (shared with the bake)
  layout.js           where the heap, lanes and wall slots are, per framing
  timeline.js         camera keyframes, scroll clocks, caption timing
  paper.js            the sheets: pose pass, instancing, materials
  atlas.js            handwriting and print, drawn on canvas
  red.js              the red card
  letters.js          the 3D name
  rack.js             the filing wall
  stage.js            renderer, light, backdrop, shadows
  scroll.js           damped scroll
  captions.js         caption fades
  style.css           type, layout, still version
bake/bake.mjs         offline physics and shade
public/data/          the baked heaps
public/stills/        photographs for the still version
public/licenses/      licences for the fonts and Three.js
tools/                checks, performance, README pictures
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run check` | Compares frames scrolling down and up, desktop and phone, and tests the still versions |
| `npm run perf` | Frame pacing over a full scroll, and the cost of single frames |
| `npm run bake` | Runs the physics again for both framings, about 10 minutes each |
| `npm run stills` | Takes the photographs for the still version |
| `npm run media` | Takes the pictures in this README (needs ffmpeg) |

Run `npm run build` before `check`, `perf`, `stills` or `media`. They open the build in Chromium, which you can install with `npx playwright-core install chromium`. To use your own browser, set `CHROMIUM_PATH`.

## Performance

Measured in Chromium on Windows, on a desktop with an AMD RX 9070 XT and a 60 Hz screen, over a 7 second scroll down and a 7 second scroll up.

| Viewport | Drawn at | Median frame | Slowest frame | Frames over 20 ms |
| --- | --- | --- | --- | --- |
| 1440 x 900 | 2520 x 1575 | 16.7 ms | 17.0 ms | 0 of 839 |
| 390 x 844 | 682 x 1477 | 16.7 ms | 17.0 ms | 0 of 839 |

16.7 ms is the limit of a 60 Hz screen. One frame on its own takes about 1 to 2 ms on that card, for about 606,000 triangles including shadows.

**What this does not show.** That is a fast desktop graphics card. The phone row is a phone-sized window on the same machine. Ordinary laptops, real phones, Safari and Firefox are untested.

The page has one safeguard. Before it appears, it times a few frames behind a blue cover. If they are slow it lowers the resolution, and if they are very slow it also shrinks the shadow map. Resolution never goes above 1.75 times the CSS size.

## Accessibility and fallbacks

- **Reduced motion** gets a still page: a photograph of each beat with the same words and normal scrolling.
- **No WebGL 2** gets the same still page. Add `?still` to the address to see it.
- **No JavaScript** leaves the full text on a plain blue page.
- The text is real HTML, the canvas is hidden from screen readers, and links show a clear focus ring.

One limit: in the animated version only the caption on screen is exposed, so a screen reader meets the text as the page scrolls. The still page has it all at once.

## Credits

Design and code by [Moiz Ali](https://github.com/moizali-devs), built with Claude Code.

- [Three.js](https://threejs.org), MIT
- [Rapier](https://rapier.rs), Apache 2.0, used only by the bake
- [Anybody](https://github.com/Etcetera-Type-Co/Anybody) by The Anybody Project Authors, SIL Open Font License 1.1
- [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) by The Hanken Grotesk Project Authors, SIL Open Font License 1.1
- [Caveat](https://github.com/googlefonts/caveat), the handwriting, by The Caveat Project Authors, SIL Open Font License 1.1

## Licence

The code is [MIT](LICENSE). The three fonts keep their own licence, the SIL Open Font License 1.1. The licence texts for the fonts and Three.js are in [`public/licenses`](public/licenses) and ship with the build.
