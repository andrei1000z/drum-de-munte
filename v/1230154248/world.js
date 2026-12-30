import * as T from 'three';
import { makeAuto } from './autopilot.js';
import {
  SEARA,
  VREME,
  clamp,
  lerp,
  WATER,
  RN,
  S as CS,
  road,
  SUN,
  GA,
  heightAt,
  normalAt,
  roadAt,
  cellAt,
  GB,
  RT,
  XA,
  XB,
  PAD,
  along,
  detailTex,
  terrainMat,
  buildTerrain,
  buildRoad,
} from './terrain.js';
import { buildSky, buildWater, buildRocks, buildGrass } from './nature.js';
import { loadTrees, plantForest, buildForest, all as trees } from './copaci.js';
import { planDecor, buildDecor } from './decor.js';
import { carCar, COM } from './car.js';
import { makePerson } from './person.js';
import { loadSport, Sport } from './sport.js';
import { loadTrafic, Break } from './breakuri.js';
import { makePost } from './post.js';
import { startNet } from './net.js';
import { makeSuns, makeBlobs, mobil, fixe } from './umbre.js';
import { Motor } from './motor.js';
import { makeSound } from './sunet.js';
import { makeProbes, EN, envAt } from './sonde.js';
import { makeLights } from './lumini.js';
import { makeJoc } from './joc.js';
import { makeVreme } from './ploaie.js';
import { makeRampe } from './rampe.js';
const $ = (i) => document.getElementById(i),
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  mob = matchMedia('(pointer:coarse)').matches,
  LOW = self.USOR || 0,
  APP = /DrumDeMunte/.test(navigator.userAgent);
// click dreapta nu mai deschide meniul browserului peste joc
addEventListener('contextmenu', (e) => {
  if (e.target.tagName != 'INPUT') e.preventDefault();
});
for (const k of ['selectstart', 'dragstart'])
  addEventListener(k, (e) => {
    if (e.target.tagName != 'INPUT') e.preventDefault();
  });
// frecvența reală a ecranului, măsurată cât se încarcă fișierele
let rf = 16.7;
{
  const d = [];
  let l = 0;
  const f = (t) => {
    if (l) d.push(t - l);
    l = t;
    if (d.length < 40) requestAnimationFrame(f);
    else rf = clamp(d.sort((a, b) => a - b)[14], 2.7, 16.7);
  };
  requestAnimationFrame(f);
}
const PAS = (self.PASI = []);
const step = async (t) => {
  PAS.push([t, Math.round(performance.now())]);
  $('go').textContent = t;
  await new Promise((r) => setTimeout(r, 20));
};
let ren;
try {
  ren = new T.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
} catch (e) {
  throw Error('The browser cannot start 3D graphics. Close other tabs, then reload.');
}
// placa video s-a resetat: reîncarcă în modul ușor în loc de ecran alb
ren.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  try {
    localStorage.setItem('usor', Math.min(2, LOW + 1));
    sessionStorage.setItem('stare', 'bine');
  } catch (x) {}
  self.pana?.('The graphics card was reset. Reloading in light mode…');
  setTimeout(() => location.reload(), 1600);
});
document.body.prepend(ren.domElement);
// ce placă video folosește browserul; pe laptopuri alege des placa integrată, aplicația o cere pe cea dedicată
const GPU = (() => {
  const g = ren.getContext(),
    d = g.getExtension('WEBGL_debug_renderer_info'),
    t = String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/\((R|TM)\)/g, '');
  return {
    t: (/ANGLE \([^,]*, ([^,(]+)/.exec(t)?.[1] || t).replace(/ (Direct3D|vs_|OpenGL).*/, '').trim(),
    soft: /SwiftShader|Basic Render|llvmpipe/i.test(t),
    weak:
      !!self.SLAB || /Intel(?!.*Arc)|UHD|Iris|Radeon Graphics|Vega \d+ G|Basic Render|SwiftShader|llvmpipe/i.test(t),
  };
})();
if (!mob) {
  const win = /Windows/.test(navigator.userAgent);
  $('gpu').textContent =
    GPU.weak && win && !APP ? 'Running on integrated graphics. The Windows app can use a dedicated GPU.' : '';
  $('exe').hidden = !win || APP;
  $('iesi').hidden = !APP;
  $('iesi').onclick = () => window.close();
}
let pr = Math.min(devicePixelRatio, LOW > 1 ? 1 : LOW ? 1.25 : mob ? 2 : 1.5);
const prMax = pr;
ren.setPixelRatio(pr);
ren.toneMapping = T.NoToneMapping;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, 0.15, 9000);
let dupaFit = null;
const fit = () => {
  ren.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  dupaFit?.();
};
addEventListener('resize', fit);
fit();
const cell = {},
  hash = {
    k: (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8),
    add(o) {
      (cell[this.k(o.x, o.z)] ??= []).push(o);
    },
    near(x, z, f) {
      const i = Math.floor(x / 8),
        j = Math.floor(z / 8);
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++) {
          const c = cell[i + a + ',' + (j + b)];
          if (c) for (const o of c) f(o);
        }
    },
  };
const names = [
    'grass',
    'grass-n',
    'forest',
    'cliff',
    'cliff-n',
    'rock',
    'body',
    'body-n',
    'body-r',
    'head',
    'head-n',
    'head-r',
  ],
  tx = {};
let got = 0;
const tick = () => ($('go').textContent = 'Loading ' + Math.round((++got / 14) * 100) + '%'),
  tl = new T.TextureLoader();
await Promise.all(
  [...names.map((n) => [n, n + '.jpg']), ['hair', 'hair.png']].map(async ([n, u]) => {
    const t = await tl.loadAsync(u);
    if (!/-[nr]$/.test(n)) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = mob || LOW ? 2 : /-n$/.test(n) ? 4 : 10;
    if (LOW) {
      const c = document.createElement('canvas');
      c.width = c.height = t.image.width / 2;
      c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height);
      t.image = c;
    }
    tx[n] = t;
    tick();
  }),
);
await step('Loading car…');
await Promise.all([loadSport(tl, LOW, GPU.weak), loadTrafic(GPU.weak || mob || LOW), loadTrees(tl, LOW)]);
await step('Building mountains…');
buildSky(ren, scene, LOW);
plantForest(hash);
planDecor(trees);
const det = detailTex(),
  lodT = buildTerrain(scene, terrainMat(det, tx)),
  rails = buildRoad(scene, det, tx);
await step('Planting forest…');
const water = buildWater(scene, det),
  forest = buildForest(scene, ren);
const rocks = buildRocks(scene, hash, det, tx);
const grass = buildGrass(scene, det, tx, mob || LOW, GPU.weak);
water.field(grass.field);
forest.k0 = GPU.weak ? 0.78 : 1;
const suns = makeSuns(ren, scene, SUN, mob || LOW, GPU.weak),
  sun = suns.dyn,
  blobs = makeBlobs(scene);
// particule
const PN = 900,
  pp = new Float32Array(PN * 3),
  pc = new Float32Array(PN * 4),
  ps = new Float32Array(PN),
  pe = new Float32Array(PN),
  parts = [...Array(PN)].map(() => ({ l: 0, p: V(), v: V() }));
let pi = 0;
const pg = new T.BufferGeometry();
pg.setAttribute('position', new T.BufferAttribute(pp, 3));
pg.setAttribute('c', new T.BufferAttribute(pc, 4));
pg.setAttribute('s', new T.BufferAttribute(ps, 1));
pg.setAttribute('e', new T.BufferAttribute(pe, 1));
// fum și praf: fiecare pală are forma ei (zgomot care o destramă cu vârsta), luminată de soare ca o sferă; scânteile rămân puncte
const PM = new T.Points(
  pg,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { h: { value: 800 }, sun: { value: SUN }, det: { value: det } },
    vertexShader: `attribute vec4 c;attribute float s,e;uniform float h;uniform vec3 sun;varying vec4 k,w;varying vec3 L;
 void main(){k=c;float r=fract(sin(float(gl_VertexID)*12.9898)*43758.5453);vec4 m=modelViewMatrix*vec4(position,1.);float l=max(-m.z,.05);gl_PointSize=min(420.,s*h/l);if(c.a<=1.)m.xyz*=max(.08,(l-min(.9,s*.38))/l);gl_Position=projectionMatrix*m;float a=r*6.283+(r-.5)*e*2.;w=vec4(cos(a),sin(a),r*7.31,e);L=(viewMatrix*vec4(sun,0.)).xyz;}`,
    fragmentShader: `uniform sampler2D det;varying vec4 k,w;varying vec3 L;void main(){vec2 q=gl_PointCoord*2.-1.;float r2=dot(q,q);if(r2>1.)discard;if(k.a>1.){gl_FragColor=vec4(k.rgb,smoothstep(1.,.6,sqrt(r2)));return;}
 vec4 n=texture2D(det,mat2(w.x,w.y,-w.y,w.x)*q*.11+w.z);
 // flacără: miez alb-gălbui, margini roșii care se destramă, fără contur tăiat
 if(max(k.r,k.g)>1.5){float f=clamp(pow(1.-r2,1.3)*(1.35-w.w*.5)+(n.a*.65+n.r*.35-.5)*1.7*(1.-r2*.4)-.12,0.,1.);f*=smoothstep(1.,.55,r2);vec3 t=k.r>k.b?mix(vec3(.42,.07,.02),vec3(1.05,.95,.80),smoothstep(.25,.95,f)):vec3(1.);gl_FragColor=vec4(k.rgb*t,f*f*min(1.,k.a*1.2));return;}
float a=clamp((1.-r2)*1.45+(n.a*.6+n.r*.4-.5)*2.3-w.w*.45,0.,1.);a=a*a*(3.-2.*a)*k.a;if(a<.008)discard;
 vec3 N=normalize(vec3(q.x,-q.y,sqrt(1.-r2)+.25)+vec3(n.r-.5,n.a-.5,0.)*1.2);float li=clamp(dot(N,L)*.5+.5,0.,1.);gl_FragColor=vec4(max(k.r,k.g)>1.5?k.rgb:k.rgb*(vec3(.40,.47,.58)*(.55+.45*N.y)+vec3(.98,.88,.74)*li*li)*${SEARA ? '(max(k.r,k.g)>1.5?vec3(1.):vec3(.20,.21,.25))' : '1.'},a);}`,
  }),
);
PM.frustumCulled = false;
const fum = new T.Scene();
fum.matrixWorldAutoUpdate = false;
fum.add(PM);
const emit = (p, v, life, s0, s1, c, a, g = 0, y0 = null) => {
  const q = parts[(pi = (pi + 1) % PN)];
  q.y0 = y0;
  q.p.copy(p);
  q.v.copy(v);
  q.l = q.L = life;
  q.s0 = s0;
  q.s1 = s1;
  q.c = c;
  q.a = a;
  q.g = g;
};
const jit = (k) => V((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
// urme de frână
const SN = 700,
  sg = new T.BufferGeometry(),
  sp = new Float32Array(SN * 12),
  si = [];
for (let i = 0; i < SN; i++) {
  const b = i * 4;
  si.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
}
sg.setAttribute('position', new T.BufferAttribute(sp, 3));
sg.setIndex(si);
let sk = 0;
const SM = new T.Mesh(
  sg,
  new T.MeshBasicMaterial({
    color: 0x050505,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: 2,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    forceSinglePass: true,
  }),
);
SM.frustumCulled = false;
SM.renderOrder = 1;
scene.add(SM);
// sunet
let AC,
  A = {},
  SND = null,
  vme = null,
  vai = null;
const vox = new Map();
function audio() {
  if (AC) {
    AC.resume();
    return;
  }
  try {
    AC = new (self.AudioContext || webkitAudioContext)();
    const m = (A.m = AC.createGain()),
      c = AC.createDynamicsCompressor();
    c.threshold.value = -15;
    c.ratio.value = 5;
    c.attack.value = 0.004;
    c.release.value = 0.16;
    m.gain.value = 0.85;
    m.connect(c).connect(AC.destination);
    const nb = (A.nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate)),
      d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    makeSound(AC, m)
      .then((s) => {
        SND = s;
        vme = s.voice(true);
        vai = s.voice(false);
      })
      .catch((e) => console.error(e));
  } catch (e) {
    AC = null;
  }
}
const panOf = (p) => {
  const dx = p.x - cam.position.x,
    dz = p.z - cam.position.z,
    e = cam.matrixWorld.elements,
    l = Math.hypot(dx, dz);
  return l < 0.5 ? 0 : clamp((dx * e[0] + dz * e[2]) / l, -1, 1) * 0.75 * Math.min(1, l / 6);
};
const burst = (v, f, d, t = 'lowpass') => {
  if (!AC) return;
  const s = AC.createBufferSource(),
    b = AC.createBiquadFilter(),
    g = AC.createGain(),
    n = AC.currentTime;
  s.buffer = A.nb;
  b.type = t;
  b.frequency.setValueAtTime(f, n);
  b.frequency.exponentialRampToValueAtTime(f * 0.2, n + d);
  g.gain.setValueAtTime(v, n);
  g.gain.exponentialRampToValueAtTime(0.001, n + d);
  s.connect(b).connect(g).connect(A.m);
  s.start(n, Math.random());
  s.stop(n + d);
};
const horns = {};
function horn(id, on, v) {
  const h = horns[id];
  if (!AC || (!on && !h)) return;
  if (on && !h) {
    const g = AC.createGain(),
      f = AC.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1900;
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.16 * v, AC.currentTime, 0.012);
    f.connect(g).connect(A.m);
    const o = [415, 523].map((k) => {
      const q = AC.createOscillator();
      q.type = 'sawtooth';
      q.frequency.value = k;
      q.connect(f);
      q.start();
      return q;
    });
    horns[id] = { g, o };
  } else if (!on && h) {
    h.g.gain.setTargetAtTime(0, AC.currentTime, 0.03);
    h.o.forEach((q) => q.stop(AC.currentTime + 0.25));
    delete horns[id];
  }
}
// talangă
const bell = (v) => {
  if (!AC || v < 0.005) return;
  const n = AC.currentTime,
    k = 0.94 + Math.random() * 0.12;
  for (const [f, a, d] of [
    [612, 1, 0.8],
    [1427, 0.45, 0.45],
    [2260, 0.2, 0.25],
  ]) {
    const o = AC.createOscillator(),
      g = AC.createGain();
    o.frequency.value = f * k;
    g.gain.setValueAtTime(a * v, n);
    g.gain.exponentialRampToValueAtTime(0.0001, n + d);
    o.connect(g).connect(A.m);
    o.start(n);
    o.stop(n + d);
  }
};
let slow = 0;
const falling = [];
const post2 = makePost(ren, cam, SUN, mob, LOW, GPU.weak);
post2.fum = fum;
const near = (p) => clamp(1.2 - p.distanceTo(cam.position) / 90, 0, 1);
let shake = 0;
const link = {};
const deb = [];
const fx = {
  dirty() {
    suns.dirty();
  },
  rail(p, n, i) {
    rails.bend(p, n, i);
  },
  tree(t, n, i, net) {
    if (!net) link.onTree?.(t);
    const m = forest.fell(t);
    suns.dirty();
    falling.push({ m, t, ax: V(-n.z, 0, n.x), a: 0.02, w: 0.25 + i * 0.02, d: V(-n.x, 0, -n.z) });
    burst(1.1 * near(m.position), 700, 0.6);
    for (let k = 0; k < 26; k++)
      emit(
        V(t.x, t.y + 0.6 + Math.random(), t.z),
        jit(6)
          .addScaledVector(n, -3)
          .add(V(0, 2, 0)),
        1.5,
        0.07,
        0.05,
        [0.3, 0.2, 0.1],
        2,
        9.8,
      );
  },
  sparks(p, v, n) {
    for (let i = 0; i < n; i++)
      emit(
        p,
        v
          .clone()
          .multiplyScalar(0.4)
          .add(jit(5))
          .add(V(0, 2, 0)),
        0.3 + Math.random() * 0.4,
        0.05,
        0.02,
        [9, 4.5, 1.2],
        2,
        9,
      );
  },
  crash(p, n, s, gl) {
    const k = near(p);
    if (SND) SND.crash(s, k, panOf(p), gl && s > 4);
    if (s > 4 && p.distanceTo(me.p) < 4) drift.s = 0;
    if (!friends && !joc?.on && mode == 'drive' && s > 12 && p.distanceTo(me.p) < 4 && time > slowT) {
      slow = 0.9;
      slowT = time + 6;
    }
    shake = Math.max(shake, Math.min(1, s * 0.05) * k);
    this.sparks(p, n.clone().multiplyScalar(s * 0.4), Math.min(26, (s * 1.6) | 0));
    const c = Math.min(24, (s * 1.2) | 0);
    for (let i = 0; i < c; i++)
      emit(
        p,
        n
          .clone()
          .multiplyScalar(2 + Math.random() * s * 0.3)
          .add(jit(5))
          .add(V(0, 2.5, 0)),
        1.4,
        0.05 + Math.random() * 0.05,
        0.05,
        i % 2 ? [0.55, 0.65, 0.7] : [0.04, 0.04, 0.045],
        2,
        9.8,
      );
    for (let i = 0; i < 8; i++) emit(p, jit(3).add(V(0, 1, 0)), 1.4, 0.5, 2.4, [0.3, 0.28, 0.25], 0.3);
  },
  debris(m, v, n) {
    const o = m.clone();
    o.matrixAutoUpdate = true;
    m.getWorldPosition(o.position);
    m.getWorldQuaternion(o.quaternion);
    o.visible = true;
    o.traverse((q) => {
      q.castShadow = q.isMesh;
      q.layers.enable(2);
    });
    scene.add(o);
    deb.push({
      o,
      v: v
        .clone()
        .multiplyScalar(0.7)
        .addScaledVector(n, 2)
        .add(jit(3))
        .add(V(0, 3, 0)),
      w: jit(9),
    });
    if (deb.length > 40) scene.remove(deb.shift().o);
  },
};
fx.thud = (q, sp, k) => {
  const n = near(t1.set(q.x, q.y, q.z)),
    v = Math.min(1, 0.25 + sp * 0.03) * n;
  if (!SND || v < 0.01) return;
  if (k == 'metal') SND.shot(SND.B.metal[1], v * 0.6, 1.5, panOf(q), 6000);
  else burst(v * (k == 'lemn' ? 0.9 : 0.7), k == 'lemn' ? 1700 : 420, k == 'lemn' ? 0.16 : 0.3);
  if (q && sp > 8) shake = Math.max(shake, 0.12 * n);
};
const decor = buildDecor(scene, hash, fx, LOW),
  rampe = makeRampe(scene, hash, tx);
// stâlpișori de ghidare care se rup
const post = [];
{
  const g = new T.BoxGeometry(0.12, 1, 0.05).translate(0, 0.5, 0),
    c = [],
    n = g.attributes.position.count,
    m = new T.MeshStandardMaterial({ roughness: 0.6 });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying float py;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npy=position.y;');
    s.fragmentShader =
      'varying float py;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        'diffuseColor.rgb=py>.62&&py<.86?(py>.7&&py<.79?vec3(.75,.05,.02):vec3(.02)):vec3(.72);',
      );
  };
  const l = [];
  for (let i = 0; i < RN; i += 16)
    for (const s of [0, 1]) if (!road[i].rail[s] && i > 15 && i < RN - 15) l.push([road[i], (s ? 1 : -1) * 4.75]);
  const im = new T.InstancedMesh(g, m, l.length),
    q = new T.Object3D();
  l.forEach(([r, k], i) => {
    q.position.set(r.x - r.tz * k, r.h - 0.25, r.z + r.tx * k);
    q.rotation.y = Math.atan2(r.tx, r.tz);
    q.updateMatrix();
    im.setMatrixAt(i, q.matrix);
    post.push({ h: q.position.clone(), a: q.rotation.y });
  });
  im.castShadow = true;
  scene.add(im);
  const z = new T.Matrix4().makeScale(0, 0, 0);
  post.sus = (i) => {
    q.position.copy(post[i].h);
    q.rotation.y = post[i].a;
    q.updateMatrix();
    im.setMatrixAt(i, q.matrix);
    im.instanceMatrix.needsUpdate = true;
  };
  post.fall = (i) => {
    im.setMatrixAt(i, z);
    im.instanceMatrix.needsUpdate = true;
    const o = new T.Mesh(g, m);
    o.position.copy(post[i].h);
    o.rotation.y = post[i].a;
    o.castShadow = true;
    o.updateMatrixWorld();
    return o;
  };
}
// mașini
let start = 0,
  bs = 1e9;
for (let i = 0; i < RN; i++) {
  const r = road[i],
    d = Math.hypot(r.x + 40, r.z - 30) + (r.rail[1] ? 40 : 0) + Math.abs(r.h - 14) * 4;
  if (d < bs) {
    bs = d;
    start = i;
  }
}
const cols = ['#a51d1a', '#e9ebec', '#14365e', '#20262a', '#5c6b4d'];
let col = 0;
const me = new Sport(scene, det, cols[0], fx);
me.m = new Motor();
me.place(start, 2.1, 1);
// traficul: trei breakuri de familie și o mașină sport
const ai = ['#8f989e', '#5c1a16', '#c98a12', '#dcddd8'].map((c, i) => {
    const k = new (i == 2 ? Sport : Break)(scene, det, c, fx);
    k.setPlate(['CJ 21 NEA', 'BV 77 ION', 'SB 09 LAC', 'HD 14 VLD'][i]);
    k.dir = i % 2 ? 1 : -1;
    k.place(Math.round(start + ((i + 1) * RN) / 5) % RN, k.dir * 2.05, k.dir);
    k.vt = 13 + i * 2;
    return k;
  }),
  cars = [me, ...ai];
const cvel = V(),
  cvp = V();
let slowT = 0,
  sit = 0,
  joc = null;
const man = await makePerson(scene, tx);
tick();
const mp = V(),
  mv = V();
let my = 0,
  yaw = 0,
  air = false,
  vy = 0,
  mode = 'walk',
  ent = null;
const spawn = (k) => {
  const i = (start + k * 5 + RN) % RN,
    r = road[i];
  me.place(i, 2.1, 1);
  mp.set(me.p.x + 3.1 * r.tz - 4.5 * r.tx, 0, me.p.z - 3.1 * r.tx - 4.5 * r.tz);
  mp.y = heightAt(mp.x, mp.z);
  yaw = my = Math.atan2(r.tx, r.tz);
};
spawn(0);
// comenzi
const K = {},
  J = { x: 0, y: 0 },
  B = { gas: 0, brk: 0, hb: 0, flash: 0, horn: 0 };
addEventListener('keydown', (e) => {
  if (e.repeat || e.target.tagName == 'INPUT') return;
  K[e.code] = 1;
  if (e.code == 'KeyE') act();
  if (e.code == 'KeyC') view = (view + 1) % 3;
  if (e.code == 'KeyR') fix();
  if (e.code == 'KeyM') mapBig();
  if (e.code == 'KeyP') pilot();
  if ((e.code == 'KeyL' || e.code == 'KeyK') && K.KeyL && K.KeyK) joc?.racheta();
  if (e.code == 'KeyG') qNext();
  if (['Space', 'ArrowUp', 'ArrowDown', 'KeyF'].includes(e.code) && !e.ctrlKey) e.preventDefault();
});
addEventListener('keyup', (e) => (K[e.code] = 0));
addEventListener('blur', () => {
  for (const k in K) K[k] = 0;
});
for (const b in B) {
  const e = $(b);
  e.onpointerdown = (v) => {
    v.stopPropagation();
    e.setPointerCapture(v.pointerId);
    B[b] = 1;
    e.classList.add('on');
  };
  e.onpointerup =
    e.onpointercancel =
    e.onlostpointercapture =
      () => {
        B[b] = 0;
        e.classList.remove('on');
      };
}
const S = $('stick'),
  kn = S.firstElementChild;
const sj = (e) => {
  const r = S.getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / 48,
    y = (e.clientY - r.top - r.height / 2) / 48;
  const l = Math.hypot(x, y);
  if (l > 1) {
    x /= l;
    y /= l;
  }
  J.x = x;
  J.y = -y;
  kn.style.transform = `translate(${x * 38}px,${y * 38}px)`;
};
let sid = null;
S.onpointerdown = (e) => {
  e.stopPropagation();
  sid = e.pointerId;
  S.setPointerCapture(sid);
  sj(e);
};
S.onpointermove = (e) => {
  if (e.pointerId === sid) sj(e);
};
S.onpointerup = S.onpointercancel = () => {
  sid = null;
  J.x = J.y = 0;
  kn.style.transform = '';
};
S.style.pointerEvents = 'auto';
let cy = 0,
  cp = 0.2,
  drag = null,
  idle = 9;
const cv = ren.domElement;
cv.onpointerdown = (e) => {
  audio();
  drag = { i: e.pointerId, x: e.clientX, y: e.clientY };
  cv.setPointerCapture(e.pointerId);
};
cv.onpointermove = (e) => {
  if (!drag || drag.i !== e.pointerId) return;
  cy -= (e.clientX - drag.x) * 0.0055;
  cp = clamp(cp + (e.clientY - drag.y) * 0.004, -0.25, 1.2);
  drag.x = e.clientX;
  drag.y = e.clientY;
  idle = 0;
};
cv.onpointerup = cv.onpointercancel = () => (drag = null);
$('jump').onpointerdown = () => (K.jump = 1);
{
  const b = $('nt');
  b.onpointerdown = (e) => {
    e.stopPropagation();
    K.nitro = 1;
    b.classList.add('on');
  };
  b.onpointerup = b.onpointercancel = () => {
    K.nitro = 0;
    b.classList.remove('on');
  };
}
let view = 0,
  mt;
$('cam').onclick = () => (view = (view + 1) % 3);
// când fereastra e ascunsă, tace și sunetul
document.addEventListener('visibilitychange', () => {
  if (AC) document.hidden ? AC.suspend() : AC.resume();
});
const say = (t, s = 3) => {
  $('msg').textContent = t;
  $('msg').style.opacity = 1;
  clearTimeout(mt);
  mt = setTimeout(() => ($('msg').style.opacity = 0), s * 1000);
};
// Repară: mașina nouă și pusă pe banda ei, în sensul în care mergeai. Dacă ești pe jos, vine lângă tine
const fix = () => {
  if (joc?.fix()) return;
  me.repair();
  const b = mode == 'walk' ? mp : me.p,
    r = roadAt(me.p.x, me.p.z),
    far = mode == 'walk' && mp.distanceTo(me.p) > 25;
  if (far || r.i < 0 || r.l > 4 || me.up.y < 0.7 || me.p.y < WATER + 0.4) {
    let i = 0,
      d = 1e9;
    for (let k = 0; k < RT; k++) {
      const q = road[k],
        e = Math.max(0, Math.hypot(q.x - b.x, q.z - b.z) - q.w + 4.2);
      if (e < d) {
        d = e;
        i = k;
      }
    }
    const dir = me.fw.x * road[i].tx + me.fw.z * road[i].tz >= 0 ? 1 : -1;
    for (let n = 0; n < 12; n++) {
      const k = along(i, dir * n * 3),
        q = road[k],
        l = dir * (q.w > 5 ? 5.7 : 2.05),
        x = q.x - q.tz * l,
        z = q.z + q.tx * l;
      if (
        n < 11 &&
        (cars.some((c) => c !== me && Math.hypot(c.p.x - x, c.p.z - z) < 6) ||
          (mode == 'walk' && Math.hypot(mp.x - x, mp.z - z) < 3.4))
      )
        continue;
      me.place(k, l, dir);
      break;
    }
    cy = 0;
    cyaw = Math.atan2(me.fw.x, me.fw.z);
    av.set(0, 0, 0);
  }
  drift.s = 0;
  say(far ? 'Your car is waiting on the road' : 'Good as new');
};
$('fix').onclick = fix;
const door = () => V(me.DOOR[0], -COM, me.DOOR[1]).applyQuaternion(me.q).add(me.p);
function act() {
  if (!run) return;
  if (mode == 'walk' && mp.distanceTo(me.p) >= 4.2) {
    say(
      mob ? 'Too far from your car. Repair brings it to you.' : 'Too far from your car. Press R to bring it here.',
      3,
    );
    return;
  }
  if (mode == 'walk' && mp.distanceTo(me.p) < 4.2) {
    mode = 'enter';
    ent = 0;
  } else if (mode == 'drive') {
    if (me.v.length() > 4) {
      say('Stop the car first');
      return;
    }
    mode = 'exit';
    ent = 0;
    me.thr = me.str = 0;
    me.brk = 1;
    view = 0;
    man.face(true);
    burst(0.3, 1400, 0.1);
    ui();
  }
}

$('enter').onclick = act;
const auto = makeAuto({
    me,
    cars,
    hash,
    life: () => link.lf,
    say,
    beep: (k) => {
      bell(k ? 0.1 : 0.06);
    },
  }),
  pilot = () => {
    if (!run) return;
    if (mode != 'drive') {
      say('Get in the car first', 2);
      return;
    }
    auto.set(!auto.on);
  };
$('ap').onclick = pilot;
const ui = () => {
  const d = mode == 'drive';
  if (!d && auto.on) auto.set(false);
  $('ap').hidden = !d;
  for (const k of ['gas', 'brk', 'hb', 'car', 'cam', 'flash', 'horn']) $(k).hidden = !d;
  $('jump').hidden = mode != 'walk';
  $('enter').textContent = d ? 'Get out' : 'Get in';
};
// logică
const t1 = V(),
  t2 = V();
function drive(dt) {
  if (auto.on) {
    const y = K.KeyA || K.KeyD || K.ArrowLeft || K.ArrowRight || Math.abs(J.x) > 0.25,
      f = K.KeyS || K.ArrowDown || B.brk || K.Space || B.hb;
    if (y || f) auto.set(false, f ? 'Autopilot off' : 'Autopilot off');
    else if (auto.drive(dt, Math.max(B.gas, K.KeyW || K.ArrowUp ? 1 : 0))) return;
  }
  const k = (a, b) => (K[a] || K[b] ? 1 : 0);
  const g = Math.max(B.gas, k('KeyW', 'ArrowUp')),
    b = Math.max(B.brk, k('KeyS', 'ArrowDown'));
  me.str = clamp(
    k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight') - Math.sign(J.x) * Math.pow(Math.abs(J.x), 1.5),
    -1,
    1,
  );
  me.hb = B.hb || K.Space ? 1 : 0;
  me.brk = 0;
  me.thr = g;
  if (b) {
    if (me.sp > 1) {
      me.brk = 1;
      me.thr = 0;
    } else me.thr = -0.55 * b;
  } else if (g && me.sp < -1) {
    me.brk = 1;
    me.thr = 0;
  }
}

function aiDrive(c, dt) {
  const r = roadAt(c.p.x, c.p.z);
  if (r.i >= RN) r.i = c.ri || 0;
  else if (r.i >= 0) c.ri = r.i;
  if (c.dead) {
    c.thr = 0;
    c.brk = 0.6;
    c.str = 0;
    c.dt += dt;
    if (c.dt > 12 && c.p.distanceTo(cam.position) > 220) {
      c.repair();
      let i = (c.home = (c.home || 0) + (RN >> 1)) % RN;
      if (Math.hypot(road[i].x - cam.position.x, road[i].z - cam.position.z) < 200) i = (i + (RN >> 2)) % RN;
      c.place(i, c.dir * 2.05, c.dir);
      c.dead = 0;
    }
    return;
  }
  if (r.i < 0 || c.dmg > 0.12 || c.up.y < 0.5 || r.l > 9) {
    c.dead = 1;
    c.dt = 0;
    return;
  }
  const v = Math.max(0, c.sp),
    n = Math.round(3 + v * 0.28),
    q = road[(r.i + c.dir * n + RN) % RN],
    l0 = c.dir * 2.05,
    l = l0 - (r.i < RN && Math.abs(r.lat - l0) < 4 ? clamp((r.lat - l0) * 0.8, -1.4, 1.4) : 0);
  t1.set(q.x - q.tz * l - c.p.x, 0, q.z + q.tx * l - c.p.z);
  const a = Math.atan2(c.fw.z * t1.x - c.fw.x * t1.z, c.fw.x * t1.x + c.fw.z * t1.z);
  c.str = clamp(a * 2.4 * (1 + v * 0.05), -1, 1);
  const w = road[r.i % RN];
  let bend = 0;
  for (let k = 6; k < 25; k += 6) {
    const o = road[(r.i + c.dir * k + RN) % RN];
    bend = Math.max(bend, Math.abs(o.tx * w.tz - o.tz * w.tx) * Math.min(1, 14 / k));
  }
  let vt = c.vt * (1 - Math.min(0.5, bend * 0.8));
  for (const p of [...cars.map((k) => k.p), mode == 'walk' ? mp : null]) {
    if (!p || p === c.p) continue;
    t2.copy(p).sub(c.p);
    const f = t2.dot(c.fw),
      s = Math.abs(t2.x * c.fw.z - t2.z * c.fw.x);
    if (f > 0 && f < 6 + v * 1.5 && s < 1.7) vt = Math.min(vt, Math.max(0, (f - 7) * 0.7));
  }
  const e = vt - v;
  c.thr = clamp(e * 0.3, 0, 0.6);
  c.brk = e < -1 ? clamp(-e * 0.2, 0, 1) : 0;
}
function walk(dt) {
  const k = (a, b) => (K[a] || K[b] ? 1 : 0);
  let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + J.x,
    y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + J.y,
    l = Math.hypot(x, y);
  if (mode == 'enter') {
    const d = door();
    ent += dt;
    t1.copy(d).sub(mp).setY(0);
    if (t1.length() < 0.3 || ent > 2.6) {
      mode = 'in';
      ent = 0;
      mv.set(0, 0, 0);
      burst(0.3, 1400, 0.1);
      return;
    }
    t1.normalize();
    mv.lerp(t1.multiplyScalar(1.7), Math.min(1, dt * 10));
  } else {
    if (l > 1) {
      x /= l;
      y /= l;
      l = 1;
    }
    const s = l < 0.05 ? 0 : K.ShiftLeft || K.ShiftRight || Math.hypot(J.x, J.y) > 0.93 ? 4.6 : lerp(0.9, 1.9, l),
      c = Math.cos(yaw),
      n = Math.sin(yaw);
    t1.set(l ? ((n * y - c * x) / l) * s : 0, 0, l ? ((c * y + n * x) / l) * s : 0);
    mv.x = lerp(mv.x, t1.x, Math.min(1, dt * (air ? 1.5 : 9)));
    mv.z = lerp(mv.z, t1.z, Math.min(1, dt * (air ? 1.5 : 9)));
  }
  const v = Math.hypot(mv.x, mv.z);
  if (v > 0.2) {
    const a = Math.atan2(mv.x, mv.z);
    let d = ((((a - my + Math.PI) % 6.28318) + 6.28318) % 6.28318) - Math.PI;
    my += d * Math.min(1, dt * 11);
  }
  const ox = mp.x,
    oz = mp.z;
  mp.x += mv.x * dt;
  mp.z += mv.z * dt;
  const h0 = heightAt(mp.x, mp.z);
  if (h0 < WATER - 0.7 || h0 - heightAt(ox, oz) > Math.hypot(mp.x - ox, mp.z - oz) * 1.5 + 0.01) {
    mp.x = ox;
    mp.z = oz;
  }
  hash.near(mp.x, mp.z, (o) => {
    const dx = mp.x - o.x,
      dz = mp.z - o.z,
      d = Math.hypot(dx, dz),
      r = o.r + 0.25;
    if (d < r && d > 0) {
      mp.x = o.x + (dx / d) * r;
      mp.z = o.z + (dz / d) * r;
    }
  });
  for (const c of cars) {
    t1.copy(mp).sub(c.p).applyQuaternion(c.q.clone().conjugate());
    if (Math.abs(t1.y) < 2) {
      const px = c.HW + 0.22 - Math.abs(t1.x),
        pz = (t1.z > 0 ? c.HF : c.HR) + 0.24 - Math.abs(t1.z);
      if (px > 0 && pz > 0) {
        t2.set(px < pz ? Math.sign(t1.x) * px : 0, 0, px < pz ? 0 : Math.sign(t1.z) * pz).applyQuaternion(c.q);
        mp.x += t2.x;
        mp.z += t2.z;
        if (c.v.length() > 3) {
          mv.copy(c.v).multiplyScalar(0.7);
          vy = 3;
          air = true;
        }
      }
    }
  }
  const h = heightAt(mp.x, mp.z);
  if ((K.Space || K.jump) && !air && mode == 'walk') {
    vy = 4.6;
    air = true;
  }
  K.jump = 0;
  if (air) {
    vy -= 12 * dt;
    mp.y += vy * dt;
    if (mp.y <= h) {
      mp.y = h;
      air = false;
      burst(0.12, 300, 0.12);
    }
  } else if (mp.y - h > 0.5) {
    air = true;
    vy = 0;
  } else mp.y = lerp(mp.y, h, Math.min(1, dt * 22));
  const o = walk.p || 0;
  walk.p = o + v * dt * (v > 3 ? 0.75 : 1.35);
  if (!air && Math.floor(o) != Math.floor(walk.p)) burst(0.05 + 0.012 * v, 650, 0.09);
}
// urcat / coborât: ușă, apoi trecere lină în scaun
const wrap = (a) => ((((a + Math.PI) % 6.28318) + 6.28318) % 6.28318) - Math.PI,
  ez = (t) => t * t * (3 - 2 * t),
  seat = V(),
  qa = new T.Quaternion(),
  qb = new T.Quaternion();
function board(dt) {
  ent += dt;
  const fy = Math.atan2(me.fw.x, me.fw.z);
  if (idle > 0.4 && mode == 'in') yaw += wrap(fy - 0.95 - yaw) * Math.min(1, dt * 2.2);
  if (mode == 'in') {
    my += wrap(fy - Math.PI / 2 - my) * Math.min(1, dt * 8);
    me.setDoor(ez(clamp(ent < 1.75 ? ent / 0.6 : 1 - (ent - 1.75) / 0.45, 0, 1)));
    sit = ez(clamp((ent - 0.55) / 1.05, 0, 1));
    if (ent >= 2.2) {
      me.setDoor(0);
      burst(0.7, 420, 0.2);
      mode = 'drive';
      me.m.rpm = 3300;
      sit = 1;
      cy = wrap(yaw - fy);
      idle = 9;
      cp = 0.2;
      ui();
      if (!joc.on) {
        if (!friends) joc.start('cur');
        else say(mob ? 'Have a good drive!' : 'Press J for games', 5);
      }
    }
  } else {
    const d = door();
    mp.copy(d);
    mp.y = heightAt(d.x, d.z);
    my = fy - Math.PI / 2;
    me.setDoor(ez(clamp(ent < 1.75 ? ent / 0.55 : 1 - (ent - 1.75) / 0.45, 0, 1)));
    sit = 1 - ez(clamp((ent - 0.5) / 1.05, 0, 1));
    if (ent >= 2.2) {
      me.setDoor(0);
      sit = 0;
      burst(0.7, 420, 0.2);
      mode = 'walk';
      vy = 0;
      air = false;
      mv.set(0, 0, 0);
      my = fy;
      yaw = fy + cy;
      cy = 0;
      ui();
    }
  }
}
function poseOf(man, car, mp, my, sit, v, dt, air) {
  man.sit = sit;
  man.root.position.copy(mp);
  man.root.quaternion.setFromAxisAngle(V(0, 1, 0), my);
  if (sit > 0) {
    car.g.updateMatrixWorld(true);
    seat.set(...car.SEAT);
    car.in.localToWorld(seat);
    man.root.position.lerp(seat, sit);
    man.root.quaternion.slerp(car.q, sit);
  }
  man.update(dt, v, air);
  if (sit > 0.9 && car.ac) {
    const f = clamp(car.ac.dot(car.fw) / 9.81, -2.5, 2.5);
    man.B.Spine1.rotateZ(-f * 0.06);
    man.B.Neck.rotateZ(-f * 0.09);
    man.root.updateWorldMatrix(true, true);
  }
  man.drive(car, sit * sit);
}
function pose(dt) {
  const v = mode == 'walk' || mode == 'enter' ? Math.hypot(mv.x, mv.z) : 0;
  poseOf(man, me, mp, my, sit, v, dt, air);
  if ((mode == 'in' && ent < 0.6) || (mode == 'exit' && ent > 1.75)) {
    const k = Math.sin(clamp(mode == 'in' ? ent / 0.6 : (ent - 1.75) / 0.45, 0, 1) * 3.14);
    man.reach(me.HND ? me.in.localToWorld(V(...me.HND)) : me.dg.localToWorld(V(0.05, 0.88, -0.98)), k);
  }
}
const tgt = V(),
  cpos = V(),
  cfw = V(),
  cup = V();
let cyaw = 0,
  fov = 62,
  lift = 0;
function camera(dt) {
  idle += dt;
  let d, yw, pt;
  if (mode == 'drive' || mode == 'exit') {
    const s = Math.abs(me.sp);
    cfw.set(0, 0, 1).applyQuaternion(me.rq);
    const hd = Math.atan2(cfw.x, cfw.z),
      dr = me.sp > 3 ? clamp(wrap(Math.atan2(me.v.x, me.v.z) - hd), -0.85, 0.85) * 0.65 : 0;
    // stă în spatele mașinii și se uită puțin spre direcția de mers; la derapaj sau marșarier nu se mai întoarce
    cyaw += wrap(hd + dr - cyaw) * (1 - Math.exp(-dt * (s > 2 ? 5.5 : 4)));
    if (idle > 1.6 && s > 3) {
      cy = wrap(cy) * Math.exp(-dt * 2.2);
      cp = lerp(cp, 0.2, Math.min(1, dt * 2));
    }
    yw = cyaw + cy;
    const ax = clamp(me.ac.dot(cfw) / 9.81, -2, 2);
    d = (self.APROAPE || (cam.aspect < 1 ? 8.2 : 5.9)) + Math.min(1.7, s * 0.035) + clamp(ax * 0.42, -0.45, 0.7);
    pt = t1.copy(me.rp);
    pt.y += 0.95;
    fov = lerp(fov, 60 + Math.min(33, s * 0.36) + ax * 1.6, Math.min(1, dt * 4));
    if (s > 45) shake = Math.max(shake, Math.min(0.09, (s - 45) * 0.0014));
    man.face(view != 1);
    if (view) {
      {
        const e = view == 1 ? me.EYE : me.FRONT;
        cpos.set(e[0], e[1] - COM, e[2]);
      }
      cpos.applyQuaternion(me.rq).add(me.rp);
      cam.position.copy(cpos);
      cup.set(0, 1, 0).applyQuaternion(me.rq);
      t2.copy(cfw).applyAxisAngle(cup, cy);
      cam.up.copy(cup);
      cam.lookAt(
        t2
          .addScaledVector(cup, view == 1 ? -0.1 - Math.max(-0.1, cp - 0.2) * 0.8 : -0.08)
          .multiplyScalar(20)
          .add(cpos),
      );
      fin(dt);
      return;
    }
  } else {
    yaw += cy;
    cy = 0;
    yw = yaw;
    cyaw = yaw;
    d = cam.aspect < 1 ? 4.1 : 3.5;
    pt = t1.copy(mp);
    pt.y += 1.5;
    pt.x -= Math.cos(yw) * 0.4;
    pt.z += Math.sin(yw) * 0.4;
    fov = lerp(fov, 60, Math.min(1, dt * 3));
  }
  cam.up.set(0, 1, 0);
  if (tgt.distanceToSquared(pt) > 400) tgt.copy(pt);
  if (mode == 'drive') tgt.addScaledVector(me.v, dt * Math.min(1, Math.max(0, me.v.length() - 60) / 60));
  tgt.lerp(pt, 1 - Math.exp(-dt * (mode == 'drive' ? 30 : 16)));
  const c = Math.cos(cp);
  cpos.set(tgt.x - Math.sin(yw) * c * d, tgt.y + Math.sin(cp) * d, tgt.z - Math.cos(yw) * c * d);
  for (let i = 1; i <= 4; i++) {
    const f = i / 4,
      x = lerp(tgt.x, cpos.x, f),
      z = lerp(tgt.z, cpos.z, f),
      g = heightAt(x, z) + 0.35,
      yy = lerp(tgt.y, cpos.y, f);
    if (yy < g) cpos.y += (g - yy) / f;
  }
  {
    // o mașină lipită de tine nu mai acoperă imaginea: camera se ridică peste ea
    let u = 0;
    if (mode == 'drive')
      for (const c of cars) {
        if (c === me || c.g.visible === false) continue;
        const d = Math.hypot(c.rp.x - cpos.x, c.rp.z - cpos.z);
        if (d < 5.5) u = Math.max(u, (c.rp.y + 2.9 - cpos.y) * clamp((5.5 - d) / 2, 0, 1));
      }
    // la fel și una care trece între cameră și mașina ta
    if (mode == 'drive') {
      const ax = cpos.x - tgt.x,
        az = cpos.z - tgt.z,
        L2 = ax * ax + az * az;
      if (L2 > 1)
        for (const c of cars) {
          if (c === me || c.g.visible === false) continue;
          const f = clamp(((c.rp.x - tgt.x) * ax + (c.rp.z - tgt.z) * az) / L2, 0, 1);
          if (f < 0.42) continue;
          const q = Math.hypot(tgt.x + ax * f - c.rp.x, tgt.z + az * f - c.rp.z);
          if (q < 3) u = Math.max(u, ((c.rp.y + 1.35 - lerp(tgt.y, cpos.y, f)) / f) * clamp((3 - q) / 1.2, 0, 1));
        }
    }
    lift += (Math.min(4, Math.max(0, u)) - lift) * (1 - Math.exp(-dt * 7));
    cpos.y += lift;
  }
  cpos.y = Math.max(cpos.y, WATER + 0.4);
  cam.position.copy(cpos);
  cam.lookAt(tgt);
  fin(dt);
}
function fin(dt) {
  self.CAMF?.(cam);
  if (shake > 0.01) {
    const s = shake * 0.22;
    cam.position.add(jit(s));
    cam.rotation.z += (Math.random() - 0.5) * s * 0.25;
    shake *= Math.exp(-dt * 5);
  }
  if (Math.abs(cam.fov - fov) > 0.05) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}
// accelerometru și raport de accident
const av = V(),
  gf = V(),
  ad = V();
let G1 = 0,
  rep = null,
  gh = 0,
  v0 = 0,
  v1 = 0;
const drift = { s: 0, t: 0, best: 0 };
function gauge(dt) {
  ad.copy(me.v)
    .sub(av)
    .multiplyScalar(1 / dt);
  av.copy(me.v);
  if (ad.length() > 6000) return;
  gf.lerp(ad, 1 - Math.exp(-dt / 0.012));
  const g = gf.length() / 9.81,
    v = me.v.length();
  me.ac.lerp(gf, 1 - Math.exp(-dt / 0.12));
  G1 += (g - G1) * (1 - Math.exp(-dt / 0.15));
  if (!rep && g > 5 && mode == 'drive') rep = { v: Math.max(v0, v), g, m: v, t: 0 };
  if (rep) {
    rep.g = Math.max(rep.g, g);
    rep.m = Math.min(rep.m, v);
    rep.t += dt;
    if (rep.t > 0.7) {
      const k = rep.v * 3.6,
        e = (0.5 * 1950 * (rep.v * rep.v - rep.m * rep.m)) / 1000,
        c = Math.round((me.HF + me.HR - me.hf - me.hr) * 100);
      if (k > 14 && e > 12) 0;
      rep = null;
    }
  }
  gh += dt;
  if (gh > 0.05) {
    gh = 0;
    v0 = v1;
    v1 = v;
  }
}
const lin = new T.Vector3(),
  linq = new T.Quaternion();
function phys(dt) {
  let vm = 0;
  for (const c of cars) if (c === me || c.net) vm = Math.max(vm, c.v.length());
  // la viteze foarte mari pasul se împarte, ca mașina să nu sară peste ce are în față
  const n = Math.min(14, Math.max(1, Math.ceil((vm * dt) / 0.9))),
    h = dt / n;
  if (n > 1) {
    lin.copy(me.p);
    linq.copy(me.q);
    for (let k = 0; k < n; k++) {
      me.step(h);
      hash.near(me.p.x, me.p.z, (o) => me.solid(o));
      for (const c of cars) {
        if (c === me) continue;
        if (c.net) c.p.addScaledVector(c.v, h);
        carCar(me, c, h);
      }
    }
    me.p0.copy(lin);
    me.q0.copy(linq);
  }
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (c === me && n > 1) continue;
    if (c.net) {
      if (n < 2) c.p.addScaledVector(c.v, dt);
      for (let j = i + 1; j < cars.length; j++) if (!cars[j].net && !(n > 1 && cars[j] === me)) carCar(cars[j], c, dt);
      continue;
    }
    if (c !== me) c.bot ? joc.drive(c, dt) : aiDrive(c, dt);
    c.step(dt);
    if (c.bot) c.m.ev.length = 0;
    hash.near(c.p.x, c.p.z, (o) => c.solid(o));
    for (let j = i + 1; j < cars.length; j++) if (!(n > 1 && cars[j] === me)) carCar(c, cars[j], dt);
  }
  gauge(dt);
}
function effects(dt) {
  for (const c of cars) {
    const far = c.p.distanceToSquared(cam.position) > (c.net ? 90000 : 14400);
    c.wh.forEach((k) => {
      if (far || !k.on || k.off) {
        k.lx = null;
        return;
      }
      const off = k.rl > 4.4;
      if (off && Math.abs(c.sp) > 5 && Math.random() < dt * 22)
        emit(
          t1.set(k.gx, k.gy + 0.15, k.gz),
          jit(1.2)
            .addScaledVector(c.v, 0.12)
            .add(V(0, 0.8, 0)),
          1.3,
          0.35,
          2.2,
          [0.42, 0.36, 0.27],
          0.22,
        );
      const ud = VREME.w.value,
        vh = c.v.length();
      if (ud > 0.25 && !off && vh > 9 && Math.random() < dt * ud * Math.min(GPU.weak || mob ? 14 : 26, vh * 0.7))
        emit(
          t1.set(k.gx, k.gy + 0.15, k.gz),
          jit(1.6)
            .addScaledVector(c.v, 0.5)
            .add(V(0, 1 + vh * 0.03, 0)),
          0.5 + Math.random() * 0.6,
          0.3,
          1.3 + Math.min(1.6, vh * 0.035),
          [0.62, 0.68, 0.76],
          Math.min(0.2, 0.04 + vh * 0.003) * ud,
          1.5,
          k.gy,
        );
      if (k.slip > 1.2) {
        if (
          !off &&
          Math.random() > ud * 0.75 &&
          Math.random() < dt * (GPU.weak || mob ? 0.62 : 1) * (16 + k.slip * 4.5)
        )
          emit(
            t1.set(k.gx, k.gy + 0.12, k.gz),
            jit(1.1)
              .addScaledVector(c.v, 0.16)
              .add(V(0, 0.55 + Math.random() * 0.7, 0)),
            1.3 + Math.random() * 1.1,
            0.35,
            2.3 + Math.random() * 1.5,
            [0.72, 0.73, 0.75],
            Math.min(0.46, 0.08 + k.slip * 0.055),
            0,
            k.gy,
          );
        if (!off && ud < 0.4 && k.slip > 2 && Math.random() < dt * (GPU.weak || mob ? 2.2 : 4))
          emit(
            t1.set(k.gx, k.gy + 0.5, k.gz),
            jit(0.5)
              .addScaledVector(c.v, 0.1)
              .add(V(0.9, 0.55, 0.4)),
            9 + Math.random() * 6,
            1.6,
            6 + Math.random() * 3.5,
            [0.66, 0.67, 0.7],
            0.15 + Math.min(0.1, k.slip * 0.012),
            0,
            k.gy,
          );
        const wx = c.fw.z * 0.11,
          wz = -c.fw.x * 0.11;
        if (k.lx != null && Math.hypot(k.gx - k.lx, k.gz - k.lz) > 0.25) {
          sk = (sk + 1) % SN;
          const y = off ? 0.03 : 0.085;
          sp.set(
            [
              k.lx - wx,
              k.ly + y,
              k.lz - wz,
              k.lx + wx,
              k.ly + y,
              k.lz + wz,
              k.gx - wx,
              k.gy + y,
              k.gz - wz,
              k.gx + wx,
              k.gy + y,
              k.gz + wz,
            ],
            sk * 12,
          );
          sg.attributes.position.needsUpdate = true;
          k.lx = null;
        }
        if (k.lx == null) {
          k.lx = k.gx;
          k.ly = k.gy;
          k.lz = k.gz;
        }
      } else k.lx = null;
    });
    if (c.dmg > 0.45 && !far && Math.random() < dt * (c.dmg >= 1 ? 34 : 14)) {
      t1.set((Math.random() - 0.5) * 0.9, 0.95 - COM, c.sport ? -1.2 : 1.6)
        .applyQuaternion(c.q)
        .add(c.p);
      const f = c.dmg >= 1;
      emit(
        t1,
        jit(0.7).add(V(0.5, 1.8, 0)),
        2.6,
        0.4,
        2.8,
        f ? [0.15, 0.145, 0.14] : [0.5, 0.51, 0.53],
        f ? 0.27 : 0.25,
      );
      if (f) emit(t1, jit(0.5).add(V(0, 1.5, 0)), 0.55, 0.6, 0.15, [5, 1.7, 0.25], 0.7);
    }
    for (let i = 0; i < post.length; i++) {
      const p = post[i];
      if (p.hit) continue;
      const dx = p.h.x - c.p.x,
        dz = p.h.z - c.p.z;
      if (dx * dx + dz * dz < 9) {
        const f = dx * c.fw.x + dz * c.fw.z,
          s = dx * c.fw.z - dz * c.fw.x;
        if (Math.abs(f) < 2.45 && Math.abs(s) < c.HW + 0.07 && c.v.length() > 1) {
          p.hit = 1;
          fx.debris(post.fall(i), c.v.clone().multiplyScalar(1.3), V(0, 1, 0));
          c.v.multiplyScalar(0.985);
          burst(0.4 * near(p.h), 1500, 0.15);
        }
      }
    }
  }
  // stâlpișorii doborâți sunt puși la loc după un minut, când ești departe
  if ((fr & 127) == 0)
    for (let i = 0; i < post.length; i++) {
      const p = post[i];
      if (p.hit && time - (p.t0 ??= time) > 60 && p.h.distanceToSquared(cam.position) > 40000) {
        p.hit = 0;
        p.t0 = null;
        post.sus(i);
      }
    }
  for (const d of deb) {
    if (d.s) continue;
    d.v.y -= 9.8 * dt;
    d.o.position.addScaledVector(d.v, dt);
    d.o.rotation.x += d.w.x * dt;
    d.o.rotation.y += d.w.y * dt;
    d.o.rotation.z += d.w.z * dt;
    const h = heightAt(d.o.position.x, d.o.position.z) + 0.08;
    if (d.o.position.y < h) {
      d.o.position.y = h;
      d.v.y *= -0.35;
      d.v.multiplyScalar(0.6);
      d.w.multiplyScalar(0.5);
      if (d.v.length() < 0.6) {
        d.s = 1; // piesa se culcă pe latura ei cea mai lată
        let m = null;
        d.o.traverse((q) => {
          if (!m && q.isMesh && q.geometry) m = q;
        });
        if (m) {
          m.geometry.boundingBox ?? m.geometry.computeBoundingBox();
          const z = m.geometry.boundingBox.getSize(V()),
            a = z.x < z.y && z.x < z.z ? V(1, 0, 0) : z.y < z.z ? V(0, 1, 0) : V(0, 0, 1);
          d.o.updateMatrixWorld();
          const w = a.applyQuaternion(m.getWorldQuaternion(d.o.quaternion.clone())).normalize();
          if (w.y < 0) w.negate();
          d.o.quaternion.premultiply(
            new T.Quaternion().setFromUnitVectors(w, normalAt(d.o.position.x, d.o.position.z, V())),
          );
        }
      }
    }
  }
  for (const f of falling) {
    if (f.done) continue;
    f.w += dt * 1.5 * Math.sin(f.a);
    f.a += f.w * dt;
    const g = heightAt(f.t.x + f.d.x * 5, f.t.z + f.d.z * 5) - f.t.y,
      mx = 1.5 - Math.atan2(g, 5);
    if (f.a >= mx) {
      f.a = mx;
      if (f.w > 0.5) {
        burst(0.9 * near(f.m.position), 300, 0.5);
        shake = Math.max(shake, 0.3 * near(f.m.position));
        for (let k = 0; k < 14; k++)
          emit(
            V(
              f.t.x + f.d.x * k * 0.6,
              heightAt(f.t.x + f.d.x * k * 0.6, f.t.z + f.d.z * k * 0.6) + 0.3,
              f.t.z + f.d.z * k * 0.6,
            ),
            jit(2),
            1.6,
            0.8,
            3,
            [0.36, 0.33, 0.26],
            0.25,
          );
      }
      f.w *= -0.18;
      if (Math.abs(f.w) < 0.05) f.done = 1;
    }
    f.m.quaternion.setFromAxisAngle(f.ax, f.a);
  }
  let live = 0;
  for (let i = 0; i < PN; i++) {
    const q = parts[i];
    if (q.l <= 0) {
      ps[i] = 0;
      continue;
    }
    live = 1;
    q.l -= dt;
    q.v.y -= q.g * dt;
    if (!q.g) {
      const f = 1 - dt * 0.9;
      q.v.x = (q.v.x - 0.45) * f + 0.45;
      q.v.z = (q.v.z - 0.2) * f + 0.2;
      q.v.y *= q.L > 8 ? 1 - dt * 0.35 : f;
    }
    q.p.addScaledVector(q.v, dt);
    const t = 1 - Math.max(0, q.l) / q.L,
      j = i * 3,
      k = i * 4;
    pp[j] = q.p.x;
    pp[j + 1] = q.p.y;
    pp[j + 2] = q.p.z;
    ps[i] = lerp(q.s0, q.s1, q.g ? t : Math.sqrt(t));
    pe[i] = t;
    if (q.y0 != null) pp[j + 1] = q.p.y = Math.max(q.p.y, q.y0 + ps[i] * 0.3);
    pc[k] = q.c[0];
    pc[k + 1] = q.c[1];
    pc[k + 2] = q.c[2];
    pc[k + 3] = q.a > 1 ? 2 : q.a * (q.y0 != null ? Math.pow(1 - t, 1.5) : 1 - t) * Math.min(1, t * 8);
  }
  PM.visible = !!live;
  if (live) {
    const A = pg.attributes;
    A.position.needsUpdate = A.c.needsUpdate = A.s.needsUpdate = A.e.needsUpdate = true;
  }
  if (SND) {
    const drv = mode == 'drive',
      s = drv ? me.v.length() : 0,
      m = me.m,
      dirt = me.wh.some((k) => k.on && k.rl > 4.6) ? 1 : 0,
      cp = cam.position;
    for (const e of m.ev.splice(0))
      if (drv) {
        if (e == 'up' || e == 'dn') {
          SND.shift(e == 'up', m.load, view == 1 ? 0.5 : 0.8);
          if ((e == 'up' && m.load > 0.4) || (e == 'dn' && Math.random() < 0.5)) me.bang();
          if (e == 'up' && me.thr > 0.5) shake = Math.max(shake, 0.1);
        }
      }
    vme.upd({
      rpm: m.rpm,
      load: m.load,
      v: s,
      slip: me.slip,
      dirt,
      vol: drv ? (view == 1 ? 0.62 : 0.8) : 0,
      pn: 0,
      dop: 1,
      muf: view == 1 ? 2300 : 15000,
      boost: m.boost,
    });
    const at = (vx, c, m, k) => {
      const d = c.p.distanceTo(cp),
        vr = clamp(
          ((c.v.x - (drv ? me.v.x : 0)) * (c.p.x - cp.x) + (c.v.z - (drv ? me.v.z : 0)) * (c.p.z - cp.z)) /
            Math.max(d, 1),
          -150,
          150,
        );
      vx.upd({
        rpm: m.rpm,
        load: m.load,
        v: c.v.length(),
        slip: c.slip,
        dirt: 0,
        vol: k * Math.min(1, 7 / (3 + d)) * clamp(1.3 - d / 260, 0, 1),
        pn: panOf(c.p),
        dop: 343 / (343 + vr),
        muf: Math.max(1200, 15000 - d * 70),
        boost: 0,
      });
    };
    let q = null,
      qd = 1e9;
    for (const c of cars) {
      if (c === me) continue;
      if (c.net && !ai.includes(c)) {
        if (!vox.has(c)) vox.set(c, SND.voice(false));
        at(vox.get(c), c, c.mm || { rpm: 950, load: 0 }, 0.95);
      } else {
        const d = c.p.distanceToSquared(cp);
        if (d < qd) {
          qd = d;
          q = c;
        }
      }
    }
    for (const [c, v] of vox)
      if (!cars.includes(c)) {
        v.stop();
        vox.delete(c);
      }
    if (q) at(vai, q, { rpm: 1300 + q.v.length() * 62, load: 0.15 + q.thr * 0.3 }, 0.5);
    else vai.upd({ rpm: 950, load: 0, v: 0, slip: 0, dirt: 0, vol: 0, pn: 0, dop: 1, muf: 9000 });
    SND.wind(s, view == 1 ? 0.45 : 0.8);
    if (me.scrape > 2 && time > scT) {
      scT = time + 0.09;
      SND.shot(SND.B.metal[(Math.random() * 3) | 0], 0.2 * near(me.p), 1.4 + Math.random() * 0.5, panOf(me.p), 5200);
    }
  }
}
let scT = 0;
// Harta: teren desenat o singură dată, drumul ca linie, apoi jucătorii. Clic sau M o mărește
const MC = $('map'),
  mx = MC.getContext('2d');
let mbig = false,
  mT = 0;
const mapBig = () => {
  mbig = !mbig;
  MC.classList.toggle('big', mbig);
  mT = 0;
};
MC.onclick = mapBig;
MC.onpointerdown = (e) => e.stopPropagation();
const mimgs = [GA, GB].map((G) => {
  const mimg = document.createElement('canvas'),
    { H, SH, w: W, nz } = G;
  mimg.width = W;
  mimg.height = nz + 1;
  const x = mimg.getContext('2d'),
    d = x.createImageData(W, nz + 1);
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i,
        h = H[k],
        a = H[j * W + Math.min(W - 1, i + 1)] - h,
        b = H[Math.min(nz, j + 1) * W + i] - h,
        sl = Math.hypot(a, b) / CS,
        li = clamp(1 + (a * 0.6 - b * 0.6) * 0.09, 0.55, 1.4) * (0.72 + 0.28 * SH[k]),
        rk = clamp((sl - 0.45) * 3 + (h - 150) / 120, 0, 1),
        sn = clamp((h - 235) / 50, 0, 1) * (1 - clamp(sl - 0.8, 0, 1));
      let c =
        h < WATER
          ? [74, 124, 150]
          : [
              lerp(lerp(112, 150, rk), 238, sn) * li,
              lerp(lerp(134, 146, rk), 242, sn) * li,
              lerp(lerp(84, 138, rk), 248, sn) * li,
            ];
      d.data.set([c[0], c[1], c[2], 255], k * 4);
    }
  x.putImageData(d, 0, 0);
  return { mimg, G };
});
const rpath = new Path2D(),
  hpath = new Path2D();
for (let i = 0; i < RN; i++) i ? rpath.lineTo(road[i].x, road[i].z) : rpath.moveTo(road[i].x, road[i].z);
rpath.closePath();
hpath.moveTo(road[0].x, road[0].z);
hpath.lineTo(PAD.x, PAD.z);
hpath.arc(PAD.x, PAD.z, PAD.r - 6, Math.PI, Math.PI * 3);
function drawMap() {
  const s = MC.clientWidth;
  if (!s) return;
  const dp = Math.min(2, devicePixelRatio),
    n = Math.round(s * dp);
  if (MC.width !== n) MC.width = MC.height = n;
  const c = mode == 'drive' || mode == 'exit',
    P = c ? me.rp : mp,
    th = c ? Math.atan2(me.fw.x, me.fw.z) : yaw,
    ph = mbig ? 0 : th + Math.PI,
    z = mbig ? s / 1500 : s / (300 + (c ? Math.abs(me.sp) * 5 : 0)),
    ox = mbig && P.x < 620 ? 0 : P.x,
    oz = mbig && P.x < 620 ? 0 : P.z,
    cs = Math.cos(ph),
    sn = Math.sin(ph);
  mx.setTransform(dp, 0, 0, dp, 0, 0);
  mx.fillStyle = '#8b9184';
  mx.fillRect(0, 0, s, s);
  mx.translate(s / 2, s / 2);
  mx.rotate(ph);
  mx.scale(z, z);
  mx.translate(-ox, -oz);
  for (const { mimg, G } of mimgs) mx.drawImage(mimg, G.x0 - CS / 2, G.z0 - CS / 2, G.w * CS, (G.nz + 1) * CS);
  mx.lineJoin = 'round';
  mx.strokeStyle = '#2b3338';
  mx.lineWidth = Math.max(11, 7 / z);
  mx.stroke(rpath);
  mx.lineWidth = Math.max(20, 8 / z);
  mx.stroke(hpath);
  mx.strokeStyle = '#f4f1e6';
  mx.lineWidth = Math.max(15, 5 / z);
  mx.stroke(hpath);
  mx.lineWidth = Math.max(7, 4 / z);
  mx.stroke(rpath);
  mx.setTransform(dp, 0, 0, dp, 0, 0);
  if (SEARA) {
    mx.fillStyle = '#0a122466';
    mx.fillRect(0, 0, s, s);
  }
  mx.setTransform(dp, 0, 0, dp, (dp * s) / 2, (dp * s) / 2);
  const at = (x, y, edge) => {
      const a = (x - ox) * z,
        b = (y - oz) * z;
      let u = cs * a - sn * b,
        v = sn * a + cs * b;
      const m = s / 2 - 9,
        l = mbig ? Math.max(Math.abs(u), Math.abs(v)) : Math.hypot(u, v);
      if (l > m) {
        if (!edge) return null;
        u *= m / l;
        v *= m / l;
      }
      return [u, v];
    },
    dot = (p, r, col, edge, t) => {
      const q = at(p.x, p.z, edge);
      if (!q) return;
      mx.beginPath();
      mx.arc(q[0], q[1], r, 0, 7);
      mx.fillStyle = col;
      mx.fill();
      mx.lineWidth = 2;
      mx.strokeStyle = '#fff';
      mx.stroke();
      if (t) {
        mx.font = '700 13px "Barlow Condensed",sans-serif';
        mx.textAlign = 'center';
        mx.lineWidth = 3;
        mx.strokeStyle = '#000a';
        mx.strokeText(t, q[0], q[1] - r - 5);
        mx.fillStyle = '#fff';
        mx.fillText(t, q[0], q[1] - r - 5);
      }
    };
  if (mbig) {
    const nm = (x, y, t) => {
        const q = at(x, y, false);
        if (!q) return;
        mx.font = '700 17px "Barlow Condensed",sans-serif';
        mx.textAlign = 'center';
        mx.lineWidth = 4;
        mx.strokeStyle = '#0009';
        const u = clamp(q[0], -s / 2 + 62, s / 2 - 62);
        mx.strokeText(t, u, q[1]);
        mx.fillStyle = '#fff';
        mx.fillText(t, u, q[1]);
      },
      v = decor.spots.find((c) => c.k == 'biserica');
    if (v) nm(v.x, v.z - 30, 'Satul');
    nm(-40, 30, 'Lacul');
    nm(XA + 190, -34, 'Drumul rapid');
    nm(PAD.x, PAD.z - 98, 'Drift pad');
  }
  for (const a of link.herd || []) dot(a, 3, '#8a5a2b');
  for (const q of rampe) dot(q, 3, '#ff9a2e');
  for (const q of joc?.RD.L || []) dot(q, 3, '#ffffff');
  for (const [p, c] of joc.dots()) dot(p, 6, c, true);
  for (const k of ai) if (cars.includes(k) && !k.bot && !k.bar?.visible) dot(k.p, 3.5, '#5c666c');
  if (!c) dot(me.p, 5.5, '#' + me.mat.color.getHexString(), true, mp.distanceTo(me.p) > 40 ? 'Your car' : '');
  for (const f of link.net?.others?.() || []) dot(f.p, 6, f.col, true, f.nm);
  const q = at(P.x, P.z, true);
  mx.translate(q[0], q[1]);
  mx.rotate(mbig ? Math.PI - th : 0);
  mx.beginPath();
  mx.moveTo(0, -10);
  mx.lineTo(7, 8);
  mx.lineTo(0, 4);
  mx.lineTo(-7, 8);
  mx.closePath();
  mx.fillStyle = '#e8462a';
  mx.fill();
  mx.lineWidth = 2;
  mx.strokeStyle = '#fff';
  mx.stroke();
}
// Calitate: țintește frecvența ecranului și coboară rezoluția și detaliile doar cât e nevoie
const QN = ['Auto', 'Smooth', 'Ultra'];
let qm = 0,
  ql = GPU.weak ? 0.36 : mob ? 0.45 : 0.85,
  nd = 100,
  hold = 10,
  lastDrop = 0,
  ft = 0,
  lt = 0,
  fps = 0;
try {
  qm = +(localStorage.getItem('grafica') || 0) % 3;
} catch (e) {}
const setQ = (v) => {
  ql = clamp(v, [GPU.weak ? 0.06 : 0.2, 0, 1][qm], 1);
  post2.rs =
    qm == 2
      ? 1
      : GPU.weak && !mob
        ? Math.min(1, lerp(0.6, 1, ql / 0.8))
        : ql < 0.8
          ? lerp(0.5, 0.92, ql / 0.8)
          : lerp(0.92, 1, (ql - 0.8) * 5);
  post2.hs = mob ? 0.8 : 1;
  // placă integrată: imaginea finală rămâne sub 1,5 milioane de pixeli, restul îl mărește browserul
  {
    const p =
      GPU.weak && !mob && qm != 2
        ? clamp(Math.sqrt(1.5e6 / (innerWidth * innerHeight)), 0.7, prMax) * (ql < 0.13 ? 0.85 : 1)
        : prMax;
    if (!self.PRFIX && Math.abs(p - ren.getPixelRatio()) > 0.02) {
      pr = p;
      ren.setPixelRatio(p);
    }
  }
  post2.ao = ql > (mob ? 0.7 : 0.18);
  grass.count(lerp(0.28, 1, ql));
  nd = lerp(mob ? 30 : 40, mob ? 60 : 106, ql);
};
{
  const b = $('ob');
  b.textContent = SEARA ? 'Time: Night' : 'Time: Day';
  b.onclick = () => {
    try {
      localStorage.setItem('ora', SEARA ? 'zi' : 'seara');
    } catch (e) {}
    location.reload();
  };
}
dupaFit = () => setQ(ql);
const qNext = () => {
  qm = (qm + 1) % 3;
  try {
    localStorage.setItem('grafica', qm);
  } catch (e) {}
  $('qb').textContent = 'Graphics: ' + QN[qm];
  setQ(qm == 2 ? 1 : ql);
  hold = 6;
  if (run) say('Graphics: ' + QN[qm], 2);
};
$('qb').textContent = 'Graphics: ' + QN[qm];
$('qb').onclick = qNext;
// frecvența ecranului: la încărcare cadrele sunt rare, deci se presupune 60 Hz și se corectează din mers
let podea = 0;
const rec = [];
function pace(raw) {
  rec.push(raw);
  if (rec.length > 90) {
    rec.sort((a, b) => a - b);
    const q = rec[18];
    rec.length = 0;
    if (q < rf * 0.93) rf = Math.max(2.7, q);
  }
  if (raw > 60 || time < 2.5 || (run && time - runT < 2)) return;
  ft += raw;
  if (++lt < 40) return;
  const m = ft / lt,
    tg = GPU.weak || mob ? Math.max(rf, qm == 1 ? 8.3 : 11.5) : rf;
  ft = lt = 0;
  fps = 1000 / m;
  if (qm == 2) return;
  if (m > tg * 1.18 && ql <= (GPU.weak ? 0.065 : 0.21) && Math.abs(m - 33.35) < 0.7) {
    if (++podea > 2) {
      rf = 33.4;
      podea = 0;
      hold = 5;
      lastDrop = time - 9;
      setQ(0.36);
    }
    return;
  }
  podea = 0;
  if (m > tg * 1.18) {
    hold = time - lastDrop < 14 ? Math.min(90, hold * 2) : 10;
    lastDrop = time;
    setQ(ql - (m > tg * 1.7 ? 0.2 : 0.09));
  } else if (m < tg * 1.07 && ql < 1 && time - lastDrop > hold) {
    lastDrop = time - hold + 5;
    setQ(ql + 0.06);
  }
}
let run = false,
  runT = 0,
  time = 0,
  last = 0,
  acc = 0,
  fr = 0,
  hudT = 0;
const HZ = 1 / 240;
const pf = { t: -1, k: 0, m: 0, top: 0 };
try {
  pf.top = +localStorage.getItem('vmax') || 0;
} catch (e) {}
let tachT = 0,
  tl0 = '',
  tg0 = '',
  tv0 = '';
// cronometru de tur în jurul lacului: 12 sectoare la rând, în oricare sens; cine se întoarce din drum o ia de la capăt
const tur = { s: -1, d: 0, n: 0, t: -1, best: 0, nr: 0, ult: 0 },
  mmss = (t) => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0').replace('.', ',');
try {
  tur.best = +localStorage.getItem('tur') || 0;
} catch (e) {}
function turul(dt) {
  if (tur.t >= 0) tur.t += dt;
  const r = roadAt(me.p.x, me.p.z);
  if (r.i < 0 || r.i >= RN || r.l > 14) return;
  const s = Math.floor((((r.i - start + RN) % RN) / RN) * 12),
    o = tur.s;
  if (s === o) return;
  tur.s = s;
  if (o < 0) {
    tur.t = 0;
    return;
  }
  const q = (s - o + 12) % 12,
    g = q == 1 ? 1 : q == 11 ? -1 : 0;
  if (!g) {
    tur.t = -1;
    tur.d = 0;
    tur.n = 0;
  } else if (g !== tur.d) {
    if (tur.d) tur.t = -1;
    tur.d = g;
    tur.n = 1;
  } else tur.n++;
  if ((g == 1 && s == 0) || (g == -1 && s == 11)) {
    if (tur.n >= 12 && tur.t > 0) {
      const t = tur.t,
        rec = !tur.best || t < tur.best;
      tur.ult = t;
      tur.nr++;
      0;
      if (rec) {
        tur.best = t;
        try {
          localStorage.setItem('tur', t.toFixed(3));
        } catch (e) {}
      }
    }
    tur.t = 0;
    tur.n = 0;
  }
}
function tach() {
  const m = me.m,
    p = clamp(m.rpm / 9000, 0, 1),
    a = (p * 75).toFixed(1),
    g = m.g < 0 ? 'R' : me.dmg >= 1 || (Math.abs(me.sp) < 0.6 && !me.thr) ? 'N' : '' + m.g,
    v = '' + Math.round(Math.abs(me.sp) * 3.6);
  if (a !== tl0) {
    tl0 = a;
    $('tv').setAttribute('stroke-dasharray', a + ' 100');
    $('tv').setAttribute('stroke', m.rpm > 7600 ? '#ff3b1f' : '#fff');
  }
  if (g !== tg0) {
    tg0 = g;
    $('tg').textContent = g;
    $('gear').textContent = g;
  }
  if (v !== tv0) {
    tv0 = v;
    $('ts').textContent = v;
  }
}
// reflexii: o imagine mare din mijlocul lacului și câte una mică la fiecare bucată de drum
const NL = 30,
  NH = 15,
  envK = (c) => {
    const r = roadAt(c.p.x, c.p.z);
    if (r.i >= 0)
      c.eu = r.i < RN ? ((r.i + r.t) / RN) * NL : NL + Math.min(0.9999, (r.i + r.t - RN) / (RT - 1 - RN)) * (NH - 1);
    const u = c.eu || 0,
      a = Math.floor(u),
      f = u - a;
    return { a, b: u < NL ? (a + 1) % NL : Math.min(a + 1, EN.n - 1), k: clamp((f - 0.15) / 0.7, 0, 1) };
  };
let sonda = null;
async function reflexii() {
  const soft = GPU.soft && !self.SONDE,
    off = () => {
      const hid = [man.root, PM, SM, ...cars.map((c) => c.g)].filter((o) => o.visible);
      for (const o of hid) o.visible = false;
      grass.vis(false);
      return () => {
        grass.vis(true);
        for (const o of hid) o.visible = true;
      };
    };
  const P = makeProbes(ren, scene, (p, d) => {
      lodT(p);
      rocks(p);
      rails.near(p);
      decor.near(p);
      forest.lod(p, 26, d, 0);
    }),
    c = V(-40, WATER + 5, 30);
  let on = off(),
    lasa = false;
  try {
    water.vis(false);
    water.probe(P.cube(c, LOW || soft ? 192 : GPU.weak || mob ? 640 : 1024, soft ? 1 : 2, true).texture, c);
    water.vis(true);
    if (!LOW && !soft) {
      const n = mob ? 64 : 128,
        L = [];
      for (let i = 0; i < NL + NH; i++) {
        const l = i < NL,
          r =
            road[
              l
                ? Math.round((i / NL) * RN) % RN
                : Math.min(RT - 1, RN + Math.round(((i - NL) / (NH - 1)) * (RT - 1 - RN)))
            ],
          e = i == NL + NH - 1,
          p = e ? V(PAD.x, PAD.h + 1.2, PAD.z) : V(r.x, r.h + 1.15, r.z);
        L.push({ t: EN.def, p, a: Math.atan2(r.tz, r.tx) });
      }
      // întâi cele de lângă start; restul se fac pe rând, câte o șesime de imagine, cât ești în meniu sau conduci
      const Q = [...L];
      const nx = () => {
        const f = run && mode == 'drive' ? me.p : road[start];
        let b = 0,
          d = 1e18;
        Q.forEach((q, i) => {
          const e = (q.p.x - f.x) ** 2 + (q.p.z - f.z) ** 2;
          if (e < d) {
            d = e;
            b = i;
          }
        });
        return Q.splice(b, 1)[0];
      };
      for (let i = 0; i < 3; i++) {
        const q = nx();
        q.t = P.env(q.p, n);
        await step('Preparing reflections…');
      }
      EN.list = L;
      EN.n = L.length;
      lasa = true;
      let q = null,
        f = null;
      sonda = () => {
        if (!q) {
          if (!Q.length) {
            P.end();
            sonda = null;
            return;
          }
          q = nx();
          f = P.pasi(q.p, n);
        }
        const b = off();
        try {
          const t = f();
          if (t) {
            q.t = t;
            q = null;
          }
        } finally {
          b();
          lodT(cam.position);
          rocks(cam.position);
          rails.near(cam.position);
          decor.near(cam.position);
          forest.lod(cam.position, nd, t2.set(0, 0, -1).applyQuaternion(cam.quaternion).clone(), time);
        }
      };
    }
  } finally {
    water.vis(true);
    if (!lasa) P.end();
    on();
  }
}
const BS = {
  vaca: [1.25, 2.7, 0.4],
  cal: [1.15, 2.7, 0.5],
  oaie: [0.85, 1.45, 0.3],
  capra: [0.75, 1.35, 0.3],
  caprioara: [0.75, 1.5, 0.4],
  caine: [0.55, 1.1, 0.2],
  gasca: [0.5, 0.7, 0.15],
};
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last,
    dt = Math.min(0.05, raw / 1000 || 0.016);
  last = now;
  time += dt;
  let al = 1;
  const k = slow > 0 ? 0.3 : 1;
  if (run) {
    if (mode == 'drive') drive(dt);
    else {
      me.brk = me.v.length() > 0.3 ? 0.5 : 0;
      me.thr = 0;
      if (mode == 'in' || mode == 'exit') board(dt);
      else walk(dt);
    }
    if (slow > 0) slow -= dt;
    acc = Math.min(acc + dt * k, 0.06);
    while (acc >= HZ) {
      phys(HZ);
      acc -= HZ;
    }
    al = acc / HZ;
    if (mode == 'drive') {
      if (me.dmg >= 1 && !me.told) {
        me.told = 1;
        if (!joc?.auto) say('Car destroyed. Press ' + (mob ? 'Repair.' : 'R.'), 6);
      }
      if (me.dmg < 1) me.told = 0;
      if (me.up.y < 0.3 && me.v.length() < 1 && !me.tip) {
        me.tip = 1;
        say('You flipped over. Press ' + (mob ? 'Repair.' : 'R.'), 5);
      }
      if (me.up.y > 0.6) me.tip = 0;
      if (!joc?.on) {
        if (me.ground === 0 && me.v.length() > 12) me.aer = (me.aer || 0) + dt;
        else {
          if (me.aer > 0.45 && me.ground > 1) joc?.castig(me.aer * 90, 'Jump');
          me.aer = 0;
        }
      }
      const b = Math.abs(me.beta),
        v = me.v.length();
      if (b > 0.19 && v > 6 && me.ground > 2) {
        drift.s += b * v * dt * 14;
        drift.t = 0;
      } else if (drift.s) {
        drift.t += dt;
        if (drift.t > 0.9) {
          if (drift.s > 150) {
            const n = Math.round(drift.s),
              rec = n > drift.best;
            if (rec) drift.best = n;
            if (!joc?.on) joc?.castig(Math.min(1200, n * 0.05), 'Drift');
          }
          drift.s = 0;
        }
      }
    }
    // căzut în lac: după câteva clipe ești scos la drum
    if (mode == 'drive' && me.p.y < WATER - 0.35 && me.v.length() < 4) {
      if ((me.uda = (me.uda || 0) + dt) > 2.5) {
        me.uda = 0;
        fix();
        say('Pulled you out of the water', 3);
      }
    } else me.uda = 0;
    if (
      mode == 'drive' &&
      (me.p.x > 1000 ? Math.abs(me.p.z) > 236 || me.p.x > 5460 : Math.max(-me.p.x, Math.abs(me.p.z)) > 965)
    ) {
      fix();
      say('Edge of the map. Back on the road.', 4);
    }
    if (mode == 'drive' || mode == 'in') {
      if (view == 1 || me.lv === 0) me.dash(me.m, Math.abs(me.sp) * 3.6);
    }
    if (mode == 'drive') {
      turul(dt * k);
      tachT += dt;
      if (tachT > 0.016) {
        tachT = 0;
        tach();
      }
      const v = Math.abs(me.sp) * 3.6;
      if (v < 2) {
        pf.t = 0;
        pf.k = 0;
      } else if (pf.t >= 0) {
        pf.t += dt * k;
        const g = [100, 200, 300, 400][pf.k];
        if (v >= g) {
          0;
          if (++pf.k > 3) pf.t = -1;
        }
      }
      pf.m = Math.max(pf.m, v);
      if (v < pf.m - 6) {
        if (pf.m > pf.top + 1 && pf.m > 150) {
          pf.top = pf.m;
          0;
          try {
            localStorage.setItem('vmax', Math.round(pf.m));
          } catch (e) {}
        }
        pf.m = v;
      }
    }
    if ((hudT += dt) > 0.05) {
      hudT = 0;
      const d = mode == 'drive';
      $('tach').toggleAttribute('hidden', !d);
      {
        const a = d && auto.on;
        $('apl').hidden = !a;
        $('ap').classList.toggle('on', !!a);
        if (a) $('apl').lastChild.textContent = Math.round(auto.lim * 3.6);
      }
      if (d) {
        $('kmh').textContent = Math.round(Math.abs(me.sp) * 3.6);
        $('dmg').classList.toggle('ok', me.dmg < 0.01);
        $('dmg').firstChild.style.width = me.dmg * 100 + '%';
      }
      $('fps').textContent = [
        fps ? Math.round(fps) + ' fps' : '',
        d && tur.t > 3 && tur.n > 1 && !joc?.on
          ? 'tur ' + Math.floor(tur.t / 60) + ':' + String(Math.floor(tur.t % 60)).padStart(2, '0')
          : '',
        joc ? joc.bani : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const n = d || (mode == 'walk' && mp.distanceTo(me.p) < 4.2);
      $('enter').hidden = !n || (d && me.v.length() > 4);
    }
  }
  me.flash = mode == 'drive' && (K.KeyF || B.flash || auto.fl) ? 1 : 0;
  me.horn = mode == 'drive' && (K.KeyH || B.horn || auto.horn) ? 1 : 0;
  horn('eu', me.horn, 1);
  vreme.upd(
    dt,
    cam.position,
    cvel.copy(cam.position).sub(cvp).divideScalar(Math.max(dt, 0.004)),
    mode == 'drive' && view == 1,
    friends,
  );
  cvp.copy(cam.position);
  VREME.t.value = time % 1000;
  if (run) joc.upd(dt, now);
  link.net?.update(dt);
  for (const c of cars) {
    const d = c.p.distanceToSquared(cam.position);
    c.int.visible = c === me || d < (c.DI || 3600);
    c.kg.visible = d < (c.DK || 32400);
    c.lod(d);
    c.anim(dt * k, al);
    if (c.ms && EN.n && d < 90000) envAt(c.ms.U, c.p, envK(c));
  }
  pose(dt);
  link.net?.pose(dt, cam);
  link.life?.(dt, cam);
  if (run) camera(dt);
  else {
    const mr = cam.aspect < 1 ? 8.6 : 6.3,
      a = time * 0.07 + 2.2,
      q = me.rp;
    cam.position.set(q.x + Math.sin(a) * mr, 0, q.z + Math.cos(a) * mr);
    cam.position.y = Math.max(q.y + 0.75, heightAt(cam.position.x, cam.position.z) + 0.5);
    cam.up.set(0, 1, 0);
    cam.lookAt(q.x, q.y + (innerHeight > innerWidth ? -0.5 : 0.1), q.z);
  }
  effects(dt * k);
  decor.update(dt * k, cars, cam.position, emit);
  {
    const f = run && mode != 'drive' ? mp : me.rp;
    t2.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize();
    if (suns.update(t1.copy(f), t2)) forest.cast(suns.fix.target.position, suns.fix.r);
  }
  lumi.upd(sun.target.position, cars);
  {
    // umbre moi dincolo de harta mobilă
    const f = sun.target.position,
      ox = -SUN.x / SUN.y,
      oz = -SUN.z / SUN.y;
    blobs.begin();
    const add = (p, y, o, w, l, h, m) => {
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (d < 14 || d > 260) return;
      const k = clamp((d - 14) / 8, 0, 1) * m * (0.35 + 0.65 * cellAt(p.x, p.z, 'SH'));
      blobs.add(p.x + ox * h, y, p.z + oz * h, o, w, l, k);
    };
    for (const c of cars)
      if (c.g.visible !== false && c.up.y > 0.7 && c.ground > 0)
        add(c.rp, c.rp.y - COM + 0.04, c.rq, 2.75, 5.2, 0.32, 0.78);
    const l = link.lf;
    if (l) {
      for (const o of l.people) if (o.in) add(o.p, o.p.y + 0.03, 0, 0.8, 0.8, 0.25, 0.6);
      for (const o of l.herd)
        if (o.in) {
          const b = BS[o.k] || BS.oaie;
          add(o.p, o.p.y + 0.03, o.yaw, b[0], b[1], b[2], 0.62);
        }
    }
    blobs.end();
  }
  if ((fr++ & 7) == 0) {
    lodT(cam.position);
    rocks(cam.position);
    rails.near(cam.position);
  }
  if (fr & 1) forest.lod(cam.position, nd, t2.set(0, 0, -1).applyQuaternion(cam.quaternion).clone(), time);
  forest.time(time);
  water(time);
  t2.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize().multiplyScalar(12).add(cam.position);
  grass(t2, time, cam);
  PM.material.uniforms.h.value = innerHeight * pr * 0.9;
  ren.info.autoReset = false;
  ren.info.reset();
  {
    const N = cars
      .filter((c) => c !== me && c.g.visible && c.p.distanceToSquared(cam.position) < 8100)
      .sort((a, b) => a.p.distanceToSquared(cam.position) - b.p.distanceToSquared(cam.position))
      .slice(0, 3);
    for (const c of N) c.g.updateWorldMatrix(true, false);
    post2.alte = N.map((c) => c.g);
  }
  man.id.value = 0.5;
  me.ms.U.uId.value = mode == 'walk' || mode == 'enter' ? 1 : 0.5;
  post2.render(
    scene,
    run && mode == 'drive' ? clamp((Math.abs(me.sp) - 14) * 0.005, 0, 0.24) : 0,
    time,
    slow > 0 ? 0.5 : 0,
    mode == 'walk' || mode == 'enter' ? man.root : me.g,
    raw / 1000,
  );
  if (sonda && (run ? (fr % 3 == 0 && raw < 45) || fr % 24 == 0 : true))
    try {
      sonda();
    } catch (e) {
      console.error(e);
      sonda = null;
    }
  if (run && time - mT > (mbig ? 0.05 : 0.03)) {
    mT = time;
    drawMap();
  }
  pace(raw);
}
$('cols').innerHTML = cols
  .map((c, i) => `<button style="background:${c}" aria-label="Culoare ${i + 1}" class="${i ? '' : 'on'}"></button>`)
  .join('');
[...$('cols').children].forEach(
  (b, i) =>
    (b.onclick = (e) => {
      if (e) picked = true;
      me.setColor(cols[i]);
      [...$('cols').children].forEach((x) => x.classList.toggle('on', x == b));
    }),
);
for (const c of ai) {
  c.snap();
  c.g.updateMatrixWorld(true);
}
for (const K of [Break, Sport]) {
  const l = ai.filter((c) => c instanceof K);
  if (!l.length) continue;
  poseOf(man, l[0], mp, my, 1, 0, 0, false);
  const b = man.bake(l[0]);
  for (const c of l) c.in.add(b.clone());
}
const lumi = makeLights(scene, hash, cam, GPU.weak || mob, LOW),
  vreme = makeVreme(scene, lumi, GPU.weak || mob, LOW, () => AC && A.nb && [AC, A.m, A.nb]);
post2.ploaie = vreme.mesh;
post2.ploaieS = new T.Scene();
post2.ploaieS.add(vreme.mesh);
{
  const b = $('vb');
  b.textContent = vreme.nume();
  b.onclick = () => {
    vreme.urm();
    b.textContent = vreme.nume();
  };
}
mobil(me.g);
mobil(man.root);
for (const c of ai) mobil(c.g);
fixe(scene);
setQ(ql);
await step('Preparing graphics…');
ren.setRenderTarget(post2.main);
await ren.compileAsync(scene, cam);
ren.setRenderTarget(null);
PAS.push(['reflexii', Math.round(performance.now())]);
await reflexii().catch((e) => console.error(e));
PAS.push(['gata', Math.round(performance.now())]);
self.pornit?.();
$('go').disabled = false;
$('go').textContent = 'Play';
if (LOW)
  $('net').insertAdjacentText('afterend', 'Light mode: the game stopped last time. It returns to normal by itself.');
$('go').onclick = () => {
  audio();
  if (mob) document.documentElement.requestFullscreen?.().catch(() => {});
  run = true;
  runT = time;
  $('menu').hidden = true;
  $('hud').hidden = false;
  ui();
  tgt.set(0, -999, 0);
  say('Walk to your car and press ' + (mob ? 'Get in' : 'E'), 5);
};
// joc împreună
const aiOn = (on) => {
  for (const c of ai) {
    const i = cars.indexOf(c);
    if (on && i < 0) {
      c.g.visible = true;
      cars.push(c);
    } else if (!on && i >= 0) {
      cars.splice(i, 1);
      c.g.visible = false;
    }
  }
};
let picked = false,
  slot = 0,
  moved = false,
  friends = 0;
try {
  $('nm').value = localStorage.getItem('nume') || '';
} catch (e) {}
me.setPlate($('nm').value);
$('nm').oninput = () => {
  me.setPlate($('nm').value);
  try {
    localStorage.setItem('nume', $('nm').value);
  } catch (e) {}
};
Object.assign(link, {
  me,
  mkCar: (c) => new Sport(scene, det, c, fx),
  horn,
  scene,
  det,
  fx,
  cars,
  person: () => makePerson(scene, tx),
  pose: poseOf,
  state: () => ({
    x: mp.x,
    y: mp.y,
    z: mp.z,
    yaw: my,
    v: mode == 'walk' || mode == 'enter' ? Math.hypot(mv.x, mv.z) : 0,
    sit,
    mode,
    col: '#' + me.mat.color.getHexString(),
    name: $('nm').value.trim() || 'Player ' + (slot + 1),
    tu: [tur.nr, +tur.ult.toFixed(2)],
  }),
  tur: (n, t) =>
    0 && say(`${n} finished a lap in ${mmss(t)}${tur.best && t < tur.best ? ' · faster than you!' : ''}`, 6),
  slot(i, n) {
    if (mode != 'walk') moved = true;
    if (i < 0 || i === slot || moved) return;
    slot = i;
    spawn(i);
    if (!picked) [...$('cols').children][i % cols.length].onclick(null);
  },
  players(n, up) {
    joc.players();
    if (up) say(n == 1 ? 'A friend joined!' : n + ' friends online', 4);
    else say('A player left', 3);
    if (n && !friends) aiOn(false);
    if (!n && friends) aiOn(true);
    friends = n;
  },
  status(n) {
    const t =
      n == null
        ? 'Offline. Check your connection and reload.'
        : n
          ? `${n == 1 ? '1 friend' : n + ' friends'} online`
          : 'Online. Friends on your wifi join automatically.';
    $('net').textContent = t;
    $('net').classList.toggle('off', n == null);
  },
  lost() {
    $('net').textContent = 'Connection lost, retrying…';
    if (friends) say('Reconnecting…', 2);
  },
  fell(x, z, c) {
    hash.near(x, z, (o) => {
      if (o.tree && o.r > 0 && Math.hypot(o.x - x, o.z - z) < 0.05) {
        o.r = -1;
        const n = V(c.p.x - x, 0, c.p.z - z).normalize();
        fx.tree(o, n, 15, true);
      }
    });
  },
});
link.joc = joc = makeJoc({
  hash,
  aiOn,
  me,
  ai,
  cars,
  scene,
  cam,
  emit,
  say,
  lumi,
  start,
  aiCol: ['#8f989e', '#5c1a16', '#c98a12', '#dcddd8'],
  aiPl: ['CJ 21 NEA', 'BV 77 ION', 'SB 09 LAC', 'HD 14 VLD'],
  ac: () => AC && [AC, A.m],
  run: () => run,
  mode: () => mode,
  G: () => G1,
  key: () => K.KeyN || K.nitro,
  plr: () => (mode == 'walk' ? { p: mp, v: mv } : { p: me.p, v: me.v }),
  camBack() {
    cy = 0;
    cyaw = Math.atan2(me.fw.x, me.fw.z);
    av.set(0, 0, 0);
    tgt.set(0, -999, 0);
  },
  intra() {
    if (mode != 'drive') {
      mode = 'drive';
      sit = 1;
      me.setDoor(0);
      me.m.rpm = 3300;
      idle = 9;
      cp = 0.2;
      ui();
    }
    drift.s = 0;
  },
  boom(p) {
    const k = near(p);
    if (SND) SND.crash(26, k, panOf(p), true);
    burst(1.5 * k, 240, 1.6);
    burst(1.1 * k, 1500, 0.5);
    shake = Math.max(shake, k);
    for (let i = 0; i < 46; i++)
      emit(
        p.clone().add(jit(1.5)),
        jit(17).add(V(0, 6, 0)),
        0.5 + Math.random() * 0.7,
        1.2,
        3.4,
        [9, 3.2 + Math.random() * 2, 0.6],
        0.9,
      );
    for (let i = 0; i < 34; i++)
      emit(p.clone().add(jit(2)), jit(7).add(V(0, 5, 0)), 3 + Math.random() * 3, 1.5, 6, [0.06, 0.055, 0.05], 0.55);
    fx.sparks(p, V(0, 8, 0), 40);
  },
});
startNet(link).catch(() => link.status(null));
// oamenii și animalele se încarcă după ce jocul e gata de pornit
import('./life.js')
  .then((m) =>
    m.makeLife({
      weak: GPU.weak,
      scene,
      hash,
      cars,
      fx,
      cam,
      me,
      mob,
      start,
      burst,
      near,
      bell,
      time: () => time,
      player: () => ({ p: mode == 'drive' || mode == 'exit' ? me.p : mp, car: mode == 'drive' }),
      honks: () => [...(me.horn ? [me.p] : []), ...(link.net?.others?.() || []).filter((o) => o.hn).map((o) => o.p)],
      warn: (o) => say(o.c ? 'You hit an animal!' : 'Watch out for people!', 3),
    }),
  )
  .then((l) => {
    link.life = (dt) => l.update(dt);
    link.lf = l;
    link.life && ((link.life.trimite = l.trimite), (link.life.primeste = l.primeste));
    link.herd = l.dots().map((o) => o.p);
    if (self.G) G.life = l;
  })
  .catch((e) => console.error(e));
requestAnimationFrame(frame);
if (location.port == '8123' || /^#proba/.test(location.hash))
  self.G = {
    auto,
    en: EN,
    rampe,
    get SND() {
      return SND;
    },
    VREME,
    get joc() {
      return joc;
    },
    drive,
    get fr() {
      return fr;
    },
    parts,
    tur,
    turul,
    suns,
    decor,
    forest,
    grass,
    sun,
    water,
    rocks,
    get ql() {
      return ql;
    },
    get nd() {
      return nd;
    },
    set nd(v) {
      nd = v;
    },
    roadX: { XA, XB, PAD, RT, along },
    ui,
    link,
    get friends() {
      return friends;
    },
    near: (x, z, f) => hash.near(x, z, f),
    post2,
    man,
    drift,
    fix,
    carCar,
    view: (v) => (view = v),
    get sit() {
      return sit;
    },
    set sit(v) {
      sit = v;
    },
    me,
    ai,
    cars,
    cam,
    mp,
    K,
    B,
    J,
    ren,
    road,
    scene,
    fx,
    phys,
    act,
    step: (n) => {
      for (let i = 0; i < n * 2; i++) {
        if (mode == 'drive') drive(HZ);
        phys(HZ);
      }
    },
    setQ,
    heightAt,
    roadAt,
    set mode(m) {
      mode = m;
    },
    get mode() {
      return mode;
    },
    look: (P) => {
      yaw = Math.atan2(P.x - mp.x, P.z - mp.z);
      cy = 0;
      cp = 0.1;
      idle = -99;
      tgt.set(0, -999, 0);
    },
    setCam: (a, b) => {
      cy = a;
      cp = b;
      idle = -99;
    },
  };
