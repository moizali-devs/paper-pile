// The one red card: heap pose, then an anchor in front of the camera, then its slot in the wall.
import { BoxGeometry, Euler, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { redPrint, stampPrint } from './atlas.js';
import { ease } from './timeline.js';
const AIR = 1.85;
export function redCard(scene, slotPos) {
  const g = new Group(),
    geo = new PlaneGeometry(1, 0.66, 16, 4),
    pos = geo.attributes.position;
  const bend = (x, y) => 0.1 * x * x + 0.05 * x * y;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, bend(pos.getX(i), pos.getY(i)) + 0.007);
  geo.computeVertexNormals();
  const front = new Mesh(geo, new MeshStandardMaterial({ map: redPrint(), roughness: 0.7 }));
  const bg = new BoxGeometry(1, 0.66, 0.012, 16, 4, 1),
    bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) + bend(bp.getX(i), bp.getY(i)));
  bg.computeVertexNormals();
  const body = new Mesh(bg, new MeshStandardMaterial({ color: '#f3140a', roughness: 0.75 }));
  body.castShadow = body.receiveShadow = front.receiveShadow = true;
  const stamp = new Mesh(
    new PlaneGeometry(0.36, 0.18),
    new MeshStandardMaterial({ map: stampPrint(), transparent: true, roughness: 0.7, depthWrite: false }),
  );
  stamp.position.set(0.27, -0.2, 0.026);
  stamp.rotation.z = 0.16;
  g.add(body, front, stamp);
  g.scale.setScalar(scene.red.s);
  const hp = new Vector3(...scene.red.hero.p),
    hq = new Quaternion().setFromEuler(new Euler(...scene.red.hero.r)),
    sp = new Vector3(...slotPos),
    sq = new Quaternion(),
    a = new Vector3(),
    q = new Quaternion(),
    e = new Euler();
  return {
    group: g,
    update(p, st, cam, k, time) {
      a.set(k[7], k[8], -k[9]).applyQuaternion(cam.quaternion).add(cam.position);
      const air = st.toAnchor * (1 - st.toSlot);
      q.setFromEuler(
        e.set(
          -0.12 + 0.2 * Math.sin(p * 26) + 0.04 * Math.sin(time * 0.9),
          0.34 * Math.sin(p * 19 + 0.6) + 0.05 * Math.sin(time * 0.7),
          0.16 * Math.sin(p * 23),
        ),
      ).premultiply(cam.quaternion);
      g.position.copy(hp).lerp(a, st.toAnchor);
      g.position.y += 5 * st.toAnchor * (1 - st.toAnchor);
      g.position.y += 0.06 * Math.sin(time) * air;
      g.quaternion.copy(hq).slerp(q, st.toAnchor);
      g.position.lerp(sp, st.toSlot);
      g.quaternion.slerp(sq, st.toSlot);
      g.scale.setScalar(scene.red.s + (AIR - scene.red.s) * st.toAnchor + (3.6 - AIR) * ease(0.82, 0.96, p));
      const s = st.stamp;
      stamp.material.opacity = Math.min(1, s * 2);
      stamp.scale.setScalar(1 + (1 - s) * (1 - s) * 0.9);
      stamp.visible = s > 0;
    },
  };
}
