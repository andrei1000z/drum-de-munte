// Motor V8 biturbo și cutie automată cu 8 trepte: cuplu după turație, întrerupere la schimbare, apoi trage din nou
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  WR = 0.37,
  K = 9.5493 / WR;
export const IDLE = 950,
  RED = 8200,
  VMAX = [95, 140, 188, 238, 288, 336, 382, 434]; // km/h la linia roșie în fiecare treaptă
export const RAT = VMAX.map((v) => RED / ((v / 3.6) * K)),
  RREV = RAT[0] * 0.95;
const TC = [
  [0, 0.35],
  [1000, 0.45],
  [2000, 0.68],
  [3000, 0.9],
  [3800, 1],
  [6900, 1],
  [7600, 0.97],
  [8200, 0.88],
  [8450, 0.3],
  [9000, 0],
];
export const torque = (r) => {
  for (let i = 1; i < TC.length; i++)
    if (r <= TC[i][0]) {
      const a = TC[i - 1],
        b = TC[i];
      return a[1] + ((b[1] - a[1]) * (r - a[0])) / (b[0] - a[0]);
    }
  return 0;
};
const TMAX = 1720;
export class Motor {
  constructor() {
    this.ev = [];
    this.gs = 1;
    /* gs = trepte mai lungi, pentru mașina nebună */ this.reset();
  }
  reset() {
    this.g = 1;
    this.rpm = IDLE;
    this.sh = 0;
    this.sT = 0.13;
    this.ts = 9;
    this.boost = 0;
    this.cut = 0;
    this.kick = 0;
    this.load = 0;
    this.eb = 0;
    this.ev.length = 0;
  }
  get rat() {
    return (this.g < 0 ? RREV : RAT[this.g - 1]) / this.gs;
  }
  shift(n) {
    const up = n > this.g && this.g > 0;
    this.up = up;
    this.sT = this.sh = up ? 0.125 : 0.15;
    this.g = n;
    this.ts = 0;
    this.boost *= up ? 0.72 : 0.95;
    this.ev.push(up ? 'up' : 'dn');
  }
  // sp = viteza mașinii, wv = viteza roților motoare; întoarce forța la roți (N)
  step(dt, thr, brk, sp, wv, dr, ground, pw, hb) {
    // motor distrus: se oprește
    if (pw <= 0) {
      this.rpm *= Math.exp(-dt * 2.2);
      if (this.rpm < 40) this.rpm = 0;
      this.load = this.boost = this.eb = 0;
      this.g = 1;
      this.sh = this.cut = 0;
      return 0;
    }
    const va = Math.abs(sp);
    let a = Math.abs(thr);
    if (thr < 0 && sp < 1.5) {
      if (this.g > 0) {
        this.g = -1;
        this.ts = 0;
        this.ev.push('dn');
      }
    } else if (this.g < 0 && ((thr > 0 && sp > -1.5) || sp > 1)) {
      this.g = 1;
      this.ts = 0;
      this.ev.push('dn');
    }
    this.ts += dt;
    let rat = this.rat;
    // decizia: după viteza reală când roțile patinează, altfel după roți
    if (this.g > 0 && this.sh <= 0) {
      const v = dr > 0.4 || ground < 3 ? Math.min(Math.abs(wv), va * 1.3 + 4) : Math.abs(wv),
        r = v * K * rat;
      // gaz puțin = schimbă devreme și merge liniștit; gaz la podea = trage până în roșu
      if (
        r > (a > 0.75 || a < 0.1 || dr > 0.4 ? 7950 : 2700 + a * 6200) &&
        this.g < 8 &&
        a > 0.1 &&
        ground > 1 &&
        this.ts > 0.22
      ) {
        if (!(dr > 0.4 && va * K * rat < 5200)) this.shift(this.g + 1);
      } else if (this.g > 1 && this.ts > 0.2) {
        const lo = brk > 0.2 ? 5600 : a > 0.75 ? 4350 : 1350 + a * 1300;
        if (r < lo && ground > 1) {
          let n = this.g - 1;
          if (a > 0.75) while (n > 1 && (va * K * RAT[n - 2]) / this.gs < 6900) n--;
          if ((va * K * RAT[n - 1]) / this.gs < 7700) this.shift(n);
        }
      }
      rat = this.rat;
    }
    const wr = Math.abs(wv) * K * rat,
      slip = cl(1 - va / 11, 0, 1),
      free = hb && a > 0 && va < 3;
    let tg = Math.max(IDLE, wr, IDLE + a * 4100 * slip);
    if (free) tg = 8600;
    if (!ground && a > 0) tg = Math.max(tg, 8600);
    if (this.sh > 0) {
      this.sh -= dt;
      this.rpm += (Math.max(IDLE, wr) - this.rpm) * (1 - Math.exp(-dt * (this.up ? 26 : 20)));
      if (this.sh <= 0) {
        this.kick = this.up && a > 0.5 ? 1 : 0;
        this.ev.push('in');
      }
    } else this.rpm += (tg - this.rpm) * (1 - Math.exp(-dt * (tg > this.rpm ? 16 : 22)));
    if (this.rpm > 8380 && this.cut <= 0) {
      this.cut = 0.055;
      this.ev.push('lim');
    }
    if (this.cut > 0) {
      this.cut -= dt;
      this.rpm -= dt * 9000;
    }
    this.kick = Math.max(0, this.kick - dt * 4.5);
    const T = torque(this.rpm),
      bt = a * T;
    this.boost += (bt - this.boost) * (1 - Math.exp(-dt * (bt > this.boost ? 4.2 : 9)));
    const on = this.sh > 0 || this.cut > 0 ? 0 : 1;
    this.load += ((on ? a : 0) - this.load) * (1 - Math.exp(-dt * 40));
    // frâna de motor
    this.eb = a > 0.02 ? 0 : (((70 + this.rpm * 0.02) * rat) / WR) * Math.min(1, va / 3) * Math.min(pw, 1);
    return (
      ((Math.sign(thr) * a * on * TMAX * T * (0.62 + 0.38 * this.boost) * (1 + 0.18 * this.kick) * rat * 0.93) / WR) *
      pw *
      (this.g < 0 ? cl((17 - va) / 3, 0, 1) * 0.5 : 1)
    );
  }
}
