// Mașina: fizică comună și modelul mai vechi de SUV, fizică de corp rigid cu 4 roți, deformare
import * as T from 'three';
import { Tabla } from './tabla.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEARA, VREME, clamp, lerp, sm, noise, heightAt, normalAt, roadAt, road, along, WATER } from './terrain.js';
import { Motor } from './motor.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const COM = 0.47,
  WR = 0.37,
  WX = 0.81,
  WZ = [1.43, -1.45];
const prof = (k) => (z) => {
  let i = 0;
  while (i < k.length - 2 && z < k[i + 1][0]) i++;
  const s = (j) => {
      const a = k[Math.max(0, j - 1)],
        b = k[Math.min(k.length - 1, j + 1)];
      return (b[1] - a[1]) / (b[0] - a[0]);
    },
    a = k[i],
    b = k[i + 1],
    h = b[0] - a[0],
    t = clamp((z - a[0]) / h, 0, 1),
    t2 = t * t,
    t3 = t2 * t;
  return (
    a[1] * (2 * t3 - 3 * t2 + 1) + s(i) * h * (t3 - 2 * t2 + t) + b[1] * (3 * t2 - 2 * t3) + s(i + 1) * h * (t3 - t2)
  );
};
const top = prof([
  [2.34, 0.8],
  [2.29, 0.915],
  [2.1, 0.985],
  [1.65, 1.04],
  [1.2, 1.085],
  [0.98, 1.15],
  [0.35, 1.51],
  [0.0, 1.605],
  [-0.6, 1.64],
  [-1.3, 1.62],
  [-1.78, 1.545],
  [-1.92, 1.45],
  [-2.2, 1.12],
  [-2.3, 1.02],
  [-2.36, 0.86],
]);
const wid = (z) => {
  const a = Math.abs(z),
    e = z > 0 ? 1.35 : 1.55;
  return 0.955 * (1 - Math.pow(clamp((a - e) / (2.36 - e), 0, 1), 2.6) * (z > 0 ? 0.24 : 0.17));
};
function shellGeo() {
  const zs = [],
    p = [],
    r = [],
    ix = [],
    M = 6;
  for (let i = 0; i <= 84; i++) {
    const t = (i / 84) * 2 - 1;
    zs.push(-2.36 * Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.25)));
  }
  const ring = (z, sc, dz) => {
    const w = wid(z),
      yt = top(z),
      y0 = 0.25 + 0.13 * sm(1.7, 2.36, Math.abs(z)),
      bl = lerp(0.97, 1.06, sm(1.2, -2, z)),
      yb = Math.min(bl, yt - 0.07),
      gh = clamp((yt - yb - 0.07) / 0.42, 0, 1),
      k = [
        [0, y0],
        [0.8 * w, y0],
        [0.955 * w, y0 + 0.1],
        [w, 0.56],
        [0.985 * w, Math.min(0.8, yb - 0.05)],
        [0.945 * w, yb],
        [lerp(0.8 * w, 0.635, gh), yt - lerp(0.018, 0.085, gh)],
        [lerp(0.45 * w, 0.42, gh), yt - lerp(0.004, 0.018, gh)],
        [0, yt],
      ],
      h = [];
    for (let s = 0; s < 8; s++)
      for (let j = 0; j < M; j++) {
        const t = j / M,
          a = k[Math.max(0, s - 1)],
          b = k[s],
          c = k[s + 1],
          d = k[Math.min(8, s + 2)],
          cr = (q) => {
            let m0 = (c[q] - a[q]) * 0.38,
              m1 = (d[q] - b[q]) * 0.38;
            if (s == 0 || s == 5) {
              m0 *= 0.35;
            }
            if (s == 4) {
              m1 *= 0.35;
            }
            const t2 = t * t,
              t3 = t2 * t;
            return b[q] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c[q] * (3 * t2 - 2 * t3) + m1 * (t3 - t2);
          };
        h.push([cr(0), cr(1), s + t]);
      }
    h.push([0, yt, 8]);
    const f = [
      ...h,
      ...h
        .slice(1, -1)
        .reverse()
        .map((q) => [-q[0], q[1], q[2]]),
    ];
    const wg = Math.max(...WZ.map((q) => Math.exp(-(((z - q) / 0.47) ** 4))));
    for (const [x, y, u] of f) {
      const fl = wg * Math.exp(-(((y - 0.58) / 0.27) ** 4)) * 0.032 * Math.min(1, Math.abs(x) * 1.3),
        hr =
          u > 5.2 && u < 8 && z > 1.1 && z < 2.25
            ? 0.015 * Math.exp(-(((Math.abs(x) - 0.5 + (z - 1.1) * 0.09) / 0.065) ** 2))
            : 0,
        X = (x + Math.sign(x) * fl) * sc,
        Y = 0.62 + (y + hr - 0.62) * sc;
      p.push(X, Y, z + dz);
      r.push(X, Y, z + dz, u);
    }
    return f.length;
  };
  let n;
  for (const [s, d] of [
    [0.02, 0.035],
    [0.4, 0.035],
    [0.75, 0.03],
    [0.93, 0.018],
  ])
    n = ring(zs[0], s, d);
  zs.forEach((z) => ring(z, 1, 0));
  for (const [s, d] of [
    [0.93, -0.015],
    [0.75, -0.025],
    [0.4, -0.03],
    [0.02, -0.03],
  ])
    ring(zs[84], s, d);
  const R = p.length / 3 / n;
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j,
        b = i * n + ((j + 1) % n);
      ix.push(a, b, a + n, b, b + n, a + n);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('rest', new T.Float32BufferAttribute(r, 4));
  g.setAttribute('dmg', new T.Float32BufferAttribute(new Float32Array(p.length / 3), 1));
  g.setIndex(ix);
  g.computeVertexNormals();
  const mid = (R >> 1) * n + 3 * M;
  if (g.attributes.normal.getX(mid) < 0) {
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    g.setIndex(ix);
    g.computeVertexNormals();
  }
  return g;
}
let SHELL, KIT;
// Hărți de adâncime ale caroseriei: din ele citesc poziția și normala tablei, ca piesele să stea lipite de ea
function surface(geo) {
  const P = geo.attributes.position.array,
    I = geo.index.array,
    H = 0.008;
  const map = (a, b, c, s, a0, a1, b0, b1) => {
    const w = Math.ceil((a1 - a0) / H) + 1,
      h = Math.ceil((b1 - b0) / H) + 1,
      D = new Float32Array(w * h).fill(-9);
    for (let t = 0; t < I.length; t += 3) {
      const i = I[t] * 3,
        j = I[t + 1] * 3,
        k = I[t + 2] * 3,
        x0 = (P[i + a] - a0) / H,
        y0 = (P[i + b] - b0) / H,
        x1 = (P[j + a] - a0) / H,
        y1 = (P[j + b] - b0) / H,
        x2 = (P[k + a] - a0) / H,
        y2 = (P[k + b] - b0) / H,
        ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(ar) < 1e-7) continue;
      const ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.01)),
        yb = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2) + 0.01)),
        xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.01)),
        xb = Math.min(w - 1, Math.floor(Math.max(x0, x1, x2) + 0.01));
      for (let y = ya; y <= yb; y++)
        for (let x = xa; x <= xb; x++) {
          const u = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / ar,
            v = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / ar,
            q = 1 - u - v;
          if (u < -0.02 || v < -0.02 || q < -0.02) continue;
          const d = s * (u * P[i + c] + v * P[j + c] + q * P[k + c]),
            n = y * w + x;
          if (d > D[n]) D[n] = d;
        }
    }
    return (p, q) => {
      const x = clamp((p - a0) / H, 0, w - 1.001),
        y = clamp((q - b0) / H, 0, h - 1.001),
        i = x | 0,
        j = y | 0,
        f = x - i,
        g = y - j,
        n = j * w + i,
        A = D[n],
        B = D[n + 1],
        C = D[n + w],
        E = D[n + w + 1],
        m = Math.max(A, B, C, E),
        z = (v) => (v < -8 ? m : v);
      return lerp(lerp(z(A), z(B), f), lerp(z(C), z(E), f), g);
    };
  };
  const S = map(2, 1, 0, 1, -2.5, 2.5, 0.2, 1.75),
    F = map(0, 1, 2, 1, -1.1, 1.1, 0.2, 1.75),
    R = map(0, 1, 2, -1, -1.1, 1.1, 0.2, 1.75),
    Tp = map(0, 2, 1, 1, -1.1, 1.1, -2.5, 2.5),
    e = 0.014,
    g = (f, p, q) => {
      const l = (v) => clamp(v, -2.5, 2.5);
      return [l((f(p + e, q) - f(p - e, q)) / (2 * e)), l((f(p, q + e) - f(p, q - e)) / (2 * e))];
    };
  return {
    X: (y, z, s) => {
      const [dz, dy] = g(S, z, y);
      return [V(s * S(z, y), y, z), V(s, -dy, -dz).normalize()];
    },
    F: (x, y) => {
      const [dx, dy] = g(F, x, y);
      return [V(x, y, F(x, y)), V(-dx, -dy, 1).normalize()];
    },
    R: (x, y) => {
      const [dx, dy] = g(R, x, y);
      return [V(x, y, -R(x, y)), V(-dx, -dy, -1).normalize()];
    },
    T: (x, z) => {
      const [dx, dz] = g(Tp, x, z);
      return [V(x, Tp(x, z), z), V(-dx, 1, -dz).normalize()];
    },
  };
}
// Piese modelate 3D; fiecare vertex e legat de 3 puncte ale tablei și se îndoaie odată cu ea
function kit() {
  if (KIT) return KIT;
  const sf = surface(SHELL),
    sets = {},
    P = SHELL.attributes.position.array,
    L = lerp,
    bk = {};
  for (let k = 0; k < P.length; k += 3) (bk[Math.floor(P[k + 2] * 10)] ??= []).push(k);
  const bind = (p) => {
    const b = [
        [9, 0],
        [9, 0],
        [9, 0],
      ],
      z = Math.floor(p.z * 10);
    for (let i = -1; i < 2; i++)
      for (const k of bk[z + i] || []) {
        const d = (P[k] - p.x) ** 2 + (P[k + 1] - p.y) ** 2 + (P[k + 2] - p.z) ** 2;
        if (d < b[2][0]) {
          b[2] = [d, k];
          b.sort((x, y) => x[0] - y[0]);
        }
      }
    let w = b.map((x) => 1 / (x[0] + 1e-5)),
      s = w[0] + w[1] + w[2];
    return [b[0][1], b[1][1], b[2][1], w[0] / s, w[1] / s, w[2] / s];
  };
  const patch = (set, nu, nv, fn, h, edge = 0.014) => {
    const S = (sets[set] ??= { p: [], ix: [], b: [] }),
      b0 = S.p.length / 3,
      w = nu + 3;
    for (let j = -1; j <= nv + 1; j++)
      for (let i = -1; i <= nu + 1; i++) {
        const u = clamp(i / nu, 0, 1),
          v = clamp(j / nv, 0, 1),
          out = i < 0 || j < 0 || i > nu || j > nv,
          [p, n] = fn(u, v);
        p.addScaledVector(n, out ? -edge : typeof h == 'function' ? h(u, v) : h);
        S.p.push(p.x, p.y, p.z);
        S.b.push(...bind(p));
      }
    for (let j = 0; j < nv + 2; j++)
      for (let i = 0; i < nu + 2; i++) {
        const a = b0 + j * w + i;
        S.ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
  };
  const F = (set, x0, x1, y0, y1, h, nu = 14, nv = 2) =>
      patch(set, nu, nv, (u, v) => sf.F(L(x0, x1, u), L(y0, y1, v)), h),
    R = (set, x0, x1, y0, y1, h, nu = 14, nv = 2) => patch(set, nu, nv, (u, v) => sf.R(L(x0, x1, u), L(y0, y1, v)), h),
    X = (set, s, z0, z1, y0, y1, h, nu = 14, nv = 2) =>
      patch(set, nu, nv, (u, v) => sf.X(L(y0, y1, v), L(z0, z1, u), s), h),
    dome = (a) => (u, v) => a[0] + a[1] * Math.sin(u * 3.1416) * Math.sin(v * 3.1416),
    bl = (z) => L(0.97, 1.06, sm(1.2, -2, z)) + 0.012;
  for (const s of [1, -1]) {
    for (const w of WZ)
      patch(
        'black',
        30,
        4,
        (u, v) => {
          const a = L(-0.13, 3.27, u),
            q = L(0.424, 0.5, v);
          return sf.X(Math.max(0.272, 0.37 + q * Math.sin(a)), w + q * Math.cos(a), s);
        },
        (u, v) => 0.01 + 0.016 * Math.sin(v * 3.1416),
      );
    X('black', s, -0.95, 0.93, 0.272, 0.362, (u, v) => 0.014 + 0.014 * Math.sin(v * 2.2), 20, 4);
    X('dark', s, -0.93, 0.91, 0.388, 0.4, 0.004);
    const D = s > 0 ? 'door' : 'chrome';
    X(D, s, -0.055, 0.145, 0.85, 0.878, (u, v) => 0.012 + 0.016 * Math.sin(u * 3.1416) ** 0.4, 12, 3);
    X('chrome', s, -1.05, -0.85, 0.864, 0.892, (u, v) => 0.012 + 0.016 * Math.sin(u * 3.1416) ** 0.4, 12, 3);
    for (const [set, a, b, n] of [
      [D, -0.09, 0.93, 18],
      ['chrome', -1.98, -0.11, 30],
    ])
      patch(
        set,
        n,
        2,
        (u, v) => {
          const z = L(a, b, u);
          return sf.X(bl(z) + v * 0.018, z, s);
        },
        (u, v) => 0.004 + 0.006 * Math.sin(v * 3.1416),
        0.008,
      );
    // faruri: carcasă neagră lucioasă, trei module LED cu lentilă, semnalizare
    patch('gloss', 18, 6, (u, v) => sf.F(s * L(0.4, 0.815, u), L(0.596, 0.712, v) + 0.016 * u), 0.005);
    for (let k = 0; k < 3; k++) {
      const c = 0.468 + k * 0.112;
      patch(
        'white',
        8,
        6,
        (u, v) => sf.F(s * L(c - 0.041, c + 0.041, u), L(0.622, 0.688, v) + (0.016 * (c - 0.4)) / 0.41),
        dome([0.01, 0.022]),
      );
    }
    F('amber', s * 0.775, s * 0.808, 0.63, 0.7, 0.012, 3, 4);
    F('dark', s * 0.6, s * 0.8, 0.39, 0.515, 0.003, 10, 5);
    F('gloss', s * 0.645, s * 0.765, 0.425, 0.48, dome([0.008, 0.012]), 6, 4);
    F('black', s * 0.585, s * 0.6, 0.385, 0.52, 0.02, 1, 5);
    // stopuri
    patch(
      'red',
      14,
      6,
      (u, v) => sf.R(s * L(0.545, 0.86, u), L(0.85, 0.962, v)),
      (u, v) => 0.012 + 0.012 * Math.sin(v * 3.1416),
    );
    for (let k = 0; k < 2; k++) R('gloss', s * 0.56, s * 0.845, 0.883 + k * 0.036, 0.889 + k * 0.036, 0.027, 14, 1);
    R('gloss', s * 0.57, s * 0.8, 0.8, 0.832, 0.007);
    R('amber', s * 0.6, s * 0.78, 0.808, 0.824, 0.012, 8, 1);
  }
  F('gloss', -0.85, 0.85, 0.728, 0.772, 0.005, 46, 3);
  F('white', -0.845, 0.845, 0.744, 0.758, 0.014, 46, 2);
  F('dark', -0.565, 0.565, 0.392, 0.528, 0.003, 28, 5);
  for (let k = 0; k < 5; k++) F('gloss', -0.555, 0.555, 0.402 + k * 0.0265, 0.411 + k * 0.0265, 0.024, 26, 1);
  for (let k = -4; k < 5; k++) F('gloss', k * 0.12 - 0.004, k * 0.12 + 0.004, 0.396, 0.524, 0.019, 1, 5);
  R('red', -0.56, 0.56, 0.918, 0.944, (u, v) => 0.012 + 0.006 * Math.sin(v * 3.1416), 34, 3);
  for (const [Q, y, s] of [
    [F, 0.575, 1],
    [R, 0.7, -1],
  ]) {
    Q('dark', -0.272, 0.272, y - 0.063, y + 0.063, 0.006, 10, 3);
    Q('plate', -0.258, 0.258, y - 0.052, y + 0.052, 0.013, 10, 3);
    const a = s * -0.258,
      b = s * -0.226;
    Q('blue', a, b, y - 0.052, y + 0.052, 0.0145, 1, 3);
  }
  R('dark', -0.6, 0.6, 0.345, 0.485, 0.003, 24, 5);
  for (let k = -3; k < 4; k++) R('black', k * 0.15 - 0.011, k * 0.15 + 0.011, 0.335, 0.485, 0.05, 1, 5);
  for (const x0 of [-0.6, -0.02])
    patch('dark', 22, 2, (u, v) => sf.T(x0 + u * 0.56, 0.985 - 0.045 * u + v * 0.013), 0.016, 0.004);
  patch(
    'black',
    30,
    3,
    (u, v) => sf.T(L(-0.57, 0.57, u), L(-1.8, -1.9, v)),
    (u, v) => 0.006 + 0.03 * v * Math.sin(u * 3.1416) ** 0.25,
  );
  KIT = {};
  for (const k in sets) {
    const S = sets[k],
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(S.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(S.p.length).fill(1), 3));
    g.setIndex(S.ix);
    g.computeVertexNormals();
    KIT[k] = { g, b: Float32Array.from(S.b) };
  }
  return KIT;
}
let KMS;
const KM = (c, ro, me, o = {}) => {
    const m = new T.MeshPhysicalMaterial({ color: c, roughness: ro, metalness: me, side: 2, ...o });
    if (o.emissive) {
      m.vertexColors = true;
      m.onBeforeCompile = lampa;
    }
    return m;
  },
  lampa = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=.25+.75*vColor;');
  };
const NZ = () => {
  if (!NZ.a) {
    const b = SHELL.attributes.position.array,
      n = b.length / 3;
    NZ.a = new Float32Array(n);
    NZ.b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      NZ.a[i] = noise(b[i * 3] * 4 + 3, b[i * 3 + 1] * 5 + b[i * 3 + 2] * 3);
      NZ.b[i] = noise(b[i * 3] * 11, b[i * 3 + 1] * 12 + b[i * 3 + 2] * 9);
    }
  }
  return NZ;
};
function paint(color, det, u, mode, bk) {
  const m = new T.MeshPhysicalMaterial({
    transparent: !bk,
    color,
    metalness: 0.35,
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: bk ? 1.2 : 1.15,
    side: bk ? 1 : 0,
  });
  if (bk) m.defines = { ...m.defines, INNER: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { det: { value: det }, mode });
    s.vertexShader =
      'attribute vec4 rest;attribute float dmg;varying vec4 rp;varying float vd;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrp=rest;vd=dmg;');
    s.fragmentShader =
      `varying vec4 rp;varying float vd;uniform sampler2D det;uniform float brk,dirt,mode;uniform float pol;uniform sampler2D pt;float gA;float gM,gR,gC,crs;vec3 gE;
 float st(float e,float v){float w=fwidth(v)*.75+1e-5;return smoothstep(e-w,e+w,v);}
 float bx(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return 1.-st(0.,length(max(q,0.))+min(max(q.x,q.y),0.)-r);}
 float ln(float v,float w){return 1.-smoothstep(w,w+fwidth(v)*1.2+.002,abs(v));}\n` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
  float ax=abs(rp.x),y=rp.y,z=rp.z,U=rp.w;vec3 base=diffuseColor.rgb;gM=.35;gR=.38;gC=1.;gE=vec3(0.);
  gA=1.;
  float w1=length(vec2(z-1.43,y-.37)),w2=length(vec2(z+1.45,y-.37)),wa=min(w1,w2);if(wa<.425&&ax>.5&&y<.9)discard;
  float side=step(1.2,U)*step(U,5.);
  float se=max(ln(z-1.02,.004)*step(.42,y),max(ln(z+.1,.004)*step(.36,y),ln(z+1.16-max(0.,.75-y)*.7,.004)*step(.5,y)))*step(1.5,U)*step(U,6.)*step(-1.9,z);
  se=max(se,ln(y-.4,.003)*side*step(z,1.02)*step(-1.1,z));
  se=max(se,(ln(ax-.74+max(0.,z-1.7)*.12,.004)*step(1.02,z)*step(z,2.2)+ln(z-2.2,.004)*step(ax,.7))*step(5.2,U));
  se=max(se,(ln(ax-.72,.004)*step(.5,y)+ln(y-.5,.004)*step(ax,.72))*step(z,-2.12));
  base*=1.-.93*clamp(se,0.,1.);
  float pl=max(max(1.-st(.47,wa)*1.,(1.-st(.355,y))),0.)*step(U,4.);base=mix(base,vec3(.022),pl);gR=mix(gR,.75,pl);gC*=1.-pl;gM*=1.-pl;
  float gl=0.;float ws=z<.3?0.:0.;
  float zf=mix(.98,.33,clamp((y-1.08)/.44,0.,1.)),zr=mix(-2.12,-1.8,clamp((y-1.1)/.42,0.,1.));
  gl=max(gl,st(5.13,U)*(1.-st(5.86,U))*(1.-st(zf-.1,z))*st(zr+.1,z)*step(1.03,y));
  float pil=gl*max(bx(vec2(z,0.),vec2(-.1,0.),vec2(.045,1.),.0),bx(vec2(z,0.),vec2(-1.17,0.),vec2(.035,1.),.0));
  float top=st(6.12,U);gl=max(gl,top*(1.-st(1.0,z))*st(.34,z));gl=max(gl,top*(1.-st(-1.88,z))*st(-2.19,z));gl=max(gl,st(6.5,U)*(1.-st(.18,z))*st(-1.5,z));
  float dr=step(0.,rp.x)*step(1.75,U)*step(U,6.)*step(-.1,z)*step(z,y>1.08?zf:1.02)*step(.36,y);if(mode>1.5&&dr<.5)discard;if(mode>.5&&mode<1.5&&dr>.5)discard;
  vec4 ck=texture2D(det,rp.zy*1.3+rp.xx*.7);
  if(gl>.01){float cr=smoothstep(.03,.12,vd)*smoothstep(.72,.86,ck.g);base=mix(base,mix(vec3(.006,.008,.009),vec3(.55,.6,.62),cr),gl);gR=mix(gR,mix(.03,.6,cr),gl);gM=mix(gM,0.,gl);base=mix(base,vec3(.004),pil);gR=mix(gR,.2,pil);gA=mix(1.,mix(U>6.5&&z<.18&&z>-1.5?.8:.38,.75,cr),gl*(1.-pil));}
  // colantări de poliție: dungă albastră cu text pe laterale și capotă, fir galben dedesubt
  if(pol>.5&&gl<.5){float sd=smoothstep(.45,.6,abs(rp.x)/.95)*step(z,2.05)*step(-2.1,z),bl=smoothstep(.565,.575,y)*smoothstep(.785,.775,y)*sd;vec2 tq=vec2((rp.x>0.?.62-z:z+.98)/1.6,(y-.575)/.2);float tx=tq.x>0.&&tq.x<1.&&tq.y>0.&&tq.y<1.?texture2D(pt,tq).r:0.;base=mix(base,mix(vec3(.010,.045,.30),vec3(.92),tx),bl);base=mix(base,vec3(.80,.52,.02),smoothstep(.525,.532,y)*smoothstep(.558,.551,y)*sd);if(y>.84&&z>1.15)base=mix(base,vec3(.010,.045,.30),smoothstep(.40,.39,abs(rp.x)));}
  float sc=smoothstep(.22,.85,vd+(ck.r-.5)*.5)*(1.-gl)*.55;base*=1.-.3*smoothstep(.1,.6,vd)*(1.-gl)*ck.g;base=mix(base,mix(vec3(.03),vec3(.27,.27,.275),ck.b),sc*.85);gR=mix(gR,.6,sc);gC*=1.-sc;
  float dt=dirt*smoothstep(1.,.3,y+(ck.a-.5)*.5)*(.5+ck.r*.7);base=mix(base,vec3(.17,.14,.1),clamp(dt,0.,.8));gR=mix(gR,.95,clamp(dt,0.,1.));gC*=1.-clamp(dt,0.,1.);
  float cr1=y-.845-.03*sin(z*.9),cr2=y-.5-.05*z;crs=side*(1.-gl)*(exp(-cr1*cr1*900.)*sign(cr1)*.34+exp(-cr2*cr2*700.)*sign(cr2)*.22)*step(wa*0.+.47,wa);
  base+=diffuseColor.rgb*pow(texture2D(det,rp.zy*37.).b,9.)*.5*(1.-gl)*gC;
  
#ifdef INNER
{if(gl>.5&&pil<.5)discard;base=mix(vec3(.05,.052,.056),vec3(.17,.165,.155),step(6.,U));gC=0.;gR=.95;gM=0.;gE=vec3(0.);gA=1.;crs=0.;}
#endif

  diffuseColor=vec4(base,gA);`,
        )
        .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*crs);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=gC;');
  };
  return m;
}
const merge = (list, mat) =>
  new T.Mesh(
    mergeGeometries(
      list.map(([g, m]) => {
        const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
        for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
        return q;
      }),
    ),
    mat,
  );
let WG;
function wheel() {
  if (!WG) {
    const O = new T.Object3D(),
      M = (x = 0, y = 0, z = 0, a = 0, b = 0, c = 0) => {
        O.position.set(x, y, z);
        O.rotation.set(a, b, c);
        O.updateMatrix();
        return O.matrix.clone();
      },
      v2 = (l) => l.map((a) => new T.Vector2(...a)),
      A = [],
      B = [],
      C = [];
    A.push([
      new T.LatheGeometry(
        v2([
          [0.245, -0.112],
          [0.3, -0.124],
          [0.34, -0.122],
          [0.36, -0.106],
          [0.367, -0.085],
          [0.367, -0.036],
          [0.361, -0.034],
          [0.361, -0.026],
          [0.367, -0.024],
          [0.367, 0.024],
          [0.361, 0.026],
          [0.361, 0.034],
          [0.367, 0.036],
          [0.367, 0.085],
          [0.36, 0.106],
          [0.34, 0.122],
          [0.3, 0.124],
          [0.245, 0.112],
        ]),
        44,
      ).rotateZ(Math.PI / 2),
      M(),
    ]);
    const tr = new T.BoxGeometry(0.062, 0.01, 0.021);
    for (let i = 0; i < 52; i++)
      for (const s of [-1, 1]) {
        const a = ((i + (s > 0 ? 0.5 : 0)) / 52) * 6.2832;
        A.push([tr, M(s * 0.083, Math.cos(a) * 0.3675, Math.sin(a) * 0.3675, a, s * 0.28, 0)]);
      }
    B.push(
      [
        new T.LatheGeometry(
          v2([
            [0.25, -0.11],
            [0.232, -0.085],
            [0.226, 0.06],
            [0.238, 0.098],
            [0.252, 0.112],
            [0.262, 0.112],
            [0.262, 0.1],
          ]),
          44,
        ).rotateZ(-Math.PI / 2),
        M(),
      ],
      [new T.CylinderGeometry(0.044, 0.058, 0.045, 20).rotateZ(-Math.PI / 2), M(0.088)],
    );
    const sp = new T.BoxGeometry(0.028, 0.205, 0.03),
      p = sp.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) > 0 ? 1 : 0;
      p.setX(i, p.getX(i) + (t ? 0.018 : 0));
      p.setZ(i, p.getZ(i) * (t ? 1.15 : 0.85));
    }
    sp.computeVertexNormals();
    for (let i = 0; i < 5; i++)
      for (const k of [-0.19, 0.19]) {
        const a = i * 1.2566 + k;
        B.push([sp, M(0.078, Math.cos(a) * 0.142, Math.sin(a) * 0.142, a)]);
      }
    C.push(
      [new T.CylinderGeometry(0.172, 0.172, 0.022, 36).rotateZ(Math.PI / 2), M(0.012)],
      [new T.CylinderGeometry(0.095, 0.095, 0.06, 24).rotateZ(Math.PI / 2), M(0.02)],
    );
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.63;
      C.push([
        new T.CylinderGeometry(0.0095, 0.0095, 0.02, 6).rotateZ(Math.PI / 2),
        M(0.108, Math.cos(a) * 0.03, Math.sin(a) * 0.03),
      ]);
    }
    WG = [
      merge(A, new T.MeshStandardMaterial({ color: 0x121314, roughness: 0.86 })),
      merge(B, new T.MeshStandardMaterial({ color: 0x9aa0a5, metalness: 0.95, roughness: 0.24, side: 2 })),
      merge(C, new T.MeshStandardMaterial({ color: 0x55585a, metalness: 0.9, roughness: 0.42 })),
    ];
  }
  const g = new T.Group();
  WG.forEach((m, i) => {
    const x = m.clone();
    x.castShadow = i < 2;
    g.add(x);
  });
  return g;
}
const q0 = new T.Quaternion(),
  a1 = V(),
  a2 = V(),
  a3 = V(),
  a4 = V(),
  a5 = V(),
  a6 = V(),
  F = V(),
  TQ = V();
let INT;
function interior() {
  if (INT) return INT;
  const g = new T.Group(),
    M = (c, r, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: 1.3 }),
    le = M(0x2a2826, 0.62),
    li = M(0x8b7f70, 0.7),
    dk = M(0x121314, 0.75),
    al = M(0xa7a9aa, 0.35, 0.9),
    A = (q, m, x, y, z, rx = 0, p = g) => {
      const o = new T.Mesh(q, m);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    };
  const pad = (w, h, d, r) => {
    const s = new T.Shape(),
      a = w / 2 - r,
      b = h / 2 - r;
    s.absarc(a, b, r, 0, 1.571);
    s.absarc(-a, b, r, 1.571, 3.1416);
    s.absarc(-a, -b, r, 3.1416, 4.712);
    s.absarc(a, -b, r, 4.712, 6.2832);
    return new T.ExtrudeGeometry(s, {
      depth: d - 0.05,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 3,
      curveSegments: 6,
    }).translate(0, 0, -(d - 0.05) / 2);
  };
  for (const s of [1, -1]) {
    A(pad(0.46, 0.46, 0.13, 0.07), le, s * 0.38, 0.46, -0.28, Math.PI / 2 - 0.12);
    A(pad(0.44, 0.6, 0.12, 0.09), le, s * 0.38, 0.82, -0.6, -0.24);
    A(pad(0.24, 0.17, 0.09, 0.05), le, s * 0.38, 1.24, -0.7, -0.2);
    for (const k of [1, -1]) {
      A(new T.CapsuleGeometry(0.045, 0.42, 4, 8), li, s * 0.38 + k * 0.21, 0.8, -0.55, -0.24);
      A(new T.CapsuleGeometry(0.04, 0.3, 4, 8), li, s * 0.38 + k * 0.21, 0.5, -0.27, 1.45);
    }
    A(new T.BoxGeometry(0.4, 0.22, 0.44), dk, s * 0.38, 0.3, -0.28);
  }
  A(pad(1.3, 0.46, 0.14, 0.07), le, 0, 0.5, -1.2, Math.PI / 2 - 0.12);
  A(pad(1.3, 0.6, 0.12, 0.08), le, 0, 0.84, -1.52, -0.28);
  A(pad(0.22, 0.42, 0.95, 0.05), dk, 0, 0.44, -0.05);
  A(new T.BoxGeometry(1.7, 0.04, 3), dk, 0, 0.27, -0.4);
  A(pad(1.62, 0.2, 0.42, 0.07), dk, 0, 0.9, 0.74);
  A(new T.BoxGeometry(1.56, 0.035, 0.02), li, 0, 0.88, 0.515);
  A(new T.BoxGeometry(1.56, 0.006, 0.024), al, 0, 0.862, 0.515);
  A(new T.BoxGeometry(1.62, 0.3, 0.3), dk, 0, 0.68, 0.85);
  const sc = document.createElement('canvas');
  sc.width = 512;
  sc.height = 320;
  const x = sc.getContext('2d');
  x.fillStyle = '#0d1418';
  x.fillRect(0, 0, 512, 320);
  x.strokeStyle = '#33545c';
  x.lineWidth = 16;
  x.beginPath();
  x.moveTo(230, 320);
  x.bezierCurveTo(260, 200, 420, 240, 400, 120);
  x.bezierCurveTo(390, 40, 300, 60, 290, 0);
  x.stroke();
  x.strokeStyle = '#5fd0e6';
  x.lineWidth = 7;
  x.stroke();
  x.fillStyle = '#e9f3f5';
  x.font = '600 44px sans-serif';
  x.fillText('Lac 1,2 km', 24, 60);
  x.font = '28px sans-serif';
  x.fillText('86%', 24, 290);
  x.fillStyle = '#69d18a';
  x.fillRect(96, 270, 86, 20);
  const tx = new T.CanvasTexture(sc);
  tx.colorSpace = T.SRGBColorSpace;
  A(new T.BoxGeometry(0.37, 0.24, 0.02), dk, 0, 1.0, 0.47, 0.16);
  A(new T.PlaneGeometry(0.35, 0.22).rotateY(Math.PI), new T.MeshBasicMaterial({ map: tx }), 0, 1.0, 0.457, 0.16);
  A(pad(0.2, 0.05, 0.02, 0.02), dk, 0, 1.43, 0.22); // contopite pe materiale
  g.updateMatrixWorld(true);
  const by = new Map();
  for (const o of g.children) {
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push([o.geometry, o.matrix]);
  }
  const G = new T.Group();
  for (const [m, l] of by) {
    const x = merge(l, m);
    x.castShadow = x.receiveShadow = true;
    G.add(x);
  }
  return (INT = { g: G, A, dk, al, le });
}
function steering() {
  const { A, dk, al, le } = interior(),
    w = new T.Group();
  A(new T.TorusGeometry(0.18, 0.0165, 10, 40), le, 0, 0, 0, 0, w);
  A(new T.CylinderGeometry(0.06, 0.05, 0.05, 20).rotateX(Math.PI / 2), dk, 0, 0, 0.01, 0, w);
  for (const r of [0, Math.PI, -Math.PI / 2]) {
    const o = A(new T.BoxGeometry(0.13, 0.035, 0.018), al, Math.cos(r) * 0.115, Math.sin(r) * 0.115, 0.012, 0, w);
    o.rotation.z = r;
  }
  const h = new T.Group();
  h.position.set(0.38, 0.95, 0.17);
  h.rotation.x = 0.42;
  h.add(w);
  A(new T.CylinderGeometry(0.03, 0.035, 0.42, 10).rotateX(Math.PI / 2), dk, 0, 0, 0.22, 0, h);
  return { h, w };
}
const glareTex = () => {
  if (glareTex.t) return glareTex.t;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.18, '#dfeaffcc');
  g.addColorStop(0.5, '#9fc0ff33');
  g.addColorStop(1, '#0000');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (glareTex.t = new T.CanvasTexture(c));
};
const M0 = 1950,
  IX = 3700,
  IY = 4100,
  IZ = 1050,
  W0 = V(),
  W1 = V(),
  W2 = V(),
  W3 = V(),
  W4 = V(),
  W5 = V(),
  W6 = V(),
  FT = V(),
  TT = V();
export { glareTex };
// două mașini lovite deodată își îndoaie tabla în cadre diferite, ca să nu sară imaginea
let lcar = null,
  lt0 = 0;
export const liber = (c) => {
  const n = performance.now();
  if (lcar !== c && n - lt0 < 9) return false;
  lcar = c;
  lt0 = n;
  return true;
};
let POL = null;
const politie = () => {
  if (POL) return POL;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 512, 64);
  x.fillStyle = '#fff';
  x.font = '700 60px "Barlow Condensed","Arial Narrow",sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.letterSpacing = '14px';
  x.fillText('POLIȚIA', 256, 35, 490);
  POL = new T.CanvasTexture(c);
  POL.anisotropy = 8;
  return POL;
};
export class Car {
  constructor(scene, det, color, fx) {
    this.scene = scene;
    this.fx = fx;
    this.dims();
    this.look(scene, det, color);
    this.p = V();
    this.q = new T.Quaternion();
    this.p0 = V();
    this.q0 = new T.Quaternion();
    this.rp = V();
    this.rq = new T.Quaternion();
    this.v = V();
    this.w = V();
    this.thr = this.brk = this.str = this.hb = 0;
    this.steer = 0;
    this.sp = 0;
    this.beta = 0;
    this.dr = 0;
    this.slip = 0;
    this.scrape = 0;
    this.dmg = 0;
    this.hf = this.HF;
    this.hr = this.HR;
    this.flash = 0;
    this.cool = 0;
    this.ground = 0;
    this.dt = 1 / 240;
    this.pend = null;
    this.ac = V();
    this.up = V(0, 1, 0);
    this.fw = V(0, 0, 1);
    this.rt = V(1, 0, 0);
  }
  // dimensiunile acestui model; mașina jucătorilor are altele
  dims() {
    this.HF = this.HR = 2.36;
    this.HW = 0.95;
    this.WR = WR;
    this.WZZ = WZ;
    this.top = 1.6;
    this.PT = PT;
    this.SEAT = [0.38, 0.02, -0.36];
    this.DOOR = [1.45, 0.25];
    this.EYE = [0.38, 1.27, -0.2];
    this.FRONT = [0, 1.2, 1.25];
    this.SW = [0.38, 0.95, 0.17, 0.175, 0.9];
    this.PED = [
      [0.49, 0.42, 0.46],
      [0.29, 0.43, 0.5],
    ];
    this.HND = null;
  }
  lod() {}
  bang() {}
  look(scene, det, color) {
    const fx = this.fx;
    this.u = { brk: { value: 0 }, dirt: { value: 0 }, pol: { value: 0 }, pt: { value: politie() } };
    if (!SHELL) {
      SHELL = shellGeo();
      SHELL.boundingSphere = new T.Sphere(V(0, 0.8, 0), 3.3);
    }
    this.g = new T.Group();
    scene.add(this.g);
    this.in = new T.Group();
    this.in.position.y = -COM;
    this.g.add(this.in);
    const g = SHELL.clone();
    this.base = SHELL.attributes.position.array;
    this.baseN = SHELL.attributes.normal.array;
    this.dm = { value: 0 };
    this.mat = paint(color, det, this.u, this.dm);
    this.shell = new T.Mesh(g, this.mat);
    this.shell.castShadow = true;
    this.in.add(this.shell);
    const sb = new T.Mesh(g, paint(color, det, this.u, this.dm, 1));
    sb.receiveShadow = true;
    this.in.add(sb);
    const blk = new T.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 }),
      mk = (q, m, x, y, z) => {
        const o = new T.Mesh(q, m);
        o.position.set(x, y, z);
        o.castShadow = true;
        this.in.add(o);
        return o;
      };
    const well = new T.CylinderGeometry(0.43, 0.43, 0.5, 20, 1, true).rotateZ(Math.PI / 2),
      wm = new T.MeshStandardMaterial({ color: 0x070707, roughness: 1, side: 1 });
    this.wells = [];
    for (const z of WZ)
      for (const s of [1, -1]) {
        const w = mk(well, wm, s * 0.66, 0.37, z);
        w.castShadow = false;
        this.wells.push(w);
      }
    mk(new T.BoxGeometry(1.0, 0.12, 2.9), blk, 0, 0.24, 0);
    this.blk = [1.45, -1.9].map((z) => mk(new T.BoxGeometry(1, 0.4, 0.7), blk, 0, 0.5, z));
    this.int = interior().g.clone();
    this.in.add(this.int);
    this.stw = steering();
    this.int.add(this.stw.h);
    this.bag = new T.Mesh(
      new T.SphereGeometry(0.27, 20, 14).scale(1, 1, 0.72),
      new T.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.95 }),
    );
    this.bag.position.set(0, 0, -0.19);
    this.bag.visible = false;
    this.stw.h.add(this.bag);
    this.bagT = 0;
    this.dg = new T.Group();
    this.dg.position.set(0.93, 0, 1.02);
    this.in.add(this.dg);
    this.dmat = paint(color, det, this.u, { value: 2 });
    this.dms = new T.Mesh(g, this.dmat);
    this.dms.position.copy(this.dg.position).negate();
    this.dms.castShadow = true;
    this.dms.visible = false;
    this.dg.add(this.dms);
    const db = new T.Mesh(g, paint(color, det, this.u, { value: 2 }, 1));
    this.dms.add(db);
    this.door = 0;
    const pm = new T.MeshPhysicalMaterial({
      color,
      metalness: 0.35,
      roughness: 0.38,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    });
    this.pm = pm;
    this.parts = [];
    const todoor = (o) => {
      o.position.sub(this.dg.position);
      this.dg.add(o);
    };
    if (!Car.mir) {
      const q = new T.SphereGeometry(0.125, 20, 14),
        a = q.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const z = a.getZ(i);
        a.setXYZ(i, a.getX(i) * 0.95, a.getY(i) * 0.62, z < -0.03 ? -0.03 : z * 0.75);
      }
      q.computeVertexNormals();
      Car.mir = [
        q,
        new T.CircleGeometry(0.1, 20).scale(1, 0.6, 1).rotateY(Math.PI).translate(0, 0, -0.034),
        new T.MeshStandardMaterial({ color: 0xaebcc7, metalness: 0.96, roughness: 0.03 }),
      ];
    }
    for (const s of [-1, 1]) {
      const m = mk(Car.mir[0], pm, s * 1.05, 1.11, 0.74);
      m.add(new T.Mesh(Car.mir[1], Car.mir[2]));
      this.parts.push({ m, l: V(s * 1.03, 1.1, 0.72), need: 0.16 });
      const mb = mk(new T.BoxGeometry(0.14, 0.032, 0.05), blk, s * 0.95, 1.07, 0.74);
      if (s > 0) {
        todoor(m);
        todoor(mb);
      }
      const r = mk(new T.CapsuleGeometry(0.016, 1.72, 4, 8).rotateX(Math.PI / 2), blk, s * 0.6, 1.605, -0.62);
      r.scale.y = 1.2;
    }
    const lip = (z) => {
      const n = 14,
        p = [],
        ix = [];
      for (let i = 0; i <= n; i++) {
        const x = (i / n - 0.5) * 1.66,
          b = z - Math.sign(z) * Math.pow(Math.abs(x) / 0.83, 3) * 0.3;
        for (const [y, o] of [
          [0.41, 0.012],
          [0.33, 0.05],
          [0.25, 0.03],
          [0.24, -0.12],
        ])
          p.push(x, y, b + Math.sign(z) * o);
      }
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 3; k++) {
          const a = i * 4 + k;
          ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      return g;
    };
    const bm = new T.MeshStandardMaterial({ color: 0x17191a, roughness: 0.65, side: 2 });
    for (const z of [2.37, -2.37]) {
      const l = lip(z);
      l.translate(0, 0, -z);
      this.parts.push({ m: mk(l, bm, 0, 0, z), l: V(0, 0.35, z), need: 0.2 });
    }
    const fin = mk(new T.ConeGeometry(0.07, 0.12, 4).scale(0.3, 1, 1.6), pm, 0, 1.665, -1.38);
    fin.rotation.x = -0.5;
    // farurile și stopurile sunt ale fiecărei mașini (se aprind separat), restul materialelor sunt comune
    KMS ??= {
      black: KM(0x18191a, 0.72, 0),
      dark: KM(0x060607, 0.8, 0),
      gloss: KM(0x08090a, 0.06, 0.1, { clearcoat: 1 }),
      chrome: KM(0xb9bdc0, 0.2, 0.95),
      plate: KM(0xe9e9e4, 0.4, 0),
      blue: KM(0x0b2f9a, 0.4, 0),
      amber: KM(0xff8a1a, 0.15, 0, { clearcoat: 1 }),
    };
    this.lw = KM(0xdfe6ea, 0.08, 0, { clearcoat: 1, emissive: 0xf2f7ff, emissiveIntensity: 2.6 });
    this.lr = KM(0x5a0505, 0.12, 0, { clearcoat: 1, emissive: 0xff1408, emissiveIntensity: 0.55 });
    this.kit = [];
    this.kg = new T.Group();
    this.in.add(this.kg);
    const K = kit();
    for (const k in K) {
      const q = K[k].g.clone();
      q.boundingSphere = SHELL.boundingSphere;
      const m = new T.Mesh(q, k == 'white' ? this.lw : k == 'red' ? this.lr : KMS[k == 'door' ? 'chrome' : k]);
      m.receiveShadow = true;
      m.castShadow = k == 'black';
      if (k == 'door') todoor(m);
      else this.kg.add(m);
      this.kit.push({ m, o: K[k].g.attributes.position.array, b: K[k].b });
    }
    this.gl = [1, -1].map((s) => {
      const m = new T.Sprite(
        new T.SpriteMaterial({
          map: glareTex(),
          blending: T.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          color: new T.Color(1.9, 2.05, 2.3),
        }),
      );
      m.position.set(s * 0.58, 0.66, 2.5);
      m.scale.setScalar(1.05);
      m.onBeforeRender = (r, s, cm) => {
        const e = m.matrixWorld.elements,
          g = this.g.matrixWorld.elements,
          x = cm.matrixWorld.elements[12] - e[12],
          y = cm.matrixWorld.elements[13] - e[13],
          z = cm.matrixWorld.elements[14] - e[14],
          d = (x * g[8] + y * g[9] + z * g[10]) / (Math.hypot(x, y, z) || 1);
        m.material.opacity = Math.pow(clamp(d, 0, 1), this.flash ? 2 : 4) * (this.flash ? 1 : 0.34);
      };
      m.visible = false;
      this.in.add(m);
      return m;
    });
    this.wh = [];
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? -1 : 1,
        w = wheel(),
        h = new T.Group();
      h.add(w);
      if (s < 0) w.rotation.y = Math.PI;
      this.in.add(h);
      this.wh.push({
        h,
        w,
        s,
        x: s * WX,
        z: WZ[i >> 1],
        y: WR,
        sp: 0,
        a: 0,
        on: 0,
        slip: 0,
        bend: 0,
        om: 0,
        c: 0,
        len: 0.1,
      });
    }
    // părțile care nu se mișcă față de caroserie nu-și mai recalculează matricea la fiecare cadru
    this.in.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    for (const o of [this.dg, this.stw.w, this.bag, ...this.blk, ...this.wells, ...this.wh.flatMap((k) => [k.h, k.w])])
      o.matrixAutoUpdate = true;
  }
  setDoor(v) {
    this.door = v;
    this.dm.value = v > 0.001 ? 1 : 0;
    this.dms.visible = v > 0.001;
    this.dg.rotation.y = -1.12 * v;
  }
  setColor(c) {
    this.mat.color.set(c);
    this.dmat.color.set(c);
    this.pm.color.set(c);
  }
  axes() {
    this.up.set(0, 1, 0).applyQuaternion(this.q);
    this.fw.set(0, 0, 1).applyQuaternion(this.q);
    this.rt.set(1, 0, 0).applyQuaternion(this.q);
  }
  // aduce și starea de desenare la zi, fără interpolare (după o mutare bruscă)
  snap() {
    this.p0.copy(this.p);
    this.q0.copy(this.q);
    this.rp.copy(this.p);
    this.rq.copy(this.q);
    this.axes();
    this.sync();
  }
  place(i, lat, dir) {
    i = along(i, 0);
    const r = road[i];
    this.p.set(r.x - r.tz * lat, r.h + COM + 0.05, r.z + r.tx * lat);
    const j = along(i, dir),
      r2 = road[j === i ? along(i, -dir) : j],
      up = j === i ? -1 : 1;
    a1.set(r.tx * dir, ((r2.h - r.h) / 2.5) * up, r.tz * dir).normalize();
    a2.set(0, 1, 0).cross(a1).normalize();
    a3.copy(a1).cross(a2);
    this.q.setFromRotationMatrix(new T.Matrix4().makeBasis(a2, a3, a1));
    this.v.set(0, 0, 0);
    this.w.set(0, 0, 0);
    this.steer = this.dr = this.beta = 0;
    for (const k of this.wh) k.om = 0;
    this.m?.reset();
    this.snap();
  }
  lat() {
    return (this.tb ??= new Tabla([-1.08, 0.15, -2.45], [1.08, 1.7, 2.45], -1.25, 1.05));
  }
  indoaie() {
    const g = this.LG?.[0] || this.shell.geometry,
      A = g.attributes;
    this.tb.bend(this.base, this.baseN, A.position.array, A.dmg.array);
    A.position.needsUpdate = A.dmg.needsUpdate = true;
    g.computeVertexNormals();
    this.refit();
  }
  repair() {
    this.tb?.reset();
    const g = this.LG?.[0] || this.shell.geometry;
    g.attributes.position.array.set(this.base);
    g.attributes.normal.array.set(this.baseN);
    g.attributes.dmg.array.fill(0);
    for (const k of ['position', 'normal', 'dmg']) g.attributes[k].needsUpdate = true;
    this.dmg = 0;
    this.hf = this.HF;
    this.hr = this.HR;
    this.pend = null;
    this.bagT = 0;
    this.bag.visible = false;
    this.u.dirt.value = 0;
    for (const p of this.parts) {
      p.m.visible = true;
      p.off = 0;
      p.hit = 0;
    }
    this.wh.forEach((w, i) => {
      w.bend = 0;
      w.off = 0;
      w.h.visible = true;
      w.z = WZ[i >> 1];
    });
    this.wells.forEach((w, i) => (w.position.z = WZ[i >> 1]));
    this.blk[0].position.z = 1.45;
    this.blk[1].position.z = -1.9;
    this.refit();
  }
  // piesele 3D urmează tabla; becurile din zonele strivite se sting
  refit() {
    const p = this.shell.geometry.attributes.position.array,
      b = this.base,
      D = this.shell.geometry.attributes.dmg.array;
    for (const { m, o, b: B } of this.kit) {
      const A = m.geometry.attributes,
        a = A.position.array,
        c = A.color.array;
      for (let i = 0, k = 0; i < a.length; i += 3, k += 6) {
        let x = 0,
          y = 0,
          z = 0,
          d = 0;
        for (let j = 0; j < 3; j++) {
          const e = B[k + j],
            w = B[k + 3 + j];
          x += (p[e] - b[e]) * w;
          y += (p[e + 1] - b[e + 1]) * w;
          z += (p[e + 2] - b[e + 2]) * w;
          d += D[e / 3] * w;
        }
        a[i] = o[i] + x;
        a[i + 1] = o[i + 1] + y;
        a[i + 2] = o[i + 2] + z;
        c[i] = c[i + 1] = c[i + 2] = d > 0.2 ? 0 : 1;
      }
      A.position.needsUpdate = A.color.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
  }
  velAt(r, o) {
    return o.copy(this.w).cross(r).add(this.v);
  }
  invI(t) {
    q0.copy(this.q).conjugate();
    t.applyQuaternion(q0);
    t.x /= IX;
    t.y /= IY;
    t.z /= IZ;
    return t.applyQuaternion(this.q);
  }
  impulse(r, j) {
    this.v.addScaledVector(j, 1 / M0);
    this.w.add(this.invI(a6.copy(r).cross(j)));
  }
  effM(r, n) {
    return 1 / M0 + this.invI(a5.copy(r).cross(n)).cross(r).dot(n);
  }
  // contact rigid; întoarce viteza de impact
  hit(pt, n, e = 0.1, mu = 0.45, ov = null, om = 0) {
    const r = pt.clone().sub(this.p),
      v = this.velAt(r, V());
    if (ov) v.sub(ov);
    const vn = v.dot(n);
    if (vn >= 0) return 0;
    const j = (-(1 + e) * vn) / (this.effM(r, n) + om);
    this.impulse(r, F.copy(n).multiplyScalar(j));
    this.lj = j;
    const t = v.addScaledVector(n, -vn),
      tl = t.length();
    if (tl > 0.05) {
      t.multiplyScalar(1 / tl);
      const jt = Math.min(mu * j, tl / this.effM(r, t));
      this.impulse(r, F.copy(t).multiplyScalar(-jt));
    }
    return -vn;
  }
  // Zona de deformare din față sau spate: forța crește cu strivirea, deci frânarea ține câteva zeci de milisecunde și consumă energia cinetică
  face(n) {
    const z = n.dot(this.fw);
    return z < -0.6 ? 1 : z > 0.6 ? -1 : 0;
  }
  force(sg, k = 1) {
    const c = sg > 0 ? this.HF - this.hf : this.HR - this.hr;
    return c < (sg > 0 ? 0.92 : 0.8) ? (sg > 0 ? 130e3 + 720e3 * c : 55e3 + 520e3 * c) * k : 0;
  }
  crush(sg, pen, lx, w) {
    if (sg > 0) this.hf -= pen;
    else this.hr -= pen;
    this.dmg = Math.min(1, this.dmg + pen * 1.05);
    const q = this.pend;
    if (q && (q[2] !== sg || Math.abs(q[0] - lx) > 0.35)) this.imprint(...q);
    this.pend = [lx, sg > 0 ? this.hf : this.hr, sg, w];
  }
  // amprenta obstacolului: tabla se înfășoară în jurul lui, capota se ridică, roata e împinsă în spate
  imprint(lx, cz, sg, wd) {
    const cr = 2.36 - cz;
    this.lat().front(lx, cz, sg, wd);
    if (sg > 0 && cr > 0.3) {
      const t = this.tb,
        o = t.o;
      for (let i = 0; i < t.st.length; i++)
        if (o[i * 3 + 2] > 0.3 && o[i * 3 + 2] < 1.05 && o[i * 3 + 1] > 1)
          t.st[i] = Math.max(t.st[i], Math.min(0.12, (cr - 0.25) * 0.4));
    }
    this.indoaie();
    for (const o of this.parts)
      if (!o.off && o.l.z * sg > 1.5 && cr > 0.1) {
        o.off = 1;
        o.m.visible = false;
        this.fx.debris(o.m, this.v, W6.copy(this.fw).multiplyScalar(-sg));
      }
    const bk = this.blk[sg > 0 ? 0 : 1];
    bk.position.z = sg > 0 ? Math.min(1.45, cz - 0.42) : Math.max(-1.9, 0.42 - cz);
    this.wh.forEach((k, i) => {
      const z0 = WZ[i >> 1];
      if (z0 * sg < 0 || Math.abs(k.x - lx) > wd + 0.4 || cz > 1.86) return;
      k.z = z0 - sg * (1.86 - cz) * 0.5;
      this.wells[i].position.z = k.z;
      k.bend = clamp((1.86 - cz) * 0.7, k.bend, 0.28);
      if (!k.off && cz < 1.55) {
        k.off = 1;
        k.h.visible = false;
        this.fx.debris(k.h, this.v, this.up);
      }
    });
    if (sg > 0 && cr > 0.1 && !this.bagT) this.bagT = 1e-3;
  }
  crash(pt, n, sp, soft = 1) {
    // deformează tabla în jurul punctului
    if (sp < 2.6) return;
    const s = Math.min(0.58, (sp - 2) * 0.036 * soft);
    q0.copy(this.q).conjugate();
    const l = pt.clone().sub(this.p).applyQuaternion(q0),
      d = n.clone().applyQuaternion(q0);
    l.y += COM;
    l.y = clamp(l.y, 0.3, 1.55);
    this.lat().dent(l.x, l.y, l.z, 0.5 + s * 1.5, d.x * s, d.y * s, d.z * s);
    this.indoaie();
    if (d.z < -0.6) this.hf = Math.max(1.7, this.hf - s * 0.7);
    if (d.z > 0.6) this.hr = Math.max(1.7, this.hr - s * 0.7);
    this.dmg = Math.min(1, this.dmg + s * 0.62);
    for (const o of this.parts) {
      const q = o.l.distanceTo(l);
      if (!o.off && q < 1.15) {
        o.hit = (o.hit || 0) + s;
        if (o.hit > o.need) {
          o.off = 1;
          o.m.visible = false;
          this.fx.debris(o.m, this.v, n);
        }
      }
    }
    for (const w of this.wh)
      if (Math.hypot(w.x - l.x, w.z - l.z) < 1) {
        w.bend = clamp(w.bend + s * 0.4, 0, 0.28);
        if (!w.off && w.bend > 0.17 && this.dmg > 0.4 && s > 0.2) {
          w.off = 1;
          w.h.visible = false;
          this.fx.debris(w.h, this.v, n);
        }
      }
    this.fx.crash(pt, n, sp, l.y > 0.95);
  }
  step(dt) {
    const WR = this.WR,
      PT = this.PT;
    this.dt = dt;
    this.cool -= dt;
    const { p, q, v, w, up, fw, rt } = this;
    this.p0.copy(p);
    this.q0.copy(q);
    this.axes();
    const sp = v.dot(fw),
      sl = v.dot(rt),
      vl = v.length(),
      av = Math.abs(sp),
      beta = (this.beta = vl > 3 && sp > 0.5 ? Math.atan2(sl, sp) : 0);
    this.sp = sp;
    // derapaj controlat: frâna de mână îl pornește, accelerația îl ține
    if (this.hb && vl > 6) this.dr = 1;
    else if (this.dr > 0 && !(Math.abs(beta) > 0.12 && this.thr > 0.2 && vl > 5))
      this.dr = Math.max(0, this.dr - dt * 1.8);
    const dr = this.dr;
    // direcția: unghi mai mic la viteză; în derapaj roțile din față se aliniază singure după mers, ca la o mașină reală
    // unghiul maxim e exact cât cere aderența la viteza asta, deci poți trage tare de volan la orice viteză
    const HY = this.hy ? 1 : 0,
      S2 = this.hy === 2,
      OM = S2 ? 8000 : HY ? 950 : 340,
      AY = S2 ? 60 : HY ? 27 : 15.5,
      mx = Math.min(0.7, (2.88 * AY) / Math.max(9, av * av) + lerp(0.2, 0.026, sm(18, 100, av))),
      tg = clamp(this.str * (mx + 0.12 * dr) + clamp(beta, -0.65, 0.65) * (0.2 + 0.62 * dr), -0.74, 0.74),
      rs = (mx * 6.2 * (Math.abs(tg) < Math.abs(this.steer) ? 1.5 : 1) + 2.6 * dr) * dt,
      bo = this.m && this.hb && this.thr > 0 && vl < 7;
    this.steer += clamp(tg - this.steer, -rs, rs);
    FT.set(0, -9.81 * M0, 0)
      .addScaledVector(v, -((HY ? 0.15 : 0.4) + (this.m && sp > 0 ? this.brk * (HY ? 0.5 : 0.95) : 0)) * vl - 14)
      .addScaledVector(up, -(HY ? Math.min(44000, 1.1 * vl * vl) : 0.85 * vl * vl));
    TT.copy(w);
    // efect giroscopic: -(w × Iw)
    {
      q0.copy(q).conjugate();
      const L = TT.applyQuaternion(q0),
        x = L.x,
        y = L.y,
        z = L.z;
      L.set(-(y * IZ * z - z * IY * y), -(z * IX * x - x * IZ * z), -(x * IY * y - y * IX * x)).applyQuaternion(q);
    }
    const pw =
        (this.dmg >= 1 ? 0 : 1 - 0.45 * this.dmg) * (this.tun ? this.tun.p : 1) * (HY ? (dr > 0.4 ? 1.6 : 11) : 1),
      M = this.m,
      W = this.wh,
      wv = M ? ((W[0].om + W[1].om + (W[2].om + W[3].om) * 2) / 6) * WR : 0,
      tot = M
        ? M.step(
            dt,
            this.thr,
            this.brk,
            sp,
            dr > 0.4 ? ((W[2].om + W[3].om) / 2) * WR : wv,
            dr,
            this.ground,
            pw,
            this.hb,
          )
        : this.thr < 0 && sp < -9
          ? 0
          : this.thr * Math.min(9000, 190000 / Math.max(3, av)) * pw,
      rear = bo ? 1 : 0.55 + 0.38 * dr,
      eb = M ? M.eb / 4 : !this.thr && av > 1.5 ? 700 * pw : 0,
      Iw = M ? 1.6 + 0.03 * M.rat * M.rat : 1.6;
    let ground = 0;
    this.slip = 0;
    for (let i = 0; i < 4; i++) {
      const k = this.wh[i];
      a1.set(k.x, 0.1 + WR - COM, k.z)
        .applyQuaternion(q)
        .add(p);
      const gx = a1.x,
        gz = a1.z,
        rl = Math.max(0, roadAt(gx, gz).l),
        h =
          heightAt(gx, gz) +
          (rl > 4.6
            ? noise(gx * 1.7, gz * 1.7) * 0.03 + noise(gx * 0.6, gz * 0.6) * 0.04
            : noise(gx * 0.9, gz * 0.9) * 0.004);
      normalAt(gx, gz, a2);
      const un = up.dot(a2),
        L = un > 0.25 ? ((a1.y - h) * a2.y) / un - WR : 9,
        c = 0.22 - L,
        drv = tot * (i < 2 ? 1 - rear : rear) * 0.5,
        om = k.om;
      k.on = 0;
      k.slip = 0;
      k.len = clamp(L, -0.06, 0.22);
      k.c = k.off ? 0 : clamp(c, 0, 0.3);
      if (c <= 0 || k.off) {
        k.om = clamp(
          om + (((drv - Math.sign(om) * Math.min(Math.abs(om) * 40, this.brk * 5200 + 30 + eb)) * WR) / Iw) * dt,
          -OM,
          OM,
        );
        k.sp = k.om;
        continue;
      }
      k.on = 1;
      ground++;
      const r = a3.set(gx, h, gz).sub(p),
        vel = this.velAt(r, a4),
        vn = vel.dot(a2);
      let N = c * 46000 - vn * 4700;
      if (c > 0.24) N += (c - 0.24) * 230000;
      N += (k.c - (this.wh[i ^ 1].c || 0)) * 19000;
      N = clamp(N, 0, 52000);
      const f = W0.copy(fw);
      if (i < 2) f.applyAxisAngle(up, this.steer);
      if (k.bend) f.applyAxisAngle(up, k.bend * 0.25 * k.s);
      f.addScaledVector(a2, -f.dot(a2)).normalize();
      const s = W1.copy(a2).cross(f);
      const mu =
          (rl < 4.4 ? 1.62 * (1 - 0.26 * VREME.w.value) : 1.0) *
          (M ? 1 + (HY ? 0.95 : 0.45) * this.brk * (sp > 0 ? 1 : 0) : 0.8) *
          (this.tun ? this.tun.g : 1) *
          (S2 ? 2.6 : HY ? 1.55 : 1) *
          clamp(1.06 - N * 0.0000105, 0.78, 1.06),
        vf = vel.dot(f),
        vs = vel.dot(s),
        cap = (M0 / 4 / dt) * 0.5,
        mN = mu * N + 1e-3;
      // frânare: proporțională cu apăsarea pe roată; în viraj lasă aderență pentru direcție (ABS + repartiție)
      let bk =
        this.brk * mN * 0.93 * (1 - 0.36 * Math.min(1, Math.abs(this.steer) / mx) * clamp(av / 8, 0, 1)) +
        (bo ? (i < 2 ? 16000 : 0) : i > 1 ? this.hb * 8200 : 0) +
        48 +
        (rl > 5 ? 170 : 0) +
        eb;
      if (!this.thr && !this.brk && av < 0.6) bk += 1500;
      const D = dr < 0.5 && !bo ? clamp(drv, -mN * 0.97, mN * 0.97) : drv,
        dem = D - Math.sign(vf) * Math.min(bk, Math.abs(vf) * cap),
        slp = om * WR - vf;
      let fx = dem,
        sld = 0;
      if (Math.abs(dem) <= mN && Math.abs(slp) < 0.8) k.om = vf / WR;
      else {
        sld = 1;
        const e = Math.abs(slp) < 0.8 ? Math.sign(dem) : Math.sign(slp);
        fx = e * 0.84 * mN;
        if (e * vf < 0) fx = e * Math.min(Math.abs(fx), Math.abs(vf) * cap);
        let o2 = om + (((D - Math.sign(om) * bk - fx) * WR) / Iw) * dt;
        if (om * o2 < 0 && !this.thr) o2 = 0;
        if ((o2 * WR - vf) * slp < 0 && Math.abs(dem) <= mN) o2 = vf / WR;
        k.om = clamp(o2, -OM, OM);
      }
      fx = clamp(fx, -mN, mN);
      const al = Math.atan2(vs, Math.abs(vf) + 1.2);
      let my = Math.sqrt(Math.max(0.05, 1 - (fx / mN) * (fx / mN))) * mN;
      if (sld) my = Math.max(my * 0.75, mN * (i > 1 && dr ? 0.46 : 0.4));
      let fy = -my * Math.sin(1.42 * Math.atan(12.5 * al));
      const cy = Math.abs(vs) * cap;
      fy = clamp(fy, -cy, cy);
      k.slip = Math.max(Math.abs(vs) - 1.6, sld ? Math.abs(k.om * WR - vf) * 0.5 - 0.6 : 0);
      k.gx = gx;
      k.gy = h;
      k.gz = gz;
      k.rl = rl;
      this.slip = Math.max(this.slip, k.slip);
      const W = W2.copy(a2).multiplyScalar(N).addScaledVector(f, fx).addScaledVector(s, fy);
      FT.add(W);
      r.addScaledVector(up, 0.13);
      TT.add(a6.copy(r).cross(W));
      k.sp = k.om;
      if (rl > 6 && av > 5) this.u.dirt.value = Math.min(0.75, this.u.dirt.value + dt * 0.006);
    }
    // controlul stabilității: ține mașina pe direcția cerută de volan; se retrage când derapezi intenționat
    if (ground > 2 && sp > 5 && dr < 1) {
      const lim = (S2 ? 58 : HY ? 26 : 15) / sp,
        rf = clamp((sp * Math.tan(this.steer)) / 2.88 / (1 + 0.0014 * sp * sp), -lim, lim);
      let Y = clamp((rf - w.dot(up)) * IY * 4.2, -12500, 12500);
      const e = Math.abs(beta) - 0.1;
      if (e > 0) Y += clamp(Math.sign(beta) * e * IY * 34, -17000, 17000);
      TT.addScaledVector(up, Y * (1 - dr));
    }
    // derapaj ținut: volanul alege unghiul (în viraj mai mare, contra mai mic), iar cuplul de girație îl urmărește; fără accelerație se stinge
    if (dr > 0 && ground > 1 && vl > 4 && sp > -2) {
      const b = sp > 0.5 ? beta : Math.atan2(sl, sp),
        d = Math.abs(b) > 0.06 ? -Math.sign(b) : Math.sign(this.str),
        a = clamp(this.str * d, -1, 1),
        bt = -d * (a > 0 ? lerp(0.4, 0.72, a) : lerp(0.4, 0, -a)) * (this.thr > 0.2 || this.hb ? 1 : 0.3),
        wp = (FT.x * v.z - FT.z * v.x) / (M0 * vl * vl);
      TT.addScaledVector(up, clamp((wp + 3.4 * (b - bt) - w.dot(up)) * IY * 5, -21000, 21000) * dr);
    }
    this.ground = ground;
    if (p.y - COM < WATER - 0.3) {
      const d = Math.min(1.5, WATER - (p.y - COM));
      FT.addScaledVector(v, -1500 * d);
      FT.y += d * 7000;
      TT.addScaledVector(w, -3000);
    }
    // 10.000 km/h: împingere de rachetă, frână pe măsură, iar mașina e ținută lipită de teren, altfel ar zbura la prima cocoașă
    if (S2) {
      const h = heightAt(p.x, p.z) + COM,
        gap = p.y - h;
      if (gap < 3) {
        if (this.thr > 0)
          FT.addScaledVector(fw, M0 * this.thr * Math.min(4200, 250 + av * 12) * Math.max(0, 1 - (av / 2790) ** 4));
        if (this.brk > 0 && vl > 1) FT.addScaledVector(v, (-M0 * this.brk * Math.min(3200, 40 + vl * 8)) / vl);
        const n = normalAt(p.x, p.z, W4),
          k = 1 - Math.exp(-dt * sm(60, 300, vl) * 90);
        if (k > 0) {
          v.addScaledVector(n, (clamp(-gap * 30, -90, 90) - v.dot(n)) * k);
          a1.copy(up).cross(n);
          q.premultiply(q0.set(a1.x * k * 0.5, a1.y * k * 0.5, a1.z * k * 0.5, 1).normalize());
          w.addScaledVector(rt, -w.dot(rt) * k).addScaledVector(fw, -w.dot(fw) * k);
        }
      }
    }
    v.addScaledVector(FT, dt / M0);
    w.add(this.invI(TT).multiplyScalar(dt));
    w.multiplyScalar(1 - dt * (ground ? 0.6 : 0.15));
    if (w.length() > 9) w.setLength(9);
    p.addScaledVector(v, dt);
    const wl = w.length();
    if (wl > 1e-5) q.premultiply(q0.setFromAxisAngle(a1.copy(w).multiplyScalar(1 / wl), wl * dt)).normalize();
    this.scrape = 0;
    for (let i = 0; i < PT.length; i += 3) {
      const y = PT[i + 1],
        pz = PT[i + 2],
        pt = W3.set(PT[i], y - COM, pz * (pz > 0 ? this.hf - 0.12 : this.hr - 0.12))
          .applyQuaternion(q)
          .add(p);
      if (y > this.top * 0.75 && up.y > 0.5) continue;
      const h = heightAt(pt.x, pt.z);
      if (pt.y < h) {
        const n = normalAt(pt.x, pt.z, W4),
          i = this.hit(pt, n, 0.08, 0.5);
        p.addScaledVector(n, (h - pt.y) * 0.25);
        this.scrape = Math.max(this.scrape, vl);
        if (i > (up.y > 0.7 && n.y > 0.8 ? 9 : 4) && this.cool < 0) {
          this.cool = 0.12;
          this.crash(pt, n, i, 0.8);
        }
      } else if (y < 1) {
        const r = roadAt(pt.x, pt.z),
          l = r.l,
          s = r.lat > 0 ? 1 : 0,
          id = r.i,
          rh = r.h;
        if (id >= 0 && road[id].rail[s] == 1 && l > 2.6 && l < 8 && pt.y < rh + 1.1 && pt.y > rh - 1.2) {
          // parapetul e un perete: cât timp mijlocul mașinii e de o parte, niciun colț nu rămâne de partea cealaltă
          const c = roadAt(p.x, p.z).l,
            din = c < 5.47,
            ad = din ? l - 4.95 : 6 - l;
          if (ad > 0) {
            const R = road[id],
              g = (din ? -1 : 1) * (s ? 1 : -1),
              n = W4.set(-R.tz * g, 0, R.tx * g),
              i = this.hit(pt, n, 0.12, 0.16);
            p.addScaledVector(n, Math.min(0.05, ad * 0.2));
            if (vl > 4 && i > 0.2) this.fx.sparks(pt, v, 3);
            this.scrape = Math.max(this.scrape, vl);
            if (i > 3 && this.cool < 0) {
              this.cool = 0.12;
              this.crash(pt, n, i * 0.9);
              this.fx.rail(pt, n, i);
              if (i > 36) for (let k = -1; k < 2; k++) road[along(id, k)].rail[s] = 2;
            }
          }
        }
      }
    }
  }
  solid(o) {
    // copac / stâncă: cilindru vertical
    const dx = o.x - this.p.x,
      dz = o.z - this.p.z,
      rr = 2.7 + o.r;
    if (o.r < 0 || dx * dx + dz * dz > rr * rr || this.p.y - COM > o.y + o.s * 10) return;
    q0.copy(this.q).conjugate();
    const l = V(dx, 0, dz).applyQuaternion(q0),
      c = V(clamp(l.x, -this.HW, this.HW), 0, clamp(l.z, -this.hr, this.hf)),
      n = V(c.x - l.x, 0, c.z - l.z);
    let d = n.length();
    if (d >= o.r) return;
    if (d < 1e-4) {
      const px = this.HW - Math.abs(l.x),
        pz = l.z > 0 ? this.hf - l.z : this.hr + l.z;
      if (px < pz) {
        n.set(-Math.sign(l.x), 0, 0);
        d = -px;
      } else {
        n.set(0, 0, -Math.sign(l.z));
        d = -pz;
      }
    } else n.multiplyScalar(1 / d);
    const pt = c.clone(),
      lz = n.z;
    pt.y = 0.62 - COM;
    pt.applyQuaternion(this.q).add(this.p);
    n.applyQuaternion(this.q);
    n.y = 0;
    n.normalize();
    if (Math.abs(lz) > 0.6) {
      const sg = l.z > 0 ? 1 : -1,
        k = 0.62 + Math.min(0.38, o.r * 0.45),
        f = this.force(sg, k),
        r = pt.clone().sub(this.p),
        vn = this.velAt(r, V()).dot(n);
      if (f && vn < 0) {
        this.impulse(r, F.copy(n).multiplyScalar(Math.min(f * this.dt, -vn / this.effM(r, n))));
        if (this.cool < 0 && -vn > 1.6) this.fx.crash(pt, n, -vn, -vn > 8);
        this.cool = 0.25;
        if (o.tree && f > 650e3 * o.s ** 3 && -vn > 2) {
          o.r = -1;
          this.fx.tree(o, n, -vn);
          return;
        }
        if (-vn > 0.8)
          this.crush(sg, Math.min(0.2, o.r - d), clamp(l.x, -this.HW, this.HW), Math.min(0.85, o.r * 0.75));
        else this.p.addScaledVector(n, (o.r - d) * 0.3);
        return;
      }
    }
    const i = this.hit(pt, n, 0.08, 0.3);
    this.p.addScaledVector(n, Math.min(0.2, (o.r - d) * 0.4));
    if (i > 2.6 && this.cool < 0.1) {
      this.cool = 0.2;
      this.crash(pt, n, i, 1.1);
    }
  }
  sync() {
    this.g.position.copy(this.rp);
    this.g.quaternion.copy(this.rq);
  }
  // a: cât din pasul următor de fizică a trecut; mașina se desenează lin la orice frecvență a ecranului
  anim(dt, a = 1) {
    if (this.pend && liber(this)) {
      this.imprint(...this.pend);
      this.pend = null;
    }
    if (this.net) {
      this.rp.copy(this.p);
      this.rq.copy(this.q);
    } else {
      this.rp.copy(this.p0).lerp(this.p, a);
      this.rq.copy(this.q0).slerp(this.q, a);
    }
    this.sync();
    this.stw.w.rotation.z = -this.steer * 7.5;
    this.lr.emissiveIntensity = this.brk > 0.05 && this.dmg < 1 ? 4.4 : SEARA ? 1.6 : 0.55;
    this.lw.emissiveIntensity = this.flash ? 14 : SEARA ? 5 : 2.6;
    for (const g of this.gl) {
      g.visible = this.dmg < 1 && (!!this.flash || SEARA) && this.hf > 2.1;
      if (SEARA) g.scale.setScalar(this.flash ? 1.05 : 0.5);
    }
    if (this.bagT) {
      this.bagT += dt;
      const t = this.bagT,
        k = t < 0.05 ? t / 0.05 : t < 0.35 ? 1 : Math.max(0.42, 1 - (t - 0.35) * 0.9);
      this.bag.visible = true;
      this.bag.scale.set(k, k * (t > 1 ? 0.8 : 1), Math.max(0.25, k));
    }
    for (let i = 0; i < 4; i++) {
      const k = this.wh[i],
        y = 0.1 + WR - k.len;
      k.vy = lerp(k.vy ?? y, y, Math.min(1, dt * 30));
      k.h.position.set(k.x, k.vy, k.z);
      k.h.rotation.set(0, i < 2 ? this.steer : 0, -k.s * k.bend, 'YXZ');
      k.a += k.sp * dt;
      k.w.rotation.x = (k.s < 0 ? -1 : 1) * (k.a % 6.28318);
    }
  }
}
const PT = [
  0.85, 0.27, 1, -0.85, 0.27, 1, 0.85, 0.27, -1, -0.85, 0.27, -1, 0.9, 0.95, 1, -0.9, 0.95, 1, 0.9, 0.95, -1, -0.9,
  0.95, -1, 0.6, 1.6, 0.1, -0.6, 1.6, 0.1, 0.6, 1.55, -0.6, -0.6, 1.55, -0.6,
];
// Mașină cu mașină: dreptunghiuri orientate (axe separatoare), apoi zonele de deformare ale amândurora
const bx = (c) => {
  const l = Math.hypot(c.fw.x, c.fw.z) || 1,
    x = c.fw.x / l,
    z = c.fw.z / l,
    o = (c.hf - c.hr) / 2;
  return { x: c.p.x + x * o, z: c.p.z + z * o, ux: x, uz: z, hz: (c.hf + c.hr) / 2, H: c.HW };
};
export function carCar(A, B, dt) {
  const dx = A.p.x - B.p.x,
    dz = A.p.z - B.p.z;
  if (dx * dx + dz * dz > 30 || Math.abs(A.p.y - B.p.y) > 1.25) return;
  const a = bx(A),
    b = bx(B),
    cx = a.x - b.x,
    cz = a.z - b.z;
  let best = 9,
    nx = 0,
    nz = 0,
    bt = 1e9;
  const vx = A.v.x - B.v.x,
    vz = A.v.z - B.v.z,
    iute = vx * vx + vz * vz > 400;
  for (const [x, z] of [
    [a.ux, a.uz],
    [a.uz, -a.ux],
    [b.ux, b.uz],
    [b.uz, -b.ux],
  ]) {
    const d = cx * x + cz * z,
      o =
        a.hz * Math.abs(x * a.ux + z * a.uz) +
        a.H * Math.abs(x * a.uz - z * a.ux) +
        b.hz * Math.abs(x * b.ux + z * b.uz) +
        b.H * Math.abs(x * b.uz - z * b.ux) -
        Math.abs(d);
    if (o <= 0) return;
    /* la viteză mare contează pe unde a intrat, nu pe unde e mai aproape ieșirea; altfel două mașini care vin una spre alta ar trece una prin alta */ const cl =
        -(vx * x + vz * z) * (d < 0 ? -1 : 1),
      tm = iute ? o / Math.max(cl, 0.5) : o;
    if (tm < bt) {
      bt = tm;
      best = o;
      const s = d < 0 ? -1 : 1;
      nx = x * s;
      nz = z * s;
    }
  }
  const P = [],
    cor = (p, q) => {
      for (const i of [1, -1])
        for (const j of [1, -1]) {
          const x = p.x + p.ux * p.hz * i + p.uz * p.H * j,
            z = p.z + p.uz * p.hz * i - p.ux * p.H * j,
            ex = x - q.x,
            ez = z - q.z;
          if (Math.abs(ex * q.ux + ez * q.uz) < q.hz + 0.03 && Math.abs(ex * q.uz - ez * q.ux) < q.H + 0.03)
            P.push(x, z);
        }
    };
  cor(a, b);
  cor(b, a);
  if (!P.length) P.push((a.x + b.x) / 2, (a.z + b.z) / 2);
  let px = 0,
    pz = 0;
  for (let i = 0; i < P.length; i += 2) {
    px += P[i];
    pz += P[i + 1];
  }
  px /= P.length / 2;
  pz /= P.length / 2;
  const pt = V(px, (A.p.y + B.p.y) / 2 + 0.12, pz),
    n = V(nx, 0, nz),
    m = n.clone().negate(),
    ra = pt.clone().sub(A.p),
    rb = pt.clone().sub(B.p),
    rv = A.velAt(ra, V()).sub(B.velAt(rb, V())),
    vn = rv.dot(n);
  if (vn < -6 && (A.net || B.net)) {
    const M = A.net ? B : A,
      N = A.net ? A : B,
      now = performance.now();
    if (now - (N.tc || -1e9) > 600) ((N.tl = now), M.fx.bum?.(M, N, A.net ? m : n, -vn));
    N.tc = now;
  }
  const span = (c) => {
    let lo = 9,
      hi = -9;
    for (let i = 0; i < P.length; i += 2) {
      const l = (P[i] - c.p.x) * c.rt.x + (P[i + 1] - c.p.z) * c.rt.z;
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
    return [clamp((lo + hi) / 2, -c.HW, c.HW), Math.max(0.3, (hi - lo) / 2)];
  };
  const sa = A.face(n),
    sb = B.face(m),
    fa = sa ? A.force(sa) : 0,
    fb = sb ? B.force(sb) : 0;
  if ((fa || fb) && vn < 0) {
    const f = Math.min(fa || (sa ? 2e6 : 300e3), fb || (sb ? 2e6 : 300e3)),
      e = A.effM(ra, n) + B.effM(rb, n),
      J = Math.min(f * dt * Math.max(1, (vn / 26) ** 2), -vn / e);
    A.impulse(ra, F.copy(n).multiplyScalar(J));
    B.impulse(rb, F.copy(n).multiplyScalar(-J));
    const t = rv.addScaledVector(n, -vn),
      tl = t.length();
    if (tl > 0.1) {
      t.multiplyScalar(1 / tl);
      const jt = Math.min(0.25 * J, tl / (A.effM(ra, t) + B.effM(rb, t)));
      A.impulse(ra, F.copy(t).multiplyScalar(-jt));
      B.impulse(rb, F.copy(t).multiplyScalar(jt));
    }
    if (vn < -60) {
      /* peste ~200 km/h diferență nu mai rămâne nimic de alunecat: se opresc una în alta */ const mv = A.v
        .clone()
        .add(B.v)
        .multiplyScalar(0.5);
      for (const c of [A, B]) {
        c.v.lerp(mv, 0.85);
        c.w.multiplyScalar(0.5);
        if (!c.net) c.dmg = 1;
      }
    }
    const first = A.cool < 0 && -vn > 1.6;
    if (first) A.fx.crash(pt, n, -vn, -vn > 8);
    const each = (c, s, g, k) => {
      if (s) {
        if (-vn > 0.8 && k) {
          if (c.net) {
            if (s > 0) c.hf -= g;
            else c.hr -= g;
          } else c.crush(s, g, ...span(c));
        }
      } else if (!c.net && c.cool < 0) c.crash(pt, c === A ? n : m, -vn * 0.62);
    };
    const g = Math.min(0.2, best) * (fa && fb ? 0.5 : 0.6);
    each(A, sa, g, fa);
    each(B, sb, g, fb);
    A.cool = B.cool = 0.25;
    if (-vn <= 0.8 || !(fa && fb)) {
      A.p.addScaledVector(n, best * 0.15);
      if (!B.net) B.p.addScaledVector(n, -best * 0.15);
    }
    return;
  }
  const i = A.hit(pt, n, 0.1, 0.25, B.velAt(rb, V()), B.effM(rb, n));
  if (i) {
    B.impulse(rb, F.copy(n).multiplyScalar(-A.lj));
    if (i > 2.6 && A.cool < 0.1) {
      A.cool = B.cool = 0.2;
      A.crash(pt, n, i * 0.7);
      if (!B.net) B.crash(pt, m, i * 0.7);
    }
  }
  A.p.addScaledVector(n, best * 0.2);
  if (!B.net) B.p.addScaledVector(n, -best * 0.2);
}
