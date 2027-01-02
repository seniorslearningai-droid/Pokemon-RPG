// A small WebGL2 engine: mesh building, natural materials, sun and sky light, soft shadows, water and clouds.

const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, k) => a.map((x, i) => x + (b[i] - x) * k),
};
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  ortho(r, n, f) { return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  look(e, c) { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
  trs(p, ry, s, rz = 0) { // place, turn, tip over and scale
    const c = Math.cos(ry), n = Math.sin(ry), a = Math.cos(rz), b = Math.sin(rz);
    return new Float32Array([c * a * s[0], b * s[0], -n * a * s[0], 0, -c * b * s[1], a * s[1], n * b * s[1], 0, n * s[2], 0, c * s[2], 0, p[0], p[1], p[2], 1]);
  },
};

// Unit spheres with 20, 80, 320 or 1280 flat faces
const icoCache = [];
function ico(d) {
  if (icoCache[d]) return icoCache[d];
  if (d) return icoCache[d] = ico(d - 1).flatMap(([a, b, c]) => { const m = (p, q) => V.norm(V.add(p, q)), x = m(a, b), y = m(b, c), z = m(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; });
  const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V.norm);
  return icoCache[0] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map(f => f.map(i => v[i]));
}
const rad = Math.PI / 180;
function rot(p, r) {
  if (!r) return p; let [x, y, z] = p, c, s;
  if (r[0]) { c = Math.cos(r[0] * rad); s = Math.sin(r[0] * rad); [y, z] = [y * c - z * s, y * s + z * c]; }
  if (r[1]) { c = Math.cos(r[1] * rad); s = Math.sin(r[1] * rad); [x, z] = [x * c + z * s, -x * s + z * c]; }
  if (r[2]) { c = Math.cos(r[2] * rad); s = Math.sin(r[2] * rad); [x, y] = [x * c - y * s, x * s + y * c]; }
  return [x, y, z];
}

// What a surface is made of. The shader gives each its own texture and shine.
const MAT = { plain: 0, ground: 1, water: 3, leaf: 4, stone: 5, skin: 6, wood: 7, wall: 8, roof: 9, metal: 10 };
const STRIDE = 12; // position, normal, colour, sway, glow, material

// Collects coloured triangles. Options: f = sway, g = glow, r = rotation, d = detail, m = material.
class Builder {
  constructor() { this.v = []; this.T = p => p; this.seed = 7; this.mat = MAT.skin; this.unit = 1; }
  // Triangle with its own normals, colours and sways (leaves and grass)
  raw(ps, ns, cs, fs, m) {
    const o = this.T([0, 0, 0]);
    for (let i = 0; i < 3; i++) { const p = this.T(ps[i]), n = V.norm(V.sub(this.T(ns[i]), o)); this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], cs[i][0], cs[i][1], cs[i][2], fs[i], 0, -m); }
  }
  // Grass blade: only the tip sways, and it is lit like the ground it grows from
  blade(p, a, h, w, lean, c1, c2, f = .5) {
    const x = Math.cos(a), z = Math.sin(a), n = V.norm([x * .35, 1, z * .35]);
    this.raw([[p[0] - z * w, p[1], p[2] + x * w], [p[0] + z * w, p[1], p[2] - x * w], [p[0] + x * lean, p[1] + h, p[2] + z * lean]], [n, n, n], [c1, c1, c2], [0, 0, f], MAT.leaf);
  }
  // A clump of real leaves around a dark middle
  leaves(p, r, col, n, size = .115, f = .22) {
    const c = hex(col); this.ball(p, r.map(q => q * .8), '#' + c.map(q => Math.round(q * 110).toString(16).padStart(2, '0')).join(''), { d: 1, f: f * .6, m: MAT.leaf });
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + this.rnd(), d = [Math.cos(a) * q, y, Math.sin(a) * q], k = .8 + this.rnd() * .27, at = [p[0] + d[0] * r[0] * k, p[1] + d[1] * r[1] * k, p[2] + d[2] * r[2] * k];
      const t = V.norm([this.rnd() - .5, this.rnd() - .7, this.rnd() - .5]), u = V.norm(V.cross(V.add(d, V.mul(t, .8)), t)), z = size * (.7 + this.rnd() * .6), sh = (.62 + .4 * (y * .5 + .5)) * (.82 + this.rnd() * .36), cc = [c[0] * sh * (.95 + this.rnd() * .15), c[1] * sh, c[2] * sh];
      const A = V.add(at, V.mul(t, z)), B = V.add(at, V.mul(t, -z)), C = V.add(at, V.mul(u, z * .55)), D = V.add(at, V.mul(u, -z * .55)), N = V.norm(V.add(d, V.mul(t, .25)));
      this.raw([A, C, B], [N, N, N], [cc, cc, cc], [f, f, f], MAT.leaf); this.raw([A, B, D], [N, N, N], [cc, cc, cc], [f, f, f], MAT.leaf);
    }
  }
  // Uneven boulder
  boulder(p, r, col, o = {}) {
    const c = hex(col), s = this.rnd() * 9, m = q => { const k = 1 + .2 * Math.sin(q[0] * 3.1 + s) * Math.cos(q[2] * 2.7 - s) + .12 * Math.sin(q[1] * 5 + q[0] * 4 + s * 2); return V.add([q[0] * r[0] * k, q[1] * r[1] * k, q[2] * r[2] * k], p); };
    for (const [a, b, d] of ico(o.d ?? 2)) { const cs = o.top ? [a, b, d].map(q => q[1] > .35 ? hex(o.top) : c) : c; this.tri(m(a), m(b), m(d), cs, { m: MAT.stone, ...o }, p); }
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  tri(a, b, c, col, o = {}, ctr) {
    a = this.T(a); b = this.T(b); c = this.T(c);
    let n = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
    if (ctr && V.dot(n, V.sub(V.mul(V.add(V.add(a, b), c), 1 / 3), this.T(ctr))) < 0) n = V.mul(n, -1);
    const m = o.m ?? this.mat, many = Array.isArray(col[0]); // one colour, or one for each corner
    [a, b, c].forEach((p, i) => { const k = many ? col[i] : col; this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], k[0], k[1], k[2], o.f || 0, o.g || 0, m); });
  }
  ball(p, r, col, o = {}) {
    col = hex(col); const m = q => V.add(rot([q[0] * r[0], q[1] * r[1], q[2] * r[2]], o.r), p);
    for (const [a, b, c] of ico(o.d ?? (Math.max(...r) / this.unit > .5 ? 3 : 2))) this.tri(m(a), m(b), m(c), col, o, p);
  }
  cone(a, b, r1, r2, col, o = {}) {
    col = hex(col); const n = o.n || 8, d = V.norm(V.sub(b, a)), u = V.norm(V.cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = V.cross(d, u), mid = V.mix(a, b, .5);
    const at = (c, r, i) => { const t = 2 * Math.PI * (i + (o.t || 0)) / n; return V.add(c, V.add(V.mul(u, Math.cos(t) * r), V.mul(w, Math.sin(t) * r))); };
    for (let i = 0; i < n; i++) {
      const p = at(a, r1, i), q = at(a, r1, i + 1), s = at(b, r2, i), t = at(b, r2, i + 1);
      if (r1) { this.tri(p, q, s, col, o, mid); if (!o.open) this.tri(a, p, q, col, o, mid); }
      if (r2) { this.tri(q, t, s, col, o, mid); if (!o.open) this.tri(b, s, t, col, o, mid); } else if (!r1) return;
      if (!r1) this.tri(p, s, t, col, o, mid);
    }
  }
  tube(pts, r, col, o = {}) {
    const c = hex(col), n = o.n || 7, k = o.k || 4, P = [], R = Array.isArray(r) ? r : [r, r];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      for (let j = 0; j < k; j++) { const t = j / k; P.push(p1.map((_, a) => .5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t))); }
    }
    P.push(pts.at(-1));
    let u = null; const rings = P.map((p, i) => {
      const d = V.norm(V.sub(P[i + 1] || p, P[i - 1] || p)); u = V.norm(V.sub(u || (Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), V.mul(d, V.dot(u || (Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), d))));
      const w = V.cross(d, u), x = i / (P.length - 1), q = R[0] + (R[1] - R[0]) * x;
      return Array.from({ length: n }, (_, a) => { const t = 2 * Math.PI * a / n; return V.add(p, V.add(V.mul(u, Math.cos(t) * q), V.mul(w, Math.sin(t) * q))); });
    });
    for (let i = 0; i < rings.length; i++) {
      const oo = o.f ? { ...o, f: o.f * i / rings.length } : o;
      for (let a = 0; a < n; a++) {
        const b = (a + 1) % n;
        if (i < rings.length - 1) { const m = V.mix(P[i], P[i + 1], .5); this.tri(rings[i][a], rings[i][b], rings[i + 1][a], c, oo, m); this.tri(rings[i][b], rings[i + 1][b], rings[i + 1][a], c, oo, m); }
        if (!i) this.tri(P[0], rings[0][a], rings[0][b], c, oo, P[1]); if (i === rings.length - 1) this.tri(P[i], rings[i][a], rings[i][b], c, oo, P[i - 1]);
      }
    }
  }
  // Flat shape with thickness; `b` pushes the middle out so it catches the light like a crease
  slab(p, pts, th, col, o = {}) {
    const c = hex(col), n = pts.length, cx = pts.reduce((s, q) => s + q[0], 0) / n, cy = pts.reduce((s, q) => s + q[1], 0) / n;
    const m = q => V.add(rot(q, o.r), p), ctr = m([cx, cy, 0]), F = m([cx, cy, th / 2 + (o.b || 0)]), B = m([cx, cy, -th / 2 - (o.b || 0)]);
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i], [z, w] = pts[(i + 1) % n], a = m([x, y, th / 2]), b = m([z, w, th / 2]), d = m([x, y, -th / 2]), e = m([z, w, -th / 2]);
      this.tri(F, a, b, c, o, ctr); this.tri(B, d, e, c, o, ctr); this.tri(a, b, d, c, o, ctr); this.tri(b, e, d, c, o, ctr);
    }
  }
  box(p, s, col, o = {}) { const [x, y] = [s[0] / 2, s[1] / 2]; this.slab(p, [[-x, -y], [x, -y], [x, y], [-x, y]], s[2], col, o); }
}

// Rounds off normals between faces that meet at a gentle angle; real edges stay crisp.
function smooth(v) {
  const n = v.length / STRIDE, out = new Float32Array(v), next = new Int32Array(n).fill(-1), head = new Map();
  for (let i = 0; i < n; i++) { const o = i * STRIDE; if (v[o + 11] < 0) continue; const k = (Math.round(v[o] * 500) * 73856093) ^ (Math.round(v[o + 1] * 500) * 19349663) ^ (Math.round(v[o + 2] * 500) * 83492791), h = head.get(k); if (h !== undefined) next[i] = h; head.set(k, i); }
  for (const h of head.values()) for (let i = h; i >= 0; i = next[i]) {
    const o = i * STRIDE, a = v[o + 3], b = v[o + 4], c = v[o + 5]; let x = 0, y = 0, z = 0;
    for (let j = h; j >= 0; j = next[j]) { const q = j * STRIDE; if (a * v[q + 3] + b * v[q + 4] + c * v[q + 5] > .55) { x += v[q + 3]; y += v[q + 4]; z += v[q + 5]; } }
    const l = Math.hypot(x, y, z) || 1; out[o + 3] = x / l; out[o + 4] = y / l; out[o + 5] = z / l;
  }
  for (let i = 11; i < out.length; i += STRIDE) out[i] = Math.abs(out[i]);
  return out;
}

// One repeating noise picture: r = height, g and b = its slope, a = fine grain
let noisePic;
function noise256() {
  if (noisePic) return noisePic; const N = 256, h = new Float32Array(N * N); let sd = 99; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (const [cells, amp] of [[4, .5], [8, .27], [16, .15], [32, .09], [64, .06]]) { const g = Float32Array.from({ length: cells * cells }, rnd), st = N / cells, e = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / st, Y = y / st, i = Math.floor(X), j = Math.floor(Y), u = e(X - i), w = e(Y - j), G = (a, b) => g[(b % cells) * cells + a % cells]; h[y * N + x] += amp * ((G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - w) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * w); } }
  let lo = 9, hi = -9; for (const q of h) { lo = Math.min(lo, q); hi = Math.max(hi, q); } const o = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + (x + N) % N], cl = q => Math.max(0, Math.min(255, q));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; o[i] = cl((at(x, y) - lo) / (hi - lo) * 255); o[i + 1] = cl(128 + (at(x + 1, y) - at(x - 1, y)) * 1500); o[i + 2] = cl(128 + (at(x, y + 1) - at(x, y - 1)) * 1500); o[i + 3] = rnd() * 255; }
  return noisePic = o;
}

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec3 e;
uniform mat4 VP, M, L; uniform float T; uniform vec3 gait, E; out vec3 vn, vc, vw, vo; out float vg; out vec4 vl; flat out float vm;
void main() { vec3 q = p; float s = e.x;
  if (s < 0.) { // part of a leg (see findLegs): swing it from the hip, lifting the foot on its way forward
    float c = floor(-s / 10.), hip = -s - c * 10., other = mix(mod(c, 2.), floor(c / 2.), gait.z), // walking: legs take turns, running: front pair, then back pair
      k = clamp(1. - p.y / hip, 0., 1.) * gait.y, a = gait.x + other * 3.14159; s = 0.;
    q.z += cos(a) * k * min(.42, .12 + hip * .4); q.y += max(0., -sin(a)) * k * min(.26, .1 + hip * .16); }
  if (abs(abs(e.z) - 4.) < .5) { // grass and leaves: a slow breeze rolls across and bends neighbours together, all one way; right in front of your eyes they hardly stir
    vec3 b = (M * vec4(p, 1.)).xyz; float along = dot(b.xz, vec2(.8, .6)), wind = .35 + .5 * sin(T * .55 - along * .22) + .15 * sin(T * .9 - along * .5 + b.x * .1);
    q.xz += vec2(.8, .6) * wind * s * .08 * smoothstep(.5, 9., distance(b, E)); s = 0.; }
  q.x += sin(T * 1.9 + p.y * 1.6 + p.z) * s * .12; q.z += cos(T * 1.6 + p.y * 1.6 + p.x) * s * .1; q.y += sin(T * 1.5 + p.x * 1.3 + p.z * 1.1) * s * .04;
  vec4 w = M * vec4(q, 1.); vw = w.xyz; vo = p; vn = mat3(M) * n; vc = c; vg = e.y; vm = e.z; vl = L * w; gl_Position = VP * w; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vn, vc, vw, vo; in float vg; in vec4 vl; flat in float vm; out vec4 o;
uniform vec3 S, E, F, sunC, skyC, gndC, skyT; uniform vec4 tint, cut; uniform vec2 fog; uniform float A, shOn, T, lite; uniform sampler2DShadow sh; uniform sampler2D nz;
vec4 tex3(vec3 p, vec3 w) { vec4 x = texture(nz, p.zy), y = texture(nz, p.xz), z = texture(nz, p.xy);
  return vec4(y.g * w.y + z.g * w.z + .5 * w.x, x.b * w.x + z.b * w.z + .5 * w.y, x.g * w.x + y.b * w.y + .5 * w.z, x.r * w.x + y.r * w.y + z.r * w.z); }
void main() {
  if (cut.w > 0. && vw.y > .9) { vec3 h = cut.xyz - E, r = vw - E; float H = length(h), z = dot(r, h / H); // see through whatever stands between the camera and cut.xyz
    if (z < H - 1. && z > 0.) { float q = length(r - h / H * z) * H / z / cut.w; if (q < .75 || (q < 1. && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < 1.)) discard; } }
  if (shOn < .5) { o = vec4(1.); return; }
  vec3 N = normalize(vn), V = normalize(E - vw), a = pow(vc, vec3(2.2)); float m = floor(vm + .5), wrap = 0., gloss = 20., spec = .03, sheen = 0., thru = 0.;
  if (m == 1.) { // earth, sand, grass and snow
    vec4 t1 = texture(nz, vo.xz * .035), t2 = texture(nz, vo.xz * .21), t3 = texture(nz, vo.xz * 1.3); a *= mix(.66, 1.34, t1.r) * mix(.72, 1.28, t2.r) * mix(.8, 1.2, t3.r);
    a *= mix(vec3(.93, 1., 1.05), vec3(1.12, 1., .84), smoothstep(.3, .7, t2.b)); N = normalize(N - vec3(t2.g - .5, 0., t2.b - .5) * .7 - vec3(t3.g - .5, 0., t3.b - .5) * .8); a *= mix(1., .55, smoothstep(-.3, -.6, vw.y));
  } else if (m == 3.) { // water
    vec4 t1 = texture(nz, vw.xz * .06 + T * vec2(.012, .008)), t2 = texture(nz, vw.xz * .17 - T * vec2(.016, .021)); N = normalize(vec3(-(t1.g + t2.g - 1.) * .7, 1., -(t1.b + t2.b - 1.) * .7)); a *= mix(.5, .95, t1.r);
  } else if (m == 4.) { wrap = .35; thru = .5; spec = .012; if (!gl_FrontFacing && dot(N, V) < 0.) N = normalize(N + V * .4); }
  else {
    vec3 w = pow(abs(N), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = m == 7. ? vo * vec3(2.2, .22, 2.2) : m == 5. ? vo * .45 : m == 6. ? vo * 1.1 : vo * .5; vec4 t = tex3(q, w), t2 = tex3(q * 3.7, w); float b = .3;
    if (m == 5.) { b = 1.3; a *= mix(.5, 1.5, t.a) * mix(.75, 1.25, t2.a); } else if (m == 7.) { b = .9; a *= mix(.55, 1.4, t.a); }
    else if (m == 6.) { b = .22; a *= mix(.86, 1.14, t2.a); wrap = .22; sheen = .3; float ink = 1. - smoothstep(.035, .06, max(a.r, max(a.g, a.b))); spec = mix(.05, .9, ink); gloss = mix(24., 160., ink); }
    else if (m == 8.) { b = .4; a *= mix(.82, 1.14, t.a) * mix(.92, 1.08, t2.a); }
    else if (m == 9.) { b = .3; float row = fract(vo.y * 2.6), col = fract(vo.z * 1.6 + step(.5, fract(vo.y * 1.3)) * .5); a *= mix(.55, 1.08, smoothstep(0., .25, row)) * mix(.75, 1., smoothstep(0., .06, col)) * mix(.75, 1.2, t.a); }
    else if (m == 10.) { spec = .35; gloss = 50.; a *= mix(.7, 1.2, t.a); }
    N = normalize(N - (t.xyz - .5) * b - (t2.xyz - .5) * b * .7);
  }
  float nl = dot(N, S), d = max((nl + wrap) / (1. + wrap), 0.), k = 0.; vec3 q = vl.xyz * .5 + .5;
  if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && q.z < 1.) { float b = .0011 + .003 * (1. - max(nl, 0.)); if (lite > .5) k = texture(sh, vec3(q.xy, q.z - b)); else { for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) k += texture(sh, vec3(q.xy + vec2(i, j) * .0011, q.z - b)); k /= 9.; } float ed = max(abs(q.x - .5), abs(q.y - .5)); k = mix(k, 1., smoothstep(.42, .5, ed)); } else k = 1.;
  vec3 H = normalize(S + V), amb = mix(gndC, skyC, N.y * .5 + .5), col; float nv = max(dot(N, V), 0.);
  if (m == 3.) { vec3 R = reflect(-V, N); float fr = .03 + .97 * pow(1. - nv, 5.); vec3 rs = pow(mix(F, skyT, clamp(R.y * 1.4, 0., 1.)), vec3(2.2)); col = mix(a * (amb + sunC * .5 * mix(.5, 1., k)), rs * 1.1, clamp(fr * 1.2, 0., 1.)) + sunC * k * (pow(max(dot(N, H), 0.), 260.) * 2.2 + pow(max(dot(N, H), 0.), 40.) * .08); }
  else { col = a * (amb + sunC * d * k) + a * sunC * thru * k * pow(max(dot(-V, S), 0.), 3.) + sunC * k * spec * pow(max(dot(N, H), 0.), gloss) * step(0., nl) + skyC * (a + .04) * sheen * pow(1. - nv, 3.); }
  col = col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14); col = pow(clamp(col, 0., 1.), vec3(.4545)); col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, .86); // film-like tones
  col = mix(col, vc * 1.12, vg); col = mix(col, tint.rgb, tint.a);
  col = mix(col, F, smoothstep(fog.x, fog.y, length(E - vw))); o = vec4(col * A, A); }`;
const SKYV = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(uv, 1., 1.); }`;
const SKYF = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 X, Y, Z, S, top, low; uniform float T; uniform sampler2D nz;
void main() { vec3 d = normalize(X * uv.x + Y * uv.y - Z); float h = max(d.y, 0.); vec3 c = mix(low, top, pow(clamp(h * 1.7, 0., 1.), .6)); vec2 p = d.xz / (h + .16) * .1;
  float n = texture(nz, p + T * .0016).r * .62 + texture(nz, p * 2.7 - T * .001).r * .38, k = smoothstep(.5, .74, n) * smoothstep(.0, .16, h), lum = dot(mix(low, vec3(1.), .5), vec3(.33));
  c = mix(c, mix(low, vec3(1.), .75) * mix(1., .84, smoothstep(.62, .9, n)) * min(1., lum * 1.25), k * .85); float s = max(dot(d, S), 0.); c += vec3(1., .85, .6) * (pow(s, 300.) * .8 + pow(s, 12.) * .13);
  float dark = smoothstep(.2, .08, dot(top, vec3(.33))); if (dark > 0.) { vec2 g = vec2(atan(d.x, d.z) * 26., d.y * 34.), id = floor(g), f = fract(g) - .5; vec3 r = fract(sin(vec3(dot(id, vec2(12.7, 78.2)), dot(id, vec2(39.3, 11.1)), dot(id, vec2(73.1, 52.2)))) * 43758.5); float tw = .7 + .3 * sin(T * 2. + r.z * 40.); c += dark * step(.45, r.z) * tw * mix(vec3(.7, .8, 1.), vec3(1., .85, .7), r.x) * smoothstep(.13, .0, length(f - (r.xy - .5) * .6)); }
  o = vec4(c, 1.); }`;

// A flat picture stretches things near its edges. First person bends it a little, so things cover the same
// area wherever they are on the screen: nothing grows or seems to come closer as you turn.
const BENDF = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D pic; uniform vec2 half_; uniform float K;
void main() { vec2 q = uv * half_ / K; float d = dot(q, q); q *= sqrt(1. - d * .25) / (1. - d * .5); o = texture(pic, q / half_ * .5 + .5); }`;

const squeeze = rr => { const c = 1 / Math.sqrt(1 + rr); return c * Math.sqrt(2 / (1 + c)); }; // rr: how far from the middle, squared

const DAY = { sun: [1.5, 1.32, 1.05], sky: [.5, .58, .7], gnd: [.27, .25, .2] };

class Renderer {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!g) throw Error('no webgl2');
    this.c = canvas; const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); return x; };
    const make = (v, f, names) => { const p = g.createProgram(), u = {}; g.attachShader(p, sh(g.VERTEX_SHADER, v)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); for (const k of names.split(' ')) u[k] = g.getUniformLocation(p, k); return [p, u]; };
    [this.p, this.u] = make(VS, FS, 'VP M L T gait S E F tint fog cut A shOn lite sh nz sunC skyC gndC skyT'); [this.sp, this.su] = make(SKYV, SKYF, 'X Y Z S top low T nz'); [this.bp, this.bu] = make(SKYV, BENDF, 'pic half_ K'); this.none = g.createVertexArray();
    this.nz = g.createTexture(); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.nz); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 256, 256, 0, g.RGBA, g.UNSIGNED_BYTE, noise256()); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.activeTexture(g.TEXTURE0);
    this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT24, 2048, 2048, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.tex, 0); g.drawBuffers([g.NONE]); g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.sun = V.norm([.62, .95, .6]);
  }
  mesh(b) {
    const g = this.g, vao = g.createVertexArray(), buf = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, smooth(b.v), g.STATIC_DRAW);
    [[3, 0], [3, 12], [3, 24], [3, 36]].forEach(([n, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, STRIDE * 4, o); });
    return { vao, buf, n: b.v.length / STRIDE };
  }
  free(m) { if (m) { this.g.deleteBuffer(m.buf); this.g.deleteVertexArray(m.vao); } }
  // items: {mesh, m, tint, a, noShadow, gait, stride, run}
  draw(items, { eye, at, fov = .7, t: time = 0, fog = [1e4, 2e4], fogCol = [1, 1, 1], R = 9, shadow = true, cut = [0, 0, 0, 0], light = DAY, sky, lite = false, bend = false }) {
    const g = this.g, u = this.u, w = this.c.width, h = this.c.height; g.useProgram(this.p);
    const sx = V.norm(V.cross([0, 1, 0], this.sun)), sy = V.cross(this.sun, sx), dot = R / 1024; // move the shadow picture in whole dots, so shadow edges do not shimmer as you walk
    const mid = [sx, sy].reduce((p, a) => { const d = V.dot(at, a); return V.add(p, V.mul(a, Math.round(d / dot) * dot - d)); }, at), L = M4.mul(M4.ortho(R, .1, 90), M4.look(V.add(mid, V.mul(this.sun, 32)), mid)), VP = this.VP = M4.mul(M4.persp(fov, w / h, .1, 160), M4.look(eye, at));
    g.uniformMatrix4fv(u.L, false, L); g.uniform1f(u.T, time); g.uniform3fv(u.S, this.sun); g.uniform3fv(u.E, eye); g.uniform3fv(u.F, fogCol); g.uniform2fv(u.fog, fog); g.uniform1i(u.sh, 0); g.uniform1f(u.shOn, 0); g.uniform1i(u.nz, 1); g.uniform4f(u.cut, 0, 0, 0, 0); g.uniform3fv(u.sunC, light.sun); g.uniform3fv(u.skyC, light.sky); g.uniform3fv(u.gndC, light.gnd); g.uniform3fv(u.skyT, sky ? sky[0] : [.45, .68, .9]);
    const pass = sh => { for (const i of items) { if (!i.mesh || (sh && i.noShadow)) continue; g.uniformMatrix4fv(u.M, false, i.m); g.uniform4fv(u.tint, i.tint || [0, 0, 0, 0]); g.uniform3f(u.gait, i.gait || 0, i.stride || 0, i.run || 0); g.uniform1f(u.A, i.a ?? 1); g.bindVertexArray(i.mesh.vao); g.drawArrays(g.TRIANGLES, 0, i.mesh.n); } };
    if (shadow) {
      g.bindTexture(g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, 2048, 2048); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(u.VP, false, L); pass(true);
      g.bindFramebuffer(g.FRAMEBUFFER, null);
    }
    g.uniform1f(u.shOn, 1); g.uniform1f(u.lite, lite ? 1 : 0);
    g.bindTexture(g.TEXTURE_2D, this.tex); g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    if (sky) { const q = this.su, z = V.norm(V.sub(eye, at)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), t = Math.tan(fov / 2); g.useProgram(this.sp); g.disable(g.DEPTH_TEST); g.bindVertexArray(this.none); g.uniform3fv(q.X, V.mul(x, t * w / h)); g.uniform3fv(q.Y, V.mul(y, t)); g.uniform3fv(q.Z, z); g.uniform3fv(q.S, this.sun); g.uniform3fv(q.top, sky[0]); g.uniform3fv(q.low, fogCol); g.uniform1f(q.T, time); g.uniform1i(q.nz, 1); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST); g.useProgram(this.p); }
    g.uniformMatrix4fv(u.VP, false, VP); g.uniform4fv(u.cut, cut); pass(false); this.bent = null;
    if (bend) {
      const t = Math.tan(fov / 2), x = t * w / h, r = Math.hypot(x, t), K = 1 / squeeze(r * r), q = this.bu; this.bent = { x, y: t, K }; // K makes the corners meet
      g.activeTexture(g.TEXTURE2); if (!this.pic) { this.pic = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.pic); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); }
      g.bindTexture(g.TEXTURE_2D, this.pic); if (this.picW === w && this.picH === h) g.copyTexSubImage2D(g.TEXTURE_2D, 0, 0, 0, 0, 0, w, h); else { g.copyTexImage2D(g.TEXTURE_2D, 0, g.RGBA, 0, 0, w, h, 0); this.picW = w; this.picH = h; }
      g.useProgram(this.bp); g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.bindVertexArray(this.none); g.uniform1i(q.pic, 2); g.uniform2f(q.half_, x, t); g.uniform1f(q.K, K); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND); g.enable(g.DEPTH_TEST); g.activeTexture(g.TEXTURE0);
    }
  }
  // between places on the flat picture and places on the bent one, both from -1 to 1
  toBent(x, y) { const b = this.bent; if (!b) return [x, y]; const k = b.K * squeeze((x * b.x) ** 2 + (y * b.y) ** 2); return [x * k, y * k]; }
  toFlat(x, y) { const b = this.bent; if (!b) return [x, y]; const d = ((x * b.x) ** 2 + (y * b.y) ** 2) / (b.K * b.K), k = Math.sqrt(1 - d / 4) / (1 - d / 2) / b.K; return [x * k, y * k]; }
  project(p) { const m = this.VP; if (!m) return null; const f = r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r], w = f(3); if (w < .1) return null; const [x, y] = this.toBent(f(0) / w, f(1) / w); return [(x * .5 + .5) * 100, (.5 - y * .5) * 100]; }
}
