// First-person view: see the world through your Foldling's eyes. The worlds and the jumping levels share it.
const Eyes = {
  yaw: null, pitch: 0, back: 0, dip: 0,
  get on() { return !!S?.eyes; },
  reset() { this.yaw = null; this.pitch = this.back = this.dip = 0; },
  start(P) { if (this.yaw === null) this.yaw = P.yaw; },
  // sideways turns you, up and down walk: gives back the step to take
  steer(x, z, dt) { x = Math.max(-1, Math.min(1, x)); z = Math.max(-1, Math.min(1, z)); this.yaw -= x * Math.abs(x) * 2.4 * dt; return [-z * Math.sin(this.yaw), -z * Math.cos(this.yaw)]; },
  // dragging with a mouse looks around; a finger still steers
  drag(s, e) {
    if (!this.on || e.pointerType !== 'mouse') return false; if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) s.on = true; s.look = true;
    if (s.on && this.yaw !== null) { this.yaw -= (e.clientX - (s.px ?? s.x)) * .006; this.pitch = Math.max(-.9, Math.min(.9, this.pitch - (e.clientY - (s.py ?? s.y)) * .004)); } s.px = e.clientX; s.py = e.clientY; return true;
  },
  // tilt: how far to look down; back: step away from something right in front of you
  see(C, [x, y, z], asp, dt, tilt, back) {
    const q = Math.min(1, dt * 6); this.dip += (tilt - this.dip) * q; this.back += (back - this.back) * q; const p = this.pitch + this.dip, d = [Math.sin(this.yaw) * Math.cos(p), Math.sin(p), Math.cos(this.yaw) * Math.cos(p)];
    C.eye = [x - Math.sin(this.yaw) * this.back, y + 1.25, z - Math.cos(this.yaw) * this.back]; C.at = C.eye.map((v, i) => v + d[i] * 7); C.fov = asp < 1 ? 1.3 : 1.1;
  },
};
