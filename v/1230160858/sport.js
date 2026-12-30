// Mașina jucătorilor. Model: „Car Concept”, © Khronos Group și Darmstadt Graphics Group, după un model CC0 de UnityFan, licență CC BY 4.0.
// Modificat: piese regrupate și simplificate, siglele scoase. Tabla se strivește pe placa video, după lista de lovituri.
import * as T from 'three';
import { Car, COM, glareTex, liber } from './car.js';
import { clamp, lerp, SEARA } from './terrain.js';
import { MOB } from './umbre.js';
import { EN, envU, envGLSL } from './sonde.js';
import { Tabla, TABLA } from './tabla.js';
import { sasiu } from './sasiu.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  ND = 12,
  WR = 0.384;
let S = null;
const DEF =
    TABLA +
    `uniform float uOff;attribute vec4 cl,mt;attribute vec2 u0;varying vec4 vCl,vMt;varying vec2 vU,vT;varying float vDm,vCr;varying vec3 vO;
`,
  LEAG =
    'float pb0=floor(mt.w*255.+.5);bool lip=pb0>.5&&mod(floor(uOff/pb0),2.)>.5;float dmv,crv;vec3 poz=dfm(position,normal,dmv,crv);\n',
  // normala se calculează din tabla îndoită, nu din cea veche
  NOR =
    '#include <beginnormal_vertex>\n' +
    LEAG +
    `#ifndef FARA_NORMALE
 if(uN>0&&dmv>.004){vec3 a=normalize(abs(normal.y)<.9?cross(normal,vec3(0.,1.,0.)):cross(normal,vec3(1.,0.,0.))),b=cross(normal,a);float q1,q2;vec3 A=dfm(position+a*.018,normal,q1,q2)-poz,B=dfm(position+b*.018,normal,q1,q2)-poz,n=cross(A,B);if(dot(n,n)>1e-12)objectNormal=normalize(n);}
#endif
`,
  BEG = 'vec3 transformed=lip?vec3(0.,.5,0.):poz;vDm=dmv;vCr=crv;vO=position;vCl=cl;vMt=mt;vU=uv;vT=u0*20.005;';
const FP = `uniform sampler2D uAO,uTr,uTs,uDet;uniform vec3 uL,uAc;uniform float uDirt;varying vec4 vCl,vMt;varying vec2 vU,vT;varying float vDm,vCr;varying vec3 vO;float gTy,gAo,gDg,gDi;
float h1(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}
vec3 faceN(){return normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));}
vec3 bump(vec3 N,vec2 uv,vec3 t,float k){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec2 c=dFdx(uv),d=dFdy(uv);vec3 q=cross(b,N),r=cross(N,a),X=q*c.x+r*d.x,Y=q*c.y+r*d.y;float m=max(dot(X,X),dot(Y,Y));return m<=0.?N:normalize(N+(X*t.x+Y*t.y)*k/sqrt(m));}
`;
const CRUMP = 'if(vDm>.02)normal=normalize(mix(normal,faceN(),smoothstep(.05,.4,vDm)*.30));';
function mats(col, det) {
  const U = {
    uN: { value: 0 },
    uF: { value: null },
    uF0: { value: V(-1.2, 0, -2.05) },
    uF1: { value: V(1 / 2.4, 1 / 1.2, 1 / 4.55) },
    uOff: { value: 0 },
    uAO: { value: S.ao },
    uTr: { value: S.tr },
    uTs: { value: S.ts },
    uDet: { value: det },
    uL: { value: V(2.4, 0.5, 0) },
    uAc: { value: new T.Color(col) },
    uDirt: { value: 0 },
    uId: { value: 1 },
    ...envU(),
  };
  const inj = (m, key, f, u = U) => {
    m.envMap = EN.def;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader =
        (key == 'sticla' ? '#define FARA_CUTE\n' : '') +
        DEF +
        s.vertexShader.replace('#include <beginnormal_vertex>', NOR).replace('#include <begin_vertex>', BEG);
      s.fragmentShader = (
        key == 'sticla'
          ? f(s.fragmentShader)
          : f(s.fragmentShader).replace('#include <dithering_fragment>', 'gl_FragColor.a=uId;')
      )
        .replace('#include <common>', '#include <common>\nuniform float uId;' + FP)
        .replace('#include <envmap_physical_pars_fragment>', envGLSL());
    };
    m.customProgramCacheKey = () => 'sport-' + key;
    return m;
  };
  const wear =
    'float gr=texture2D(uDet,vec2(vO.z,vO.x+vO.y)*.55).b,g2=texture2D(uDet,vec2(vO.z,vO.y-vO.x)*1.9).r;gDg=smoothstep(.22,.80,vDm+(gr-.5)*.30);gDi=uDirt*smoothstep(1.05,.15,vO.y)*smoothstep(.25,.75,gr*.7+g2*.5+.12);gAo=vCl.a>.5?texture2D(uAO,vU).r:.72;';
  const paint = inj(
    new T.MeshPhysicalMaterial({ color: col, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.15 }),
    'vopsea',
    (f) =>
      f
        .replace(
          '#include <color_fragment>',
          wear +
            `gAo=mix(1.,gAo,.45);gTy=vMt.z*25.5;vec3 bc=gTy>15.?vec3(.013,.013,.014):diffuseColor.rgb;float g3=texture2D(uDet,vec2(vO.z*.9,(vO.x+vO.y)*7.)).b,g4=texture2D(uDet,vec2(vO.x,vO.z+vO.y)*3.1).r;
   // capota se desprinde de aripi: rostul se deschide când tabla e strivită
   if(vO.z>1.25&&vO.z<2.2&&vO.y>.58){float hx=abs(abs(vO.x)-.60-(2.2-vO.z)*.10);if(hx<.012*smoothstep(.10,.45,vDm)+.0001&&vDm>.10)discard;}
   float sg=smoothstep(.60,.78,g3)*smoothstep(.10,.45,vDm)*.55,mu=smoothstep(.30,.75,vCr+(g4-.5)*.5),sc=max(sg*step(.5,g2),mu);bc=mix(bc,bc*.62,gDg*.5);bc=mix(bc,vec3(.16,.155,.15),smoothstep(.05,.5,sc)*.75);bc=mix(bc,vec3(.44,.44,.45),smoothstep(.55,.95,sc)*.8);bc=mix(bc,vec3(.23,.185,.125)*(.6+.8*g2),gDi);diffuseColor.rgb=bc;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(gTy>15.?.36:.34,.44,gDg),.95,gDi);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=(gTy>15.?.25:.58)*(1.-gDi);')
        .replace(
          '#include <normal_fragment_maps>',
          CRUMP +
            '{float fd=length(vViewPosition);if(fd<9.){vec3 fl=vec3(h1(floor(vO*620.)),h1(floor(vO*620.)+7.),h1(floor(vO*620.)+13.))-.5;normal=normalize(normal+fl*.16*(1.-fd/9.));}}',
        )
        .replace(
          '#include <clearcoat_normal_fragment_begin>',
          '#include <clearcoat_normal_fragment_begin>\nif(vDm>.01)clearcoatNormal=normalize(mix(clearcoatNormal,faceN(),smoothstep(.05,.4,vDm)*.35));',
        )
        .replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-gDg*.55)*(1.-gDi);',
        )
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=mix(.35,1.,gAo);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=mix(.3,1.,gAo);\n#endif\n',
        ),
  );
  // tot restul: interior, mecanică, lumini, roți
  // roțile sunt rigide: același material, fără îndoire
  const [rest, roti] = [U, { ...U, uN: { value: 0 }, uOff: { value: 0 } }].map((u) =>
    inj(
      new T.MeshStandardMaterial({ envMapIntensity: 1 }),
      'rest',
      (f) =>
        f
          .replace(
            '#include <color_fragment>',
            wear +
              `gTy=vMt.z*25.5;vec3 bc=vCl.rgb*vCl.rgb;if(abs(gTy-2.)<.2)bc=uAc*.62;bc=mix(bc,vec3(.13,.12,.11)*(.4+gr),gDg*.55);bc=mix(bc,vec3(.23,.185,.125)*(.6+.8*g2),gDi*step(vO.y,.6)*.8);
   float rr=length(vO.yz),an=atan(vO.z,vO.y);if(abs(gTy-10.)<.2)bc*=.75+.5*smoothstep(.0,.004,abs(fract(rr*38.)-.5)*.05);if(abs(gTy-13.)<.2){vec2 q=vec2(an*7.64+floor(rr*52.)*.5,rr*52.);q=fract(q)-.5;bc*=mix(1.,.12,smoothstep(.30,.24,length(q))*step(.10,rr)*step(rr,.185));}diffuseColor.rgb=bc;`,
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vMt.x,.85,max(gDg*.5,gDi));')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMt.y*(1.-gDi*.7);')
          .replace(
            '#include <normal_fragment_maps>',
            CRUMP +
              `{float fd=length(vViewPosition);if(abs(gTy-11.)<.2)normal=bump(normal,vT*vec2(1.,4.),texture2D(uTr,vT*vec2(1.,4.)).xyz*2.-1.,1.1);else if(fd<5.&&gTy>1.8&&gTy<3.2)normal=bump(normal,vT,gTy>2.7?vec3((texture2D(uDet,vT*40.).rg-.5)*2.,1.):texture2D(uTs,vT*vec2(200.,400.)).xyz*2.-1.,.55*(1.-fd/5.));}`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            '{float ok=step(vDm,.16);totalEmissiveRadiance=(abs(gTy-5.)<.2?vec3(.86,.94,1.)*uL.x:abs(gTy-6.)<.2?vec3(1.,.035,.012)*uL.y:abs(gTy-7.)<.2?vec3(1.,.36,.02)*uL.z:vec3(0.))*ok;}',
          )
          .replace(
            '#include <aomap_fragment>',
            'reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=gAo;reflectedLight.directDiffuse*=mix(1.,gAo,.45);',
          ),
      u,
    ),
  );
  const glass = inj(
    new T.MeshStandardMaterial({
      color: 0,
      roughness: 0.03,
      metalness: 0,
      envMapIntensity: 1.5,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    }),
    'sticla',
    (f) =>
      f
        .replace('#include <color_fragment>', 'gTy=9.;gAo=1.;gDg=0.;gDi=0.;diffuseColor=vec4(.012,.017,.018,1.);')
        .replace(
          '#include <opaque_fragment>',
          `float fr=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),4.);float al=mix(.34,.95,fr);
   if(vDm>.012){vec2 q=vec2(vO.x+vO.y*.4,vO.z+vO.y*.6)*13.,ic=floor(q),fc=fract(q),cc=ic;float m1=9.,m2=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=vec2(h1(vec3(ic+g,1.)),h1(vec3(ic+g,5.)));float d=length(g+o-fc);if(d<m1){m2=m1;m1=d;cc=ic+g;}else m2=min(m2,d);}float ck=(1.-smoothstep(.0,.07,m2-m1))*smoothstep(.012,.05,vDm);outgoingLight+=vec3(.75,.8,.82)*(ck*.8+smoothstep(.05,.3,vDm)*.18);al=max(al,max(ck*.85,smoothstep(.05,.3,vDm)*.6));if(vDm>.22+.5*h1(vec3(cc,3.)))discard;}
   gl_FragColor=vec4(outgoingLight,al);`,
        ),
  );
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = '#define FARA_NORMALE\n' + DEF + s.vertexShader.replace('#include <begin_vertex>', LEAG + BEG);
  };
  depth.customProgramCacheKey = () => 'sport-umbra';
  // piesele simple ale mașinii poartă același semn, ca imaginea lor să fie urmărită odată cu mașina
  const tag = (m, q = 1) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uId = U.uId;
      s.fragmentShader =
        'uniform float uId;\n' +
        s.fragmentShader.replace(
          '#include <dithering_fragment>',
          'gl_FragColor.a=' + (q < 1 ? 'uId<.9?.3:1.;' : 'uId;'),
        );
    };
    m.customProgramCacheKey = () => 'semn' + q;
    return m;
  };
  return { U, paint, rest, roti, glass, depth, tag };
}
export async function loadSport(tl, low, weak) {
  const [H, b, ao, tr, ts] = await Promise.all([
    fetch('masina.json').then((r) => r.json()),
    fetch('masina.bin').then((r) => r.arrayBuffer()),
    tl.loadAsync('auto-ao.jpg'),
    tl.loadAsync('auto-banda.jpg'),
    tl.loadAsync('auto-tes.png'),
  ]);
  for (const t of [ao, tr, ts]) {
    t.flipY = false;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = low ? 1 : 4;
  }
  S = { ao, tr, ts, g: {}, low, weak };
  for (const k in H.m) {
    if (low && /0$/.test(k) && k != 'roata0') continue;
    const m = H.m[k],
      P = new Int16Array(b, m.p, m.n * 4),
      p = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n; i++) for (let q = 0; q < 3; q++) p[i * 3 + q] = P[i * 4 + q] * H.q;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, m.no, m.n * 4), 4, true));
    g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b, m.uv, m.n * 2), 2, true));
    g.setAttribute('u0', new T.BufferAttribute(new Int16Array(b, m.u0, m.n * 2), 2, true));
    g.setAttribute('cl', new T.BufferAttribute(new Uint8Array(b, m.c, m.n * 4), 4, true));
    g.setAttribute('mt', new T.BufferAttribute(new Uint8Array(b, m.mt, m.n * 4), 4, true));
    g.setIndex(new T.BufferAttribute(m.w == 4 ? new Uint32Array(b, m.ix, m.i) : new Uint16Array(b, m.ix, m.i), 1));
    g.computeBoundingSphere();
    S.g[k] = g;
  }
  // podeaua plată din model lasă loc șasiului: se taie în față și în spate
  for (const k in S.g)
    if (/^corp/.test(k)) {
      const g = S.g[k],
        I = g.index.array,
        p = g.attributes.position.array,
        o = [];
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3,
          b = I[i + 1] * 3,
          c = I[i + 2] * 3,
          z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
        if (Math.max(p[a + 1], p[b + 1], p[c + 1]) < 0.2 && ((z > 1.05 && z < 1.82) || (z < -0.55 && z > -1.62)))
          continue;
        o.push(I[i], I[i + 1], I[i + 2]);
      }
      g.setIndex(o);
    }
  S.g.sasiu = sasiu();
  // oglinzile care zboară: triunghiurile lor adevărate
  S.bit = {};
  for (const id of [1, 2, 4]) {
    const g = S.g.vopsea1,
      I = g.index.array,
      m = g.attributes.mt.array,
      p = g.attributes.position.array,
      q = [],
      c = V();
    for (const i of I) if (m[i * 4 + 3] == id) q.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    if (!q.length) continue;
    for (let i = 0; i < q.length; i += 3) {
      c.x += q[i];
      c.y += q[i + 1];
      c.z += q[i + 2];
    }
    c.multiplyScalar(3 / q.length);
    const h = new T.BufferGeometry();
    h.setAttribute('position', new T.Float32BufferAttribute(q, 3));
    h.translate(-c.x, -c.y, -c.z);
    h.computeVertexNormals();
    S.bit[id] = h;
  }
  // cioburi de bară și de far
  S.cb = [0, 1, 2, 3].map((k) => {
    const g = new T.PlaneGeometry(0.21 - 0.035 * k, 0.1, 4, 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        e = Math.abs(Math.sin(i * 7.3 + k * 3.1));
      p.setXYZ(
        i,
        x * (0.7 + 0.6 * e),
        y * (0.55 + 0.9 * Math.abs(Math.sin(i * 3.7 + k))),
        -x * x * 3.2 + Math.sin(i * 5 + k) * 0.014,
      );
    }
    g.computeVertexNormals();
    return g;
  });
  // vârfurile de evacuare, lipsesc din model
  S.pipe = new T.CylinderGeometry(0.052, 0.052, 0.13, 24, 1, true).rotateX(Math.PI / 2);
  S.pin = new T.CircleGeometry(0.05, 20).rotateY(Math.PI);
  S.pm = new T.MeshStandardMaterial({ color: 0xa9adb2, metalness: 1, roughness: 0.22, side: 2 });
  S.pd = new T.MeshBasicMaterial({ color: 0x020202 });
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.3, '#9cf');
  r.addColorStop(0.55, '#f93a');
  r.addColorStop(1, '#f300');
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  S.fl = new T.CanvasTexture(c);
  S.fl.colorSpace = T.SRGBColorSpace;
  return S;
}
export class Sport extends Car {
  dims() {
    this.HF = 2.42;
    this.HR = 1.94;
    this.HW = 1.09;
    this.WR = WR;
    this.WXX = 0.978;
    this.WZZ = [1.486, -1.314];
    this.top = 1.14;
    this.sport = true;
    this.SEAT = [0, -0.35, 0.42];
    this.LEAN = 0.4;
    this.DOOR = [1.66, 0.35];
    this.EYE = [0, 0.975, 0.36];
    this.FRONT = [0, 1.0, 1.72];
    this.SW = [0, 0.685, 0.955, 0.14, 0.985];
    this.PED = [
      [0.09, 0.24, 1.36],
      [-0.085, 0.24, 1.36],
    ];
    this.HND = [0.93, 0.97, -0.48];
    // puncte de contact cu solul
    this.PT = [
      0.95, 0.2, 1, -0.95, 0.2, 1, 0.95, 0.2, -1, -0.95, 0.2, -1, 1.0, 0.66, 1, -1.0, 0.66, 1, 1.0, 0.72, -1, -1.0,
      0.72, -1, 0.62, 1.12, 0.1, -0.62, 1.12, 0.1, 0.6, 1.1, -0.35, -0.6, 1.1, -0.35,
    ];
  }
  look(scene, det, color) {
    const G = S.g,
      M = (this.ms = mats(color, det));
    this.mat = this.dmat = this.pm = M.paint;
    this.u = { dirt: M.U.uDirt, brk: { value: 0 } };
    this.D = [];
    this.g = new T.Group();
    scene.add(this.g);
    this.in = new T.Group();
    this.in.position.y = -COM;
    this.g.add(this.in);
    const mk = (g, m, sh = true, p = this.in) => {
        const q = new T.Mesh(g, m);
        q.receiveShadow = true;
        p.add(q);
        return q;
      },
      umb = (g, p = this.in) => {
        const q = new T.Mesh(g, M.paint);
        q.castShadow = true;
        q.customDepthMaterial = M.depth;
        q.layers.set(MOB);
        p.add(q);
      };
    umb(G.corp1);
    umb(G.vopsea1);
    this.ss = mk(G.sasiu, M.rest);
    this.ss.visible = false;
    this.tb = new Tabla([-1.2, 0, -2.05], [1.2, 1.2, 2.5], -0.75, 1.12);
    M.U.uF.value = this.tb.texture();
    this.bm = new T.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4, side: 2 });
    this.bn = S.bn ??= new T.MeshStandardMaterial({ color: 0x111214, roughness: 0.7, side: 2 });
    const L = (this.L = [0, 1, 2].map(() => new T.Group()));
    for (const l of L) this.in.add(l);
    this.dg = new T.Group();
    this.dp = V(1.089, 0.643, 0.998);
    this.dg.position.copy(this.dp);
    const di = new T.Group();
    di.position.copy(this.dp).negate();
    this.dg.add(di);
    this.door = 0;
    const lo = S.low ? 1 : 0;
    if (!lo) {
      mk(G.corp0, M.rest, true, L[0]);
      mk(G.vopsea0, M.paint, true, L[0]);
      mk(G.sticla0, M.glass, false, L[0]).renderOrder = 5;
      L[0].add(this.dg);
      mk(G.usa0, M.rest, true, di);
      mk(G.usav0, M.paint, true, di);
      mk(G.usag0, M.glass, false, di).renderOrder = 5;
    }
    for (const k of [1, 2]) {
      mk(G['corp' + k], M.rest, k == 1, L[k]);
      mk(G['vopsea' + k], M.paint, true, L[k]);
      mk(G['sticla' + k], M.glass, false, L[k]).renderOrder = 5;
    }
    // volanul: se învârte în jurul axei lui, spre șofer
    this.stw = { h: new T.Group(), w: new T.Group() };
    this.stw.h.position.set(0, 0.645, 0.955);
    this.stw.h.rotation.x = 0.2;
    const vi = mk(G.volan, M.rest, false, this.stw.w);
    vi.rotation.x = -Math.PI / 2;
    this.stw.h.add(this.stw.w);
    const near = (this.near = new T.Group());
    this.in.add(near);
    near.add(this.stw.h);
    this.bag = new T.Mesh(
      new T.SphereGeometry(0.24, 20, 14).scale(1, 1, 0.72),
      M.tag(new T.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.95 })),
    );
    this.bag.position.set(0, 0, -0.17);
    this.bag.visible = false;
    this.stw.h.add(this.bag);
    this.bagT = 0;
    // bordul: ecran desenat din turație, treaptă și viteză
    const cv = (this.dc = document.createElement('canvas'));
    cv.width = 512;
    cv.height = 256;
    this.dx = cv.getContext('2d');
    this.dt2 = new T.CanvasTexture(cv);
    this.dt2.flipY = false;
    this.dt2.colorSpace = T.SRGBColorSpace;
    this.dt2.generateMipmaps = false;
    this.dt2.minFilter = T.LinearFilter;
    near.add(
      new T.Mesh(
        G.bord,
        M.tag(
          new T.MeshBasicMaterial({
            map: this.dt2,
            color: new T.Color(1.5, 1.5, 1.5),
            polygonOffset: true,
            polygonOffsetFactor: -1,
          }),
          0.3,
        ),
      ),
    );
    this.dash({ rpm: 950, g: 1 }, 0, true);
    // cutia mașinii și a bordului, pentru netezirea imaginii în mișcare
    {
      const b = G.bord.boundingBox || (G.bord.computeBoundingBox(), G.bord.boundingBox),
        e = 0.02;
      this.g.userData.cutie = [V(-1.25, 0.05 - COM, -this.HR - 0.15), V(1.25, this.top + 0.1 - COM, this.HF + 0.2)];
      this.g.userData.bord = [
        V(b.min.x - e, b.min.y - e - COM, b.min.z - e),
        V(b.max.x + e, b.max.y + e - COM, b.max.z + e),
      ];
    }
    const pc = document.createElement('canvas');
    pc.width = 256;
    pc.height = 64;
    this.px = pc;
    this.pt = new T.CanvasTexture(pc);
    this.pt.flipY = false;
    this.pt.colorSpace = T.SRGBColorSpace;
    this.pt.anisotropy = 4;
    this.plate = new T.Mesh(G.numar, M.tag(new T.MeshStandardMaterial({ map: this.pt, roughness: 0.4 })));
    this.in.add(this.plate);
    this.setPlate('');
    this.fl = [];
    for (const s of [0.3, -0.3]) {
      const p = new T.Mesh(S.pipe, (this.pmt ??= M.tag(S.pm.clone())));
      p.position.set(s, 0.3, -1.875);
      near.add(p);
      const d = new T.Mesh(S.pin, S.pd);
      d.position.set(s, 0.3, -1.86);
      near.add(d);
      (this.tv ??= []).push([p, p.position.clone()], [d, d.position.clone()]);
      const f = new T.Sprite(
        new T.SpriteMaterial({
          map: S.fl,
          blending: T.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          color: new T.Color(3, 2.4, 2),
        }),
      );
      f.position.set(s, 0.3, -2.06);
      f.visible = false;
      this.in.add(f);
      this.fl.push(f);
    }
    this.flT = 0;
    this.gl = [1, -1].map((s) => {
      const m = new T.Sprite(
        new T.SpriteMaterial({
          map: glareTex(),
          blending: T.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          color: new T.Color(1.9, 2.05, 2.3),
        }),
      );
      m.position.set(s * 0.66, 0.66, 2.36);
      m.scale.setScalar(1.0);
      m.onBeforeRender = (r, s, cm) => {
        const e = m.matrixWorld.elements,
          g = this.g.matrixWorld.elements,
          x = cm.matrixWorld.elements[12] - e[12],
          y = cm.matrixWorld.elements[13] - e[13],
          z = cm.matrixWorld.elements[14] - e[14],
          d = (x * g[8] + y * g[9] + z * g[10]) / (Math.hypot(x, y, z) || 1);
        m.material.opacity = Math.pow(clamp(d, 0, 1), this.flash ? 2 : 4) * (this.flash ? 1 : 0.34);
      };
      m.visible = false;
      this.in.add(m);
      return m;
    });
    this.wh = [];
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? -1 : 1,
        w = new T.Group(),
        h = new T.Group(),
        f = new T.Group();
      if (s < 0) f.rotation.y = Math.PI;
      const a = mk(G.roata0, M.roti, true, f),
        b = mk(G.roata1, M.roti, true, f),
        c = mk(G.roata2, M.roti, false, f);
      umb(G.roata1, f);
      w.add(f);
      h.add(w);
      const e = mk(G.etrier, M.roti, false, h);
      e.scale.x = s;
      if (i > 1) e.rotation.x = 0.5;
      this.in.add(h);
      this.wh.push({
        h,
        w,
        s,
        ls: [a, b, c],
        e,
        x: s * this.WXX,
        z: this.WZZ[i >> 1],
        y: WR,
        sp: 0,
        a: 0,
        on: 0,
        slip: 0,
        bend: 0,
        om: 0,
        c: 0,
        len: 0.1,
      });
    }
    this.int = new T.Group();
    this.kg = new T.Group();
    this.parts = [];
    this.kit = [];
    this.blk = [];
    this.wells = [];
    this.in.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    for (const o of [
      this.dg,
      this.stw.w,
      this.bag,
      this.plate,
      ...this.gl,
      ...this.fl,
      ...this.wh.flatMap((k) => [k.h, k.w]),
    ])
      o.matrixAutoUpdate = true;
    this.lod(0);
  }
  lod(d2) {
    const l = S.low
      ? d2 < 4900
        ? 1
        : 2
      : S.weak
        ? d2 < 22
          ? 0
          : d2 < 4900
            ? 1
            : 2
        : d2 < 900
          ? 0
          : d2 < 14400
            ? 1
            : 2;
    if (l === this.lv) return;
    this.lv = l;
    this.L.forEach((g, i) => (g.visible = i == l));
    this.near.visible = d2 < 4900;
    for (const k of this.wh) {
      k.ls.forEach((m, i) => (m.visible = i == l || (S.low && i == 0 && l == 1)));
      if (S.low && l == 1) k.ls[1].visible = false;
      k.e.visible = l == 0 || (S.low && l == 1);
    }
  }
  setPlate(t) {
    const c = this.px,
      x = c.getContext('2d');
    t =
      (t || '')
        .toUpperCase()
        .replace(/[^A-ZĂÂÎȘȚ0-9 ]/g, '')
        .trim()
        .slice(0, 9) || 'MT 400 KM';
    if (t === this.ptx) return;
    this.ptx = t;
    x.fillStyle = '#f2f2ee';
    x.fillRect(0, 0, 256, 64);
    x.fillStyle = '#0b3aa0';
    x.fillRect(0, 0, 30, 64);
    x.fillStyle = '#ffd400';
    for (let i = 0; i < 12; i++) x.fillRect(14 + Math.cos(i * 0.5236) * 8, 20 + Math.sin(i * 0.5236) * 8, 2, 2);
    x.fillStyle = '#fff';
    x.font = '700 18px sans-serif';
    x.textAlign = 'center';
    x.fillText('RO', 15, 54);
    x.fillStyle = '#111';
    x.font = `700 ${t.length > 8 ? 36 : 42}px "Barlow Condensed","Arial Narrow",sans-serif`;
    x.fillText(t, 143, 48, 210);
    x.strokeStyle = '#111';
    x.lineWidth = 3;
    x.strokeRect(1.5, 1.5, 253, 61);
    this.pt.needsUpdate = true;
  }
  dash(m, v, force) {
    const k = Math.round(m.rpm / 90) + '|' + m.g + '|' + Math.round(v);
    if (k === this.dk && !force) return;
    this.dk = k;
    const x = this.dx;
    x.fillStyle = '#04070a';
    x.fillRect(0, 0, 512, 256);
    const n = 34,
      p = (m.rpm / 9000) * n;
    for (let i = 0; i < n; i++) {
      x.fillStyle = i < p ? (i > n * 0.86 ? '#ff2a12' : i > n * 0.72 ? '#ffb000' : '#e9f6ff') : '#17242c';
      x.fillRect(66 + i * 11.3, 34, 8.6, 34 + i * 0.5);
    }
    x.textAlign = 'center';
    x.fillStyle = '#fff';
    x.font = '700 132px "Barlow Condensed","Arial Narrow",sans-serif';
    x.fillText(Math.round(v), 296, 196);
    x.font = '600 26px "Barlow Condensed",sans-serif';
    x.fillStyle = '#8fb3c4';
    x.fillText('km/h', 296, 228);
    x.fillStyle = m.rpm > 7600 ? '#ff3b1f' : '#ffb27a';
    x.font = '700 96px "Barlow Condensed","Arial Narrow",sans-serif';
    x.fillText(m.g < 0 ? 'R' : m.g, 128, 184);
    this.dt2.needsUpdate = true;
  }
  // ușa se ridică și se depărtează, ca un fluture
  setDoor(v) {
    this.door = v;
    this.dg.rotation.set(1.02 * v, 0.12 * v, -0.42 * v, 'ZYX');
  }
  setColor(c) {
    this.mat.color.set(c);
    this.bm.color.set(c);
    this.ms.U.uAc.value.set(c);
  }
  push(a, b) {
    const U = this.ms.U;
    if (b[3] < 0.5) this.tb.front(...a);
    else this.tb.dent(...a, ...b.slice(0, 3));
    U.uN.value = 1;
    this.D.push(1);
    this.tevi();
  }
  // vârfurile de evacuare se mută odată cu bara din spate
  tevi() {
    const o = [0, 0, 0, 0];
    for (const [m, p] of this.tv || []) {
      this.tb.samp(p.x, p.y, p.z, o);
      m.position.set(p.x + o[0], p.y + o[1], p.z + o[2]);
      m.rotation.set(o[1] * 1.5, o[0] * 1.5, 0);
      m.updateMatrix();
    }
  }
  // cioburi: bucăți din bara vopsită și din plasticul negru
  cioburi(l, n, k) {
    if (this.bt > 9) return;
    for (let i = 0; i < k && (this.bt = (this.bt || 0) + 1) < 10; i++) {
      const m = new T.Mesh(S.cb[i & 3], i % 3 == 2 ? this.bn : this.bm);
      m.position.set(l.x + (Math.random() - 0.5) * 0.9, l.y + Math.random() * 0.2, l.z);
      m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      m.visible = false;
      this.in.add(m);
      m.updateMatrixWorld(true);
      this.fx.debris(m, this.v, n);
      this.in.remove(m);
    }
  }
  refit() {}
  repair() {
    this.D = [];
    this.tb.reset();
    this.bt = 0;
    this.tevi();
    const U = this.ms.U;
    U.uN.value = 0;
    U.uOff.value = 0;
    U.uDirt.value = 0;
    this.dmg = 0;
    this.hf = this.HF;
    this.hr = this.HR;
    this.pend = null;
    this.bagT = 0;
    this.bag.visible = false;
    this.plate.visible = true;
    this.dl = 0;
    this.dg.visible = true;
    this.wh.forEach((w, i) => {
      w.bend = 0;
      w.off = 0;
      w.h.visible = true;
      w.z = this.WZZ[i >> 1];
    });
  }
  lose(id, x, y, z, n) {
    const U = this.ms.U;
    if (U.uOff.value & id) return;
    U.uOff.value |= id;
    if (!S.bit[id]) return;
    const m = new T.Mesh(S.bit[id], id == 4 ? this.bn : this.bm);
    m.position.set(x, y, z);
    m.visible = false;
    this.in.add(m);
    m.updateMatrixWorld(true);
    this.fx.debris(m, this.v, n || this.up);
    this.in.remove(m);
  }
  dropDoor(n) {
    if (this.dl || S.low || this.door > 0) return;
    this.dl = 1;
    this.fx.debris(this.dg, this.v, n);
    this.dg.visible = false;
  }
  imprint(lx, cz, sg, wd) {
    this.push([lx, cz, sg, wd], [0, 0, 0, 0]);
    const cr = (sg > 0 ? this.HF : this.HR) - cz;
    if (cr > 0.1) this.cioburi(W.set(lx, 0.42, sg * (cz + 0.1)).clone(), this.up, cr > 0.35 ? 6 : 3);
    if (sg < 0 && cr > 0.12 && this.plate.visible) {
      this.fx.debris(this.plate, this.v, W.copy(this.fw).multiplyScalar(-1));
      this.plate.visible = false;
    }
    if (cr > 0.3) this.lose(4, 0.4, 0.9, 1.4, this.up);
    this.wh.forEach((k, i) => {
      const z0 = this.WZZ[i >> 1],
        q = Math.abs(z0) + 0.39;
      if (z0 * sg < 0 || Math.abs(k.x - lx) > wd + 0.4 || cz > q) return;
      k.z = z0 - sg * (q - cz) * 0.5;
      k.bend = clamp((q - cz) * 0.7, k.bend, 0.28);
      if (!k.off && cz < q - 0.31) {
        k.off = 1;
        k.h.visible = false;
        this.fx.debris(k.h, this.v, this.up);
      }
    });
    if (sg > 0 && cr > 0.12 && !this.bagT) this.bagT = 1e-3;
  }
  crash(pt, n, sp, soft = 1) {
    if (sp < 2.6) return;
    const s = Math.min(0.52, (sp - 2) * 0.034 * soft),
      q = Q.copy(this.q).conjugate(),
      l = pt.clone().sub(this.p).applyQuaternion(q),
      d = n.clone().applyQuaternion(q);
    l.y = clamp(l.y + COM, 0.25, 1.1);
    if (s > 0.16) this.cioburi(l, n, 2);
    this.push([l.x, l.y, l.z, 0.45 + s * 1.5], [d.x * s, d.y * s, d.z * s, 1]);
    if (d.z < -0.6) this.hf = Math.max(this.HF - 0.7, this.hf - s * 0.7);
    if (d.z > 0.6) this.hr = Math.max(this.HR - 0.6, this.hr - s * 0.7);
    this.dmg = Math.min(1, this.dmg + s * 0.62);
    const side = l.x > 0 ? 1 : -1;
    if (Math.abs(d.x) > 0.4 || l.y > 0.8) {
      if (s > 0.05 && Math.abs(l.z - 0.4) < 1.5) this.lose(side > 0 ? 1 : 2, side * 1.05, 0.96, 0.42, n);
      if (side > 0 && s > 0.26 && Math.abs(l.z - 0.15) < 1.1) this.dropDoor(n);
    }
    for (const w of this.wh)
      if (Math.hypot(w.x - l.x, w.z - l.z) < 1) {
        w.bend = clamp(w.bend + s * 0.4, 0, 0.28);
        if (!w.off && w.bend > 0.17 && this.dmg > 0.4 && s > 0.2) {
          w.off = 1;
          w.h.visible = false;
          this.fx.debris(w.h, this.v, n);
        }
      }
    this.fx.crash(pt, n, sp, l.y > 0.7);
  }
  bang() {
    this.flT = 0.09;
  }
  anim(dt, a = 1) {
    if (this.plate.visible && this.HR - this.hr > 0.14) {
      this.fx.debris(this.plate, this.v, this.up);
      this.plate.visible = false;
    }
    this.ss.visible = this.lv < 2 && (this.up.y < 0.94 || this.D.length > 0 || this.lv == 0 || !this.ground);
    if (this.pend && liber(this)) {
      this.imprint(...this.pend);
      this.pend = null;
    }
    if (this.net) {
      this.rp.copy(this.p);
      this.rq.copy(this.q);
    } else {
      this.rp.copy(this.p0).lerp(this.p, a);
      this.rq.copy(this.q0).slerp(this.q, a);
    }
    this.sync();
    this.stw.w.rotation.z = -this.steer * 7.5;
    const L = this.ms.U.uL.value,
      al = this.dmg < 1;
    L.x = !al ? 0 : this.flash ? 15 : SEARA ? 6 : 3.2;
    L.y = !al ? 0 : this.brk > 0.05 ? 7 : SEARA ? 2.2 : 0.9;
    L.z = 0;
    for (const g of this.gl) {
      g.visible = al && (!!this.flash || SEARA) && this.hf > this.HF - 0.25;
      if (SEARA) {
        const s = this.flash ? 1.1 : 0.55;
        g.scale.set(s, s, s);
      }
    }
    if (this.flT > 0) {
      this.flT -= dt;
      for (const f of this.fl) {
        f.visible = this.flT > 0 && this.hr > this.HR - 0.15;
        f.scale.setScalar(0.22 + Math.random() * 0.3);
      }
    }
    if (this.bagT) {
      this.bagT += dt;
      const t = this.bagT,
        k = t < 0.05 ? t / 0.05 : t < 0.35 ? 1 : Math.max(0.42, 1 - (t - 0.35) * 0.9);
      this.bag.visible = true;
      this.bag.scale.set(k, k * (t > 1 ? 0.8 : 1), Math.max(0.25, k));
    }
    for (let i = 0; i < 4; i++) {
      const k = this.wh[i],
        y = 0.1 + WR - k.len;
      k.vy = lerp(k.vy ?? y, y, Math.min(1, dt * 30));
      k.h.position.set(k.x, k.vy, k.z);
      k.h.rotation.set(0, i < 2 ? this.steer : 0, -k.s * k.bend, 'YXZ');
      k.a += k.sp * dt;
      k.w.rotation.x = k.a % 6.28318;
    }
  }
}
const W = V(),
  Q = new T.Quaternion();
