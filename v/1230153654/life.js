// Oameni și animale. Modele: Microsoft Rocketbox (MIT). Oamenii au mișcări capturate, animalele au pasul calculat din viteză.
import * as T from 'three';
import { clamp, lerp, WATER, RN, road, heightAt, gridH, roadAt } from './terrain.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  rand = (a, b) => a + Math.random() * (b - a),
  wrap = (a) => ((((a + Math.PI) % 6.28318) + 6.28318) % 6.28318) - Math.PI,
  UP = V(0, 1, 0);
const bin = (s, A) => {
  const t = atob(s),
    u = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
  return new A(u.buffer);
};
// model compact -> geometrie cu oase
function decode(m) {
  const g = new T.BufferGeometry(),
    p = bin(m.p, Int16Array),
    u = bin(m.u, Uint16Array),
    P = new Float32Array(p.length),
    U = new Float32Array(u.length);
  for (let i = 0; i < p.length; i++) P[i] = p[i] * m.ps;
  for (let i = 0; i < u.length; i++) U[i] = m.u0 + (u[i] / 65535) * (m.u1 - m.u0);
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute(
    'normal',
    new T.BufferAttribute(
      Float32Array.from(bin(m.n, Int8Array), (x) => x / 127),
      3,
    ),
  );
  g.setAttribute('uv', new T.BufferAttribute(U, 2));
  g.setAttribute('skinIndex', new T.BufferAttribute(bin(m.si, Uint8Array), 4));
  g.setAttribute('skinWeight', new T.BufferAttribute(bin(m.sw, Uint8Array), 4, true));
  g.setIndex(new T.BufferAttribute(bin(m.ix, Uint16Array), 1));
  m.groups.forEach(([s, c], i) => g.addGroup(s, c, i));
  m.geo = g;
  return m;
}
function body(m, mats, R) {
  const bones = m.bones.map(([n, p, x, q]) => {
      const b = new T.Bone();
      b.name = n;
      b.position.fromArray(x);
      b.quaternion.fromArray(q);
      return b;
    }),
    root = new T.Group();
  m.bones.forEach(([n, p], i) => p >= 0 && bones[p].add(bones[i]));
  root.add(bones[0]);
  if (!m.inv) {
    root.updateMatrixWorld(true);
    m.inv = bones.map((b) => b.matrixWorld.clone().invert());
    m.ax = bones.map((b) => V(1, 0, 0).applyQuaternion(b.getWorldQuaternion(new T.Quaternion()).invert()));
    m.rq = bones.map((b) => b.quaternion.clone());
    m.id = Object.fromEntries(m.bones.map((b, i) => [b[0], i]));
  }
  const k = new T.SkinnedMesh(m.geo, mats);
  k.boundingSphere = new T.Sphere(V(0, R * 0.55, 0), R * 1.15);
  k.castShadow = k.receiveShadow = true;
  k.layers.enable(2);
  root.add(k);
  const skel = new T.Skeleton(bones, m.inv);
  k.bind(skel, new T.Matrix4());
  return { root, bones, m, skel };
}
// pielea lasă puțină lumină să treacă: umbrele devin mai calde
const skin = (m, head) => {
  if (!head) return m;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n{float w=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.55,.13,.07)*directionalLights[0].color*RECIPROCAL_PI*max(0.,.32-abs(w-.05))*1.1;}\n#endif\n',
    );
  };
  m.customProgramCacheKey = () => 'piele';
  return m;
};
// blană: straturi subțiri peste corp, tot mai rare spre vârf [straturi, lungime în metri, desime]
const FUR = {
  oaie: [11, 0.055, 150],
  capra: [8, 0.03, 230],
  caine: [8, 0.026, 260],
  caprioara: [5, 0.011, 380],
  vaca: [5, 0.009, 330],
  cal: [4, 0.006, 360],
};
function fur(m, k, map) {
  const F = FUR[k];
  if (!F) return;
  const [n, len, den] = F,
    g = m.geo,
    P = g.attributes.position,
    c = P.count,
    ix = g.index.array,
    sc = 1,
    bare = new Set(m.bones.map((b, i) => (/Head|Foot|Toe|Link|Hand|Finger|Jaw|Nub|Ear|Horn/i.test(b[0]) ? i : -1))),
    si = g.attributes.skinIndex,
    sw = g.attributes.skinWeight,
    o = new T.BufferGeometry(),
    rep = (a, s) => {
      const r = new a.array.constructor(a.array.length * n);
      for (let i = 0; i < n; i++) r.set(a.array, a.array.length * i);
      return new T.BufferAttribute(r, s, a.normalized);
    };
  for (const q of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'])
    o.setAttribute(q, rep(g.attributes[q], g.attributes[q].itemSize));
  const sh = new Float32Array(c * n * 2),
    mk = new Float32Array(c);
  for (let i = 0; i < c; i++) {
    let w = 0;
    for (let j = 0; j < 4; j++) if (bare.has(si.getComponent(i, j))) w += sw.getComponent(i, j);
    mk[i] = k == 'oaie' ? Math.max(0, 1 - w * 1.6) : Math.max(0.25, 1 - w);
  }
  for (let l = 0; l < n; l++)
    for (let i = 0; i < c; i++) {
      sh[(l * c + i) * 2] = (l + 1) / n;
      sh[(l * c + i) * 2 + 1] = mk[i];
    }
  o.setAttribute('sh', new T.BufferAttribute(sh, 2));
  const I = new (c * n > 65535 ? Uint32Array : Uint16Array)(ix.length * n);
  for (let l = 0; l < n; l++) for (let i = 0; i < ix.length; i++) I[l * ix.length + i] = ix[i] + l * c;
  o.setIndex(new T.BufferAttribute(I, 1));
  m.fur = o;
  m.furM = new T.MeshStandardMaterial({ map, roughness: 1, envMapIntensity: 0.7 });
  m.furM.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec2 sh;varying vec2 vS;\n' +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvS=sh;transformed+=(normal*${len.toFixed(4)}+vec3(0.,-${(len * 0.35).toFixed(4)},0.)*sh.x)*sh.x*sh.y*FS;`,
        )
        .replace('#include <common>', '#include <common>\n#define FS ' + (1 / (m.us || 1)).toFixed(3));
    s.fragmentShader =
      'varying vec2 vS;float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n{vec2 q=vMapUv*${den}.,c=floor(q);float r=hh(c),d=length(fract(q)-.5+(vec2(hh(c+3.),hh(c+7.))-.5)*.5);if(vS.y<.08||r<vS.x*.92||d>.62-.42*vS.x)discard;diffuseColor.rgb*=.52+.72*vS.x;}`,
      );
  };
  m.furM.customProgramCacheKey = () => 'blana' + k;
}
export async function makeLife(g) {
  const J = async (f) => (await fetch(f)).json(),
    [om, an] = await Promise.all([J('oameni.json'), J('animale.json')]),
    tl = new T.TextureLoader(),
    tex = async (f, lin) => {
      const t = await tl.loadAsync(f);
      if (!lin) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    },
    LO = self.USOR > 0;
  const OM = {},
    AN = {};
  await Promise.all([
    ...Object.entries(om.models).map(async ([k, m]) => {
      decode(m);
      m.mats = await Promise.all(
        m.groups.map(async (q) => {
          if (q[2] == 'par')
            return new T.MeshStandardMaterial({
              map: await tex(`om-${k}-par.png`),
              roughness: 0.7,
              alphaTest: 0.35,
              side: 2,
            });
          const b = `om-${k}-${q[2]}`,
            [map, n, r] = await Promise.all([
              tex(b + '.webp'),
              LO ? null : tex(b + '-n.webp', 1),
              LO ? null : tex(b + '-r.webp', 1),
            ]);
          return skin(
            new T.MeshStandardMaterial({
              map,
              normalMap: n,
              roughnessMap: r,
              normalScale: new T.Vector2(1.15, 1.15),
              roughness: r ? 1 : 0.82,
              envMapIntensity: 0.9,
            }),
            q[2] == 'cap',
          );
        }),
      );
      m.map = om.names.map((n) => m.bones.findIndex((b) => b[0] == n));
      OM[k] = m;
    }),
    ...Object.entries(an.models).map(async ([k, m]) => {
      decode(m);
      const [map, n] = await Promise.all([tex(`an-${k}.webp`), LO ? null : tex(`an-${k}-n.webp`, 1)]);
      m.mats = [
        new T.MeshStandardMaterial({ map, normalMap: n, normalScale: new T.Vector2(1.2, 1.2), roughness: 0.88 }),
      ];
      if (!LO && !g.mob) fur(m, k, map);
      AN[k] = m;
    }),
  ]);
  const CL = {};
  for (const k in om.clips) {
    const c = om.clips[k];
    CL[k] = { d: c.d, n: c.n, v: c.v, q: bin(c.q, Int16Array), y: bin(c.y, Int16Array) };
  }
  const { scene, hash, cars, fx } = g,
    cam = g.cam,
    q = new T.Quaternion(),
    q2 = new T.Quaternion(),
    t1 = V(),
    t2 = V(),
    NB = om.names.length,
    acc = new Float32Array(NB * 4);
  // ---------- oameni
  const people = [];
  const person = (k, o) => {
    const m = OM[k],
      b = body(m, m.mats, 1.9),
      p = {
        ...b,
        k,
        sx: k[0] == 'f' ? 'f' : 'm',
        st: 'walk',
        t: 0,
        ph: Math.random(),
        ip: Math.random(),
        v: 0,
        yaw: 0,
        p: V(),
        off: 0,
        w: { idle: 1, walk: 0, run: 0, wave: 0, phone: 0 },
        wt: 0,
        fall: 0,
        vel: V(),
        ...o,
      };
    b.root.scale.setScalar(rand(0.96, 1.04));
    people.push(p);
    return p;
  };
  const blend = (p, dt, want) => {
    const s = p.sx,
      m = p.m;
    acc.fill(0);
    let y = 0,
      tot = 0;
    for (const k in p.w) {
      p.w[k] = lerp(p.w[k], k == want ? 1 : 0, Math.min(1, dt * 7));
      const w = p.w[k];
      if (w < 0.01) continue;
      const c = CL[s + k] || CL[s + 'idle'],
        tt =
          k == 'walk' || k == 'run'
            ? p.ph
            : k == 'wave'
              ? clamp(p.wt / c.d, 0, 0.999)
              : ((p.ip * c.d + g.time()) / c.d) % 1,
        f = tt * (c.n - 1),
        i = Math.min(c.n - 2, f | 0),
        e = f - i,
        a = i * NB * 4,
        b = a + NB * 4;
      tot += w;
      y += w * lerp(c.y[i], c.y[i + 1], e);
      for (let j = 0; j < NB * 4; j += 4) {
        const x0 = c.q[a + j],
          y0 = c.q[a + j + 1],
          z0 = c.q[a + j + 2],
          w0 = c.q[a + j + 3];
        let x1 = c.q[b + j],
          y1 = c.q[b + j + 1],
          z1 = c.q[b + j + 2],
          w1 = c.q[b + j + 3];
        const s1 = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -1 : 1,
          x = x0 + (x1 * s1 - x0) * e,
          yy = y0 + (y1 * s1 - y0) * e,
          z = z0 + (z1 * s1 - z0) * e,
          ww = w0 + (w1 * s1 - w0) * e,
          s2 = acc[j] * x + acc[j + 1] * yy + acc[j + 2] * z + acc[j + 3] * ww < 0 ? -w : w;
        acc[j] += x * s2;
        acc[j + 1] += yy * s2;
        acc[j + 2] += z * s2;
        acc[j + 3] += ww * s2;
      }
    }
    for (let j = 0; j < NB; j++) {
      const o = p.bones[m.map[j]];
      o.quaternion.set(acc[j * 4], acc[j * 4 + 1], acc[j * 4 + 2], acc[j * 4 + 3]).normalize();
    }
    p.bones[0].position.y = (y / tot) * 0.0001;
  };
  const latOf = (i, s) => (road[(i + RN) % RN].rail[s > 0 ? 1 : 0] == 1 ? 4.45 : 5.35);
  // ---------- animale
  const K = {
    caprioara: {
      h: 0.77,
      walk: 1.0,
      run: 10.5,
      far: 36,
      near: 13,
      m: 28,
      R: 1.2,
      gz: [0.3, 0.28, 0.22, 0.25],
      up: -0.35,
    },
    oaie: { h: 0.71, walk: 0.6, run: 4.6, far: 15, near: 4, m: 65, R: 1.1, gz: [0.65, 0.6, 0.35, 0.1], up: 0 },
    vaca: { h: 1.15, walk: 0.7, run: 4.6, far: 9, near: 2.6, m: 560, R: 1.9, gz: [0.5, 0.45, 0.4, 0.3], up: 0 },
    cal: { h: 1.26, walk: 1.2, run: 11, far: 20, near: 4, m: 470, R: 2.3, gz: [0.65, 0.55, 0.5, 0.2], up: 0 },
    capra: { h: 0.56, walk: 0.8, run: 6.5, far: 18, near: 5, m: 45, R: 1.1, gz: [0.5, 0.45, 0.35, 0.2], up: 0 },
    caine: { h: 0.53, walk: 1.5, run: 8, far: 0, near: 0, m: 32, R: 1, gz: [0, 0, 0, 0], up: 0 },
    gasca: { h: 0.28, walk: 0.35, run: 2.2, far: 13, near: 6, m: 4, R: 0.6, gz: [0.1, 0.1, 0.1, 0], up: 0 },
  };
  const herd = [],
    groups = [];
  const ground = (x, z, k) => (k == 'gasca' ? Math.max(WATER - 0.11, gridH(x, z)) : heightAt(x, z));
  const good = (x, z) => {
    const h = gridH(x, z);
    if (h < WATER + 2.2 || h > 130) return false;
    const e = 6,
      s = Math.hypot(gridH(x + e, z) - gridH(x - e, z), gridH(x, z + e) - gridH(x, z - e)) / (2 * e);
    if (s > 0.3) return false;
    let n = 0;
    for (const [a, b] of [
      [0, 0],
      [8, 0],
      [-8, 0],
      [0, 8],
      [0, -8],
    ])
      hash.near(x + a, z + b, (o) => {
        if (Math.hypot(o.x - x, o.z - z) < 13) n++;
      });
    return n < 5;
  };
  const spot = (from, lo = 17, hi = 38) => {
    for (let t = 0; t < 900; t++) {
      const i = (from + ((t * 7) % RN)) % RN,
        r = road[(i + RN) % RN],
        s = t % 2 ? 1 : -1,
        l = s * lerp(lo, hi, (t * 0.37) % 1),
        x = r.x - r.tz * l,
        z = r.z + r.tx * l;
      if (good(x, z) && !groups.some((q) => Math.hypot(q.x - x, q.z - z) < 130)) return { x, z };
    }
    return null;
  };
  const lake = () => {
    for (let t = 0; t < 900; t++) {
      const i = (g.start + t * 3) % RN,
        r = road[i],
        l = (t % 2 ? 1 : -1) * lerp(18, 60, (t * 0.31) % 1),
        x = r.x - r.tz * l,
        z = r.z + r.tx * l,
        h = gridH(x, z);
      if (h < WATER - 0.6 && h > WATER - 4) return { x, z };
    }
    return null;
  };
  const animal = (k, G) => {
    const m = AN[k],
      b = body(m, m.mats, K[k].R);
    if (m.fur) {
      const f = new T.SkinnedMesh(m.fur, m.furM);
      f.boundingSphere = b.root.children.find((o) => o.isSkinnedMesh).boundingSphere;
      f.receiveShadow = true;
      f.visible = false;
      b.root.add(f);
      f.bind(b.skel, new T.Matrix4());
      b.fur = f;
    }
    const a = Math.random() * 6.28,
      r = Math.sqrt(Math.random()) * G.r,
      o = {
        ...b,
        k,
        c: K[k],
        G,
        p: V(G.x + Math.cos(a) * r, 0, G.z + Math.sin(a) * r),
        yaw: Math.random() * 6.28,
        v: 0,
        ph: Math.random(),
        st: 'graze',
        t: rand(1, 9),
        gz: 1,
        pit: 0,
        fall: 0,
        vel: V(),
        s: rand(0.9, 1.1),
      };
    b.root.scale.setScalar(o.s);
    o.p.y = ground(o.p.x, o.p.z, k);
    herd.push(o);
    return o;
  };
  const few = g.mob ? 0.6 : 1,
    mk = (k, n, r, at) => {
      if (!at) return null;
      const G = { ...at, r, k };
      groups.push(G);
      for (let i = 0; i < Math.max(1, Math.round(n * few)); i++) animal(k, G).id = groups.length * 20 + i;
      return G;
    };
  const S0 = g.start,
    flock = mk('oaie', 10, 10, spot(S0 + 38));
  mk('vaca', 6, 14, spot(S0 + ((RN * 0.24) | 0)));
  mk('cal', 4, 13, spot(S0 + ((RN * 0.46) | 0)));
  mk('capra', 6, 9, spot(S0 + ((RN * 0.63) | 0)));
  mk('caprioara', 5, 12, spot(S0 + ((RN * 0.8) | 0), 22, 45));
  mk('caprioara', 4, 12, spot(S0 + ((RN * 0.36) | 0), 22, 45));
  mk('gasca', 7, 6, lake());
  if (flock) {
    const c = person('cioban', { st: 'stand', home: V(flock.x + 7, 0, flock.z + 4), yaw: 2 });
    c.p.copy(c.home);
    animal('caine', { x: flock.x + 6, z: flock.z + 2, r: 3, k: 'caine', flock }).id = 900;
  }
  // plimbăreți pe marginea drumului, pe partea dinspre care vin mașinile
  const wk = ['f04', 'm05', 'lemnar', 'f01', 'm05', 'f04', 'lemnar', 'f01'];
  for (let i = 0; i < Math.round(8 * few); i++) {
    const d = i % 2 ? 1 : -1,
      u = (S0 + 22 + (i * RN) / (8 * few) + RN) % RN;
    person(wk[i], { u, dir: d, side: -d, sp: rand(1.2, 1.5) });
    if (i % 3 == 0)
      person(wk[(i + 1) % 8], { u: (u + 0.7) % RN, dir: d, side: -d, sp: people[people.length - 1].sp, add: 0.75 });
  }
  // punct de lucru la drum: doi muncitori și conuri
  const cones = [];
  {
    const w = (S0 + ((RN * 0.13) | 0)) % RN,
      s = 1;
    for (let i = 0; i < 2; i++) {
      const r = road[(w + i * 5) % RN],
        l = s * (latOf(w, s) + 0.25);
      const p = person('drumar', {
        st: 'stand',
        home: V(r.x - r.tz * l, 0, r.z + r.tx * l),
        yaw: Math.atan2(r.tx, r.tz) + (i ? 0 : Math.PI),
        flag: 1,
      });
      p.p.copy(p.home);
    }
    const cg = new T.LatheGeometry(
        [
          [0.0, 0.62],
          [0.028, 0.62],
          [0.115, 0.06],
          [0.115, 0.05],
          [0.19, 0.05],
          [0.19, 0],
          [0, 0],
        ]
          .map((a) => new T.Vector2(...a))
          .reverse(),
        18,
      ),
      cm = new T.MeshStandardMaterial({ roughness: 0.6, side: 2 });
    cm.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying float py;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npy=position.y;');
      s.fragmentShader =
        'varying float py;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          'diffuseColor.rgb=(py>.2&&py<.32)||(py>.42&&py<.5)?vec3(.8):py<.055?vec3(.04):vec3(.85,.16,.02);',
        );
    };
    for (let i = 0; i < 8; i++) {
      const r = road[(w - 3 + i * 2 + RN) % RN],
        l = s * 3.72,
        o = new T.Mesh(cg, cm);
      o.position.set(r.x - r.tz * l, r.h + 0.05, r.z + r.tx * l);
      o.castShadow = true;
      scene.add(o);
      cones.push(o);
    }
  }
  // păsări în cerc deasupra lacului
  const BN = g.mob ? 10 : 18,
    bg = new T.InstancedBufferGeometry();
  bg.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, 0.32, 0, 0, -0.3, 0.5, 0, -0.05, 0.5, 0, -0.05, 0, 0, -0.3, 1.05, 0, -0.28, 0, 0, -0.3, 0, 0, 0.32, -0.5,
        0, -0.05, 0, 0, -0.3, -0.5, 0, -0.05, -1.05, 0, -0.28, 0, 0.02, 0.42, 0.05, 0, -0.1, -0.05, 0, -0.1, -0.05, 0,
        -0.1, 0.05, 0, -0.1, 0, 0, -0.6,
      ],
      3,
    ),
  );
  bg.setAttribute(
    'o',
    new T.InstancedBufferAttribute(
      Float32Array.from({ length: BN * 4 }, () => Math.random()),
      4,
    ),
  );
  bg.instanceCount = BN;
  const bu = { tm: { value: 0 } },
    bm = new T.ShaderMaterial({
      side: 2,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...bu },
      fog: true,
      vertexShader:
        'attribute vec4 o;uniform float tm;\n#include <fog_pars_vertex>\nvoid main(){float a=tm*(.10+.05*o.x)+o.y*6.28,r=60.+o.z*90.;float w=abs(position.x),fl=sin(tm*(7.+o.w*3.)+o.x*20.)*step(.25,fract(tm*.11+o.w));vec3 p=vec3(position.x,position.y+w*fl*.55,position.z)*(.75+.5*o.w);float c=cos(-a),s=sin(-a);p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);p+=vec3(-40.+cos(a)*r,46.+o.x*24.+sin(tm*.3+o.y*9.)*3.,30.+sin(a)*r);vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader:
        '#include <fog_pars_fragment>\nvoid main(){gl_FragColor=vec4(.045,.045,.05,1.);\n#include <fog_fragment>\n}',
    }),
    bmesh = new T.Mesh(bg, bm);
  bmesh.frustumCulled = false;
  scene.add(bmesh);
  const shown = (o, d, max) => {
    const v = d < max;
    if (v !== !!o.in) {
      o.in = v;
      v ? scene.add(o.root) : scene.remove(o.root);
    }
    if (o.fur) o.fur.visible = d < (g.weak ? 15 : 34);
    return v;
  };
  // lovitură de mașină: cade, alunecă, apoi se ridică; mașina pierde impuls după masa lovită
  const struck = (o, m, hy) => {
    if (o.st == 'down') return;
    for (const c of cars) {
      t1.copy(o.p).sub(c.p);
      if (Math.abs(t1.y) > 2.2 || t1.lengthSq() > 12) continue;
      const lx = t1.dot(c.rt),
        lz = t1.dot(c.fw),
        R = o.c ? o.c.R * 0.35 : 0.25,
        px = c.HW + 0.02 + R - Math.abs(lx),
        pz = (lz > 0 ? c.hf : c.hr) + R - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      const sp = c.v.length();
      if (sp < 2.4) {
        if (px < pz) o.p.addScaledVector(c.rt, Math.sign(lx) * px);
        else o.p.addScaledVector(c.fw, Math.sign(lz) * pz);
        continue;
      }
      const k = m / (1950 + m),
        front = pz < px + 0.4,
        n = (
          front ? t2.copy(c.fw).multiplyScalar(-Math.sign(lz)) : t2.copy(c.rt).multiplyScalar(-Math.sign(lx))
        ).clone(),
        pt = c.p
          .clone()
          .addScaledVector(c.rt, clamp(lx, -0.9, 0.9))
          .addScaledVector(c.fw, clamp(lz, -c.hr, c.hf)),
        vn = Math.max(sp * 0.4, -c.v.dot(n));
      o.vel
        .copy(c.v)
        .multiplyScalar((1 - k) * 0.85)
        .addScaledVector(n, -1.2);
      o.vel.y = Math.min(4.5, 1.6 + sp * 0.12);
      if (!c.net) {
        c.v.multiplyScalar(1 - k * 0.95);
        c.crash(pt, n, vn * Math.sqrt(k) * 2.3);
      }
      o.st = 'down';
      o.t = 0;
      o.ax = V(o.vel.z, 0, -o.vel.x).normalize();
      o.py = o.p.y;
      g.burst(Math.min(0.9, 0.25 + sp * 0.03) * g.near(o.p), 260, 0.22);
      if (c === g.me) g.warn(o);
    }
  };
  const falling = (o, dt, hh) => {
    o.t += dt;
    const y = ground(o.p.x, o.p.z, o.k);
    if (o.t < 4) {
      o.vel.y -= 9.8 * dt;
      o.p.addScaledVector(o.vel, dt);
      if (o.p.y < y) {
        o.p.y = y;
        o.vel.y = 0;
        o.vel.multiplyScalar(Math.max(0, 1 - dt * 4.5));
      }
      o.fall = Math.min(1, o.fall + dt * 3.2);
    } else {
      o.p.y = y;
      o.fall = Math.max(0, o.fall - dt * 1.1);
    }
    q.setFromAxisAngle(UP, o.yaw);
    q2.setFromAxisAngle(o.ax, o.fall * 1.45);
    o.root.quaternion.copy(q2).multiply(q);
    o.root.position.copy(o.p);
    o.root.position.y += o.fall * hh;
    return o.t > 4 && o.fall <= 0;
  };
  const threat = (o, far) => {
    for (const c of cars) {
      const s = c.v.lengthSq();
      if (s < 14) continue;
      t1.copy(o.p).sub(c.p);
      const d = t1.length();
      if (d < far * (0.6 + Math.min(1, Math.sqrt(s) / 22) * 0.6) && t1.dot(c.v) > -0.2 * d * Math.sqrt(s)) return c.p;
    }
    return null;
  };
  let crossT = 25,
    fr = 0;
  const hk = [];
  const people1 = (p, dt, dc) => {
    let want = 'idle',
      sp = 0;
    const me = g.player();
    if (p.st == 'down') {
      if (falling(p, dt, 0.14)) {
        p.st = p.home ? 'stand' : 'back';
        p.t = 0;
        if (!p.home) {
          const r = roadAt(p.p.x, p.p.z);
          if (r.i >= 0) {
            p.u = r.i + r.t;
            p.side = Math.sign(r.lat) || p.side;
            p.off = Math.max(0, Math.abs(r.lat) - latOf(r.i, p.side) - (p.add || 0));
          }
        } else p.p.copy(p.home);
      }
      blend(p, dt, 'idle');
      return;
    }
    const hear = hk.find((h) => h.distanceToSquared(p.p) < 700);
    if (hear && p.st != 'dodge' && p.wt <= 0 && p.w.wave < 0.1) {
      p.wt = 0.001;
      p.look = hear.clone();
    }
    if (p.home) {
      const tg =
        p.flag && !p.wt
          ? cars.find((c) => c.v.lengthSq() > 60 && c.p.distanceTo(p.p) < 42 && t1.copy(p.p).sub(c.p).dot(c.v) > 0)
          : null;
      if (tg && !(p.cd > 0)) {
        p.wt = 0.001;
        p.look = tg.p.clone();
        p.cd = 9;
      }
      p.cd = (p.cd || 0) - dt;
      p.p.y = heightAt(p.p.x, p.p.z);
      const c = threat(p, 7);
      if (c && p.st != 'dodge') {
        p.st = 'dodge';
        p.t = 0;
        p.from = c.clone();
      }
      if (p.st == 'dodge') {
        p.t += dt;
        if (p.t < 1.1) {
          t1.copy(p.p).sub(p.from).setY(0).normalize();
          p.yaw += wrap(Math.atan2(t1.x, t1.z) - p.yaw) * Math.min(1, dt * 12);
          p.p.addScaledVector(t1, dt * 4.4);
          sp = 4.4;
          want = 'run';
        } else if (p.t > 3.5) {
          t1.copy(p.home).sub(p.p).setY(0);
          const d = t1.length();
          if (d < 0.3) p.st = 'stand';
          else {
            t1.multiplyScalar(1 / d);
            p.p.addScaledVector(t1, dt * 1.3);
            p.yaw += wrap(Math.atan2(t1.x, t1.z) - p.yaw) * Math.min(1, dt * 6);
            sp = 1.3;
            want = 'walk';
          }
        }
      } else if (p.k == 'cioban' && !p.wt) want = 'idle';
    } else {
      const i = Math.floor(p.u),
        e = p.u - i,
        a = road[(i + RN) % RN],
        b = road[(i + 1 + RN) % RN],
        base = latOf(i, p.side) + (p.add || 0);
      p.lat = lerp(p.lat ?? base, base, Math.min(1, dt * 2));
      const l = p.side * (p.lat + p.off),
        x = lerp(a.x, b.x, e),
        z = lerp(a.z, b.z, e);
      let face = Math.atan2(a.tx * p.dir, a.tz * p.dir);
      if (p.st == 'walk') {
        for (const c of cars) {
          const s = c.v.length();
          if (s < 5) continue;
          t1.copy(p.p).sub(c.p);
          const f = t1.dot(c.v) / s,
            d2 = t1.lengthSq() - f * f;
          if (f > -1 && f < s * 1.5 + 3 && d2 < 5.8 && Math.abs(t1.y) < 3) {
            p.st = 'dodge';
            p.t = 0;
            break;
          }
        }
        if (!p.wt) {
          sp = p.sp;
          p.u = (p.u + (p.dir * sp * dt) / 2.5 + RN) % RN;
          want = 'walk';
        }
      } else if (p.st == 'dodge') {
        p.t += dt;
        if (p.t < 1.0) {
          p.off += dt * 4.4;
          sp = 4.4;
          want = 'run';
          face = Math.atan2(-a.tz * p.side, a.tx * p.side);
        } else {
          face = Math.atan2(a.tz * p.side, -a.tx * p.side);
          if (p.t > 3.2) p.st = 'back';
        }
      } else {
        p.off -= dt * 1.25;
        sp = 1.25;
        want = 'walk';
        face = Math.atan2(a.tz * p.side, -a.tx * p.side);
        if (p.off <= 0) {
          p.off = 0;
          p.st = 'walk';
        }
      }
      p.p.set(x - a.tz * l, 0, z + a.tx * l);
      p.p.y = heightAt(p.p.x, p.p.z);
      if (!p.wt) p.yaw += wrap(face - p.yaw) * Math.min(1, dt * 7);
    }
    if (p.wt > 0) {
      p.wt += dt;
      want = 'wave';
      sp = 0;
      const c = CL[p.sx + 'wave'];
      if (p.look) p.yaw += wrap(Math.atan2(p.look.x - p.p.x, p.look.z - p.p.z) - p.yaw) * Math.min(1, dt * 6);
      if (p.wt >= c.d) p.wt = 0;
    } else if (!sp && !me.car) {
      t1.copy(me.p).sub(p.p);
      if (t1.lengthSq() < 16) p.yaw += wrap(Math.atan2(t1.x, t1.z) - p.yaw) * Math.min(1, dt * 3);
    }
    const c = CL[p.sx + (want == 'run' ? 'run' : 'walk')];
    if (sp) p.ph = (p.ph + (dt * sp) / c.v / c.d) % 1;
    blend(p, dt, want);
    p.root.position.copy(p.p);
    p.root.quaternion.setFromAxisAngle(UP, p.yaw);
    struck(p, 75);
  };
  // pas: mers în patru timpi, trap, galop
  const G4 = { walk: [0, 0.5, 0.25, 0.75], trot: [0, 0.5, 0.5, 0], gal: [0, 0.12, 0.55, 0.67] },
    turn = (o, n, a) => {
      const i = o.m.id[n];
      if (i == null) return;
      q.setFromAxisAngle(o.m.ax[i], a);
      o.bones[i].quaternion.copy(o.m.rq[i]).multiply(q);
    };
  const gait = (o, dt) => {
    const c = o.c,
      run = clamp((o.v - 1.6) / 4, 0, 1),
      L = c.h * lerp(1.5, 3.1, run) * o.s;
    o.ph = (o.ph + (dt * o.v) / L) % 1;
    const mv = clamp(o.v / 0.35, 0, 1),
      A = lerp(0.42, 0.78, run) * mv,
      B = lerp(0.75, 1.25, run) * mv,
      T4 = o.v < 1.7 ? G4.walk : o.v < 4.2 ? G4.trot : G4.gal;
    o.of ??= [0, 0.5, 0.25, 0.75];
    for (let i = 0; i < 4; i++) o.of[i] = lerp(o.of[i], T4[i], Math.min(1, dt * 5));
    const bird = o.k == 'gasca';
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 'R_' : 'L_',
        f = (o.ph + (bird ? (i % 2) * 0.5 : o.of[i])) * 6.2832,
        sn = Math.sin(f),
        li = Math.max(0, Math.cos(f));
      if (i < 2) {
        turn(o, s + 'Thigh', -A * 0.85 * sn - B * 0.28 * li);
        turn(o, s + 'Calf', B * 0.75 * li - A * 0.1 * sn);
        turn(o, s + 'Foot', -B * 0.62 * li - A * 0.15 * sn);
        turn(o, s + 'Toe0', B * 0.7 * li);
      } else if (!bird) {
        turn(o, s + 'UpperArm', -A * 0.55 * sn + B * 0.05 * li);
        turn(o, s + 'Forearm', -A * 0.5 * sn - B * 0.45 * li);
        turn(o, s + 'Hand', B * 1.15 * li);
        turn(o, s + 'Finger0', B * 0.55 * li);
      }
    }
    const gz = o.gz,
      b = Math.sin(o.ph * 12.566) * 0.05 * mv,
      nod = Math.sin(g.time() * 1.3 + o.s * 50) * 0.035,
      al = (1 - gz) * c.up;
    turn(o, 'Neck', gz * c.gz[0] + al + b);
    turn(o, 'Neck1', gz * c.gz[1] + al * 0.4 + nod * gz);
    turn(o, 'Neck2', gz * c.gz[2] + nod);
    turn(o, 'Head', gz * c.gz[3] - al * 0.8 - b);
    turn(o, 'Spine1', Math.sin(o.ph * 6.2832) * 0.1 * run * mv);
    turn(o, 'Tail', Math.sin(g.time() * 2 + o.s * 70) * 0.12);
    const bob = Math.abs(Math.sin(o.ph * 6.2832)) * c.h * lerp(0.02, 0.1, run) * mv;
    o.root.position.copy(o.p);
    o.root.position.y += bob;
    q.setFromAxisAngle(UP, o.yaw);
    q2.setFromAxisAngle(t1.set(1, 0, 0), -o.pit + run * mv * Math.sin(o.ph * 6.2832) * 0.06);
    o.root.quaternion.copy(q).multiply(q2);
  };
  const animal1 = (o, dt) => {
    const c = o.c;
    if (o.st == 'down') {
      if (falling(o, dt, c.R * 0.16)) {
        o.st = 'flee';
        o.t = rand(3, 5);
        o.dir = o.yaw;
      }
      return;
    }
    const pl = g.player();
    let th = c.far ? threat(o, c.far) : null;
    if (!th && c.near && !pl.car && pl.p.distanceToSquared(o.p) < c.near * c.near) th = pl.p;
    if (!th && c.far) th = hk.find((h) => h.distanceToSquared(o.p) < 1800);
    if (th && o.st != 'cross') {
      if (o.st != 'flee' || o.t < 1) {
        o.dir = Math.atan2(o.p.x - th.x, o.p.z - th.z) + rand(-0.5, 0.5);
      }
      o.st = 'flee';
      o.t = Math.max(o.t, rand(1.6, 3.4));
    }
    o.t -= dt;
    let vt = 0,
      gz = 0;
    const G = o.G;
    if (o.st == 'graze') {
      gz = 1;
      if (o.k == 'caine' && G.flock) {
        gz = 0;
        if (o.t < 0) {
          o.st = 'walk';
          o.t = rand(3, 6);
          o.tx = G.flock.x + rand(-13, 13);
          o.tz = G.flock.z + rand(-13, 13);
        }
      } else if (o.t < 0) {
        o.st = 'walk';
        o.t = rand(3, 8);
        const a = rand(0, 6.28),
          r = rand(2, G.r);
        o.tx = G.x + Math.cos(a) * r;
        o.tz = G.z + Math.sin(a) * r;
      }
    } else if (o.st == 'walk') {
      const dx = o.tx - o.p.x,
        dz = o.tz - o.p.z;
      vt = c.walk * (o.k == 'caine' ? 1.8 : 1);
      o.dir = Math.atan2(dx, dz);
      if (dx * dx + dz * dz < 0.6 || o.t < -12) {
        o.st = 'graze';
        o.t = rand(5, 16);
      }
    } else if (o.st == 'flee') {
      vt = c.run;
      if (o.t < 0) {
        if (Math.hypot(o.p.x - G.x, o.p.z - G.z) > G.r + 8) {
          o.st = 'walk';
          o.tx = G.x + rand(-4, 4);
          o.tz = G.z + rand(-4, 4);
          o.t = 30;
        } else {
          o.st = 'graze';
          o.t = rand(2, 6);
        }
      }
    } else if (o.st == 'cross') {
      vt = o.k == 'caprioara' ? 6.5 : 3;
      if (o.t < 0) {
        o.st = 'flee';
        o.t = 2;
      }
    }
    o.gz = lerp(o.gz, gz, Math.min(1, dt * 1.8));
    o.v = lerp(o.v, vt, Math.min(1, dt * (vt > o.v ? 2.6 : 3.4)));
    if (vt) o.yaw += clamp(wrap(o.dir - o.yaw), -dt * 4.5, dt * 4.5);
    if (o.v > 0.05) {
      const x = o.p.x + Math.sin(o.yaw) * o.v * dt,
        z = o.p.z + Math.cos(o.yaw) * o.v * dt,
        h = gridH(x, z);
      if (
        o.k == 'gasca' ? h < WATER + 1.2 : h > WATER + 0.5 && Math.abs(h - gridH(o.p.x, o.p.z)) < o.v * dt * 1.6 + 0.02
      ) {
        o.p.x = x;
        o.p.z = z;
      } else o.dir = o.yaw + (o.dir > o.yaw ? 1 : -1) * rand(1, 2.2);
      hash.near(o.p.x, o.p.z, (k) => {
        if (k.r < 0) return;
        const dx = o.p.x - k.x,
          dz = o.p.z - k.z,
          d = Math.hypot(dx, dz),
          r = k.r + c.R * 0.35;
        if (d < r && d > 0) {
          o.p.x = k.x + (dx / d) * r;
          o.p.z = k.z + (dz / d) * r;
        }
      });
    }
    o.p.y = ground(o.p.x, o.p.z, o.k);
    if (o.k == 'gasca' && o.p.y < WATER) o.p.y += Math.sin(g.time() * 1.7 + o.s * 40) * 0.015;
    else if (o.k != 'gasca') {
      const e = c.R * 0.42,
        sx = Math.sin(o.yaw) * e,
        sz = Math.cos(o.yaw) * e;
      o.pit = lerp(
        o.pit,
        Math.atan2(heightAt(o.p.x + sx, o.p.z + sz) - heightAt(o.p.x - sx, o.p.z - sz), 2 * e),
        Math.min(1, dt * 6),
      );
    }
    gait(o, dt);
    struck(o, c.m);
  };
  // fiecare animal sau om e condus de jucătorul cel mai apropiat de el; ceilalți primesc starea lui și continuă de acolo
  const SA = ['graze', 'walk', 'flee', 'cross', 'down'],
    SP = ['walk', 'dodge', 'back', 'stand', 'down'],
    r2 = (v) => Math.round(v * 100) / 100;
  const trimite = (al) => {
    const L = [],
      cp = g.player().p,
      mine = (p) => {
        const d = p.distanceToSquared(cp);
        return d < 44100 && !al.some((q) => q.distanceToSquared(p) < d);
      };
    herd.forEach((o) => {
      if (o.in && mine(o.p))
        L.push([
          0,
          o.id,
          r2(o.p.x),
          r2(o.p.z),
          r2(o.yaw),
          r2(o.v),
          SA.indexOf(o.st),
          r2(o.t),
          r2(o.dir || 0),
          r2(o.tx || 0),
          r2(o.tz || 0),
        ]);
    });
    people.forEach((p, i) => {
      if (p.in && mine(p.p))
        L.push([
          people.length,
          i,
          r2(p.p.x),
          r2(p.p.z),
          r2(p.yaw),
          r2(p.wt || 0),
          SP.indexOf(p.st),
          r2(p.t),
          r2(p.u || 0),
          r2(p.off || 0),
          p.side || 0,
        ]);
    });
    return L;
  };
  const primeste = (L, ot) => {
    const me = g.player().p,
      hp = ot.sit > 0.5 ? ot.c.p : ot.mp;
    for (const a of L.slice(0, 80)) {
      if (!Array.isArray(a) || a.length !== 11 || !a.every(Number.isFinite)) continue;
      const x = a[2],
        z = a[3];
      if ((x - me.x) ** 2 + (z - me.z) ** 2 < (x - hp.x) ** 2 + (z - hp.z) ** 2 - 9) continue;
      if (a[0] === 0) {
        const o = herd.find((o) => o.id === a[1]),
          st = SA[a[6]];
        if (!o || !st || o.st == 'down' || st == 'down') {
          if (o && o.st != 'down') {
            o.p.x = x;
            o.p.z = z;
          }
          continue;
        }
        const d = Math.hypot(o.p.x - x, o.p.z - z),
          k = d > 3 ? 1 : 0.45;
        o.p.x += (x - o.p.x) * k;
        o.p.z += (z - o.p.z) * k;
        o.yaw += wrap(a[4] - o.yaw) * (d > 3 ? 1 : 0.5);
        o.v = a[5];
        o.st = st;
        o.t = a[7];
        o.dir = a[8];
        o.tx = a[9];
        o.tz = a[10];
      } else if (a[0] === people.length) {
        const p = people[a[1] | 0],
          st = SP[a[6]];
        if (!p || !st || p.st == 'down' || st == 'down') continue;
        p.st = st;
        p.t = a[7];
        if (p.home) {
          p.p.x += (x - p.p.x) * 0.5;
          p.p.z += (z - p.p.z) * 0.5;
        } else {
          let e = a[8] - p.u;
          if (e > RN / 2) e -= RN;
          if (e < -RN / 2) e += RN;
          p.u = (p.u + e * (Math.abs(e) > 1.5 ? 1 : 0.4) + RN) % RN;
          p.off += (a[9] - p.off) * 0.5;
          if (a[10]) p.side = a[10] < 0 ? -1 : 1;
        }
        p.yaw += wrap(a[4] - p.yaw) * 0.4;
        if (a[5] > 0 && !(p.wt > 0)) {
          p.wt = a[5];
        }
      }
    }
  };
  let bell = 3;
  const api = {
    herd,
    people,
    trimite,
    primeste,
    dots: () => herd.filter((o) => o.k != 'gasca'),
    update(dt) {
      fr++;
      bu.tm.value = g.time();
      hk.length = 0;
      for (const h of g.honks()) hk.push(h);
      const cp = cam.position,
        far = g.mob || g.weak ? 125 : 210;
      for (let i = 0; i < people.length; i++) {
        const p = people[i],
          d = p.p.distanceTo(cp);
        if (!shown(p, d, far)) {
          if (!p.home && p.st == 'walk') {
            p.u = (p.u + (p.dir * p.sp * dt) / 2.5 + RN) % RN;
            const r = road[Math.floor(p.u) % RN];
            p.p.set(r.x, r.h, r.z);
          }
          p.dd = 0;
          continue;
        }
        const st = d < 45 ? 1 : d < 100 ? 2 : 4;
        p.dd = (p.dd || 0) + dt;
        if ((fr + i) % st == 0) {
          people1(p, Math.min(0.1, p.dd));
          p.dd = 0;
        }
      }
      for (let i = 0; i < herd.length; i++) {
        const o = herd[i],
          d = o.p.distanceTo(cp);
        if (!shown(o, d, far * 1.1)) {
          o.dd = 0;
          continue;
        }
        const st = d < 45 ? 1 : d < 110 ? 2 : 4;
        o.dd = (o.dd || 0) + dt;
        if ((fr + i) % st == 0) {
          animal1(o, Math.min(0.1, o.dd));
          o.dd = 0;
        }
      }
      for (const c of cones) {
        if (!c.visible) continue;
        for (const k of cars) {
          t1.copy(c.position).sub(k.p);
          if (
            t1.lengthSq() < 9 &&
            Math.abs(t1.dot(k.fw)) < 2.45 &&
            Math.abs(t1.dot(k.rt)) < 1.1 &&
            k.v.length() > 0.8
          ) {
            c.visible = false;
            c.updateMatrixWorld();
            fx.debris(c, k.v.clone().multiplyScalar(1.25), V(0, 1, 0));
            c.visible = false;
            g.burst(0.3 * g.near(c.position), 900, 0.12);
            break;
          }
        }
      }
      // din când în când, o căprioară traversează în fața ta
      const me = g.me;
      if (me.v.lengthSq() > 120 && g.player().car && (crossT -= dt) < 0) {
        crossT = rand(38, 80);
        const r = roadAt(me.p.x, me.p.z);
        if (r.i >= 0) {
          const d = me.v.x * road[r.i].tx + me.v.z * road[r.i].tz > 0 ? 1 : -1,
            w = road[(r.i + d * Math.round(rand(34, 44)) + RN * 2) % RN],
            s = Math.random() < 0.5 ? 1 : -1,
            l = s * 15,
            x = w.x - w.tz * l,
            z = w.z + w.tx * l,
            o = herd.find((o) => o.k == 'caprioara' && !o.in);
          if (o && !w.rail[0] && !w.rail[1] && gridH(x, z) > WATER + 1) {
            o.p.set(x, gridH(x, z), z);
            o.yaw = o.dir = Math.atan2(w.tz * s, -w.tx * s);
            o.st = 'cross';
            o.t = 5.5;
            o.v = 3;
          }
        }
      }
      if ((bell -= dt) < 0) {
        bell = rand(0.5, 2.4);
        let b = 999;
        for (const o of herd) if (o.k == 'vaca' || o.k == 'oaie') b = Math.min(b, o.p.distanceTo(cp));
        if (b < 75) g.bell((1 - b / 75) * 0.16);
      }
    },
  };
  return api;
}
