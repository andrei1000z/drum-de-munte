// Reflexii: imaginea împrejurimilor văzută din câteva puncte, făcută o singură dată la pornire.
// Lacul are una mare, care ține minte și distanța până la fiecare lucru, deci munții și copacii se oglindesc la locul lor.
// Mașinile au câte una pe fiecare bucată de drum, amestecate din mers: peisajul alunecă pe caroserie.
import * as T from 'three';
const F = [
  [1, 0, 0, 0, 1, 0],
  [-1, 0, 0, 0, 1, 0],
  [0, 1, 0, 0, 0, -1],
  [0, -1, 0, 0, 0, 1],
  [0, 0, 1, 0, 1, 0],
  [0, 0, -1, 0, 1, 0],
];
export function makeProbes(ren, scene, prep) {
  const cam = new T.PerspectiveCamera(-90, 1, 0.25, 9000),
    oc = new T.OrthographicCamera(),
    sc = new T.Scene(),
    d = new T.Vector3(),
    pm = new T.PMREMGenerator(ren);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const m = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { t: { value: null }, z: { value: null }, ip: { value: cam.projectionMatrixInverse } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:
      'uniform sampler2D t;uniform highp sampler2D z;uniform mat4 ip;varying vec2 u;void main(){vec4 v=ip*vec4(u*2.-1.,texture2D(z,u).r*2.-1.,1.);gl_FragColor=vec4(min(max(texture2D(t,u).rgb,vec3(0.)),vec3(30.)),min(length(v.xyz/v.w),9000.));}',
  });
  const q = new T.Mesh(g, m);
  q.frustumCulled = false;
  sc.add(q);
  const src = {},
    out = {};
  // un cub: 6 imagini desenate la dimensiune dublă și micșorate, ca marginile să fie netede
  const cube = (pos, n, ss, keep) => {
    const f = pasi(pos, n, ss, keep);
    let r;
    while (!(r = f()));
    return r;
  };
  // același lucru, dar câte o imagine la fiecare apel, ca să se poată face în timpul jocului
  const pasi = (pos, n, ss, keep) => {
    let i = 0;
    const N = n * ss,
      a = (src[N] ??= (() => {
        const r = new T.WebGLRenderTarget(N, N, { type: T.HalfFloatType });
        r.depthTexture = new T.DepthTexture(N, N, T.UnsignedIntType);
        return r;
      })());
    const c =
      (!keep && out[n]) ||
      new T.WebGLCubeRenderTarget(n, {
        type: T.HalfFloatType,
        generateMipmaps: keep,
        minFilter: keep ? T.LinearMipmapLinearFilter : T.LinearFilter,
        depthBuffer: false,
      });
    if (!keep) out[n] = c;
    m.uniforms.t.value = a.texture;
    m.uniforms.z.value = a.depthTexture;
    return () => {
      const f = F[i];
      d.set(f[0], f[1], f[2]);
      cam.position.copy(pos);
      cam.up.set(f[3], f[4], f[5]);
      cam.lookAt(pos.x + f[0], pos.y + f[1], pos.z + f[2]);
      cam.updateMatrixWorld();
      prep(pos, d);
      ren.setRenderTarget(a);
      ren.render(scene, cam);
      c.texture.generateMipmaps = keep && i == 5;
      ren.setRenderTarget(c, i);
      ren.render(sc, oc);
      ren.setRenderTarget(null);
      return ++i > 5 ? c : null;
    };
  };
  return {
    cube,
    pasi: (pos, n) => {
      const f = pasi(pos, n, 2, false);
      return () => {
        const c = f();
        return c && pm.fromCubemap(c.texture).texture;
      };
    },
    env: (pos, n) => pm.fromCubemap(cube(pos, n, 2, false).texture).texture,
    end() {
      for (const k in src) {
        src[k].depthTexture.dispose();
        src[k].dispose();
      }
      for (const k in out) out[k].dispose();
      pm.dispose();
    },
  };
}
// lumina cerului, la aceeași dimensiune, pentru cât timp nu există încă altceva
export function skyEnv(ren, skyScene, n) {
  const rt = new T.WebGLCubeRenderTarget(n, { type: T.HalfFloatType }),
    c = new T.CubeCamera(0.1, 50, rt),
    pm = new T.PMREMGenerator(ren);
  c.update(ren, skyScene);
  const t = pm.fromCubemap(rt.texture).texture;
  rt.dispose();
  pm.dispose();
  return t;
}
// partea de shader a caroseriei: două imagini vecine, corectate după locul mașinii pe drum
export const EN = { def: null, list: [], n: 0 };
const I = T.ShaderChunk;
export const envGLSL = () =>
  I.envmap_physical_pars_fragment
    .replace(
      'vec3 getIBLRadiance',
      `uniform sampler2D eA,eB;uniform float eK;uniform vec4 eP,eQ;
 // drumul ca un culoar: pereții la 24 m în lateral, capătul la 150 m
 vec3 cor(vec3 R,vec4 p){vec2 t=vec2(cos(p.w),sin(p.w));vec3 o=p.xyz;float l=-R.x*t.y+R.z*t.x,ol=-o.x*t.y+o.z*t.x,b=dot(o,R),s=-b+sqrt(max(b*b-dot(o,o)+22500.,0.));s=min(s,(24.-sign(l)*ol)/max(abs(l),.02));return normalize(o+R*s);}
 vec3 getIBLRadiance`,
    )
    .replace(
      'textureCubeUV( envMap, reflectVec, roughness )',
      '(eK<.001?textureCubeUV(eA,cor(reflectVec.xyz,eP),roughness):mix(textureCubeUV(eA,cor(reflectVec.xyz,eP),roughness),textureCubeUV(eB,cor(reflectVec.xyz,eQ),roughness),eK))',
    );
export const envU = () => ({
  eA: { value: EN.def },
  eB: { value: EN.def },
  eK: { value: 0 },
  eP: { value: new T.Vector4() },
  eQ: { value: new T.Vector4() },
});
// alege cele două imagini potrivite pentru locul mașinii; i = poziția pe drum, l = indicele de drum rapid (sau -1)
export function envAt(U, p, k) {
  if (!EN.n) return;
  const a = EN.list[k.a],
    b = EN.list[k.b];
  U.eA.value = a.t;
  U.eB.value = b.t;
  U.eK.value = k.k;
  const s = (e, q) => {
    let x = p.x - q.p.x,
      z = p.z - q.p.z;
    const c = Math.cos(q.a),
      n = Math.sin(q.a);
    let f = x * c + z * n,
      l = -x * n + z * c;
    f = Math.max(-110, Math.min(110, f));
    l = Math.max(-14, Math.min(14, l));
    e.value.set(f * c - l * n, Math.max(-3, Math.min(3, p.y - q.p.y)), f * n + l * c, q.a);
  };
  s(U.eP, a);
  s(U.eQ, b);
}
