import { Vector3 } from 'three';
import { stage } from './stage.js';
import { atlas } from './atlas.js';
import { VARIANTS, redSlot } from './layout.js';
import { buildTimeline, ease, spline } from './timeline.js';
import { paper } from './paper.js';
import { rack } from './rack.js';
import { letters, mound } from './letters.js';
import { redCard } from './red.js';
import { scroller } from './scroll.js';
import { captions } from './captions.js';
const q = new URLSearchParams(location.search),
  root = document.documentElement;
const canGL = () => {
  try {
    const g = document.createElement('canvas').getContext('webgl2');
    return !!g && !!g.getExtension('EXT_color_buffer_float');
  } catch {
    return false;
  }
};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still') || q.has('nogl') || !canGL();
const DESIGN = { wide: 1.6, tall: 390 / 844 };
// shadow frustum: p, centre xyz, half size
const SHADOW = {
  wide: [
    [0, 0, 5, -2, 23],
    [0.24, 0, 10, 0, 24],
    [0.4, 0, 16, -20, 30],
    [0.6, -32, 14, -66, 26],
    [0.78, -8, 24, -66, 52],
    [0.9, 4, 34, -66, 32],
    [1, 0, 0, 0, 9],
  ],
  tall: [
    [0, 0, 7, -2, 21],
    [0.24, 0, 12, 0, 22],
    [0.4, 0, 18, -20, 28],
    [0.6, -8, 14, -66, 24],
    [0.78, 0, 32, -66, 48],
    [0.9, 6, 84, -66, 32],
    [1, 0, 0, 0, 9],
  ],
};
// staged by hand: the red card is propped up in the heap where the eye lands
const RED_HERO = {
  wide: { s: 2.9, hero: { p: [-3.6, 2.25, 6.2], r: [-0.42, 0.16, -0.1] } },
  tall: { s: 2.9, hero: { p: [0.5, 3.2, 7.4], r: [-0.42, -0.14, 0.1] } },
};
async function live() {
  root.classList.add('live');
  history.scrollRestoration = 'manual';
  const veil = document.createElement('div');
  veil.id = 'veil';
  document.body.append(veil);
  await Promise.all(
    ['700 60px Caveat', "800 60px 'Hanken Grotesk Variable'", "900 60px 'Anybody Variable'"].map((f) =>
      document.fonts.load(f, 'Moiz 1'),
    ),
  );
  const S = stage(document.getElementById('stage')),
    { r, scene, camera } = S,
    map = atlas(),
    sc = scroller(),
    cap = captions(),
    worlds = {};
  let W;
  const world = async (name) =>
    (worlds[name] ??= (async () => {
      const V = VARIANTS[name],
        base = import.meta.env.BASE_URL + 'data/';
      const [heap, sj] = await Promise.all([
        fetch(`${base}heap-${name}.bin`).then((x) => x.arrayBuffer()),
        fetch(`${base}scene-${name}.json`).then((x) => x.json()),
      ]);
      const P = paper(V, heap, map),
        slot = redSlot(V),
        _ = Object.assign(sj.red, RED_HERO[name]),
        red = redCard(sj, slot),
        wall = rack(V),
        type = letters(sj),
        hill = mound(name),
        T = buildTimeline(name, V, P.flow, slot);
      const sh = SHADOW[name].map((a) => a.slice());
      sh.at(-1).splice(1, 3, ...slot);
      return {
        name,
        P,
        red,
        wall,
        type,
        hill,
        T,
        sh: spline(
          sh.map((a) => a[0]),
          sh.map((a) => a.slice(1)),
        ),
        parts: [hill, P.mesh, red.group, wall, type],
      };
    })());
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 },
    look = new Vector3();
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      ptr.x = (e.clientX / innerWidth) * 2 - 1;
      ptr.y = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true },
  );
  let time = 0,
    dpr = Math.min(devicePixelRatio, 1.75);
  function pose(p) {
    const k = W.T.cam(p),
      st = W.T.state(p),
      asp = camera.aspect,
      D = DESIGN[W.name];
    camera.position.set(k[0], k[1], k[2]);
    look.set(k[3], k[4], k[5]);
    let t = Math.tan((k[6] * Math.PI) / 360);
    t *= asp < D ? D / asp : Math.sqrt(D / asp);
    /* wider than designed: crop in a little so the edge of the set stays out of frame */ camera.fov =
      (Math.atan(t) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    camera.lookAt(look);
    const d = camera.position.distanceTo(look) * 0.022;
    camera.translateX(ptr.sx * d);
    camera.translateY(-ptr.sy * d * 0.6);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    const u = W.P.uniforms;
    u.uLift.value = st.lift;
    u.uF.value = st.flow;
    u.uTime.value = time;
    W.wall.visible = st.rack > 0;
    const e = st.rack,
      g = e * e * (3 - 2 * e);
    W.wall.scale.y = Math.max(0.001, g);
    W.type.visible = p < 0.5;
    W.hill.material.opacity = 1 - ease(0.03, 0.12, p);
    W.hill.visible = p < 0.12;
    camera.getWorldDirection(u.uDir.value);
    u.uCam.value.copy(camera.position);
    u.uBubble.value = (W.name === 'wide' ? 8 : 5.5) * ease(0.24, 0.36, p) * (1 - ease(0.7, 0.8, p));
    W.red.update(p, st, camera, k, time);
    const s = W.sh(p);
    S.shadow(s[0], s[1], s[2], s[3]);
  }
  const draw = (p) => {
    pose(p);
    W.P.solve(r);
    r.render(scene, camera);
  };
  async function pick() {
    const name = innerWidth / innerHeight > 1 ? 'wide' : 'tall',
      first = !worlds[name],
      w = await world(name);
    if (W !== w) {
      if (W) scene.remove(...W.parts);
      scene.add(...w.parts);
      W = w;
    }
    r.setPixelRatio(dpr);
    r.setSize(innerWidth, document.getElementById('stage').clientHeight, false);
    camera.aspect = innerWidth / document.getElementById('stage').clientHeight;
    sc.measure();
    if (first) await warm();
  }
  async function warm() {
    // compile every program and touch every buffer and texture before the first scroll
    const objs = [];
    scene.traverse((o) => {
      objs.push([o, o.visible]);
      o.visible = true;
    });
    await r.compileAsync(scene, camera);
    objs.forEach(([o, v]) => {
      o.visible = v;
    });
    for (const p of [0, 0.2, 0.42, 0.6, 0.78, 0.97, 1]) {
      pose(p);
      W.P.solve(r);
      scene.traverse((o) => {
        if (o.isMesh) o.visible = true;
      });
      r.render(scene, camera);
    }
    // time a few real frames behind the veil and settle on a resolution now, never mid-scroll
    const gl = r.getContext(),
      px = new Uint8Array(4),
      ms = () => {
        const t = [];
        for (let i = 0; i < 5; i++) {
          const a = performance.now();
          draw(0.12 + i * 0.001);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          t.push(performance.now() - a);
        }
        return t.sort((a, b) => a - b)[2];
      };
    ms();
    const cost = ms();
    root.dataset.cost = cost.toFixed(1);
    if (cost > 11) {
      dpr = Math.min(dpr, cost > 20 ? 1 : 1.25);
      r.setPixelRatio(dpr);
      if (cost > 20) (S.sun.shadow.mapSize.set(1024, 1024), S.sun.shadow.map?.dispose(), (S.sun.shadow.map = null));
      draw(0);
    }
  }
  await pick();
  const frames = [];
  let last = 0,
    raf = 0,
    forced = null;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const raw = now - last;
    last = now;
    const dt = Math.min(raw, 50) / 1000;
    if (frames.on) frames.push(raw);
    if (forced !== null) return;
    time += dt;
    const e = 1 - Math.exp(-dt * 5);
    ptr.sx += (ptr.x - ptr.sx) * e;
    ptr.sy += (ptr.y - ptr.sy) * e;
    const p = sc.step(dt);
    draw(p);
    cap(p);
  };
  const run = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', () => {
    document.hidden ? cancelAnimationFrame(raf) : run();
  });
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(pick, 120);
  });
  run();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      veil.style.opacity = 0;
      setTimeout(() => veil.remove(), 800);
      root.dataset.ready = '1';
    }),
  );
  // test hook: draw one exact progress with the clock frozen
  window.__proto = {
    at(p, t = 0) {
      forced = p;
      time = t;
      draw(p);
      cap(p);
    },
    free() {
      forced = null;
    },
    frames,
    get p() {
      return sc.p;
    },
    cam: (p) => W.T.cam(p).slice(),
    state: (p) => W.T.state(p),
    info: r.info,
    r,
    scene,
  };
}
if (still) (root.classList.add('still'), (root.dataset.ready = '1'));
else
  live().catch((e) => {
    console.error(e);
    root.classList.remove('live');
    document.getElementById('veil')?.remove();
    root.dataset.ready = 'failed';
  });
