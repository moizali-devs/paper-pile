// Renderer, studio light, seamless backdrop, camera and the shadow frustum that follows it.
import {
  BackSide,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  BoxGeometry,
} from 'three';
export function stage(canvas) {
  const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = NeutralToneMapping;
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  const scene = new Scene(),
    camera = new PerspectiveCamera(32, 1, 0.5, 260);
  scene.fog = new Fog('#2f6bff', 70, 210);
  const sky = new Mesh(
    new SphereGeometry(230, 24, 16),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      vertexShader:
        'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec3 d; void main(){ float y=normalize(d).y; vec3 a=vec3(.020,.100,.80), b=vec3(.022,.125,.95), c=vec3(.012,.075,.72); vec3 k=mix(b,c,smoothstep(.0,.6,y)); k=mix(k,a,smoothstep(0.,-.5,y)); gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}',
    }),
  );
  sky.frustumCulled = false;
  sky.onBeforeRender = (_, __, c) => {
    sky.position.copy(c.position);
    sky.updateMatrixWorld();
    sky.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, sky.matrixWorld);
  };
  scene.add(sky);
  const floor = new Mesh(
    new PlaneGeometry(400, 400),
    new ShadowMaterial({ color: '#04156e', opacity: 0.55, fog: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  {
    // a softbox room, only for the environment light
    const env = new Scene(),
      wall = new Mesh(
        new BoxGeometry(20, 20, 20),
        new MeshBasicMaterial({ color: new Color(0.62, 0.66, 0.86), side: BackSide }),
      );
    env.add(wall);
    const box = (x, y, z, w, h, i) => {
      const m = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({ color: new Color(i, i * 0.98, i * 0.94), side: 2 }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    box(-3, 9, 4, 13, 10, 3.6);
    box(9, 3, 3, 6, 9, 1.6);
    box(-9, 2, 2, 5, 9, 1.4);
    const pm = new PMREMGenerator(r);
    scene.environment = pm.fromScene(env, 0.05).texture;
    scene.environmentIntensity = 0.8;
    pm.dispose();
  }
  scene.add(new HemisphereLight('#ffffff', '#a9b8f0', 0.9));
  const sun = new DirectionalLight('#fff3e0', 2.9),
    dir = new Vector3(-0.46, 0.78, 0.55).normalize();
  sun.castShadow = true;
  scene.add(sun, sun.target);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 2.4;
  const c = new Vector3();
  return {
    r,
    scene,
    camera,
    sun,
    shadow(x, y, z, half) {
      const s = sun.shadow.camera;
      s.left = s.bottom = -half;
      s.right = s.top = half;
      s.near = 1;
      s.far = 260;
      s.updateProjectionMatrix();
      c.set(x, y, z);
      sun.target.position.copy(c);
      sun.position.copy(c).addScaledVector(dir, 120);
      sun.target.updateMatrixWorld();
      sun.updateMatrixWorld();
    },
  };
}
