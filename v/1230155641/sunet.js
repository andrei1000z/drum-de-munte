// Sunet: totul e generat în cod. Motorul V8 e construit din aprinderi, trecute prin evacuare, la 7 turații, cu și fără sarcină.
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  rnd = Math.random;
const RP = [950, 1600, 2600, 3900, 5400, 6900, 8300];
const bq = (x, t, f, q, g, sr) => {
  // filtru biquad aplicat pe loc
  const w = (6.28318 * Math.min(f, sr * 0.45)) / sr,
    c = Math.cos(w),
    s = Math.sin(w),
    al = s / (2 * q),
    A = Math.pow(10, g / 40);
  let b0, b1, b2, a0, a1, a2;
  if (t == 'pk') {
    b0 = 1 + al * A;
    b1 = -2 * c;
    b2 = 1 - al * A;
    a0 = 1 + al / A;
    a1 = -2 * c;
    a2 = 1 - al / A;
  } else if (t == 'lp') {
    b0 = b2 = (1 - c) / 2;
    b1 = 1 - c;
    a0 = 1 + al;
    a1 = -2 * c;
    a2 = 1 - al;
  } else if (t == 'hp') {
    b0 = b2 = (1 + c) / 2;
    b1 = -1 - c;
    a0 = 1 + al;
    a1 = -2 * c;
    a2 = 1 - al;
  } else {
    b0 = al;
    b1 = 0;
    b2 = -al;
    a0 = 1 + al;
    a1 = -2 * c;
    a2 = 1 - al;
  }
  b0 /= a0;
  b1 /= a0;
  b2 /= a0;
  a1 /= a0;
  a2 /= a0;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i],
      y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
};
const norm = (x, p) => {
  let s = 0;
  for (const v of x) s += v * v;
  s = p / Math.sqrt(s / x.length + 1e-9);
  for (let i = 0; i < x.length; i++) x[i] *= s;
  return x;
};
// buclă de motor: un număr întreg de cicluri, deci se repetă fără întrerupere
function engine(sr, rpm, on) {
  const cyc = 120 / rpm,
    n = Math.max(6, Math.round(1.1 / cyc)),
    L = Math.round(n * cyc * sr),
    per = L / n,
    bank = [new Float32Array(L * 2), new Float32Array(L * 2)],
    mech = new Float32Array(L * 2);
  const ca = [1, 0.93, 1.04, 0.97, 1.02, 0.95, 1.05, 0.98],
    off = [0, 0.012, -0.01, 0.006, -0.014, 0.01, -0.004, 0.008],
    R = Array.from({ length: n * 8 }, () => [rnd(), rnd()]);
  for (let k = 0; k < n * 16; k++) {
    const r = R[k % (n * 8)],
      c = k % 8,
      b = (k & 1) ^ (c > 3 ? 1 : 0),
      t0 = (k / 8 + off[c]) * per,
      am = ca[c] * (on ? 0.9 + 0.2 * r[0] : (0.42 + 0.5 * r[0] * r[0]) * (r[1] > 0.93 ? 2.1 : 1)),
      t1 = sr * (on ? 0.00048 : 0.0011),
      t2 = sr * (on ? 0.003 : 0.0026),
      i0 = Math.max(0, Math.ceil(t0)),
      i1 = Math.min(L * 2, (i0 + t2 * 5) | 0),
      X = bank[b];
    for (let i = i0; i < i1; i++) {
      const t = i - t0,
        e = (t / t1) * Math.exp(1 - t / t1),
        u = Math.exp(-t / t2);
      X[i] +=
        am *
        (e * 1.25 -
          0.42 * u * Math.min(1, t / t1) +
          (rnd() - 0.5) * (on ? 0.26 : 0.3) * u * Math.min(1, t / (t1 * 0.6)));
    }
    for (let i = i0; i < Math.min(L * 2, (i0 + sr * 0.0022) | 0); i++)
      mech[i] += (rnd() - 0.5) * Math.exp(-(i - t0) / (sr * 0.0007)) * (0.5 + r[1]);
  }
  // țevile de evacuare: ecou negativ de la capătul deschis
  bank.forEach((X, b) => {
    for (const [d, g] of [
      [b ? 0.0093 : 0.0101, 0.52],
      [b ? 0.0031 : 0.0035, 0.38],
    ]) {
      const D = Math.round(d * sr);
      let lp = 0;
      for (let i = D; i < X.length; i++) {
        lp += (X[i - D] - lp) * 0.42;
        X[i] -= lp * g;
      }
    }
  });
  const x = new Float32Array(L * 2);
  for (let i = 0; i < x.length; i++) x[i] = bank[0][i] + bank[1][i] * 0.92;
  bq(x, 'hp', 38, 0.7, 0, sr);
  for (const [f, q, g] of on
    ? [
        [115, 1.1, 7],
        [310, 1.4, 5],
        [780, 1.6, 4.5],
        [1650, 1.7, 5.5],
        [3100, 1.5, 5],
      ]
    : [
        [105, 1.1, 8],
        [260, 1.3, 4],
        [620, 1.5, 1],
      ])
    bq(x, 'pk', f, q, g, sr);
  bq(x, 'lp', on ? 7800 : 2600, 0.7, 0, sr);
  bq(mech, 'bp', 3600, 1.2, 0, sr);
  norm(x, 0.2);
  norm(mech, on ? 0.012 : 0.02);
  const o = x.slice(L);
  for (let i = 0; i < L; i++) o[i] = Math.tanh((o[i] + mech[i + L]) * (on ? 2.3 : 1.7)) * 0.5;
  return norm(o, 0.16);
}
const buf = (ac, d) => {
  const b = ac.createBuffer(1, d.length, ac.sampleRate);
  b.copyToChannel(d, 0);
  return b;
};
// cauciuc care scârțâie: rezonanțe care tremură, buclă cu capete topite
const fold = (x, n) => {
  const L = x.length - n,
    o = x.slice(0, L);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    o[i] = x[i] * Math.sqrt(k) + x[L + i] * Math.sqrt(1 - k);
  }
  return o;
};
function squeal(sr) {
  const n = (sr * 2.3) | 0,
    x = new Float32Array(n);
  let p1 = 0,
    p2 = 0,
    f = 0,
    a = 0,
    nz = 0;
  for (let i = 0; i < n; i++) {
    f += (rnd() - 0.5) * 0.02 - f * 0.0006;
    a += (rnd() - 0.5) * 0.09 - a * 0.003;
    nz += (rnd() - 0.5 - nz) * 0.2;
    const h = 880 + f * 170;
    p1 += (h / sr) * 6.28318;
    p2 += ((h * 1.057 + 8 * a) / sr) * 6.28318;
    x[i] =
      (Math.sin(p1 + 1.1 * Math.sin(p1 * 2) + nz * 2) * 0.5 + Math.sin(p2 + 0.7 * Math.sin(p2 * 3)) * 0.34) *
        (0.62 + 0.38 * Math.sin(a * 2.2)) +
      nz * 0.42;
  }
  bq(x, 'pk', 1900, 1.4, 5, sr);
  bq(x, 'hp', 420, 0.7, 0, sr);
  return norm(fold(x, (sr * 0.25) | 0), 0.15);
}
function noise(sr, s, fn) {
  const x = new Float32Array((sr * s) | 0);
  let b = 0,
    c = 0;
  for (let i = 0; i < x.length; i++) {
    const w = rnd() * 2 - 1;
    b += (w - b) * 0.02;
    c += (w - c) * 0.2;
    x[i] = fn(w, b, c, i);
  }
  return norm(fold(x, (sr * 0.3) | 0), 0.15);
}
// tablă, sticlă, bufnitură: moduri amortizate plus zgomot
function crash(sr, kind) {
  const n = (sr * (kind == 'sticla' ? 1.1 : 1.5)) | 0,
    x = new Float32Array(n);
  if (kind == 'sticla') {
    for (let k = 0; k < 150; k++) {
      const t0 = (Math.pow(rnd(), 2.2) * 0.75 * sr) | 0,
        f = 2600 + rnd() * 7200,
        d = (0.006 + rnd() * 0.05) * sr,
        a = 0.25 + rnd() * 0.75;
      for (let i = t0; i < Math.min(n, t0 + d * 6); i++)
        x[i] += a * Math.sin((((i - t0) * f) / sr) * 6.28318) * Math.exp(-(i - t0) / d);
    }
    bq(x, 'hp', 1800, 0.7, 0, sr);
  } else {
    const M = Array.from({ length: 46 }, () => [
      90 * Math.pow(42, rnd()),
      0.03 + rnd() * rnd() * 0.5,
      rnd(),
      rnd() * 0.055,
    ]);
    for (const [f, d, a, t] of M) {
      const i0 = (t * sr) | 0,
        D = d * sr;
      for (let i = i0; i < Math.min(n, i0 + D * 6); i++)
        x[i] += a * (f > 1500 ? 0.5 : 1) * Math.sin((((i - i0) * f) / sr) * 6.28318) * Math.exp(-(i - i0) / D);
    }
    let l = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr,
        w = rnd() * 2 - 1;
      l += (w - l) * 0.12;
      x[i] =
        x[i] * 0.55 +
        w * 5 * Math.exp(-t / 0.035) +
        l * 9 * Math.exp(-t / 0.13) +
        9 *
          Math.sin(6.28 * (52 * t + 22 * (1 - Math.exp(-t / 0.05)) * 0.05 * 30)) *
          Math.exp(-t / 0.14) *
          Math.min(1, t / 0.002) +
        (rnd() < 0.0016 * Math.exp(-t / 0.35) * 30 ? w * 4 : 0);
    }
    bq(x, 'lp', 9000, 0.7, 0, sr);
  }
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < n; i++) x[i] = Math.tanh((x[i] / m) * 2.2) * 0.8 * Math.min(1, (n - i) / 2000);
  return x;
}
export async function makeSound(ac, out, low) {
  const sr = ac.sampleRate,
    B = {},
    pause = () => new Promise((r) => setTimeout(r, 0));
  for (const on of [0, 1]) {
    B['m' + on] = [];
    for (const r of RP) {
      B['m' + on].push(buf(ac, engine(sr, r, on)));
      await pause();
    }
  }
  B.sq = buf(ac, squeal(sr));
  await pause();
  B.road = buf(
    ac,
    noise(sr, 2.2, (w, b, c) => b * 9 + c * 0.5),
  );
  B.wind = buf(
    ac,
    noise(
      sr,
      2.6,
      (w, b, c, i) => (b * 7 + c * 0.9) * (1 + 0.35 * Math.sin((i / sr) * 2.4) * Math.sin((i / sr) * 7.1)),
    ),
  );
  await pause();
  B.dirt = buf(
    ac,
    noise(sr, 2, (w, b, c) => b * 3 + c * 0.5 + (rnd() < 0.004 ? w * 4 : 0)),
  );
  B.metal = [crash(sr, 'tabla'), crash(sr, 'tabla'), crash(sr, 'tabla')].map((x) => buf(ac, x));
  await pause();
  B.glass = [crash(sr, 'sticla'), crash(sr, 'sticla')].map((x) => buf(ac, x));
  {
    const n = (sr * 0.5) | 0,
      x = new Float32Array(n);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr,
        w = rnd() * 2 - 1;
      l += (w - l) * 0.22;
      x[i] =
        (l * 2.2 + 0.8 * Math.sin(6.28 * (140 * t - 90 * t * t))) * Math.exp(-t / 0.045) * Math.min(1, t / 0.0008) +
        w * 0.6 * Math.exp(-t / 0.006);
    }
    B.pop = buf(ac, x);
  }
  {
    const n = (sr * 0.6) | 0,
      x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      x[i] =
        (rnd() * 2 - 1) *
        Math.min(1, t / 0.006) *
        Math.exp(-t / 0.13) *
        (1 + 0.6 * Math.sin(6.28 * (34 * t - 14 * t * t)));
    }
    bq(x, 'hp', 1900, 0.8, 0, sr);
    bq(x, 'pk', 4300, 1.2, 7, sr);
    norm(x, 0.12);
    B.bov = buf(ac, x);
  }
  const src = (b, o, g = 0) => {
    const s = ac.createBufferSource(),
      v = ac.createGain();
    s.buffer = b;
    s.loop = true;
    v.gain.value = g;
    s.connect(v).connect(o);
    s.start(0, rnd() * b.duration);
    return { s, v };
  };
  const set = (p, v, t = 0.03) => p.setTargetAtTime(v, ac.currentTime, t);
  // o mașină care se aude: motor, turbină, cauciucuri, drum; distanța, direcția și efectul Doppler vin din joc
  const voice = (full) => {
    const g = ac.createGain(),
      lp = ac.createBiquadFilter(),
      pan = ac.createStereoPanner();
    g.gain.value = 0;
    lp.type = 'lowpass';
    lp.frequency.value = 16000;
    lp.connect(pan).connect(g).connect(out);
    const E = [0, 1].map((k) => B['m' + k].map((b) => src(b, lp))),
      X = { sq: src(B.sq, lp), road: src(B.road, lp), dirt: src(B.dirt, lp) };
    let tb = null;
    if (full) {
      const o = ac.createOscillator(),
        v = ac.createGain();
      o.type = 'sine';
      v.gain.value = 0;
      o.connect(v).connect(lp);
      o.start();
      tb = { o, v };
    }
    return {
      g,
      upd({ rpm, load, v, slip, dirt, vol, pn, dop, muf, boost }) {
        const r = cl(rpm, 900, 8600);
        let i = 0;
        while (i < RP.length - 2 && r > RP[i + 1]) i++;
        const f = cl(Math.log(r / RP[i]) / Math.log(RP[i + 1] / RP[i]), 0, 1),
          ld = cl(load, 0, 1),
          la = (0.5 + 0.75 * cl((r - 900) / 6000, 0, 1)) * (1 + Math.min(0.35, v * 0.004));
        for (const k of [0, 1])
          for (let j = 0; j < RP.length; j++) {
            const w = j == i ? Math.cos(f * 1.5708) : j == i + 1 ? Math.sin(f * 1.5708) : 0,
              m = w * (k ? Math.sqrt(ld) : Math.sqrt(1 - ld) * 0.62) * la;
            set(E[k][j].v.gain, m, 0.018);
            if (w > 0) set(E[k][j].s.playbackRate, cl((r / RP[j]) * dop, 0.3, 3), 0.012);
          }
        set(X.sq.v.gain, cl((slip - 0.9) * 0.16, 0, 0.62));
        set(X.sq.s.playbackRate, cl((0.86 + slip * 0.018) * dop, 0.6, 1.6));
        set(X.road.v.gain, cl(v * v * 0.00011 + v * 0.002, 0, 0.32) * (1 - dirt));
        set(X.road.s.playbackRate, (0.7 + v * 0.011) * dop);
        set(X.dirt.v.gain, dirt * cl(v * 0.035, 0, 0.8));
        set(X.dirt.s.playbackRate, 0.7 + v * 0.014);
        if (tb) {
          set(tb.o.frequency, (3200 + boost * 6400) * dop);
          set(tb.v.gain, boost * boost * 0.012);
        }
        set(g.gain, vol, 0.04);
        set(pan.pan, pn, 0.05);
        set(lp.frequency, muf, 0.08);
      },
      stop() {
        for (const a of E.flat()) a.s.stop();
        for (const k in X) X[k].s.stop();
        tb?.o.stop();
        g.disconnect();
      },
    };
  };
  const wind = src(B.wind, out),
    W2 = src(B.wind, out);
  const shot = (b, vol, rate = 1, pn = 0, f = 0) => {
    if (vol < 0.004) return;
    const s = ac.createBufferSource(),
      v = ac.createGain(),
      p = ac.createStereoPanner();
    s.buffer = b;
    s.playbackRate.value = rate;
    v.gain.value = vol;
    p.pan.value = cl(pn, -1, 1);
    let n = s;
    if (f) {
      const q = ac.createBiquadFilter();
      q.type = 'lowpass';
      q.frequency.value = f;
      n = s.connect(q);
    }
    n.connect(v).connect(p).connect(out);
    s.start();
  };
  return {
    voice,
    shot,
    B,
    wind(v, k) {
      set(wind.v.gain, cl(v * v * 0.000055, 0, 0.46) * k + 0.022);
      set(wind.s.playbackRate, 0.62 + v * 0.011);
      set(W2.v.gain, cl((v - 45) * 0.0032, 0, 0.26) * k);
      set(W2.s.playbackRate, 1.6 + v * 0.012);
    },
    shift(up, load, vol) {
      if (up) {
        shot(B.pop, (0.25 + 0.75 * load) * vol, 0.9 + rnd() * 0.2);
        if (load > 0.5) shot(B.bov, 0.5 * vol, 0.95 + rnd() * 0.1);
      } else {
        shot(B.pop, 0.3 * vol, 1.15 + rnd() * 0.2);
        if (rnd() < 0.6) setTimeout(() => shot(B.pop, 0.5 * vol, 0.8 + rnd() * 0.5), 60 + rnd() * 90);
      }
    },
    crash(s, vol, pn, glass) {
      const m = B.metal[(rnd() * 3) | 0];
      shot(m, cl(s * 0.13, 0, 2.5) * vol, cl(1.25 - s * 0.018, 0.7, 1.25) * (0.93 + rnd() * 0.14), pn);
      if (glass) shot(B.glass[(rnd() * 2) | 0], cl(s * 0.07, 0, 1.2) * vol, 0.9 + rnd() * 0.2, pn);
    },
  };
}
