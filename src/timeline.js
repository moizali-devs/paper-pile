// Scroll progress (0..1) to everything else. Natural cubic splines: speed and acceleration are continuous, so no camera jerks.
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const ease = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export function spline(xs, ys) {
  const n = xs.length,
    dim = ys[0].length,
    M = [];
  for (let d = 0; d < dim; d++) {
    const m = new Array(n).fill(0),
      u = new Array(n).fill(0),
      c = new Array(n).fill(0);
    // clamped ends: camera starts and ends at rest
    const h0 = xs[1] - xs[0];
    c[0] = 0.5;
    u[0] = (3 * ((ys[1][d] - ys[0][d]) / h0)) / h0;
    for (let i = 1; i < n - 1; i++) {
      const a = xs[i] - xs[i - 1],
        b = xs[i + 1] - xs[i],
        r = 6 * ((ys[i + 1][d] - ys[i][d]) / b - (ys[i][d] - ys[i - 1][d]) / a);
      const den = 2 * (a + b) - a * c[i - 1];
      c[i] = b / den;
      u[i] = (r - a * u[i - 1]) / den;
    }
    const h = xs[n - 1] - xs[n - 2],
      r = (-6 * (ys[n - 1][d] - ys[n - 2][d])) / h;
    m[n - 1] = (r - h * u[n - 2]) / (2 * h - h * c[n - 2]);
    for (let i = n - 2; i >= 0; i--) m[i] = u[i] - c[i] * m[i + 1];
    M.push(m);
  }
  const out = new Array(dim).fill(0);
  return (x) => {
    x = Math.min(xs[n - 1], Math.max(xs[0], x));
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i],
      A = (xs[i + 1] - x) / h,
      B = 1 - A;
    for (let d = 0; d < dim; d++)
      out[d] =
        A * ys[i][d] + B * ys[i + 1][d] + (((A * A * A - A) * M[d][i] + (B * B * B - B) * M[d][i + 1]) * h * h) / 6;
    return out;
  };
}
// Steffen monotone cubic, for the flow clock: never runs backwards
export function monotone(xs, ys) {
  const n = xs.length,
    h = [],
    s = [],
    m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    s[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  for (let i = 1; i < n - 1; i++) {
    const p = (s[i - 1] * h[i] + s[i] * h[i - 1]) / (h[i - 1] + h[i]);
    m[i] = (Math.sign(s[i - 1]) + Math.sign(s[i])) * Math.min(Math.abs(s[i - 1]), Math.abs(s[i]), 0.5 * Math.abs(p));
  }
  return (x) => {
    x = Math.min(xs[n - 1], Math.max(xs[0], x));
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = x - xs[i];
    return (
      ((m[i] + m[i + 1] - 2 * s[i]) / (h[i] * h[i])) * t * t * t +
      ((3 * s[i] - 2 * m[i] - m[i + 1]) / h[i]) * t * t +
      m[i] * t +
      ys[i]
    );
  };
}
const SCORE = {
  // p, camera xyz, look-at xyz, fov | red anchor in camera space: right, up, distance
  wide: [
    [0.0, 0, 6.4, 31, 0, 5.1, 0, 32, -4, 0, 12],
    [0.12, 0, 5.4, 30, 0, 6.0, 0, 33, -3, 0.6, 11],
    [0.24, 0, 4.0, 30, 0, 6.6, 0, 42, 3.4, 1.2, 9],
    [0.34, 0, 12, 22, 0, 13.5, -10, 44, 2.2, 0.2, 8],
    [0.4, -3, 17.5, 12, -3, 18.5, -14, 54, 1.6, 0.6, 8],
    [0.48, -6, 18.5, -1, -1, 19.5, -30, 56, 0.6, 1.0, 9],
    [0.6, -44, 10, -39, -42.5, 9.4, -72, 40, -2.2, 2.2, 9],
    [0.685, -52, 13, -22, -36.5, 15.5, -72, 42, -3.4, 2.6, 9],
    [0.78, -65, 18, 15, -41, 24.0, -72, 40, -3.4, 2.0, 9],
    [0.87, -26, 30, -21, 2, 34.5, -72, 39, 0.5, 0.6, 9],
    [0.94, 17, 39.4, -46, 24, 41, -72, 36, 0.2, 0.2, 8],
    [1.0, 0, 0, 0, 0, 0, 0, 34, 0, 0, 6],
  ],
  tall: [
    [0.0, 0, 8.6, 35, 0, 7.6, 0, 38, -1.2, 0, 14],
    [0.12, 0, 7.8, 34, 0, 8.6, 0, 39, -1, 0.6, 12],
    [0.24, 0, 5.6, 35, 0, 8.4, 0, 46, 1.3, 2.2, 11],
    [0.34, 0, 14, 25, 0, 16, -10, 52, 0.9, 0.8, 9],
    [0.4, -1, 20, 13, -1, 20, -14, 62, 0.4, 0.6, 9],
    [0.48, -3, 21, 0, 0, 20, -30, 64, 0.3, 0.8, 9],
    [0.6, -9.8, 7, -24, -9.6, 3.6, -72, 40, 0.5, 2.15, 9.4],
    [0.685, -7, 12, 0, -4, 9.5, -72, 42, 0.45, 2.2, 9.6],
    [0.78, -3, 21, 34, 0, 12.5, -72, 46, 1.0, 2.9, 12],
    [0.87, 3, 55, -4, 7, 61, -72, 42, 0.4, 1.0, 11],
    [0.94, 12.8, 94, -37, 14.4, 102.5, -72, 38, 0.2, 0.2, 10],
    [1.0, 0, 0, 0, 0, 0, 0, 34, 0, 0, 6],
  ],
};
export function buildTimeline(name, V, flow, red) {
  const rows = SCORE[name].map((r) => r.slice());
  const L = rows[rows.length - 1],
    back = name === 'wide' ? 7.6 : 14.2,
    down = name === 'wide' ? 0.75 : 1.9;
  L.splice(1, 6, red[0], red[1] - down, red[2] + back, red[0], red[1] - down, red[2]);
  const cam = spline(
    rows.map((r) => r[0]),
    rows.map((r) => r.slice(1)),
  );
  const F = monotone(
    [0, 0.13, 0.345, 0.48, 0.595, 0.68, 0.81, 1],
    [0, 0, 1.0, 2.0, flow.june + 0.1, flow.june + 0.75, flow.end, flow.end],
  );
  return {
    cam,
    state: (p) => ({
      lift: clamp01((p - 0.02) / 0.25),
      flow: F(p),
      rack: clamp01((p - 0.29) / 0.17),
      toAnchor: ease(0.05, 0.22, p),
      toSlot: ease(0.8, 0.94, p),
      stamp: clamp01((p - 0.955) / 0.03),
    }),
  };
}
export const CAPTIONS = {
  hero: [-1, 0.075],
  lift: [0.15, 0.265],
  flow: [0.36, 0.485],
  june: [0.57, 0.67],
  november: [0.735, 0.82],
  filed: [0.955, 2],
};
