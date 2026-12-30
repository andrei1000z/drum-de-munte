// Cer, apă, brazi, stânci, iarbă
import * as T from 'three';
import { skyLight, cheap } from './umbre.js';
import { SEARA, VREME } from './terrain.js';
import { EN, skyEnv } from './sonde.js';
import { FR } from './post.js';
import { lerp, rnd, noise, WATER, S, HALF, W, GA, GB, cellAt, SUN, gridH } from './terrain.js';
const canvas = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
// cer de seară: ultima lumină portocalie la apus, stele, Calea Lactee, lună plină cu mări și halou, nori cu margine argintie
const NOPT = `vec3 c=mix(vec3(.060,.088,.150),vec3(.009,.015,.040),pow(y,.40));float az=clamp(dot(normalize(v.xz+1e-5),-normalize(sun.xz))*.5+.5,1e-4,1.);c+=vec3(.52,.20,.075)*pow(az,5.)*exp(-y*8.5)+vec3(.16,.07,.12)*pow(az,2.5)*exp(-y*3.6);
  float dm=dot(v,sun);c+=vec3(.10,.13,.19)*pow(mu,14.)*.36+vec3(.30,.36,.46)*pow(mu,400.)*.22;
  {float mw=exp(-16.*dot(v,normalize(vec3(.5,.35,.8)))*dot(v,normalize(vec3(.5,.35,.8))))*(.35+.9*fb(v*5.))*smoothstep(.05,.4,v.y);c+=vec3(.030,.034,.052)*mw;
   for(int i=0;i<2;i++){vec3 q=v*(i==0?170.:330.),g=floor(q);float r=h(g+7.7);if(r>(i==0?.988:.980)-mw*.02){vec3 e=g+.5+(vec3(h(g+1.),h(g+2.),h(g+3.))-.5)*.6-q;c+=mix(vec3(1.,.82,.62),vec3(.70,.84,1.),h(g+4.))*exp(-dot(e,e)*(i==0?30.:20.))*(i==0?.75:.30)*smoothstep(.02,.22,v.y);}}}
  if(dm>.9990){vec3 t=normalize(cross(vec3(0.,1.,0.),sun)),u=cross(sun,t);vec2 q=vec2(dot(v,t),dot(v,u))/.0300;float r=length(q),e=1.-smoothstep(.93,1.,r),z=sqrt(max(0.,1.-r*r));vec3 b=vec3(q,z);float s=smoothstep(.36,.66,fb(b*1.7+4.)),k=fb(b*7.);c=mix(c,vec3(1.15,1.12,1.02)*(.6+.4*z)*(1.-s*.60)*(.82+.36*k),e);}
  if(v.y>.015){vec2 q=v.xz/(v.y+.12);vec3 p=vec3(q*1.15,2.);float f=fb(p+fb(p*1.3)*.7),k=smoothstep(.56,.80,f)*smoothstep(.015,.16,v.y);float l=fb(p+vec3(sun.xz*.16,0.)+fb(p*1.3)*.7);float sh=clamp(.5+(f-l)*3.2,.1,1.2);
   c=mix(c,mix(vec3(.014,.019,.032),vec3(.085,.105,.150),sh)*(1.+pow(mu,10.)*3.)+vec3(.24,.085,.035)*pow(az,5.)*exp(-y*6.),k*.88);}
`;
export function buildSky(ren, scene, low) {
  const mat = new T.ShaderMaterial({
    side: 1,
    depthWrite: false,
    uniforms: { sun: { value: SUN } },
    vertexShader:
      'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;
 float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.13+vec3(3.1,1.7,5.3);a*=.5;}return s;}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.),mu=max(dot(v,sun),0.);
${
  SEARA
    ? NOPT
    : `  vec3 c=mix(vec3(.62,.72,.82),vec3(.10,.24,.56),pow(y,.42));c+=vec3(1.,.72,.42)*(pow(mu,6.)*.16+pow(mu,60.)*.35);
  if(v.y>.015){vec2 q=v.xz/(v.y+.12);vec3 p=vec3(q*1.15,2.);float f=fb(p+fb(p*1.3)*.7),k=smoothstep(.5,.74,f)*smoothstep(.015,.16,v.y);
   float l=fb(p+vec3(sun.xz*.16,0.)+fb(p*1.3)*.7);float sh=clamp(.62+(f-l)*3.2,.25,1.15);c=mix(c,mix(vec3(.5,.56,.66),vec3(1.25,1.2,1.12),sh)*(1.+pow(mu,8.)*.7),k*.93);}
  c+=vec3(22.,18.,13.)*smoothstep(.99955,.9998,dot(v,sun));
`
}  if(v.y<0.)c=mix(c,${SEARA ? 'vec3(.010,.013,.018)' : 'vec3(.13,.14,.1)'},smoothstep(0.,-.12,v.y));gl_FragColor=vec4(c,1.);}`,
  });
  const s = new T.Scene();
  s.add(new T.Mesh(new T.SphereGeometry(10, 32, 24), mat));
  const rt = new T.WebGLCubeRenderTarget(low ? 512 : 1024, { type: T.HalfFloatType }),
    cc = new T.CubeCamera(0.1, 50, rt);
  cc.update(ren, s); // cerul se desenează ultimul, doar unde nu e acoperit de altceva
  {
    const m = new T.Mesh(
      new T.BoxGeometry(2, 2, 2),
      new T.ShaderMaterial({
        side: 1,
        depthWrite: false,
        uniforms: { c: { value: rt.texture }, fr: FR, r: VREME.r, f: VREME.f },
        vertexShader:
          'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
        fragmentShader: `uniform samplerCube c;uniform float fr,r,f;varying vec3 d;void main(){vec3 k=textureCube(c,d).rgb;float y=clamp(normalize(d).y,0.,1.);k=mix(k,${SEARA ? 'vec3(.030,.037,.052)' : 'vec3(.42,.46,.51)'}*(1.25-.6*sqrt(y)),r*.93)+vec3(.55,.62,.85)*f*(.35+.65*y);gl_FragColor=vec4(k*(1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715))))-.5)*.03),1.);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    m.matrixAutoUpdate = false;
    scene.add(m);
  }

  const pm = new T.PMREMGenerator(ren);
  scene.environment = pm.fromScene(s, 0, 0.1, 50).texture;
  EN.def = skyEnv(ren, s, 128);
  skyLight(ren, s);
  scene.fog = new T.FogExp2(SEARA ? 0x26344a : 0xa9bccd, SEARA ? 0.0003 : 0.00034);
}
export function buildWater(scene, det) {
  const u = {
      tm: { value: 0 },
      det: { value: det },
      ht: { value: null },
      rf: { value: null },
      rp: { value: new T.Vector3() },
      rk: { value: 0 },
    },
    m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, transparent: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader =
      'varying vec2 wp;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xz;',
      );
    s.fragmentShader =
      'uniform sampler2D det,ht;uniform samplerCube rf;uniform vec3 rp;uniform float tm,rk;varying vec2 wp;float dep,wnd;\n' +
      s.fragmentShader
        // adâncimea vine din harta de înălțimi: la mal apa e limpede și se vede fundul, în larg e închisă la culoare
        .replace(
          '#include <color_fragment>',
          `dep=max(${WATER.toFixed(2)}-texture2D(ht,(wp+${HALF}.)/${S}./${W}.+.5/${W}.).r,0.);wnd=smoothstep(.42,.72,texture2D(det,wp*.0019+tm*.0006).a*.65+texture2D(det,wp*.0063-tm*.0009).r*.35);
  diffuseColor=vec4(mix(vec3(.040,.072,.050),vec3(.005,.021,.027),smoothstep(0.,5.,dep)),mix(.10,.985,1.-exp(-dep*.62)));`,
        )
        // valuri: pale de vânt care încrețesc apa pe alocuri, în rest aproape oglindă
        .replace(
          '#include <normal_fragment_maps>',
          `float vd=length(vViewPosition);vec4 a=texture2D(det,wp*.045+tm*.006),b=texture2D(det,wp.yx*.11-tm*.011),c0=texture2D(det,wp*.31+vec2(tm*.03,-tm*.021));vec2 wv=(vec2(a.r+b.a,a.a+b.r)-1.)*mix(.030,.105,wnd)/(1.+vd*.004)+(c0.ra-.5)*mix(.02,.12,wnd)*smoothstep(45.,8.,vd);
  float lap=smoothstep(.17,.03,dep+(a.r-.5)*.10+sin(tm*.9+b.r*9.)*.025);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.45,.44),lap*.34*smoothstep(.35,.7,b.b));diffuseColor.a=max(diffuseColor.a,lap*.30);
  vec3 wn=normalize(vec3(wv.x,1.,wv.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`,
        )
        // oglindire: raza e urmărită prin imaginea făcută din mijlocul lacului, cu distanța până la fiecare lucru
        .replace(
          '#include <lights_fragment_maps>',
          `iblIrradiance+=getIBLIrradiance(geometryNormal);if(rk<.5)radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);else{vec3 R=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);R.y=abs(R.y)+.004;R=normalize(R);vec3 o=vec3(wp.x,${WATER.toFixed(2)},wp.y)-rp,q=R;float oo=dot(o,o),bb=dot(o,R);
  for(int i=0;i<4;i++){float D=textureLod(rf,q,1.).a;q=o+R*(sqrt(max(bb*bb-oo+D*D,0.))-bb);}radiance+=textureLod(rf,q,.2+wnd*1.7+min(1.2,vd*.0016)).rgb;}`,
        )
        .replace(
          '#include <opaque_fragment>',
          `float fr=.02+.98*pow(1.-clamp(dot(geometryViewDir,normal),0.,1.),5.),A=1.-(1.-diffuseColor.a)*(1.-fr);gl_FragColor=vec4((totalSpecular+totalDiffuse*diffuseColor.a*(1.-fr))/max(A,.02),A);`,
        );
  };
  const w = new T.Mesh(new T.CircleGeometry(420, 64).rotateX(-Math.PI / 2), m);
  w.position.set(-40, WATER, 30);
  w.receiveShadow = true;
  scene.add(w);
  const f = (t) => (u.tm.value = t);
  f.vis = (b) => (w.visible = b);
  f.field = (t) => (u.ht.value = t);
  f.probe = (t, p) => {
    u.rf.value = t;
    u.rp.value.copy(p);
    u.rk.value = 1;
  };
  return f;
}

export function buildRocks(scene, hash, det, tx) {
  const g = new T.IcosahedronGeometry(1, matchMedia('(pointer:coarse)').matches ? 2 : 3),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k =
        0.82 +
        0.35 * noise(x * 1.4 + 5, y * 1.4 + z * 1.7) +
        0.14 * noise(x * 4 + z * 3, y * 4 + 9) -
        0.12 * Math.abs(noise(x * 2.6 + z * 2, y * 3 + 3));
    p.setXYZ(i, x * k, y * k * 0.78, z * k);
  }
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  m.onBeforeCompile = (s) => {
    s.uniforms.det = { value: tx.rock };
    s.vertexShader =
      'varying vec3 rp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrp=position;');
    s.fragmentShader =
      'uniform sampler2D det;varying vec3 rp;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nvec3 bw=pow(abs(normalize(rp)),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 q=texture2D(det,rp.zy*.45).rgb*bw.x+texture2D(det,rp.xz*.45).rgb*bw.y+texture2D(det,rp.xy*.45).rgb*bw.z;diffuseColor.rgb=q*1.1*(.45+.55*smoothstep(-.5,.3,rp.y));',
      );
  };
  const cs = {},
    add = (n, x0, x1, z0, z1) => {
      for (let i = 0, c = 0; i < n * 8 && c < n; i++) {
        const x = lerp(x0, x1, rnd()),
          z = lerp(z0, z1, rnd()),
          h = gridH(x, z);
        if (cellAt(x, z, 'RD') < 9 || h < WATER - 1 || (h > 14 && rnd() < 0.55)) continue;
        c++;
        const s = 0.35 + Math.pow(rnd(), 4) * 3;
        (cs[Math.floor(x / 160) + ',' + Math.floor(z / 160)] ??= []).push([x, h, z, s]);
      }
    };
  add(650, -750, 750, -750, 750);
  add(420, 700, 5400, -130, 150);
  const g1 = new T.IcosahedronGeometry(1, 1);
  {
    const p = g1.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k =
          0.82 +
          0.35 * noise(x * 1.4 + 5, y * 1.4 + z * 1.7) +
          0.14 * noise(x * 4 + z * 3, y * 4 + 9) -
          0.12 * Math.abs(noise(x * 2.6 + z * 2, y * 3 + 3));
      p.setXYZ(i, x * k, y * k * 0.78, z * k);
    }
    g1.computeVertexNormals();
  }
  const list = [],
    o = new T.Object3D();
  for (const key in cs) {
    const [ci, cj] = key.split(',').map(Number),
      L = cs[key],
      ms = [g, g1].map((q) => {
        const im = new T.InstancedMesh(q, m, L.length);
        im.castShadow = q === g;
        im.receiveShadow = true;
        im.matrixAutoUpdate = false;
        scene.add(im);
        return im;
      });
    L.forEach(([x, h, z, s], i) => {
      o.position.set(x, h + s * 0.1, z);
      o.rotation.set(0, rnd() * 6, 0);
      o.scale.set(s * (0.9 + rnd() * 0.3), s, s * (0.9 + rnd() * 0.3));
      o.updateMatrix();
      for (const im of ms) im.setMatrixAt(i, o.matrix);
      if (s > 0.6) hash.add({ x, z, y: h - 1, r: s * 0.82, s: s * 0.09 });
    });
    for (const im of ms) im.computeBoundingSphere();
    list.push({ x: (ci + 0.5) * 160, z: (cj + 0.5) * 160, ms });
  }
  return (c) => {
    for (const l of list) {
      const d = Math.hypot(Math.max(0, Math.abs(c.x - l.x) - 80), Math.max(0, Math.abs(c.z - l.z) - 80));
      l.ms[0].visible = d < 45;
      l.ms[1].visible = d >= 45 && d < 650;
    }
  };
}
// Iarbă din fire adevărate, calculate pe placa video în jurul camerei: fiecare fir are unghi, înălțime și curbură proprie. Lângă drum, pietriș.
export function buildGrass(scene, det, tx, low, weak) {
  const f = T.DataUtils.toHalfFloat,
    mkT = ({ nx, nz, w, H, RD, SH }) => {
      const n = w * (nz + 1),
        d = new Uint16Array(n * 4);
      for (let i = 0; i < n; i++) {
        const x = i % w,
          y = (i / w) | 0,
          sl = Math.hypot(H[y * w + Math.min(nx, x + 1)] - H[i], H[Math.min(nz, y + 1) * w + x] - H[i]) / S;
        d[i * 4] = f(H[i]);
        d[i * 4 + 1] = f(RD[i]);
        d[i * 4 + 2] = f(sl);
        d[i * 4 + 3] = f(SH[i]);
      }
      const t = new T.DataTexture(d, w, nz + 1, T.RGBAFormat, T.HalfFloatType);
      t.magFilter = t.minFilter = T.LinearFilter;
      t.needsUpdate = true;
      return t;
    },
    u = {
      cp: { value: new T.Vector3() },
      tm: { value: 0 },
      ht: { value: mkT(GA) },
      hb: { value: mkT(GB) },
      det: { value: det },
      tg: { value: tx.grass },
      tr: { value: tx.rock },
    };
  const HF = `uniform vec3 cp;uniform float tm;uniform sampler2D ht,hb,det;float h1(float n){return fract(sin(n)*43758.5453);}
 vec4 fld(vec2 w){return w.x>${HALF}.?texture2D(hb,(w-vec2(${GB.x0}.,${GB.z0}.))/${S}./vec2(${GB.w}.,${GB.nz + 1}.)+.5/vec2(${GB.w}.,${GB.nz + 1}.)):texture2D(ht,(w+${HALF}.)/${S}./${W}.+.5/${W}.);}
 vec2 wrp(vec2 o,float R){vec2 w=o*R*2.;return cp.xz+mod(w-cp.xz+R,R*2.)-R;}
 // smocul cu numărul i din pătratul c; se trimit doar pătratele care se văd
 uniform highp sampler2D oT;uniform float vc[64];uniform int np;uniform float nk;
 vec4 smoc(){int c=gl_InstanceID/np;float id=vc[c];vec4 o=texelFetch(oT,ivec2(gl_InstanceID-c*np,int(id+.5)),0);o.xy=(vec2(mod(id+.5,nk)-.5,floor((id+.5)/nk))+o.xy)/nk;return o;}
`,
    gm = [];
  // o zonă: rad = raza, K = pătrate pe latură, fel = 0 iarbă, 1 pietriș, r0 = raza interioară ocupată de inelul des, lv = niveluri de detaliu [geometrie, până la ce distanță]
  const zona = (n, rad, K, fel, r0, lv, mat) => {
      const N = Math.round(n / K / K),
        o = new Float32Array(N * K * K * 4);
      for (let i = 0; i < o.length; i++) o[i] = rnd();
      const t = new T.DataTexture(o, N, K * K, T.RGBAFormat, T.FloatType);
      t.needsUpdate = true;
      const np = { value: N };
      zone.push({
        N,
        rad,
        K,
        fel,
        r0,
        sz: (rad * 2) / K,
        has: new Map(),
        np,
        lv: lv.map(([g, d]) => {
          const U = { oT: { value: t }, vc: { value: new Float32Array(64) }, np, nk: { value: K } },
            M = new T.Mesh(g, mat(U));
          g.instanceCount = 0;
          M.frustumCulled = false;
          M.receiveShadow = true;
          M.matrixAutoUpdate = false;
          scene.add(M);
          gm.push(M);
          return { g, M, v: U.vc.value, n: 0, d };
        }),
      });
    },
    zone = [];
  // ce crește într-un pătrat fix din lume: null = nimic, altfel [mijlocul înălțimii, raza]
  const ce = (x0, z0, c, fel) => {
    let lo = 1e9,
      hi = -1e9,
      ok = false,
      a = 99,
      b = -99;
    const n = Math.max(2, Math.ceil(c / S) + 1);
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const x = x0 + c * ((i * 1.2) / n - 0.1),
          z = z0 + c * ((j * 1.2) / n - 0.1),
          h = gridH(x, z),
          r = cellAt(x, z, 'RD');
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
        a = Math.min(a, r);
        b = Math.max(b, r);
        if (!fel && r > 4.6 && h > 8.7 && h < 188 && Math.hypot(gridH(x + S, z) - h, gridH(x, z + S) - h) / S < 0.86)
          ok = true;
      }
    if (fel) ok = a < 10.5 && b > 4.2;
    return ok ? [(lo + hi) / 2, Math.hypot(c * 0.71, (hi - lo) / 2) + 0.9] : null;
  };
  const fru = new T.Frustum(),
    PV = new T.Matrix4(),
    sph = new T.Sphere();
  let kq = 1,
    on = true;
  const alege = (q, p, c) => {
    const { K, rad, sz } = q,
      W2 = rad * 2;
    for (const l of q.lv) l.n = 0;
    for (let j = 0; j < K; j++)
      for (let i = 0; i < K; i++) {
        let dm = 1e9;
        const mx = Math.floor((p.x + rad - i * sz) / W2),
          mz = Math.floor((p.z + rad - j * sz) / W2);
        for (let b = 0; b < 2; b++)
          for (let a = 0; a < 2; a++) {
            const x = i * sz + (mx - a) * W2,
              z = j * sz + (mz - b) * W2;
            if (x + sz < p.x - rad || z + sz < p.z - rad) continue;
            const nx = Math.max(x - p.x, p.x - x - sz, 0),
              nz = Math.max(z - p.z, p.z - z - sz, 0);
            if (nx * nx + nz * nz > rad * rad) continue;
            if (q.r0) {
              const fx = Math.max(Math.abs(x - p.x), Math.abs(x + sz - p.x)),
                fz = Math.max(Math.abs(z - p.z), Math.abs(z + sz - p.z));
              if (fx * fx + fz * fz < (q.r0 - 5) ** 2) continue;
            }
            const k = Math.round(x / sz) * 65536 + Math.round(z / sz);
            let e = q.has.get(k);
            if (e === undefined) {
              if (q.has.size > 4000) q.has.clear();
              q.has.set(k, (e = ce(x, z, sz, q.fel)));
            }
            if (!e) continue;
            sph.center.set(x + sz / 2, e[0], z + sz / 2);
            sph.radius = e[1];
            if (fru.intersectsSphere(sph))
              dm = Math.min(
                dm,
                Math.hypot(Math.max(x - c.x, c.x - x - sz, 0), Math.max(z - c.z, c.z - z - sz, 0), c.y - e[0]),
              );
          }
        if (dm < 1e8)
          for (const l of q.lv)
            if (dm < l.d) {
              l.v[l.n++] = j * K + i;
              break;
            }
      }
    const n = (q.np.value = Math.max(1, Math.round(q.N * kq)));
    for (const l of q.lv) {
      l.g.instanceCount = l.n * n;
      l.M.visible = on && l.n > 0;
    }
  };
  // un smoc: fire (x: -1..1 lățime, y: 0..1 lungime, z: numărul firului), plus o floare
  const tuft = (bl, sg) => {
    const p = [],
      ix = [];
    for (let b = 0; b < bl; b++) {
      const s = p.length / 3;
      for (let i = 0; i < sg; i++) p.push(-1, i / sg, b, 1, i / sg, b);
      p.push(0, 1, b);
      for (let i = 0; i < sg - 1; i++) {
        const a = s + i * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const a = s + (sg - 1) * 2;
      ix.push(a, a + 1, a + 2);
    }
    const s = p.length / 3;
    p.push(-1, -1, 50, 1, -1, 50, 1, 1, 50, -1, 1, 50);
    ix.push(s, s + 1, s + 2, s, s + 2, s + 3);
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute(
      'normal',
      new T.Float32BufferAttribute(
        new Float32Array(p.length).fill(0).map((_, i) => (i % 3 == 1 ? 1 : 0)),
        3,
      ),
    );
    g.setIndex(ix);
    return g;
  };
  const blade = (R, r0, n, wd, K, lv) =>
    zona(
      n,
      R,
      K,
      0,
      r0,
      lv.map(([bl, sg, d]) => [tuft(bl, sg), d]),
      (U) => {
        const m = new T.MeshLambertMaterial({ side: 2 });
        m.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, u, U);
          s.vertexShader =
            'varying vec3 gC;varying float gT;varying vec3 gF;\n' +
            HF +
            s.vertexShader
              .replace(
                '#include <beginnormal_vertex>',
                `
  vec4 ofs=smoc();vec2 w=wrp(ofs.xy,${R}.);vec4 h=fld(w);float D=distance(w,cp.xz),pt=texture2D(det,w*.027).r,pa=texture2D(det,w*.004).a,bi=position.z,fl=step(40.,bi);
  float k=(1.-smoothstep(${R}.*.72,${R}.,D))*${r0 ? `smoothstep(${r0 - 5}.,${r0}.,D)*` : ''}smoothstep(6.1,8.4,h.y+pt*.8)*smoothstep(9.2,9.9,h.x)*(1.-smoothstep(.5,.72,h.z))*(1.-smoothstep(130.,185.,h.x));k*=smoothstep(.0,.22,k-.35*h1(ofs.w*331.7));
  gC=vec3(0.);gT=0.;gF=vec3(0.);if(k<.03){gl_Position=vec4(0.,0.,2.,1.);return;}
  float r1=h1(ofs.z*91.7+bi*7.13),r2=h1(ofs.w*57.3+bi*3.71),r3=h1(ofs.x*71.1+bi*11.9),an=r1*6.2832,tall=mix(.75,1.9,smoothstep(.35,.75,pt*.6+pa*.5))*(.7+.6*ofs.z),HH=(.13+.27*r2)*tall*k,ln=(.12+.62*r3*r3)*HH,t=clamp(position.y,0.,1.);
  bool fw=fl>.5;float isF=step(ofs.w,.10)*step(.42,pa);if(fw){t=1.;HH=(.24+.16*r2)*tall*k*isF;ln=.12*HH;}
  vec2 dr=vec2(cos(an),sin(an));vec3 P=vec3(w.x+(r2-.5)*.42,0.,w.y+(r3-.5)*.42);P.xz+=dr*ln*t*t;P.y=HH*t*(1.-.22*t*ln/max(HH,.001));
  float gu=texture2D(det,w*.011+vec2(tm*.035,tm*.021)).a-.38;vec2 wv=vec2(.8,.6)*(gu*1.25+.10*sin(tm*3.3+w.x*.9+w.y*.7+bi*1.7))*HH*t*t;P.xz+=wv;P.y-=length(wv)*.25*t;
  if(fw){vec3 cx=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])),cy=normalize(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])+vec3(0.,1.2,0.));P+=(cx*position.x+cross(normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])+vec3(0.,.8,0.)),cx)*position.y)*.028*isF*k*(1.+ofs.z);}
  else P.xz+=vec2(-dr.y,dr.x)*position.x*${wd}*(.7+.6*r1)*(1.-t*t*.9)*step(.02,k);
  vec3 objectNormal=normalize(vec3(dr.x*.45+(-dr.y)*position.x*.35,1.,dr.y*.45+dr.x*position.x*.35));gT=t;gF=fw?vec3(position.xy,1.+floor(ofs.z*2.99)):vec3(0.);
  vec3 g0=vec3(.112,.178,.036)*mix(vec3(.8,1.,.75),vec3(1.38,1.16,.85),smoothstep(.35,.7,pa*.6+pt*.4));g0=mix(g0,vec3(.27,.205,.085),step(.86,r2)*.75+smoothstep(95.,165.,h.x)*.35);gC=g0*(.8+.5*r3)*mix(.72,1.9,t)*mix(.45,1.,h.w);`,
              )
              .replace('#include <begin_vertex>', 'vec3 transformed=P+vec3(0.,h.x-.03-(k<.03?9.:0.),0.);');
          s.fragmentShader =
            'varying vec3 gC;varying float gT;varying vec3 gF;\n' +
            cheap(
              s.fragmentShader
                .replace(
                  '#include <color_fragment>',
                  'diffuseColor.rgb=gC;if(gF.z>.5){float r=length(gF.xy),a=atan(gF.y,gF.x),pe=.62+.38*abs(cos(a*(gF.z>1.5?3.:2.5)));if(r>pe)discard;diffuseColor.rgb=r<.3?vec3(.62,.38,.02):gF.z>2.5?vec3(.24,.13,.50):gF.z>1.5?vec3(.72,.72,.66):vec3(.75,.56,.05);}',
                )
                .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection=1.;'),
              'gT',
              'gT*.45',
            );
        };
        m.customProgramCacheKey = () => 'iarba' + R;
        return m;
      },
    );
  // aceleași fire, cu mai puține segmente pe măsură ce pătratul e mai departe
  blade(
    17,
    0,
    low ? 4000 : 13000,
    '.0115',
    8,
    low
      ? [[9, 2, 99]]
      : [
          [9, 4, weak ? 5.5 : 13],
          [9, 2, 99],
        ],
  );
  blade(52, 17, low ? 8000 : 42000, '.027', 8, [
    [5, 2, weak ? 24 : 40],
    [5, 1, 999],
  ]);
  // pietriș pe marginea drumului
  {
    const g = new T.InstancedBufferGeometry(),
      q = new T.IcosahedronGeometry(1, weak || low ? 0 : 1),
      p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 0.8 + 0.3 * noise(x * 1.7 + 3, y * 1.7 + z * 1.3) + 0.1 * noise(x * 4, y * 4 + z * 3);
      p.setXYZ(i, x * k, y * k * 0.62, z * k);
    }
    q.computeVertexNormals();
    g.setAttribute('position', p);
    g.setAttribute('normal', q.attributes.normal);
    zona(low ? 700 : 2600, 20, 8, 1, 0, [[g, 99]], (U) => {
      const m = new T.MeshLambertMaterial();
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u, U);
        s.vertexShader =
          'varying vec3 gC;\n' +
          HF +
          s.vertexShader
            .replace(
              '#include <beginnormal_vertex>',
              `vec4 ofs=smoc();vec2 w=wrp(ofs.xy,20.);vec4 h=fld(w);float k=(1.-smoothstep(14.,20.,distance(w,cp.xz)))*smoothstep(4.75,5.1,h.y)*(1.-smoothstep(6.6,9.5,h.y+ofs.z*2.))*(.008+.05*ofs.z*ofs.z*ofs.z),a=ofs.w*6.283,c=cos(a),s0=sin(a);vec3 objectNormal=vec3(normal.x*c-normal.z*s0,normal.y,normal.x*s0+normal.z*c);`,
            )
            .replace(
              '#include <begin_vertex>',
              `vec3 transformed=vec3(position.x*c-position.z*s0,position.y,position.x*s0+position.z*c)*k+vec3(w.x,h.x-(k<.003?9.:0.)+k*.25,w.y);gC=mix(vec3(.17,.15,.13),vec3(.36,.34,.32),h1(ofs.w*77.))*(.7+.5*position.y)*mix(.45,1.,h.w);`,
            );
        s.fragmentShader =
          'varying vec3 gC;\n' + cheap(s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=gC;'));
      };
      return m;
    });
  }
  const upd = (p, t, cam) => {
    u.cp.value.copy(p);
    u.tm.value = t;
    cam.updateMatrixWorld();
    fru.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const q of zone) alege(q, p, cam.position);
  };
  upd.count = (k) => {
    kq = k;
  };
  upd.field = u.ht.value;
  upd.zone = zone;
  upd.fru = fru;
  upd.cp = u.cp.value;
  upd.vis = (b) => {
    on = b;
    for (const o of gm) o.visible = b;
  };
  return upd;
}
