// Offline: drops 8,204 real thin bodies onto the letters, lets them settle, stores poses + ray-traced contact shade.
// node bake/bake.mjs wide|tall
import RAPIER from '@dimforge/rapier3d-compat';
import * as fontkit from 'fontkit';
import fs from 'fs';
import { COUNT, TYPES, BAYS, bayOf, mulberry, RED } from '../src/spec.js';
const variant = process.argv[2] || 'wide';
await RAPIER.init();
const font = fontkit.create(
  fs.readFileSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2'),
);
const D = 1.5; // letter depth
const V = {
  wide: {
    lines: [{ text: 'Moiz Ali', wdth: 76, width: 25.6, y: 0, x: -12.8 }],
    RS: 1.5,
    X: [-21, 21],
    Z: [-17, 14],
    mound: (x, z) => {
      const r = Math.max(0, Math.min(1, (x + 16) / 27));
      const back = Math.max(0, -z - 1.2);
      return Math.min(back * (0.34 + 0.5 * r), 3 + 9.5 * r) + Math.max(0, 1.5 - Math.abs(z) * 0.12) * (0.55 + 0.5 * r);
    },
    dens: (x, z) => (z > -1 ? 1.5 : 0.75) * (0.75 + 0.5 * Math.max(0, Math.min(1, (x + 14) / 24))),
    red: [-5.2, 5.4],
  },
  tall: {
    lines: [
      { text: 'Moiz', wdth: 58, width: 10.6, y: 5.35, x: -5.3 },
      { text: 'Ali', wdth: 110, width: 10.6, y: 0, x: -5.3 },
    ],
    RS: 1.5,
    X: [-10, 10],
    Z: [-20, 17],
    mound: (x, z) => {
      const r = Math.max(0, Math.min(1, (x + 8) / 16));
      const back = Math.max(0, -z - 1.2);
      return Math.min(back * (0.55 + 0.3 * r), 9 + 5 * r) + Math.max(0, 2.4 - Math.abs(z) * 0.17) * (0.75 + 0.4 * r);
    },
    dens: (x, z) => (z > -1 ? 1.6 : 0.7) * (0.8 + (0.4 * (x + 10)) / 20),
    red: [-1.6, 5.6],
  },
}[variant];

// ---- letters
const glyphs = [];
for (const L of V.lines) {
  const v = font.getVariation({ wght: 900, wdth: L.wdth });
  const run = v.layout(L.text);
  let ink0 = 1e9,
    ink1 = -1e9,
    pen = 0;
  run.glyphs.forEach((g, i) => {
    if (g.path.commands.length) {
      ink0 = Math.min(ink0, pen + g.bbox.minX);
      ink1 = Math.max(ink1, pen + g.bbox.maxX);
    }
    pen += run.positions[i].xAdvance;
  });
  const s = L.width / (ink1 - ink0);
  pen = 0;
  run.glyphs.forEach((g, i) => {
    if (g.path.commands.length)
      glyphs.push({
        ch: L.text[i],
        s,
        x: L.x + (pen - ink0) * s,
        y: L.y,
        cmds: g.path.commands.map((c) => [
          c.command[0] === 'c' ? (c.command === 'closePath' ? 'Z' : 'C') : { m: 'M', l: 'L', q: 'Q' }[c.command[0]],
          ...c.args,
        ]),
      });
    pen += run.positions[i].xAdvance;
  });
  console.log(L.text, 'cap', (1350 * s).toFixed(2), 'top', (1570 * s).toFixed(2));
}
function polys(g) {
  // flatten to world polygons
  const out = [];
  let cur, px, py;
  const P = (x, y) => [g.x + x * g.s, g.y + y * g.s];
  for (const [k, ...a] of g.cmds) {
    if (k === 'M') {
      cur = [P(...a)];
      out.push(cur);
      [px, py] = a;
    } else if (k === 'L') {
      cur.push(P(...a));
      [px, py] = a;
    } else if (k === 'Q') {
      for (let i = 1; i <= 6; i++) {
        const t = i / 6,
          u = 1 - t;
        cur.push(P(u * u * px + 2 * u * t * a[0] + t * t * a[2], u * u * py + 2 * u * t * a[1] + t * t * a[3]));
      }
      px = a[2];
      py = a[3];
    } else if (k === 'C') {
      for (let i = 1; i <= 6; i++) {
        const t = i / 6,
          u = 1 - t;
        cur.push(
          P(
            u * u * u * px + 3 * u * u * t * a[0] + 3 * u * t * t * a[2] + t * t * t * a[4],
            u * u * u * py + 3 * u * u * t * a[1] + 3 * u * t * t * a[3] + t * t * t * a[5],
          ),
        );
      }
      px = a[4];
      py = a[5];
    }
  }
  return out;
}
const world = new RAPIER.World({ x: 0, y: -12, z: 0 });
world.timestep = 1 / 60;
const boxes = [];
const step = 0.14;
for (const g of glyphs) {
  const ps = polys(g);
  let y0 = 1e9,
    y1 = -1e9;
  ps.flat().forEach((p) => {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  });
  for (let y = y0 + step / 2; y < y1; y += step) {
    const xs = []; // nonzero winding spans
    for (const p of ps)
      for (let i = 0; i < p.length; i++) {
        const a = p[i],
          b = p[(i + 1) % p.length];
        if (a[1] <= y !== b[1] <= y)
          xs.push([a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), b[1] > a[1] ? 1 : -1]);
      }
    xs.sort((a, b) => a[0] - b[0]);
    let w = 0,
      st = 0;
    for (const [x, d] of xs) {
      const was = w;
      w += d;
      if (!was && w) st = x;
      if (was && !w) boxes.push([st, x, y]);
    }
  }
}
for (const [a, b, y] of boxes)
  world.createCollider(
    RAPIER.ColliderDesc.cuboid((b - a) / 2, step / 2, D / 2)
      .setTranslation((a + b) / 2, y, 0)
      .setFriction(0.6),
  );
const surf = (x, z) => Math.max(0, V.mound(x, z));
{
  // mound heightfield
  const [x0, x1] = [V.X[0] - 3, V.X[1] + 3],
    [z0, z1] = [V.Z[0] - 3, V.Z[1] + 3],
    n = 70,
    h = new Float32Array((n + 1) * (n + 1));
  for (let c = 0; c <= n; c++)
    for (let r = 0; r <= n; r++) h[c * (n + 1) + r] = surf(x0 + ((x1 - x0) * c) / n, z0 + ((z1 - z0) * r) / n);
  world.createCollider(
    RAPIER.ColliderDesc.heightfield(n, n, h, { x: x1 - x0, y: 1, z: z1 - z0 })
      .setTranslation((x0 + x1) / 2, 0, (z0 + z1) / 2)
      .setFriction(1),
  );
}
const rnd = mulberry(7),
  TH = 0.036;
const order = [...Array(COUNT).keys()];
for (let i = COUNT - 1; i > 0; i--) {
  const j = Math.floor(rnd() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}
const bodies = new Array(COUNT),
  cols = new Array(COUNT);
const add = (w, h, x, y, z, q) => {
  const b = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation(q)
      .setLinearDamping(1.4)
      .setAngularDamping(1.6)
      .setCcdEnabled(true),
  );
  const c = world.createCollider(
    RAPIER.ColliderDesc.cuboid(w / 2, h / 2, TH / 2)
      .setFriction(0.75)
      .setRestitution(0)
      .setDensity(3),
    b,
  );
  return [b, c];
};
const randQ = () => {
  const u = rnd(),
    v = rnd() * 6.283,
    w = rnd() * 6.283,
    a = Math.sqrt(1 - u),
    b = Math.sqrt(u);
  return { x: a * Math.sin(v), y: a * Math.cos(v), z: b * Math.sin(w), w: b * Math.cos(w) };
};
const flatQ = () => {
  const y = rnd() * 6.283,
    tilt = (rnd() - 0.5) * 1.4,
    side = rnd() < 0.78 ? -1 : 1; // mostly print side up
  const a = (side * Math.PI) / 2 + tilt;
  const qx = [Math.sin(a / 2), 0, 0, Math.cos(a / 2)],
    qy = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
  const [ax, ay, az, aw] = qy,
    [bx, by, bz, bw] = qx;
  return {
    x: aw * bx + ax * bw + ay * bz - az * by,
    y: aw * by - ax * bz + ay * bw + az * bx,
    z: aw * bz + ax * by - ay * bx + az * bw,
    w: aw * bw - ax * bx - ay * by - az * bz,
  };
};
let placed = 0,
  t0 = Date.now(),
  f = 0;
const maxD = 1.9;
while (placed < COUNT) {
  for (let k = 0; k < 26 && placed < COUNT;) {
    const x = V.X[0] + rnd() * (V.X[1] - V.X[0]),
      z = V.Z[0] + rnd() * (V.Z[1] - V.Z[0]);
    if (rnd() * maxD > V.dens(x, z)) continue;
    const i = order[placed++],
      T = TYPES[BAYS[bayOf(i)].t];
    k++;
    const nearLetters = Math.abs(z) < 1.3;
    const top = Math.max(surf(x, z), nearLetters ? (variant === 'wide' ? 6.5 : 10.5) : 0);
    [bodies[i], cols[i]] = add(
      T.w,
      T.h,
      x,
      top + 1.2 + rnd() * 2.2 + (placed / COUNT) * 1.6,
      z,
      rnd() < 0.85 ? flatQ() : randQ(),
    );
  }
  world.step();
  f++;
  if (f % 60 === 0) console.log(f, placed, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
for (let k = 0; k < 260; k++) world.step();
console.log('settled', ((Date.now() - t0) / 1000).toFixed(0) + 's');
// ---- red card: try several drops, keep the one that faces the camera best
const S = V.RS;
let best;
for (let k = 0; k < 26; k++) {
  const x = V.red[0] + (rnd() - 0.5) * 3,
    z = V.red[1] + (rnd() - 0.5) * 2.4,
    a = -0.35 - rnd() * 0.5,
    y = (rnd() - 0.5) * 0.7;
  const q = {
    x: Math.sin(a / 2) * Math.cos(y / 2),
    y: Math.cos(a / 2) * Math.sin(y / 2),
    z: 0,
    w: Math.cos(a / 2) * Math.cos(y / 2),
  };
  const [b, c] = add(RED.w * S, RED.h * S, x, surf(x, z) + 3, z, q);
  for (let s = 0; s < 150; s++) world.step();
  const p = b.translation(),
    r = b.rotation(); // normal = rotated +z
  const n = [2 * (r.x * r.z + r.w * r.y), 2 * (r.y * r.z - r.w * r.x), 1 - 2 * (r.x * r.x + r.y * r.y)],
    ux = [1 - 2 * (r.y * r.y + r.z * r.z), 2 * (r.x * r.y + r.w * r.z)];
  const score = n[2] * 0.9 + n[1] * 0.35 + ux[0] * 0.5 + p.z * 0.02;
  if (!best || score > best.score) best = { score, p: { ...p }, r: { ...r }, n };
  world.removeRigidBody(b);
}
for (let s = 0; s < 40; s++) world.step();
{
  const b = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(best.p.x, best.p.y, best.p.z).setRotation(best.r),
  );
  world.createCollider(RAPIER.ColliderDesc.cuboid((RED.w * S) / 2, (RED.h * S) / 2, TH / 2), b);
  for (let s = 0; s < 40; s++) world.step();
}
console.log('red', best);
// ---- poses + ambient occlusion at 4 corners, both sides
const pose = new Int16Array(COUNT * 7),
  ao = new Uint8Array(COUNT * 8);
const PS = 1000;
let ymax = 0;
const dirs = [];
for (let i = 0; i < 20; i++) {
  const u = (i + 0.5) / 20,
    r = Math.sqrt(u),
    th = i * 2.39996;
  dirs.push([r * Math.cos(th), r * Math.sin(th), Math.sqrt(1 - u)]);
}
const rot = (q, v) => {
  const [x, y, z] = v,
    tx = 2 * (q.y * z - q.z * y),
    ty = 2 * (q.z * x - q.x * z),
    tz = 2 * (q.x * y - q.y * x);
  return {
    x: x + q.w * tx + q.y * tz - q.z * ty,
    y: y + q.w * ty + q.z * tx - q.x * tz,
    z: z + q.w * tz + q.x * ty - q.y * tx,
  };
};
const R = 1.7;
let lost = 0;
for (let i = 0; i < COUNT; i++) {
  const p = bodies[i].translation(),
    q = bodies[i].rotation(),
    T = TYPES[BAYS[bayOf(i)].t];
  if (p.y < -1) lost++;
  ymax = Math.max(ymax, p.y);
  pose.set([p.x * PS, p.y * PS, p.z * PS, q.x * 32767, q.y * 32767, q.z * 32767, q.w * 32767].map(Math.round), i * 7);
  for (let side = 0; side < 2; side++)
    for (let c = 0; c < 4; c++) {
      const sg = side ? -1 : 1,
        l = [(c & 1 ? 0.4 : -0.4) * T.w, (c & 2 ? 0.4 : -0.4) * T.h, sg * 0.03];
      const o = rot(q, l);
      let occ = 0;
      for (const d of dirs) {
        const w = rot(q, [d[0], d[1], d[2] * sg]);
        const hit = world.castRay(
          new RAPIER.Ray({ x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }, w),
          R,
          true,
          undefined,
          undefined,
          cols[i],
        );
        if (hit) occ += 1 - (0.75 * hit.timeOfImpact) / R;
      }
      ao[i * 8 + side * 4 + c] = Math.round(255 * Math.max(0, 1 - occ / dirs.length));
    }
}
console.log('ao done', ((Date.now() - t0) / 1000).toFixed(0) + 's', 'lost', lost, 'ymax', ymax);
fs.writeFileSync(`public/data/heap-${variant}.bin`, Buffer.concat([Buffer.from(pose.buffer), Buffer.from(ao.buffer)]));
fs.writeFileSync(
  `public/data/scene-${variant}.json`,
  JSON.stringify({
    depth: D,
    glyphs: glyphs.map((g) => ({ ...g, s: +g.s.toFixed(6), x: +g.x.toFixed(3) })),
    red: { p: Object.values(best.p), q: [best.r.x, best.r.y, best.r.z, best.r.w], s: S },
  }),
);
