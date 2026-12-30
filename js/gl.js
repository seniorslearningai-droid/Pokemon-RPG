// A small WebGL2 engine: low-poly mesh building, sun light, soft shadows and fog.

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

// Collects coloured triangles. Options: f = sway, g = glow, r = rotation, d = detail.
class Builder {
  constructor() { this.v = []; this.T = p => p; this.seed = 7; }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  tri(a, b, c, col, o = {}, ctr) {
    a = this.T(a); b = this.T(b); c = this.T(c);
    let n = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
    if (ctr && V.dot(n, V.sub(V.mul(V.add(V.add(a, b), c), 1 / 3), this.T(ctr))) < 0) n = V.mul(n, -1);
    const j = o.g ? 1 : .96 + this.rnd() * .08; // tiny shade changes give a folded look
    for (const p of [a, b, c]) this.v.push(...p, ...n, col[0] * j, col[1] * j, col[2] * j, o.f || 0, o.g || 0);
  }
  ball(p, r, col, o = {}) {
    col = hex(col); const m = q => V.add(rot([q[0] * r[0], q[1] * r[1], q[2] * r[2]], o.r), p);
    for (const [a, b, c] of ico(o.d ?? 2)) this.tri(m(a), m(b), m(c), col, o, p);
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

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec2 e;
uniform mat4 VP, M, L; uniform float T; out vec3 vn, vc, vw; out float vg; out vec4 vl;
void main() { vec3 q = p; float s = e.x;
  q.x += sin(T * 3. + p.y * 2. + p.z) * s * .13; q.z += cos(T * 2.4 + p.y * 2. + p.x) * s * .11; q.y += sin(T * 1.8 + p.x * 1.3 + p.z * 1.1) * s * .05;
  vec4 w = M * vec4(q, 1.); vw = w.xyz; vn = mat3(M) * n; vc = c; vg = e.y; vl = L * w; gl_Position = VP * w; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vn, vc, vw; in float vg; in vec4 vl; out vec4 o;
uniform vec3 S, E, F; uniform vec4 tint, cut; uniform vec2 fog; uniform float A, shOn; uniform sampler2DShadow sh;
void main() {
  if (cut.w > 0. && vw.y > .9) { vec3 h = cut.xyz - E, r = vw - E; float H = length(h), z = dot(r, h / H); // see through whatever stands between the camera and cut.xyz
    if (z < H - 1. && z > 0.) { float q = length(r - h / H * z) * H / z / cut.w; if (q < .75 || (q < 1. && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < 1.)) discard; } }
  vec3 N = normalize(vn), V = normalize(E - vw); float d = max(dot(N, S), 0.), k = 1.;
  if (shOn > .5) { vec3 q = vl.xyz * .5 + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && q.z < 1.) { k = 0.; float b = .0012 + .003 * (1. - d);
    for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) k += texture(sh, vec3(q.xy + vec2(i, j) / 1400., q.z - b)); k /= 9.; } }
  vec3 amb = mix(vec3(.50, .45, .50), vec3(.66, .70, .80), N.y * .5 + .5);
  vec3 col = vc * (amb + vec3(.52, .47, .38) * d * k) + vc * pow(1. - max(dot(N, V), 0.), 3.) * .22;
  col = mix(col, vc * 1.12, vg); col = mix(col, tint.rgb, tint.a);
  col = mix(col, F, smoothstep(fog.x, fog.y, length(E - vw))); o = vec4(col * A, A); }`;

class Renderer {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!g) throw Error('no webgl2');
    this.c = canvas; const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); return x; };
    const p = this.p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p));
    g.useProgram(p); this.u = {}; for (const k of ['VP', 'M', 'L', 'T', 'S', 'E', 'F', 'tint', 'fog', 'cut', 'A', 'shOn', 'sh']) this.u[k] = g.getUniformLocation(p, k);
    this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT24, 1536, 1536, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.tex, 0); g.drawBuffers([g.NONE]); g.bindFramebuffer(g.FRAMEBUFFER, null);
    this.blank = g.createTexture(); g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.sun = V.norm([.55, 1, .7]);
  }
  mesh(b) {
    const g = this.g, vao = g.createVertexArray(), buf = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(b.v), g.STATIC_DRAW);
    [[3, 0], [3, 12], [3, 24], [2, 36]].forEach(([n, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 44, o); });
    return { vao, buf, n: b.v.length / 11 };
  }
  free(m) { if (m) { this.g.deleteBuffer(m.buf); this.g.deleteVertexArray(m.vao); } }
  // items: {mesh, m, tint, a, noShadow}
  draw(items, { eye, at, fov = .7, t = 0, fog = [1e4, 2e4], fogCol = [1, 1, 1], R = 9, shadow = true, cut = [0, 0, 0, 0] }) {
    const g = this.g, u = this.u, w = this.c.width, h = this.c.height; g.useProgram(this.p);
    const L = M4.mul(M4.ortho(R, .1, 70), M4.look(V.add(at, V.mul(this.sun, 32)), at)), VP = this.VP = M4.mul(M4.persp(fov, w / h, .1, 160), M4.look(eye, at));
    g.uniformMatrix4fv(u.L, false, L); g.uniform1f(u.T, t); g.uniform3fv(u.S, this.sun); g.uniform3fv(u.E, eye); g.uniform3fv(u.F, fogCol); g.uniform2fv(u.fog, fog); g.uniform1i(u.sh, 0); g.uniform1f(u.shOn, 0); g.uniform4f(u.cut, 0, 0, 0, 0);
    const pass = sh => { for (const i of items) { if (!i.mesh || (sh && i.noShadow)) continue; g.uniformMatrix4fv(u.M, false, i.m); g.uniform4fv(u.tint, i.tint || [0, 0, 0, 0]); g.uniform1f(u.A, i.a ?? 1); g.bindVertexArray(i.mesh.vao); g.drawArrays(g.TRIANGLES, 0, i.mesh.n); } };
    if (shadow) {
      g.bindTexture(g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, 1536, 1536); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(u.VP, false, L); pass(true);
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.uniform1f(u.shOn, 1);
    }
    g.bindTexture(g.TEXTURE_2D, this.tex); g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(u.VP, false, VP); g.uniform4fv(u.cut, cut); pass(false);
  }
  project(p) { const m = this.VP; if (!m) return null; const f = r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r], w = f(3); return [(f(0) / w * .5 + .5) * 100, (.5 - f(1) / w * .5) * 100]; }
}
