// Autopilot de curse: urmează trasa ideală pe toată lățimea drumului, calculează viteza maximă din aderență, pante și curbe, frânează cât mai târziu,
// trece printre mașini când are loc și oprește la oameni, animale sau drum blocat
import { road, RN, RT, PAD, along, roadAt, clamp, lerp, VREME, RAMPE } from './terrain.js';
const sm = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  },
  wrap = (a) => ((((a + Math.PI) % 6.28318) + 6.28318) % 6.28318) - Math.PI;
// ---------- trasa ideală a buclei: o bandă elastică între marginile drumului (cea mai mică curbură), calculată o singură dată
const EDGE = 2.75;
let RL = null;
function trasa() {
  const M = Math.floor(RN / 4),
    C = [],
    l = new Float64Array(M);
  for (let k = 0; k < M; k++) C.push(road[Math.round((k * RN) / M) % RN]);
  const X = (k) => {
    k = ((k % M) + M) % M;
    const c = C[k];
    return [c.x - c.tz * l[k], c.z + c.tx * l[k]];
  };
  for (let it = 0; it < 900; it++)
    for (let q = 0; q < M; q++) {
      const k = it & 1 ? M - 1 - q : q,
        c = C[k],
        a = X(k - 2),
        b = X(k - 1),
        d = X(k + 1),
        e = X(k + 2); // minimul exact al îndoirii pentru punctul k
      const x = (4 * (b[0] + d[0]) - a[0] - e[0]) / 6,
        z = (4 * (b[1] + d[1]) - a[1] - e[1]) / 6,
        n = (x - c.x) * -c.tz + (z - c.z) * c.tx;
      l[k] += (clamp(n, -EDGE, EDGE) - l[k]) * (it < 700 ? 1.5 : 1);
      l[k] = clamp(l[k], -EDGE, EDGE);
    }
  RL = new Float32Array(RN);
  for (let i = 0; i < RN; i++) {
    const f = (i * M) / RN,
      k = Math.floor(f),
      t = f - k,
      g = (j) => l[((j % M) + M) % M],
      a = g(k - 1),
      b = g(k),
      c = g(k + 1),
      d = g(k + 2);
    RL[i] = clamp(
      ((-a + 3 * b - 3 * c + d) * t * t * t +
        (3 * a - 6 * b + 3 * c) * t * t +
        (a * 0 - 3 * a + 3 * c) * t +
        (a + 4 * b + c)) /
        6,
      -EDGE,
      EDGE,
    );
  }
}
export function makeAuto({ me, cars, hash, life, say, beep }) {
  let on = false,
    R = [],
    s = 0,
    st = null,
    plan = 0,
    lim = 20,
    thr = 0,
    dmg = 0,
    wedge = 0,
    rv = 0,
    er0 = 0,
    horn = 0,
    stop = 0,
    pf = 0,
    offP = 0,
    offD = 0,
    jam = 0,
    tick = 0,
    ie = 0;
  const SIDE = new Map(),
    FOL = new Map();
  // planul: abaterea de la trasă, poziția, curbura și viteza pentru fiecare punct din față
  const NM = 1200,
    T = new Float32Array(NM),
    U = new Float32Array(NM),
    LO = new Float32Array(NM),
    HI = new Float32Array(NM),
    PX = new Float32Array(NM),
    PZ = new Float32Array(NM),
    PK = new Float32Array(NM),
    PV = new Float32Array(NM);
  let pn = 0,
    p0 = 0;
  // ---------- traseul; a = poziția pe lățimea drumului (dreapta = plus), lo/hi = cât se poate abate
  const push = (x, z, o) => {
    const l = R[R.length - 1];
    if (l && Math.hypot(x - l.x, z - l.z) < 0.6) return;
    R.push({ x, z, ...o });
  };
  const LAT = 2,
    P = (i, d) => {
      const r = road[i],
        l = (i < RN ? RL[i] * d : LAT) * d;
      return [r.x - r.tz * l, r.z + r.tx * l];
    };
  const bez = (a, c, b, o) => {
    const n = Math.max(
      4,
      Math.round((Math.hypot(a[0] - c[0], a[1] - c[1]) + Math.hypot(b[0] - c[0], b[1] - c[1])) / 2.7),
    );
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        u = 1 - t;
      push(u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], o);
    }
  };
  const HR = RAMPE.filter((q) => q.hw).map((q) => q.i),
    ram = (i) => HR.length && i > Math.min(...HR) - 14 && i < Math.max(...HR) + 12;
  function grow() {
    let { i, d } = st;
    if (i < RN) {
      const a = RL[i] * d;
      push(...P(i, d), { i, d, a, lo: -EDGE - a, hi: EDGE - a, h: road[i].h });
      st.i = along(i, d);
      return;
    }
    if (d > 0 && i >= RT - 3) {
      const q = 46,
        a = 2.36,
        A = (k) => [PAD.x + Math.cos(k) * q, PAD.z + Math.sin(k) * q],
        o = { i: RT - 1, d: 0, a: 0, lo: -3, hi: 8, h: PAD.h },
        E = A(a),
        B = A(-a),
        p = P(RT - 3, 1),
        z = P(RT - 3, -1);
      bez(p, [E[0] - E[1] + p[1], p[1]], E, o);
      for (let k = a - 0.055; k > -a; k -= 0.0545) push(...A(k), o);
      bez(B, [B[0] + B[1] - z[1], z[1]], z, o);
      st = { i: RT - 4, d: -1 };
      return;
    }
    if (d < 0 && i <= RN + 8) {
      const e = road[0].tz < 0 ? 1 : -1,
        j = along(0, e * 9),
        a = P(RN + 8, -1),
        b = P(j, e),
        r = road[j],
        k = (a[1] - b[1]) / (r.tz || 1e-3);
      bez(a, [b[0] + r.tx * k, a[1]], b, { i: 0, d: 0, a: 0, lo: -0.6, hi: 0.6, h: road[0].h });
      st = { i: along(j, e), d: e };
      return;
    }
    const m = ram(i);
    push(...P(i, d), { i, d, a: LAT, lo: m ? -4.2 : -8.6, hi: m ? 0.2 : 4.6, h: road[i].h });
    st.i = i + d;
  }
  function finish(a) {
    for (let k = Math.max(1, a); k < R.length - 1; k++) {
      const p = R[k - 1],
        n = R[k + 1],
        l = Math.hypot(n.x - p.x, n.z - p.z) || 1;
      R[k].tx = (n.x - p.x) / l;
      R[k].tz = (n.z - p.z) / l;
      R[k].ds = Math.hypot(n.x - R[k].x, n.z - R[k].z);
    }
    if (R[0].tx == null) {
      R[0].tx = R[1].tx;
      R[0].tz = R[1].tz;
      R[0].ds = 2.5;
    }
    // curbura pe verticală: peste un vârf de deal mașina devine ușoară, deci are mai puțină aderență
    for (let k = Math.max(5, a); k < R.length - 6; k++) R[k].kv = (R[k - 5].h - 2 * R[k].h + R[k + 5].h) / 156;
  }
  const more = (n) => {
    while (R.length < n) {
      const a = R.length;
      for (let k = 0; k < 40; k++) grow();
      finish(a - 7);
    }
  };
  function route() {
    if (!RL) trasa();
    const p = me.p,
      r = roadAt(p.x, p.z);
    if (r.i < 0 || r.l > 16) return 'Too far from the road for autopilot';
    let i = r.i;
    R = [];
    s = 0;
    SIDE.clear();
    if (Math.hypot(p.x - PAD.x, p.z - PAD.z) < PAD.r) {
      st = { i: RT - 3, d: 1 };
      more(140);
      let b = 1e9;
      for (let k = 0; k < R.length && R[k].i == RT - 1; k++) {
        const q = R[k],
          e = Math.hypot(q.x - p.x, q.z - p.z) * (1.6 - (q.tx * me.fw.x + q.tz * me.fw.z));
        if (e < b) {
          b = e;
          s = k;
        }
      }
    } else {
      if (i >= RN && i < RN + 10) i = RN + 10;
      const q = road[i],
        d = q.tx * me.fw.x + q.tz * me.fw.z >= 0 ? 1 : -1;
      st = { i: i < RN ? along(i, -d * 20) : clamp(i - d * 20, RN + 9, RT - 4), d };
      more(200);
      s = near(p.x, p.z, 0, 40);
    }
    const q = R[s];
    offP = (p.x - q.x) * -q.tz + (p.z - q.z) * q.tx;
    offD = 0;
    pn = 0;
    ie = 0;
    return '';
  }
  function set(v, m) {
    if (v == on) return;
    if (v) {
      if (me.dmg >= 0.6 || me.wh.some((w) => w.off) || me.up.y < 0.6) {
        say('Too damaged for autopilot. Repair first.', 3);
        return;
      }
      const e = route();
      if (e) {
        say(e, 3);
        return;
      }
      on = true;
      thr = me.thr || 0;
      dmg = me.dmg;
      rv = wedge = plan = jam = 0;
      say('Autopilot on', 1.6);
      beep(1);
    } else {
      on = false;
      horn = 0;
      say(m || 'Autopilot off', 2.4);
      beep(0);
    }
  }
  const near = (x, z, a, b, step = 1) => {
    let k = a,
      m = 1e9;
    for (let j = a; j <= b && j < R.length; j += step) {
      const q = R[j],
        e = (q.x - x) ** 2 + (q.z - z) ** 2;
      if (e < m) {
        m = e;
        k = j;
      }
    }
    return k;
  };
  // unde e ceva față de traseu: s metri în față, l poziția pe lățimea drumului, v viteza de-a lungul lui, u viteza laterală
  const tr = (x, z, v, N) => {
    const k = near(x, z, Math.max(0, s - 8), s + N, 2),
      q = R[k],
      dx = x - q.x,
      dz = z - q.z,
      l = dx * -q.tz + dz * q.tx,
      f = dx * q.tx + dz * q.tz;
    if (Math.abs(f) > 7 || Math.abs(l) > 13) return null;
    return {
      k,
      s: (k - s) * 2.5 + f - pf,
      l: l + q.a,
      v: v ? v.x * q.tx + v.z * q.tz : 0,
      u: v ? -v.x * q.tz + v.z * q.tx : 0,
    };
  };
  // aderența: metri pe secundă la pătrat, măsurați pe mașină (uscat, ud, mașina nebună), cu puțină rezervă
  const grip = () => {
    const w = VREME.w.value,
      h = me.hy ? 1 : 0,
      g = me.tun?.g || 1;
    return {
      ay: (h ? 12.8 : 12.6) * (1 - (h ? 0.12 : 0.17) * w) * (h ? 1 : g),
      ab: (h ? 20 : 15.5) * (1 - 0.27 * w) * (h ? 1 : g),
    };
  };
  const VV = (o) => ({ x: Math.sin(o.yaw) * o.v, z: Math.cos(o.yaw) * o.v });
  function think() {
    tick++;
    const v = Math.max(0, me.sp),
      G = grip(),
      N = Math.min(NM - 120, Math.round(((v * v) / (2 * G.ab * 0.8) + v * 1.2 + 70) / 2.5));
    more(s + N + 50);
    const vm = v + 6,
      W = Math.max(3, Math.round((v * 0.72 + 3) / 2.5)); // W = cât de lungă e o schimbare de bandă, în puncte
    const BB = Math.min(s, 2 * W + 2); // ține cont și de bucata deja parcursă, altfel ocolirea ar porni mereu de la capăt
    for (let k = 0; k < N + BB; k++) {
      LO[k] = R[s - BB + k].lo;
      HI[k] = R[s - BB + k].hi;
    }
    const F = [],
      O = [];
    jam = 0;
    let viu = 0,
      vf = 999,
      hr = 0;
    const put = (c, t, w, des) => {
      // t = obstacol; întinde interdicția pe bucata în care ne întâlnim
      const ap = v - t.v,
        cl = Math.max(ap, 1.5);
      let e, h;
      if (t.s < -7.5 || (t.s < 0 && ap > -1 && t.s < -6.5)) return;
      if (t.v > v + 1 && t.s > 7) return;
      const vp = Math.max(v, Math.min(lim, v + 5), 4);
      if (Math.abs(t.v) < 0.6) {
        e = t.s;
        h = des ? des : 6.2;
      } else {
        const rl = Math.max(vp - t.v, 1.5),
          tt = Math.max(0, t.s) / rl;
        e = vp * tt;
        h = Math.min(110, ((t.v > 1 ? 8 : 7) * vp) / rl + 2);
        if (t.v > 0 && rl < 2) ((e = t.s), (h = 9));
      }
      if (e - h > N * 2.5) return;
      O.push({ c, t, e, h, w, a: Math.round((e - h) / 2.5) - W, b: Math.round((e + h) / 2.5) + W, on: t.v < -1 });
    };
    for (const c of cars) {
      if (
        c === me ||
        c.g.visible === false ||
        (c.p.x - me.p.x) ** 2 + (c.p.z - me.p.z) ** 2 > (N * 2.5 + 60) ** 2 ||
        Math.abs(c.p.y - me.p.y) > 40
      )
        continue;
      const t = tr(c.p.x, c.p.z, c.v, N);
      if (!t) continue;
      const fx = Math.abs(c.fw.x * R[t.k].tz - c.fw.z * R[t.k].tx); // mașină pusă de-a curmezișul: ocupă mai mult
      t.l += clamp(t.u * 0.5, -1.2, 1.2) * (c.bot || c.net ? 1 : 0.5);
      put(c, t, (t.v < -1 ? 2.6 : 2.3) + fx * 1.3);
    }
    const lf = life();
    if (lf) {
      const V = (o, vv, w) => {
        const p = o.p;
        if ((p.x - me.p.x) ** 2 + (p.z - me.p.z) ** 2 > (N * 2.5 + 20) ** 2) return;
        const t = tr(p.x, p.z, vv, N);
        if (!t || t.s < -1) return;
        const q = R[t.k],
          W0 = Math.max(q.hi + q.a, EDGE),
          T0 = clamp(t.s / Math.max(9, v), 0, 2.2);
        t.v = 0;
        if (o.k && w > 1.8 && Math.abs(t.l) < 12) {
          const pe = vv ? t.u * Math.sign(-t.l) : 0;
          if (pe > 0.25) {
            const l1 = t.l + t.u * T0,
              a = Math.min(t.l, l1),
              b = Math.max(t.l, l1);
            w += Math.min(1.6, (b - a) / 2);
            t.l = clamp((a + b) / 2, -W0, W0);
          }
          vf = Math.min(vf, Math.sqrt((Math.abs(t.l) < 8 ? 25 : 33) ** 2 + 2 * G.ab * 0.6 * Math.max(0, t.s - 14)));
        }
        if (Math.abs(t.l) < W0 + 1.9) {
          put(o, t, w, 3);
          const o1 = O[O.length - 1];
          if (o1?.c === o) o1.viu = 1;
          viu = 1; // pe lângă oameni și animale trece mai încet
          vf = Math.min(vf, Math.sqrt((me.hy ? 26 : 19) ** 2 + 2 * G.ab * 0.6 * Math.max(0, t.s - 6)));
        }
      };
      for (const p of lf.people) if (!p.fall) V(p, VV(p), 1.75);
      for (const o of lf.herd) if (!o.dead) V(o, VV(o), 1.95);
    }
    // obiecte fixe rămase pe asfalt; fiecare loc e verificat o dată, cele apropiate din nou
    for (let k = 1; k < N; k += 2) {
      const q = R[s + k];
      if (!q.ob || (k < 24 && (k + tick * 2) % 24 == 0)) {
        q.ob = [];
        hash.near(q.x, q.z, (o) => {
          if (!(o.r > 0)) return;
          const dx = o.x - q.x,
            dz = o.z - q.z,
            l = dx * -q.tz + dz * q.tx,
            f = dx * q.tx + dz * q.tz;
          if (Math.abs(f) <= 2.6 && l > q.lo - 1.15 - o.r && l < q.hi + 1.15 + o.r) q.ob.push([l, o.r, f, o]);
        });
      }
      for (const [l, r, f, o] of q.ob) put(o, { s: k * 2.5 + f - pf, l: l + q.a, v: 0, u: 0, k: s + k }, r + 1.2, 4);
    }
    // locul pentru trecere: întâi cei din față, apoi cei din același sens; fiecare e lăsat în stânga sau în dreapta
    O.sort((a, b) => b.on - a.on || a.e - b.e);
    for (const o of O) {
      const a = Math.max(-BB, o.a),
        b = Math.min(N - 1, o.b);
      if (b < a) continue;
      const cr = clamp(Math.round(o.e / 2.5), Math.max(0, a), Math.max(0, b)),
        q = R[s + cr],
        L = o.t.l,
        ne =
          cr < 4 && Math.abs(o.t.s) < 6
            ? offP + q.a
            : (pn && cr + s - p0 < pn && cr + s >= p0 ? T[cr + s - p0] : 0) + q.a;
      let best = 0,
        bc = 1e9;
      for (const d of [1, -1]) {
        let ok = true,
          cost = 0,
          ex = 9;
        for (let k = a; k <= b; k++) {
          const r = R[s + k],
            lo = d > 0 ? Math.max(LO[k + BB], L + o.w - r.a) : LO[k + BB],
            hi = d < 0 ? Math.min(HI[k + BB], L - o.w - r.a) : HI[k + BB];
          if (lo > hi + 0.02) {
            ok = false;
            break;
          }
          ex = Math.min(ex, hi - lo);
        }
        if (!ok) continue;
        const x = q.a,
          nd = d > 0 ? Math.max(0, L + o.w - x) : Math.max(0, x - (L - o.w));
        cost =
          nd +
          (d > 0 && o.on ? -1.2 : 0) +
          (SIDE.get(o.c) == d ? -1.6 : 0) +
          ((ne - L) * d < 0 ? 1.2 * Math.min(3, 60 / Math.max(10, o.e)) : 0);
        if (cost < bc) {
          bc = cost;
          best = d;
        }
      }
      if (!best) {
        o.bl = 1;
        F.push(o);
        continue;
      }
      SIDE.set(o.c, best);
      o.d = best;
      // dacă e loc, lasă mai mult decât minimul
      for (let k = a; k <= b; k++) {
        const r = R[s + k];
        if (best > 0) {
          const m = L + o.w - r.a;
          LO[k + BB] = Math.max(LO[k + BB], Math.min(m + 0.55, Math.max(m, HI[k + BB] - 0.1)));
        } else {
          const m = L - o.w - r.a;
          HI[k + BB] = Math.min(HI[k + BB], Math.max(m - 0.55, Math.min(m, LO[k + BB] + 0.1)));
        }
      }
    }
    if (tick % 200 == 0) {
      SIDE.clear();
      FOL.clear();
    }
    // abaterea dorită, netezită de două ori, apoi legată lin de unde suntem acum
    const NB = N + BB;
    for (let k = 0; k < NB; k++) U[k] = clamp(0, LO[k], HI[k]);
    const box = (A, B, w) => {
      let S = 0,
        n = 0;
      for (let k = 0; k < Math.min(NB, w); k++) {
        S += A[k];
        n++;
      }
      for (let k = 0; k < NB; k++) {
        if (k + w < NB) {
          S += A[k + w];
          n++;
        }
        if (k - w - 1 >= 0) {
          S -= A[k - w - 1];
          n--;
        }
        B[k] = S / n;
      }
    };
    const w2 = Math.max(1, W >> 1);
    box(U, T, w2);
    box(T, U, w2);
    if (BB) U.copyWithin(0, BB, NB);
    {
      const l1 = Math.max(6, v * 0.42) / 2.5,
        a = offP - U[0],
        b = offD - (U[1] - U[0]) * 1;
      for (let k = 0; k < N; k++) {
        const x = k - pf / 2.5,
          e = Math.exp(-Math.max(0, x) / l1);
        T[k] = U[k] + (a + (b + a / l1) * x) * e;
      }
    }
    for (let k = 0; k < N; k++) {
      const q = R[s + k];
      PX[k] = q.x - q.tz * T[k];
      PZ[k] = q.z + q.tx * T[k];
    }
    const h = 2;
    for (let k = 0; k < N; k++) {
      const i = clamp(k, h, N - 1 - h),
        ax = PX[i] - PX[i - h],
        az = PZ[i] - PZ[i - h],
        bx = PX[i + h] - PX[i],
        bz = PZ[i + h] - PZ[i],
        la = Math.hypot(ax, az) || 1,
        lb = Math.hypot(bx, bz) || 1;
      PK[k] = (az * bx - ax * bz) / (la * lb) / ((la + lb) / 2);
    }
    // viteza: aderență în curbă, vârfuri de deal, apoi înapoi de la fiecare curbă cât se poate frâna până acolo
    const vt = me.hy ? 277 : 122;
    for (let k = 0; k < N; k++) {
      const q = R[s + k],
        c = Math.abs(PK[k]),
        kv = -(q.kv || 0),
        d = (c / G.ay) * 9.81 + Math.max(0, kv) * 1.0;
      let x = d > 1e-5 ? Math.sqrt(9.81 / d) : 999;
      if (q.d == 0 && q.i == 0) x = Math.min(x, 17);
      PV[k] = Math.min(vt, x);
    }
    // cine nu poate fi ocolit: rămâi în spatele lui; cine vine peste noi fără loc: oprește înainte de întâlnire
    for (const o of O) {
      let bl = o.bl;
      const c = clamp(Math.round(o.e / 2.5), 0, N - 1);
      if (!bl) {
        // planul chiar trece pe lângă? altfel nu e timp de ocolire
        for (const j of [c - 1, c, c + 1]) {
          const k = clamp(j, 0, N - 1),
            y = T[k] + R[s + k].a + er0 * Math.exp((-k * 2.5) / (v * 0.55 + 4));
          if (Math.abs(y - o.t.l) < o.w - 0.22) bl = 1;
        }
      }
      // odată ce a renunțat la o depășire, o reia doar dacă locul rămâne liber jumătate de secundă
      if (bl) FOL.set(o.c, tick);
      else if (!o.on && o.t.v > 1 && o.t.s > 7 && tick - (FOL.get(o.c) ?? -99) < 11) bl = 1;
      if (
        !bl &&
        !o.viu &&
        c < N &&
        R[s + c].w == null &&
        o.t.s > 0 &&
        Math.abs(o.t.v) >= 1 &&
        R[s + c].hi - R[s + c].lo < 6
      )
        PV[c] = Math.min(PV[c], me.hy ? 62 : 47);
      if (!bl) {
        if (o.e > 0 && o.e < 140 && Math.abs(o.t.v) < 1 && !o.viu && o.h > 4.5) {
          const k = c;
          PV[k] = Math.min(PV[k], me.hy ? 80 : 46);
        }
        continue;
      }
      const len = o.viu ? 3.6 : o.h == 4 ? 3.2 : 6.2;
      if (o.t.s < 1.5 && !(o.t.v >= -1 && o.t.s > -2)) continue;
      let g = Math.max(0, o.t.s - len),
        w = o.on ? 0 : Math.max(0, o.t.v);
      if (o.on) g = Math.max(0, o.e - 6);
      vf = Math.min(vf, g < 1 ? Math.max(0, w - 1.5) : Math.sqrt(w * w + 2 * G.ab * 0.62 * Math.max(0, g - w * 0.22)));
      jam = 1;
      if (o.viu) hr = 1;
      if (o.t.s < 90 && !o.on) hr = hr || (v > 12 ? 2 : 0);
    }
    // mașini din ambele sensuri în același loc strâmt: intră mai încet, ca să aibă timp să aleagă
    {
      const A = O.filter((o) => !o.viu && o.t.s > 0 && o.t.s < 150 && R[clamp(o.t.k, 0, R.length - 1)].i < RN),
        x = A.find((o) => o.on),
        y = A.find((o) => !o.on && o.t.v > 1);
      if (x && y && Math.abs(x.e - y.e) < x.h + y.h + 30)
        vf = Math.min(vf, Math.sqrt(34 * 34 + 2 * G.ab * 0.5 * Math.max(0, Math.min(x.e, y.e) - 25)));
    }
    for (let k = N - 2; k >= 0; k--) {
      const ds = R[s + k].ds || 2.5,
        u = Math.min(1, (PV[k + 1] * PV[k + 1] * Math.abs(PK[k + 1])) / G.ay),
        b = G.ab * Math.max(0.22, Math.sqrt(1 - u * u * 0.96));
      PV[k] = Math.min(PV[k], Math.sqrt(PV[k + 1] * PV[k + 1] + 2 * b * ds));
    }
    lim = Math.min(PV[1], vf);
    stop = vf;
    pn = N;
    p0 = s;
    if (v < 1 && lim < 2 && viu) {
      horn = tick % 90 < 9 && tick > 20 ? 1 : 0;
    } else horn = hr == 1 && v > 8 && tick % 30 < 8 ? 1 : 0;
    me.apf = hr == 2 && tick % 12 < 6 ? 1 : 0;
  }
  function drive(dt) {
    if (!on) return false;
    dt = Math.min(dt, 0.05);
    if (me.dmg > dmg + 0.12 || me.up.y < 0.45) {
      set(false, 'Autopilot off: crash');
      return false;
    }
    dmg = Math.min(dmg, me.dmg);
    s = near(me.p.x, me.p.z, Math.max(0, s - 4), s + Math.max(14, Math.ceil(me.sp * 0.1)));
    let q = R[s];
    if ((q.x - me.p.x) ** 2 + (q.z - me.p.z) ** 2 > 400) {
      const e = route();
      if (e) {
        set(false, e);
        return false;
      }
      q = R[s];
    }
    if (s > 500) {
      const n = s - 80;
      R.splice(0, n);
      s = 80;
      p0 -= n;
      q = R[s];
    }
    const v = Math.max(0, me.sp);
    pf = (me.p.x - q.x) * q.tx + (me.p.z - q.z) * q.tz;
    const act = (me.p.x - q.x) * -q.tz + (me.p.z - q.z) * q.tx;
    // unde ar trebui să fim după planul vechi; dacă ne-am abătut mult, plecăm de unde suntem
    if (pn) {
      const x = clamp(s - p0 + pf / 2.5, 0, pn - 3),
        k = Math.floor(x),
        f = x - k;
      offP = lerp(T[k], T[k + 1], f);
      offD = T[k + 1] - T[k];
      if (Math.abs(act - offP) > 1.3) {
        offP = act;
        offD = clamp(((me.v.x * -q.tz + me.v.z * q.tx) / Math.max(4, v)) * 2.5, -1, 1);
        plan = 0;
      }
    }
    if ((plan -= dt) <= 0) {
      plan = v > 45 ? 0.033 : 0.045;
      think();
    }
    // volanul: curbura trasei puțin în față plus corecția de poziție și direcție
    const at = (x) => {
        x = clamp(x, 0, pn - 2.01);
        const k = Math.floor(x),
          f = x - k;
        return [lerp(PK[k], PK[k + 1], f), k, f];
      },
      x0 = s - p0 + pf / 2.5,
      [kf] = at(x0 + (v * 0.085 + 0.5) / 2.5),
      [, k, f] = at(x0),
      k2 = Math.min(pn - 1, k + 1),
      dx = PX[k2] - PX[k],
      dz = PZ[k2] - PZ[k],
      dl = Math.hypot(dx, dz) || 1,
      tx = dx / dl,
      tz = dz / dl,
      e = (me.p.x - PX[k]) * -tz + (me.p.z - PZ[k]) * tx,
      La = clamp(3.1 + v * (me.hy ? 0.5 : 0.36), 4, 60),
      vv = Math.max(v, 2);
    er0 = e;
    ie = clamp(ie + (e * 1.6 - ie * 0.25) * dt, -0.6, 0.6);
    let hx = me.fw.x,
      hz = me.fw.z;
    if (v > 6) {
      hx = lerp(hx, me.v.x / v, 0.6);
      hz = lerp(hz, me.v.z / v, 0.6);
    }
    const psi = wrap(Math.atan2(tx, tz) + PK[k] * f * 2.5 - Math.atan2(hx, hz)),
      kc = kf + (2 * clamp(psi + clamp((e + ie) / (La * 1.05), -0.75, 0.75), -1.2, 1.2)) / La,
      hy = me.hy ? 1 : 0,
      mx = Math.min(0.7, (2.88 * (hy ? 27 : 15.5)) / Math.max(9, v * v) + lerp(0.2, 0.026, sm(18, 100, v)));
    const str = clamp(Math.atan(2.88 * kc * (1 + 0.0014 * v * v)) / mx, -1, 1);
    if (rv > 0) {
      rv -= dt;
      me.thr = -0.6;
      me.brk = 0;
      me.str = -str;
      me.hb = 0;
      return true;
    }
    // pedalele
    const vk = Math.min(at(x0 + 0.4)[1], pn - 3),
      V0 = PV[vk],
      V1 = PV[vk + 2],
      tgV = Math.min(V0, stop),
      slope = stop < V0 ? -99 : (V1 * V1 - V0 * V0) / (2 * 5),
      G = grip(),
      u = clamp((v * v * Math.abs(kc)) / (G.ay * 1.12), 0, 1),
      er = tgV - v;
    let dec = 0;
    if (er < 0.4 && slope < -1.2) dec = Math.max(0, -slope - er * 3.2);
    else if (er < -0.5) dec = -er * 4;
    if (stop < V0 && er < 0.6) dec = Math.max(dec, er < -0.2 ? 6 - er * 4 : 2);
    if (tgV < 0.4 && v < 1.5) {
      me.thr = 0;
      me.brk = 0.7;
      thr = 0;
    } else if (dec > 0.8) {
      thr = 0;
      me.thr = 0;
      me.brk = clamp(dec / ((hy ? 31 : 17.5) + v * (hy ? 0.5 : 0.95) * 0.6), 0.02, 1);
    } else {
      const top = er > 0.25 ? 1 : clamp(0.5 + er * 1.6, 0, 1),
        tr = Math.sqrt(1 - u * u * 0.97) * 1.25 + (v > 45 ? 0.25 : 0),
        mxT = Math.min(top, Math.max(0.12, tr));
      thr += clamp(mxT - thr, -dt * 14, dt * 7);
      me.thr = clamp(thr, 0, 1);
      me.brk = 0;
      if (v < 0.5 && me.thr > 0.35) {
        if ((wedge += dt) > 1.8) {
          wedge = 0;
          rv = 1.2;
        }
      } else wedge = 0;
    }
    me.str += clamp(str - me.str, -dt * (me.hy ? 6 : 11), dt * (me.hy ? 6 : 11));
    me.hb = 0;
    return true;
  }
  return {
    drive,
    set,
    get on() {
      return on;
    },
    get horn() {
      return on && horn;
    },
    get fl() {
      return on && me.apf;
    },
    get lim() {
      return lim;
    },
    get dbg() {
      return { s, off: 0, ov: 0, lim, stop, R, q: R[s], T, PV, PK, pn, p0, offP, PX, PZ };
    },
    reset() {
      if (on) {
        const e = route();
        if (e) set(false, e);
      }
    },
    get RL() {
      if (!RL) trasa();
      return RL;
    },
  };
}
