// Decor: sat cu case din bârne și biserică de lemn, garduri, căpițe, semne de circulație, borne kilometrice, linie electrică, ponton
import * as T from 'three';
import {
  SEARA,
  clamp,
  lerp,
  sm,
  rnd,
  noise,
  WATER,
  RN,
  RT,
  XA,
  road,
  along,
  GR,
  S as CS,
  gridH,
  heightAt,
  roadAt,
  cellAt,
} from './terrain.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// ---------- texturi din relief: culoare și normale calculate din aceeași înălțime
function tex(n, hf, cf) {
  const H = new Float32Array(n * n),
    c = new Uint8Array(n * n * 4),
    m = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = hf(x / n, y / n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x,
        h = H[k],
        a = (H[y * n + ((x + n - 1) % n)] - H[y * n + ((x + 1) % n)]) * n * 0.03,
        b = (H[((y + n - 1) % n) * n + x] - H[((y + 1) % n) * n + x]) * n * 0.03,
        l = 1 / Math.hypot(a, b, 1);
      m.set([128 + 127 * a * l, 128 + 127 * b * l, 128 + 127 * l, 255], k * 4);
      const q = cf(x / n, y / n, h);
      c.set([clamp(q[0], 0, 255), clamp(q[1], 0, 255), clamp(q[2], 0, 255), 255], k * 4);
    }
  const mk = (d, s) => {
    const t = new T.DataTexture(d, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (s) t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(c, 1), normalMap: mk(m, 0) };
}
const N = (u, v, p, q = p) => noise(u * p, v * q, p * q ? Math.max(p, q) : p);
const nz = (u, v, fx, fy) => {
  let s = 0,
    a = 0.55;
  for (let o = 0; o < 3; o++) {
    s += a * noise(u * fx, v * fy, Math.max(fx, fy));
    fx *= 2;
    fy *= 2;
    a *= 0.5;
  }
  return s;
};
// ---------- locuri plate, curățate de copaci și nivelate, alese înainte să se construiască terenul
export const spots = [];
export function planDecor(trees) {
  const flat = (x, z, r) => {
    let a = 1e9,
      b = -1e9;
    for (let i = 0; i < 9; i++) {
      const q = (i / 8) * 6.283,
        h = gridH(x + (i < 8 ? Math.cos(q) * r : 0), z + (i < 8 ? Math.sin(q) * r : 0));
      a = Math.min(a, h);
      b = Math.max(b, h);
    }
    return b - a;
  };
  const C = [];
  for (let i = 20; i < RN - 20; i += 4)
    for (const s of [1, -1])
      for (const d of [23, 34, 48, 64]) {
        const r = road[i],
          x = r.x - r.tz * d * s,
          z = r.z + r.tx * d * s,
          h = gridH(x, z);
        if (h < WATER + 3 || h > 130 || Math.abs(x) > 940 || Math.abs(z) > 940 || cellAt(x, z, 'RD') < 17) continue;
        C.push({ x, z, i, s, d, f: flat(x, z, 8.5), fx: r.x - x, fz: r.z - z });
      }
  C.sort((a, b) => a.f - b.f);
  let best = null,
    bs = 1e9;
  for (const c of C.slice(0, 60)) {
    const l = C.filter((q) => q.f < 4.2 && Math.hypot(q.x - c.x, q.z - c.z) < 150).length,
      v = c.f - l * 0.25;
    if (v < bs) {
      bs = v;
      best = c;
    }
  }
  const add = (c, k) => {
      c.k = k;
      c.y = 0;
      c.ry = Math.atan2(c.fx, c.fz) + (rnd() - 0.5) * 0.35;
      spots.push(c);
    },
    far = (c, m) => spots.every((q) => Math.hypot(q.x - c.x, q.z - c.z) > m);
  if (best) {
    const L = C.filter((c) => Math.hypot(c.x - best.x, c.z - best.z) < 170);
    let n = 0;
    for (const c of L) {
      if (n > 8) break;
      if (c.f < 6 && far(c, n == 1 ? 30 : 21)) {
        add(c, n == 0 ? 'biserica' : n == 4 ? 'sura' : 'casa');
        n++;
      }
    }
  }
  let n = 0;
  for (const c of C) {
    if (n > 4) break;
    if (c.f < 3.4 && far(c, 230)) {
      add(c, n % 2 ? 'sura' : 'casa');
      n++;
    }
  }
  // căpițe pe pajiști
  let q = 0;
  for (const c of C) {
    if (q > 25) break;
    const x = c.x + (rnd() - 0.5) * 14,
      z = c.z + (rnd() - 0.5) * 14;
    if (
      c.f < 7 &&
      cellAt(x, z, 'RD') > 11 &&
      spots.every((p) => Math.hypot(p.x - x, p.z - z) > (p.k == 'capita' ? 9 : 15)) &&
      rnd() < 0.5
    ) {
      spots.push({ k: 'capita', x, z, ry: rnd() * 6, s: 0.8 + rnd() * 0.5 });
      q++;
    }
  }
  // ponton: locul unde drumul e cel mai aproape de lac
  let pb = 1e9,
    pp = null;
  for (let i = 0; i < RN; i += 3)
    for (const s of [1, -1])
      for (let d = 14; d < 90; d += 2) {
        const r = road[i],
          x = r.x - r.tz * d * s,
          z = r.z + r.tx * d * s,
          h = gridH(x, z);
        if (h < WATER + 0.5) {
          if (d < pb && h > WATER - 2) {
            pb = d;
            pp = { k: 'ponton', x, z, ry: Math.atan2(-r.tz * s, r.tx * s) };
          }
          break;
        }
      }
  if (pp) spots.push(pp);
  for (const c of spots) {
    const R = c.k == 'biserica' ? 11 : c.k == 'capita' ? 2.6 : c.k == 'ponton' ? 6 : 8.5;
    for (const t of trees)
      if (Math.hypot(t.x - c.x, t.z - c.z) < R + (t.k < 4 ? t.h * 0.2 : 1)) {
        t.dead = 1;
        t.r = -1;
      }
    if (c.k == 'capita') {
      c.y = gridH(c.x, c.z);
      continue;
    }
    if (c.k == 'ponton') continue;
    let h = 0;
    for (let i = 0; i < 8; i++) h += gridH(c.x + Math.cos(i * 0.785) * 5, c.z + Math.sin(i * 0.785) * 5) / 8;
    c.y = h;
    for (const g of GR) {
      const ci = Math.round((c.x - g.x0) / CS),
        cj = Math.round((c.z - g.z0) / CS);
      for (let b = -5; b <= 5; b++)
        for (let a = -5; a <= 5; a++) {
          const u = ci + a,
            v = cj + b;
          if (u < 0 || v < 0 || u > g.nx || v > g.nz) continue;
          const k = v * g.w + u,
            d = Math.hypot(u * CS + g.x0 - c.x, v * CS + g.z0 - c.z);
          if (g.RD[k] > 9) g.H[k] = lerp(h - 0.05, g.H[k], sm(R - 1, R + 7, d));
        }
    }
  }
  return spots;
}
// ---------- semne de circulație desenate într-un singur atlas 4x4
const SIGN = {};
function signTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  let i = 0;
  const cell = (k, f) => {
      x.save();
      x.translate((i % 4) * 256, (i >> 2) * 256);
      x.beginPath();
      x.rect(0, 0, 256, 256);
      x.clip();
      f();
      x.restore();
      SIGN[k] = [(i % 4) / 4, 1 - ((i >> 2) + 1) / 4];
      i++;
    },
    F = '"Barlow Condensed","Arial Narrow",sans-serif',
    tri = (g) => {
      x.fillStyle = '#d2141b';
      x.beginPath();
      x.moveTo(128, 12);
      x.lineTo(248, 226);
      x.quadraticCurveTo(250, 240, 236, 240);
      x.lineTo(20, 240);
      x.quadraticCurveTo(6, 240, 8, 226);
      x.closePath();
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.moveTo(128, 62);
      x.lineTo(206, 212);
      x.lineTo(50, 212);
      x.closePath();
      x.fill();
      x.fillStyle = '#111';
      x.strokeStyle = '#111';
      g();
    },
    lim = (n) => {
      x.fillStyle = '#d2141b';
      x.beginPath();
      x.arc(128, 128, 122, 0, 7);
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(128, 128, 92, 0, 7);
      x.fill();
      x.fillStyle = '#111';
      x.font = '700 ' + (n > 99 ? 98 : 124) + 'px ' + F;
      x.textAlign = 'center';
      x.fillText(n, 128, n > 99 ? 162 : 172);
    },
    pan = (b, t, s) => {
      x.fillStyle = b;
      x.fillRect(0, 0, 256, 256);
      x.strokeStyle = '#fff';
      x.lineWidth = 7;
      x.strokeRect(9, 9, 238, 238);
      x.fillStyle = '#fff';
      x.textAlign = 'center';
      t.forEach((q, k) => {
        x.font = '700 ' + (s || 50) + 'px ' + F;
        x.fillText(q, 128, (256 / (t.length + 1)) * (k + 1) + 16, 226);
      });
    };
  cell('sagD', () => {
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#c8141b';
    for (let k = -1; k < 3; k++) {
      x.beginPath();
      x.moveTo(k * 110, 0);
      x.lineTo(k * 110 + 55, 0);
      x.lineTo(k * 110 + 115, 128);
      x.lineTo(k * 110 + 55, 256);
      x.lineTo(k * 110, 256);
      x.lineTo(k * 110 + 60, 128);
      x.fill();
    }
  });
  cell('sagS', () => {
    x.translate(256, 0);
    x.scale(-1, 1);
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#c8141b';
    for (let k = -1; k < 3; k++) {
      x.beginPath();
      x.moveTo(k * 110, 0);
      x.lineTo(k * 110 + 55, 0);
      x.lineTo(k * 110 + 115, 128);
      x.lineTo(k * 110 + 55, 256);
      x.lineTo(k * 110, 256);
      x.lineTo(k * 110 + 60, 128);
      x.fill();
    }
  });
  cell('animale', () =>
    tri(() => {
      x.beginPath();
      x.ellipse(128, 150, 34, 18, 0, 0, 7);
      x.fill();
      x.fillRect(97, 160, 9, 36);
      x.fillRect(113, 163, 8, 33);
      x.fillRect(136, 163, 8, 33);
      x.fillRect(152, 160, 9, 36);
      x.beginPath();
      x.ellipse(170, 138, 16, 11, 0.5, 0, 7);
      x.fill();
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(166, 130);
      x.quadraticCurveTo(160, 112, 172, 108);
      x.moveTo(176, 130);
      x.quadraticCurveTo(188, 116, 182, 106);
      x.stroke();
    }),
  );
  cell('curbe', () =>
    tri(() => {
      x.lineWidth = 17;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(128, 206);
      x.lineTo(128, 178);
      x.bezierCurveTo(128, 150, 98, 158, 104, 132);
      x.lineTo(118, 108);
      x.stroke();
    }),
  );
  cell('l50', () => lim(50));
  cell('l90', () => lim(90));
  cell('l400', () => lim(400));
  cell('sat', () => {
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#111';
    x.font = '700 60px ' + F;
    x.textAlign = 'center';
    x.fillText('Valea', 128, 112, 230);
    x.fillText('Lacului', 128, 182, 230);
    x.lineWidth = 8;
    x.strokeStyle = '#111';
    x.strokeRect(10, 10, 236, 236);
  });
  cell('rapid', () => pan('#0a7a3c', ['Highway', '4.7 km']));
  cell('lac', () => pan('#14489c', ['Lake', 'Valley']));
  cell('drift', () => pan('#a81414', ['Drift', 'pad'], 58));
  cell('metal', () => {
    x.fillStyle = '#8d9398';
    x.fillRect(0, 0, 256, 256);
  });
  cell('borna', () => {
    x.fillStyle = '#f1efe8';
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#c21a1a';
    x.fillRect(0, 0, 256, 96);
    x.fillStyle = '#fff';
    x.font = '700 58px ' + F;
    x.textAlign = 'center';
    x.fillText('DN 400', 128, 68);
    x.fillStyle = '#111';
    x.font = '700 74px ' + F;
    x.fillText('km', 128, 168);
    x.fillText('0', 128, 236);
  });
  cell('start', () => pan('#111', ['START'], 84));
  cell('radar', () => pan('#14489c', ['Speed', 'camera'], 60));
  cell('finis', () => {
    for (let a = 0; a < 8; a++)
      for (let b = 0; b < 8; b++) {
        x.fillStyle = (a + b) % 2 ? '#111' : '#fff';
        x.fillRect(a * 32, b * 32, 32, 32);
      }
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// ---------- constructor de forme, adunate pe materiale
class Bld {
  constructor() {
    this.p = {};
  }
  at(x, y, z, ry) {
    this.M = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    return this;
  }
  geo(k, g, uvk = 1) {
    const b = (this.p[k] ??= { p: [], n: [], u: [], i: [] }),
      P = g.attributes.position,
      No = g.attributes.normal,
      U = g.attributes.uv,
      s = b.p.length / 3,
      v = V();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(this.M);
      b.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(No, i).transformDirection(this.M);
      b.n.push(v.x, v.y, v.z);
      b.u.push(U ? U.getX(i) * uvk : 0, U ? U.getY(i) * uvk : 0);
    }
    if (g.index) for (const i of g.index.array) b.i.push(s + i);
    else for (let i = 0; i < P.count; i++) b.i.push(s + i);
    return this;
  }
  // cutie cu textura pusă după mărimea reală; lung: axa pe care merge fibra lemnului
  box(k, w, h, d, x, y, z, r = [0, 0, 0], lung = 0, sc = 0.42) {
    const g = new T.BoxGeometry(w, h, d),
      U = g.attributes.uv,
      D = [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
      ],
      o = rnd() * 3;
    for (let i = 0; i < 24; i++) {
      let a = U.getX(i) * D[i >> 2][0] * sc + o,
        b = U.getY(i) * D[i >> 2][1] * sc + o * 0.7;
      if (lung) [a, b] = [b, a];
      U.setXY(i, a, b);
    }
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...r)).setPosition(x, y, z));
    return this.geo(k, g);
  }
  poly(k, pts, uv) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv.flat(), 2));
    if (pts.length == 4) g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return this.geo(k, g);
  }
  mesh(scene, M) {
    const o = [];
    for (const k in this.p) {
      const b = this.p[k],
        g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
      g.setIndex(b.i);
      g.computeBoundingSphere();
      const m = new T.Mesh(g, M[k]);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      scene.add(m);
      o.push(m);
    }
    return o;
  }
}
function roof(b, w, d, y, h, ov, k = 'sita', x0 = 0, z0 = 0) {
  // acoperiș în două ape, coama pe z
  const W = w / 2 + ov,
    D = d / 2 + ov * 0.8,
    s = h / (w / 2),
    yb = y - ov * s,
    L = Math.hypot(W, h + ov * s),
    u = D * 2 * 0.45,
    v = L * 0.45;
  for (const q of [1, -1]) {
    const P = [
      [x0 + q * W, yb, z0 - q * D],
      [x0 + q * W, yb, z0 + q * D],
      [x0, y + h, z0 + q * D],
      [x0, y + h, z0 - q * D],
    ].map((p) => p);
    b.poly(k, q > 0 ? [P[1], P[0], P[3], P[2]].reverse() : [P[1], P[0], P[3], P[2]].reverse(), [
      [0, 0],
      [u, 0],
      [u, v],
      [0, v],
    ]);
    b.poly('lemn', [P[0], P[1], P[2], P[3]].map((p) => [p[0], p[1] - 0.09, p[2]]).reverse(), [
      [0, 0],
      [0, u],
      [v, u],
      [v, 0],
    ]);
    for (const e of [1, -1])
      b.box('lemn', L + 0.05, 0.2, 0.09, x0 + (q * W) / 2, (yb + y + h) / 2 - 0.06, z0 + e * D, [
        0,
        0,
        -q * Math.atan2(h + ov * s, W),
      ]);
  }
  for (const e of [1, -1]) {
    b.poly(
      'barne',
      e > 0
        ? [
            [x0 - w / 2, y, z0 + d / 2],
            [x0 + w / 2, y, z0 + d / 2],
            [x0, y + h, z0 + d / 2],
          ]
        : [
            [x0 + w / 2, y, z0 - d / 2],
            [x0 - w / 2, y, z0 - d / 2],
            [x0, y + h, z0 - d / 2],
          ],
      [
        [0, 0],
        [w * 0.42, 0],
        [w * 0.21, h * 0.42],
      ],
    );
  }
}
function casa(b, c, sm0) {
  const w = 6.2 + rnd() * 1.4,
    d = 7.4 + rnd() * 1.6,
    h = 2.7,
    rh = w * 0.62;
  b.at(c.x, c.y, c.z, c.ry);
  b.box('piatra', w + 0.35, 1.5, d + 0.35, 0, -0.25, 0);
  b.box('barne', w, h, d, 0, 0.5 + h / 2, 0);
  for (const x of [1, -1])
    for (const z of [1, -1]) b.box('lemn', 0.26, h + 0.1, 0.26, (x * w) / 2, 0.5 + h / 2, (z * d) / 2, [0, 0, 0], 1);
  roof(b, w, d, 0.5 + h, rh, 0.85);
  // prispă cu stâlpi, ușă, ferestre cu obloane, coș
  b.box('lemn', w, 0.14, 1.9, 0, 0.48, d / 2 + 0.95, [0, 0, 0]);
  for (const x of [-1, -0.34, 0.34, 1])
    b.box('lemn', 0.15, 2.4, 0.15, x * (w / 2 - 0.15), 1.7, d / 2 + 1.75, [0, 0, 0], 1);
  b.box('lemn', w, 0.14, 0.14, 0, 2.9, d / 2 + 1.75);
  b.box('sita', w + 0.7, 0.08, 2.3, 0, 3.12, d / 2 + 1.0, [0.16, 0, 0]);
  for (const q of [-1, 1]) b.box('lemn', w * 0.31, 0.09, 0.07, q * w * 0.33, 1.32, d / 2 + 1.75);
  b.box('usa', 1.0, 2.05, 0.1, 0, 1.55, d / 2 + 0.03, [0, 0, 0], 1);
  b.box('lemn', 1.2, 0.1, 0.14, 0, 2.62, d / 2 + 0.04);
  const win = (x, z, ry) => {
    const g = (k, W, H, D, ox, oy, oz) => {
      const a = V(ox, oy, oz).applyAxisAngle(V(0, 1, 0), ry);
      b.box(k, W, H, D, x + a.x, 1.95 + a.y, z + a.z, [0, ry, 0]);
    };
    g('geam', 0.9, 1.05, 0.05, 0, 0, 0.04);
    for (const q of [-1, 1]) {
      g('alb', 0.09, 1.2, 0.1, q * 0.49, 0, 0.05);
      g('oblon', 0.42, 1.15, 0.05, q * 0.78, 0, 0.06);
    }
    g('alb', 1.06, 0.09, 0.1, 0, 0.57, 0.05);
    g('alb', 1.16, 0.09, 0.16, 0, -0.57, 0.07);
    g('alb', 0.05, 1.05, 0.07, 0, 0, 0.06);
    g('alb', 0.9, 0.05, 0.07, 0, 0.1, 0.06);
  };
  for (const q of [-1, 1]) {
    win(q * w * 0.32, d / 2, 0);
    for (const z of [-0.27, 0.22]) win((q * w) / 2, z * d, (q * Math.PI) / 2);
  }
  win(0, -d / 2, Math.PI);
  b.box('piatra', 0.75, 2.6, 0.75, w * 0.22, 0.5 + h + rh * 0.72, -d * 0.2);
  sm0.push(V(w * 0.22, 0.5 + h + rh * 0.72 + 1.5, -d * 0.2).applyMatrix4(b.M));
  c.w = w;
  c.d = d + 1.8;
  c.oz = 0.9;
}
function sura(b, c) {
  const w = 7.2,
    d = 10,
    h = 3.4;
  b.at(c.x, c.y, c.z, c.ry);
  b.box('piatra', w + 0.2, 0.9, d + 0.2, 0, -0.1, 0);
  b.box('scandura', w, h, d, 0, 0.35 + h / 2, 0, [0, 0, 0], 1);
  roof(b, w, d, 0.35 + h, 4.4, 0.9);
  b.box('usa', 3.2, 3, 0.12, 0, 1.85, d / 2 + 0.04, [0, 0, 0], 1);
  for (const r of [0.74, -0.74]) b.box('lemn', 0.16, 4.2, 0.06, 0, 1.85, d / 2 + 0.12, [0, 0, r], 1);
  for (const x of [1, -1]) b.box('lemn', 0.22, h, 0.22, (x * w) / 2, 0.35 + h / 2, d / 2, [0, 0, 0], 1);
  c.w = w;
  c.d = d;
  c.oz = 0;
}
function biserica(b, c) {
  const w = 6.4,
    d = 12,
    h = 3.1;
  b.at(c.x, c.y, c.z, c.ry);
  b.box('piatra', w + 0.5, 1.4, d + 0.5, 0, -0.3, 0);
  b.box('barne', w, h, d, 0, 0.4 + h / 2, 0);
  roof(b, w, d, 0.4 + h, 6.4, 1.05);
  const tz = d / 2 - 1.7,
    t = (y, a, H, k) => b.box(k, a, H, a, 0, y + H / 2, tz, [0, 0, 0], k == 'barne' ? 0 : 1);
  t(3, 2.7, 8.4, 'scandura');
  b.box('lemn', 3.5, 0.16, 3.5, 0, 11.4, tz);
  for (const x of [-1, 0, 1])
    for (const z of [-1, 0, 1]) if (x || z) b.box('lemn', 0.16, 1.5, 0.16, x * 1.55, 12.2, tz + z * 1.55, [0, 0, 0], 1);
  b.box('lemn', 3.4, 0.14, 0.14, 0, 12.0, tz + 1.55);
  b.box('lemn', 3.4, 0.14, 0.14, 0, 12.0, tz - 1.55);
  b.box('lemn', 0.14, 0.14, 3.4, 1.55, 12.0, tz);
  b.box('lemn', 0.14, 0.14, 3.4, -1.55, 12.0, tz);
  for (const [r0, r1, y, H] of [
    [3.0, 1.35, 12.95, 1.5],
    [1.35, 0.05, 14.4, 10.5],
  ]) {
    const g = new T.CylinderGeometry(r1, r0, H, 8, 1);
    const U = g.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 6, U.getY(i) * H * 0.45);
    g.translate(0, y + H / 2, tz);
    b.geo('sita', g);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const g = new T.ConeGeometry(0.42, 2.6, 6);
      g.translate(x * 1.5, 14.1, tz + z * 1.5);
      b.geo('sita', g);
    }
  b.box('alb', 0.09, 1.5, 0.09, 0, 25.4, tz);
  b.box('alb', 0.75, 0.09, 0.09, 0, 25.6, tz);
  b.box('usa', 1.3, 2.3, 0.12, 0, 1.6, d / 2 + 0.04, [0, 0, 0], 1);
  for (const q of [-1, 1])
    for (const z of [-0.32, -0.05, 0.2]) {
      b.box('geam', 0.06, 1.0, 0.55, q * (w / 2 + 0.02), 2.3, z * d);
      b.box('lemn', 0.1, 1.15, 0.07, q * (w / 2 + 0.03), 2.3, z * d - 0.31, [0, 0, 0], 1);
      b.box('lemn', 0.1, 1.15, 0.07, q * (w / 2 + 0.03), 2.3, z * d + 0.31, [0, 0, 0], 1);
    }
  c.w = w;
  c.d = d;
  c.oz = 0;
}
export function buildDecor(scene, hash, fx, low) {
  const wood = (a, b2, r, g, bl) =>
    tex(256, a, (u, v, h) => {
      const q = 0.62 + h * 0.55 + nz(u, v, 4, 48) * 0.22 * b2,
        s = nz(u, v, 3, 3) * 0.16;
      return [r * (q + s), g * (q + s), bl * (q + s * 0.7)];
    });
  const T1 = {
    barne: wood(
      (u, v) => {
        const y = (v * 5) % 1;
        return (
          Math.sqrt(Math.max(0, 1 - (y * 2 - 1) ** 2)) * 0.9 +
          nz(u, v, 5, 60) * 0.1 -
          (Math.abs(y - 0.5) > 0.47 ? 0.5 : 0)
        );
      },
      1,
      150,
      108,
      70,
    ),
    scandura: wood(
      (u, v) => {
        const y = (v * 7) % 1;
        return (y < 0.05 || y > 0.95 ? 0.2 : 0.75) + nz(u, v, 4, 70) * 0.12 + noise(Math.floor(v * 7) * 3.1, 7) * 0.12;
      },
      1,
      138,
      112,
      86,
    ),
    lemn: wood((u, v) => 0.6 + nz(u, v, 5, 40) * 0.16, 1, 112, 82, 56),
    sita: tex(
      256,
      (u, v) => {
        const r = Math.floor(v * 8),
          y = (v * 8) % 1,
          x = u * 8 + (r % 2) * 0.5,
          c = Math.floor(x),
          e = x % 1;
        return y * 0.0 + (1 - y) * 0.75 + noise(c * 5.3 + r * 9.1, r * 3.7) * 0.22 - (e < 0.06 || e > 0.94 ? 0.4 : 0);
      },
      (u, v, h) => {
        const r = Math.floor(v * 8),
          c = Math.floor(u * 8 + (r % 2) * 0.5),
          q = 0.55 + h * 0.5 + noise(c * 3.7 + r * 11.3, r * 7.1) * 0.3 + nz(u, v, 40, 5) * 0.18;
        return [118 * q, 104 * q, 92 * q];
      },
    ),
    piatra: tex(
      256,
      (u, v) => {
        let a = 9,
          b = 9;
        const x = u * 5,
          y = v * 5,
          i = Math.floor(x),
          j = Math.floor(y);
        for (let q = -1; q < 2; q++)
          for (let p = -1; p < 2; p++) {
            const I = (((i + p) % 5) + 5) % 5,
              J = (((j + q) % 5) + 5) % 5,
              ox = 0.5 + 0.42 * noise(I * 7.3 + 0.5, J * 3.1 + 0.5),
              oy = 0.5 + 0.42 * noise(I * 2.7 + 9, J * 8.9 + 4),
              d = Math.hypot(i + p + ox - x, (j + q + oy - y) * 1.25);
            if (d < a) {
              b = a;
              a = d;
            } else if (d < b) b = d;
          }
        return Math.min(1, (b - a) * 3.2) * 0.8 + nz(u, v, 14, 14) * 0.18;
      },
      (u, v, h) => {
        const q = 0.45 + h * 0.62 + nz(u, v, 5, 5) * 0.28;
        return [142 * q, 136 * q, 126 * q];
      },
    ),
  };
  const sg = signTex(),
    mk = (t, o) => new T.MeshStandardMaterial({ ...(t || {}), roughness: 0.9, ...o }),
    M = {
      barne: mk(T1.barne, {}),
      scandura: mk(T1.scandura, {}),
      lemn: mk(T1.lemn, { color: 0xd8c8b4 }),
      sita: mk(T1.sita, { side: 2 }),
      piatra: mk(T1.piatra, {}),
      usa: mk(T1.scandura, { color: 0x8a5a3a }),
      oblon: mk(T1.scandura, { color: 0x4f7a5a }),
      alb: mk(null, { color: 0xe8e4da, roughness: 0.7 }),
      geam: mk(null, {
        ...(SEARA ? { emissive: 0xffa24a, emissiveIntensity: 1.5 } : {}),
        color: 0x14181a,
        roughness: 0.08,
        metalness: 0.2,
        envMapIntensity: 1.6,
        emissive: 0xffb45a,
        emissiveIntensity: 0.22,
      }),
      semn: mk({ map: sg }, { roughness: 0.45, side: 2 }),
      metal: mk(null, { color: 0x8c9296, metalness: 0.8, roughness: 0.45 }),
      fan: mk(null, { color: 0xc9a95c, roughness: 1 }),
    };
  const smoke = [],
    shown = [],
    col = (x, z, y, r, s) => hash.add({ x, z, y, r, s });
  for (const c of spots) {
    if (c.k == 'capita' || c.k == 'ponton') continue;
    const b = new Bld();
    (c.k == 'casa' ? casa : c.k == 'sura' ? sura : biserica)(b, c, smoke);
    for (const m of b.mesh(scene, M)) {
      const big =
        m.material === M.barne || m.material === M.sita || m.material === M.scandura || m.material === M.piatra;
      shown.push({ x: c.x, z: c.z, o: m, d: big ? (c.k == 'biserica' ? 1800 : 900) : 260 });
    }
    // ziduri solide: cilindri pe contur
    const cs = Math.cos(c.ry),
      sn = Math.sin(c.ry),
      W = c.w / 2 - 0.35,
      D = c.d / 2 - 0.35,
      P = [];
    for (let x = -W; x <= W + 0.01; x += W / Math.ceil(W / 0.7)) P.push([x, -D], [x, D]);
    for (let z = -D; z <= D + 0.01; z += D / Math.ceil(D / 0.7)) P.push([-W, z], [W, z]);
    for (const [x, z] of P) {
      const zz = z + c.oz;
      col(c.x + x * cs + zz * sn, c.z - x * sn + zz * cs, c.y - 0.5, 0.6, 0.45);
    }
  }
  // gard de lemn în fața caselor și pe lângă pășuni; se rupe la impact
  const brk = [],
    FN = [];
  const seg = (() => {
    const b = new Bld().at(0, 0, 0, 0);
    b.box('lemn', 0.13, 1.35, 0.13, 0, 0.45, 0, [0, 0, 0], 1);
    for (const y of [0.38, 0.72, 1.04]) b.box('lemn', 0.045, 0.13, 2.56, 0.08, y, 1.25, [(rnd() - 0.5) * 0.03, 0, 0]);
    const g = b.p.lemn,
      q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute(g.p, 3));
    q.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3));
    q.setAttribute('uv', new T.Float32BufferAttribute(g.u, 2));
    q.setIndex(g.i);
    return q;
  })();
  const run = (i0, n, s, off) => {
    for (let k = 0; k < n; k++) {
      const a = road[along(i0, k)],
        b = road[along(i0, k + 1)];
      if (a.rail[s > 0 ? 1 : 0]) continue;
      const l = s * off,
        x = a.x - a.tz * l,
        z = a.z + a.tx * l,
        x2 = b.x - b.tz * l,
        z2 = b.z + b.tx * l;
      if (roadAt(x, z).l < 8) continue;
      const y = heightAt(x, z),
        y2 = heightAt(x2, z2);
      if (Math.abs(y - y2) > 1.2 || y < WATER + 0.6) continue;
      FN.push([x, y, z, Math.atan2(x2 - x, z2 - z), Math.hypot(x2 - x, z2 - z) / 2.5, Math.atan2(y - y2, 2.5)]);
    }
  };
  for (const c of spots) if (c.i != null) run(along(c.i, -12), 22, c.s, Math.min(c.d - 12, 14));
  for (let k = 0; k < 6; k++) run(Math.round(((k + 0.35) * RN) / 6), 46, k % 2 ? 1 : -1, 12.5 + (k % 3));
  const inst = (g, m, L, ds) => {
      const im = new T.InstancedMesh(g, m, Math.max(1, L.length));
      im.castShadow = im.receiveShadow = true;
      L.forEach((q, i) => im.setMatrixAt(i, q));
      im.computeBoundingSphere();
      im.matrixAutoUpdate = false;
      scene.add(im);
      return im;
    },
    Z = new T.Matrix4().makeScale(0, 0, 0),
    mt = (x, y, z, ry, s = [1, 1, 1], rx = 0) =>
      new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, 0, 'YXZ')), V(...s));
  const cellsF = {};
  FN.forEach((f) => (cellsF[Math.floor(f[0] / 200) + ',' + Math.floor(f[2] / 200)] ??= []).push(f));
  for (const k in cellsF) {
    const L = cellsF[k],
      im = inst(
        seg,
        M.lemn,
        L.map((f) => mt(f[0], f[1], f[2], f[3], [1, 1, f[4]], f[5])),
      );
    L.forEach((f, i) =>
      brk.push({
        x: f[0] + Math.sin(f[3]) * 1.25,
        z: f[2] + Math.cos(f[3]) * 1.25,
        y: f[1],
        r: 1.3,
        k: 'gard',
        ry: f[3],
        off: () => {
          im.setMatrixAt(i, Z);
          im.instanceMatrix.needsUpdate = true;
        },
      }),
    );
  }
  // căpițe cu par în mijloc
  {
    const L = spots.filter((c) => c.k == 'capita'),
      g = new T.LatheGeometry(
        [
          [0, 3.15],
          [0.16, 3.05],
          [0.55, 2.55],
          [1.0, 1.7],
          [1.28, 0.9],
          [1.32, 0.35],
          [1.2, 0],
        ]
          .map((a) => new T.Vector2(...a))
          .reverse(),
        20,
        0,
        Math.PI * 2,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 1 + 0.09 * noise(x * 2.3 + y, z * 2.3 + y * 1.7);
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    const u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i) * 3);
    const ft = tex(
        256,
        (u, v) => 0.5 + nz(u, v, 60, 7) * 0.7,
        (u, v, h) => {
          const q = 0.55 + h * 0.75 + nz(u, v, 6, 6) * 0.2;
          return [205 * q, 172 * q, 96 * q];
        },
      ),
      fm = mk(ft, { side: 2, roughness: 1 }),
      im = inst(
        g,
        fm,
        L.map((c) => mt(c.x, c.y - 0.05, c.z, c.ry, [c.s, c.s, c.s])),
      ),
      pl = inst(
        new T.CylinderGeometry(0.04, 0.05, 3.6, 6).translate(0, 1.8, 0),
        M.lemn,
        L.map((c) => mt(c.x, c.y, c.z, 0, [c.s, c.s, c.s])),
      );
    L.forEach((c, i) =>
      brk.push({
        x: c.x,
        z: c.z,
        y: c.y,
        r: 1.25 * c.s,
        k: 'capita',
        off: () => {
          im.setMatrixAt(i, Z);
          im.instanceMatrix.needsUpdate = true;
          pl.setMatrixAt(i, Z);
          pl.instanceMatrix.needsUpdate = true;
        },
      }),
    );
  }
  // semne: placă plus stâlp, fiecare se poate dărâma
  const plate = new T.PlaneGeometry(1, 1),
    pole = new T.CylinderGeometry(0.035, 0.035, 1, 8).translate(0, 0.5, 0),
    sign = (k, i, l, w, h, y, yaw = 0, two = false) => {
      const r = road[along(i, 0)],
        x = r.x - r.tz * l,
        z = r.z + r.tx * l,
        gy = heightAt(x, z),
        G = new T.Group(),
        U = SIGN[k],
        g = plate.clone();
      for (let q = 0; q < 4; q++) {
        g.attributes.uv.setXY(
          q,
          U[0] + 0.002 + g.attributes.uv.getX(q) * 0.246,
          U[1] + 0.002 + g.attributes.uv.getY(q) * 0.246,
        );
      }
      const m = new T.Mesh(g, M.semn);
      m.scale.set(w, h, 1);
      m.position.y = y;
      m.castShadow = true;
      G.add(m);
      const back = new T.Mesh(plate, M.metal);
      back.scale.set(w * 0.98, h * 0.98, 1);
      back.position.set(0, y, -0.012);
      back.rotation.y = Math.PI;
      if (k != 'l50' && k != 'l90' && k != 'l400' && k != 'animale' && k != 'curbe') G.add(back);
      for (const q of w > 1.6 ? [-w * 0.36, w * 0.36] : [0]) {
        const p = new T.Mesh(pole, M.metal);
        p.scale.set(w > 1.6 ? 1.7 : 1, y + h * 0.45, w > 1.6 ? 1.7 : 1);
        p.position.set(q, 0, -0.05);
        p.castShadow = true;
        G.add(p);
      }
      G.position.set(x, gy - 0.05, z);
      G.rotation.y = Math.atan2(r.tx, r.tz) + yaw;
      scene.add(G);
      G.updateMatrixWorld(true);
      G.traverse((o) => (o.matrixAutoUpdate = false));
      shown.push({ x, z, o: G, d: 420 });
      brk.push({
        x,
        z,
        y: gy,
        r: 0.35,
        k: 'semn',
        o: G,
        off: () => {
          G.visible = false;
          G.dead = 1;
        },
      });
    };
  M.semn.alphaTest = 0.5;
  const PI = Math.PI,
    bend = (i) => {
      const a = road[along(i, -6)],
        b = road[along(i, 6)];
      return a.tx * b.tz - a.tz * b.tx;
    };
  // săgeți pe exteriorul curbelor strânse
  for (let i = 0; i < RN; i++) {
    const b = bend(i);
    if (Math.abs(b) < 0.3 || Math.min(i, RN - i) < 16) continue;
    if (i % 7 == 0) {
      const s = b > 0 ? -1 : 1;
      if (!road[i].rail[s > 0 ? 1 : 0] || true)
        (sign(
          b > 0 ? 'sagD' : 'sagS',
          i,
          s * (road[i].rail[s > 0 ? 1 : 0] ? 5.9 : 5.6),
          0.75,
          0.75,
          1.35,
          PI + (s > 0 ? 0.35 : -0.35),
        ),
          sign(b > 0 ? 'sagS' : 'sagD', i + 3, s * 5.9, 0.75, 0.75, 1.35, (s > 0 ? 0.35 : -0.35) * -1));
    }
  }
  for (const [f, k] of [
    [0.07, 'animale'],
    [0.21, 'curbe'],
    [0.33, 'animale'],
    [0.46, 'l90'],
    [0.58, 'curbe'],
    [0.71, 'animale'],
    [0.86, 'l50'],
  ]) {
    const i = Math.round(f * RN);
    sign(k, i, 5.7, 0.85, 0.85, 2.1, PI);
    sign(k, i + 90, -5.7, 0.85, 0.85, 2.1, 0);
  }
  for (let i = 60, n = 1; i < RN; i += 196, n++) {
    const r = road[i],
      l = 5.9,
      x = r.x - r.tz * l,
      z = r.z + r.tx * l,
      G = new T.Group(),
      U = SIGN.borna,
      g = new T.BoxGeometry(0.42, 0.78, 0.2);
    for (let q = 0; q < 24; q++)
      g.attributes.uv.setXY(
        q,
        U[0] + 0.004 + g.attributes.uv.getX(q) * 0.242,
        U[1] + 0.004 + g.attributes.uv.getY(q) * 0.242,
      );
    const m = new T.Mesh(g, M.semn);
    m.position.y = 0.39;
    m.castShadow = true;
    G.add(m);
    G.position.set(x, heightAt(x, z) - 0.04, z);
    G.rotation.y = Math.atan2(r.tx, r.tz) + PI / 2;
    scene.add(G);
    shown.push({ x, z, o: G, d: 200 });
    col(x, z, G.position.y - 0.5, 0.24, 0.12);
  }
  const vs = spots.find((c) => c.k == 'biserica');
  if (vs) {
    sign('sat', vs.i - 44, 5.8, 1.5, 1.5, 1.9, PI);
    sign('sat', vs.i + 50, -5.8, 1.5, 1.5, 1.9, 0);
  }
  sign('rapid', RN - 26, 6.4, 2.4, 2.4, 2.9, PI);
  sign('rapid', 26, -6.4, 2.4, 2.4, 2.9, 0);
  sign('l400', RN + 26, 10.2, 1.5, 1.5, 2.6, PI);
  sign('start', RN + 36, -10.4, 2.2, 1.3, 2.6, PI);
  for (const x of [1000, 2000, 3000, 4000]) sign('radar', RN + Math.round((x - XA) / 2.5), 10.3, 1.6, 1.6, 2.5, PI);
  sign('drift', RT - 34, 10.3, 2.4, 2.4, 2.9, PI);
  sign('lac', RN + 20, -10.4, 2.4, 2.4, 2.9, 0);
  // linie electrică pe lângă buclă
  {
    const P = [],
      L = [],
      w = [];
    for (let i = 0; i < RN; i += 17) {
      const r = road[i],
        s = -1,
        l = s * 17,
        x = r.x - r.tz * l,
        z = r.z + r.tx * l,
        h = gridH(x, z);
      if (h < WATER + 1 || cellAt(x, z, 'RD') < 9 || spots.some((c) => Math.hypot(c.x - x, c.z - z) < 12)) {
        P.push(null);
        continue;
      }
      P.push([x, h - 0.3, z, Math.atan2(r.tx, r.tz)]);
      L.push(mt(x, h - 0.3, z, Math.atan2(r.tx, r.tz)));
      col(x, z, h - 0.6, 0.17, 0.85);
    }
    const b = new Bld().at(0, 0, 0, 0);
    b.geo('lemn', new T.CylinderGeometry(0.11, 0.17, 8.6, 9).translate(0, 4.3, 0), 4);
    b.box('lemn', 1.9, 0.13, 0.13, 0, 8.0, 0.1);
    for (const x of [-0.85, 0, 0.85]) {
      const g = new T.CylinderGeometry(0.045, 0.06, 0.2, 8);
      g.translate(x, x ? 8.17 : 8.7, x ? 0.1 : 0);
      b.geo('alb', g);
    }
    for (const k in b.p) {
      const g = b.p[k],
        q = new T.BufferGeometry();
      q.setAttribute('position', new T.Float32BufferAttribute(g.p, 3));
      q.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3));
      q.setAttribute('uv', new T.Float32BufferAttribute(g.u, 2));
      q.setIndex(g.i);
      inst(q, M[k], L);
    }
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        c = P[(i + 1) % P.length];
      if (!a || !c || Math.hypot(a[0] - c[0], a[2] - c[2]) > 75) continue;
      for (const o of [-0.85, 0, 0.85]) {
        const f = (q) => {
            const v = V(o, o ? 8.25 : 8.8, o ? 0.1 : 0).applyAxisAngle(V(0, 1, 0), q[3]);
            return [q[0] + v.x, q[1] + v.y, q[2] + v.z];
          },
          A = f(a),
          B = f(c);
        let l = A;
        for (let t = 1; t <= 8; t++) {
          const k = t / 8,
            p = [lerp(A[0], B[0], k), lerp(A[1], B[1], k) - Math.sin(k * PI) * 1.1, lerp(A[2], B[2], k)];
          w.push(...l, ...p);
          l = p;
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(w, 3));
    const ln = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x15181a, transparent: true, opacity: 0.75 }));
    ln.matrixAutoUpdate = false;
    scene.add(ln);
  }
  // ponton și barcă
  {
    const c = spots.find((q) => q.k == 'ponton');
    if (c) {
      const b = new Bld().at(c.x, WATER + 0.42, c.z, c.ry);
      for (let i = 0; i < 34; i++)
        b.box('lemn', 0.0 + 2.1, 0.06, 0.27, (rnd() - 0.5) * 0.05, 0, -3 + i * 0.3, [0, (rnd() - 0.5) * 0.02, 0]);
      for (let z = -3; z < 7.5; z += 2)
        for (const x of [-1, 1])
          b.geo('lemn', new T.CylinderGeometry(0.09, 0.09, 3.4, 8).translate(x * 0.98, -1.1, z), 2);
      for (const x of [-1, 1]) b.box('lemn', 0.1, 0.14, 10.2, x * 0.85, -0.1, 2);
      const h = new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        p = h.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        p.setXYZ(i, x * 0.72 * (1 - 0.35 * Math.max(0, z) ** 2), y * 0.42, z * 1.9);
      }
      h.computeVertexNormals();
      h.translate(2.1, -0.12, 4.6);
      b.geo('barca', h);
      b.box('lemn', 1.2, 0.05, 0.24, 2.1, -0.22, 4.2);
      b.box('lemn', 1.0, 0.05, 0.24, 2.1, -0.22, 5.3);
      M.barca = mk(T1.scandura, { color: 0x9ec0c4, side: 2 });
      b.mesh(scene, M);
      c.y = WATER + 0.45;
    }
  }
  // arcadă peste drumul rapid, la plecare
  {
    const b = new Bld(),
      x = XA + 95,
      y = heightAt(x, 0);
    b.at(x, y, 0, -PI / 2);
    for (const s of [1, -1]) {
      b.box('metal', 0.34, 7, 0.34, s * 9.8, 3.2, 0);
      col(x, s * -9.8, y - 0.5, 0.3, 0.7);
    }
    b.box('metal', 20, 0.3, 0.3, 0, 6.6, 0);
    b.box('metal', 20, 0.3, 0.3, 0, 5.6, 0);
    for (let i = -9; i < 9; i++) b.box('metal', 0.08, 1.3, 0.08, i + 0.5, 6.1, 0, [0, 0, i % 2 ? 0.7 : -0.7]);
    b.mesh(scene, M);
    for (const [k, z] of [
      ['rapid', 5.6],
      ['finis', 0],
      ['rapid', -5.6],
    ])
      for (const q of [1, -1]) {
        const U = SIGN[k],
          g = plate.clone();
        for (let e = 0; e < 4; e++)
          g.attributes.uv.setXY(
            e,
            U[0] + 0.002 + g.attributes.uv.getX(e) * 0.246,
            U[1] + 0.002 + g.attributes.uv.getY(e) * 0.246,
          );
        const m = new T.Mesh(g, M.semn);
        m.scale.set(3.2, 2.3, 1);
        m.position.set(x - q * 0.24, y + 6.1, z);
        m.rotation.y = (-q * PI) / 2;
        m.castShadow = true;
        scene.add(m);
      }
  }
  // ruperi: garduri, semne, căpițe lovite de mașini
  const v = V(),
    up = V(0, 1, 0),
    grid = {};
  for (const q of brk) (grid[Math.floor(q.x / 16) + ',' + Math.floor(q.z / 16)] ??= []).push(q);
  let st = 0;
  return {
    spots,
    M,
    update(dt, cars, cam, emit) {
      for (const c of cars) {
        if (c.v.lengthSq() < 1) continue;
        const i = Math.floor(c.p.x / 16),
          j = Math.floor(c.p.z / 16);
        for (let b = -1; b < 2; b++)
          for (let a = -1; a < 2; a++) {
            const L = grid[i + a + ',' + (j + b)];
            if (L)
              for (const q of L) {
                if (q.hit) continue;
                const dx = q.x - c.p.x,
                  dz = q.z - c.p.z;
                if (dx * dx + dz * dz > 16) continue;
                const f = dx * c.fw.x + dz * c.fw.z,
                  s = Math.abs(dx * c.fw.z - dz * c.fw.x),
                  R = q.k == 'gard' ? 0.9 : q.r;
                if (f > c.hf + R || f < -c.hr - R || s > c.HW + R || Math.abs(c.p.y - q.y) > 2.4) continue;
                q.hit = 1;
                q.off();
                fx.dirty?.();
                const sp = c.v.length();
                if (q.k == 'capita') {
                  for (let n = 0; n < 26; n++)
                    emit(
                      v.set(q.x, q.y + 0.4 + Math.random() * 2, q.z),
                      V((Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5).addScaledVector(
                        c.v,
                        0.45,
                      ),
                      1.3 + Math.random(),
                      0.14,
                      0.05,
                      [0.55, 0.42, 0.18],
                      2,
                      7,
                    );
                  for (let n = 0; n < 6; n++)
                    emit(
                      v.set(q.x, q.y + 1, q.z),
                      V((Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3).addScaledVector(c.v, 0.2),
                      2,
                      0.8,
                      2.6,
                      [0.5, 0.42, 0.24],
                      0.4,
                    );
                  if (!c.net) c.v.multiplyScalar(0.9);
                  fx.thud?.(q, sp, 'fan');
                } else if (q.k == 'gard') {
                  for (let n = 0; n < 3; n++) {
                    const m = new T.Mesh(PLK, M.lemn);
                    m.position.set(
                      q.x + (Math.random() - 0.5) * 2,
                      q.y + 0.4 + n * 0.3,
                      q.z + (Math.random() - 0.5) * 2,
                    );
                    m.rotation.set(0, q.ry + (Math.random() - 0.5), 0);
                    m.castShadow = true;
                    m.updateMatrixWorld();
                    fx.debris(m, c.v, up);
                  }
                  if (!c.net) c.v.multiplyScalar(0.985);
                  fx.thud?.(q, sp, 'lemn');
                } else {
                  q.o.traverse((o) => (o.matrixAutoUpdate = true));
                  q.o.visible = true;
                  fx.debris(q.o, c.v, up);
                  q.o.visible = false;
                  if (!c.net) {
                    c.v.multiplyScalar(0.988);
                    if (sp > 9 && c.cool < 0) {
                      c.cool = 0.1;
                      c.crash(
                        v.set(q.x, c.p.y, q.z).clone().addScaledVector(c.fw, -R),
                        c.fw.clone().negate(),
                        Math.min(7, 2.8 + sp * 0.06),
                      );
                    }
                  }
                  fx.thud?.(q, sp, 'metal');
                }
              }
          }
      }
      if ((st += dt) > 0.35) {
        st = 0;
        for (const s of smoke)
          if (s.distanceToSquared(cam) < 62500)
            emit(
              s,
              V(0.25 + Math.random() * 0.3, 0.9, (Math.random() - 0.5) * 0.3),
              6.5,
              0.35,
              3.1,
              [0.62, 0.63, 0.65],
              0.2,
            );
      }
      this.near(cam);
    },
    near({ x, z }) {
      for (const q of shown) if (!q.o.dead) q.o.visible = (q.x - x) ** 2 + (q.z - z) ** 2 < q.d * q.d;
    },
  };
}
const PLK = new T.BoxGeometry(0.05, 0.13, 1.7);
