// Lumini de seară: felinare pe marginea drumului, faruri adevărate pe asfalt și reflectoare pe platoul de drift
import * as T from 'three';
import { road, RN, RT, PAD, SEARA, heightAt } from './terrain.js';
import { glareTex } from './car.js';
export function makeLights(scene, hash, cam, weak, low) {
  if (!SEARA) return { upd() {}, n: 0 };
  const L = [],
    put = (i, s, off) => {
      const r = road[i],
        l = s * off;
      L.push({
        x: r.x - r.tz * l,
        z: r.z + r.tx * l,
        y: heightAt(r.x - r.tz * l, r.z + r.tx * l),
        a: Math.atan2(-r.tz * -s, r.tx * -s),
        h: 7.2,
        r: 2.4,
      });
    };
  for (let i = 9; i < RN; i += 19) if (i > 20 && i < RN - 18) put(i, ((i / 19) | 0) % 2 ? 1 : -1, 6.1);
  for (let i = RN + 20, k = 0; i < RT - 24; i += 22, k++) put(i, k % 2 ? 1 : -1, 9.9);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.2832 + 0.31,
      x = PAD.x + Math.cos(a) * (PAD.r + 3),
      z = Math.sin(a) * (PAD.r + 3);
    if (Math.cos(a) < -0.9) continue;
    L.push({ x, z, y: heightAt(x, z), a: Math.atan2(-Math.cos(a), -Math.sin(a)), h: 14, r: 4, p: 1 });
  }
  // stâlpul: țeavă conică, braț curbat și capul cu becuri
  const N = L.length,
    pole = new T.CylinderGeometry(0.055, 0.1, 1, 8).translate(0, 0.5, 0),
    arm = new T.TubeGeometry(
      new T.QuadraticBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0, 0.55, 0.25), new T.Vector3(0, 0.6, 1)),
      10,
      0.035,
      6,
    ),
    head = new T.BoxGeometry(0.24, 0.07, 0.55),
    bulb = new T.PlaneGeometry(0.18, 0.44).rotateX(Math.PI / 2),
    st = new T.MeshStandardMaterial({ color: 0x4b5157, roughness: 0.5, metalness: 0.7 }),
    em = new T.MeshBasicMaterial({ color: new T.Color(9, 6.6, 3.6) }),
    o = new T.Object3D(),
    I = [
      [pole, st],
      [arm, st],
      [head, st],
      [bulb, em],
    ].map(([g, m], k) => {
      const q = new T.InstancedMesh(g, m, N);
      q.castShadow = k < 3;
      q.frustumCulled = false;
      scene.add(q);
      return q;
    });
  const gp = new Float32Array(N * 3);
  L.forEach((l, i) => {
    const s = Math.sin(l.a),
      c = Math.cos(l.a);
    l.lx = l.x + s * l.r;
    l.lz = l.z + c * l.r;
    l.ly = l.y + l.h + 0.55;
    o.rotation.set(0, l.a, 0);
    o.position.set(l.x, l.y - 0.2, l.z);
    o.scale.set(1, l.h + 0.2, 1);
    o.updateMatrix();
    I[0].setMatrixAt(i, o.matrix);
    o.position.set(l.x, l.y + l.h, l.z);
    o.scale.set(1, 1, l.r);
    o.updateMatrix();
    I[1].setMatrixAt(i, o.matrix);
    o.scale.set(1, 1, 1);
    o.position.set(l.lx, l.ly + 0.03, l.lz);
    o.updateMatrix();
    I[2].setMatrixAt(i, o.matrix);
    o.position.y -= 0.045;
    o.updateMatrix();
    I[3].setMatrixAt(i, o.matrix);
    gp.set([l.lx, l.ly - 0.1, l.lz], i * 3);
    hash.add({ x: l.x, z: l.z, y: l.y, r: 0.13, s: 0.9 });
  });
  // strălucirea becurilor, văzută de departe
  {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(gp, 3));
    const p = new T.Points(
      g,
      new T.PointsMaterial({
        map: glareTex(),
        size: 2.4,
        color: new T.Color(0.42, 0.27, 0.12),
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    p.frustumCulled = false;
    p.renderOrder = 4;
    scene.add(p);
  }
  // pata de lumină de sub felinarele îndepărtate; aproape o înlocuiește lumina adevărată
  {
    const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      m = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -14,
        vertexShader:
          'varying vec2 v;varying float k;void main(){v=position.xz*2.;vec4 w=instanceMatrix*vec4(0.,0.,0.,1.);k=smoothstep(48.,85.,distance(w.xyz,cameraPosition));gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;varying float k;void main(){float d=length(v);float a=pow(max(0.,1.-d),2.)*k;if(a<.004)discard;gl_FragColor=vec4(vec3(.105,.075,.038)*a,1.);}',
      }),
      q = new T.InstancedMesh(g, m, N);
    L.forEach((l, i) => {
      o.rotation.set(0, 0, 0);
      o.position.set(l.lx, l.y + 0.35, l.lz);
      const e = heightAt(l.lx + 3, l.lz) - heightAt(l.lx - 3, l.lz),
        f = heightAt(l.lx, l.lz + 3) - heightAt(l.lx, l.lz - 3);
      o.position.y = heightAt(l.lx, l.lz) + 0.22;
      o.rotation.set(-Math.atan(f / 6), 0, Math.atan(e / 6));
      o.scale.set(24, 1, 24);
      o.updateMatrix();
      q.setMatrixAt(i, o.matrix);
    });
    q.frustumCulled = false;
    q.renderOrder = 1;
    scene.add(q);
  }
  const np = low ? 1 : weak ? 2 : 4,
    ns = low ? 1 : weak ? 2 : 4,
    P = Array.from({ length: np }, () => {
      const l = new T.PointLight(0xffc27a, 0, 34, 1.5);
      scene.add(l);
      return l;
    }),
    S = Array.from({ length: ns }, () => {
      const l = new T.SpotLight(0xdfeaff, 0, 130, 0.44, 1, 0.72);
      scene.add(l, l.target);
      return l;
    }),
    f = new T.Vector3();
  return {
    n: N,
    L,
    upd(p, cars) {
      // cele mai apropiate felinare și mașini primesc lumină adevărată; intensitatea se stinge lin la schimbare
      const q = [];
      for (const l of L) {
        if (l.p) continue;
        const d = Math.hypot(l.lx - p.x, l.lz - p.z);
        if (d < 95) q.push([d, l]);
      }
      q.sort((a, b) => a[0] - b[0]);
      const lim = q[np] ? q[np][0] : 95;
      for (let i = 0; i < np; i++) {
        const e = q[i],
          l = P[i];
        if (!e) {
          l.intensity = 0;
          continue;
        }
        l.position.set(e[1].lx, e[1].ly - 0.25, e[1].lz);
        l.distance = 34;
        l.color.setHex(0xffc27a);
        l.intensity = 150 * Math.min(1, Math.max(0, (lim - e[0]) / 14));
      }
      {
        // pe platou, toate reflectoarele de pe margine împreună = o lumină mare, uniformă, de sus
        const d = Math.hypot(p.x - PAD.x, p.z),
          k = Math.min(1, Math.max(0, (PAD.r + 45 - d) / 30));
        if (k > 0) {
          const l = P[np - 1];
          l.color.setHex(0xe6ecff);
          l.position.set(PAD.x, PAD.h + 36, 0);
          l.distance = 0;
          l.intensity = 460 * k;
        }
        if (this.ex && k <= 0) {
          const l = P[np - 1],
            [q, h, n] = this.ex;
          l.position.set(q.x, q.y + 2.1, q.z);
          l.color.setHex(h);
          l.distance = 34;
          l.intensity = n;
        }
      }
      const c = cars
        .filter((c) => c.g.visible && c.dmg < 1 && c.hf > c.HF - 0.45)
        .sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p));
      for (let i = 0; i < ns; i++) {
        const a = c[i],
          l = S[i];
        if (!a || a.p.distanceToSquared(p) > 32400) {
          l.intensity = 0;
          continue;
        }
        f.set(0, 0, 1).applyQuaternion(a.rq);
        l.position.copy(a.rp).addScaledVector(f, a.hf - 0.05);
        l.position.y += 0.22;
        l.target.position.copy(l.position).addScaledVector(f, 18);
        l.target.position.y -= a.flash ? 0.3 : 0.95;
        l.target.updateMatrixWorld();
        l.intensity = a.flash ? 250 : 98;
      }
    },
  };
}
