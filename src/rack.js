// The filing wall: one shallow tray per bay, rising out of the floor.
import {
  BoxGeometry,
  CanvasTexture,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { BAY_H, BAY_W, bayOrigin } from './layout.js';
export function rack(V) {
  const g = new Group(),
    n = V.cols * V.rows,
    m = new Matrix4();
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 256;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#1138bb');
  gr.addColorStop(0.72, '#1946d6');
  gr.addColorStop(0.8, '#3467ee');
  gr.addColorStop(1, '#2a5ce6');
  x.fillStyle = gr;
  x.fillRect(0, 0, 8, 256);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(1, 38);
  tex.anisotropy = 8;
  const back = new InstancedMesh(
    new PlaneGeometry(BAY_W + 0.4, BAY_H + 0.4),
    new MeshStandardMaterial({ map: tex, roughness: 0.8 }),
    n,
  );
  const frame = new MeshStandardMaterial({ color: '#3f78ff', roughness: 0.6 });
  const w = V.cols * V.stepX + 0.7,
    h = V.rows * V.stepY + 0.9,
    D = 1.0;
  for (let b = 0; b < n; b++) {
    const [bx, by, bz] = bayOrigin(V, b);
    back.setMatrixAt(b, m.makeTranslation(bx, by, bz));
  }
  const add = (sx, sy, X, Y) => {
    const o = new Mesh(new BoxGeometry(sx, sy, D), frame);
    o.position.set(X, Y, V.wallZ + D / 2 - 0.3);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  };
  for (let i = 0; i <= V.cols; i++) add(0.7, h, (i - V.cols / 2) * V.stepX, h / 2);
  for (let j = 0; j <= V.rows; j++) add(w, 0.7, 0, 0.45 + j * V.stepY);
  back.receiveShadow = true;
  g.add(back);
  // contact shade where the wall meets the floor
  const k = document.createElement('canvas');
  k.width = 4;
  k.height = 64;
  const y = k.getContext('2d'),
    s = y.createLinearGradient(0, 0, 0, 64);
  s.addColorStop(0, 'rgba(4,18,110,.62)');
  s.addColorStop(0.35, 'rgba(4,18,110,.2)');
  s.addColorStop(1, 'rgba(4,18,110,0)');
  y.fillStyle = s;
  y.fillRect(0, 0, 4, 64);
  const foot = new Mesh(
    new PlaneGeometry(w, 7),
    new MeshBasicMaterial({ map: new CanvasTexture(k), transparent: true, depthWrite: false }),
  );
  foot.rotation.x = -Math.PI / 2;
  foot.position.set(0, 0.03, V.wallZ + 4.2);
  g.add(foot);
  return g;
}
