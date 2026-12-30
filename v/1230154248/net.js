// Multiplayer: fiecare jucător simulează mașina lui și îi trimite starea; ceilalți o interpolează
import * as T from 'three';
import { COM } from './car.js';
import { Sinc, pune } from './sinc.js';
import { heightAt, roadAt, lerp, clamp } from './terrain.js';
const R = (v, k = 1000) => Math.round(v * k) / k,
  nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite),
  V = (...a) => new T.Vector3(...a),
  MD = ['walk', 'enter', 'in', 'drive', 'exit'];
export async function startNet(g) {
  // g: puntea spre joc
  const room = await self.claude?.use?.('room');
  if (!room) {
    g.status(null);
    return;
  }
  const others = new Map();
  let seq = 0,
    hits = [],
    trees = [],
    fixes = 0,
    last = 0;
  // loviturile mele, în coordonatele mașinii
  const me = g.me,
    PR = Object.getPrototypeOf(me),
    crash = PR.crash;
  me.crash = function (pt, n, sp, soft = 1) {
    if (sp >= 2.6) {
      const q = this.q.clone().conjugate(),
        l = pt.clone().sub(this.p).applyQuaternion(q),
        d = n.clone().applyQuaternion(q);
      hits.push([++seq, R(l.x), R(l.y), R(l.z), R(d.x), R(d.y), R(d.z), R(sp, 10), soft]);
      if (hits.length > 10) hits.shift();
    }
    return crash.call(this, pt, n, sp, soft);
  };
  const imp = PR.imprint;
  me.imprint = function (lx, cz, sg, w) {
    const L = hits[hits.length - 1],
      h = [++seq, R(lx), R(cz), sg, R(w), 0, 0, 0, -1];
    if (L && L[8] === -1 && L[3] === sg && Math.abs(L[1] - lx) < 0.36) hits[hits.length - 1] = h;
    else {
      hits.push(h);
      if (hits.length > 10) hits.shift();
    }
    return imp.call(this, lx, cz, sg, w);
  };
  const rep = PR.repair;
  me.repair = function () {
    fixes++;
    hits = [];
    return rep.call(this);
  };
  g.onTree = (t) => {
    trees.push([R(t.x, 100), R(t.z, 100)]);
    if (trees.length > 12) trees.shift();
  };
  let bum = null,
    bn = (Math.random() * 1e6) | 0;
  g.fx.bum = (M, N, n, v) => {
    if (M === me && [...others.values()].some((o) => o.c === N))
      bum = { t: performance.now(), d: [++bn, R(n.x), R(n.z), R(v, 10)] };
  };
  const tag = (t) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const x = c.getContext('2d');
    x.font = '700 38px "Barlow Condensed",sans-serif';
    x.textAlign = 'center';
    x.lineWidth = 7;
    x.strokeStyle = '#000a';
    x.strokeText(t, 128, 44);
    x.fillStyle = '#fff';
    x.fillText(t, 128, 44);
    const m = new T.Sprite(
      new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, fog: false, transparent: true }),
    );
    m.renderOrder = 9;
    return m;
  };
  function add(p) {
    const c = g.mkCar('#e9ebec');
    c.net = true;
    c.crash = () => {};
    c.g.visible = false;
    const o = {
      c,
      buf: [],
      S: new Sinc(),
      ex: 0,
      ez: 0,
      seen: 0,
      trees: new Set(),
      f: null,
      off: null,
      man: null,
      sit: 0,
      mp: V(),
      my: 0,
      v: 0,
      nf: c.HF,
      nr: c.HR,
    };
    others.set(p.peer, o);
    g.person().then((m) => {
      if (others.get(p.peer) !== o) {
        g.scene.remove(m.root);
        return;
      }
      o.man = m;
      m.root.visible = false;
    });
    return o;
  }
  function drop(id) {
    const o = others.get(id);
    if (!o) return;
    others.delete(id);
    g.joc?.out(id);
    g.horn(id, 0, 0);
    g.scene.remove(o.c.g);
    if (o.man) g.scene.remove(o.man.root);
    if (o.tag) g.scene.remove(o.tag);
    g.cars.splice(g.cars.indexOf(o.c) >>> 0, 1);
  }
  // mișcarea: vine des și e tratată separat de restul
  function move(o, s, lat) {
    if (!nums(s.c, 16) || !nums(s.p, 7) || !Number.isFinite(s.t)) return;
    const now = performance.now(),
      L = o.buf[o.buf.length - 1];
    if (L && s.t <= L.t && s.t > L.t - 4000) return;
    if (L && s.t <= L.t) {
      o.buf.length = 0;
      o.S.clear();
      o.off = null;
    }
    // off = cât arată ceasul meu în plus față de al lui, cu tot cu drumul pachetului; lat = drumul, măsurat dus-întors
    const d = now - s.t;
    o.off = o.off == null || Math.abs(d - o.off) > 3000 ? d : Math.min(d, o.off + 0.02);
    if (Number.isFinite(lat)) o.lat = o.lat == null ? lat : o.lat + (lat - o.lat) * 0.1;
    o.buf.push({ t: s.t, c: s.c, p: s.p, m: MD[s.m] || 'walk' });
    if (o.buf.length > 8) o.buf.shift();
    o.S.push({ t: s.t, p: s.c.slice(0, 3), q: s.c.slice(3, 7), v: s.c.slice(7, 10), w: s.c.slice(10, 13) });
    if (Number.isFinite(s.dm)) o.c.dmg = clamp(s.dm, 0, 1);
    o.c.flash = s.fl === 1 ? 1 : 0;
    if (nums(s.e, 3)) o.c.mm = { rpm: clamp(s.e[0] * 10, 700, 9000), load: clamp(s.e[1], 0, 1), g: s.e[2] };
    o.hn = s.hn === 1 ? 1 : 0;
    o.sl = nums(s.sl, 4) ? s.sl.map((x) => clamp(x, 0, 40)) : null;
    o.om = nums(s.om, 4) ? s.om.map((x) => clamp(x, -8000, 8000)) : null;
    if (nums(s.b, 4) && s.b[0] !== o.bs) {
      o.bs = s.b[0];
      o.bz = { t: now + 130, d: s.b };
    }
    if (s.a !== undefined) g.joc?.ta(o, s.a, s.t);
    if (Array.isArray(s.lf)) g.life?.primeste(s.lf, o);
  }
  function read(p) {
    const s = p.presence;
    if (!s || !nums(s.c, 16) || !nums(s.p, 7) || !Number.isFinite(s.t)) return;
    let o = others.get(p.peer) || (others.size < 5 ? add(p) : null);
    if (!o) return;
    if (!o.live) {
      o.live = 1;
      o.c.g.visible = true;
      g.cars.push(o.c);
    }
    const now = performance.now();
    move(o, s, p.lat);
    if (typeof s.col == 'string' && /^#[0-9a-f]{6}$/i.test(s.col) && s.col !== o.col) {
      o.col = s.col;
      o.c.setColor(s.col);
    }
    const nm = String(s.nm || 'Player').slice(0, 12);
    if (nm !== o.nm) {
      o.nm = nm;
      if (o.tag) g.scene.remove(o.tag);
      o.tag = tag(nm);
      g.scene.add(o.tag);
      o.c.setPlate?.(nm);
    }
    if (Number.isFinite(s.f) && s.f !== o.f) {
      if (o.f != null) {
        o.c.repair();
        o.nf = o.c.HF;
        o.nr = o.c.HR;
      }
      o.f = s.f;
    }
    if (Array.isArray(s.h))
      for (const h of s.h.slice(0, 10))
        if (nums(h, 9) && h[0] > o.seen) {
          o.seen = h[0];
          const c = o.c;
          if (h[8] === -1) {
            const sg = h[3] > 0 ? 1 : -1,
              L = sg > 0 ? c.HF : c.HR,
              cz = clamp(h[2], L - 0.92, L);
            if (sg > 0) o.nf = Math.min(o.nf, cz);
            else o.nr = Math.min(o.nr, cz);
            imp.call(c, clamp(h[1], -c.HW, c.HW), cz, sg, clamp(h[4], 0, 0.95));
            if (now - (o.snd || 0) > 500 && c.p.distanceTo(me.p) > 6) {
              o.snd = now;
              g.fx.crash(c.p.clone().addScaledVector(c.fw, sg * 2), c.fw.clone().multiplyScalar(-sg), 8, true);
            }
            continue;
          }
          const n = V(h[4], h[5], h[6]);
          if (n.lengthSq() < 0.1) continue;
          crash.call(
            c,
            V(clamp(h[1], -3, 3), clamp(h[2], -2, 2), clamp(h[3], -3, 3))
              .applyQuaternion(c.q)
              .add(c.p),
            n.normalize().applyQuaternion(c.q),
            Math.min(h[7], 60),
            clamp(h[8], 0, 1.5),
          );
        }
    g.joc?.read(p.peer, o, s.jc);
    if (nums(s.tu, 2) && s.tu[0] !== o.tu) {
      if (o.tu != null && s.tu[0] > o.tu && s.tu[1] > 10 && s.tu[1] < 3600) g.tur?.(o.nm, s.tu[1]);
      o.tu = s.tu[0];
    }
    if (Array.isArray(s.tr))
      for (const t of s.tr.slice(0, 12))
        if (nums(t, 2) && !o.trees.has(t + '')) {
          o.trees.add(t + '');
          g.fell(t[0], t[1], o.c);
        }
  }
  let cnt = 0;
  const count = () => {
    const n = [...others.values()].filter((o) => o.live).length;
    if (n !== cnt) {
      g.players(n, n > cnt);
      cnt = n;
    }
    g.status(n);
  };
  room.onPeers(
    (ch) => {
      for (const p of ch.left) drop(p.peer);
      for (const p of ch.peers) if (!p.sameTab && p.kind === 'viewer') read(p);
      const ids = ch.peers
        .filter((p) => p.kind === 'viewer' && (p.sameTab || p.presence?.t))
        .sort((a, b) => (a.peer < b.peer ? -1 : 1));
      g.slot(
        ids.findIndex((p) => p.sameTab),
        ids.length,
      );
      count();
    },
    () => {
      for (const k of [...others.keys()]) drop(k);
      count();
      g.status(null);
    },
  );
  room.onFast?.((e, f, lat) => {
    const o = others.get(e.peer);
    if (o?.live) move(o, f, lat);
  });
  let ls = 0,
    hv = 0,
    nf = 0;
  let lt;
  room.onConnection?.(
    (ok) => {
      clearTimeout(lt);
      if (ok) g.status(cnt);
      else lt = setTimeout(() => g.lost(), 2500);
    },
    () => {},
  );
  const qa = new T.Quaternion(),
    qb = new T.Quaternion();
  g.net = {
    update(dt) {
      const now = performance.now();
      if (now - last > (room.fast ? 14 : 33)) {
        last = now;
        nf++;
        const c = me,
          m = g.state();
        const f = {
          t: R(now, 1),
          c: [
            R(c.p.x),
            R(c.p.y),
            R(c.p.z),
            R(c.q.x, 1e4),
            R(c.q.y, 1e4),
            R(c.q.z, 1e4),
            R(c.q.w, 1e4),
            R(c.v.x, 100),
            R(c.v.y, 100),
            R(c.v.z, 100),
            R(c.w.x, 100),
            R(c.w.y, 100),
            R(c.w.z, 100),
            R(c.steer),
            R(c.brk, 100),
            R(c.thr, 100),
          ],
          p: [R(m.x), R(m.y), R(m.z), R(m.yaw), R(m.v, 100), R(m.sit), R(c.door)],
          m: MD.indexOf(m.mode),
          dm: R(me.dmg, 100),
          e: [Math.round(me.m.rpm / 10), R(me.m.load, 10), me.m.g],
          fl: me.flash ? 1 : 0,
          hn: me.horn ? 1 : 0,
          sl: me.wh.map((k) => (k.on && !k.off && m.sit > 0.5 ? R(clamp(k.slip, 0, 40), 10) : 0)),
          om: me.wh.map((k) => R(clamp(k.om, -8000, 8000), 1)),
        };
        if (nf % 2 == 0) {
          const a = g.joc?.tr();
          f.a = a || 0;
        }
        if (cnt && nf % 7 == 0) {
          const l = g.life?.trimite(
            [...others.values()].filter((o) => o.live).map((o) => (o.sit > 0.5 ? o.c.p : o.mp)),
          );
          if (l?.length) f.lf = l;
        }
        // restul (lovituri, culoare, joc) nu trebuie la fiecare cadru; o lovitură pleacă însă pe loc
        const h = hits.length ? hits[hits.length - 1][0] : 0,
          rar = !room.fast || now - ls > 100 || h !== hv;
        if (rar) {
          ls = now;
          hv = h;
          const { lf, a, ...z } = f;
          room
            .presence({ ...z, h: hits, tr: trees, f: fixes, col: m.col, nm: m.name, tu: m.tu, jc: g.joc?.net() })
            .catch(() => {});
        }
        if (bum && now - bum.t < 500) f.b = bum.d;
        if (room.fast) room.fast(f);
      }
      // l-am lovit la el pe ecran, dar la mine nu s-a văzut: primesc și eu lovitura
      for (const o of others.values())
        if (o.bz && now > o.bz.t) {
          const z = o.bz;
          o.bz = null;
          if (now - (o.c.tc || -1e9) > 450 && g.state().sit > 0.5) {
            const n = V(z.d[1], 0, z.d[2]).normalize(),
              k = clamp(z.d[3], 0, 6000);
            me.v.addScaledVector(n, -k * 0.55);
            o.c.tc = now;
            me.cool = -1;
            me.crash(me.p.clone().addScaledVector(n, 2), n.clone().negate(), Math.min(60, k * 0.6));
          }
        }

      for (const o of others.values()) {
        if (!o.live) continue;
        const B = o.buf,
          a = B[B.length - 1],
          c = o.c,
          A = a.c,
          P = a.p,
          Z = B[B.length - 2],
          tt = now - o.off + (o.lat ?? 8),
          S = o.S;
        pune(c, S, tt, dt, o.lat ?? 8);
        const ks = Math.min(1, dt * 30);
        c.steer += (clamp(A[13], -1, 1) - c.steer) * ks;
        c.brk = A[14];
        c.thr = A[15];
        c.up.set(0, 1, 0).applyQuaternion(c.q);
        c.fw.set(0, 0, 1).applyQuaternion(c.q);
        c.rt.set(1, 0, 0).applyQuaternion(c.q);
        c.sp = c.v.dot(c.fw);
        c.slip = 0;
        for (let wi = 0; wi < 4; wi++) {
          const w = c.wh[wi];
          const h = V(w.x, 0.1 + c.WR - COM, w.z)
              .applyQuaternion(c.q)
              .add(c.p),
            y = heightAt(h.x, h.z);
          w.len = clamp((h.y - y) / Math.max(0.3, c.up.y) - c.WR, -0.06, 0.22);
          w.on = h.y - y - c.WR < 0.24;
          w.sp = o.om ? o.om[wi] : c.sp / c.WR;
          w.gx = h.x;
          w.gy = y;
          w.gz = h.z;
          w.rl = Math.max(0, roadAt(h.x, h.z).l);
          const s = c.velAt(h.sub(c.p), V()).dot(V(1, 0, 0).applyQuaternion(c.q));
          w.slip = o.sl ? o.sl[wi] : Math.abs(s) - 1.8;
          c.slip = Math.max(c.slip, w.slip);
        }
        {
          const k = Math.min(1, dt * 2);
          c.hf += (o.nf - c.hf) * k;
          c.hr += (o.nr - c.hr) * k;
        }
        const dr = lerp(c.door, P[6], Math.min(1, dt * 22));
        if (Math.abs(dr - c.door) > 0.002) c.setDoor(clamp(dr, 0, 1));
        // pe jos: la fel, dus până în clipa de acum după direcția în care merge
        const ag = clamp((tt - a.t) / 1000, 0, 0.25),
          sv = P[5] < 0.5 && a.m == 'walk' ? P[4] : 0,
          X = P[0] + Math.sin(P[3]) * sv * ag,
          Y = P[1],
          W = P[2] + Math.cos(P[3]) * sv * ag,
          far = Math.hypot(X - o.mp.x, W - o.mp.z) > 5 || Math.abs(Y - o.mp.y) > 5,
          k = far ? 1 : 1 - Math.exp(-dt * 18);
        if (far) o.mp.set(X, Y, W);
        else {
          if (sv > 0) {
            o.mp.x += Math.sin(P[3]) * sv * dt;
            o.mp.z += Math.cos(P[3]) * sv * dt;
          }
          o.mp.x += (X - o.mp.x) * k;
          o.mp.y += (Y - o.mp.y) * k;
          o.mp.z += (W - o.mp.z) * k;
        }
        const dy = ((((P[3] - o.my + Math.PI) % 6.28318) + 6.28318) % 6.28318) - Math.PI;
        o.my += dy * Math.min(1, dt * 20);
        o.sit += (clamp(P[5], 0, 1) - o.sit) * Math.min(1, dt * 20);
        if (P[5] === 1 && o.sit > 0.995) o.sit = 1;
        if (!P[5] && o.sit < 0.005) o.sit = 0;
        o.v = clamp(P[4], 0, 8);
      }
    },
    stat: () =>
      [...others.values()]
        .filter((o) => o.live)
        .map((o) => ({
          lat: +(o.lat ?? 0).toFixed(1),
          off: o.off,
          varsta: +(performance.now() - o.off + (o.lat ?? 8) - (o.buf.at(-1)?.t || 0)).toFixed(1),
          sar: +o.S.sar.toFixed(3),
        })),
    others: () =>
      [...others.values()]
        .filter((o) => o.live)
        .map((o) => ({ p: o.sit > 0.5 ? o.c.p : o.mp, col: o.col || '#fff', nm: o.nm, hn: o.hn })),
    pose(dt, cam) {
      for (const [id, o] of others) {
        if (!o.live) continue;
        g.horn(id, o.hn, clamp(1.1 - o.c.p.distanceTo(cam.position) / 120, 0, 1));
        if (o.man) {
          o.man.root.visible = true;
          g.pose(o.man, o.c, o.mp, o.my, o.sit, o.v, dt);
        }
        if (o.tag) {
          const p = o.sit > 0.5 ? o.c.p : o.mp,
            d = cam.position.distanceTo(p);
          o.tag.position.set(p.x, p.y + (o.sit > 0.5 ? 1.7 : 2.15), p.z);
          const s = clamp(d * 0.075, 0.5, 14);
          o.tag.scale.set(s * 2, s * 0.5, 1);
          o.tag.visible = d > 3;
        }
      }
    },
  };
}
