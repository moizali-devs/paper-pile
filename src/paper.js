// 8,204 sheets in one draw call. Every pose is a function of two scroll clocks, uLift and uF.
// A tiny 92 x 90 pass works out one pose per sheet (position, rotation); the sheet's own vertices only look it up,
// so the expensive maths runs 8,204 times a frame instead of once per vertex per pass.
import {
  DataTexture,
  FloatType,
  GLSL3,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  WebGLRenderTarget,
  BufferAttribute,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  DoubleSide,
  Vector3,
} from 'three';
import { BAYS, COUNT, TYPES, bayOf, mulberry } from './spec.js';
import { FLOW, lanes, slot } from './layout.js';
import { TILES } from './atlas.js';
export const STOCK = {
  white: '#fffaf0',
  pink: '#ff7fb4',
  yellow: '#ffcb14',
  sky: '#6fd0ff',
  mint: '#3fdca4',
  lilac: '#b39bff',
  orange: '#ff8f2a',
};
export function sheet(nx = 4, ny = 2) {
  // front, back, rim; front comes first so shadows can draw only that
  const P = [],
    N = [],
    U = [],
    I = [];
  for (const s of [1, -1]) {
    const o = P.length / 3;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        P.push(i / nx - 0.5, j / ny - 0.5, s * 0.5);
        N.push(0, 0, s);
        U.push(s > 0 ? i / nx : 1 - i / nx, j / ny);
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = o + j * (nx + 1) + i,
          b = a + 1,
          c = a + nx + 1,
          d = c + 1;
        s > 0 ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d);
      }
  }
  const ring = [];
  for (let i = 0; i < nx; i++) ring.push([i / nx, 0, 0, -1]);
  for (let j = 0; j < ny; j++) ring.push([1, j / ny, 1, 0]);
  for (let i = nx; i > 0; i--) ring.push([i / nx, 1, 0, 1]);
  for (let j = ny; j > 0; j--) ring.push([0, j / ny, -1, 0]);
  ring.forEach((r, k) => {
    const q = ring[(k + 1) % ring.length],
      o = P.length / 3;
    for (const [v, z] of [
      [r, -0.5],
      [q, -0.5],
      [q, 0.5],
      [r, 0.5],
    ]) {
      P.push(v[0] - 0.5, v[1] - 0.5, z);
      N.push(r[2], r[3], 0);
      U.push(v[0], v[1]);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return { P, N, U, I, front: nx * ny * 6 };
}
const TW = 92,
  TH = 90;
const QROT = /* glsl */ `vec3 qr(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }\n`;
const POSE = /* glsl */ `
vec3 aP, aHov, aSlot; vec4 aQ, aLane;
uniform float uLift, uF, uTime, uBubble; uniform vec3 uCam, uDir; uniform vec3 uS[4]; uniform vec4 uRing;
vec4 qm(vec4 a, vec4 b){ return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz), a.w*b.w-dot(a.xyz,b.xyz)); }
vec4 ql(vec4 a, vec4 b, float t){ return normalize(mix(a, dot(a,b)<0.?-b:b, t)); }
float s5(float t){ t=clamp(t,0.,1.); return t*t*t*(t*(t*6.-15.)+10.); }
vec3 spine(float t){ float u=1.-t; return u*u*u*uS[0]+3.*u*u*t*uS[1]+3.*u*t*t*uS[2]+t*t*t*uS[3]; }
vec3 dspine(float t){ float u=1.-t; return 3.*u*u*(uS[1]-uS[0])+6.*u*t*(uS[2]-uS[1])+3.*t*t*(uS[3]-uS[2]); }
vec3 herm(vec3 a, vec3 va, vec3 b, vec3 vb, float t){ float t2=t*t,t3=t2*t; return (2.*t3-3.*t2+1.)*a+(t3-2.*t2+t)*va+(-2.*t3+3.*t2)*b+(t3-t2)*vb; }
void lanePose(float t, out vec3 p, out vec4 q){
  vec3 T=normalize(dspine(t)); float yaw=atan(-T.x,-T.z), pit=asin(clamp(T.y,-1.,1.)), th=aLane.x;
  vec4 fr=qm(vec4(0.,sin(yaw*.5),0.,cos(yaw*.5)), vec4(sin(pit*.5),0.,0.,cos(pit*.5)));
  float wave=sin(t*8.+th*2.6)*.55, rl=th+1.5707963+sin(t*6.+th*3.)*.10;
  vec2 dir=vec2(cos(th),sin(th)); vec2 tan2=vec2(-dir.y,dir.x);
  vec2 off=dir*(uRing.xy+wave)+tan2*aLane.y; float bow=aLane.y*aLane.y*.035; off-=dir*bow;
  p=spine(t)+qr(fr,vec3(off,0.));
  float f=-1.5707963+.075+sin(uTime*1.3+aLane.w*40.)*.035;
  q=qm(fr,qm(vec4(0.,0.,sin(rl*.5),cos(rl*.5)), vec4(sin(f*.5),0.,0.,cos(f*.5))));
}
void cardPose(out vec3 p, out vec4 q, out float air, out float filed){
  float sd=aLane.w, l=s5(uLift*1.75-aHov.y*.0-(1.-clamp(aP.y/10.,0.,1.))*.45-sd*.3);
  float t=uF-aLane.z, J=uRing.z, K=uRing.w;
  air=l; filed=s5((t-1.)/K);
  vec3 h=mix(aP,aHov+vec3(0.,13.,5.)*s5(uF/1.5),l); float sw=l*(1.-l)*4.; h.xz+=vec2(cos(sd*40.),sin(sd*40.))*sw*1.4;
  float idle=l*(1.-s5((t+J)/J)); h+=idle*vec3(sin(uTime*.5+sd*50.),sin(uTime*.7+sd*90.),cos(uTime*.4+sd*70.))*.16;
  vec3 ax=normalize(vec3(sin(sd*71.),cos(sd*37.),sin(sd*113.)+.2));
  float an=l*(1.2+fract(sd*17.)*3.2)*(fract(sd*7.)<.5?-1.:1.)+idle*sin(uTime*.35+sd*60.)*.22;
  vec4 qh=qm(vec4(ax*sin(an*.5),cos(an*.5)),aQ);
  if(t<=-J){ p=h; q=qh; return; }
  vec3 lp; vec4 lq; float s=clamp(t,0.,1.); lanePose(s,lp,lq);
  if(t<0.){ float u=(t+J)/J; p=herm(h,vec3(0.),lp,dspine(0.)*J,u); q=ql(qh,lq,s5(u)); return; }
  if(t<=1.){ p=lp; q=lq; return; }
  float u=min((t-1.)/K,1.); p=herm(lp,dspine(1.)*K,aSlot,vec3(0.),u);
  float le=.115; vec4 qs=vec4(sin(le*.5),0.,sin((sd-.5)*.018),1.); q=ql(lq,normalize(qs),s5(u*1.08));
}
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy); vec4 d0=texelFetch(tA,t,0), d1=texelFetch(tB,t,0), d2=texelFetch(tC,t,0); aQ=texelFetch(tD,t,0); aLane=texelFetch(tE,t,0);
  aP=d0.xyz; aHov=d1.xyz; aSlot=d2.xyz;
  vec3 c; vec4 q; float air, filed; cardPose(c,q,air,filed);
  // nothing may hit the lens: sheets part around the view axis
  vec3 rel=c-uCam; float ahead=dot(rel,uDir); vec3 side=rel-uDir*ahead; float sl=length(side), want=uBubble*(1.-smoothstep(4.,17.,ahead))*smoothstep(-9.,-2.,ahead);
  if(want>0.) c+=side/max(sl,.001)*(sqrt(sl*sl+want*want)-sl);
  o0=vec4(c,air); o1=q; o2=vec4(filed);
}`;
const HEAD =
  QROT +
  /* glsl */ `
uniform highp sampler2D tPos, tRot, tFil; attribute vec4 aAO0, aAO1, aLane, aDim;
void cardVertex(vec3 lp, vec3 ln, out vec3 P, out vec3 Nn, out float air, out float filed){
  ivec2 tx=ivec2(gl_InstanceID%92, gl_InstanceID/92); vec4 pa=texelFetch(tPos,tx,0); vec4 q=texelFetch(tRot,tx,0); vec3 c=pa.xyz; air=pa.w; filed=texelFetch(tFil,tx,0).x;
  float sd=aLane.w, cu=(fract(sd*29.)-.35)*.34*(1.-filed*.8), cv=(fract(sd*53.)-.5)*.16*(1.-filed);
  vec3 v=vec3(lp.xy*aDim.xy, lp.z*.026); float dx=2.*cu*v.x+cv*v.y, dy=cv*v.x; v.z+=cu*(v.x*v.x-.08)+cv*v.x*v.y;
  vec3 n=abs(ln.z)>.5?normalize(vec3(-dx,-dy,1.))*ln.z:ln;
  P=c+qr(q,v); Nn=qr(q,n);
}`;
export function paper(V, heap, map) {
  const g = new InstancedBufferGeometry(),
    S = sheet(),
    n = COUNT;
  g.setAttribute('position', new BufferAttribute(new Float32Array(S.P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(S.N), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(S.U), 2));
  g.setIndex(S.I);
  const pose = new Int16Array(heap, 0, n * 7),
    ao = new Uint8Array(heap, n * 14, n * 8),
    rnd = mulberry(11),
    L = lanes(V);
  const P = new Float32Array(n * 3),
    Q = new Float32Array(n * 4),
    H = new Float32Array(n * 3),
    SL = new Float32Array(n * 3),
    D = new Float32Array(n * 4),
    C = new Float32Array(n * 3),
    A0 = new Uint8Array(n * 4),
    A1 = new Uint8Array(n * 4),
    col = new Color();
  for (let i = 1; i < n; i++)
    if (pose[i * 7 + 1] < -500) {
      pose.copyWithin(i * 7, i * 7 - 7, i * 7);
      pose[i * 7 + 1] += 60;
    } // a sheet that fell off the set
  for (let i = 0; i < n; i++) {
    const b = BAYS[bayOf(i)],
      T = TYPES[b.t],
      px = pose[i * 7] / 1000,
      py = pose[i * 7 + 1] / 1000,
      pz = pose[i * 7 + 2] / 1000,
      r = rnd(),
      hv = V.hover;
    P.set([px, py, pz], i * 3);
    for (let k = 0; k < 4; k++) {
      Q[i * 4 + k] = pose[i * 7 + 3 + k] / 32767;
      A0[i * 4 + k] = ao[i * 8 + k];
      A1[i * 4 + k] = ao[i * 8 + 4 + k];
    }
    H.set(
      [
        px * hv.sx + (rnd() - 0.5) * 3,
        hv.y + r * hv.h + py * 0.35 + Math.max(0, pz) * 0.32,
        pz * hv.sz + (rnd() - 0.5) * 3,
      ],
      i * 3,
    );
    SL.set(slot(V, i), i * 3);
    const set = TILES[T.name];
    D.set([T.w, T.h, set[Math.floor(rnd() * set.length)], b.t === 1 ? TILES.envBack : TILES.blank], i * 4);
    col.set(STOCK[b.c]).offsetHSL((rnd() - 0.5) * 0.012, 0, (rnd() - 0.5) * 0.03);
    C.set([col.r, col.g, col.b], i * 3);
  }
  const inst = (k, a, s, nrm) => g.setAttribute(k, new InstancedBufferAttribute(a, s, nrm));
  inst('aDim', D, 4);
  inst('aLane', L.data, 4);
  inst('aCol', C, 3);
  inst('aAO0', A0, 4, true);
  inst('aAO1', A1, 4, true);
  g.instanceCount = n;
  const uniforms = {
    uLift: { value: 0 },
    uF: { value: 0 },
    uTime: { value: 0 },
    uBubble: { value: 0 },
    uCam: { value: new Vector3() },
    uDir: { value: new Vector3() },
    uS: { value: V.spine.map((p) => new Vector3(...p)) },
    uRing: { value: { x: V.ring[0], y: V.ring[1], z: FLOW.join, w: FLOW.fan } },
    uPrint: { value: map },
  };
  const tex = (a, s) => {
    const d = new Float32Array(TW * TH * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) d[i * 4 + k] = a[i * s + k];
    const t = new DataTexture(d, TW, TH, RGBAFormat, FloatType);
    t.needsUpdate = true;
    return t;
  };
  const rt = new WebGLRenderTarget(TW, TH, {
    count: 3,
    type: FloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });
  const quad = new Mesh(
    new PlaneGeometry(2, 2),
    new RawShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...uniforms,
        tA: { value: tex(P, 3) },
        tB: { value: tex(H, 3) },
        tC: { value: tex(SL, 3) },
        tD: { value: tex(Q, 4) },
        tE: { value: tex(L.data, 4) },
      },
      vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:
        'precision highp float; precision highp int; uniform highp sampler2D tA, tB, tC, tD, tE; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;\n' +
        QROT +
        POSE,
    }),
  );
  quad.frustumCulled = false;
  const qs = new Scene(),
    qc = new OrthographicCamera();
  qs.add(quad);
  const solve = (r) => {
    const old = r.getRenderTarget();
    r.setRenderTarget(rt);
    r.render(qs, qc);
    r.setRenderTarget(old);
  };
  uniforms.tPos = { value: rt.textures[0] };
  uniforms.tRot = { value: rt.textures[1] };
  uniforms.tFil = { value: rt.textures[2] };
  const mat = new MeshStandardMaterial({ roughness: 0.82 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\n' +
          HEAD +
          '\nattribute vec3 aCol; varying vec3 vCol; varying vec2 vT; varying float vAO, vRim, vFiled, vY; flat varying float vTile;',
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 cP, cN; float air, filed; cardVertex(position, normal, cP, cN, air, filed); vec3 objectNormal=cN;
        vec2 q2=clamp((position.xy+.5-.1)/.8,0.,1.); vec4 ac=normal.z<-.5?aAO1:aAO0; float ha=mix(mix(ac.x,ac.y,q2.x),mix(ac.z,ac.w,q2.x),q2.y);
        vAO=mix(ha,1.,smoothstep(0.,.55,air)); vFiled=filed; vY=position.y+.5; vCol=aCol; vRim=abs(normal.z)<.5?1.:0.; vT=uv; vTile=normal.z<0.?aDim.w:aDim.z;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed=cP;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uPrint; varying vec3 vCol; varying vec2 vT; varying float vAO, vRim, vFiled, vY; flat varying float vTile;',
      )
      .replace(
        '#include <map_fragment>',
        `vec2 tuv=(vec2(mod(vTile,4.),3.-floor(vTile/4.))+vT)*.25; vec4 ink=textureGrad(uPrint,tuv,dFdx(vT)*.25,dFdy(vT)*.25); ink*=1.-vRim;
        vec3 paperC=vCol*(1.-ink.a)+ink.rgb;
        float wallAO=mix(.34,1.,smoothstep(.30,.86,vY)); float occ=vAO*mix(1.,wallAO,vFiled);
        diffuseColor.rgb=paperC*mix(vec3(.20,.18,.30),vec3(1.),pow(occ,.85));`,
      );
  };
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + HEAD)
      .replace(
        '#include <begin_vertex>',
        'vec3 cP, cN; float air, filed; cardVertex(vec3(position.xy,0.), vec3(0.,0.,1.), cP, cN, air, filed); vec3 transformed=cP;',
      );
  };
  const mesh = new Mesh(g, mat);
  mesh.customDepthMaterial = depth;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.onBeforeShadow = () => g.setDrawRange(0, S.front);
  mesh.onAfterShadow = () => g.setDrawRange(0, Infinity);
  return { mesh, uniforms, flow: L, solve };
}
