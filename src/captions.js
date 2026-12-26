import { CAPTIONS, ease } from './timeline.js';
export function captions() {
  const els = Object.entries(CAPTIONS).map(([k, r]) => ({ el: document.querySelector(`[data-beat=${k}]`), r, o: -1 }));
  return (p) => {
    for (const c of els) {
      const a = ease(c.r[0], c.r[0] + 0.022, p),
        b = ease(c.r[1] - 0.022, c.r[1], p),
        o = +(a * (1 - b)).toFixed(3);
      if (o === c.o) continue;
      c.o = o;
      c.el.style.opacity = o;
      c.el.style.visibility = o ? 'visible' : 'hidden';
      c.el.style.transform = `translate3d(0,${((1 - a) * 28 - b * 28).toFixed(2)}px,0)`;
    }
  };
}
