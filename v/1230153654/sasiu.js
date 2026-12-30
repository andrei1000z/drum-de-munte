// Ce se vede pe sub mașină și sub tabla ruptă: podea cu nervuri și șuruburi, lonjeroane, suspensii, motor, cutie, evacuare, radiatoare
import * as T from 'three';
export function sasiu() {
  const P = [],
    N = [],
    C = [],
    M = [],
    X = [];
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const add = (g, m, [r, gr, b], ro, me) => {
    g = g.index ? g : g;
    const p = g.attributes.position,
      n = g.attributes.normal,
      q = new T.Matrix3().getNormalMatrix(m),
      o = P.length / 3,
      v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(q).normalize();
      N.push(v.x * 127, v.y * 127, v.z * 127, 0);
      C.push(Math.sqrt(r) * 255, Math.sqrt(gr) * 255, Math.sqrt(b) * 255, 0);
      M.push(ro * 255, me * 255, 0, 0);
    }
    const I = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i);
    for (const i of I) X.push(o + i);
  };
  const mt = (x, y, z, rx = 0, ry = 0, rz = 0) =>
    new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
  const AL = [0.5, 0.51, 0.53],
    OT = [0.2, 0.205, 0.215],
    NE = [0.03, 0.031, 0.034],
    CA = [0.085, 0.089, 0.097],
    AU = [0.62, 0.42, 0.13],
    TI = [0.36, 0.33, 0.31],
    RO = [0.42, 0.03, 0.02],
    AB = [0.05, 0.1, 0.22];
  const box = (x, y, z, w, h, d, c, ro = 0.5, me = 0.7, rx = 0, ry = 0, rz = 0) =>
    add(new T.BoxGeometry(w, h, d), mt(x, y, z, rx, ry, rz), c, ro, me);
  const bar = (a, b, r, c, ro = 0.4, me = 0.85, s = 10, r2 = r) => {
    a = V(...a);
    b = V(...b);
    const d = b.clone().sub(a),
      q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    add(
      new T.CylinderGeometry(r2, r, d.length(), s),
      new T.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, V(1, 1, 1)),
      c,
      ro,
      me,
    );
  };
  const tub = (pts, r, c, ro = 0.3, me = 0.95, seg = 36) =>
    add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p))), seg, r, 10), new T.Matrix4(), c, ro, me);
  const two = (f) => {
    f(1);
    f(-1);
  };
  // podeaua: panouri de carbon cu margini, nervuri, canale de aer și șuruburi
  for (const [z, d] of [
    [0.72, 0.62],
    [0.09, 0.6],
    [-0.4, 0.34],
  ]) {
    box(0, 0.098, z, 1.42, 0.012, d, CA, 0.55, 0.2);
    two((s) => {
      box(s * 0.36, 0.088, z, 0.03, 0.016, d - 0.08, CA, 0.5, 0.2);
      box(s * 0.6, 0.088, z, 0.022, 0.016, d - 0.08, CA, 0.5, 0.2);
    });
    for (const q of [-1, 1])
      for (let i = -3; i <= 3; i++)
        add(new T.CylinderGeometry(0.011, 0.011, 0.008, 6), mt(i * 0.215, 0.089, z + q * (d / 2 - 0.028)), AL, 0.35, 1);
  }
  box(0, 0.086, 0.12, 0.2, 0.022, 1.75, NE, 0.6, 0.3);
  for (let i = 0; i < 9; i++) box(0, 0.076, -0.62 + i * 0.18, 0.15, 0.008, 0.018, OT, 0.5, 0.6);
  two((s) => {
    // praguri și lonjeroane până în față și în spate, cu zone de strivire
    box(s * 0.78, 0.115, 0.16, 0.11, 0.055, 1.75, AL, 0.42, 0.9);
    box(s * 0.4, 0.235, 1.62, 0.075, 0.1, 0.92, AL, 0.4, 0.9);
    box(s * 0.4, 0.25, 2.17, 0.1, 0.13, 0.2, OT, 0.45, 0.85);
    for (let i = 0; i < 4; i++) box(s * 0.4, 0.25, 2.095 + i * 0.05, 0.112, 0.142, 0.012, AL, 0.4, 0.9);
    box(s * 0.42, 0.26, -1.2, 0.07, 0.1, 1.05, AL, 0.4, 0.9);
    box(s * 0.42, 0.26, -1.68, 0.095, 0.12, 0.14, OT, 0.45, 0.85);
    // suspensia față: brațe duble, arc cu amortizor, bieletă, planetară la spate
    for (const [z, y] of [
      [1.486, 0],
      [-1.314, 0],
    ]) {
      for (const q of [-0.17, 0.17]) {
        bar([s * 0.42, 0.2, z + q], [s * 0.82, 0.215, z], 0.017, AL);
        bar([s * 0.44, 0.47, z + q * 0.9], [s * 0.8, 0.5, z], 0.014, AL);
      }
      box(s * 0.835, 0.36, z, 0.05, 0.32, 0.09, OT, 0.4, 0.9);
      add(new T.CylinderGeometry(0.075, 0.075, 0.055, 18), mt(s * 0.86, 0.384, z, 0, 0, Math.PI / 2), AL, 0.35, 0.95);
      const a = [s * 0.74, 0.25, z + 0.02],
        b = [s * 0.5, 0.7, z - 0.03];
      bar(a, b, 0.022, AL);
      bar([s * 0.7, 0.325, z + 0.013], [s * 0.56, 0.585, z - 0.017], 0.036, OT, 0.35, 0.9);
      {
        const h = [],
          A = V(s * 0.715, 0.3, z + 0.016),
          B = V(s * 0.525, 0.655, z - 0.024),
          D = B.clone().sub(A),
          u = V(0, 0, 1).cross(D).normalize(),
          w = D.clone().normalize().cross(u);
        for (let i = 0; i <= 56; i++) {
          const t = i / 56,
            g = t * 6.5 * 6.283;
          h.push(
            A.clone()
              .addScaledVector(D, t)
              .addScaledVector(u, Math.cos(g) * 0.058)
              .addScaledVector(w, Math.sin(g) * 0.058)
              .toArray(),
          );
        }
        tub(h, 0.0085, RO, 0.45, 0.3, 110);
      }
    }
    bar([s * 0.3, 0.24, 1.33], [s * 0.8, 0.25, 1.36], 0.012, AL);
    bar([s * 0.16, 0.33, -1.314], [s * 0.8, 0.375, -1.314], 0.026, OT, 0.35, 0.95, 12);
    for (let i = 0; i < 4; i++) {
      add(
        new T.TorusGeometry(0.04 - 0.003 * i, 0.01, 6, 14),
        mt(s * (0.24 + i * 0.022), 0.335, -1.314, 0, Math.PI / 2, 0),
        NE,
        0.8,
        0,
      );
      add(
        new T.TorusGeometry(0.04 - 0.003 * i, 0.01, 6, 14),
        mt(s * (0.72 - i * 0.022), 0.368, -1.314, 0, Math.PI / 2, 0),
        NE,
        0.8,
        0,
      );
    }
    tub(
      [
        [s * 0.6, 0.12, 1.18],
        [s * 0.62, 0.11, 0.6],
        [s * 0.64, 0.105, -0.2],
        [s * 0.6, 0.15, -0.72],
      ],
      0.009,
      AL,
      0.3,
      1,
    );
    // galeria de evacuare: câte patru țevi pe parte, adunate în colector
    for (let i = 0; i < 4; i++)
      tub(
        [
          [s * 0.2, 0.47, -0.62 - i * 0.13],
          [s * 0.34, 0.42, -0.62 - i * 0.13],
          [s * 0.37, 0.27, -0.78 - i * 0.07],
          [s * 0.3, 0.215, -1.12],
        ],
        0.021,
        TI,
        0.32,
        0.95,
        18,
      );
    tub(
      [
        [s * 0.3, 0.215, -1.1],
        [s * 0.27, 0.2, -1.3],
        [s * 0.22, 0.22, -1.48],
      ],
      0.04,
      TI,
      0.3,
      0.95,
    );
    tub(
      [
        [s * 0.2, 0.24, -1.6],
        [s * 0.27, 0.28, -1.72],
        [s * 0.3, 0.3, -1.86],
      ],
      0.045,
      TI,
      0.25,
      0.98,
    );
    // radiatoare laterale și faruri: carcase
    box(s * 0.72, 0.4, 2.1, 0.26, 0.24, 0.05, NE, 0.7, 0.4, 0, s * 0.35);
    for (let i = 0; i < 9; i++) box(s * 0.72, 0.3 + i * 0.025, 2.128, 0.24, 0.006, 0.01, AL, 0.4, 0.9, 0, s * 0.35);
  });
  // bara de impact, radiator cu ventilatoare, cremalieră, bară stabilizatoare, scut
  box(0, 0.3, 2.26, 1.12, 0.11, 0.055, AL, 0.4, 0.9);
  box(0, 0.36, 2.05, 0.86, 0.3, 0.055, NE, 0.75, 0.35);
  for (let i = 0; i < 14; i++) box(0, 0.225 + i * 0.021, 2.08, 0.84, 0.006, 0.012, OT, 0.45, 0.9);
  two((s) => {
    add(new T.TorusGeometry(0.125, 0.012, 6, 24), mt(s * 0.21, 0.36, 2.015), NE, 0.7, 0.1);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      box(s * 0.21 + Math.cos(a) * 0.06, 0.36 + Math.sin(a) * 0.06, 2.012, 0.105, 0.03, 0.006, NE, 0.6, 0.1, 0, 0, a);
    }
  });
  box(0, 0.245, 1.33, 0.62, 0.05, 0.05, OT, 0.4, 0.9);
  tub(
    [
      [-0.74, 0.27, 1.62],
      [-0.45, 0.18, 1.7],
      [0.45, 0.18, 1.7],
      [0.74, 0.27, 1.62],
    ],
    0.013,
    AB,
    0.4,
    0.5,
  );
  box(0, 0.137, 1.94, 1.24, 0.01, 0.44, CA, 0.55, 0.2);
  for (let i = -2; i <= 2; i++) box(i * 0.26, 0.127, 1.94, 0.012, 0.014, 0.4, CA, 0.5, 0.2);
  box(0, 0.19, 1.55, 0.72, 0.03, 0.1, AL, 0.4, 0.9);
  // rezervoare și conducte
  box(0, 0.2, 1.16, 0.5, 0.15, 0.13, NE, 0.5, 0.1);
  tub(
    [
      [-0.22, 0.28, 1.2],
      [-0.3, 0.45, 1.5],
      [-0.18, 0.52, 1.9],
    ],
    0.018,
    NE,
    0.6,
    0,
  );
  tub(
    [
      [0.22, 0.28, 1.2],
      [0.32, 0.42, 1.55],
      [0.2, 0.5, 1.92],
    ],
    0.018,
    NE,
    0.6,
    0,
  );
  // motorul în spatele scaunelor: baie de ulei, bloc, chiulase, cutie de viteze cu nervuri
  box(0, 0.175, -0.82, 0.34, 0.11, 0.56, OT, 0.45, 0.85);
  for (let i = 0; i < 6; i++) box(0, 0.118, -1.05 + i * 0.09, 0.31, 0.014, 0.014, AL, 0.4, 0.9);
  add(new T.CylinderGeometry(0.018, 0.018, 0.016, 6), mt(0.09, 0.112, -0.86), AU, 0.3, 1);
  box(0, 0.32, -0.84, 0.3, 0.2, 0.58, AL, 0.5, 0.85);
  two((s) => {
    box(s * 0.17, 0.46, -0.84, 0.17, 0.16, 0.56, OT, 0.45, 0.85, 0, 0, -s * 0.62);
    box(s * 0.225, 0.535, -0.84, 0.13, 0.05, 0.54, RO, 0.5, 0.2, 0, 0, -s * 0.62);
  });
  add(new T.CylinderGeometry(0.065, 0.065, 0.11, 18), mt(-0.22, 0.21, -0.7, 0, 0, Math.PI / 2), RO, 0.4, 0.3);
  box(0, 0.27, -1.3, 0.27, 0.23, 0.4, AL, 0.5, 0.85);
  for (let i = 0; i < 5; i++) box(0, 0.27, -1.45 + i * 0.075, 0.3, 0.25, 0.01, AL, 0.45, 0.9);
  add(new T.CylinderGeometry(0.115, 0.09, 0.08, 20), mt(0, 0.28, -1.52, Math.PI / 2), OT, 0.4, 0.9);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    add(
      new T.CylinderGeometry(0.009, 0.009, 0.012, 6),
      mt(Math.cos(a) * 0.095, 0.28 + Math.sin(a) * 0.095, -1.565, Math.PI / 2),
      AU,
      0.3,
      1,
    );
  }
  // toba, scutul termic auriu, difuzorul
  add(new T.CapsuleGeometry(0.105, 0.42, 6, 18), mt(0, 0.24, -1.62, 0, 0, Math.PI / 2), TI, 0.28, 0.95);
  box(0, 0.355, -1.6, 0.78, 0.008, 0.3, AU, 0.3, 1);
  box(0, 0.115, -1.72, 1.0, 0.01, 0.24, CA, 0.5, 0.2, -0.3);
  for (let i = -3; i <= 3; i++) box(i * 0.155, 0.125, -1.76, 0.01, 0.075, 0.3, CA, 0.5, 0.2, -0.12);
  box(0, 0.3, -1.84, 1.15, 0.1, 0.05, AL, 0.4, 0.9);
  // pereți despărțitori și pasaje de roată, ca să nu se vadă prin mașină
  box(0, 0.6, 1.55, 1.16, 0.012, 0.98, NE, 0.85, 0.1);
  box(0, 0.4, 1.09, 1.6, 0.52, 0.012, NE, 0.8, 0.2);
  box(0, 0.62, -1.18, 1.2, 0.012, 1.2, NE, 0.85, 0.1);
  box(0, 0.4, -0.585, 1.5, 0.52, 0.012, NE, 0.8, 0.2);
  two((s) => {
    box(s * 0.66, 0.6, 1.486, 0.4, 0.012, 0.62, NE, 0.9, 0);
    box(s * 0.7, 0.62, -1.314, 0.42, 0.012, 0.7, NE, 0.9, 0);
  });
  // bare diagonale
  bar([-0.42, 0.14, -0.62], [0.42, 0.14, -1.12], 0.013, AL);
  bar([0.42, 0.14, -0.62], [-0.42, 0.14, -1.12], 0.013, AL);
  bar([-0.42, 0.15, 1.18], [0, 0.15, 1.62], 0.013, AL);
  bar([0.42, 0.15, 1.18], [0, 0.15, 1.62], 0.013, AL);
  const g = new T.BufferGeometry(),
    n = P.length / 3;
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.BufferAttribute(new Int8Array(N), 4, true));
  g.setAttribute('cl', new T.BufferAttribute(new Uint8Array(C), 4, true));
  g.setAttribute('mt', new T.BufferAttribute(new Uint8Array(M), 4, true));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('u0', new T.BufferAttribute(new Float32Array(n * 2), 2));
  g.setIndex(n > 65535 ? X : new T.Uint16BufferAttribute(X, 1));
  g.computeBoundingSphere();
  return g;
}
