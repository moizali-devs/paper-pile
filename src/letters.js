import { MOUND } from './layout.js';
import { PlaneGeometry, MeshBasicMaterial, ShapePath, ExtrudeGeometry, Mesh, MeshStandardMaterial, Group } from 'three';
export function letters(scene) {
  const g = new Group(),
    mat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
  for (const { s, x, y, cmds } of scene.glyphs) {
    const sp = new ShapePath();
    for (const [k, ...a] of cmds) {
      const v = a.map((n) => n * s);
      if (k === 'M') sp.moveTo(...v);
      else if (k === 'L') sp.lineTo(...v);
      else if (k === 'Q') sp.quadraticCurveTo(...v);
      else if (k === 'C') sp.bezierCurveTo(...v);
    }
    const geo = new ExtrudeGeometry(sp.toShapes(), {
      depth: scene.depth - 0.16,
      bevelSize: 0.05,
      bevelOffset: -0.05,
      bevelThickness: 0.08,
      bevelSegments: 3,
      curveSegments: 10,
    });
    const m = new Mesh(geo, mat);
    m.position.set(x, y, -scene.depth / 2 + 0.08);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
export function mound(name) {
  const { X, Z, f } = MOUND[name],
    g = new PlaneGeometry(X[1] - X[0], Z[1] - Z[0], 60, 60);
  g.rotateX(-Math.PI / 2);
  g.translate((X[0] + X[1]) / 2, 0, (Z[0] + Z[1]) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i)) - 0.12);
  return new Mesh(g, new MeshBasicMaterial({ color: '#16267f', transparent: true }));
}
