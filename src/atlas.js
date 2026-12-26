// Printed and handwritten detail, drawn once into a 4 x 4 atlas of transparent ink.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { mulberry } from './spec.js';
const S = 512,
  W = 2048;
export const TILES = {
  index: [0, 1, 2, 3, 4, 5],
  envelope: [6, 7, 8],
  sticky: [9, 10, 11, 12],
  envBack: 13,
  blank: 15,
};
export function atlas() {
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const x = c.getContext('2d'),
    rnd = mulberry(5);
  const cell = (i, h, fn) => {
    x.save();
    x.translate((i % 4) * S, Math.floor(i / 4) * S);
    x.beginPath();
    x.rect(2, 2, S - 4, S - 4);
    x.clip();
    x.scale(1, S / h);
    fn(h);
    x.restore();
  };
  const hand = (t, X, Y, s = 58, col = '#16245e', r = -0.02) => {
    x.save();
    x.translate(X, Y);
    x.rotate(r);
    x.font = `700 ${s}px Caveat`;
    x.fillStyle = col;
    x.fillText(t, 0, 0);
    x.restore();
  };
  const type = (t, X, Y, s = 26, col = '#1b1f33', w = 700) => {
    x.font = `${w} ${s}px 'Hanken Grotesk Variable'`;
    x.fillStyle = col;
    x.fillText(t, X, Y);
  };
  const line = (X, Y, w, h = 2, col = '#4a6bd0') => {
    x.fillStyle = col;
    x.fillRect(X, Y, w, h);
  };
  const para = (X, Y, w, n, g, col = 'rgba(27,31,51,.62)') => {
    for (let i = 0; i < n; i++) line(X, Y + i * g, w * (0.55 + rnd() * 0.45), 7, col);
  };
  const ruled = (h) => {
    line(0, 74, S, 4, '#e2405a');
    for (let y = 118; y < h; y += 44) line(0, y, S, 2, 'rgba(56,96,200,.55)');
  };
  const cards = [
    ['Call back', 'before Friday', 'left a voicemail'],
    ['Update the sheet', 'then the other sheet', 'then tell Sam'],
    ['Did anyone reply?', 'check inbox 1, 2, 3'],
    ['Copy into the CRM', 'one by one', 'again'],
  ];
  cards.forEach((L, i) =>
    cell(i, 338, (h) => {
      ruled(h);
      type(['TO DO', 'MONDAY', 'FOLLOW UP', 'DATA ENTRY'][i], 24, 54, 34);
      L.forEach((t, k) => hand(t, 26, 146 + k * 66, k ? 52 : 68, i % 2 ? '#1b1f33' : '#1c3fae'));
    }),
  );
  cell(4, 338, () => {
    type('COMPANY', 26, 52, 24);
    line(26, 84, 300, 13, '#1b1f33');
    type('CONTACT', 26, 134, 24);
    line(26, 164, 220, 11, 'rgba(27,31,51,.75)');
    type('NOTES', 26, 214, 24);
    para(26, 236, 440, 4, 24);
    x.strokeStyle = '#1b1f33';
    x.lineWidth = 4;
    for (let i = 0; i < 3; i++) x.strokeRect(410, 34 + i * 48, 34, 34);
    hand('x', 414, 64, 56, '#d2213c');
  });
  cell(5, 338, () => {
    x.strokeStyle = '#1b1f33';
    x.lineWidth = 3;
    x.strokeRect(20, 20, S - 40, 298);
    for (let i = 1; i < 6; i++) line(20, 20 + i * 50, S - 40, 2, '#1b1f33');
    line(170, 20, 2, 298, '#1b1f33');
    line(350, 20, 2, 298, '#1b1f33');
    for (let r = 0; r < 6; r++) {
      line(32, 40 + r * 50, 60 + rnd() * 60, 9, 'rgba(27,31,51,.7)');
      if (rnd() > 0.25) line(184, 40 + r * 50, 70 + rnd() * 80, 9, 'rgba(27,31,51,.5)');
      if (rnd() > 0.4) hand('?', 400, 62 + r * 50, 44, '#d2213c');
    }
  });
  const stamp = (X, Y, col) => {
    x.fillStyle = col;
    x.fillRect(X, Y, 78, 92);
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(X + 39, Y + 42, 24, 0, 7);
    x.fill();
    x.strokeStyle = 'rgba(20,26,60,.75)';
    x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(X - 120, Y + 24 + i * 15);
      x.bezierCurveTo(X - 80, Y + 12 + i * 15, X - 40, Y + 38 + i * 15, X + 14, Y + 24 + i * 15);
      x.stroke();
    }
  };
  cell(6, 303, () => {
    stamp(406, 26, '#f0402f');
    para(26, 34, 130, 3, 18);
    hand('Accounts, 2nd floor', 150, 182, 52);
    hand('please forward', 150, 236, 48);
  });
  cell(7, 303, () => {
    for (let i = 0; i < 40; i++) {
      x.fillStyle = i % 2 ? '#e23b4e' : '#2f62e0';
      for (const y of [0, 285]) {
        x.beginPath();
        x.moveTo(i * 26, y);
        x.lineTo(i * 26 + 16, y);
        x.lineTo(i * 26 + 8, y + 18);
        x.lineTo(i * 26 - 8, y + 18);
        x.fill();
      }
    }
    stamp(396, 40, '#2f62e0');
    para(170, 150, 220, 4, 26, 'rgba(27,31,51,.8)');
  });
  cell(8, 303, () => {
    x.strokeStyle = '#8d97b8';
    x.lineWidth = 4;
    x.strokeRect(110, 128, 268, 118);
    para(130, 150, 220, 4, 24, 'rgba(27,31,51,.8)');
    type('SECOND NOTICE', 28, 56, 32, '#d2213c');
    stamp(410, 26, '#0f9d76');
  });
  [
    ['reply', 'to this!'],
    ['who has', 'this one?'],
    ['check', 'again'],
    ['paste in', 'column F'],
  ].forEach((L, i) =>
    cell(9 + i, S, () => {
      L.forEach((t, k) => hand(t, 44, 210 + k * 118, 126, i % 2 ? '#1b1f33' : '#1c3fae', -0.05));
      line(50, 380, 300, 6, '#d2213c');
    }),
  );
  cell(13, 303, () => {
    x.strokeStyle = 'rgba(40,46,80,.45)';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, 2);
    x.lineTo(238, 168);
    x.quadraticCurveTo(256, 180, 274, 168);
    x.lineTo(S, 2);
    x.moveTo(0, 303);
    x.lineTo(212, 150);
    x.moveTo(S, 303);
    x.lineTo(300, 150);
    x.stroke();
  });
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.premultiplyAlpha = true;
  return t;
}
function plate(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
export const redPrint = () =>
  plate(1536, 1014, (x) => {
    x.fillStyle = '#f3140a';
    x.fillRect(0, 0, 1536, 1014);
    x.fillStyle = 'rgba(255,255,255,.9)';
    x.fillRect(0, 196, 1536, 7);
    x.fillStyle = 'rgba(120,0,0,.28)';
    for (let y = 330; y < 1000; y += 128) x.fillRect(0, y, 1536, 4);
    x.fillStyle = '#fff';
    x.font = "800 92px 'Hanken Grotesk Variable'";
    x.fillText('To: Moiz Ali', 84, 142);
    x.font = '700 236px Caveat';
    x.save();
    x.translate(84, 470);
    x.rotate(-0.025);
    x.fillText('Can you make', 0, 0);
    x.fillText('this pile sort', 0, 214);
    x.fillText('itself?', 0, 428);
    x.restore();
  });
export const stampPrint = () =>
  plate(512, 256, (x) => {
    x.translate(256, 128);
    x.strokeStyle = x.fillStyle = '#fff';
    x.lineWidth = 13;
    x.strokeRect(-222, -88, 444, 176);
    x.font = "900 128px 'Anybody Variable'";
    x.textAlign = 'center';
    x.fillText('SORTED', 0, 47, 400);
  });
