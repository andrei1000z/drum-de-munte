// Vremea: plouă din când în când, la fel pentru toți jucătorii (după ceas). Asfaltul se udă, luciește și alunecă, apoi se usucă.
import * as T from 'three';
import { SEARA, VREME, clamp, heightAt } from './terrain.js';
const sm = (a, b, x) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
// un ciclu de 11 minute: senin, 4 minute de ploaie, apoi drumul se usucă
const ciclu = (s) => {
  const t = s % 660;
  return [sm(300, 335, t) * (1 - sm(520, 560, t)), t < 300 ? 1 - sm(0, 90, t) : sm(310, 365, t)];
};
export function makeVreme(scene, lumi, weak, low, snd) {
  let mod = 'auto';
  try {
    const m = localStorage.getItem('vreme');
    if (m == 'senin' || m == 'ploaie') mod = m;
  } catch (e) {}
  const N = low ? 600 : weak ? 1800 : 3200,
    g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  {
    const a = new Float32Array(N * 4);
    for (let i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute('o', new T.InstancedBufferAttribute(a, 4));
  }
  g.instanceCount = N;
  // picături: linii scurte într-un cub care merge cu camera; se înclină după vânt și după viteza camerei
  const U = {
      t: { value: 0 },
      cv: { value: new T.Vector3() },
      r: VREME.r,
      li: { value: new T.Vector3() },
      d: { value: null },
      k: { value: new T.Vector2() },
      nf: { value: new T.Vector2() },
    },
    M = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: 2,
        blending: T.AdditiveBlending,
        uniforms: U,
        vertexShader: `attribute vec4 o;uniform float t,r;uniform vec3 cv;varying float a,dz;void main(){vec3 B=vec3(26.,16.,26.),v=vec3(1.6,-10.5-o.w*2.,.9);vec3 p=o.xyz*B+v*t;p=mod(p-cameraPosition+B*.5,B)-B*.5;vec3 w=(v-cv)*.026,q=p+w*(position.y-.5);vec4 m=viewMatrix*vec4(q+cameraPosition,1.),n=viewMatrix*vec4(w,0.);vec2 s=normalize(vec2(-n.y,n.x)+1e-5);float d=length(p);m.xy+=s*position.x*(.0030+.0010*d);gl_Position=projectionMatrix*m;dz=-m.z;a=smoothstep(.7,2.2,d)*(1.-smoothstep(8.,13.,d))*step(o.w,r*1.02)*(1.-abs(position.y-.5)*1.4);}`,
        fragmentShader: `uniform vec3 li;uniform highp sampler2D d;uniform vec2 k,nf;varying float a,dz;void main(){if(a<.01)discard;float z=texture2D(d,gl_FragCoord.xy*k).r*2.-1.;if(2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x))<dz)discard;gl_FragColor=vec4(li*a,1.);}`,
      }),
    );
  M.frustumCulled = false;
  M.visible = false;
  U.li.value.set(...(SEARA ? [0.42, 0.46, 0.52] : [0.24, 0.25, 0.26]));
  // lumina felinarelor întinsă pe asfaltul ud, spre cel care privește
  let R = null;
  if (lumi.L?.length) {
    const L = lumi.L,
      q = new T.InstancedBufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    q.setIndex([0, 1, 2, 2, 1, 3]);
    const p = new Float32Array(L.length * 4);
    L.forEach((l, i) => p.set([l.lx, l.ly, l.lz, heightAt(l.lx, l.lz)], i * 4));
    q.setAttribute('l', new T.InstancedBufferAttribute(p, 4));
    q.instanceCount = L.length;
    R = new T.Mesh(
      q,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        blending: T.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -40,
        uniforms: { w: VREME.w, g0: { value: 0 } },
        vertexShader: `attribute vec4 l;uniform float w,g0;varying vec2 v;varying float a;void main(){v=position.xy;vec2 D=l.xz-cameraPosition.xz;float d=length(D),hc=max(cameraPosition.y-g0,.4),hl=l.y-l.w,k=hc/(hc+hl);vec2 n=D/max(d,.01),s=vec2(-n.y,n.x);float len=max(1.2,d*k*.62),wd=.28+d*.012;vec2 P=cameraPosition.xz+D*k+n*position.y*len*(position.y>0.?1.4:.8)+s*position.x*wd;float f=dot(P-cameraPosition.xz,n)/max(d,.01);vec3 q=vec3(P.x,mix(g0,l.w,clamp(f,0.,1.))+.12,P.y);a=w*(1.-smoothstep(60.,150.,d))*smoothstep(6.,22.,d);gl_Position=a>.01?projectionMatrix*viewMatrix*vec4(q,1.):vec4(0.,0.,2.,1.);}`,
        fragmentShader: `varying vec2 v;varying float a;void main(){float x=1.-v.x*v.x,y=1.-v.y*v.y;float b=x*x*x*y*y*a;if(b<.004)discard;gl_FragColor=vec4(vec3(1.,.66,.30)*b*.22,1.);}`,
      }),
    );
    R.frustumCulled = false;
    R.renderOrder = 2;
    R.visible = false;
    scene.add(R);
  }
  const D = [];
  scene.traverse((o) => {
    if (o.isDirectionalLight) D.push([o, o.intensity]);
  });
  const f0 = scene.fog.density;
  let W = null,
    zg = null,
    ful = 25 + Math.random() * 30,
    fl = 0;
  const tunet = () => {
    const A = snd();
    if (!A) return;
    const [c, o, nb] = A,
      n = c.currentTime + 0.7 + Math.random() * 2.2,
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      q = c.createGain();
    s.buffer = nb;
    s.loop = true;
    s.playbackRate.value = 0.35;
    b.type = 'lowpass';
    b.frequency.setValueAtTime(420, n);
    b.frequency.exponentialRampToValueAtTime(60, n + 4);
    q.gain.setValueAtTime(0, n);
    q.gain.linearRampToValueAtTime(0.8, n + 0.05);
    for (let i = 1; i < 9; i++)
      q.gain.linearRampToValueAtTime((0.15 + Math.random() * 0.6) * Math.exp(-i * 0.28), n + i * 0.42);
    q.gain.linearRampToValueAtTime(0, n + 5);
    s.connect(b).connect(q).connect(o);
    s.start(n);
    s.stop(n + 5.2);
  };
  return {
    mesh: M,
    get mod() {
      return mod;
    },
    urm() {
      mod = mod == 'auto' ? 'ploaie' : mod == 'ploaie' ? 'senin' : 'auto';
      try {
        localStorage.setItem('vreme', mod);
      } catch (e) {}
      return mod;
    },
    nume: () => ({ auto: 'Weather: Auto', ploaie: 'Weather: Rain', senin: 'Weather: Clear' })[mod],
    upd(dt, cp, cv, inc, pr) {
      /* cu prieteni, vremea e aceeași la toți */ const q =
          self.VR ||
          (pr
            ? ciclu(Date.now() / 1000)
            : mod == 'ploaie'
              ? [1, 1]
              : mod == 'senin'
                ? [0, 0]
                : ciclu(Date.now() / 1000)),
        k = W === null ? 1 : 1 - Math.exp(-dt * 0.5);
      W = q;
      VREME.r.value += (q[0] - VREME.r.value) * k;
      VREME.w.value += (q[1] - VREME.w.value) * k;
      const r = VREME.r.value,
        w = VREME.w.value;
      M.visible = r > 0.02;
      U.t.value = (U.t.value + dt) % 1000;
      U.cv.value.copy(cv);
      if (U.cv.value.lengthSq() > 3600) U.cv.value.setLength(60);
      if (R) {
        R.visible = w > 0.03;
        R.material.uniforms.g0.value = heightAt(cp.x, cp.z);
      }
      // fulgere: cerul și muntele se aprind o clipă, tunetul vine mai târziu
      if (r > 0.6 && (ful -= dt) < 0) {
        ful = 18 + Math.random() * 40;
        fl = 1;
        tunet();
      }
      fl = Math.max(0, fl - dt * 2.6);
      const F = fl > 0 ? fl * fl * (0.55 + 0.45 * Math.sin(fl * 31)) : 0;
      VREME.f.value = F;
      scene.fog.density = f0 * (1 + r * (SEARA ? 2.2 : 3));
      for (const [l, i] of D) l.intensity = i * (1 - 0.55 * r) + (SEARA ? F * 1.6 : F * 2);
      const A = snd();
      if (A && r > 0.02 && !zg) {
        const [c, o, nb] = A,
          s = c.createBufferSource(),
          h = c.createBiquadFilter(),
          b = c.createBiquadFilter(),
          q = c.createGain();
        s.buffer = nb;
        s.loop = true;
        h.type = 'highpass';
        h.frequency.value = 700;
        b.type = 'lowpass';
        b.frequency.value = 6500;
        q.gain.value = 0;
        s.connect(h).connect(b).connect(q).connect(o);
        s.start();
        zg = { q, b };
      }
      if (zg && A) {
        zg.q.gain.setTargetAtTime(r * (inc ? 0.13 : 0.1), A[0].currentTime, 0.2);
        zg.b.frequency.setTargetAtTime(inc ? 1500 : 6500, A[0].currentTime, 0.2);
      }
    },
  };
}
