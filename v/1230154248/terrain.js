// Relief, drum, texturi procedurale. Totul e determinist (seed fix).
import * as T from 'three';
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  sm = (a, b, v) => {
    v = clamp((v - a) / (b - a), 0, 1);
    return v * v * (3 - 2 * v);
  };
let seed = 7;
export const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const P = new Uint8Array(512);
{
  const a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255];
}
const G = [...Array(16)].map((_, i) => [Math.cos(i * 0.3927), Math.sin(i * 0.3927)]);
export function noise(x, y, per = 256) {
  // gradient noise, repetabil la per
  const X = Math.floor(x),
    Y = Math.floor(y),
    fx = x - X,
    fy = y - Y,
    m = (v) => (((v % per) + per) % per) & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (i, j, dx, dy) => {
    const q = G[P[P[m(X + i)] + m(Y + j)] & 15];
    return q[0] * dx + q[1] * dy;
  };
  return (
    1.5 * lerp(lerp(g(0, 0, fx, fy), g(1, 0, fx - 1, fy), u), lerp(g(0, 1, fx, fy - 1), g(1, 1, fx - 1, fy - 1), u), v)
  );
}
const fbm = (x, y, o) => {
  let s = 0,
    a = 0.5;
  for (; o--;) {
    s += a * noise(x, y);
    x = x * 2.03 + 17;
    y = y * 2.03 + 31;
    a *= 0.5;
  }
  return s;
};
const ridge = (x, y, o) => {
  let s = 0,
    a = 0.55,
    w = 1;
  for (; o--;) {
    let n = 1 - Math.abs(noise(x, y));
    n *= n * w;
    s += n * a;
    w = clamp(n * 1.6, 0, 1);
    x = x * 2.07 + 9;
    y = y * 2.07 + 5;
    a *= 0.5;
  }
  return s;
};
export const WATER = 8,
  N = 512,
  S = 4,
  HALF = (N * S) / 2,
  W = N + 1;
function natural0(x, z) {
  const r = Math.hypot(x, z),
    n = fbm(x / 230, z / 230, 3);
  let h = 30 + 34 * n + 5 * fbm(x / 45, z / 45, 3);
  const l = sm(330, 150, Math.hypot(x + 40, z - 30) + n * 90);
  h = lerp(h, -9, l);
  const m = sm(470, 1050, r + n * 170);
  if (m > 0) h += m * (30 + 430 * Math.pow(ridge(x / 560 + 3, z / 560, 6), 1.7));
  return h;
}
// drumul: buclă închisă
const cps = [];
for (let i = 0; i < 15; i++) {
  const a = (i / 15) * 6.2832,
    r = 425 + 75 * Math.sin(a * 3 + 1) + 45 * Math.sin(a * 5 + 2);
  cps.push(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
}
const curve = new T.CatmullRomCurve3(cps, true, 'centripetal');
curve.arcLengthDivisions = 1500;
export const RN = Math.round(curve.getLength() / 2.5);
export const road = [],
  HWY = 8.2; // bucla are 4,2 m de la ax la margine, drumul rapid 8,2
{
  const pts = curve.getSpacedPoints(RN);
  let hs = [];
  for (let i = 0; i < RN; i++) hs.push(Math.max(WATER + 3.5, natural0(pts[i].x, pts[i].z)));
  {
    const h0 = hs[0];
    for (let i = -46; i <= 46; i++) {
      const k = (i + RN) % RN;
      hs[k] = lerp(h0, hs[k], sm(22, 46, Math.abs(i)));
    }
  }
  for (let k = 0; k < 5; k++) {
    const o = hs.slice(),
      w = 34;
    let s = 0;
    for (let i = -w; i <= w; i++) s += o[(i + RN) % RN];
    for (let i = 0; i < RN; i++) {
      hs[i] = s / (2 * w + 1);
      s += o[(i + w + 1) % RN] - o[(i - w + RN) % RN];
    }
  }
  for (let i = 0; i < RN; i++) {
    const a = pts[(i + RN - 1) % RN],
      b = pts[(i + 1) % RN],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    road.push({ x: pts[i].x, z: pts[i].z, h: hs[i], tx: (b.x - a.x) / l, tz: (b.z - a.z) / l, rail: [0, 0], w: 4.2 });
  }
}
// Drumul rapid: pleacă din curba cea mai estică a buclei și merge drept printr-un canion, până la un platou rotund de asfalt
export const XA = road[0].x,
  XB = 5215,
  PAD = { x: XB + 75, z: 0, r: 80, h: 0 },
  HN = Math.round((XB - XA) / 2.5);
const hwh = (x) => {
  const t = clamp((x - XA) / (XB - XA), 0, 1);
  return (
    road[0].h +
    17 * t * t * (3 - 2 * t) +
    2.4 * Math.sin((x - XA) / 235) * sm(120, 800, x - XA) * sm(XB - 60, XB - 800, x)
  );
};
for (let i = 0; i <= HN; i++) {
  const x = lerp(XA, XB, i / HN);
  road.push({ x, z: 0, h: hwh(x), tx: 1, tz: 0, rail: [0, 0], w: HWY });
}
PAD.h = hwh(XB);
export const RT = road.length,
  along = (i, k) => (i < RN ? (((i + k) % RN) + RN) % RN : clamp(i + k, RN, RT - 1));
function natural(x, z) {
  let h = natural0(x, z);
  if (x > 430 && x < 6200) {
    const a = Math.abs(z),
      n = fbm(x / 140, z / 140, 3),
      w = sm(430, 650, x) * sm(5950, 5450, x);
    if (w > 0) {
      const p = Math.hypot(Math.max(0, x - XB), z),
        d = x > XB ? Math.max(0, p - 60) : a,
        t = sm(z > 0 ? 64 : 46, z > 0 ? 640 : 300, d + n * 70),
        f = hwh(x) - 1.1 + n * 6 * sm(16, 80, d) + sm(30, 120, d) * 4;
      h = lerp(h, lerp(f, Math.max(h, f), t), w);
    }
  }
  return h;
}
// două grile de înălțimi: zona lacului și canionul
const mk = (x0, z0, nx, nz) => {
  const n = (nx + 1) * (nz + 1);
  return {
    x0,
    z0,
    nx,
    nz,
    w: nx + 1,
    H: new Float32Array(n),
    RD: new Float32Array(n).fill(99),
    RI: new Int16Array(n).fill(-1),
    SH: new Float32Array(n),
  };
};
export const GA = mk(-HALF, -HALF, N, N),
  GB = mk(HALF, -256, 1120, 128),
  GR = [GA, GB],
  { H, RD, RI, SH } = GA;
export const grid = (x, z) => (x > HALF && Math.abs(z) < 256 ? GB : GA);
for (const g of GR) {
  for (let i = 0; i < RT; i++) {
    const p = road[i],
      cx = Math.round((p.x - g.x0) / S),
      cz = Math.round((p.z - g.z0) / S),
      o = p.w - 4.2;
    if (cx < -16 || cz < -16 || cx > g.nx + 16 || cz > g.nz + 16) continue;
    for (let b = -15; b <= 15; b++)
      for (let a = -15; a <= 15; a++) {
        const u = cx + a,
          v = cz + b;
        if (u < 0 || v < 0 || u > g.nx || v > g.nz) continue;
        const k = v * g.w + u,
          d = Math.hypot(u * S + g.x0 - p.x, v * S + g.z0 - p.z) - o;
        if (d < g.RD[k]) {
          g.RD[k] = d;
          g.RI[k] = i;
        }
      }
  }
  for (let j = 0; j <= g.nz; j++)
    for (let i = 0; i <= g.nx; i++) {
      const k = j * g.w + i,
        x = i * S + g.x0,
        z = j * S + g.z0;
      let h = natural(x, z);
      const q = Math.hypot(x - PAD.x, z - PAD.z) - PAD.r + 4.2;
      if (q < g.RD[k] && q < 56) {
        g.RD[k] = q;
        g.RI[k] = RT - 1;
      }
      const d = g.RD[k];
      if (d < 52) h = lerp(road[g.RI[k]].h - 0.3, h, sm(10, 50, d));
      g.H[k] = h;
    }
}
// ceață: densitate scade cu altitudinea, lumina soarelui se împrăștie în ea
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFV;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFV=mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment =
  '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFV;uniform float fogDensity;\n#endif';
export const SUN = new T.Vector3(-0.62, 0.5, 0.6).normalize();
// seară cu lună (implicit) sau zi; se alege din meniu. Seara, SUN e direcția lunii
// vremea: w = cât de ud e, r = cât de tare plouă, f = fulger
export const VREME = { w: { value: 0 }, r: { value: 0 }, f: { value: 0 }, t: { value: 0 } };
export const SEARA = (() => {
  if (self.ORA) return self.ORA != 'zi';
  try {
    return localStorage.getItem('ora') != 'zi';
  } catch (e) {
    return true;
  }
})();
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{float D=length(vFV);vec3 W=(vec4(vFV/D,0.)*viewMatrix).xyz;float y0=cameraPosition.y,y1=y0+W.y*D,av=exp(-max(0.,min(y0,y1)-8.)*.006)*.5+exp(-max(0.,max(y0,y1)-8.)*.006)*.5;
float F=1.-exp(-D*(fogDensity*(.35+av*1.5)));float m=max(0.,dot(W,vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*.62+${SEARA ? 'vec3(.055,.075,.12)' : 'vec3(.75,.5,.27)'}*(pow(m,5.)*.55+pow(m,28.)*.6),F);}
#endif`;
{
  const l = Math.hypot(SUN.x, SUN.z),
    dx = SUN.x / l,
    dz = SUN.z / l,
    sl = SUN.y / l; // umbra munților, precalculată
  for (const { nx, nz, w, H, SH } of GR)
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        let s = 1;
        const h = H[j * w + i];
        for (let t = 2; t < 130; t += 1 + t * 0.12) {
          const a = Math.round(i + dx * t),
            b = Math.round(j + dz * t);
          if (a < 0 || b < 0 || a > nx || b > nz) break;
          s = Math.min(s, 0.5 + (h + t * S * sl - H[b * w + a]) / (t * S * 0.06));
          if (s <= 0) {
            s = 0;
            break;
          }
        }
        SH[j * w + i] = clamp(s, 0, 1);
      }
}
export function gridH(x, z) {
  const g = grid(x, z),
    { H, w } = g;
  let a = clamp((x - g.x0) / S, 0, g.nx - 0.001),
    b = clamp((z - g.z0) / S, 0, g.nz - 0.001);
  const i = a | 0,
    j = b | 0,
    k = j * w + i;
  a -= i;
  b -= j;
  return a + b < 1
    ? H[k] + (H[k + 1] - H[k]) * a + (H[k + w] - H[k]) * b
    : H[k + w + 1] + (H[k + w] - H[k + w + 1]) * (1 - a) + (H[k + 1] - H[k + w + 1]) * (1 - b);
}
// valoarea unei hărți (RD, SH) în cel mai apropiat nod
export const cellAt = (x, z, m) => {
  const g = grid(x, z);
  return g[m][clamp(Math.round((z - g.z0) / S), 0, g.nz) * g.w + clamp(Math.round((x - g.x0) / S), 0, g.nx)];
};
const R = { i: 0, lat: 99, h: 0, t: 0, l: 99, w: 4.2 };
export function roadAt(x, z) {
  // cel mai apropiat drum; lat>0 = dreapta sensului de mers, l = distanța raportată la margine (4,2 = marginea asfaltului)
  const g = grid(x, z),
    i = clamp(Math.round((x - g.x0) / S), 0, g.nx),
    j = clamp(Math.round((z - g.z0) / S), 0, g.nz),
    c = g.RI[j * g.w + i];
  R.lat = R.l = 99;
  R.i = -1;
  if (c < 0) return R;
  let best = 1e9;
  for (let q = -4; q < 4; q++) {
    const m = along(c, q),
      n = along(m, 1),
      a = road[m],
      b = road[n],
      ex = b.x - a.x,
      ez = b.z - a.z,
      l2 = ex * ex + ez * ez;
    if (!l2) continue;
    const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / l2, 0, 1),
      px = x - a.x - ex * t,
      pz = z - a.z - ez * t,
      d = px * px + pz * pz;
    if (d < best) {
      best = d;
      R.i = m;
      R.t = t;
      R.h = lerp(a.h, b.h, t);
      R.lat = Math.sqrt(d) * Math.sign(-px * ez + pz * ex);
    }
  }
  R.w = road[R.i].w;
  R.l = Math.abs(R.lat) - R.w + 4.2;
  if (x > XB - 20) {
    const d = Math.hypot(x - PAD.x, z - PAD.z) - PAD.r + 4.2;
    if (d < R.l) {
      R.l = d;
      R.h = PAD.h;
      R.i = RT - 1;
    }
  }
  return R;
}
// rampe: cocoașe adunate peste teren; urcare care se arcuiește, apoi o coborâre scurtă
export const RAMPE = [];
const rk = {},
  RC = 24;
export const ramp = (q) => {
  RAMPE.push(q);
  const R = q.L + q.w + 3;
  for (let a = Math.floor((q.x - R) / RC); a <= Math.floor((q.x + R) / RC); a++)
    for (let b = Math.floor((q.z - R) / RC); b <= Math.floor((q.z + R) / RC); b++) (rk[a * 4096 + b] ??= []).push(q);
};
const cocoasa = (x, z) => {
  const c = rk[Math.floor(x / RC) * 4096 + Math.floor(z / RC)];
  if (!c) return 0;
  let h = 0;
  for (const q of c) {
    const dx = x - q.x,
      dz = z - q.z,
      s = Math.sin(q.a),
      k = Math.cos(q.a),
      u = dx * s + dz * k,
      w = Math.abs(dx * k - dz * s);
    if (u < -q.L || u > q.B || w > q.w + 1.3) continue;
    const t = u < 0 ? Math.pow((u + q.L) / q.L, 1.7) : (1 - u / q.B) * (1 - u / q.B) * (1 + (2 * u) / q.B);
    h = Math.max(h, q.H * t * (w < q.w ? 1 : 1 - sm(0, 1, (w - q.w) / 1.3)));
  }
  return h;
};
export function heightAt(x, z) {
  const g = gridH(x, z),
    r = roadAt(x, z),
    l = r.l;
  return (l < 4.2 ? r.h : l < 6.5 ? lerp(r.h, g, (l - 4.2) / 2.3) : g) + cocoasa(x, z);
}
export function normalAt(x, z, o) {
  const e = 0.45;
  return o.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
}
// parapet unde terenul cade
for (const s of [0, 1]) {
  const g = s ? 1 : -1,
    f = road.map((p) => {
      const x = p.x - p.tz * 26 * g,
        z = p.z + p.tx * 26 * g;
      return gridH(x, z) < p.h - 3.2;
    });
  for (let i = 0; i < RN; i++) {
    let c = 0;
    for (let k = -7; k <= 7; k++) c += f[(i + k + RN) % RN];
    road[i].rail[s] = c > 7 ? 1 : 0;
  }
  for (let i = RN + 9; i < RT - 9; i++) road[i].rail[s] = 1;
  for (let i = -8; i <= 8; i++) road[(i + RN) % RN].rail[s] = 0;
}

export function detailTex() {
  const n = 256,
    d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        f = (p, o) => {
          let s = 0,
            a = 0.5;
          for (; o--; p *= 2, a *= 0.5) s += a * noise(u * p, v * p, p);
          return s;
        },
        k = (y * n + x) * 4;
      d[k] = clamp(128 + 190 * f(16, 4), 0, 255);
      const rr = 1 - Math.abs(f(6, 5)) * 2.6;
      d[k + 1] = clamp(40 + 190 * rr * rr, 0, 255);
      d[k + 2] = clamp(128 + 300 * f(48, 2), 0, 255);
      d[k + 3] = clamp(128 + 210 * f(4, 4), 0, 255);
    }
  const t = new T.DataTexture(d, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function terrainMat(det, tx) {
  const m = new T.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uW = VREME.w;
    s.uniforms.det = { value: det };
    for (const k of ['grass', 'forest', 'cliff']) s.uniforms['t_' + k] = { value: tx[k] };
    s.uniforms.n_g = { value: tx['grass-n'] };
    s.uniforms.n_c = { value: tx['cliff-n'] };
    s.vertexShader =
      'attribute vec2 aux;varying vec2 vA;varying vec3 vP,vN2;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aux;vP=position;vN2=normal;');
    s.fragmentShader =
      `uniform float uW;uniform sampler2D det,t_grass,t_forest,t_cliff,n_g,n_c;varying vec2 vA;varying vec3 vP,vN2;vec3 wn;float rgh;
 #define TX(t,q,k) textureGrad(t,vP.q*k,dx.q*k,dy.q*k)
 // o față a stâncii: culoare la două scări și normală; departe rămâne doar scara mare
 void fata(vec2 p,vec2 px,vec2 py,float w,bool hi,inout vec3 c1,inout vec3 c2,out vec2 n){c2+=textureGrad(t_cliff,p*.0123,px*.0123,py*.0123).rgb*w;n=(textureGrad(n_c,p*.0123,px*.0123,py*.0123).xy*2.-1.)*1.3;if(hi){c1+=textureGrad(t_cliff,p*.07,px*.07,py*.07).rgb*w;n+=(textureGrad(n_c,p*.07,px*.07,py*.07).xy*2.-1.)*.9;}}
` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   vec3 n0=normalize(vN2),dx=dFdx(vP),dy=dFdy(vP);float dist=length(vViewPosition);vec4 a=texture2D(det,vP.xz*.23),b=texture2D(det,vP.xz*.027),c=texture2D(det,vP.xz*.004);
   float steep=1.-n0.y+(b.a-.5)*.16+(c.a-.5)*.1,al=smoothstep(120.,240.,vP.y+(c.a-.5)*90.),rk=0.,r2g=.5,nearK=smoothstep(140.,15.,dist);vec3 f1=texture2D(t_forest,vP.xz*.31).rgb,ro=vec3(0.),rn=vec3(0.),gr=vec3(0.);vec2 gn=vec2(0.);
   if(steep+al*.06>.125||vP.y>170.){vec2 sv=abs(n0.x)>abs(n0.z)?vP.zy:vP.xy,sx=abs(n0.x)>abs(n0.z)?dx.zy:dx.xy,sy=abs(n0.x)>abs(n0.z)?dy.zy:dy.xy;const vec2 kk=vec2(.011,.017);r2g=textureGrad(det,sv*kk,sx*kk,sy*kk).g;}
   if(steep+al*.06>.125){ // stânca se calculează doar pe pante, numai pe fețele care contează
    vec3 wt=pow(abs(n0),vec3(5.));wt*=step(.05,wt/(wt.x+wt.y+wt.z));wt/=wt.x+wt.y+wt.z;bool hi=dist<420.;float hk=smoothstep(420.,300.,dist);vec3 c1=vec3(0.),c2=vec3(0.);vec2 n;
    if(wt.x>0.){fata(vP.zy,dx.zy,dy.zy,wt.x,hi,c1,c2,n);rn+=vec3(0.,n.y,n.x)*wt.x;}if(wt.y>0.){fata(vP.xz,dx.xz,dy.xz,wt.y,hi,c1,c2,n);rn+=vec3(n.x,0.,n.y)*wt.y;}if(wt.z>0.){fata(vP.xy,dx.xy,dy.xy,wt.z,hi,c1,c2,n);rn+=vec3(n.x,n.y,0.)*wt.z;}
    c1=mix(vec3(0.3407,0.3222,0.3174),c1,hk);vec2 st=vec2(vP.y*.021+b.a*.12,.37);float strata=textureGrad(det,st,vec2(dx.y*.021,0.),vec2(dy.y*.021,0.)).a;
    ro=c1*c2*2.5*mix(vec3(.72,.7,.68),vec3(1.12,1.08,1.),strata)*(.55+.75*r2g);ro=mix(ro,ro*vec3(.62,.68,.5),smoothstep(.55,.8,c.a+n0.y*.3)*.6);rk=smoothstep(.17,.27,steep+al*.06+(c1.r-.4)*.12);}
   if(rk<.99){vec3 g2=TX(t_grass,zx,.037).rgb,g1=vec3(0.0887,0.1075,0.0333);gn=(TX(n_g,zx,.037).xy*2.-1.)*.7*smoothstep(700.,250.,dist);if(dist<300.){g1=mix(g1,TX(t_grass,xz,.16).rgb,smoothstep(300.,200.,dist));if(nearK>0.)gn+=(TX(n_g,xz,.16).xy*2.-1.)*nearK;}
    gr=mix(g2,g1*g2*3.2,.35+.4*nearK);gr*=mix(vec3(.80,1.12,.72),vec3(1.16,1.18,.78),smoothstep(.35,.7,c.a*.6+b.r*.4))*1.3;gr=mix(gr,f1*.62*(.6+.8*b.r),smoothstep(.5,.62,b.a*.55+c.r*.45)*.8);gr=mix(gr,gr*vec3(1.35,1.15,.95),al);}
   vec3 col=mix(gr,ro,rk);float shore=1.-smoothstep(8.6,11.,vP.y+b.a*1.5);vec3 gv=f1*vec3(.95,.97,1.05)*(.45+a.b*1.05);col=mix(col,gv*1.15*(vP.y<8.25?.45:1.),shore);
   float rd=1.-smoothstep(5.2,7.6,vA.y+(a.r-.5)*2.);col=mix(col,gv,rd);
   float sn=smoothstep(225.,300.,vP.y+(b.a-.5)*90.+(r2g-.5)*50.)*smoothstep(.62,.36,steep);col=mix(col,vec3(.84,.89,.96)*(.9+.2*a.r),sn);
   wn=normalize(n0+mix(vec3(gn.x,0.,gn.y)*.8,rn*.95,rk)*(1.-sn*.75));rgh=mix(.96,.92,rk);rgh=mix(rgh,.55,sn);rgh=mix(rgh,.35,shore*step(vP.y,8.5));
   diffuseColor.rgb=col;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'diffuseColor.rgb*=1.-.34*uW;float roughnessFactor=rgh*(1.-.3*uW);',
        )
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);')
        .replace(
          '#include <aomap_fragment>',
          'float cl=vA.x*mix(.45,1.,smoothstep(.38,.52,texture2D(det,vP.xz*.0009+.2).a));reflectedLight.directDiffuse*=cl;reflectedLight.directSpecular*=cl;reflectedLight.indirectDiffuse*=mix(.72,1.,vA.x);',
        );
  };
  return m;
}

// după ce ajunge pe placa video, copia din memorie nu mai e necesară
export const liber = (g) => {
  const f = function () {
    this.array = null;
  };
  for (const k in g.attributes) g.attributes[k].onUpload(f);
  g.index?.onUpload(f);
};
export function buildTerrain(scene, mat) {
  const lods = [],
    C = 32;
  for (const { x0, z0, nx: NX, nz: NZ, w: W, H, RD, SH } of GR) {
    const nx = new Float32Array(W * (NZ + 1) * 3),
      v = new T.Vector3();
    for (let j = 0; j <= NZ; j++)
      for (let i = 0; i <= NX; i++) {
        const k = j * W + i,
          l = H[j * W + Math.max(0, i - 1)],
          r = H[j * W + Math.min(NX, i + 1)],
          u = H[Math.max(0, j - 1) * W + i],
          d = H[Math.min(NZ, j + 1) * W + i];
        v.set(l - r, 2 * S, u - d).normalize();
        nx[k * 3] = v.x;
        nx[k * 3 + 1] = v.y;
        nx[k * 3 + 2] = v.z;
      }
    const chunk = (ci, cj, st) => {
      const n = C / st,
        p = [],
        q = [],
        a = [],
        ix = [],
        w = n + 3;
      for (let j = -1; j <= n + 1; j++)
        for (let i = -1; i <= n + 1; i++) {
          const sk = i < 0 || j < 0 || i > n || j > n,
            gi = ci * C + clamp(i, 0, n) * st,
            gj = cj * C + clamp(j, 0, n) * st,
            k = gj * W + gi;
          p.push(gi * S + x0, H[k] - (sk ? st * 2.5 : 0), gj * S + z0);
          q.push(nx[k * 3], nx[k * 3 + 1], nx[k * 3 + 2]);
          a.push(SH[k], RD[k]);
        }
      for (let j = 0; j < w - 1; j++)
        for (let i = 0; i < w - 1; i++) {
          const k = j * w + i;
          ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(q, 3));
      g.setAttribute('aux', new T.Float32BufferAttribute(a, 2));
      g.setIndex(ix);
      g.computeBoundingSphere();
      liber(g);
      const m = new T.Mesh(g, mat);
      m.renderOrder = 3;
      m.receiveShadow = st == 1;
      m.matrixAutoUpdate = false;
      scene.add(m);
      return m;
    };
    // blocuri de 4x4 bucăți; când tot blocul e departe se desenează o singură dată
    const big = (bi, bj) => {
      const nx2 = Math.min(4, NX / C - bi * 4),
        nz2 = Math.min(4, NZ / C - bj * 4),
        st = 4,
        nw = (C / st) * nx2,
        nh = (C / st) * nz2,
        p = [],
        q = [],
        a = [],
        ix = [],
        w = nw + 3;
      for (let j = -1; j <= nh + 1; j++)
        for (let i = -1; i <= nw + 1; i++) {
          const sk = i < 0 || j < 0 || i > nw || j > nh,
            gi = bi * 4 * C + clamp(i, 0, nw) * st,
            gj = bj * 4 * C + clamp(j, 0, nh) * st,
            k = gj * W + gi;
          p.push(gi * S + x0, H[k] - (sk ? st * 2.5 : 0), gj * S + z0);
          q.push(nx[k * 3], nx[k * 3 + 1], nx[k * 3 + 2]);
          a.push(SH[k], RD[k]);
        }
      for (let j = 0; j < nh + 2; j++)
        for (let i = 0; i < nw + 2; i++) {
          const k = j * w + i;
          ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(q, 3));
      g.setAttribute('aux', new T.Float32BufferAttribute(a, 2));
      g.setIndex(ix);
      g.computeBoundingSphere();
      liber(g);
      const m = new T.Mesh(g, mat);
      m.renderOrder = 3;
      m.matrixAutoUpdate = false;
      m.visible = false;
      scene.add(m);
      return m;
    };
    for (let bj = 0; bj < NZ / C / 4; bj++)
      for (let bi = 0; bi < NX / C / 4; bi++) {
        const b = { big: big(bi, bj), c: [] };
        for (let j = bj * 4; j < Math.min(NZ / C, bj * 4 + 4); j++)
          for (let i = bi * 4; i < Math.min(NX / C, bi * 4 + 4); i++)
            b.c.push({ x: (i + 0.5) * C * S + x0, z: (j + 0.5) * C * S + z0, m: [1, 2, 4].map((s) => chunk(i, j, s)) });
        lods.push(b);
      }
  }
  // munții din zare
  // două plase: una fină în jurul zonei de joc și una rară până la orizont, care intră puțin sub cea fină
  const X0 = -1700,
    X1 = 6700,
    Z1 = 1500,
    fh = (x, z) => {
      const q = Math.max(Math.abs(x), Math.abs(z)),
        in2 = x > HALF - 150 && x < 5504 - 60 && Math.abs(z) < 206,
        o = Math.max(-x, Math.abs(z), x - 5000);
      return q < HALF - 50 || in2
        ? -60
        : natural(x, z) * (1 + sm(1500, 4500, o) * 0.45) -
            25 * sm(1300, 1000, x > 0 && Math.abs(z) < HALF ? Math.max(1000, Math.abs(z) * 1.3 + 700) : q);
    },
    ld = Math.hypot(SUN.x, SUN.z),
    lx = SUN.x / ld,
    lz = SUN.z / ld,
    ls = SUN.y / ld;
  const zare = (x0, x1, z0, z1, c, rar, buc) => {
    const nx = Math.round((x1 - x0) / c),
      nz = Math.round((z1 - z0) / c),
      w = nx + 1,
      p = [],
      a = [],
      ix = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = x0 + i * c,
          z = z0 + j * c,
          d = Math.min(x - X0, X1 - x, Z1 - Math.abs(z));
        p.push(x, rar && d > 150 ? -60 : fh(x, z) - (rar && d > 50 ? 14 : 0), z);
      }
    const y = (i, j) => p[(j * w + i) * 3 + 1]; // umbra pe care și-o fac munții între ei
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        let s = 1;
        const h = y(i, j);
        for (let t = 1; t < 1500 / c && s > 0; t += 1 + t * 0.1) {
          const u = Math.round(i + lx * t),
            v = Math.round(j + lz * t);
          if (u < 0 || v < 0 || u > nx || v > nz) break;
          s = Math.min(s, 0.5 + (h + t * c * ls - y(u, v)) / (t * c * 0.09));
        }
        a.push(clamp(s, 0.06, 0.95), 99);
      }
    const jos = (k) => p[k * 3 + 1] <= -59,
      tri = (q, r, t) => {
        if (!(jos(q) && jos(r) && jos(t))) ix.push(q, r, t);
      };
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * w + i;
        tri(k, k + w, k + 1);
        tri(k + 1, k + w, k + w + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('aux', new T.Float32BufferAttribute(a, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    bucati(g, buc, (q) => {
      const far = new T.Mesh(q, mat);
      far.renderOrder = 4;
      far.matrixAutoUpdate = false;
      scene.add(far);
      return far;
    });
    liber(g);
  };
  zare(-4500, 9000, -5000, 5000, 100, true, 2600);
  zare(X0, X1, -Z1, Z1, 100 / 3, false, 1200);
  return (c) => {
    for (const b of lods) {
      let far = true;
      for (const l of b.c) {
        l.d = Math.max(Math.abs(c.x - l.x), Math.abs(c.z - l.z));
        if (l.d < 420) far = false;
      }
      b.big.visible = far;
      for (const l of b.c) {
        const k = far ? 9 : l.d < 150 ? 0 : l.d < 420 ? 1 : 2;
        l.m[0].visible = k == 0;
        l.m[1].visible = k == 1;
        l.m[2].visible = k == 2;
      }
    }
  };
}

// împarte o plasă mare pe pătrate de latură c; bucățile folosesc aceleași vârfuri, dar se sar când nu se văd
export function bucati(g, c, f) {
  const I = g.index.array,
    p = g.attributes.position,
    B = {};
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i],
      b = I[i + 1],
      d = I[i + 2],
      k =
        Math.floor((p.getX(a) + p.getX(b) + p.getX(d)) / 3 / c) +
        ',' +
        Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(d)) / 3 / c + 0.5);
    (B[k] ??= []).push(a, b, d);
  }
  const v = new T.Vector3(),
    o = [];
  for (const k in B) {
    const q = new T.BufferGeometry(),
      bx = new T.Box3();
    for (const a in g.attributes) q.setAttribute(a, g.attributes[a]);
    q.setIndex(B[k]);
    for (const i of B[k]) bx.expandByPoint(v.fromBufferAttribute(p, i));
    bx.getBoundingSphere((q.boundingSphere = new T.Sphere()));
    q.boundingSphere.radius += 1.5;
    o.push(f(q));
  }
  return o;
}

export function buildRoad(scene, det, tx) {
  const p = [],
    uv = [],
    ix = [],
    rw = [],
    prof = [
      [-5.6, -0.42],
      [-4.3, -0.02],
      [-4.1, 0.03],
      [0, 0.07],
      [4.1, 0.03],
      [4.3, -0.02],
      [5.6, -0.42],
    ],
    n = prof.length;
  // o panglică pe fiecare drum; rw: 0 bucla, 1 drumul rapid, 2 platoul; marcajul lipsește în intersecție
  const strip = (a, b, cl, ty, dy) => {
    const s0 = p.length / 3;
    for (let i = a; i <= b; i++) {
      const r = road[cl ? i % RN : i],
        o = r.w - 4.2,
        fl = ty ? 26 * Math.pow(clamp(1 - (i - a) / 16, 0, 1), 2) : 0;
      for (const [l0, y] of prof) {
        const l = l0 + Math.sign(l0) * (o + fl) * (ty ? 1 : 0);
        p.push(r.x - r.tz * l, r.h + y + dy, r.z + r.tx * l);
        uv.push(l0 + Math.sign(l0) * o * (ty ? 1 : 0), (i - a) * 2.5);
        rw.push(ty, ty ? clamp((i - a - 13) / 2, 0, 1) : cl && Math.min(i % RN, RN - (i % RN)) < 13 ? 0 : 1);
      }
    }
    for (let i = 0; i < b - a; i++)
      for (let k = 0; k < n - 1; k++) {
        const q = s0 + i * n + k;
        ix.push(q, q + 1, q + n, q + 1, q + n + 1, q + n);
      }
  };
  strip(0, RN, true, 0, 0);
  strip(RN, RT - 1, false, 1, -0.012);
  {
    const c = p.length / 3,
      q = 72;
    p.push(PAD.x, PAD.h + 0.06, PAD.z);
    uv.push(0, 0);
    rw.push(2, 1);
    for (const [r, y] of [
      [40, 0.05],
      [PAD.r, 0.035],
      [PAD.r + 1.6, -0.42],
    ])
      for (let i = 0; i <= q; i++) {
        const a = (i / q) * 6.28318;
        p.push(PAD.x + Math.cos(a) * r, PAD.h + y, PAD.z + Math.sin(a) * r);
        uv.push(r, a * 40);
        rw.push(2, 1);
      }
    for (let i = 0; i < q; i++) {
      ix.push(c, c + 2 + i, c + 1 + i);
      for (let k = 0; k < 2; k++) {
        const b = c + 1 + k * (q + 1) + i;
        ix.push(b, b + 1, b + q + 1, b + 1, b + q + 2, b + q + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('rw', new T.Float32BufferAttribute(rw, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ roughness: 0.9 });
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uW: VREME.w, uR: VREME.r, uT: VREME.t });
    s.uniforms.det = { value: det };
    s.uniforms.tf = { value: tx.forest };
    s.vertexShader =
      'attribute vec2 rw;varying vec2 vW;varying vec3 vP;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vW=rw;');
    s.fragmentShader =
      'uniform sampler2D det,tf;uniform float uW,uR,uT;varying vec2 vW;varying vec3 vP;float rgh,bal;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
  bool hw=vW.x>.5&&vW.x<1.5,pd=vW.x>1.5;vec2 U=pd||vW.y<.99?vP.xz:vUv;vec4 a=texture2D(det,U*.9),b=texture2D(det,U*vec2(.09,.03)),c=texture2D(det,U*vec2(.05,.05));float l=abs(vUv.x),e=pd?l-75.8:hw?l-4.:l;
  vec3 col=vec3(.075,.077,.082)*(.6+.85*a.b)*(.8+.45*b.a);
  float tr=pd?.5*b.g:exp(-pow((abs((hw?mod(l,3.75)+.12:l)-2.)-.75)*3.,2.));col*=1.-.2*tr;
  float cr=smoothstep(.86,.9,c.g)*smoothstep(.5,.62,b.a);col*=1.-.6*cr;
  float w;if(pd)w=smoothstep(.09,.07,abs(l-76.5))+smoothstep(.09,.07,abs(l-30.))*step(fract(vUv.y/12.),.5);else if(hw)w=smoothstep(.1,.08,abs(l-7.65))+smoothstep(.08,.06,abs(l-.17))+smoothstep(.08,.06,abs(l-3.9))*step(fract(vUv.y/12.),.36);else w=smoothstep(.07,.05,abs(l-3.75))+smoothstep(.08,.06,l)*step(fract(vUv.y/9.),.42);w*=vW.y;col=mix(col,vec3(.66)*(.6+.4*a.r),clamp(w,0.,1.)*smoothstep(.22,.42,a.b+b.r*.3));
  float gv=smoothstep(4.02,4.25,e+(a.r-.5)*.35);col=mix(col,texture2D(tf,vP.xz*.31).rgb*vec3(.95,.97,1.05)*(.45+texture2D(det,vP.xz*.23).b*1.05),gv);rgh=mix(.86-.2*tr,1.,gv);
  // ud: mai închis și lucios; în făgașe și în gropi stă apa, lisă ca oglinda
  bal=uW*(1.-gv)*smoothstep(.62-.22*uW,.80-.18*uW,b.a*.62+c.g*.38+tr*.10-a.b*.05);col*=1.-uW*(.42+.16*bal)*(1.-gv*.35);rgh=mix(rgh,mix(mix(.34+.16*a.r,.075,bal),.8,gv),uW);diffuseColor.rgb=col;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `if(uR>.02&&length(vViewPosition)<34.){vec2 g=vP.xz*3.1,id=floor(g);float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5),t=fract(uT*1.7+h*7.),h2=fract(h*91.7);vec2 q=fract(g)-.5-(vec2(h2,fract(h*37.))-.5)*.5;float d=length(q),R=t*.42,k=sin((d-R)*52.)*smoothstep(.10,.0,abs(d-R))*(1.-t)*step(h2,uR)*(1.-smoothstep(16.,34.,length(vViewPosition)));normal=normalize(normal+(viewMatrix*vec4(q.x/max(d,.01),0.,q.y/max(d,.01),0.)).xyz*k*(.10+.30*bal));}`,
        )
        .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular/=1.+reflectedLight.directSpecular*1.6;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;');
  };
  bucati(g, 420, (q) => {
    const M = new T.Mesh(q, m);
    M.receiveShadow = true;
    M.matrixAutoUpdate = false;
    scene.add(M);
    return M;
  });
  // parapet metalic
  const rp = [],
    ri = [],
    pf = [
      [0, 0.42],
      [0.05, 0.48],
      [0, 0.55],
      [0, 0.6],
      [0.05, 0.67],
      [0, 0.74],
    ],
    posts = [];
  for (const s of [0, 1])
    for (let i = 0; i < RT; i++) {
      const o = along(i, 1);
      if (o === i) continue;
      if (!road[i].rail[s] || !road[o].rail[s]) continue;
      const g = s ? 1 : -1,
        b = rp.length / 3;
      for (const r of [road[i], road[o]])
        for (const [d, y] of pf) {
          const l = g * (r.w + 0.8 - d);
          rp.push(r.x - r.tz * l, r.h + y, r.z + r.tx * l);
        }
      for (let k = 0; k < 5; k++) ri.push(b + k, b + k + 6, b + k + 1, b + k + 1, b + k + 6, b + k + 7);
      posts.push([road[i], g * (road[i].w + 0.88)]);
    }
  const rg = new T.BufferGeometry();
  rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3));
  rg.setIndex(ri);
  rg.computeVertexNormals();
  const st = new T.MeshStandardMaterial({ color: 0x9aa0a3, metalness: 0.85, roughness: 0.42, side: 2 });
  const rl = bucati(rg, 240, (q) => {
    const rm = new T.Mesh(q, st);
    rm.castShadow = rm.receiveShadow = true;
    rm.matrixAutoUpdate = false;
    scene.add(rm);
    return rm;
  });
  const pg = new T.BoxGeometry(0.1, 1.1, 0.12),
    q = new T.Object3D(),
    pc = {},
    pl = [];
  posts.forEach((e) => {
    const [r, l] = e,
      x = r.x - r.tz * l,
      z = r.z + r.tx * l;
    (pc[Math.floor(x / 100) + ',' + Math.floor(z / 100 + 0.5)] ??= []).push(e);
  });
  for (const k in pc) {
    const L = pc[k],
      im = new T.InstancedMesh(pg, st, L.length);
    L.forEach(([r, l], i) => {
      q.position.set(r.x - r.tz * l, r.h + 0.15, r.z + r.tx * l);
      q.rotation.y = Math.atan2(r.tx, r.tz);
      q.updateMatrix();
      im.setMatrixAt(i, q.matrix);
    });
    im.castShadow = true;
    im.matrixAutoUpdate = false;
    im.computeBoundingSphere();
    scene.add(im);
    pl.push(im);
  }
  const base = rp.slice(),
    pa = rg.attributes.position;
  return {
    // stâlpii subțiri nu se mai văd de la distanță
    near(c) {
      for (const m of pl) {
        const s = m.boundingSphere;
        m.visible = Math.hypot(c.x - s.center.x, c.z - s.center.z) - s.radius < 190;
      }
      for (const m of rl) {
        const s = m.geometry.boundingSphere;
        m.visible = Math.hypot(c.x - s.center.x, c.z - s.center.z) - s.radius < 700;
      }
    },
    bend(pt, n, i) {
      const k = Math.min(0.8, i * 0.045),
        jos = i > 36 ? 1 : 0;
      for (let v = 0; v < pa.count; v++) {
        const dx = pa.getX(v) - pt.x,
          dz = pa.getZ(v) - pt.z,
          d = Math.hypot(dx, dz);
        if (d > 3.2) continue;
        let w = 1 - d / 3.2;
        w = w * w * (3 - 2 * w) * k;
        pa.setXYZ(v, pa.getX(v) - n.x * w, pa.getY(v) - w * (0.3 + jos * 1.1), pa.getZ(v) - n.z * w);
      }
      pa.needsUpdate = true;
      rg.computeVertexNormals();
    },
  };
}
