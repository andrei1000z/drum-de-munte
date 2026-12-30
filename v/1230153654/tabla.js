// Tabla: caroseria e legată de un schelet de noduri și grinzi care se strivesc plastic, ca la un crash test.
// Fața și spatele cedează progresiv, habitaclul rezistă; tabla dintre noduri face cute (scurtarea ei trebuie să încapă undeva).
import * as T from 'three';
const NX = 11,
  NY = 5,
  NZ = 23,
  NN = NX * NY * NZ,
  id = (i, j, k) => i + NX * (j + NY * k),
  cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    x = cl((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
const hs = (x, y, z) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
export const LAT = { NX, NY, NZ };
const LEG = []; // grinzile: vecinii drepți și diagonalele
{
  const add = (a, b, t) => LEG.push(a, b, t);
  for (let k = 0; k < NZ; k++)
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const a = id(i, j, k);
        if (i < NX - 1) add(a, id(i + 1, j, k), 0);
        if (j < NY - 1) add(a, id(i, j + 1, k), 0);
        if (k < NZ - 1) add(a, id(i, j, k + 1), 1);
        if (i < NX - 1 && k < NZ - 1) {
          add(a, id(i + 1, j, k + 1), 2);
          add(id(i + 1, j, k), id(i, j, k + 1), 2);
        }
        if (j < NY - 1 && k < NZ - 1) {
          add(a, id(i, j + 1, k + 1), 2);
          add(id(i, j + 1, k), id(i, j, k + 1), 2);
        }
        if (i < NX - 1 && j < NY - 1) {
          add(a, id(i + 1, j + 1, k), 2);
          add(id(i + 1, j, k), id(i, j + 1, k), 2);
        }
      }
}
const NL = LEG.length / 3;
export class Tabla {
  // cutia mașinii și zona rigidă a habitaclului (între z0 și z1)
  constructor(min, max, z0, z1) {
    this.min = min;
    this.sz = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    this.o = new Float32Array(NN * 3);
    this.w = new Float32Array(NN);
    const o = this.o,
      h = (this.h = [this.sz[0] / (NX - 1), this.sz[1] / (NY - 1), this.sz[2] / (NZ - 1)]);
    for (let k = 0; k < NZ; k++)
      for (let j = 0; j < NY; j++)
        for (let i = 0; i < NX; i++) {
          const a = id(i, j, k),
            z = min[2] + k * h[2];
          o[a * 3] = min[0] + i * h[0];
          o[a * 3 + 1] = min[1] + j * h[1];
          o[a * 3 + 2] = z;
          // moale la capete, din ce în ce mai tare spre habitaclu; pragurile sunt cele mai rigide
          const f = z > z1 ? ss(z1 - 0.05, z1 + 0.55, z) : ss(z0 + 0.05, z0 - 0.5, z);
          this.w[a] = 0.035 + 0.965 * f * (0.72 + 0.5 * hs(i, j, k)) * (j == 0 ? 0.8 : 1);
        }
    this.p = new Float32Array(o);
    this.r0 = new Float32Array(NL);
    this.r = new Float32Array(NL);
    this.st = new Float32Array(NN);
    this.hf = new Uint16Array(NN * 4);
    for (let e = 0; e < NL; e++) {
      const a = LEG[e * 3] * 3,
        b = LEG[e * 3 + 1] * 3;
      this.r0[e] = this.r[e] = Math.hypot(o[a] - o[b], o[a + 1] - o[b + 1], o[a + 2] - o[b + 2]);
    }
    this.on = false;
    this.tex = null;
  }
  texture() {
    const t = new T.Data3DTexture(this.hf, NX, NY, NZ);
    t.format = T.RGBAFormat;
    t.type = T.HalfFloatType;
    t.minFilter = t.magFilter = T.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    return (this.tex = t);
  }
  reset() {
    this.p.set(this.o);
    this.r.set(this.r0);
    this.st.fill(0);
    this.hf.fill(0);
    this.on = false;
    if (this.tex) this.tex.needsUpdate = true;
  }
  // rezolvă scheletul: obstacolul nu poate fi trecut, grinzile trag și împing, iar ce trece de limita elastică rămâne îndoit
  solve(contact, n) {
    const p = this.p,
      o = this.o,
      w = this.w,
      r = this.r,
      r0 = this.r0;
    for (let it = 0; it < n; it++) {
      contact(p, it / n);
      for (let q = 0; q < NL; q++) {
        const e = it & 1 ? NL - 1 - q : q,
          A = LEG[e * 3],
          B = LEG[e * 3 + 1],
          t = LEG[e * 3 + 2],
          a = A * 3,
          b = B * 3,
          wa = w[A],
          wb = w[B],
          dx = p[b] - p[a],
          dy = p[b + 1] - p[a + 1],
          dz = p[b + 2] - p[a + 2],
          d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4,
          R = r[e],
          s = (d - R) / d / (wa + wb),
          k = d < R ? (t == 1 ? (d < r0[e] * 0.22 ? 1 : 0.42) : t == 2 ? 0.22 : 0.6) : 0.75;
        const x = dx * s * k,
          y = dy * s * k,
          z = dz * s * k;
        p[a] += x * wa;
        p[a + 1] += y * wa;
        p[a + 2] += z * wa;
        p[b] -= x * wb;
        p[b + 1] -= y * wb;
        p[b + 2] -= z * wb;
        if (t == 1) {
          // straturile nu trec unul prin altul; ce se scurtează iese în sus (capota) și în lateral (aripile)
          const g = p[b + 2] - p[a + 2],
            m = r0[e] * 0.17;
          if (g < m) {
            const f = (m - g) / (wa + wb);
            p[a + 2] -= f * wa;
            p[b + 2] += f * wb;
          }
          const c = 1 - g / r0[e];
          if (c > 0.08 && it < n * 0.7) {
            const j = ((A / NX) | 0) % NY,
              i = A % NX,
              u = c * 0.01;
            if (j >= NY - 3)
              for (const q of [a, b]) p[q + 1] += u * w[q / 3] * (j == NY - 3 ? 0.5 : 1.25) * (1 - Math.abs(i - 5) / 7);
            if (j < 2) for (const q of [a, b]) p[q + 1] -= u * 0.35 * w[q / 3];
            if (i < 3 || i > NX - 4) for (const q of [a, b]) p[q] += u * 0.7 * w[q / 3] * (i < 3 ? -1 : 1);
          }
        }
      }
    }
    contact(p, 1);
    const st = this.st;
    for (let e = 0; e < NL; e++) {
      const a = LEG[e * 3] * 3,
        b = LEG[e * 3 + 1] * 3,
        d = Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]),
        q = (d - this.r[e]) / r0[e];
      if (Math.abs(q) > 0.015) this.r[e] = d - Math.sign(q) * 0.012 * r0[e];
      const s = Math.abs(d / r0[e] - 1);
      if (s > 0.03) for (const n of [a / 3, b / 3]) st[n] = Math.max(st[n], Math.min(1, s * 1.35));
    }
    for (let i = 0; i < NN; i++) {
      const a = i * 3,
        x = p[a] - o[a],
        y = p[a + 1] - o[a + 1],
        z = p[a + 2] - o[a + 2],
        l = Math.sqrt(x * x + y * y + z * z);
      if (l > 1.05) {
        const f = 1.05 / l;
        p[a] = o[a] + x * f;
        p[a + 1] = o[a + 1] + y * f;
        p[a + 2] = o[a + 2] + z * f;
      }
    }
    this.on = true;
    this.up();
  }
  up() {
    const H = T.DataUtils.toHalfFloat,
      p = this.p,
      o = this.o,
      h = this.hf;
    for (let i = 0; i < NN; i++) {
      h[i * 4] = H(p[i * 3] - o[i * 3]);
      h[i * 4 + 1] = H(p[i * 3 + 1] - o[i * 3 + 1]);
      h[i * 4 + 2] = H(p[i * 3 + 2] - o[i * 3 + 2]);
      h[i * 4 + 3] = H(this.st[i]);
    }
    if (this.tex) this.tex.needsUpdate = true;
  }
  // zid, stâlp sau altă mașină: un front care înaintează până la cz (sg = față/spate, wd = jumătate din lățimea plată)
  front(lx, cz, sg, wd, it = 14) {
    this.solve((p) => {
      for (let i = 0; i < p.length; i += 3) {
        const z = p[i + 2] * sg;
        if (z < cz) continue;
        const e = Math.max(0, Math.abs(p[i] - lx) - wd),
          L = cz + e * e * 1.25 + e * 0.12;
        if (z > L) p[i + 2] = sg * L;
      }
    }, it);
  }
  // lovitură locală: un bolovan de rază R împins cu s metri pe direcția d
  dent(x, y, z, R, dx, dy, dz) {
    const o0 = new Float32Array(this.p),
      s = Math.hypot(dx, dy, dz);
    this.solve((p, t) => {
      for (let i = 0; i < p.length; i += 3) {
        const a = o0[i] - x,
          b = (o0[i + 1] - y) * 0.8,
          c = o0[i + 2] - z,
          q = Math.sqrt(a * a + b * b + c * c);
        if (q > R) continue;
        let k = 1 - q / R;
        k = k * k * (3 - 2 * k);
        for (let m = 0; m < 3; m++) {
          const D = [dx, dy, dz][m] * k,
            T = o0[i + m] + D,
            v = p[i + m];
          if ((T - v) * D > 0) p[i + m] = T;
        }
      }
    }, 8);
  }
  // aceeași formulă ca în shader, pentru mașinile îndoite pe procesor
  samp(x, y, z, out) {
    const h = this.h,
      m = this.min,
      u = cl((x - m[0]) / h[0], 0, NX - 1.001),
      v = cl((y - m[1]) / h[1], 0, NY - 1.001),
      q = cl((z - m[2]) / h[2], 0, NZ - 1.001),
      i = u | 0,
      j = v | 0,
      k = q | 0,
      a = u - i,
      b = v - j,
      c = q - k,
      p = this.p,
      o = this.o;
    out[0] = out[1] = out[2] = out[3] = 0;
    for (let e = 0; e < 8; e++) {
      const n = id(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2)),
        w = (e & 1 ? a : 1 - a) * (e & 2 ? b : 1 - b) * (e & 4 ? c : 1 - c),
        n3 = n * 3;
      out[0] += (p[n3] - o[n3]) * w;
      out[1] += (p[n3 + 1] - o[n3 + 1]) * w;
      out[2] += (p[n3 + 2] - o[n3 + 2]) * w;
      out[3] += this.st[n] * w;
    }
    return out;
  }
  bend(B, N, P, D) {
    const a = [0, 0, 0, 0],
      b = [0, 0, 0, 0],
      c = [0, 0, 0, 0];
    for (let i = 0; i < B.length; i += 3) {
      const x = B[i],
        y = B[i + 1],
        z = B[i + 2];
      this.samp(x, y, z, a);
      if (a[3] < 0.004 && Math.abs(a[2]) < 0.002 && Math.abs(a[0]) < 0.002) {
        P[i] = x;
        P[i + 1] = y;
        P[i + 2] = z;
        D[i / 3] = 0;
        continue;
      }
      this.samp(x, y, z + 0.1, b);
      this.samp(x, y, z - 0.1, c);
      const s = cl((c[2] - b[2]) * 5, 0, 0.85),
        f = cut(x, y, z, s, a[3]);
      P[i] = x + a[0] + N[i] * f;
      P[i + 1] = y + a[1] + N[i + 1] * f;
      P[i + 2] = z + a[2] + N[i + 2] * f;
      D[i / 3] = cl(a[3] * 1.1 + s * 0.5, 0, 1);
    }
  }
}
const vn = (x, y, z) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let a = x - i,
    b = y - j,
    c = z - k;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  c = c * c * (3 - 2 * c);
  let s = 0;
  for (let e = 0; e < 8; e++)
    s +=
      hs(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2)) *
      (e & 1 ? a : 1 - a) *
      (e & 2 ? b : 1 - b) *
      (e & 4 ? c : 1 - c);
  return s * 2 - 1;
};
const tri = (x) => {
  x -= Math.floor(x);
  const t = Math.abs(x * 2 - 1) * 2 - 1;
  return t * (1.5 - 0.5 * t * t);
};
// adâncimea cutei: o tablă scurtată cu s pe lungimea de undă L se ridică cu L/pi*radical(s)
const cut = (x, y, z, s, d) => {
  const n = vn(x * 2.1 + 3, y * 2.1, z * 2.1),
    m = vn(x * 1.3 + 9, y * 2 + 9, z * 1.7 + 9),
    q = Math.sqrt(s) * (0.72 + 0.5 * m);
  return (
    tri(z * 4.3 + n * 1.15 + x * m * 0.9) * q * 0.052 +
    tri(z * 9.5 + n * 3 - x * (1.3 + m * 3) + y) * q * 0.01 * ss(-0.3, 0.5, m) +
    vn(x * 6.5, y * 6.5 + 7, z * 6.5) * Math.min(0.03, d * 0.055)
  );
};
export const TABLA = `uniform highp sampler3D uF;uniform vec3 uF0,uF1;uniform int uN;
float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.;}
float tri(float x){float t=abs(fract(x)*2.-1.)*2.-1.;return t*(1.5-.5*t*t);}
vec4 fF(vec3 o){const vec3 n=vec3(${NX}.,${NY}.,${NZ}.);vec3 u=clamp((o-uF0)*uF1,0.,1.);return textureLod(uF,(u*(n-1.)+.5)/n,0.);}
// s = cât s-a scurtat tabla pe lungime aici, cr = cât de aproape e de muchia unei cute
vec3 dfm(vec3 o,vec3 N,out float dm,out float cr){dm=0.;cr=0.;if(uN==0)return o;vec4 a=fF(o);
#ifdef FARA_CUTE
 dm=clamp((a.a-.07)*1.1,0.,1.);return o+a.xyz;
#else
 if(a.a<.004&&dot(a.xyz,a.xyz)<4e-6)return o;
 float s=clamp((fF(o-vec3(0.,0.,.1)).z-fF(o+vec3(0.,0.,.1)).z)*5.,0.,.85),q=sqrt(s),n=vn(o*2.1+vec3(3.,0.,0.)),m=vn(o*vec3(1.3,2.,1.7)+9.),f=tri(o.z*4.3+n*1.15+o.x*m*.9);q*=.72+.5*m;
 dm=clamp(a.a*1.1+s*.5,0.,1.);cr=smoothstep(.72,1.,abs(f))*q;
 return o+a.xyz+N*(f*q*.052+tri(o.z*9.5+n*3.-o.x*(1.3+m*3.)+o.y)*q*.010*smoothstep(-.3,.5,m)+vn(o*6.5+vec3(0.,7.,0.))*min(.03,a.a*.055));
#endif
}
`;
