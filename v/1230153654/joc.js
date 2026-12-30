import { Sinc, pune } from './sinc.js';
// Jocuri: poliția și hoțul, curse, bomba, livrări, duel de drift; bani și garaj. Merg singur (cu mașini conduse de joc) sau cu prietenii.
import * as T from 'three';
import { Motor } from './motor.js';
import { COM, glareTex } from './car.js';
import { makeRadare } from './radar.js';
import { road, RN, RT, PAD, roadAt, heightAt, clamp, VREME } from './terrain.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  $ = (i) => document.getElementById(i),
  rnd = Math.random,
  lei = (n) => '$' + Math.round(n).toLocaleString('en-US'),
  mmss = (t) => {
    t = Math.max(0, t);
    return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  };
const uid = rnd().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
const wr = (d) => (((d % RN) + RN * 1.5) % RN) - RN / 2;
export const JOC = {
  cur: {
    n: 'Loot Run',
    s: 'Drive wild to grow your loot. Bank it at the hideout before the police catch you.',
    ps: '6 minutes. Drive wild, bank your loot. Ram the others to steal a share.',
  },
  hot: {
    n: 'Escape',
    s: 'Survive 3 minutes. Another police car joins every 30 seconds.',
    p: 'Cops and Robbers',
    ps: 'One is the cop, everyone else runs for 3 minutes. Roles rotate.',
  },
  pol: { n: 'Pursuit', s: 'You are the police. Ram or box in the runaway within 3 minutes.', solo: 1 },
  tur: { n: 'Lake Lap', s: 'One full lap from a standing start.' },
  lin: { n: 'Drag Race', s: '2 km flat out on the highway.' },
  bom: { n: 'Hot Potato', s: 'Ram someone to pass the bomb before it goes off.' },
  liv: { n: 'Delivery', s: 'Take the package to the green light. Every hit damages the cargo.' },
  dri: { n: 'Drift Duel', s: '60 seconds. Longer drifts multiply your score.' },
};
const ORD = Object.keys(JOC),
  GAR = {
    mot: { n: 'Engine', c: [2500, 6000, 12000], v: [1, 1.12, 1.25, 1.42] },
    cau: { n: 'Tires', c: [2000, 5000, 9000], v: [1, 1.05, 1.1, 1.16] },
    nit: { n: 'Nitro (hold N)', c: [3000, 5000, 8000], v: [0, 2.5, 4, 6] },
  },
  NEO = ['', '#18a8ff', '#ff2bd0', '#25ff6a', '#ff7a18', '#8a4bff'];
export function makeJoc(g) {
  const { me, ai, cars, scene } = g,
    RD = makeRadare(scene, g.hash);
  let rs = 0,
    rk = 0,
    bz = 0,
    fz = null;
  // ---------- bani și garaj
  let S = { b: 500, mot: 0, cau: 0, nit: 0, neo: [0], ne: 0 };
  try {
    const q = JSON.parse(localStorage.getItem('garaj') || '{}');
    for (const k of ['b', 'mot', 'cau', 'nit', 'ne', 'hy']) if (Number.isFinite(q[k])) S[k] = Math.max(0, q[k] | 0);
    for (const k in GAR) S[k] = Math.min(3, S[k]);
    if (Array.isArray(q.neo)) S.neo = q.neo.filter((x) => x >= 0 && x < NEO.length);
    if (!S.neo.includes(S.ne)) S.ne = 0;
  } catch (e) {}
  const save = () => {
      try {
        localStorage.setItem('garaj', JSON.stringify(S));
      } catch (e) {}
    },
    pay = (n) => {
      S.b = Math.max(0, S.b + Math.round(n));
      save();
    };
  let nz = 1,
    nOn = false;
  let sup = 0;
  const tune = () => {
    me.hy = sup ? 2 : S.hy ? 1 : 0;
    me.m.gs = sup ? 24.5 : S.hy ? 2.42 : 1;
    me.tun = { p: GAR.mot.v[S.mot] * (nOn ? 1.75 : 1), g: GAR.cau.v[S.cau] };
  };
  tune();
  // ---------- piese: girofar, neon, bombă, lumină de destinație
  const mk = (geo, m, x = 0, y = 0, z = 0) => {
    const q = new T.Mesh(geo, m);
    q.position.set(x, y, z);
    return q;
  };
  const bar = (c) => {
    if (c.bar) {
      c.bar.visible = true;
      return;
    }
    const G = new T.Group(),
      bl = new T.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.4 }),
      R = new T.MeshBasicMaterial({ color: 0 }),
      B = new T.MeshBasicMaterial({ color: 0 }),
      sp = (h) => {
        const s = new T.Sprite(
          new T.SpriteMaterial({
            map: glareTex(),
            color: h,
            blending: T.AdditiveBlending,
            depthWrite: false,
            transparent: true,
          }),
        );
        s.scale.setScalar(2.2);
        return s;
      };
    G.add(
      mk(new T.BoxGeometry(1.06, 0.05, 0.24), bl, 0, 0.03, 0),
      mk(new T.BoxGeometry(0.46, 0.11, 0.2), R, 0.27, 0.11, 0),
      mk(new T.BoxGeometry(0.46, 0.11, 0.2), B, -0.27, 0.11, 0),
    );
    const a = sp(0xff1a10),
      b = sp(0x1040ff);
    a.position.set(0.3, 0.14, 0);
    b.position.set(-0.3, 0.14, 0);
    G.add(a, b);
    G.position.set(0, c.sport ? 1.1 : 1.585, c.sport ? -0.25 : -0.2);
    G.u = { R, B, a, b };
    c.in.add(G);
    G.traverse((o) => o.updateMatrix());
    c.bar = G;
  };
  const nobar = (c) => {
    if (c.u?.pol) c.u.pol.value = 0;
    if (c.bar) c.bar.visible = false;
  };
  const blink = (c, t) => {
    if (!c.bar?.visible) return;
    const f = (t * 1.7) % 1,
      r = f < 0.5 && ((f * 12) | 0) % 2 == 0,
      b = f >= 0.5 && ((f * 12) | 0) % 2 == 0,
      u = c.bar.u;
    u.R.color.setRGB(r ? 9 : 0.25, r ? 0.5 : 0.01, r ? 0.3 : 0.01);
    u.B.color.setRGB(b ? 0.4 : 0.01, b ? 1.4 : 0.02, b ? 11 : 0.3);
    u.a.visible = r;
    u.b.visible = b;
    return f < 0.5 ? 0xff2a18 : 0x2a5cff; /* lumina de pe drum se schimbă lin, nu pâlpâie */
  };
  const neon = (c, i) => {
    if (c.neI === i) return;
    c.neI = i;
    if (!c.neo) {
      if (!i) return;
      const m = new T.Mesh(
        new T.PlaneGeometry(4.1, 6.6).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          map: glareTex(),
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -16,
        }),
      );
      m.position.y = 0.05;
      m.renderOrder = 2;
      c.in.add(m);
      m.updateMatrix();
      c.neo = m;
    }
    c.neo.visible = !!i;
    if (i) c.neo.material.color.set(NEO[i]).multiplyScalar(0.85);
  };
  const bomb = new T.Group();
  {
    const f = new T.Sprite(
      new T.SpriteMaterial({
        map: glareTex(),
        color: 0xff3010,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    f.position.y = 0.42;
    bomb.add(
      mk(
        new T.SphereGeometry(0.34, 20, 14),
        new T.MeshStandardMaterial({ color: 0x111214, roughness: 0.3, metalness: 0.5 }),
      ),
      mk(new T.CylinderGeometry(0.09, 0.09, 0.12, 10), new T.MeshStandardMaterial({ color: 0x77706a }), 0, 0.36, 0),
      f,
    );
    bomb.f = f;
    bomb.visible = false;
    scene.add(bomb);
  }
  const beam = new T.Mesh(
    new T.CylinderGeometry(3.2, 3.2, 70, 28, 1, true).translate(0, 35, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: T.AdditiveBlending,
      uniforms: { c: { value: new T.Color(0.1, 0.9, 0.3) }, t: { value: 0 } },
      vertexShader:
        'varying float y,k;void main(){y=position.y;k=.10+.45*smoothstep(8.,70.,distance(cameraPosition.xz,modelMatrix[3].xz));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform vec3 c;uniform float t;varying float y,k;void main(){float a=(exp(-y*.05)*.5+exp(-y*.9)*.9)*k;a*=.85+.15*sin(y*1.6-t*5.);gl_FragColor=vec4(c*a,1.);}',
    }),
  );
  beam.visible = false;
  beam.renderOrder = 5;
  beam.frustumCulled = false;
  scene.add(beam);
  const goal = (i, lat, c) => {
    const r = road[i];
    beam.position.set(r.x - r.tz * lat, r.h - 0.3, r.z + r.tx * lat);
    beam.material.uniforms.c.value.set(c);
    beam.visible = true;
  };
  // ---------- sunete
  const beep = (f, d, v = 0.2) => {
    const A = g.ac();
    if (!A) return;
    const o = A[0].createOscillator(),
      q = A[0].createGain(),
      n = A[0].currentTime;
    o.type = 'square';
    o.frequency.value = f;
    q.gain.setValueAtTime(v * 0.5, n);
    q.gain.setTargetAtTime(0, n + d, 0.02);
    o.connect(q).connect(A[1]);
    o.start(n);
    o.stop(n + d + 0.2);
  };
  let si = null;
  const siren = (v, t) => {
    const A = g.ac();
    if (!A) return;
    if (v < 0.01) {
      if (si) {
        si.g.gain.setTargetAtTime(0, A[0].currentTime, 0.1);
        si.o.stop(A[0].currentTime + 0.6);
        si = null;
      }
      return;
    }
    if (!si) {
      const o = A[0].createOscillator(),
        f = A[0].createBiquadFilter(),
        q = A[0].createGain();
      o.type = 'sawtooth';
      f.type = 'bandpass';
      f.frequency.value = 1300;
      f.Q.value = 0.8;
      q.gain.value = 0;
      o.connect(f).connect(q).connect(A[1]);
      o.start();
      si = { o, g: q };
    }
    const y = t % 9 < 6 ? 940 + 430 * Math.sin(t * 2.1) : 980 + 400 * Math.sin(t * 19);
    si.o.frequency.setTargetAtTime(y, A[0].currentTime, 0.02);
    si.g.gain.setTargetAtTime(v * 0.17, A[0].currentTime, 0.08);
  };
  // ---------- mașini conduse de joc
  const take = (c, o) => {
    c.repair();
    c.dead = 0;
    c.bot = { st: 0, rv: 0, i: 0, dt: 0, l: 0, ...o };
    c.m ??= c.mo ??= new Motor();
    c.m.reset();
    c.tun = { p: o.p || 0.8, g: o.g || 1 };
  };
  const free = () => {
    ai.forEach((c, k) => {
      if (!c.bot) return;
      c.bot = null;
      if (!c.sport || c !== me) c.m = null;
      c.tun = null;
      nobar(c);
      c.setColor(g.aiCol[k]);
      c.setPlate(g.aiPl[k]);
      c.repair();
      c.dead = 0;
      let i = (Math.round((roadAt(me.p.x, me.p.z).i % RN) + RN) + Math.round(((k + 1) * RN) / 5)) % RN;
      c.place(i, c.dir * 2.05, c.dir);
    });
  };
  const hold = (c) => {
    c.v.x = c.v.z = 0;
    c.w.set(0, 0, 0);
    c.thr = 0;
    c.brk = 1;
    c.str = 0;
  };
  const at = (i, l) => {
    const r = road[i];
    return [r.x - r.tz * l, r.z + r.tx * l];
  };
  // pasul n pe drum, de la i spre goal (inelul lacului plus drumul rapid care pleacă din punctul 0)
  const path = (i, G, n) => {
    if (i < RN) {
      const d = wr((G < RN ? G : 0) - i),
        k = d < 0 ? -1 : 1;
      if (G >= RN && Math.abs(d) <= n) return Math.min(RT - 1, (RN + n - Math.abs(d)) | 0);
      return (((i + k * n) % RN) + RN) % RN;
    }
    if (G >= RN) return clamp(i + (G < i ? -n : n), RN, RT - 1);
    const k = i - n;
    return k >= RN ? k : path(0, G, Math.max(1, RN - k));
  };
  const T1 = V(),
    onPad = (p) => Math.hypot(p.x - PAD.x, p.z - PAD.z) < PAD.r - 2;
  function drive(c, dt) {
    const b = c.bot,
      r = roadAt(c.p.x, c.p.z);
    if (r.i >= 0) b.i = r.i;
    const v = Math.max(0, c.sp);
    if (c.dmg >= 0.95 || c.up.y < 0.35) {
      b.dt += dt;
      c.thr = 0;
      c.brk = 0.5;
      c.str = 0;
      if (b.dt > 5 && b.re) {
        b.dt = 0;
        b.re(c);
      }
      return;
    }
    b.dt = 0;
    if (
      (b.hold &&
        !(
          c.dmg > 0.02 ||
          (b.hold -= dt) <= 0 ||
          (P().p.distanceTo(c.p) < 11 && ((b.hold = Math.min(b.hold, 0.5)), 0))
        )) ||
      (J && J.e < 4 && J.cd)
    ) {
      hold(c);
      return;
    }
    const i = b.i,
      t = b.t?.();
    let x,
      z,
      lim = 130,
      dir = false;
    if (t) {
      const dx = t.p.x - c.p.x,
        dz = t.p.z - c.p.z,
        d = Math.hypot(dx, dz);
      if (d < 42 || t.pad || (onPad(c.p) && onPad(t.p))) {
        dir = true;
        const k = Math.min(0.7, d / Math.max(12, v));
        x = t.p.x + (t.v ? t.v.x * k : 0);
        z = t.p.z + (t.v ? t.v.z * k : 0);
        lim = t.lim || (t.v ? Math.hypot(t.v.x, t.v.z) : 0) + 2 + Math.max(0, d - 5) * 0.6;
      } else if (b.re && d > 330) {
        b.re(c);
        return;
      }
    }
    const nx = (n) =>
      t ? path(i, t.i, n) : i < RN ? (((i + b.dir * n) % RN) + RN) % RN : clamp(i + b.dir * n, RN, RT - 1);
    if (b.hold <= 0 || c.dmg > 0.02) b.hold = 0;
    if (!dir) {
      const n = Math.round(4 + v * 0.2);
      let l = b.g0 != null && b.pr < 70 ? b.g0 + (b.l - b.g0) * clamp((b.pr - 20) / 50, 0, 1) : b.l;
      for (const o of cars) {
        if (o === c || (t && t.c === o)) continue;
        T1.copy(o.p).sub(c.p);
        const f = T1.dot(c.fw),
          s = T1.dot(c.rt);
        if (f > 0 && f < 8 + v * 1.1 && Math.abs(s) < 2.3 && o.sp < v + 4) {
          if (b.g0 == null || b.pr > 20) l += s > 0 ? -3.2 : 3.2;
          if (f < 6 + v * 0.7) lim = Math.min(lim, Math.max(2, o.sp + (f - 5.2) * 0.9));
          break;
        }
      }
      const q = nx(n),
        w = road[q].w || 4.2;
      l = clamp(l, -w + 1.1, w - 1.1);
      [x, z] = at(q, l);
      const ay = (b.ay || 12) * (1 - 0.27 * VREME.w.value);
      for (let k = 2; k < 76; k += 4) {
        const A = road[nx(k)],
          B = road[nx(k + 4)],
          s = Math.abs(A.tx * B.tz - A.tz * B.tx);
        if (s > 0.004) lim = Math.min(lim, Math.sqrt((ay * 10) / s + 2 * 9 * k * 2.5));
      }
      if (r.i < 0 || r.l > 7) lim = Math.min(lim, 16);
    }
    const dx = x - c.p.x,
      dz = z - c.p.z,
      a = Math.atan2(c.fw.z * dx - c.fw.x * dz, c.fw.x * dx + c.fw.z * dz);
    c.str = clamp(a * 2.6 * (1 + v * 0.03), -1, 1);
    if (Math.abs(a) > 0.8) lim = Math.min(lim, dir ? 11 : 9);
    if (b.max) lim = Math.min(lim, b.max);
    if (b.rv > 0) {
      b.rv -= dt;
      c.thr = -0.7;
      c.brk = 0;
      c.str = -c.str;
      return;
    }
    const e = lim - v;
    c.thr = e > 0 ? clamp(e * 0.35, 0.12, 1) : 0;
    c.brk = e < -1.2 ? clamp(-e * 0.22, 0, 1) : 0;
    c.hb = 0;
    if (v < 1.2 && c.thr > 0.3) {
      b.st += dt;
      if (b.st > 1.5) {
        b.st = 0;
        b.rv = 1.2;
        if ((b.nb = (b.nb || 0) + 1) > 3 && b.re) {
          b.nb = 0;
          b.re(c);
        }
      }
    } else {
      b.st = 0;
      if (v > 8) b.nb = 0;
    }
  }
  // ---------- starea jocului
  let J = null,
    last = '',
    lastPol = '',
    FR = {},
    res = null,
    clk = 0;
  const peers = new Map(),
    P = () => g.plr(),
    live = () => [...peers.values()].filter((q) => q.u && g.cars.includes(q.o.c)),
    list = () => [uid, ...live().map((q) => q.u)].sort(),
    inG = () => live().filter((q) => q.j && J && q.j.g === J.g),
    byU = (u) => (u === uid ? me : live().find((q) => q.u === u)?.o.c),
    nmU = (u) => (u === uid ? 'You' : live().find((q) => q.u === u)?.o.nm || 'Your friend');
  const spot = (c, i, l, d) => {
      c.place(i, l, d);
      if (c === me) g.camBack();
    },
    pad = (c, a, r) => {
      const x = PAD.x + Math.cos(a) * r,
        z = PAD.z + Math.sin(a) * r;
      c.p.set(x, heightAt(x, z) + COM + 0.05, z);
      c.q.setFromAxisAngle(V(0, 1, 0), Math.atan2(-Math.cos(a), -Math.sin(a)));
      c.v.set(0, 0, 0);
      c.w.set(0, 0, 0);
      c.steer = c.dr = c.beta = 0;
      for (const k of c.wh) k.om = 0;
      c.m?.reset();
      c.snap();
      if (c === me) g.camBack();
    };
  const me0 = () => {
    const r = roadAt(me.p.x, me.p.z);
    return r.i >= 0 ? r.i : (J?.li ?? g.start);
  };
  const loc = (c) => {
    if ((!c || c === me) && J) return [J.li, J.ld || 1];
    c ??= me;
    const r = roadAt(c.p.x, c.p.z);
    if (r.i >= 0) c.li = r.i;
    const i = c.li ?? g.start,
      q = road[i],
      s = c.v.x * q.tx + c.v.z * q.tz;
    if (Math.abs(s) > 3) c.ld = s > 0 ? 1 : -1;
    return [i, c.ld || 1];
  };
  const chaser = (c) => ({
    t: () => {
      const o = c.bot.tg;
      if (o && o !== me) return { p: o.p, v: o.v, i: loc(o)[0], c: o };
      const p = P();
      return { p: p.p, v: p.v, i: loc(me)[0], c: me };
    },
    re: (q) => {
      const [i, d] = loc(q.bot.tg),
        ah = rnd() < 0.35 && (!J || J.e > 20),
        k = i < RN ? (((i + (ah ? 95 : -52) * d) % RN) + RN) % RN : clamp(i + (ah ? 95 : -52) * d, RN, RT - 1);
      q.repair();
      q.place(k, ah ? -2 * d : d * 2, ah ? -d : d);
      q.v.copy(q.fw).multiplyScalar(ah ? 14 : 28);
      q.bot.st = q.bot.nb = 0;
    },
  });
  const cop = (c, tg) => {
    take(c, { p: 0.92, g: 1.03, ay: 13.5, l: rnd() * 3 - 1.5, tg, ...chaser(c) });
    c.setColor('#f1f3f5');
    c.setPlate('POLICE');
    bar(c);
    c.u.pol.value = 1;
    c.bot.re(c);
  };
  // ---------- trafic și poliție când jucați mai mulți: un singur jucător le conduce, ceilalți le primesc
  const RR = (v, k = 100) => Math.round(v * k) / k,
    qA = new T.Quaternion(),
    qB = new T.Quaternion();
  let rol = 0,
    lp = 0;
  const TS = [0, 1, 2, 3].map(() => new Sinc());
  let TA = null,
    TH = null;
  const al = () => {
    ai.forEach((c, k) => {
      if (!c.net) return;
      c.net = false;
      c.bot = null;
      c.m = null;
      c.tun = null;
      nobar(c);
      c.setColor(g.aiCol[k]);
      c.setPlate(g.aiPl[k]);
      c.repair();
      c.dead = 0;
      c.snap();
    });
  };
  const trimite = () =>
    rol === 1 && cars.includes(ai[0])
      ? ai.map((c) => [
          RR(c.p.x),
          RR(c.p.y),
          RR(c.p.z),
          RR(c.q.x, 1e4),
          RR(c.q.y, 1e4),
          RR(c.q.z, 1e4),
          RR(c.q.w, 1e4),
          RR(c.v.x),
          RR(c.v.y),
          RR(c.v.z),
          RR(c.steer),
          RR(c.dmg),
          RR(c.hf),
          RR(c.hr),
          c.bar?.visible ? 1 : 0,
          RR(c.brk || 0, 10),
          RR(c.w.x),
          RR(c.w.y),
          RR(c.w.z),
        ])
      : null;
  const okA = (a) =>
    Array.isArray(a) &&
    a.length === 4 &&
    a.every((r) => Array.isArray(r) && r.length === 19 && r.every(Number.isFinite));
  function trafic(dt) {
    const L = live();
    if (!L.length) {
      rol = 0;
      return;
    }
    const H = [[uid, null], ...L.filter((q) => q.j?.w && performance.now() - q.at < 2500).map((q) => [q.u, q])].sort(
        (a, b) => (a[0] < b[0] ? -1 : 1),
      )[0][1],
      bun = !J || J.m == 'cur';
    if (!H) {
      if (rol !== 1) {
        al();
        rol = 1;
      }
      g.aiOn(bun);
      if (bun) patrula(dt);
      return;
    }
    if (rol !== 2) {
      rol = 2;
      TA = null;
      TS.forEach((s) => s.clear());
      for (const c of ai) {
        c.bot = null;
        c.m = null;
        c.tun = null;
      }
    }
    const o = H.o;
    if (TH !== o) {
      TH = o;
      TA = null;
      TS.forEach((s) => s.clear());
    }
    const X = o.ta;
    if (!X || !X.a || !bun || performance.now() - X.la > 1500) {
      g.aiOn(false);
      TA = null;
      TS.forEach((s) => s.clear());
      return;
    }
    if (TA !== X) {
      TA = X;
      X.a.forEach((A, n) => {
        const s = TS[n],
          l = s.B[s.B.length - 1];
        if (l && Math.hypot(l.p[0] - A[0], l.p[2] - A[2]) > 14) s.clear();
        s.push({ t: X.t, p: A.slice(0, 3), q: A.slice(3, 7), v: A.slice(7, 10), w: A.slice(16, 19) });
      });
    }
    const tt = performance.now() - o.off + (o.lat ?? 8);
    ai.forEach((c, n) => {
      const A = X.a[n],
        s = TS[n];
      if (!pune(c, s, tt, dt, o.lat ?? 8)) return;
      c.net = true;
      c.steer = clamp(A[10], -1, 1);
      c.brk = A[15];
      c.up.set(0, 1, 0).applyQuaternion(c.q);
      c.fw.set(0, 0, 1).applyQuaternion(c.q);
      c.rt.set(1, 0, 0).applyQuaternion(c.q);
      c.sp = c.v.dot(c.fw);
      c.slip = 0;
      for (const w of c.wh) {
        const h = T1.set(w.x, 0.1 + c.WR - COM, w.z)
            .applyQuaternion(c.q)
            .add(c.p),
          y = heightAt(h.x, h.z);
        w.len = clamp((h.y - y) / Math.max(0.3, c.up.y) - c.WR, -0.06, 0.22);
        w.on = h.y - y - c.WR < 0.24;
        w.sp = c.sp / c.WR;
        w.gx = h.x;
        w.gy = y;
        w.gz = h.z;
        w.rl = Math.max(0, roadAt(h.x, h.z).l);
        w.slip = 0;
      }
      // tabla: urmează avaria trimisă; reparat acolo înseamnă reparat și aici
      if (A[11] < c.dmg - 0.05 || A[12] > c.hf + 0.3 || A[13] > c.hr + 0.3) c.repair();
      c.dmg = clamp(A[11], 0, 1);
      const hf = clamp(A[12], 1, c.HF),
        hr = clamp(A[13], 1, c.HR);
      if (hf < c.hf - 0.05) {
        c.hf = hf;
        c.imprint(0, hf, 1, 0.9);
      }
      if (hr < c.hr - 0.05) {
        c.hr = hr;
        c.imprint(0, hr, -1, 0.9);
      }
      if (!!A[14] !== !!c.bar?.visible) {
        if (A[14]) {
          c.setColor('#f1f3f5');
          c.setPlate('POLICE');
          bar(c);
          c.u.pol.value = 1;
        } else {
          nobar(c);
          c.setColor(g.aiCol[n]);
          c.setPlate(g.aiPl[n]);
        }
      }
    });
    g.aiOn(true);
  }
  // cine are prada cea mai mare e vânat; al treilea echipaj se ia după al doilea jucător, dacă are și el destul
  function patrula(dt) {
    const E = [
        [me, J && J.m == 'cur' && !J.end ? J.s : 0],
        ...live()
          .filter((q) => q.j?.m == 'cur')
          .map((q) => [q.o.c, q.j.s]),
      ].sort((a, b) => b[1] - a[1]),
      n = PR.filter((q) => E[0][1] > q).length;
    lp = n ? 4 : lp - dt;
    if (!n) {
      if (lp < 0 && ai.some((c) => c.bot)) free();
      return;
    }
    [ai[0], ai[1], ai[3]].forEach((c, i) => {
      const tg = i == 2 && E[1]?.[1] > PR[0] ? E[1][0] : E[0][0];
      if (c.bot) c.bot.tg = tg;
      else if (i < n) cop(c, tg);
    });
  }
  function start(m, net) {
    if (J) stop();
    shut();
    g.intra();
    const L = list(),
      n = live().length,
      solo = !n;
    if (JOC[m].solo && !solo) {
      g.say('This one is single player only', 3);
      return;
    }
    J = {
      m,
      e: net ? net.e + 0.06 : 0,
      g: net ? net.g : uid + '-' + ((clk * 1000) | 0),
      h: net ? net.h : uid,
      r: net ? net.r : (rnd() * 1000) | 0,
      solo,
      cd: 1,
      s: 0,
      f: 0,
      li: 0,
      ld: 1,
      b: null,
      end: 0,
      pot: 0,
    };
    last = J.g;
    J.t0 = clk - J.e;
    const H = [J.h, ...L.filter((u) => u !== J.h)],
      k = Math.max(0, H.indexOf(uid));
    me.repair();
    if (m == 'hot') {
      J.li = me0();
      J.T = 180;
      if (solo) {
        J.k = '';
        J.cd = 0;
        J.t0 = clk - 4;
        const w = ['Go! The police are on your tail.'];
        g.say(w[0], 4);
        cop(ai[0]);
      } else {
        J.k = net
          ? net.k
          : (() => {
              const o = L.filter((u) => u !== lastPol);
              return o[(rnd() * o.length) | 0] || uid;
            })();
        lastPol = J.k;
        const st = (g.start + J.r) % RN,
          cp = J.k === uid;
        spot(me, (st + (cp ? 0 : 34 + 6 * k)) % RN, 2.05, 1);
        if (cp) bar(me);
        g.say(cp ? 'You are the POLICE. Catch them!' : nmU(J.k) + ' is the police. Run!', 5);
      }
    }
    if (m == 'pol') {
      J.T = 184;
      J.li = me0();
      const i = J.li >= RN ? 0 : J.li,
        c = (J.fug = ai[2]);
      bar(me);
      spot(me, i, 2.05, 1);
      take(c, {
        p: 0.7,
        ay: 12.5,
        dir: 1,
        l: 1.2,
        re: (q) => {
          const i = q.bot.i,
            d = q.dmg;
          q.place(i, 1.5, 1);
        },
      });
      c.place((i + 22) % RN, 2.05, 1);
      J.sc = 0;
      g.say('Stop the yellow car!', 4);
    }
    if (m == 'tur' || m == 'lin') {
      const q = m == 'lin',
        s0 = q ? RN + 44 : g.start,
        G = [
          [0, 2.05],
          [0, -2.05],
          [q ? 0 : 4, q ? 5.7 : 2.05],
          [q ? 0 : 4, q ? -5.7 : -2.05],
          [8, 2.05],
          [8, -2.05],
        ],
        gr = (c, j) => {
          const [b, l] = G[j % 6];
          spot(c, q ? s0 - b : (s0 - b + RN) % RN, l, 1);
        };
      J.s0 = s0;
      J.L = q ? 800 : RN;
      J.pr = 0;
      J.pi = null;
      gr(me, k);
      if (solo) {
        J.bots = q ? [ai[2], ai[0], ai[1]] : [ai[2], ai[0], ai[1], ai[3]];
        J.bots.forEach((c, j) => {
          take(c, {
            dir: 1,
            p: 0.9,
            ay: 11.2 + (j % 3) * 0.7,
            l: j % 2 ? -1.4 : 1.4,
            re: (q) => {
              const i = q.bot.i;
              q.repair();
              q.place(i, q.bot.l, 1);
            },
          });
          gr(c, j + 1);
          c.bot.pr = 0;
          c.bot.pi = null;
          c.bot.g0 = G[(j + 1) % 6][1];
        });
      }
      goal(q ? s0 + 800 : s0, 0, '#ff5a2a');
    }
    if (m == 'bom') {
      J.T = 4 + 42 + (J.r % 22);
      if (solo) {
        J.bots = [ai[0], ai[1], ai[3], ai[2]];
        J.bots.forEach((c, j) => {
          take(c, { p: 0.7, l: 0, max: 19 + j, t: () => flee(c) });
          pad(c, ((j + 1) / 5) * 6.283, 44);
        });
        pad(me, 0, 44);
        J.hc = J.bots[J.r % 4];
      } else {
        pad(me, (k / H.length) * 6.283, 40);
        J.b = net ? null : [1, H[J.r % H.length]];
      }
      J.cool = 2;
    }
    if (m == 'dri') {
      J.T = 64;
      pad(me, solo ? 0 : (k / H.length) * 6.283, solo ? 40 : 46);
      J.mul = 1;
      J.dt = 0;
    }
    if (m == 'liv') {
      J.li = me0();
      if (solo) {
        J.cd = 0;
        J.t0 = clk - 4;
      }
      J.n = 0;
      J.left = 0;
      next();
      J.left = J.tm;
    }
    if (m == 'cur') {
      J.li = me0();
      J.mul = 1;
      J.bk = 0;
      J.nv = 1;
      J.d0 = me.dmg;
      J.cu = [0, ''];
      J.seen = {};
      if (solo) {
        J.cd = 0;
        J.t0 = clk - 4;
        asc();
        g.say('Drive wild. The hideout is at the blue light.', 5);
      } else {
        J.T = 364;
        spot(me, (g.start + (k >> 1) * 4) % RN, k % 2 ? -2.05 : 2.05, 1);
      }
    }
    me.tuR = 0;
    hud();
    if (!solo && !net) g.say('You started ' + (JOC[m].p || JOC[m].n), 3);
    else if (net && m != 'hot') g.say(nmU(J.h) + ' started ' + JOC[m].n, 4);
  }
  // bomba, singur: cine o are vânează, ceilalți fug în cerc pe platou
  const flee = (c) => {
    const H = J.hc;
    if (H === c) {
      let q = null,
        d = 1e9;
      for (const o of [me, ...J.bots]) {
        if (o === c || o.dmg >= 1) continue;
        const e = o.p.distanceTo(c.p) * (o === J.lastH ? 2 : 1);
        if (e < d) {
          d = e;
          q = o;
        }
      }
      return q ? { p: q.p, v: q.v, i: 0, pad: 1, lim: 23 } : { p: c.p, i: 0, pad: 1 };
    }
    const k = (c.fp ??= V()),
      dx = c.p.x - H.p.x,
      dz = c.p.z - H.p.z,
      l = Math.hypot(dx, dz) || 1;
    let x = c.p.x + (dx / l) * 18 - (dz / l) * 9,
      z = c.p.z + (dz / l) * 18 + (dx / l) * 9;
    const a = x - PAD.x,
      b = z - PAD.z,
      q = Math.hypot(a, b);
    if (q > 60) {
      const s = 60 / q,
        w = 0.35;
      x = PAD.x + (a * Math.cos(w) - b * Math.sin(w)) * s;
      z = PAD.z + (a * Math.sin(w) + b * Math.cos(w)) * s;
    }
    k.set(x, 0, z);
    return { p: k, i: 0, pad: 1, lim: l < 28 ? 21 : 12 };
  };
  const next = () => {
    const i = J.li >= RN ? 0 : J.li,
      d = ((200 + rnd() * 330) | 0) * (rnd() < 0.5 ? -1 : 1);
    J.to = (((i + d) % RN) + RN) % RN;
    J.tm = (Math.abs(d) * 2.5) / (21 + Math.min(9, J.n)) + (J.li >= RN ? ((J.li - RN) * 2.5) / 55 : 0) + 9;
    J.car = 1;
    J.cd0 = me.dmg;
    goal(J.to, 2.2, '#2bff7a');
  };
  // ---------- Prada: riști → crește înmulțitorul → vine poliția → pui banii la adăpost sau pierzi tot
  const PR = [250, 1100, 2800],
    ALB = '#2f8dff',
    asc = () => {
      const i = J.li >= RN ? 0 : J.li;
      J.to = (((i + ((190 + rnd() * 230) | 0) * (rnd() < 0.6 ? J.ld : -J.ld)) % RN) + RN) % RN;
      goal(J.to, 2.2, ALB);
    };
  const risc = (n, x) => {
    J.mul = Math.min(10, J.mul + n);
    if (x) {
      J.ex = x;
      J.et = clk + 1.6;
    }
  };
  const pierd = (x) => {
    const l = J.s;
    J.s = 0;
    J.mul = 1;
    J.c = J.w = 0;
    beep(220, 0.25);
    g.say(x + (l > 1 ? ' You lost ' + lei(l) + '.' : ''), 4);
    if (J.solo) {
      free();
      J.nv = 1;
      const i = J.li;
      me.repair();
      me.place(i, 2.05, J.ld);
      g.camBack();
      asc();
    } else {
      me.repair();
      me.place(J.li, 2.05, J.ld);
      g.camBack();
    }
    J.d0 = 0;
  };
  function prada(dt, e, p) {
    const v = p.v.length(),
      dr = g.mode() == 'drive',
      b = Math.abs(me.beta);
    if (dr && me.ground > 1) {
      if (b > 0.17 && v > 7) {
        risc(dt * 0.55);
        J.ex = 'Drift';
        J.et = clk + 0.3;
      } else if (v > 50) risc(dt * 0.1);
      else J.mul = Math.max(1, J.mul - dt * (v < 14 ? 0.8 : 0.045));
      /* fără risc, înmulțitorul se stinge */ if (v > 14)
        J.s += dt * (Math.min(v, 110) - 13) * 0.17 * J.mul * (1 + (J.nv - 1) * 0.25);
    }
    if (me.ground === 0 && v > 12) {
      J.air = (J.air || 0) + dt;
    } else {
      if (J.air > 0.45) {
        risc(J.air * 1.2, 'Jump');
        J.la = clk + 0.8;
      }
      J.air = 0;
    }
    if (me.dmg > J.d0 + 0.02 && !(clk < J.la)) {
      J.mul = Math.max(1, J.mul * 0.6);
      J.ex = 'Crash';
      J.et = clk + 1.2;
    }
    J.d0 = me.dmg;
    const x = beam.position,
      d = (J.d = Math.hypot(x.x - p.p.x, x.z - p.p.z));
    if (d < 9 && v < 5 && dr && J.s >= 20) {
      if ((J.h0 = (J.h0 || 0) + dt) > 0.9) {
        const w = Math.round(J.s);
        J.h0 = 0;
        pay(w);
        J.bk += w;
        J.s = 0;
        J.mul = 1;
        beep(990, 0.12);
        setTimeout(() => beep(1480, 0.2), 130);
        me.repair();
        J.d0 = 0;
        if (J.solo) {
          J.nv++;
          free();
          asc();
          g.say('Banked ' + lei(w) + '. Level ' + J.nv + ' pays more.', 4);
        } else g.say('Banked ' + lei(w), 3);
      }
    } else J.h0 = 0;
    if (J.solo) {
      const n = PR.filter((q) => J.s > q / (1 + (J.nv - 1) * 0.3)).length;
      [ai[0], ai[1], ai[3]].slice(0, n).forEach((c, i) => {
        if (!c.bot) {
          cop(c);
          g.say(i ? 'Another police car!' : 'The police spotted you!', 2.5);
        }
      });
      // baraj: când ai două echipaje pe urme, din când în când te așteaptă de-a latul drumului, în șicană
      if (n > 1 && J.li < RN && v > 14 && (J.ba = (J.ba ?? 16) - dt) < 0) {
        J.ba = 34 + rnd() * 18;
        const E = [ai[0], ai[1]],
          i0 = J.li + J.ld * ((80 + v * 1.2) | 0);
        E.forEach((c, j) => {
          const i = (((i0 + J.ld * j * 7) % RN) + RN) % RN;
          c.repair();
          c.place(i, (j ? -1 : 1) * 2.4 * J.ld, J.ld);
          c.q.multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), (Math.PI / 2) * (j ? 1 : -1)));
          c.snap();
          c.bot.hold = 14;
          c.bot.st = c.bot.nb = 0;
        });
        g.say('ROADBLOCK ahead!', 3);
        beep(420, 0.15);
      }
      let q = 1e9;
      for (const c of ai) if (c.bot) q = Math.min(q, c.p.distanceTo(p.p));
      J.w = v < 2.6 ? (J.w || 0) + dt : 0;
      J.c = n && ((q < 9 && J.w) || J.w > 12) ? (J.c || 0) + dt : Math.max(0, (J.c || 0) - dt * 2);
      if (J.c > 3.5) pierd('Busted!');
    } else {
      {
        let q = 1e9,
          n = 0;
        for (const c of ai)
          if (c.bar?.visible && cars.includes(c)) {
            n++;
            q = Math.min(q, c.p.distanceTo(p.p));
          }
        if (n > (J.nq || 0)) g.say(n > 1 ? 'Another police car!' : 'Police on the road!', 2.5);
        J.nq = n;
        J.w = v < 2.6 ? (J.w || 0) + dt : 0;
        J.c =
          n && J.s > 1 && ((q < 9 && J.w) || (J.w > 12 && J.s > PR[0]))
            ? (J.c || 0) + dt
            : Math.max(0, (J.c || 0) - dt * 2);
        if (J.c > 3.5) pierd('Busted!');
      }
      const k = ((e - 4) / 75) | 0;
      if (k !== J.kk) {
        J.kk = k;
        J.to = (J.r * 7 + k * 433) % RN;
        goal(J.to, 2.2, ALB);
        if (k) g.say('The hideout has moved!', 3);
      }
      // furtul: cine e lovit pierde o treime, cine lovește o primește; hotărăște mașina lovită
      J.ft = (J.ft || 0) - dt;
      for (const q of inG()) {
        const c = q.o.c,
          D = T1.copy(me.p).sub(c.p),
          l = D.length();
        D.divideScalar(l || 1);
        const his = c.v.dot(D),
          my = -me.v.dot(D);
        if (J.ft < 0 && l < 5.1 && his > my && his + my > 5 && J.s > 30) {
          const a = Math.round(J.s * 0.35);
          J.s -= a;
          J.ft = 4;
          J.cu = [J.cu[0] + 1, q.u, a];
          g.say(esc(q.o.nm || 'Your friend') + ' stole ' + lei(a) + ' from you!', 3);
          beep(260, 0.2);
        }
        const z = q.j.c;
        if (z && z[1] === uid && z[0] !== J.seen[q.u]) {
          J.seen[q.u] = z[0];
          J.s += z[2];
          risc(0.8, 'Steal');
          beep(1200, 0.12);
          g.say('You stole ' + lei(z[2]) + '!', 3);
        }
      }
      if (e > J.T) {
        const T = (q) => q.j.k2 || 0,
          m = Math.max(0, ...inG().map(T));
        finish(
          J.bk >= m && J.bk > 0 ? 'YOU WIN!' : 'YOU LOSE',
          J.bk >= m && J.bk > 0 ? 1000 : 0,
          'Banked: ' + lei(J.bk),
        );
      }
    }
    if (me.dmg >= 1 && (J.dz = (J.dz || 0) + dt) > 1.6) {
      J.dz = 0;
      pierd('Car wrecked!');
    } else if (me.dmg < 1) J.dz = 0;
  }
  function finish(t, win, txt) {
    if (!J || J.end) return;
    J.end = clk + (txt ? 7 : 5);
    J.t = t;
    J.tx = txt || '';
    beam.visible = false;
    if (win) pay(win);
    beep(win ? 880 : 220, 0.18);
    if (win) setTimeout(() => beep(1320, 0.3), 190);
    hud();
  }
  const aici = () => {
    me.repair();
    const px = me.p.x - PAD.x,
      pz = me.p.z - PAD.z;
    if (Math.hypot(px, pz) > PAD.r + 12) {
      pad(me, Math.atan2(pz, px), PAD.r - 14);
      return;
    }
    const y = Math.atan2(me.fw.x, me.fw.z);
    me.q.setFromAxisAngle(V(0, 1, 0), y);
    me.p.y = heightAt(me.p.x, me.p.z) + COM + 0.05;
    me.v.set(0, 0, 0);
    me.w.set(0, 0, 0);
    me.snap();
  };
  function stop() {
    if (!J) return;
    if (J.m == 'bom' && (me.dmg >= 1 || me.up.y < 0.5)) aici();
    const p = J;
    FR = { g: J.g, f: J.f, s: J.s };
    J = null;
    beam.visible = bomb.visible = false;
    siren(0, 0);
    nobar(me);
    for (const q of peers.values()) nobar(q.o.c);
    if (p.solo) free();
    hud();
  }
  const boom = (c) => {
    g.boom(c.p);
    if (!c.net) {
      c.v.y += 7;
      c.w.set(rnd() * 5 - 2.5, rnd() * 3, rnd() * 5 - 2.5);
      c.crash?.(c.p.clone().add(V(0, 0.3, 0)), V(0, -1, 0), 13, 1);
      c.dmg = 1;
    }
  };
  const prog = (c, o) => {
    const i = roadAt(c.p.x, c.p.z).i;
    if (i < 0) return;
    if (J.m == 'lin') {
      o.pr = i >= RN ? i - J.s0 : 0;
      return;
    }
    if (i >= RN) return;
    if (o.pi == null) {
      o.pi = i;
      o.pr = wr(i - J.s0);
    }
    const d = wr(i - o.pi);
    if (Math.abs(d) < 60) o.pr += d;
    o.pi = i;
  };
  // ---------- la fiecare cadru
  let dp = null,
    dn = 0,
    cg = '',
    ct = 0;
  const castig = (n, x) => {
    n = Math.round(n);
    if (n < 5) return;
    pay(n);
    cg = x + ' +' + lei(n);
    ct = clk + 2.6;
  };
  function upd(dt, now) {
    clk = now / 1000;
    const t = clk;
    // nitro
    const has = S.nit > 0,
      on = has && g.key() && nz > 0 && me.thr > 0 && g.mode() == 'drive';
    if (on !== nOn) {
      nOn = on;
      tune();
    }
    if (has) {
      nz = clamp(nz + (on ? -dt / GAR.nit.v[S.nit] : dt / 22), 0, 1);
      if (on) {
        const q = V();
        for (const s of [-0.5, 0.5]) {
          q.set(s, 0.32 - COM, -2.0)
            .applyQuaternion(me.rq)
            .add(me.rp);
          g.emit(
            q,
            me.v.clone().addScaledVector(me.fw, -7),
            0.12 + rnd() * 0.07,
            0.17,
            0.03,
            rnd() < 0.5 ? [1.6, 3.2, 9] : [7, 3, 1.2],
            2,
          );
        }
      }
    }
    $('nz').hidden = !has || g.mode() != 'drive';
    if (has) $('nz').firstElementChild.style.width = nz * 100 + '%';
    neon(me, S.ne);
    trafic(dt);
    // radare și avertisment la capătul drumului rapid
    if (g.mode() == 'drive') {
      const r = roadAt(me.p.x, me.p.z),
        i = r.i,
        v = me.v.length();
      RD.upd(dt, i, v, (k, rec, o) => {
        rk = k;
        rs++;
        fz = { p: new T.Vector3(o.x, o.y + 1, o.z), t: 0.22 };
        beep(rec ? 1760 : 1100, 0.09, 0.25);
        const w = Math.max(0, k - 70) * 0.6 + (rec ? 150 : 0);
        if (J?.m == 'cur' && !J.end) risc(clamp((k - 60) / 110, 0.2, 2.5), 'Speed camera ' + k);
        else if (!J) castig(w, 'Speed camera ' + k + ' km/h');
        if (rec || !J) g.say((rec ? 'RECORD: ' : 'Speed camera: ') + k + ' km/h', 2.6);
      });
      const u = i >= RN ? me.v.x * road[i].tx + me.v.z * road[i].tz : 0,
        dst = (RT - 1 - i) * 2.5;
      bz -= dt;
      if (u > 45 && dst < (u * u) / (me.hy ? 100 : 42) + u * 1.1 && me.brk < 0.5) {
        if (bz < 0) {
          bz = 0.45;
          beep(880, 0.12, 0.3);
          g.say('BRAKE! Road ends', 0.8);
        }
      }
    }
    // condus liber: bani pentru treceri la milimetru pe lângă trafic
    if ((!J || (J.m == 'cur' && !J.end)) && g.mode() == 'drive') {
      if (dp) {
        if (t > dp.t) {
          if (me.dmg <= dp.d + 0.002) J ? risc(0.9, 'Near miss') : castig(40 + Math.min(160, dp.v * 3), 'Near miss');
          dp = null;
        }
      } else if (t > dn)
        for (const c of cars) {
          if (c === me || c.bar?.visible) continue;
          const d = c.p.distanceTo(me.p),
            v = me.v.distanceTo(c.v);
          if (d < 3.5 && v > 17 && me.sp > 12) {
            dp = { t: t + 0.8, d: me.dmg, v };
            dn = t + 4;
            break;
          }
        }
    }
    if (fz && (fz.t -= dt) <= 0) fz = null;
    if (!J) {
      g.lumi.ex = fz && [fz.p, 0xffffff, (900 * fz.t) / 0.22];
      return;
    }
    J.e = t - J.t0;
    const e = J.e,
      p = P(),
      r = roadAt(p.p.x, p.p.z);
    if (r.i >= 0) J.li = r.i;
    if (r.i >= 0) {
      const q = road[r.i],
        s = p.v.x * q.tx + p.v.z * q.tz;
      if (Math.abs(s) > 3) J.ld = s > 0 ? 1 : -1;
    }
    if (J.end) {
      if (t > J.end) {
        stop();
        g.lumi.ex = null;
        return;
      }
    }
    // start: 3, 2, 1
    if (J.cd) {
      const k = Math.ceil(4 - e);
      if (e < 4) {
        hold(me);
        if (k < 4 && k !== J.ck) {
          J.ck = k;
          beep(520, 0.12);
          big(k);
        }
      } else if (J.ck !== 0) {
        J.ck = 0;
        beep(1040, 0.4);
        big('START');
      }
    }
    const bots = ai.filter((c) => c.bot);
    if (!J.end && e >= 4) {
      if (J.m == 'cur') prada(dt, e, p);
      if (J.m == 'hot' && J.solo) {
        const n = Math.min(3, 1 + Math.floor((e - 4) / 30));
        [ai[0], ai[1], ai[3]].slice(0, n).forEach((c) => {
          if (!c.bot) {
            cop(c);
            g.say('Another police car!', 2);
          }
        });
        let d = 1e9;
        for (const c of bots) d = Math.min(d, c.p.distanceTo(p.p));
        J.pot += dt * (6 + Math.min(24, Math.hypot(p.v.x, p.v.z) * 0.35)) * n;
        J.w = p.v.length() < 2.6 ? (J.w || 0) + dt : 0;
        /* stai pe loc prea mult sau mașina e distrusă: te găsesc oriunde */ J.c =
          (d < 9 && J.w) || J.w > 12 || (me.dmg >= 1 && J.w > 1) ? (J.c || 0) + dt : Math.max(0, (J.c || 0) - dt * 2);
        if (J.c > 3.5) {
          finish('BUSTED!', 0, 'You lost ' + lei(J.pot));
        } else if (e - 4 > J.T) finish('ESCAPED!', J.pot * 1.5, 'Loot: ' + lei(J.pot * 1.5));
      } else if (J.m == 'hot') {
        const cp = J.k === uid,
          G = inG().filter((q) => q.u !== J.k);
        if (cp) {
          const c = G.filter((q) => q.j.f > 0).length;
          if (G.length && c === G.length) finish('ALL CAUGHT!', 1500, '+$1,500');
          else if (e - 4 > J.T) finish('THEY ESCAPED', 0);
          else if (e > 8 && !G.length) finish('Everyone left', 0);
        } else {
          const c = byU(J.k);
          if (!c && e > 8) finish('The police left', 0);
          else if (c) {
            const d = c.p.distanceTo(p.p);
            J.c =
              (d < 9 && p.v.length() < 2.6) || (me.dmg >= 1 && d < 25)
                ? (J.c || 0) + dt
                : Math.max(0, (J.c || 0) - dt * 2);
            if (J.c > 3.5) {
              J.f = e;
              finish('BUSTED!', 0);
            } else if (e - 4 > J.T) finish('ESCAPED!', 1500, '+$1,500');
          }
        }
      }
      if (J.m == 'pol') {
        const c = J.fug,
          d = c.p.distanceTo(p.p);
        J.c = d < 10 && c.v.length() < 3 ? (J.c || 0) + dt : 0;
        c.tun.p = d > 140 ? 0.4 : d < 30 ? 0.85 : 0.65;
        if (c.dmg > 0.8 || c.up.y < 0.4 || J.c > 2.5) finish('CAUGHT!', 2000, '+$2,000');
        else if (e > J.T) finish('GOT AWAY', 0);
      }
      if (J.m == 'tur' || J.m == 'lin') {
        prog(me, J);
        if (J.solo)
          for (const c of J.bots) {
            prog(c, c.bot);
            const q = c.bot.pr - J.pr;
            c.tun.p = clamp((J.m == 'lin' ? 0.98 : 0.86) - q * 0.004, 0.6, 1.15);
            if (!c.bot.f && c.bot.pr >= J.L) {
              c.bot.f = e;
              c.bot.max = 18;
            }
          }
        const f = J.solo ? J.bots.map((c) => c.bot) : inG().map((q) => ({ pr: q.j.s, f: q.j.f, u: q.u }));
        J.s = Math.max(0, Math.round(J.pr));
        J.pl = 1 + f.filter((o) => (o.f ? 1 : o.pr > J.pr)).length;
        J.nn = f.length + 1;
        beam.visible = J.m == 'lin' || J.pr > J.L * 0.6;
        if (J.solo && J.bots.every((c) => c.bot.f && e > c.bot.f + 25))
          finish('PLACE ' + J.nn, 0, 'Everyone has finished');
        if (!J.end && !J.f && J.pr >= J.L) J.f = e;
        if (!J.end && J.f && e > J.f + (J.solo ? 0 : 0.5)) {
          const e = J.f,
            pl = 1 + f.filter((o) => o.f > 0 && (o.f < e || (o.f === e && o.u < uid))).length,
            w = J.nn < 2 ? 300 : [1500, 800, 400, 200][pl - 1] || 100;
          finish(
            'PLACE ' + pl,
            w * (J.m == 'lin' ? 0.6 : 1),
            (e - 4).toFixed(2).replace(',', '.') + ' s · +' + lei(w * (J.m == 'lin' ? 0.6 : 1)),
          );
        }
      }
      if (J.m == 'bom') {
        J.cool -= dt;
        let c;
        if (J.solo) {
          c = J.hc;
          if (J.cool < 0)
            for (const o of [me, ...J.bots])
              if (o !== c && o.dmg < 1 && o.p.distanceTo(c.p) < 4.9) {
                J.lastH = c;
                J.hc = o;
                J.cool = 1.3;
                beep(o === me ? 300 : 700, 0.1);
                if (o === me) g.say('YOU HAVE THE BOMB! Ram someone!', 3);
                break;
              }
          for (const o of J.bots) if (o.dmg > 0.8) o.repair();
        } else {
          for (const q of inG())
            if (q.j.b && (!J.b || q.j.b[0] > J.b[0])) {
              if (q.j.b[1] === uid && J.b?.[1] !== uid) {
                g.say('YOU HAVE THE BOMB! Ram someone!', 3);
                beep(300, 0.2);
              }
              if (J.b) J.cool = 1.3;
              J.b = q.j.b;
            }
          c = J.b && byU(J.b[1]);
          if (J.b?.[1] === uid && J.cool < 0)
            for (const q of inG())
              if (q.o.c.p.distanceTo(me.p) < 5.2) {
                J.b = [J.b[0] + 1, q.u];
                J.cool = 1.3;
                beep(700, 0.1);
                break;
              }
          if (e > 9 && !inG().length) finish('Everyone left', 0);
        }
        J.cur = c;
        const lf = J.T - e;
        J.bt = (J.bt || 0) - dt;
        if (J.bt < 0) {
          J.bt = clamp(lf * 0.045, 0.09, 1);
          beep(1500, 0.03, c === me ? 0.3 : 0.1);
          J.fl = 1;
        }
        if (lf <= 0 && !J.end) {
          if (c) boom(c);
          bomb.visible = false;
          if (c === me) finish('BOOM!', 0, 'It went off on you');
          else finish('ESCAPED!', 900, '+$900');
        }
      }
      if (J.m == 'dri') {
        const b = Math.abs(me.beta),
          v = me.v.length();
        if (b > 0.17 && v > 5 && me.ground > 2 && g.mode() == 'drive') {
          J.dt += dt;
          J.mul = Math.min(5, 1 + J.dt * 0.45);
          J.s += b * v * dt * 12 * J.mul;
          J.no = 0;
        } else {
          J.no = (J.no || 0) + dt;
          if (J.no > 0.7) {
            J.dt = 0;
            J.mul = 1;
          }
        }
        if (me.dmg > (J.d0 || 0) + 0.03) {
          J.dt = 0;
          J.mul = 1;
        }
        J.d0 = me.dmg;
        if (e > J.T) {
          const q = J.solo ? [] : inG(),
            b = Math.max(0, ...q.map((x) => x.j.s || 0)),
            w = J.solo || J.s >= b;
          let R = 0;
          try {
            R = +localStorage.getItem('drec') || 0;
            if (J.s > R) localStorage.setItem('drec', Math.round(J.s));
          } catch (x) {}
          const c = Math.min(2500, J.s * 0.15) + (q.length && w ? 800 : 0);
          finish(
            q.length ? (w ? 'YOU WIN!' : 'YOU LOSE') : J.s > R ? 'NEW RECORD!' : 'DONE',
            c,
            Math.round(J.s).toLocaleString('en-US') + ' points · +' + lei(c),
          );
        }
      }
      if (J.m == 'liv') {
        J.left -= dt;
        J.s = J.pot;
        if (me.dmg > J.cd0 + 0.004) {
          J.car -= Math.max(0.08, (me.dmg - J.cd0) * 1.2);
          J.cd0 = me.dmg;
          g.say('Cargo damaged!', 1.5);
        }
        if (me.dmg < J.cd0) J.cd0 = me.dmg;
        const x = beam.position,
          d = Math.hypot(x.x - p.p.x, x.z - p.p.z);
        J.d = d;
        if (J.car <= 0) finish('CARGO DESTROYED', 0, J.n + ' delivered · ' + lei(J.pot));
        else if (d < 9 && me.v.length() < 5 && g.mode() == 'drive') {
          const w = Math.round((250 + J.tm * 9 + Math.min(40, J.left) * 12) * Math.max(0.2, J.car) * (1 + J.n * 0.15));
          J.pot += w;
          pay(w);
          J.n++;
          const k = Math.max(0, J.left);
          beep(990, 0.12);
          g.say('Delivered! +' + lei(w), 3);
          next();
          J.left = J.tm + Math.min(12, k * 0.35);
        } else if (J.left <= 0) finish('TOO LATE', 0, J.n + ' delivered · ' + lei(J.pot));
      }
    }
    // girofaruri, sirenă, bombă deasupra mașinii
    let sv = 0,
      ex = null,
      bd = 1e9;
    for (const c of cars)
      if (c.bar?.visible) {
        const h = blink(c, t),
          d = c.p.distanceTo(g.cam.position);
        if (c !== me) sv = Math.max(sv, clamp(1 - d / 190, 0, 1) ** 2);
        else sv = Math.max(sv, 0.3);
        if (h && d < bd && d < 90) {
          bd = d;
          ex = [c, h];
        }
      }
    if (!J.solo && J.m == 'hot') {
      const c = byU(J.k);
      if (c && c !== me && !J.end) bar(c);
    }
    siren(J.end ? 0 : sv, t);
    g.lumi.ex = ex && [ex[0].rp, ex[1], 42 * Math.abs(Math.sin(t * 1.7 * Math.PI * 2))];
    if (J.m == 'bom' && !J.end && J.cur) {
      const c = J.cur;
      bomb.visible = true;
      bomb.position.set(c.rp.x, c.rp.y + (c.sport ? 1.35 : 1.8) + Math.sin(t * 4) * 0.06, c.rp.z);
      bomb.rotation.y = t * 2;
      J.fl = Math.max(0, (J.fl || 0) - dt * 6);
      bomb.f.scale.setScalar(0.5 + J.fl * 2.2);
      if (J.fl > 0.2) g.lumi.ex = [bomb.position, 0xff2a10, 120];
    }
    beam.material.uniforms.t.value = t;
    if ((J.ht = (J.ht || 0) - dt) < 0) {
      J.ht = 0.08;
      hud();
    }
  }
  // ---------- ecran
  let bt;
  const big = (x) => {
    const b = $('jb');
    b.textContent = x;
    b.className = '';
    b.offsetWidth;
    b.className = 'p';
    clearTimeout(bt);
    bt = setTimeout(() => (b.textContent = ''), 900);
  };
  const HE = $('joc'),
    row = (a, b, c) => {
      const h = `<small>${a}</small><b>${b}</b><span>${c || ''}</span>`;
      if (h !== HE.l) {
        HE.l = h;
        HE.innerHTML = h;
      }
    };
  function hud() {
    HE.hidden = !J;
    if (!J) return;
    const e = J.e,
      l = J.T ? J.T - e + (J.m == 'hot' ? 4 : 0) : 0;
    if (J.end) {
      row((!J.solo && JOC[J.m].p) || JOC[J.m].n, J.t, J.tx);
      return;
    }
    const w = J.c > 0.3 ? `<i class="r">Busted in ${(3.5 - J.c).toFixed(1).replace(',', '.')}</i>` : '';
    if (J.m == 'hot')
      J.solo
        ? row('Police chase', mmss(l), w || 'Loot: ' + lei(J.pot))
        : row(
            J.k === uid ? 'You are the police' : 'Escape from ' + esc(nmU(J.k)),
            mmss(Math.min(180, l)),
            J.k === uid ? '' : w,
          );
    else if (J.m == 'cur')
      row(
        J.et > clk
          ? J.ex + ' · x' + J.mul.toFixed(1).replace(',', '.')
          : 'Loot · x' + J.mul.toFixed(1).replace(',', '.'),
        lei(J.s),
        w ||
          (J.h0 ? 'Banking…' : `Hideout ${Math.round(J.d || 0)} m`) +
            (J.solo
              ? J.nv > 1
                ? ' · level ' + J.nv
                : ''
              : ' · ' +
                mmss(Math.min(360, l)) +
                ' · You ' +
                lei(J.bk) +
                inG()
                  .map((q) => ` · ${esc(q.o.nm || '')} ${lei(q.j.k2 || 0)}`)
                  .join('')),
      );
    else if (J.m == 'pol')
      row(
        'Stop the runaway',
        mmss(Math.min(180, l)),
        J.fug
          ? `${Math.round(J.fug.p.distanceTo(me.p))} m · damage ${Math.min(100, Math.round((J.fug.dmg / 0.8) * 100))}%`
          : '',
      );
    else if (J.m == 'tur' || J.m == 'lin')
      row(
        JOC[J.m].n,
        'Place ' + (J.pl || 1) + ' / ' + (J.nn || 1),
        e < 4 ? '' : mmss(e - 4) + ' · ' + Math.round(clamp(J.pr / J.L, 0, 1) * 100) + '%',
      );
    else if (J.m == 'bom')
      row(
        J.cur === me ? '<i class="r">YOU HAVE THE BOMB</i>' : 'Hot Potato',
        J.cur === me ? 'Ram someone!' : 'Run!',
        '',
      );
    else if (J.m == 'dri')
      row(
        'Drift Duel · ' + mmss(Math.min(60, l)),
        Math.round(J.s).toLocaleString('en-US'),
        (J.mul > 1.2 ? 'x' + J.mul.toFixed(1).replace(',', '.') : '') +
          (J.solo
            ? ''
            : inG()
                .map((q) => ` · ${esc(q.o.nm || '')} ${Math.round(q.j.s || 0)}`)
                .join('')),
      );
    else
      row(
        'Delivery ' + (J.n + 1),
        mmss(J.left),
        `${Math.round(J.d || 0)} m · cargo ${Math.max(0, Math.round(J.car * 100))}% · stop in the light${
          J.solo
            ? ''
            : inG()
                .map((q) => ` · ${esc(q.o.nm || '')} ${lei(q.j.s || 0)}`)
                .join('')
        }`,
      );
  }
  const esc = (s) => String(s).replace(/[<>&"]/g, '');
  const M = $('jm');
  let op = false;
  const shut = () => {
      op = false;
      M.hidden = true;
    },
    open = () => {
      if (!g.run()) return;
      op = true;
      M.hidden = false;
      draw();
    };
  function draw() {
    const n = live().length,
      o = ORD.filter((k) => !n || !JOC[k].solo);
    M.o = o;
    M.innerHTML = `<div><header><h2>Games</h2><strong>${lei(S.b)}</strong><button data-x>Close</button></header><p>${n ? 'Pick a game and ' + (n == 1 ? esc(live()[0].o.nm || 'your friend') : 'your friends') + ' will join automatically.' : 'Playing against the computer. When a friend joins, you play each other.'}</p><button class="hy${S.hy ? ' on' : ''}" data-h aria-pressed="${!!S.hy}"><b>Hypercar</b><span>1,000 km/h</span><em>${S.hy ? 'On' : 'Off'}</em></button>${J ? '<button class="s" data-q>Leave current game</button>' : ''}<ul>${o.map((k, i) => `<li><button data-j="${k}"><kbd>${i + 1}</kbd><span><b>${(n && JOC[k].p) || JOC[k].n}</b>${(n && JOC[k].ps) || JOC[k].s}</span></button></li>`).join('')}</ul><h3>Garage</h3><div class="ga">${Object.entries(
      GAR,
    )
      .map(([k, q]) => {
        const l = S[k],
          c = q.c[l];
        return `<div><b>${q.n}</b><em>${'●'.repeat(l) + '○'.repeat(3 - l)}</em>${c ? `<button data-g="${k}" ${S.b < c ? 'disabled' : ''}>${lei(c)}</button>` : '<span>Max</span>'}</div>`;
      })
      .join(
        '',
      )}<div><b>Neon</b><em class="ne">${NEO.map((c, i) => `<button data-n="${i}" aria-label="${i ? 'Neon ' + i : 'No neon'}" class="${S.ne == i ? 'on' : ''}" style="background:${c || '#333'}"></button>`).join('')}</em><span>$1,000 each</span></div></div></div>`;
  }
  M.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) {
      if (ev.target === M) shut();
      return;
    }
    const d = b.dataset;
    if ('x' in d) shut();
    else if ('h' in d) {
      S.hy = S.hy ? 0 : 1;
      save();
      tune();
      beep(S.hy ? 1500 : 500, 0.1);
      draw();
    } else if ('q' in d) {
      stop();
      shut();
    } else if (d.j) start(d.j);
    else if (d.g) {
      const c = GAR[d.g].c[S[d.g]];
      if (c && S.b >= c) {
        S.b -= c;
        S[d.g]++;
        nz = 1;
        save();
        tune();
        beep(1200, 0.08);
      }
      draw();
    } else if (d.n != null) {
      const i = +d.n;
      if (!S.neo.includes(i)) {
        if (S.b < 1000) {
          g.say('You need $1,000', 2);
          return;
        }
        S.b -= 1000;
        S.neo.push(i);
      }
      S.ne = i;
      save();
      draw();
    }
  };
  addEventListener('keydown', (e) => {
    if (e.repeat || e.target.tagName == 'INPUT') return;
    if (e.code == 'KeyJ') op ? shut() : open();
    else if (op && e.code == 'Escape') shut();
    else if (op && /^Digit[1-9]$/.test(e.code)) {
      const k = M.o[+e.code[5] - 1];
      if (k) start(k);
    }
  });
  $('jo').onclick = () => (op ? shut() : open());
  // ---------- rețea: fiecare trimite jocul în care e; cine nu joacă intră singur când altcineva pornește
  const net = () =>
    J
      ? {
          u: uid,
          ne: S.ne,
          w: g.run() ? 1 : 0,
          rd: rs ? [rs, rk] : 0,
          g: J.g,
          h: J.h,
          m: J.m,
          e: +J.e.toFixed(2),
          r: J.r,
          f: +J.f.toFixed(2),
          s: Math.round(J.s),
          b: J.b,
          k: J.k || '',
          c: J.cu,
          k2: J.bk || 0,
        }
      : {
          u: uid,
          ne: S.ne,
          w: g.run() ? 1 : 0,
          rd: rs ? [rs, rk] : 0,
          g: FR.g || '',
          e: -1,
          f: FR.f || 0,
          s: FR.s || 0,
        };
  const S9 = (s, n = 40) => typeof s == 'string' && s.length <= n && /^[\w-]*$/.test(s);
  function read(id, o, j) {
    if (!j || typeof j != 'object' || !S9(j.u) || !j.u || !S9(j.g) || !Number.isFinite(j.e)) return;
    let q = peers.get(id);
    if (!q) peers.set(id, (q = {}));
    q.o = o;
    q.u = j.u;
    {
      const n = o.buf[o.buf.length - 1]?.t;
      if (n !== q.lt) {
        q.lt = n;
        q.at = performance.now();
      }
    }
    neon(o.c, NEO[j.ne] !== undefined ? j.ne | 0 : 0);
    if (Array.isArray(j.rd) && Number.isFinite(j.rd[0]) && Number.isFinite(j.rd[1])) {
      if (q.rs != null && j.rd[0] > q.rs && j.rd[1] > 120 && !J)
        g.say(
          esc(o.nm || 'Your friend') + ' at the speed camera: ' + clamp(Math.round(j.rd[1]), 0, 12000) + ' km/h',
          2.6,
        );
      q.rs = j.rd[0];
    } else if (j.rd === 0) q.rs = 0;
    q.j = {
      w: j.w === 1,
      m: j.e >= 0 && typeof j.m == 'string' ? j.m : '',
      g: j.g,
      e: j.e,
      f: Number.isFinite(j.f) ? j.f : 0,
      s: Number.isFinite(j.s) ? clamp(j.s, 0, 1e7) : 0,
      b: Array.isArray(j.b) && Number.isFinite(j.b[0]) && S9(j.b[1]) ? [j.b[0], j.b[1]] : null,
      k2: Number.isFinite(j.k2) ? clamp(j.k2, 0, 1e7) : 0,
      c:
        Array.isArray(j.c) && Number.isFinite(j.c[0]) && S9(j.c[1]) && Number.isFinite(j.c[2])
          ? [j.c[0], j.c[1], clamp(j.c[2], 0, 1e5)]
          : null,
    };
    if (
      j.g &&
      j.h === j.u &&
      j.g !== last &&
      j.e >= 0 &&
      j.e < 3.6 &&
      Object.hasOwn(JOC, j.m) &&
      !JOC[j.m].solo &&
      g.run() &&
      S9(j.k) &&
      (!J || J.solo || J.end || !inG().length)
    )
      start(j.m, { g: j.g, h: j.h, e: j.e, r: Number.isFinite(j.r) ? Math.abs(j.r | 0) % 1000 : 0, k: j.k });
  }
  return {
    racheta() {
      sup = sup ? 0 : 1;
      tune();
      beep(sup ? 1900 : 420, 0.18, 0.5);
      g.say(sup ? 'ROCKET CAR: 10,000 km/h' : 'Rocket car off', 2.6);
    },
    upd,
    net,
    read,
    tr: trimite,
    ta(o, a, t) {
      o.ta = okA(a) ? { a, t, la: performance.now() } : null;
    },
    drive,
    start,
    stop,
    open,
    out(id) {
      const q = peers.get(id);
      if (q) {
        peers.delete(id);
      }
    },
    players() {
      al();
      if (!g.run()) rol = 0;
      if (J?.solo) {
        if (J.m == 'cur' && J.s > 1) pay(J.s);
        stop();
      }
    },
    castig,
    get bani() {
      return clk < ct ? cg : lei(S.b);
    },
    RD,
    get auto() {
      return J?.m == 'cur' && !J.end;
    },
    get on() {
      return !!J;
    },
    get J() {
      return J;
    },
    S,
    // R în timpul unui joc: pe platou repară pe loc; altfel e reparația obișnuită, cu un preț
    fix() {
      if (!J || J.end) return false;
      if (J.m == 'cur' && J.s > 1 && J.e >= 4) {
        J.s *= 0.7;
        J.mul = 1;
        J.d0 = 0;
        g.say('Repaired. You lost 30% of your loot.', 2);
      }
      if (J.e < 4) return true;
      if (J.m == 'hot' && J.solo) {
        J.pot *= 0.7;
        g.say('Repaired. You lost 30% of your loot.', 2);
      }
      if (J.m == 'liv') J.car -= 0.25;
      if (J.m == 'bom' || J.m == 'dri') {
        aici();
        return true;
      }
      return false;
    },
    dots() {
      const o = [];
      if (!J || J.end) return o;
      for (const c of ai)
        if (c.bot || (c.net && c.bar?.visible && cars.includes(c)))
          o.push([c.p, c.bar?.visible ? '#2a5cff' : J.fug === c || J.cur === c ? '#ff3b1f' : '#ffb03a']);
      if (beam.visible) o.push([beam.position, J.m == 'liv' ? '#2bff7a' : J.m == 'cur' ? ALB : '#ff5a2a']);
      if (J.cur && J.cur !== me) o.push([J.cur.p, '#ff3b1f']);
      return o;
    },
  };
}
