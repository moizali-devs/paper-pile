// Where everything goes, per framing. Pure data: no three.js objects.
import { BAY, BAYS, COUNT, TYPES, bayOf, mulberry } from './spec.js';
export const BAY_W = 18,
  BAY_H = 15.4;
export const FLOW = { join: 0.6, fan: 0.72, first: 0.02, others: 0.3 };
const c1 = (x) => Math.max(0, Math.min(1, x));
// same hill as in bake/bake.mjs: only the shade between the sheets
export const MOUND = {
  wide: {
    X: [-19.5, 19.5],
    Z: [-15.5, 13],
    f: (x, z) => {
      const r = c1((x + 16) / 27),
        b = Math.max(0, -z - 1.2);
      return Math.min(b * (0.34 + 0.5 * r), 3 + 9.5 * r) + Math.max(0, 1.5 - Math.abs(z) * 0.12) * (0.55 + 0.5 * r);
    },
  },
  tall: {
    X: [-8.8, 8.8],
    Z: [-18.5, 16],
    f: (x, z) => {
      const r = c1((x + 8) / 16),
        b = Math.max(0, -z - 1.2);
      return Math.min(b * (0.55 + 0.3 * r), 9 + 5 * r) + Math.max(0, 2.4 - Math.abs(z) * 0.17) * (0.75 + 0.4 * r);
    },
  },
};
export const VARIANTS = {
  wide: {
    cols: 5,
    rows: 3,
    wallZ: -72,
    stepX: 19.1,
    stepY: 16.5,
    lanes: 8,
    abreast: 5,
    ring: [12.4, 11.2],
    arc: [-0.62, 3.42],
    spine: [
      [0, 15, 8],
      [-20, 17, -12],
      [20, 23, -26],
      [0, 24, -44],
    ],
    hover: { y: 8.5, h: 13, sx: 1.12, sz: 1.0 },
  },
  tall: {
    cols: 2,
    rows: 7,
    wallZ: -72,
    stepX: 19.1,
    stepY: 16.5,
    lanes: 8,
    abreast: 3,
    ring: [6.6, 11],
    arc: [-0.62, 3.6],
    spine: [
      [0, 18, 8],
      [-9, 20, -12],
      [9, 26, -26],
      [0, 27, -44],
    ],
    hover: { y: 12.8, h: 14, sx: 1.05, sz: 0.95 },
  },
};
export const bayOrigin = (V, b) => {
  const c = b % V.cols,
    r = Math.floor(b / V.cols);
  return [(c - (V.cols - 1) / 2) * V.stepX, 1.2 + BAY_H / 2 + r * V.stepY, V.wallZ];
};
export function slot(V, i) {
  const b = Math.min(bayOf(i), BAYS.length - 1),
    k = i - b * BAY,
    T = TYPES[BAYS[b].t],
    n = T.cols,
    rows = BAY / n,
    [x, y, z] = bayOrigin(V, b);
  const c = k % n,
    r = Math.floor(k / n),
    px = BAY_W / n,
    py = (BAY_H - T.h * 0.72) / (rows - 1);
  return [x + (c - (n - 1) / 2) * px, y + BAY_H / 2 - T.h * 0.5 - r * py, z + 0.22];
}
export const redSlot = (V) => {
  const s = slot(V, COUNT);
  return [s[0] + 0.6, s[1] - 0.5, s[2] + 0.5];
};
// lane angle, offset across the lane, launch delay, seed
export function lanes(V) {
  const rnd = mulberry(21),
    out = new Float32Array(COUNT * 4),
    len = 62,
    pitch = 0.62;
  const ang = (l) => V.arc[0] + (V.arc[1] - V.arc[0]) * (l / (V.lanes - 1));
  let last = 0;
  for (let i = 0; i < COUNT; i++) {
    const b = bayOf(i),
      k = i - b * BAY;
    let lane, row, a, d;
    if (b === 0) {
      const n = V.lanes * V.abreast;
      lane = Math.floor((k % n) / V.abreast);
      a = k % V.abreast;
      row = Math.floor(k / n);
      d = FLOW.first + (row * pitch) / len;
    } else {
      lane = (b - 1) % V.lanes;
      const q = Math.floor((b - 1) / V.lanes);
      a = k % V.abreast;
      row = Math.floor(k / V.abreast) + q * Math.ceil(BAY / V.abreast);
      d = FLOW.others + (row * pitch) / len + ((lane * 5) % V.lanes) * 0.022;
    }
    last = Math.max(last, d);
    out.set([ang(lane), (a - (V.abreast - 1) / 2) * 1.13, d + FLOW.join, rnd()], i * 4);
  }
  return {
    data: out,
    end: last + FLOW.join + 1 + FLOW.fan,
    june: FLOW.join + FLOW.first + ((BAY / (V.lanes * V.abreast)) * pitch) / len + 1 + FLOW.fan,
  };
}
