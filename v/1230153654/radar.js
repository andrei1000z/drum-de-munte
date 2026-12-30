// Radare: stâlp cu cameră și afișaj la marginea drumului. Măsoară viteza la trecere, face poză, ține minte recordul.
import * as T from 'three';
import { road, RN, heightAt } from './terrain.js';
export function makeRadare(scene, hash) {
  let R = [0, 0, 0];
  try {
    const q = JSON.parse(localStorage.getItem('radar') || '[]');
    R = R.map((v, i) => (Number.isFinite(q[i]) ? q[i] : 0));
  } catch (e) {}
  // pe inel: cele mai drepte două locuri fără parapet; al treilea pe drumul rapid, după 1,8 km
  const dr = [];
  for (let i = 40; i < RN - 40; i += 4) {
    if (road[i].rail[0] || road[i].rail[1]) continue;
    let s = 0;
    for (let k = -32; k < 32; k += 4) {
      const a = road[i + k],
        b = road[i + k + 4];
      s += Math.abs(a.tx * b.tz - a.tz * b.tx);
    }
    dr.push([s, i]);
  }
  dr.sort((a, b) => a[0] - b[0]);
  const A = dr[0]?.[1] ?? 200,
    B = (dr.find((q) => Math.abs(q[1] - A) > RN / 4 && Math.abs(q[1] - A) < (RN * 3) / 4) || dr[1] || [0, 700])[1],
    L = [];
  const st = new T.MeshStandardMaterial({ color: 0x5a6168, roughness: 0.5, metalness: 0.6 }),
    cu = new T.MeshStandardMaterial({ color: 0xd8dcdf, roughness: 0.5 }),
    gl = new T.MeshStandardMaterial({ color: 0x050608, roughness: 0.08 });
  const M = (g, m, x, y, z, G) => {
    const q = new T.Mesh(g, m);
    q.position.set(x, y, z);
    q.castShadow = true;
    G.add(q);
    return q;
  };
  [A, B, RN + 720].forEach((i, n) => {
    const r = road[i],
      l = n == 2 ? 10.4 : 6.3,
      x = r.x - r.tz * l,
      z = r.z + r.tx * l,
      G = new T.Group();
    G.position.set(x, heightAt(x, z), z);
    G.rotation.y = Math.atan2(-r.tx, -r.tz);
    M(new T.CylinderGeometry(0.07, 0.09, 2.84, 10), st, 0, 1.42, 0, G);
    M(new T.BoxGeometry(1.5, 0.8, 0.12), st, 0, 3.2, 0, G);
    M(new T.BoxGeometry(0.34, 0.42, 0.3), cu, 0, 2.35, 0.06, G);
    M(new T.CylinderGeometry(0.09, 0.09, 0.06, 16).rotateX(Math.PI / 2), gl, 0, 2.4, 0.23, G);
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 200;
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    const q = (k) => {
      const s = new T.Mesh(
        new T.PlaneGeometry(1.4, 0.72),
        new T.MeshBasicMaterial({ map: t, color: new T.Color(1.5, 1.5, 1.5) }),
      );
      s.position.set(0, 3.2, 0.065 * k);
      if (k < 0) s.rotation.y = Math.PI;
      G.add(s);
    };
    q(1);
    q(-1);
    const o = {
      i,
      x,
      z,
      y: G.position.y,
      n,
      p: null,
      w: 0,
      draw(v, rec) {
        const k = c.getContext('2d');
        k.setTransform(2, 0, 0, 2, 0, 0);
        k.fillStyle = '#07090b';
        k.fillRect(0, 0, 192, 100);
        k.textAlign = 'center';
        k.textBaseline = 'middle';
        k.fillStyle = v ? (rec ? '#5dff8a' : '#ffb03a') : '#ff8f2e';
        k.font = '700 ' + (v ? 70 : 50) + 'px "Barlow Condensed","Arial Narrow",sans-serif';
        k.fillText(v ? v : 'RADAR', 96, v ? 37 : 36);
        k.font = '700 30px "Barlow Condensed","Arial Narrow",sans-serif';
        k.fillStyle = '#c9d4da';
        k.fillText(v ? 'km/h' : R[n] ? 'record ' + R[n] : 'km/h', 96, 83);
        t.needsUpdate = true;
      },
    };
    o.draw(0);
    scene.add(G);
    G.updateMatrixWorld(true);
    hash.add({ x, z, y: o.y, r: 0.12, s: 0.9 });
    L.push(o);
  });
  document.fonts?.ready.then(() => L.forEach((o) => o.draw(0)));
  // cb(viteza, record nou, radarul)
  return {
    L,
    R,
    upd(dt, i, v, cb) {
      for (const o of L) {
        if (o.w > 0 && (o.w -= dt) <= 0) o.draw(0);
        const loop = o.i < RN,
          ok = i >= 0 && i < RN === loop,
          d = ok ? (loop ? ((((i - o.i) % RN) + RN * 1.5) % RN) - RN / 2 : i - o.i) : null;
        if (ok && o.p != null && Math.abs(o.p) < 30 && Math.abs(d) < 30 && o.p * d <= 0 && o.p !== d && !(o.cd > 0)) {
          const k = Math.round(v * 3.6);
          if (k > 40) {
            const rec = k > R[o.n];
            if (rec) {
              R[o.n] = k;
              try {
                localStorage.setItem('radar', JSON.stringify(R));
              } catch (e) {}
            }
            o.draw(k, rec);
            o.w = 6;
            o.cd = 4;
            cb(k, rec, o);
          }
        }
        o.cd = (o.cd || 0) - dt;
        o.p = d;
      }
    },
  };
}
