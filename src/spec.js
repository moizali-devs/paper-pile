// Shared by the offline bake and the runtime. One card stands for 48 companies.
export const PER_CARD = 48;
export const BAY = 608; // 608 x 48 = 29,184 exactly (June 2026)
export const COUNT = 8204; // + the red one = 8,205 x 48 = 393,840 (393,836 in November 2026)
export const TYPES = [
  { name: 'index', w: 1.0, h: 0.66, cols: 16 },
  { name: 'envelope', w: 1.08, h: 0.64, cols: 16 },
  { name: 'sticky', w: 0.74, h: 0.74, cols: 19 },
];
// one bay of the wall = one stock colour + one kind of paper. Bay 0 is June.
export const BAYS = [
  { c: 'white', t: 1 },
  { c: 'pink', t: 0 },
  { c: 'yellow', t: 2 },
  { c: 'sky', t: 0 },
  { c: 'white', t: 0 },
  { c: 'mint', t: 1 },
  { c: 'yellow', t: 0 },
  { c: 'lilac', t: 0 },
  { c: 'pink', t: 2 },
  { c: 'white', t: 1 },
  { c: 'orange', t: 0 },
  { c: 'sky', t: 1 },
  { c: 'white', t: 0 },
  { c: 'yellow', t: 0 },
];
export const bayOf = (i) => Math.floor(i / BAY);
export const RED = { w: 1.0, h: 0.66 };
export function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
