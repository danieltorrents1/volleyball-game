// The knock of a blow on the camera: a shove along the blow that springs back, and a rumble for blasts.
const STIFF = 46; // how fast the camera springs back, radians per second
const LOOSE = 0.42; // damping: it swings past the middle about once
const SWING = STIFF * Math.sqrt(1 - LOOSE * LOOSE);
const PEAK = 0.59; // how far a shove of 1 * STIFF really gets with that damping, so that `size` is what you see
const RUMBLE = 7.5; // how fast a rumble dies, per second

export class Shake {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.roll = 0;
    this.at = [0, 0, 0, 0]; // where the spring is: x, y, z, roll
    this.v = [0, 0, 0, 0];
    this.rumble = 0;
    this.time = 0;
  }

  clear() {
    this.at.fill(0);
    this.v.fill(0);
    this.rumble = this.x = this.y = this.z = this.roll = 0;
  }

  /** Shoves the camera `size` metres along d (which may be null), and leans it by `lean` radians. */
  kick(size, d, lean = 0) {
    const v = (size * STIFF) / PEAK;
    if (d) for (let i = 0; i < 3; i++) this.v[i] += d[i] * v;
    this.v[3] += (lean * STIFF) / PEAK;
    // However much happens at once, it never swings further than one good explosion.
    const most = (0.13 * STIFF) / PEAK;
    const l = Math.hypot(this.v[0], this.v[1], this.v[2]);
    if (l > most) for (let i = 0; i < 3; i++) this.v[i] *= most / l;
    this.v[3] = Math.max(-1.6, Math.min(1.6, this.v[3]));
  }

  roar(size) {
    this.rumble = Math.max(this.rumble, size);
  }

  update(dt) {
    this.time += dt;
    // The exact solution for a damped spring, so it moves the same at 20 frames a second as at 120.
    const e = Math.exp(-LOOSE * STIFF * dt);
    const c = Math.cos(SWING * dt);
    const s = Math.sin(SWING * dt) / SWING;
    for (let i = 0; i < 4; i++) {
      const x = this.at[i];
      const v = this.v[i];
      this.at[i] = e * (x * c + (v + LOOSE * STIFF * x) * s);
      this.v[i] = e * (v * c - (LOOSE * STIFF * v + STIFF * STIFF * x) * s);
    }
    this.rumble *= Math.exp(-RUMBLE * dt);
    if (this.rumble < 0.0005) this.rumble = 0;
    const r = this.rumble;
    const t = this.time;
    this.x = this.at[0] + r * (Math.sin(t * 71) * 0.6 + Math.sin(t * 113 + 1) * 0.4);
    this.y = this.at[1] + r * (Math.sin(t * 83 + 2) * 0.6 + Math.sin(t * 127) * 0.4);
    this.z = this.at[2] + r * (Math.sin(t * 77 + 4) * 0.6 + Math.sin(t * 101 + 3) * 0.4);
    this.roll = this.at[3] + r * 0.16 * Math.sin(t * 61 + 5);
  }
}
