// Mișcare la zi pentru ce vine prin rețea: starea primită e dusă înainte până în clipa de acum, iar micile diferențe se topesc lin
import * as T from 'three';
const V = () => new T.Vector3(),
  qa = new T.Quaternion(),
  ax = V(),
  q1 = new T.Quaternion(),
  q2 = new T.Quaternion(),
  p1 = V(),
  p2 = V(),
  v1 = V(),
  v2 = V();
// imediat după o ciocnire ține mișcarea calculată aici, până ajunge și starea de după lovitură a celuilalt
const lp = V(),
  lv = V();
export const pune = (c, S, t, dt, lat) => {
  const tin = c.tl && performance.now() - c.tl < 70 + 2 * lat;
  if (tin) {
    lp.copy(c.p);
    lv.copy(c.v);
  }
  if (!S.at(t, dt)) return false;
  if (tin) {
    S.ep.add(lp).sub(S.p);
    S.p.copy(lp);
    S.v.copy(lv);
  }
  c.p.copy(S.p);
  c.q.copy(S.q);
  c.v.copy(S.v);
  c.w.copy(S.w);
  return true;
};
export class Sinc {
  constructor() {
    this.B = [];
    this.ep = V();
    this.eq = new T.Quaternion();
    this.last = null;
    this.p = V();
    this.q = new T.Quaternion();
    this.v = V();
    this.w = V();
    this.sar = 0;
  }
  clear() {
    this.B.length = 0;
    this.last = null;
    this.ep.set(0, 0, 0);
    this.eq.identity();
  }
  // s = {t,p:[x,y,z],q:[..4],v:[..3],w:[..3]} cu t pe ceasul celui care trimite
  push(s) {
    const L = this.B[this.B.length - 1];
    if (L && s.t <= L.t) return false;
    // accelerația, din stările ultimelor ~60 ms; așa urmează și curbele, și frânarea
    s.a = [0, 0, 0];
    let r = null;
    for (let i = this.B.length - 1; i >= 0; i--) {
      r = this.B[i];
      if (s.t - r.t >= 45) break;
    }
    if (r && s.t - r.t >= 25 && s.t - r.t < 260) {
      const d = (s.t - r.t) / 1000;
      for (let k = 0; k < 3; k++) {
        const x = (s.v[k] - r.v[k]) / d;
        const m = Math.abs(s.v[0]) + Math.abs(s.v[2]) > 130 ? 3300 : 32;
        s.a[k] = Math.abs(x) > m * 1.9 ? 0 : Math.max(-m, Math.min(m, x));
      }
    }
    this.B.push(s);
    if (this.B.length > 12) this.B.shift();
    return true;
  }
  calc(s, t, p, q, v) {
    const A = Math.max(0, Math.min(0.3, (t - s.t) / 1000));
    v.fromArray(s.v);
    const sp = v.length();
    p.fromArray(s.p).addScaledVector(v, A);
    p.x += (s.a[0] * A * A) / 2;
    p.y += (s.a[1] * A * A) / 2;
    p.z += (s.a[2] * A * A) / 2;
    v.x += s.a[0] * A;
    v.y += s.a[1] * A;
    v.z += s.a[2] * A;
    if (sp < 0.3) v.fromArray(s.v);
    q.fromArray(s.q);
    ax.fromArray(s.w);
    const w = ax.length();
    if (w > 0.01 && A) q.premultiply(qa.setFromAxisAngle(ax.multiplyScalar(1 / w), w * A));
    q.normalize();
  }
  // t = clipa de acum pe ceasul celuilalt
  at(t, dt) {
    const s = this.B[this.B.length - 1];
    if (!s) return false;
    this.calc(s, t, p1, q1, v1);
    if (this.last && this.last !== s) {
      this.calc(this.last, t, p2, q2, v2);
      this.ep.add(p2).sub(p1);
      this.eq.multiply(q2).multiply(qa.copy(q1).invert()).normalize();
      const d = this.ep.length();
      this.sar = d;
      if (d > 7 + this.v.length() * 0.06 || Math.abs(this.eq.w) < 0.6) {
        this.ep.set(0, 0, 0);
        this.eq.identity();
      }
    }
    this.last = s;
    const k = Math.exp(-dt * (9 + this.ep.length() * 5));
    this.ep.multiplyScalar(k);
    qa.identity();
    if (this.eq.w < 0) this.eq.set(-this.eq.x, -this.eq.y, -this.eq.z, -this.eq.w);
    this.eq.slerp(qa, 1 - Math.exp(-dt * 11));
    this.p.copy(p1).add(this.ep);
    this.q.copy(this.eq).multiply(q1).normalize();
    this.v.copy(v1);
    this.w.fromArray(s.w);
    // celălalt nu mai trimite nimic (fereastră ascunsă, cădere de rețea): se oprește, nu zboară mai departe
    if (t - s.t > 450) {
      this.v.set(0, 0, 0);
      this.w.set(0, 0, 0);
    }
    return true;
  }
}
