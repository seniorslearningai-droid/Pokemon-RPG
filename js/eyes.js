// First-person view: see the world through your Foldling's eyes. The worlds and the jumping levels share it.
// Every turn is slow and eases in and out, because a view that swings round quickly makes people dizzy.
const Eyes = {
  TURN: .95, // the fastest the keys or a finger turn you, in radians a second (about 55 degrees)
  yaw: null, pitch: 0, back: 0, dip: 0, rate: 0, dx: 0, dy: 0, face: null,
  get on() { return !!S?.eyes; },
  reset() { this.yaw = null; this.face = null; this.pitch = this.back = this.dip = this.rate = this.dx = this.dy = 0; },
  start(P) { if (this.yaw === null) this.yaw = P.yaw; },
  // sideways turns you, up and down walk: gives back the step to take
  steer(x, z, dt) { x = Math.max(-1, Math.min(1, x)); z = Math.max(-1, Math.min(1, z)); this.rate += (x * Math.abs(x) * this.TURN - this.rate) * Math.min(1, dt * 6); this.yaw -= this.rate * dt; if (x) this.face = null; return [-z * Math.sin(this.yaw), -z * Math.cos(this.yaw)]; },
  toward(a, dt) { const d = Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)), m = this.TURN * 1.3 * dt; this.yaw += Math.max(-m, Math.min(m, d * Math.min(1, dt * 4))); },
  // dragging with a mouse looks around; a finger still steers
  drag(s, e) {
    if (!this.on || e.pointerType !== 'mouse') return false; if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) s.on = true; s.look = true;
    if (s.on && this.yaw !== null) { this.face = null; this.dx += (e.clientX - (s.px ?? s.x)) * .0025; this.dy += (e.clientY - (s.py ?? s.y)) * .002; } s.px = e.clientX; s.py = e.clientY; return true;
  },
  // tilt: how far to look down; back: step away from something right in front of you
  see(C, [x, y, z], asp, dt, tilt, back) {
    const q = Math.min(1, dt * 2.5), m = Math.min(1, dt * 9), mx = this.dx * m, my = this.dy * m; this.dx -= mx; this.dy -= my; this.yaw -= mx; this.pitch = Math.max(-.9, Math.min(.9, this.pitch - my));
    if (this.face !== null) { this.toward(this.face, dt); this.pitch -= this.pitch * q; } this.dip += (tilt - this.dip) * q; this.back += (back - this.back) * q; const p = this.pitch + this.dip, d = [Math.sin(this.yaw) * Math.cos(p), Math.sin(p), Math.cos(this.yaw) * Math.cos(p)];
    C.eye = [x - Math.sin(this.yaw) * this.back, y + 1.25, z - Math.cos(this.yaw) * this.back]; C.at = C.eye.map((v, i) => v + d[i] * 7); C.fov = 2 * Math.atan(.84 / Math.hypot(1, asp)); C.bend = true; // the same width of view on every screen, and nothing grows near the edges
  },
};
