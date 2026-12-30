// Pădure: molizi, frasini, mesteceni și tufe. Forme generate cu ez-tree (MIT). Trei niveluri: ramuri și frunze, variantă rară, imagine din 8 unghiuri.
import * as T from 'three';
import { cheap, ditherA, FIX } from './umbre.js';
import { FR } from './post.js';
import { clamp, lerp, rnd, noise, WATER, SUN, gridH, normalAt, cellAt, GR, S as CS } from './terrain.js';
const K = ['molid1', 'molid2', 'frasin', 'mesteacan'],
  TX = ['molid', 'molid', 'frasin', 'mesteacan'],
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  VW = 8,
  CE = 128;
let A = null;
export async function loadTrees(tl, low) {
  const [H, b] = await Promise.all([
      fetch('copaci.json').then((r) => r.json()),
      fetch('copaci.bin').then((r) => r.arrayBuffer()),
    ]),
    t = {};
  await Promise.all(
    ['molid', 'frasin', 'mesteacan']
      .flatMap((n) => [
        ['fr-' + n, 'fr-' + n + '.webp', 1],
        ['sc-' + n, 'sc-' + n + '.jpg', 1],
        ['sc-' + n + '-n', 'sc-' + n + '-n.jpg', 0],
      ])
      .map(async ([k, u, c]) => {
        const x = await tl.loadAsync(u);
        if (c) x.colorSpace = T.SRGBColorSpace;
        x.wrapS = x.wrapT = T.RepeatWrapping;
        x.anisotropy = low ? 1 : 4;
        t[k] = x;
      }),
  );
  const g = {};
  for (const k in H.m) {
    const m = H.m[k];
    if (!m.n) continue;
    const P = new Int16Array(b, m.p, m.n * 4),
      Q = new Int8Array(b, m.q, m.n * 4),
      U = new Int16Array(b, m.u, m.n * 2),
      p = new Float32Array(m.n * 3),
      u = new Float32Array(m.n * 2),
      ao = new Uint8Array(m.n);
    for (let i = 0; i < m.n; i++) {
      p[i * 3] = P[i * 4] / 26000;
      p[i * 3 + 1] = P[i * 4 + 1] / 26000;
      p[i * 3 + 2] = P[i * 4 + 2] / 26000;
      u[i * 2] = U[i * 2] / 2048;
      u[i * 2 + 1] = U[i * 2 + 1] / 2048;
      ao[i] = Q[i * 4 + 3] * 2;
    }
    const q = new T.BufferGeometry();
    q.setAttribute('position', new T.BufferAttribute(p, 3));
    q.setAttribute('normal', new T.BufferAttribute(Q, 4, true));
    q.setAttribute('uv', new T.BufferAttribute(u, 2));
    q.setAttribute('ao', new T.BufferAttribute(ao, 1, true));
    q.setIndex(new T.BufferAttribute(new Uint16Array(b, m.ix, m.i), 1));
    g[k] = q;
  }
  A = { g, t, H, low };
  return A;
}
const U = { tm: { value: 0 }, fr: FR, R: { value: new T.Vector2(40, 130) } },
  DI = 'uniform float fr;' + ditherA;
// vânt și distanța copacului față de cameră
const VS = 'attribute float ao;uniform float tm;varying float vAo,vFd;\n',
  VB = (leaf) => `#include <begin_vertex>
 vAo=ao;vec3 ip=modelMatrix[3].xyz;\n#ifdef USE_INSTANCING\nip=instanceMatrix[3].xyz;\n#endif\n vFd=distance(cameraPosition,ip);{float ph=ip.x*.13+ip.z*.17,g=.35+.65*(.5+.5*sin(tm*.5+ip.x*.021+ip.z*.027)),b=position.y*position.y;transformed.xz+=vec2(sin(tm*1.15+ph),cos(tm*.93+ph*1.3))*.0045*g*b;${leaf ? 'transformed+=normal*sin(tm*4.6+dot(position,vec3(61.,83.,47.))+ph)*.0022*g;' : ''}}`;
const near = '{float fd=length(vViewPosition);if(fd<7.&&ign(gl_FragCoord.xy)>(fd-2.)/5.)discard;}';
const band = (l) =>
  l == 0
    ? 'if(ign(gl_FragCoord.xy)<smoothstep(R.x-7.,R.x,vFd))discard;'
    : l == 1
      ? 'if(ign(gl_FragCoord.xy)>=smoothstep(R.x-7.,R.x,vFd)||ign(gl_FragCoord.xy)<smoothstep(R.y-22.,R.y,vFd))discard;'
      : '';
const SHN = '#include <normal_fragment_begin>\nnormal=normalize(vNormal);';
const leafMat = (tx, l, tint) => {
  const m = new T.MeshLambertMaterial({ map: tx, color: tint, alphaTest: 0.34, side: 2 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = VS + s.vertexShader.replace('#include <begin_vertex>', VB(1));
    // marginea frunzei: prag care tremură de la un cadru la altul, iar acumularea îl face neted
    s.fragmentShader =
      'uniform vec2 R;varying float vAo,vFd;\n' +
      DI +
      cheap(
        s.fragmentShader
          .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection=1.;')
          .replace(
            '#include <map_fragment>',
            'vec4 mc=texture2D(map,vMapUv);{vec2 a=dFdx(vMapUv*512.),b=dFdy(vMapUv*512.);float lo=max(0.,.5*log2(max(dot(a,a),dot(b,b))));mc.a*=1.+lo*.28;}diffuseColor*=mc;diffuseColor.rgb*=mix(.30,1.,vAo);',
          )
          .replace(
            '#include <alphatest_fragment>',
            `if(diffuseColor.a<mix(.22,.52,ign(gl_FragCoord.xy)))discard;${near}${band(l)}`,
          )
          .replace('#include <normal_fragment_begin>', SHN),
        'vAo',
        'vAo',
      );
  };
  m.customProgramCacheKey = () => 'frunza' + l;
  return m;
};
const barkMat = (n, l) => {
  const m = new T.MeshLambertMaterial({
    map: A.t['sc-' + n],
    normalMap: l == 0 || l == 2 ? A.t['sc-' + n + '-n'] : null,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = VS + s.vertexShader.replace('#include <begin_vertex>', VB(0));
    s.fragmentShader =
      'uniform vec2 R;varying float vAo,vFd;\n' +
      DI +
      cheap(
        s.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb*=mix(.35,1.,vAo);' + near + band(l),
        ),
        'vAo',
      );
  };
  m.customProgramCacheKey = () => 'scoarta' + l;
  return m;
};
// ---------- așezare: întâi pozițiile, ca pădurea să-și poată lăsa umbra pe teren
const C32 = {},
  cells = {},
  FC = 224;
export const all = [];
export function plantForest(hash) {
  const v = V(),
    add = (t) => {
      all.push(t);
      (C32[Math.floor(t.x / 32) + ',' + Math.floor(t.z / 32)] ??= []).push(t);
      if (t.k < 4) (cells[Math.floor(t.x / FC) + ',' + Math.floor(t.z / FC)] ??= []).push(t);
    };
  const plant = (x0, x1, z0, z1, den) => {
    for (let z = z0; z < z1; z += 8.5)
      for (let x = x0; x < x1; x += 8.5) {
        const a = x + rnd() * 8,
          b = z + rnd() * 8,
          h = gridH(a, b),
          rd = cellAt(a, b, 'RD');
        if (rd < 9 || h < WATER + 1.6 || h > 225 + rnd() * 40) continue;
        const dn = noise(a / 95, b / 95) + noise(a / 30, b / 30) * 0.4 + (rd < 99 ? 0 : 0.12) + den,
          q = rnd();
        if (normalAt(a, b, v).y < 0.72) continue;
        // tufe la marginea pădurii
        if (dn < 0.02 + q * 0.35) {
          if (dn > -0.28 && q < 0.34 && rd > 9.5 && h < 170)
            add({
              k: 4,
              x: a,
              z: b,
              y: gridH(a, b) - 0.05,
              h: 0.8 + rnd() * 1.7,
              sh: cellAt(a, b, 'SH'),
              a: rnd() * 6.28,
              c: rnd(),
            });
          continue;
        }
        if (rd < 11.5) continue;
        // foioasele stau jos și la marginea pădurii, molizii sus și în desiș
        const low = clamp((95 - h) / 60, 0, 1),
          edge = clamp(1 - (dn - 0.1) * 2.2, 0, 1),
          u = rnd();
        let k = u < low * (0.18 + 0.42 * edge) ? (rnd() < 0.55 ? 2 : 3) : rnd() < 0.55 ? 0 : 1;
        const yg = rnd() < 0.12;
        const H = Math.min(
            (k < 2 ? 14 + rnd() * 14 : k == 2 ? 10 + rnd() * 8 : 9 + rnd() * 8) * (yg ? 0.45 : 1),
            (rd - 5.2) / (k < 2 ? 0.4 : k == 2 ? 0.5 : 0.27),
          ),
          s = H / 10.4,
          t = {
            tree: 1,
            k,
            x: a,
            z: b,
            y: gridH(a, b) - 0.12,
            h: H,
            s,
            r: (k == 2 ? 0.2 : 0.15) * s,
            sh: cellAt(a, b, 'SH'),
            a: rnd() * 6.28,
            c: rnd(),
          };
        add(t);
        hash.add(t);
      }
  };
  plant(-960, 1016, -960, 960, 0);
  plant(1026, 5460, -244, 240, -0.06);
  // umbra coroanelor pe solul din depărtare, unde nu ajunge harta de umbre
  const l = Math.hypot(SUN.x, SUN.z),
    sx = -SUN.x / l,
    sz = -SUN.z / l,
    tg = SUN.y / l;
  for (const t of all) {
    if (t.k > 3) continue;
    for (const e of [0.12, 0.42]) {
      const L = (t.h * e) / tg,
        x = t.x + sx * L,
        z = t.z + sz * L;
      for (const g of GR) {
        const i = Math.round((x - g.x0) / CS),
          j = Math.round((z - g.z0) / CS);
        if (i < 0 || j < 0 || i > g.nx || j > g.nz) continue;
        const k = j * g.w + i;
        if (g.RD[k] > 5) g.SH[k] = Math.max(0.42, g.SH[k] * 0.86);
      }
    }
  }
}
// ---------- imagini din 8 unghiuri, randate din copacul detaliat: culoare și normale
function bakeViews(ren) {
  const s = A.low ? 1 : 2,
    w = VW * CE * s,
    h = K.length * CE * s,
    mk = () =>
      new T.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 4 }),
    R = [mk(), mk()],
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20),
    sc = new T.Scene();
  const f = (mode, n, leaf) =>
    new T.ShaderMaterial({
      side: 2,
      uniforms: {
        t: { value: A.t[(leaf ? 'fr-' : 'sc-') + n] },
        c: { value: TINT[K.indexOf(leaf || '')] || new T.Color(1, 1, 1) },
      },
      vertexShader:
        'attribute float ao;varying vec2 q;varying vec3 n;varying float a;void main(){q=uv;n=normal;a=ao;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D t;uniform vec3 c;varying vec2 q;varying vec3 n;varying float a;void main(){vec4 m=texture2D(t,q);${leaf ? 'if(m.a<.35)discard;' : ''}${mode ? 'gl_FragColor=vec4(normalize(n)*.5+.5,a);' : `gl_FragColor=vec4(sqrt(m.rgb*c*mix(${leaf ? '.30' : '.35'},1.,a)),1.);`}}`,
    });
  ren.setClearColor(0x000000, 0);
  R.forEach((rt, mode) => {
    rt.texture.generateMipmaps = false;
    ren.setRenderTarget(rt);
    rt.scissorTest = false;
    ren.clear();
    K.forEach((k, row) => {
      const r = A.H.m[k].R * 1.05,
        g = new T.Group();
      g.add(new T.Mesh(A.g[k + '_r0'], f(mode, TX[row], '')), new T.Mesh(A.g[k + '_f0'], f(mode, TX[row], k)));
      sc.clear();
      sc.add(g);
      cam.left = -r;
      cam.right = r;
      cam.bottom = -0.03;
      cam.top = 1.05;
      cam.updateProjectionMatrix();
      for (let i = 0; i < VW; i++) {
        const a = (i / VW) * 6.28318;
        cam.position.set(Math.sin(a) * 8, 0, Math.cos(a) * 8);
        cam.lookAt(0, 0, 0);
        rt.viewport.set(i * CE * s, row * CE * s, CE * s, CE * s);
        rt.scissor.copy(rt.viewport);
        rt.scissorTest = true;
        rt.texture.generateMipmaps = i == VW - 1 && row == K.length - 1;
        ren.setRenderTarget(rt);
        ren.render(sc, cam);
      }
    });
  });
  ren.setRenderTarget(null);
  return R.map((r) => r.texture);
}
const TINT = [
    new T.Color(0.78, 0.95, 0.72),
    new T.Color(0.7, 0.9, 0.68),
    new T.Color(1, 1, 1),
    new T.Color(0.62, 0.86, 0.4),
  ],
  BT = new T.Color(0.95, 1, 0.9);
export function buildForest(scene, ren) {
  const caps = [190, 900],
    D = [],
    o = new T.Object3D(),
    c = new T.Color(),
    shade = (t, q) => {
      const l = (0.74 + 0.42 * t.c) * lerp(0.42, 1, t.sh) * (t.k < 2 ? 1 : 1.08);
      return c.setRGB(l * (0.92 + 0.2 * ((t.a * 3) % 1)), l, l * (0.86 + 0.14 * ((t.a * 5) % 1)));
    };
  for (const lv of [0, 1])
    K.forEach((k, i) => {
      const l = lv,
        ms = [
          [A.g[k + '_r' + lv], barkMat(TX[i], l)],
          [A.g[k + '_f' + lv], leafMat(A.t['fr-' + TX[i]], l, TINT[i])],
        ].map(([g, m]) => {
          const im = new T.InstancedMesh(g, m, caps[lv]);
          im.count = 0;
          im.instanceMatrix.setUsage(T.DynamicDrawUsage);
          im.frustumCulled = false;
          im.castShadow = false;
          im.receiveShadow = true;
          im.matrixAutoUpdate = false;
          im.setColorAt(0, c.setRGB(1, 1, 1));
          scene.add(im);
          return im;
        });
      ms[1].instanceMatrix = ms[0].instanceMatrix;
      ms[1].instanceColor = ms[0].instanceColor;
      (D[lv] ??= []).push({ ms, n: 0 });
    });
  const bush = (() => {
    const ms = [
      [A.g.tufa_r0, barkMat('molid', 2)],
      [A.g.tufa_f0, leafMat(A.t['fr-frasin'], 2, BT)],
    ].map(([g, m]) => {
      const im = new T.InstancedMesh(g, m, 420);
      im.count = 0;
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = true;
      im.matrixAutoUpdate = false;
      im.setColorAt(0, c.setRGB(1, 1, 1));
      scene.add(im);
      return im;
    });
    ms[1].instanceMatrix = ms[0].instanceMatrix;
    ms[1].instanceColor = ms[0].instanceColor;
    return { ms, n: 0 };
  })();
  const SD = K.map((k, i) => {
    const ms = [
      [A.g[k + '_r1'], new T.MeshBasicMaterial()],
      [A.g[k + '_f1'], new T.MeshBasicMaterial({ map: A.t['fr-' + TX[i]], alphaTest: 0.3, side: 2 })],
    ].map(([g, m]) => {
      const im = new T.InstancedMesh(g, m, 260);
      im.count = 0;
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      im.frustumCulled = false;
      im.castShadow = true;
      im.layers.set(FIX);
      im.matrixAutoUpdate = false;
      scene.add(im);
      return im;
    });
    ms[1].instanceMatrix = ms[0].instanceMatrix;
    return { ms, n: 0 };
  });
  // departe: un cadru întors spre cameră, cu imaginea cea mai apropiată de unghiul real
  const [tc, tn] = bakeViews(ren),
    rad = K.map((k) => A.H.m[k].R * 1.05),
    fm = new T.MeshLambertMaterial({ alphaTest: 0.3 });
  fm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { tc: { value: tc }, tn: { value: tn } });
    s.vertexShader =
      `attribute vec4 iA,iB;uniform vec2 R;varying vec3 vW;varying float vFd,vAo;varying vec2 vA;varying vec4 vI;\n` +
      s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace(
        '#include <begin_vertex>',
        `vec3 d=cameraPosition-iA.xyz;vFd=length(d);float th=atan(d.x,d.z),rk=iB.w<.5?${rad[0].toFixed(3)}:iB.w<1.5?${rad[1].toFixed(3)}:iB.w<2.5?${rad[2].toFixed(3)}:${rad[3].toFixed(3)};
   vec3 rt=vec3(cos(th),0.,-sin(th)),transformed=iA.xyz+(rt*position.x*rk+vec3(0.,position.y*1.08-.03,0.))*iA.w;if(vFd<R.y-24.||iA.w<=0.)transformed=vec3(0.,-9999.,0.);vA=vec2(position.x*.5+.5,position.y);vI=vec4((th-iB.x)/6.283185*${VW}.+${VW * 4}.,iB.x,iB.y,iB.w);vAo=iB.z;`,
      );
    s.fragmentShader =
      `uniform sampler2D tc,tn;uniform vec2 R;varying float vFd,vAo;varying vec2 vA;varying vec4 vI;vec3 wN;float gA;\n` +
      DI +
      cheap(
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `float ig=ign(gl_FragCoord.xy);if(ig>=smoothstep(R.y-22.,R.y,vFd))discard;float vk=mod(floor(vI.x+ig),${VW}.);vec2 cu=clamp(vA,vec2(.008),vec2(.992)),uvv=vec2((vk+cu.x)/${VW}.,(vI.w+cu.y)/${K.length}.),gx=dFdx(vA)/vec2(${VW}.,${K.length}.),gy=dFdy(vA)/vec2(${VW}.,${K.length}.);vec4 mc=textureGrad(tc,uvv,gx,gy),nn=textureGrad(tn,uvv,gx,gy);
   mc.rgb/=max(mc.a,.02);nn.rgb/=max(mc.a,.02);nn.a/=max(mc.a,.02);{vec2 a=gx*vec2(${VW * CE * 2}.,${K.length * CE * 2}.),b=gy*vec2(${VW * CE * 2}.,${K.length * CE * 2}.);float lo=max(0.,.5*log2(max(dot(a,a),dot(b,b))));mc.a*=1.+lo*.22;}if(mc.a<mix(.26,.6,ign(gl_FragCoord.xy+31.)))discard;mc.a=1.;gA=clamp(nn.a,0.,1.);vec3 l=nn.rgb*2.-1.;float cs=cos(vI.y),sn=sin(vI.y);wN=normalize(vec3(l.x*cs+l.z*sn,l.y,-l.x*sn+l.z*cs));diffuseColor=vec4(mc.rgb*mc.rgb*vI.z*vec3(1.,1.,.94),mc.a);`,
          )
          .replace('#include <alphatest_fragment>', '')
          .replace(
            '#include <normal_fragment_begin>',
            'vec3 normal=normalize((viewMatrix*vec4(wN,0.)).xyz);vec3 nonPerturbedNormal=normal;',
          ),
        'gA',
        'gA*.8',
      ).replace('directionalLights[0].color*sh*', 'directionalLights[0].color*sh*vAo*');
  };
  const quad = new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]),
    far = [];
  for (const key in cells) {
    const ts = cells[key],
      g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(quad, 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(ts.length * 4),
      b = new Float32Array(ts.length * 4);
    let y0 = 1e9,
      y1 = -1e9;
    ts.forEach((t, i) => {
      a.set([t.x, t.y, t.z, t.dead ? 0 : t.h], i * 4);
      b.set([t.a, (0.8 + 0.42 * t.c) * (t.k < 2 ? 1 : 1.08), lerp(0.35, 1, t.sh), t.k], i * 4);
      t.fg = g;
      t.fi = i;
      y0 = Math.min(y0, t.y);
      y1 = Math.max(y1, t.y + t.h);
    });
    g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4));
    g.setAttribute('iB', new T.InstancedBufferAttribute(b, 4));
    g.instanceCount = ts.length;
    const [i, j] = key.split(',').map(Number);
    g.boundingSphere = new T.Sphere(
      V((i + 0.5) * FC, (y0 + y1) / 2, (j + 0.5) * FC),
      Math.hypot(FC / 2 + 12, FC / 2 + 12, (y1 - y0) / 2) + 12,
    );
    const m = new T.Mesh(g, fm);
    m.matrixAutoUpdate = false;
    scene.add(m);
    far.push({ x: (i + 0.5) * FC, z: (j + 0.5) * FC, m });
  }
  const fm2 = {},
    cam0 = V(1e9),
    fw = V(),
    qx = new T.Quaternion(),
    UP = V(0, 1, 0);
  let nd0 = 0;
  const push = (L, t) => {
      const m = L.ms[0];
      if (L.n >= m.instanceMatrix.count) return;
      o.position.set(t.x, t.y, t.z);
      o.rotation.y = t.a;
      const w = t.h * (0.92 + 0.16 * t.c);
      o.scale.set(w, t.h, w);
      o.updateMatrix();
      o.matrix.toArray(m.instanceMatrix.array, L.n * 16);
      shade(t).toArray(m.instanceColor.array, L.n * 3);
      L.n++;
    },
    cast = (L, t) => {
      const m = L.ms[0];
      if (L.n >= m.instanceMatrix.count) return;
      o.position.set(t.x, t.y, t.z);
      o.rotation.y = t.a;
      const w = t.h * (0.92 + 0.16 * t.c);
      o.scale.set(w, t.h, w);
      o.updateMatrix();
      o.matrix.toArray(m.instanceMatrix.array, L.n * 16);
      L.n++;
    },
    flush = (L) => {
      for (const m of L.ms) {
        m.count = L.n;
        m.visible = L.n > 0;
      }
      const m = L.ms[0];
      m.instanceMatrix.clearUpdateRanges?.();
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    };
  for (const L of [...D[0], ...D[1], bush]) {
    L.q = [];
    const m = L.ms[0],
      n = m.instanceMatrix.count;
    m.instanceColor = L.ms[1].instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    m.instanceColor.setUsage(T.DynamicDrawUsage);
  }
  const sr = V(0, 1, 0).cross(SUN).normalize(),
    su = V().crossVectors(SUN, sr);
  return {
    U,
    trees: all, // copacii a căror umbră cade în zona hărții fixe
    cast(c, r) {
      for (const L of SD) L.n = 0;
      const q = Math.ceil((r + 50) / 32),
        ci = Math.floor(c.x / 32),
        cj = Math.floor(c.z / 32),
        a0 = c.dot(sr),
        b0 = c.dot(su);
      for (let j = -q; j <= q; j++)
        for (let i = -q; i <= q; i++) {
          const L = C32[ci + i + ',' + (cj + j)];
          if (L)
            for (const t of L) {
              if (t.dead || t.k > 3) continue;
              const a = t.x * sr.x + t.y * sr.y + t.z * sr.z - a0,
                b = t.x * su.x + (t.y + t.h * 0.5) * su.y + t.z * su.z - b0;
              if (Math.abs(a) < r + t.h * 0.45 && Math.abs(b) < r + t.h * 0.6) cast(SD[t.k], t);
            }
        }
      for (const L of SD) flush(L);
    },
    fell(t) {
      t.dead = 1;
      t.fg.attributes.iA.setW(t.fi, 0);
      t.fg.attributes.iA.needsUpdate = true;
      cam0.x = 1e9;
      const g = new T.Group(),
        k = K[t.k];
      fm2[k] ??= [barkMat(TX[t.k], 2), leafMat(A.t['fr-' + TX[t.k]], 2, TINT[t.k])];
      for (const [q, m] of [
        [A.g[k + '_r0'], fm2[k][0]],
        [A.g[k + '_f0'], fm2[k][1]],
      ]) {
        const e = new T.Mesh(q, m);
        e.castShadow = true;
        e.layers.enable(2);
        e.frustumCulled = false;
        g.add(e);
      }
      g.scale.setScalar(t.h);
      const w = new T.Group();
      w.add(g);
      g.rotation.y = t.a;
      w.position.set(t.x, t.y + 0.35, t.z);
      scene.add(w);
      const st = new T.Mesh(
        new T.CylinderGeometry(t.r * 0.9, t.r * 1.1, 0.8, 11),
        new T.MeshStandardMaterial({ color: 0x8a6a48, roughness: 1 }),
      );
      st.position.set(t.x, t.y + 0.1, t.z);
      st.castShadow = true;
      scene.add(st);
      return w;
    },
    k0: 1,
    lod(cm, nd, dir, tm) {
      const R0 = clamp(nd * 0.52 * this.k0, 16, 56),
        R1 = clamp(nd * 1.3, 48, 142);
      U.R.value.set(R0, R1);
      if (cam0.distanceToSquared(cm) < 6 && nd === nd0 && fw.dot(dir) > 0.985) return;
      cam0.copy(cm);
      fw.copy(dir);
      nd0 = nd;
      for (const L of [...D[0], ...D[1], bush]) {
        L.n = 0;
        L.q.length = 0;
      }
      const q = Math.ceil(R1 / 32),
        ci = Math.floor(cm.x / 32),
        cj = Math.floor(cm.z / 32),
        r1 = R1 * R1,
        r0 = R0 * R0,
        ra = (R0 - 8) ** 2;
      for (let j = -q; j <= q; j++)
        for (let i = -q; i <= q; i++) {
          const L = C32[ci + i + ',' + (cj + j)];
          if (!L) continue;
          for (const t of L) {
            if (t.dead) continue;
            const dx = t.x - cm.x,
              dy = t.y - cm.y,
              dz = t.z - cm.z,
              d = dx * dx + dz * dz + dy * dy;
            if (d > r1) continue;
            if (d > 1600 && dx * fw.x + dz * fw.z < -18) continue;
            t.d = d;
            if (t.k == 4) {
              if (d < Math.min(4900, r1)) bush.q.push(t);
              continue;
            }
            if (d < r0) D[0][t.k].q.push(t);
            if (d > ra) D[1][t.k].q.push(t);
          }
        }
      // de aproape spre departe, ca frunzele ascunse să fie sărite de placa video
      for (const L of [...D[0], ...D[1], bush]) {
        L.q.sort((a, b) => a.d - b.d);
        for (const t of L.q) push(L, t);
        flush(L);
      }
      for (const l of far) {
        const a = Math.hypot(Math.max(0, Math.abs(cm.x - l.x) - FC / 2), Math.max(0, Math.abs(cm.z - l.z) - FC / 2)),
          b = Math.hypot(Math.abs(cm.x - l.x) + FC / 2, Math.abs(cm.z - l.z) + FC / 2);
        l.m.visible = a < 2800 && b > R1 - 24;
      }
    },
    time(t) {
      U.tm.value = t;
    },
  };
}
