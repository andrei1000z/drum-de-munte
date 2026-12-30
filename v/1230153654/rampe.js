// Movile de pământ pe marginea drumului și rampe pe drumul rapid. Înălțimea lor intră direct în heightAt, deci roțile le simt ca pe orice teren.
import * as T from 'three';
import { road, RN, ramp, heightAt, gridH, roadAt } from './terrain.js';
export function makeRampe(scene, hash, tx) {
  const L = [],
    liber = (x, z, r) => {
      let ok = true;
      hash.near(x, z, (o) => {
        if (o.r > 0 && Math.hypot(o.x - x, o.z - z) < r + o.r) ok = false;
      });
      return ok;
    };
  // locul: marginea fără parapet, teren aproape drept și nimic de lovit la aterizare
  const pe = (i, s) => {
    const l = s * 8.6,
      r = road[i],
      d = s,
      x = r.x - r.tz * l,
      z = r.z + r.tx * l,
      ux = r.tx * d,
      uz = r.tz * d;
    let h0 = gridH(x, z),
      sc = 0;
    for (let u = -26; u <= 52; u += 3) {
      const k = (((i + Math.round((u * d) / 2.5)) % RN) + RN) % RN;
      if (road[k].rail[s > 0 ? 1 : 0]) return null;
      const a = x + ux * u,
        b = z + uz * u,
        h = gridH(a, b),
        q = roadAt(a, b);
      if (q.i < 0 || q.l < 5.2) return null;
      if (!liber(a, b, u < 0 ? 1.9 : 2.3)) return null;
      const e = Math.abs(h - h0 - (road[k].h - r.h));
      if (e > 1.1) return null;
      sc += e;
      for (const w of [-2.4, 2.4]) if (Math.abs(gridH(a - uz * w, b + ux * w) - h) > 0.8) return null;
    }
    return { x, z, a: Math.atan2(ux, uz), L: 9.5, B: 5, H: 1.25, w: 2.1, i, sc };
  };
  const C = [];
  for (let i = 30; i < RN - 30; i += 2)
    for (const s of [1, -1]) {
      const q = pe(i, s);
      if (q) C.push(q);
    }
  C.sort((a, b) => a.sc - b.sc);
  for (const q of C) {
    if (L.length >= 9) break;
    if (L.every((o) => Math.abs(((((o.i - q.i) % RN) + RN * 1.5) % RN) - RN / 2) > 70)) L.push(q);
  }
  // drumul rapid, după finalul liniuței
  for (let k = 0; k < 5; k++) {
    const i = RN + 1000 + k * 165,
      s = k % 2 ? -1 : 1,
      r = road[i],
      l = s * 5.7;
    L.push({
      x: r.x - r.tz * l,
      z: r.z + r.tx * l,
      a: Math.atan2(r.tx * s, r.tz * s),
      L: 12,
      B: 6,
      H: 0.95,
      w: 1.75,
      i,
      hw: 1,
    });
  }
  const dirt = new T.MeshStandardMaterial({ map: tx.forest, color: 0xe0b487, roughness: 1 }),
    sag = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#4a5056';
      x.fillRect(0, 0, 128, 128);
      x.strokeStyle = '#ffab2e';
      x.lineWidth = 24;
      x.lineJoin = 'miter';
      x.beginPath();
      x.moveTo(8, 104);
      x.lineTo(64, 44);
      x.lineTo(120, 104);
      x.stroke();
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    },
    fier = new T.MeshStandardMaterial({ map: sag(), roughness: 0.6, metalness: 0.2 }),
    em = new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.5, 0.25) });
  for (const q of L) {
    ramp(q);
    const n = 26,
      m = 8,
      p = [],
      uv = [],
      ix = [],
      W = q.w + 1.3,
      s = Math.sin(q.a),
      c = Math.cos(q.a),
      lip = [];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= m; i++) {
        const u = -q.L - 0.4 + ((q.L + q.B + 0.8) * j) / n,
          w = -W - 0.2 + ((2 * W + 0.4) * i) / m,
          x = q.x + s * u + c * w,
          z = q.z + c * u - s * w,
          e = j == 0 || j == n || i == 0 || i == m;
        p.push(x, heightAt(x, z) + (e ? -0.12 : 0.025), z);
        q.hw ? uv.push(i / m, (((j / n) * (q.L + q.B)) / (2 * W)) * 1.15) : uv.push(x * 0.35, z * 0.35);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const a = j * (m + 1) + i;
        ix.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    if (g.attributes.normal.getY(m + 2) < 0) {
      for (let k = 0; k < ix.length; k += 3) {
        const t = ix[k];
        ix[k] = ix[k + 1];
        ix[k + 1] = t;
      }
      g.setIndex(ix);
      g.computeVertexNormals();
    }
    const M = new T.Mesh(g, q.hw ? fier : dirt);
    M.castShadow = M.receiveShadow = true;
    scene.add(M);
    // buza luminată, ca s-o vezi noaptea de departe
    for (const w of [-1, 1]) {
      const x = q.x + c * w * (q.w + 0.35),
        z = q.z - s * w * (q.w + 0.35),
        o = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.1, 8), em);
      o.position.set(x, heightAt(x, z) + 0.45, z);
      o.updateMatrix();
      scene.add(o);
      const st = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.5, 8), dirt);
      st.position.copy(o.position);
      st.position.y -= 0.7;
      scene.add(st);
    }
    q.y = heightAt(q.x, q.z);
  }
  return L;
}
