// Mașini de trafic: breakul de familie, cu trei niveluri de detaliu, număr de înmatriculare și roți simple la distanță
import * as T from 'three';
import { Car } from './car.js';
import { sasiu } from './sasiu.js';
let IX = null,
  SL = false,
  RS = null;
const PM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15 });
export async function loadTrafic(slab) {
  SL = slab;
  const b = await fetch('break.bin').then((r) => {
      if (!r.ok) throw Error('break.bin');
      return r.arrayBuffer();
    }),
    h = new Uint32Array(b, 0, 2);
  IX = [new Uint16Array(b, 8, h[0]), new Uint16Array(b, 8 + h[0] * 2, h[1])].map((a) => new T.BufferAttribute(a, 1));
}
function roata(R) {
  if (RS) return RS;
  const g = new T.LatheGeometry(
      [
        [0, 0.085],
        [0.62, 0.085],
        [0.66, 0.1],
        [0.97, 0.1],
        [1, 0.08],
        [1, -0.08],
        [0.97, -0.1],
        [0.66, -0.1],
        [0.62, -0.085],
        [0, -0.085],
      ].map(([r, y]) => new T.Vector2(r * R, -y)),
      18,
    ).rotateZ(Math.PI / 2),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++)
    c.fill(Math.hypot(p.getY(i), p.getZ(i)) < R * 0.64 ? 0.36 : 0.012, i * 3, i * 3 + 3);
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  return (RS = g);
}
let SS = null;
const SMt = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.55 });
export class Break extends Car {
  look(scene, det, color) {
    super.look(scene, det, color);
    const g = this.shell.geometry;
    this.lv = -1;
    this.DI = SL ? 484 : 3600;
    this.DK = SL ? 4900 : 32400;
    this.sb = this.in.children[1];
    // toate nivelurile folosesc aceleași vârfuri, deci tabla îndoită arată la fel de la orice distanță
    this.LG = [
      g,
      ...IX.map((a) => {
        const q = new T.BufferGeometry();
        for (const k in g.attributes) q.setAttribute(k, g.attributes[k]);
        q.setIndex(a);
        q.boundingSphere = g.boundingSphere;
        return q;
      }),
    ];
    for (const k of this.kit) if (k.m.material === this.lw || k.m.material === this.lr) this.in.add(k.m);
    this.in.traverse((o) => {
      if (o.isMesh) o.castShadow = o === this.shell;
    });
    for (const k of this.wh) {
      k.sm = new T.Mesh(roata(this.WR), PM);
      k.sm.castShadow = true;
      k.sm.matrixAutoUpdate = false;
      k.w.add(k.sm);
    }
    const c = (this.pc = document.createElement('canvas'));
    c.width = 256;
    c.height = 52;
    this.pt = new T.CanvasTexture(c);
    this.pt.colorSpace = T.SRGBColorSpace;
    this.pt.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map: this.pt, roughness: 0.5 });
    // numerele se așază pe plăcuțele albe și se mută odată cu tabla îndoită
    const P = this.kit.map((k) => k.m).find((k) => k.material.color.getHex() == 0xe9e9e4).geometry.attributes.position,
      z0 = Float32Array.from({ length: P.count }, (_, i) => P.getZ(i));
    this.nr = [1, -1].map((s) => {
      const q = new T.Mesh(new T.PlaneGeometry(0.45, 0.09), m);
      if (s < 0) q.rotation.y = Math.PI;
      q.matrixAutoUpdate = false;
      this.kg.add(q);
      return () => {
        let x = 0,
          y = 0,
          z = 0,
          n = 0,
          h = 0;
        for (let i = 0; i < P.count; i++)
          if (z0[i] * s > 0) {
            x += P.getX(i);
            y += P.getY(i);
            z += P.getZ(i);
            h = Math.max(h, P.getZ(i) * s);
            n++;
          }
        q.position.set(x / n + s * 0.016, y / n, Math.abs(h * s - z / n) > 0.05 ? z / n + s * 0.05 : s * (h + 0.006));
        q.updateMatrix();
      };
    });
    for (const f of this.nr) f();
  }
  refit() {
    super.refit();
    for (const f of this.nr || []) f();
  }
  setPlate(t) {
    const x = this.pc.getContext('2d');
    x.fillStyle = '#e9e9e4';
    x.fillRect(0, 0, 256, 52);
    x.fillStyle = '#14171a';
    x.font = '700 46px "Barlow Condensed","Arial Narrow",sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(t, 128, 28, 244);
    this.pt.needsUpdate = true;
  }
  anim(dt, k) {
    super.anim(dt, k);
    const v = this.up.y < 0.94;
    if (v && !this.ss) {
      if (!SS) {
        SS = sasiu();
        const c = SS.attributes.cl,
          o = new Float32Array(c.count * 3);
        for (let i = 0; i < c.count; i++) for (let q = 0; q < 3; q++) o[i * 3 + q] = (c.array[i * 4 + q] / 255) ** 2;
        SS.setAttribute('color', new T.BufferAttribute(o, 3));
      }
      this.ss = new T.Mesh(SS, SMt);
      this.ss.scale.set(0.86, 0.9, 0.95);
      this.ss.position.y = 0.1;
      this.ss.receiveShadow = true;
      this.in.add(this.ss);
    }
    if (this.ss) this.ss.visible = v;
  }
  lod(d2) {
    const l = d2 < (SL ? 56 : 400) ? 0 : d2 < (SL ? 1300 : 6400) ? 1 : 2;
    if (l === this.lv) return;
    this.lv = l;
    this.shell.geometry = this.LG[l];
    this.sb.visible = l == 0;
    const w = d2 < (SL ? 150 : 700);
    if (w !== this.lw3) {
      this.lw3 = w;
      for (const k of this.wh) {
        for (const m of k.w.children) if (m !== k.sm) m.visible = w;
        if (w) k.sm.layers.disable(0);
        else k.sm.layers.enable(0);
      }
    }
  }
}
