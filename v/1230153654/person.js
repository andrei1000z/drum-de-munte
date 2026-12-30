// Om realist: Microsoft Rocketbox (licență MIT, © 2020 Microsoft), mișcări capturate + IK pentru volan și pedale
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lerp, clamp } from './terrain.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  a = V(),
  b = V(),
  c = V(),
  d = V(),
  e = V(),
  f = V(),
  q = new T.Quaternion(),
  p = new T.Quaternion(),
  w = new T.Quaternion();
const aim = (bn, from, to) => {
  q.setFromUnitVectors(from.normalize(), to.normalize());
  bn.getWorldQuaternion(w).premultiply(q);
  bn.parent.getWorldQuaternion(p).invert();
  bn.quaternion.slerp(p.multiply(w), aim.k);
  bn.updateWorldMatrix(false, true);
};
function ik(u, l, h, tg, pole, k) {
  if (k < 0.01) return;
  aim.k = k;
  u.getWorldPosition(a);
  l.getWorldPosition(b);
  h.getWorldPosition(c);
  const A = a.distanceTo(b),
    B = b.distanceTo(c);
  d.copy(tg).sub(a);
  const D = clamp(d.length(), 0.05, (A + B) * 0.995);
  d.normalize();
  const x = (A * A - B * B + D * D) / (2 * D),
    y = Math.sqrt(Math.max(0, A * A - x * x));
  e.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  f.copy(d).multiplyScalar(x).addScaledVector(e, y);
  aim(u, b.clone().sub(a), f.clone());
  l.getWorldPosition(b);
  h.getWorldPosition(c);
  aim(l, c.clone().sub(b), d.multiplyScalar(D).add(a).sub(b).clone());
}
export async function makePerson(scene, tex) {
  const j = await (await fetch('person.json')).json(),
    s = atob(j.glb),
    u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const g = await new Promise((r, x) => new GLTFLoader().parse(u.buffer, '', r, x)),
    root = new T.Group(),
    mdl = g.scene;
  mdl.scale.setScalar(0.01);
  root.add(mdl);
  root.userData.cutie = [new T.Vector3(-0.75, 0.03, -0.75), new T.Vector3(0.75, 2.1, 0.75)];
  scene.add(root);
  const mats = {};
  for (const n of ['body', 'head'])
    mats[n] = new T.MeshStandardMaterial({
      map: tex[n],
      normalMap: tex[n + '-n'],
      roughnessMap: tex[n + '-r'],
      normalScale: new T.Vector2(1.1, 1.1),
      envMapIntensity: 0.9,
    });
  mats.hair = new T.MeshStandardMaterial({ map: tex.hair, alphaTest: 0.35, side: 2, roughness: 0.7 });
  const id = { value: 1 };
  for (const k in mats) {
    mats[k].onBeforeCompile = (s) => {
      s.uniforms.uId = id;
      s.fragmentShader =
        'uniform float uId;\n' + s.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.a=uId;');
    };
    mats[k].customProgramCacheKey = () => 'semn';
  }
  const B = {},
    sk = [];
  mdl.traverse((o) => {
    if (o.isBone) B[o.name.replace('Bip01_', '')] = o;
    if (o.isSkinnedMesh) {
      o.material = mats[o.material.name];
      o.castShadow = o.receiveShadow = true;
      o.layers.enable(2);
      o.frustumCulled = false;
      sk.push(o);
    }
  });
  const mx = new T.AnimationMixer(mdl),
    A = {};
  for (const k of g.animations) {
    A[k.name] = mx.clipAction(k);
    A[k.name].play();
    A[k.name].setEffectiveWeight(0);
  }
  // degetele strânse pe volan: palma spre coroană, apoi fiecare falangă se închide
  const FB = {};
  for (const S of ['L', 'R'])
    for (let f = 0; f < 5; f++)
      for (const e of ['', '1', '2']) {
        const b = B[S + '_Finger' + f + e];
        if (b) FB[S + f + e] = [b, b.quaternion.clone()];
      }
  const grip = (S, s, k) => {
    const TW = self.MANA || [0.95, 0.1, 0.72, 0.35],
      h = B[S + '_Hand'];
    h.rotateX(s * TW[0] * k);
    h.rotateY(TW[1] * s * k);
    for (let f = 0; f < 5; f++)
      for (const e of ['', '1', '2']) {
        const q = FB[S + f + e];
        if (!q) continue;
        q[0].quaternion.copy(q[1]);
        q[0].rotateZ((f ? TW[2] * (e ? 1 : 0.75) : TW[3] * (e ? 1 : 0.4)) * k);
      }
    h.updateWorldMatrix(false, true);
  };
  let bl = 0;
  const P = {
    id,
    root,
    B,
    sit: 0,
    head: 0,
    look: 0,
    update(dt, v, air) {
      bl = lerp(bl, v, Math.min(1, dt * 9));
      const mv = clamp(bl / 1.1, 0, 1),
        rn = clamp((bl - 1.9) / 1.7, 0, 1),
        s = P.sit;
      A.idle.setEffectiveWeight((1 - mv) * (1 - s) + 1e-4);
      A.walk.setEffectiveWeight(mv * (1 - rn) * (1 - s));
      A.run.setEffectiveWeight(mv * rn * (1 - s));
      A.sit.setEffectiveWeight(s);
      const k = lerp(bl / 1.4, bl / 3.07, rn),
        dw = A.walk.getClip().duration,
        dr = A.run.getClip().duration,
        D = lerp(dw, dr, rn);
      P.ph = ((P.ph || 0) + (dt * (air ? 0.15 : Math.max(0.0, k))) / D) % 1;
      A.walk.time = P.ph * dw;
      A.run.time = P.ph * dr;
      A.walk.timeScale = A.run.timeScale = 0;
      mx.update(dt);
      if (!s) {
        B.Head.rotation.x += P.look * 0.5 * (1 - mv);
      }
      root.updateWorldMatrix(true, true);
    },
    // picioare la pedale, mâini pe volan (ținte în lume)
    drive(car, k) {
      if (k < 0.01) return;
      const t = V(),
        up = car.up,
        fw = car.fw,
        L = (x, y, z) => car.in.localToWorld(t.set(x, y, z));
      const ln = car.LEAN || 0.1;
      B.Spine.rotateZ(-ln * k);
      B.Neck.rotateZ((ln - 0.1) * 0.8 * k);
      B.Spine.updateWorldMatrix(false, true);
      const po = V().copy(up).addScaledVector(fw, 0.4);
      ik(B.L_Thigh, B.L_Calf, B.L_Foot, L(...car.PED[0]), po, k);
      ik(
        B.R_Thigh,
        B.R_Calf,
        B.R_Foot,
        L(car.PED[1][0], car.PED[1][1], car.PED[1][2] + (car.thr > 0 ? 0.04 : 0)),
        po,
        k,
      );
      const st = car.steer * 7.5,
        po2 = V().copy(up).multiplyScalar(-1).addScaledVector(fw, -0.3),
        side = V(1, 0, 0).applyQuaternion(car.q);
      for (const s of [1, -1]) {
        const an = clamp(-st, -1.1, 1.1) * 1 + (s > 0 ? 0 : Math.PI),
          W = car.SW,
          x = Math.cos(an) * W[3],
          y = Math.sin(an) * W[3];
        L(W[0] + x, W[1] + y * W[4], W[2] + y * 0.4 * (W[4] < 0.95 ? 1 : 0.4));
        t.addScaledVector(fw, -0.075);
        ik(
          B[s > 0 ? 'L_UpperArm' : 'R_UpperArm'],
          B[s > 0 ? 'L_Forearm' : 'R_Forearm'],
          B[s > 0 ? 'L_Hand' : 'R_Hand'],
          t,
          po2.clone().addScaledVector(side, s * 0.7),
          k,
        );
        if (k > 0.5) grip(s > 0 ? 'L' : 'R', s, (k - 0.5) * 2);
      }
    },
    reach(tg, k) {
      ik(B.L_UpperArm, B.L_Forearm, B.L_Hand, tg, V(0, -1, 0), k);
    },
    bake(car) {
      root.updateMatrixWorld(true);
      car.g.updateMatrixWorld(true);
      const r = new T.Group();
      for (const m of sk) {
        const g = m.geometry.clone(),
          ps = g.attributes.position,
          t = V();
        for (let i = 0; i < ps.count; i++) {
          t.fromBufferAttribute(m.geometry.attributes.position, i);
          m.applyBoneTransform(i, t);
          t.applyMatrix4(m.matrixWorld);
          car.in.worldToLocal(t);
          ps.setXYZ(i, t.x, t.y, t.z);
        }
        g.deleteAttribute('skinIndex');
        g.deleteAttribute('skinWeight');
        g.computeVertexNormals();
        r.add(new T.Mesh(g, m.material));
      }
      return r;
    },
    face(on) {
      for (const m of sk) m.visible = on || m.material === mats.body;
    },
  };
  return P;
}
