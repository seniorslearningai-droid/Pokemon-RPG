// The 3D stage: battle arenas, the island map, the partner line-up, effects and card portraits.
// If the browser has no WebGL2, Stage.ok is false and the game keeps its flat paper art.

const Stage = (() => {
  const S3 = { ok: false }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let R, P, canvas, pc, scene = null, meshes = {}, tops = {}, now = 0, raf = 0, last = 0, pace = .016, sharp = 1, held = 0, lite = false;
  try {
    canvas = document.createElement('canvas'); canvas.className = 'gl'; R = new Renderer(canvas);
    pc = document.createElement('canvas'); pc.width = pc.height = 320; P = new Renderer(pc); S3.ok = true;
  } catch (err) { console.info('Using flat art:', err.message); return S3; }

  // --- creatures and portraits -------------------------------------------------
  const size = id => .84 + SPECIES[id].hp / 98 * .36;
  function creature(id) {
    if (!meshes[id]) { const b = buildCreature(id); let y = 0; for (let i = 1; i < b.v.length; i += STRIDE) y = Math.max(y, b.v[i]); tops[id] = y; meshes[id] = R.mesh(b); meshes[id].legs = b.legs; }
    return meshes[id];
  }
  const face = (mesh, yaw, t = 0) => P.draw([{ mesh, m: M4.trs([0, 0, 0], yaw, [1, 1, 1]) }], { eye: [0, 2.5, 8.2], at: [0, 1.4, 0], fov: .42, R: 3, t });
  const thumbs = {};
  S3.thumb = id => {
    if (!thumbs[id]) { const m = P.mesh(buildCreature(id)); face(m, .38); thumbs[id] = pc.toDataURL(); P.free(m); }
    return thumbs[id];
  };
  // A turning model inside a card. Drag to spin it.
  S3.spin = (el, id) => {
    if (!el) return; const c = document.createElement('canvas'), m = P.mesh(buildCreature(id)); c.width = c.height = 320; c.className = 'art spin'; el.replaceChildren(c);
    let yaw = .4, grab = null; const x = c.getContext('2d');
    c.onpointerdown = e => { grab = e.clientX; c.setPointerCapture(e.pointerId); }; c.onpointerup = c.onpointercancel = () => { grab = null; };
    c.onpointermove = e => { if (grab !== null) { yaw += (e.clientX - grab) * .02; grab = e.clientX; } };
    const tick = t => { if (!c.isConnected) return P.free(m); if (grab === null && !calm) yaw += .012; face(m, yaw, t / 1000); x.clearRect(0, 0, 320, 320); x.drawImage(pc, 0, 0); requestAnimationFrame(tick); };
    tick(performance.now());
  };

  // --- scenery ------------------------------------------------------------------
  function put(b, x, y, z, s, ry, f) { const T = b.T, c = Math.cos(ry) * s, n = Math.sin(ry) * s; b.T = p => T([x + p[0] * c + p[2] * n, y + p[1] * s, z - p[0] * n + p[2] * c]); f(b); b.T = T; }
  const M = MAT, frond = (b, at, a, len, c1, c2) => { // palm leaf: a curved stem with leaflets down both sides
    const x = Math.cos(a), z = Math.sin(a), up = [0, 1, 0]; let last = at;
    for (let i = 1; i <= 10; i++) { const k = i / 10, p = [at[0] + x * len * k, at[1] + .34 * Math.sin(k * 2.4) - k * k * .75, at[2] + z * len * k], w = .34 * Math.sin(Math.PI * Math.min(.95, k * .85 + .12)); for (const s of [-1, 1]) { const tip = [p[0] - z * s * w + x * .12, p[1] - .16, p[2] + x * s * w + z * .12], c = i % 2 ? c1 : c2; b.raw([last, p, tip], [up, up, [-z * s * .5, .8, x * s * .5]], [c, c, c2], [k * .5, k * .5, k * .6], M.leaf); } last = p; }
  };
  const D = {
    tree: b => { b.tube([[0, -.1, 0], [.05, .6, .02], [-.03, 1.2, 0], [.02, 1.75, .02]], [.21, .08], '#6b513c', { n: 9, m: M.wood }); for (const [x, z] of [[.42, .2], [-.42, -.08], [.05, -.36]]) b.tube([[0, .95, 0], [x * .6, 1.3, z * .6], [x, 1.6, z]], [.07, .03], '#6b513c', { n: 5, m: M.wood });
      const g = ['#5d8a3c', '#6c9a45', '#517c37'][Math.floor(b.rnd() * 3)]; for (const [x, y, z, q, n] of [[0, 2.15, 0, .74, 110], [.5, 1.72, .26, .52, 64], [-.5, 1.78, -.08, .54, 64], [.06, 1.7, -.48, .48, 46], [-.1, 1.66, .46, .46, 50]]) b.leaves([x, y, z], [q, q * .82, q], g, Math.round(n * 1.6)); },
    grass: b => { const c1 = hex('#4c6b2c'), c2 = hex('#8fae56'); for (let i = 0; i < 15; i++) { const a = i * 2.4, q = Math.sqrt(i / 15) * .24; b.blade([Math.cos(a) * q, 0, Math.sin(a) * q], a + b.rnd(), .22 + b.rnd() * .26, .022, .1 + b.rnd() * .1, c1, c2); } },
    flower: b => { b.cone([0, 0, 0], [0, .4, 0], .016, .012, '#4d7b3c', { n: 5, m: M.leaf }); const c = ['#f4f0e6', '#e9b33c', '#cf6791', '#9a86d8'][Math.floor(b.rnd() * 4)], g = hex('#5c8038'); for (let i = 0; i < 4; i++) b.blade([0, 0, 0], i * 1.6, .2, .025, .13, hex('#46662a'), g, .2); for (let i = 0; i < 8; i++) { const a = i * .785; b.ball([Math.cos(a) * .085, .42, Math.sin(a) * .085], [.06, .016, .034], c, { d: 1, f: .2, m: M.leaf, r: [0, -a / rad, 0] }); } b.ball([0, .432, 0], [.042, .03, .042], '#d99a2b', { d: 1, f: .2 }); },
    rock: b => { b.boulder([0, .16, 0], [.55, .42, .45], '#8d8880'); b.boulder([.42, .06, .2], [.27, .2, .24], '#7d7871'); b.boulder([-.36, .03, .28], [.15, .11, .14], '#85807a', { d: 1 }); },
    spike: b => { for (const [x, z, h, q] of [[0, 0, 1.9, .5], [.45, .2, 1.05, .32], [-.4, .12, .7, .26]]) for (let i = 0; i < 6; i++) { const k = i / 6, w = 1 - k * .86; b.boulder([x + k * .1, h * k, z], [q * w, h * .15, q * w], i % 2 ? '#7f6a57' : '#8b745f', { d: 1 }); } },
    crystal: b => { b.boulder([0, .02, 0], [.36, .16, .3], '#6d6058', { d: 1 }); for (const [x, h, c] of [[0, 1.5, '#7fc4e0'], [.35, .9, '#a5dbee'], [-.32, 1, '#b48ae0']]) { b.cone([x * .6, 0, 0], [x * 1.4, h * .7, 0], .15, .2, c, { n: 5, g: .32 }); b.cone([x * 1.4, h * .7, 0], [x * 1.9, h, 0], .2, 0, c, { n: 5, g: .42 }); } },
    palm: b => { b.tube([[0, -.1, 0], [.15, .9, 0], [.5, 1.9, 0]], [.15, .08], '#8d7457', { n: 9, m: M.wood }); for (let i = 0; i < 9; i++) b.cone([.02 + i * i * .006, .15 + i * .2, 0], [.03 + i * i * .006, .2 + i * .2, 0], .165 - i * .008, .15 - i * .008, '#77604a', { n: 9, m: M.wood }); const a = hex('#4f7d35'), c = hex('#86a94e'); for (let i = 0; i < 11; i++) frond(b, [.5, 1.9, 0], i * .571 + b.rnd() * .2, 1.15 + b.rnd() * .35, a, c); for (const [x, z] of [[.6, .13], [.42, .12], [.52, -.13]]) b.ball([x, 1.8, z], [.1, .11, .1], '#6a4c34', { m: M.wood }); },
    shell: b => { b.cone([0, .05, 0], [.3, .13, 0], .13, 0, '#e8c3b0', { n: 10 }); b.ball([0, .08, 0], [.15, .12, .14], '#f1dfd2'); },
    pylon: b => { b.box([0, .2, 0], [.8, .4, .8], '#7b7d84', { m: M.stone }); b.cone([0, .4, 0], [0, 2.1, 0], .22, .16, '#8b8f9c', { n: 14, m: M.metal }); for (const y of [.8, 1.15, 1.5, 1.85]) b.cone([0, y, 0], [0, y + .1, 0], .36, .36, '#a8663a', { n: 16, m: M.metal }); b.ball([0, 2.35, 0], [.28, .28, .28], '#ffe59a', { g: .85 }); },
    barrel: b => { b.cone([0, 0, 0], [0, .8, 0], .34, .34, '#a8523a', { n: 16, m: M.metal }); for (const y of [.02, .38, .74]) b.cone([0, y, 0], [0, y + .05, 0], .36, .36, '#565a66', { n: 16, m: M.metal }); },
    pipe: b => b.tube([[-.8, 0, 0], [-.8, .7, 0], [0, .9, 0], [.8, .7, 0], [.8, 0, 0]], .16, '#8a8e9a', { n: 12, k: 6, m: M.metal }),
    dead: b => { const c = '#4b4353'; b.tube([[0, -.1, 0], [.1, .9, 0], [-.1, 1.9, .1], [.05, 2.4, .05]], [.21, .02], c, { n: 8, m: M.wood }); for (const p of [[[.08, .9, 0], [.6, 1.4, .1], [.75, 1.9, 0]], [[0, 1.2, 0], [-.55, 1.6, -.1], [-.9, 1.6, .1]], [[-.02, 1.5, 0], [.3, 1.9, -.3], [.35, 2.3, -.35]], [[.4, 1.2, .05], [.8, 1.35, .2], [1, 1.3, .3]], [[-.4, 1.5, -.05], [-.6, 1.9, -.1], [-.55, 2.2, 0]]]) b.tube(p, [.08, .012], c, { n: 6, m: M.wood }); for (let i = 0; i < 5; i++) { const a = i * 1.257; b.tube([[0, .12, 0], [Math.cos(a) * .25, .05, Math.sin(a) * .25], [Math.cos(a) * .5, -.05, Math.sin(a) * .5]], [.09, .02], c, { n: 5, m: M.wood }); } },
    lantern: b => { b.tube([[0, 0, 0], [0, 1.4, 0], [.2, 1.6, 0], [.45, 1.5, 0]], .04, '#3a3644', { n: 8, m: M.metal }); b.ball([.45, 1.25, 0], [.15, .2, .15], '#ffcf74', { g: 1 }); b.cone([.45, 1.42, 0], [.45, 1.5, 0], .17, .04, '#3a3644', { n: 10, m: M.metal }); },
    glowcap: b => { for (const [x, s] of [[0, 1], [.35, .6], [-.28, .7]]) { b.cone([x, 0, 0], [x, .45 * s, 0], .07 * s, .05 * s, '#cfc8d8', { n: 9 }); b.ball([x, .47 * s, 0], [.25 * s, .15 * s, .25 * s], '#66cfc2', { g: .6 }); } },
    snowpine: b => { b.cone([0, -.1, 0], [0, 2.1, 0], .13, .03, '#5d4a3c', { n: 8, m: M.wood }); const g1 = hex('#2c4a3a'), g2 = hex('#4b7258'), w = hex('#f1f5fa'); for (let k = 0; k < 9; k++) { const y = .42 + k * .21, q = .84 * (1 - k / 10); b.cone([0, y - .08, 0], [0, y + .3, 0], q * .6, 0, '#28443a', { n: 9, m: M.leaf, open: 1 }); for (let i = 0; i < 19 - k; i++) { const a = i / (19 - k) * 6.283 + k * .7 + b.rnd() * .2, x = Math.cos(a), z = Math.sin(a), l = q * (.82 + b.rnd() * .34), n = V.norm([x * .7, .8, z * .7]), T = [x * l, y - l * .34, z * l], W = .13 * (1 - k * .06); b.raw([[x * .03, y + .17, z * .03], [x * l * .6 - z * W, y - l * .14, z * l * .6 + x * W], T], [n, n, n], [g1, g2, i % 3 ? w : g2], [0, .08, .15], M.leaf); b.raw([[x * .03, y + .17, z * .03], T, [x * l * .6 + z * W, y - l * .14, z * l * .6 - x * W]], [n, n, n], [g1, i % 3 ? w : g2, i % 2 ? w : g2], [0, .15, .08], M.leaf); } } },
    snowrock: b => { b.boulder([0, .18, 0], [.6, .45, .5], '#7f8794', { top: '#f2f6fb' }); b.boulder([.45, .05, .25], [.26, .2, .22], '#7f8794', { top: '#f2f6fb' }); },
    coral: b => { const c = ['#e8697a', '#f0a04c', '#c85fa8'][Math.floor(b.rnd() * 3)]; b.boulder([0, .05, 0], [.4, .2, .36], '#8f8a78', { d: 1 }); const arm = (p, a, l, r, n) => { const q = [p[0] + Math.cos(a) * l * .5, p[1] + l * .85, p[2] + Math.sin(a) * l * .4]; b.tube([p, [(p[0] + q[0]) / 2 + .04, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], q], [r, r * .7], c, { n: 7, m: M.stone }); b.ball(q, [r * .85, r * .85, r * .85], '#ffe3d2', { d: 1 }); if (n) for (const t of [-.9, .7, 2.6]) arm(q, a + t + b.rnd() * .5, l * .68, r * .66, n - 1); }; for (let i = 0; i < 4; i++) arm([0, .1, 0], i * 1.57 + b.rnd(), .72 + b.rnd() * .3, .12, 2); },
    kelp: b => { const c1 = hex('#2b6b4c'), c2 = hex('#7fc48a'); b.boulder([0, .02, 0], [.35, .15, .3], '#7f7b6c', { d: 1 }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + b.rnd(), h = 1.7 + b.rnd() * 1.4, x0 = Math.cos(a) * .22, z0 = Math.sin(a) * .22, at = k => [x0 + Math.sin(k * 5 + i) * .2 * k, h * k, z0 + Math.cos(k * 4 + i) * .14 * k]; for (let k = 0; k < 9; k++) { const p = at(k / 9), q = at((k + 1) / 9); b.cone(p, q, .032, .028, '#3c7d55', { n: 5, m: M.leaf }); for (const s of [-1, 1]) { const X = Math.cos(a * 2 + k) * s, Z = Math.sin(a * 2 + k) * s, up = [0, 1, 0]; b.raw([p, [p[0] + X * .2 - Z * .05, p[1] + .2, p[2] + Z * .2 + X * .05], [p[0] + X * .34, p[1] + .1, p[2] + Z * .34]], [up, up, up], [c1, c2, c2], [.1 * k, .1 * k, .12 * k], M.leaf); } } } },
    fan: b => { const c = ['#a45fc0', '#e07f9a', '#e8b04a'][Math.floor(b.rnd() * 3)]; b.cone([0, 0, 0], [0, .3, 0], .08, .06, c, { n: 7, m: M.stone }); for (let i = -5; i <= 5; i++) { const a = i * .23; b.tube([[0, .25, 0], [Math.sin(a) * .5, .25 + Math.cos(a) * .55, .05], [Math.sin(a) * 1, .25 + Math.cos(a) * 1.15, .12]], [.045, .02], c, { n: 5, m: M.stone }); } for (const r of [.45, .7, .95, 1.12]) b.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 4 - 1) * 1.15; return [Math.sin(a) * r, .25 + Math.cos(a) * r * 1.05, .1 * r]; }), .02, c, { n: 5, k: 1, m: M.stone }); },
    anemone: b => { b.cone([0, 0, 0], [0, .22, 0], .2, .16, '#b5527a', { n: 12 }); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = Math.sqrt(i / 16) * .16; b.tube([[Math.cos(a) * r, .2, Math.sin(a) * r], [Math.cos(a) * r * 1.8, .4, Math.sin(a) * r * 1.8], [Math.cos(a) * r * 2.4, .5 + b.rnd() * .1, Math.sin(a) * r * 2.4]], [.035, .025], '#f3a0b4', { n: 5, k: 2 }); b.ball([Math.cos(a) * r * 2.4, .53, Math.sin(a) * r * 2.4], [.04, .04, .04], '#fff0c8', { d: 0, g: .3 }); } },
    basalt: b => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i) * .27, h = (1.9 - r * 1.5) * (.7 + b.rnd() * .5) + .25; b.cone([Math.cos(a) * r, -.1, Math.sin(a) * r], [Math.cos(a) * r, h, Math.sin(a) * r], .25, .24, i % 2 ? '#3f3a40' : '#4c454a', { n: 6, f: .1, m: M.stone }); b.cone([Math.cos(a) * r, h, Math.sin(a) * r], [Math.cos(a) * r, h + .02, Math.sin(a) * r], .24, .01, '#5d555a', { n: 6, m: M.stone }); } },
    vent: b => { for (let i = 0; i < 9; i++) { const a = i * .698; b.boulder([Math.cos(a) * .5, .12, Math.sin(a) * .5], [.26, .26 + b.rnd() * .1, .24], '#463c3e', { d: 1 }); b.boulder([Math.cos(a + .3) * .34, .42, Math.sin(a + .3) * .34], [.2, .2, .19], '#564848', { d: 1 }); } b.ball([0, .42, 0], [.27, .08, .27], '#ff8a2c', { g: 1, f: .3 }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + b.rnd(); b.tube([[Math.cos(a) * .25, .55, Math.sin(a) * .25], [Math.cos(a) * .58, .34, Math.sin(a) * .58], [Math.cos(a) * .8, .03, Math.sin(a) * .8]], [.06, .1], '#ff6a1e', { g: .9, n: 6 }); } },
    ember: b => { const c = '#2b2426'; b.tube([[0, -.1, 0], [.08, .8, 0], [-.06, 1.7, .08]], [.2, .05], c, { n: 8, m: M.wood }); for (const p of [[[.05, .8, 0], [.5, 1.2, .1], [.62, 1.7, 0]], [[0, 1, 0], [-.5, 1.4, -.1], [-.75, 1.4, .1]], [[-.02, 1.4, 0], [.24, 1.75, -.3], [.25, 2.1, -.3]]]) { b.tube(p, [.08, .02], c, { n: 6, m: M.wood }); b.ball(p[2], [.07, .1, .07], '#ff9a3d', { g: 1, d: 0 }); } b.tube([[.13, .15, .13], [.17, .6, .1], [.08, 1, .13]], [.03, .015], '#ff6a1e', { g: 1, n: 5 }); },
    coal: b => { for (const [x, z, r] of [[0, 0, .3], [.3, .16, .2], [-.24, .2, .17]]) { b.boulder([x, r * .3, z], [r, r * .7, r], '#383034', { d: 1 }); b.ball([x, r * .18, z], [r * .82, r * .5, r * .82], '#ff6a1e', { g: .9, d: 1 }); } },
    shard: b => { b.boulder([0, .02, 0], [.4, .16, .36], '#6a6590', { d: 1 }); for (const [x, z, h, c] of [[0, 0, 2, '#b8a4ff'], [.36, .1, 1.2, '#8fd0ff'], [-.32, .14, 1.35, '#f0a8e0'], [.05, -.3, .9, '#8fd0ff']]) { b.cone([x * .6, 0, z * .6], [x * 1.3, h * .75, z * 1.3], .12, .19, c, { n: 6, g: .4 }); b.cone([x * 1.3, h * .75, z * 1.3], [x * 1.6, h, z * 1.6], .19, 0, c, { n: 6, g: .55 }); } },
    moonrock: b => { b.boulder([0, .3, 0], [.75, .62, .68], '#9b97b8'); for (const [a, y] of [[.4, .5], [1.6, .35], [2.7, .6], [4.4, .4]]) { const x = Math.cos(a) * .62, z = Math.sin(a) * .56; b.ball([x, y, z], [.15, .15, .15], '#7a769c', { d: 1 }); } b.boulder([.7, .05, .3], [.26, .2, .24], '#8a86aa', { d: 1 }); },
    beacon: b => { b.cone([0, 0, 0], [0, .16, 0], .4, .32, '#5a5684', { n: 12, m: M.stone }); b.cone([0, .16, 0], [0, 1.5, 0], .07, .05, '#c9b06a', { n: 8, m: M.metal }); b.tube(Array.from({ length: 13 }, (_, i) => [Math.cos(i * .5236) * .42, 1.9 + Math.sin(i * .5236) * .42, 0]), .035, '#c9b06a', { n: 6, k: 1, m: M.metal }); b.tube(Array.from({ length: 13 }, (_, i) => [0, 1.9 + Math.sin(i * .5236) * .32, Math.cos(i * .5236) * .32]), .03, '#c9b06a', { n: 6, k: 1, m: M.metal }); b.ball([0, 1.9, 0], [.17, .17, .17], '#fff0a8', { g: 1 }); },
    starbloom: b => { b.cone([0, 0, 0], [0, .42, 0], .018, .014, '#5a7ab0', { n: 5, m: M.leaf }); const c = b.rnd() < .5 ? '#ffe9a0' : '#bfe0ff'; for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.cone([0, .44, 0], [Math.cos(a) * .2, .5, Math.sin(a) * .2], .05, 0, c, { n: 4, g: .7 }); } for (let i = 0; i < 3; i++) b.blade([0, 0, 0], i * 2.1, .2, .025, .13, hex('#3d4a86'), hex('#8fa0e0'), .2); },
    fernTree: b => { b.tube([[0, -.1, 0], [.1, 1.1, 0], [-.06, 2.3, .05]], [.2, .12], '#5b4632', { n: 9, m: M.wood }); for (let i = 0; i < 10; i++) b.cone([.06 * Math.sin(i), .1 + i * .22, 0], [.06 * Math.sin(i + 1), .2 + i * .22, 0], .21 - i * .007, .16, '#6d5540', { n: 9, m: M.wood }); const a = hex('#2f6a34'), c = hex('#86b84e'); for (let i = 0; i < 13; i++) frond(b, [-.06, 2.3 + (i % 2) * .08, .05], i * .483 + b.rnd() * .2, 1.25 + b.rnd() * .4, a, c); b.ball([-.06, 2.34, .05], [.16, .14, .16], '#7a9a48', { d: 1, m: M.leaf }); },
    cycad: b => { for (let i = 0; i < 5; i++) b.boulder([0, .1 + i * .15, 0], [.27 - i * .02, .13, .27 - i * .02], i % 2 ? '#77583e' : '#8a6a4a', { d: 1 }); const a = hex('#3c7038'), c = hex('#a4c25a'); for (let i = 0; i < 14; i++) frond(b, [0, .8, 0], i * .449 + b.rnd() * .2, .85 + b.rnd() * .3, a, c); b.cone([0, .75, 0], [0, 1.25, 0], .13, .05, '#d9983c', { n: 10 }); },
    fern: b => put(b, 0, 0, 0, .5, b.rnd() * 6, q => { const a = hex('#3a7a36'), c = hex('#9acb5c'); for (let i = 0; i < 9; i++) frond(q, [0, .12, 0], i * .698 + q.rnd() * .3, .95 + q.rnd() * .4, a, c); }),
    ribs: b => { const c = '#efe3c6'; b.tube([[-1, .16, 0], [-.3, .95, 0], [.6, 1, 0], [1.2, .3, 0]], .1, c, { n: 7, m: M.stone }); for (let i = 0; i < 5; i++) { const x = -.6 + i * .34, h = [.72, .98, 1.06, 1, .78][i], w = .3 + h * .32; for (const s of [-1, 1]) b.tube([[x, h, 0], [x + .04, h * .85, s * w], [x + .08, h * .35, s * w * 1.12], [x + .1, -.05, s * w * .66]], [.075, .04], c, { n: 6, m: M.stone }); } },
    skull: b => { const c = '#efe3c6', d = '#d6c5a0'; b.ball([0, .5, 0], [.52, .46, .46], c, { d: 2, m: M.stone }); b.ball([0, .36, .52], [.36, .27, .5], c, { d: 2, m: M.stone }); b.ball([0, .1, .4], [.32, .13, .54], d, { d: 2, m: M.stone }); for (const s of [-1, 1]) { b.ball([s * .28, .6, .3], [.14, .15, .15], '#3a2c28', { d: 1 }); b.ball([s * .11, .44, .97], [.05, .06, .05], '#3a2c28', { d: 1 }); b.cone([s * .32, .84, .02], [s * .52, 1.3, -.1], .12, 0, d, { n: 7, m: M.stone }); for (let i = 0; i < 4; i++) b.cone([s * (.3 - i * .035), .22, .5 + i * .13], [s * (.29 - i * .035), .06, .52 + i * .13], .045, 0, '#fffaf0', { n: 5 }); } },
    nest: b => { for (let k = 0; k < 2; k++) b.tube(Array.from({ length: 13 }, (_, i) => [Math.cos(i * .5236) * (.42 - k * .05), .07 + k * .1 + b.rnd() * .03, Math.sin(i * .5236) * (.42 - k * .05)]), .09, k ? '#9c7a4c' : '#7f6038', { n: 6, k: 1, m: M.wood }); for (const [x, z, c] of [[-.13, .06, '#f3ead2'], [.15, .08, '#cfe3d2'], [.01, -.16, '#f0cfb4']]) { b.ball([x, .25, z], [.13, .18, .13], c, { d: 2 }); for (let i = 0; i < 4; i++) { const a = i * 1.6 + x * 9; b.ball([x + Math.cos(a) * .11, .25 + Math.sin(a * 2) * .08, z + Math.sin(a) * .11], [.03, .03, .03], '#b98a5c', { d: 0 }); } } },
    bone: b => { const c = '#efe3c6'; b.tube([[-.3, .07, 0], [0, .1, .04], [.3, .07, 0]], .05, c, { n: 7, m: M.stone }); for (const x of [-.32, .32]) for (const z of [-.055, .055]) b.ball([x, .08, z], [.075, .07, .07], c, { d: 1, m: M.stone }); },
    amber: b => { b.boulder([0, .02, 0], [.42, .18, .36], '#8a6248', { d: 1 }); for (const [x, z, h, c] of [[0, 0, 1.5, '#ffb52e'], [.34, .1, .9, '#ff9a1e'], [-.3, .12, 1.05, '#ffd35c']]) { b.cone([x * .6, 0, z], [x * 1.3, h * .72, z * 1.3], .14, .21, c, { n: 6, g: .35 }); b.cone([x * 1.3, h * .72, z * 1.3], [x * 1.5, h, z * 1.5], .21, 0, c, { n: 6, g: .5 }); } },
    sunTree: b => { b.tube([[0, -.1, 0], [.08, 1, 0], [-.04, 2.1, .06]], [.11, .07], '#5d7f35', { n: 8, m: M.leaf }); for (const [y, s] of [[.7, 1], [1.2, -1]]) frond(b, [0, y, 0], s > 0 ? .3 : 3.4, .8, hex('#4f7a30'), hex('#9abf4e')); for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { const a = i * .5236 + k * .26, r = .78 - k * .14; b.cone([-.04 + Math.cos(a) * .24, 2.3 + Math.sin(a) * .24, .14 + k * .05], [-.04 + Math.cos(a) * r, 2.3 + Math.sin(a) * r, .2 + k * .08], .1, 0, k ? '#ffd24a' : '#f2a62e', { n: 4, f: .2 }); } b.ball([-.04, 2.3, .16], [.33, .33, .13], '#6b4326', { d: 2 }); },
    sunstone: b => { b.boulder([0, .05, 0], [.4, .2, .35], '#a08458', { d: 1 }); for (const [x, z, h] of [[0, 0, 1.2], [.3, .1, .7], [-.27, .12, .85]]) b.cone([x * .6, 0, z], [x * 1.4, h, z * 1.4], .19, 0, '#ffd35c', { n: 5, g: .5 }); },
    moonTree: b => { b.tube([[0, -.1, 0], [.1, .8, .02], [-.08, 1.5, 0], [.12, 2.05, 0]], [.18, .06], '#b9bfd8', { n: 9, m: M.wood }); for (const [x, y, z, r, c] of [[.1, 2.2, 0, .62, '#7f9be8'], [-.45, 1.85, .15, .42, '#9ab4f4'], [.55, 1.8, -.1, .4, '#6a84d4']]) b.leaves([x, y, z], [r, r * .7, r], c, 70); for (const [x, y, z] of [[-.4, 1.5, .4], [.5, 1.5, .3], [.1, 1.72, .55]]) b.ball([x, y, z], [.06, .08, .06], '#eaf2ff', { g: .9, d: 1 }); },
    berryBush: b => { b.tube([[0, -.1, 0], [.04, .5, 0], [0, 1, 0]], [.16, .09], '#6b513c', { n: 8, m: M.wood }); for (const [x, y, z, r, n] of [[0, 1.45, 0, .78, 120], [.55, 1.05, .2, .5, 60], [-.55, 1.08, .1, .52, 60]]) b.leaves([x, y, z], [r, r * .85, r], ['#4f7a34', '#5d8a3c'][Math.floor(b.rnd() * 2)], n); for (const [x, y, z] of [[.1, 1.75, .66], [-.45, 1.5, .55], [.58, 1.35, .6], [-.72, 1, .5], [.15, 1.1, .72], [.85, .95, .5], [-.2, 2.1, .3], [.5, 1.9, .2]]) { b.ball([x, y, z], [.17, .18, .17], '#d23a6a', { d: 2, g: .12 }); b.cone([x, y + .14, z], [x, y + .22, z], .09, 0, '#6fa044', { n: 5 }); } },
    berries: b => { for (let i = 0; i < 4; i++) b.blade([0, 0, 0], i * 1.6, .26, .05, .2, hex('#4f7a34'), hex('#86a94e'), .3); for (const [x, z, r] of [[.12, .1, .13], [-.13, .06, .11], [.01, -.13, .12]]) { b.ball([x, r, z], [r, r, r], '#d23a6a', { d: 2, g: .1 }); b.cone([x, r * 1.8, z], [x, r * 2.5, z], r * .5, 0, '#6fa044', { n: 5 }); } },
    bigDrum: b => { b.cone([0, .05, 0], [0, 1, 0], .5, .62, '#b83a5c', { n: 20, m: M.wood }); for (const y of [.05, .93]) b.cone([0, y, 0], [0, y + .1, 0], .56 + y * .09, .56 + y * .09, '#e0a42c', { n: 20 }); b.cone([0, 1.03, 0], [0, 1.06, 0], .6, .58, '#f6ead0', { n: 20 }); for (let i = 0; i < 8; i++) { const a = i * .7854, c = a + .39; b.tube([[Math.sin(a) * .57, .16, Math.cos(a) * .57], [Math.sin(c) * .64, .9, Math.cos(c) * .64]], .02, '#fff6e0', { n: 4, k: 1 }); } for (const s of [-1, 1]) { b.tube([[s * .1, 1.1, .3], [s * .34, 1.16, -.25]], .03, '#8a5a34', { n: 5, k: 1, m: M.wood }); b.ball([s * .36, 1.17, -.3], [.09, .09, .09], '#fff6e0', { d: 1 }); } },
    bunting: b => { for (const s of [-1, 1]) { b.cone([s * .95, 0, 0], [s * .95, 2.1, 0], .05, .04, '#8a5a34', { n: 7, m: M.wood }); b.ball([s * .95, 2.15, 0], [.08, .08, .08], '#efc14a', { d: 1 }); } const at = k => [-.95 + k * 1.9, 2.05 - Math.sin(k * 3.1416) * .35, 0]; b.tube([0, .25, .5, .75, 1].map(at), .016, '#fff6e0', { n: 4 }); ['#d8433c', '#efc14a', '#3f9a54', '#2f7fc4', '#d23a6a'].forEach((c, i) => { const [x, y] = at((i + .5) / 5); b.slab([x, y, 0], [[-.13, 0], [.13, 0], [0, -.34]], .02, c, { f: .4 }); }); },
    banner: b => { b.cone([0, 0, 0], [0, 2.2, 0], .04, .035, '#b98f3a', { n: 9, m: M.metal }); b.ball([0, 2.23, 0], [.07, .07, .07], '#d9ae4a', { m: M.metal }); b.slab([.38, 1.7, 0], [[-.35, .4], [.35, .4], [.35, -.35], [0, -.6], [-.35, -.35]], .03, '#b8442f', { f: .5 }); },
  };
  // A jagged mountain with snow near the top
  function peak(b, x, z, r, H, col, snow) {
    const s = b.rnd() * 9, c = hex(col), w = hex('#f3f7fc'), N = 9, K = 26, at = (k, i) => { const q = k / N, a = i / K * 6.283, ridge = 1 + .24 * Math.sin(a * 3 + s) + .13 * Math.sin(a * 7 + s * 2 + q * 5) + .07 * Math.sin(a * 13 - q * 9); return [x + Math.cos(a) * r * q * ridge, H * (1 - q) ** 1.25 + Math.sin(a * 5 + q * 8 + s) * H * .035 * Math.sin(q * 3.14) - 1, z + Math.sin(a) * r * q * ridge]; };
    for (let k = 0; k < N; k++) for (let i = 0; i < K; i++) { const p = [at(k, i), at(k, i + 1), at(k + 1, i), at(k + 1, i + 1)], cc = p.map((q, j) => snow && q[1] > H * (.4 + .14 * Math.sin((i + (j & 1)) * 1.7 + s)) ? w : c), o = { m: M.stone }; b.tri(p[0], p[1], p[2], [cc[0], cc[1], cc[2]], o, [x, -99, z]); b.tri(p[1], p[3], p[2], [cc[1], cc[3], cc[2]], o, [x, -99, z]); }
  }
  // Loose grass blades over an area
  function lawn(b, id, n, pick) { const T = TURF[id]; if (!T) return; const [c1, c2] = [hex(T[0]), hex(T[1])]; for (let i = 0; i < n * T[2]; i++) { const p = pick(b); if (!p) continue; const t = .8 + b.rnd() * .4, sh = c => c.map(q => q * t); for (let j = 0; j < 4; j++) b.blade([p[0] + b.rnd() * .3, p[1], p[2] + b.rnd() * .3], b.rnd() * 6.28, .1 + b.rnd() * .17, .017, .05 + b.rnd() * .09, sh(c1), sh(c2), .3); } }
  const TURF = { meadow: ['#56742f', '#92ad58', 1], shore: ['#a89a5e', '#c9bd80', .12], works: ['#5f6647', '#8c9163', .22], hollow: ['#3d4a4a', '#6d8a7c', .7], cavern: ['#6d6844', '#958d5e', .14], reef: ['#2a6e58', '#74bf98', .3], caldera: ['#6a3a2a', '#b0683c', .07], starfall: ['#4d4a92', '#aaa4ea', .3], jungle: ['#3d6a2a', '#86b84e', .9], fossil: ['#96743a', '#cdb066', .2], eclipse: ['#8f8434', '#d8c25a', .6], eclipse2: ['#3b4a86', '#8296dc', .5], festival: ['#6f7a2e', '#c4b24e', .7] };
  // Sunlight, skylight and light bounced off the ground
  const LIGHT = {
    meadow: DAY, cavern: { sun: [1.5, 1.2, .9], sky: [.48, .5, .58], gnd: [.3, .24, .19] }, shore: { sun: [1.55, 1.38, 1.12], sky: [.5, .62, .76], gnd: [.34, .3, .22] }, works: { sun: [1.6, 1.12, .72], sky: [.46, .5, .64], gnd: [.28, .24, .23] },
    reef: { sun: [1.02, 1.36, 1.36], sky: [.34, .6, .76], gnd: [.2, .34, .36] }, caldera: { sun: [1.62, 1.06, .72], sky: [.52, .4, .42], gnd: [.56, .26, .14] }, starfall: { sun: [1.16, 1.14, 1.46], sky: [.42, .42, .74], gnd: [.28, .24, .46] },
    jungle: { sun: [1.42, 1.4, .98], sky: [.46, .62, .54], gnd: [.24, .33, .18] }, fossil: { sun: [1.66, 1.22, .84], sky: [.54, .5, .52], gnd: [.44, .31, .19] },
    eclipse: { sun: [1.42, 1.18, 1.04], sky: [.5, .47, .72], gnd: [.34, .3, .36] },
    festival: { sun: [1.56, 1.2, .96], sky: [.6, .5, .58], gnd: [.38, .3, .2] },
    hollow: { sun: [.92, .84, 1.12], sky: [.44, .42, .66], gnd: [.24, .2, .3] }, summit: { sun: [1.32, 1.26, 1.16], sky: [.48, .6, .8], gnd: [.36, .4, .47] }, hall: { sun: [1.2, 1.04, .82], sky: [.6, .56, .52], gnd: [.36, .31, .26] },
  };
  const BIOME = {
    meadow: { g: ['#6d8a42', '#7f994d'], big: ['tree', 'tree', 'rock'], small: ['grass', 'grass', 'grass', 'flower', 'flower'], back: '#58773f', hill: .5 },
    cavern: { g: ['#806a55', '#947c64'], big: ['spike', 'spike', 'crystal', 'rock'], small: ['rock', 'crystal'], back: '#5f4d45', hill: 1 },
    shore: { g: ['#d8c294', '#e3d0a4'], big: ['palm', 'palm', 'rock'], small: ['shell', 'grass', 'shell'], back: '#6f8f5a', hill: .25 },
    works: { g: ['#777880', '#86878e'], big: ['pylon', 'pylon', 'pipe', 'barrel'], small: ['barrel', 'rock'], back: '#565a70', hill: .4 },
    hollow: { g: ['#524f62', '#625d72'], big: ['dead', 'dead', 'lantern'], small: ['glowcap', 'glowcap', 'grass'], back: '#40345e', hill: .6 },
    summit: { g: ['#e3e9f2', '#f1f5fa'], big: ['snowpine', 'snowpine', 'snowrock', 'banner'], small: ['snowrock'], back: '#b7c7dc', hill: .9 },
    reef: { g: ['#c6b88f', '#d8cca6'], big: ['coral', 'kelp', 'coral', 'fan'], small: ['anemone', 'shell', 'fan', 'anemone'], back: '#4f8f8f', hill: .5 },
    caldera: { g: ['#494042', '#594d4c'], big: ['basalt', 'vent', 'ember', 'basalt'], small: ['coal'], back: '#4a3034', hill: .8 },
    starfall: { g: ['#8480ac', '#9a96c0'], big: ['shard', 'moonrock', 'beacon', 'shard'], small: ['starbloom', 'starbloom', 'moonrock'], back: '#4b4684', hill: .5 },
    jungle: { g: ['#557f39', '#6c9547'], big: ['fernTree', 'cycad', 'fernTree', 'rock'], small: ['fern', 'fern', 'flower', 'grass'], back: '#33603a', hill: .7 },
    fossil: { g: ['#bd8857', '#cc9b6a'], big: ['ribs', 'cycad', 'skull', 'amber'], small: ['bone', 'fern', 'nest', 'bone'], back: '#8f5d3e', hill: .9 },
    eclipse: { g: ['#a8984a', '#bdaa58'], big: ['sunTree', 'sunTree', 'rock', 'sunstone'], small: ['flower', 'grass', 'grass', 'flower'], back: '#6d5f8a', hill: .6 },
    eclipse2: { g: ['#46548c', '#55659f'], big: ['moonTree', 'moonTree', 'moonrock', 'crystal'], small: ['starbloom', 'glowcap', 'starbloom', 'grass'], back: '#4b4684', hill: .6 }, // the night half
    festival: { g: ['#8f9a44', '#a7ab55'], big: ['berryBush', 'berryBush', 'bigDrum', 'bunting'], small: ['berries', 'flower', 'grass', 'berries'], back: '#8a5a62', hill: .5 },
  };
  // What lies around the islands: water unless a world says otherwise
  const SEA = { reef: { c: ['#a89c74', '#8f9a7c', '#7f9684'], m: MAT.ground }, caldera: { c: ['#ffb040', '#ff7422', '#c23a14'], m: MAT.skin, g: .85 }, starfall: { c: ['#3a3078', '#2a2460', '#211c4e'], m: MAT.water }, fossil: { c: ['#a9794b', '#9c6d42', '#8f623a'], m: MAT.ground }, eclipse: { c: ['#5a5aa0', '#4a4a90', '#44508f'], m: MAT.water } };
  const seaDisc = (id, rings, y) => { const s = SEA[id] || { c: ['#36879c', '#2c7a90', '#2c7a90'], m: MAT.water }, b = new Builder(); disc(b, rings, 44, () => y, (r, q) => r < 15 ? s.c[1] : s.c[Math.floor(q.rnd() * 2.99)], { f: s.g ? .4 : .9, m: s.m, g: s.g || 0 }); return R.mesh(b); };
  const planet = (b, p, r, c, ring) => { b.ball(p, [r, r, r], c, { d: 3, g: .25 }); if (ring) for (const k of [1.45, 1.65, 1.85]) b.tube(Array.from({ length: 37 }, (_, i) => { const a = i * .17453; return [p[0] + Math.cos(a) * r * k, p[1] + Math.sin(a) * r * k * .28, p[2] + Math.sin(a) * r * k * .5]; }), r * .06, ring, { n: 5, k: 1, g: .4 }); };
  function disc(b, rings, seg, h, col, o) {
    const pt = (r, i) => { const a = i / seg * 2 * Math.PI, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, h(r, x, z), z]; };
    const cs = rings.map(r => { const a = Array.from({ length: seg }, () => hex(col(r, b))); return [...a, a[0]]; }), oo = { m: MAT.ground, ...o };
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) {
      const p = pt(rings[k], i), q = pt(rings[k], i + 1), s = pt(rings[k + 1], i), t = pt(rings[k + 1], i + 1), below = [p[0], -99, p[2]];
      if (rings[k]) b.tri(p, q, s, [cs[k][i], cs[k][i + 1], cs[k + 1][i]], oo, below); b.tri(q, t, s, [cs[k][i + 1], cs[k + 1][i + 1], cs[k + 1][i]], oo, below);
    }
  }
  const arenas = {};
  function arena(id) {
    if (arenas[id]) return arenas[id];
    const B = BIOME[id], b = new Builder(), sea = id === 'shore'; b.seed = 1234 + id.length * 77;
    const noise = (x, z) => Math.sin(x * .7 + 1) * Math.cos(z * .6) + Math.sin(x * .31 - z * .43) * .8;
    const h = (r, x, z) => sea && z < -5 ? -(-5 - z) * .16 : r < 8 ? noise(x, z) * .03 : z > 3 ? 0 : (r - 8) * .13 * B.hill * (1.4 + noise(x, z));
    disc(b, [0, 1, 2, 3, 4, 4.7, 5.4, 6.4, 7.2, 8, 9, 10, 11.2, 12.5, 14, 15.5, 17, 19, 21.5, 24, 28, 34, 42], 64, h, (r, q) => r < 4.7 ? B.g[1] : r > 18 && !sea ? B.back : B.g[q.rnd() < .25 ? 1 : 0]);
    if (sea) disc(b, [0, 5, 10, 15, 20, 27, 36, 50], 40, () => -.55, (r, q) => q.rnd() < .3 ? '#3f8f9f' : '#2f7f93', { f: .8, m: MAT.water });
    const drop = (list, n, lo, hi, s) => { for (let i = 0; i < n; i++) { const a = Math.PI * (1.02 + b.rnd() * .96), r = lo + b.rnd() * (hi - lo), x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r; if (sea && z < -6) continue; put(b, x, h(Math.hypot(x, z), x, z) - .05, z, s * (.8 + b.rnd() * .5), b.rnd() * 6, D[list[i % list.length]]); } };
    drop(B.big, 26, 7.2, 15, 1.35); drop(B.small, 34, 5, 11, 1); for (let i = 0; i < 12; i++) { const a = b.rnd() * 6.28, r = 5 + b.rnd() * 1.5; put(b, Math.cos(a) * r * 1.3, 0, Math.sin(a) * r * .8 + .8, .75, a, D[B.small[i % B.small.length]]); }
    if (id === 'summit' || id === 'cavern') for (let i = 0; i < 9; i++) { const x = -26 + i * 6.5, H = 7 + b.rnd() * 6; peak(b, x, -23 - b.rnd() * 3, 6, H * 1.25, id === 'summit' ? '#7d8796' : '#75604f', id === 'summit'); }
    if (id === 'caldera') { peak(b, 5, -34, 15, 17, '#4a3238'); b.ball([5, 13.2, -31.5], [3.6, 1.1, 2.6], '#ff8a2c', { g: 1, f: .4 }); for (const p of [[[5, 13, -29], [7, 8, -25.5], [6, 3, -21.5]], [[4, 13, -29], [1, 9, -26], [-1, 5, -23]]]) b.tube(p, [.5, 1], '#ff6a1e', { g: .95, n: 7 }); }
    if (id === 'fossil') { peak(b, 8, -33, 13, 16, '#7a4632'); b.ball([8, 12.6, -31], [2.9, .9, 2.2], '#ff8a2c', { g: 1, f: .4 }); for (const [x, y, r, c] of [[8.4, 15.4, 1.6, '#d8b49a'], [10, 17.8, 2.2, '#e4c6ac'], [12.4, 20.4, 2.8, '#eed8c0']]) b.ball([x, y, -33], [r, r * .8, r], c, { d: 2, f: .6 }); }
    if (id === 'eclipse') { b.ball([11, 12, -36], [3.6, 3.6, 3.6], '#ffd35c', { d: 3, g: 1 }); planet(b, [-12, 13, -36], 3.2, '#dfe6ff'); }
    if (id === 'starfall') { planet(b, [11, 11, -34], 4.4, '#d89a7a', '#f3dcb0'); planet(b, [-15, 13, -38], 2.4, '#7fb0e0'); planet(b, [-6, 8, -36], 1.1, '#e0b8f0'); }
    if (id !== 'summit' && id !== 'cavern' && id !== 'starfall') for (let i = 0; i < 9; i++) peak(b, -36 + i * 9, -38 - b.rnd() * 4, 9, 3.5 + b.rnd() * 3.5, { hollow: '#565068', works: '#6f6a66', reef: '#3f8088', caldera: '#4a3438', jungle: '#3f6a4a', fossil: '#96603e', eclipse: '#6a5a8a', festival: '#a0606e' }[id] || '#6d8064');
    lawn(b, id, 2600, q => { const a = q.rnd() * 6.283, r = 2 + Math.sqrt(q.rnd()) * 12, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r; return sea && z < -4 ? null : [x, h(Math.hypot(x, z), x, z), z]; });
    if (id === 'works') for (const x of [-13, 0, 12]) { b.box([x, 2, -19], [6, 5, 3], '#75706e', { m: MAT.wall }); b.cone([x + 2, 4, -19], [x + 2, 8, -19], .8, .6, '#7f5f54', { n: 16, m: MAT.wall }); for (const w of [-1.6, 0, 1.6]) b.box([x + w, 2.6, -17.4], [.8, .9, .1], '#ffd98a', { g: 1 }); }
    return arenas[id] = R.mesh(b);
  }

  function dojo(id) { // the gym's battle floor
    const key = 'gym-' + id; if (arenas[key]) return arenas[key]; const B = BIOME[id], b = new Builder(), C = { meadow: '#dd5438', cavern: '#6a4c3a', shore: '#2f86b5', works: '#e0a42c', hollow: '#4a3278', summit: '#c99a2e', reef: '#1f8f98', caldera: '#b8401c', starfall: '#5a48b0', jungle: '#3f8a4a', fossil: '#b8692c', eclipse: '#d99a24', eclipse2: '#4a4a9a', festival: '#b83a5c' }[id];
    for (let x = -14; x <= 14; x += 2) for (let z = -8; z <= 12; z += 2) b.box([x, -.1, z], [1.94, .2, 1.94], ((x + z) / 2) % 2 ? '#d9cbb0' : B.g[0], { m: MAT.wall }); b.mat = MAT.wall;
    b.box([0, 3.5, -9.4], [34, 8, .6], '#e6d9c2'); b.box([0, .7, -9], [34, 1.4, .3], C); b.box([0, 7.3, -9], [34, .6, .5], C); disc(b, [2.2, 2.6], 28, () => .03, () => C); disc(b, [6.4, 6.8], 36, () => .03, () => C); b.mat = MAT.skin;
    for (let i = 0; i < 7; i++) { const x = -13.5 + i * 4.5; b.cone([x, 0, -8.2], [x, 7, -8.2], .45, .38, '#efe8da', { n: 18, m: MAT.wall }); if (i < 6) b.slab([x + 2.25, 4.3, -8.9], [[-.9, 1.9], [.9, 1.9], [.9, -1.3], [0, -2.1], [-.9, -1.3]], .08, C, { f: .1 }); }
    for (const x of [-9.5, 9.5]) for (const z of [-5, 0]) { b.cone([x, 0, z], [x, 1.5, z], .4, .3, '#8b8796', { n: 7 }); b.cone([x, 1.5, z], [x, 2.6, z], .36, 0, '#ff9a3d', { n: 6, g: 1, f: .5 }); }
    [-7.5, 7.5].forEach((x, i) => put(b, x, 0, -6.6, 1.1, i, D[B.big[i]])); return arenas[key] = R.mesh(b);
  }

  // --- actors, tweens and effects ----------------------------------------------------
  const ease = k => 1 - (1 - k) ** 3, hop = k => Math.sin(k * Math.PI);
  let tweens = [], bits = [], shake = 0;
  const tween = (dur, fn, end, delay = 0) => tweens.push({ t: now + delay / 1000, dur: dur / 1000, fn, end });
  const actor = (sp, pos, yaw, s = 1) => ({ mesh: creature(sp), sp, pos, yaw, s: s * size(sp), off: [0, 0, 0], sq: 1, k: 1, tip: 0, tint: [1, 1, 1, 0], a: 1, seed: Math.random() * 9, turn: 0 });
  function actorItem(a) {
    const idle = calm ? 0 : Math.sin(now * 2.3 + a.seed), fl = FLOATS.has(a.sp) ? .3 + (calm ? 0 : Math.sin(now * 1.7 + a.seed) * .12) : 0, s = a.s * a.k, sy = a.sq * (1 + idle * .018);
    return { mesh: a.mesh, m: M4.trs([a.pos[0] + a.off[0], a.pos[1] + a.off[1] + fl * a.k, a.pos[2] + a.off[2]], a.yaw + a.turn, [s * (2 - sy), s * sy, s * (2 - sy)], a.tip), tint: a.tint, gait: a.gait, stride: a.stride, run: a.run };
  }
  const unit = {}; const shape = k => unit[k] ||= (() => { const b = new Builder(); if (k === 'bit') b.ball([0, 0, 0], [1, 1, 1], '#ffffff', { d: 0 }); if (k === 'orb') b.ball([0, 0, 0], [1, 1, 1], '#ffffff', { d: 2 });
    if (k === 'star') { const o = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .22 : .52; o.push([Math.sin(a) * r, Math.cos(a) * r]); } b.slab([0, 0, 0], o, .2, '#ffffff', { g: .5, b: .08 }); }
    if (k === 'flame') { b.ball([0, .1, 0], [.5, .5, .5], '#ffffff', { g: 1, f: .4, d: 1 }); b.cone([0, .25, 0], [.1, 1.5, 0], .46, 0, '#ffffff', { g: 1, n: 7, f: .6 }); }
    if (k === 'rock') b.boulder([0, 0, 0], [1, .85, .95], '#ffffff', { d: 1 });
    if (k === 'leaf') b.slab([0, 0, 0], [[-.6, 0], [-.25, .24], [.2, .22], [.7, 0], [.2, -.22], [-.25, -.24]], .06, '#ffffff', { b: .04, g: .25 });
    if (k === 'bolt') b.slab([0, 0, 0], [[.1, 3], [-.42, 1.55], [-.06, 1.62], [-.36, .7], [0, .76], [-.12, 0], [.36, 1.02], [.06, .96], [.42, 1.86], [.1, 1.8], [.46, 3]], .12, '#ffffff', { g: 1, b: .03 });
    if (k === 'hoop') b.tube(Array.from({ length: 25 }, (_, i) => [0, Math.cos(i * .2618), Math.sin(i * .2618)]), .07, '#ffffff', { k: 1, n: 6, g: 1 });
    if (k === 'disc') b.tube(Array.from({ length: 25 }, (_, i) => [Math.cos(i * .2618), Math.sin(i * .7854) * .05, Math.sin(i * .2618)]), .09, '#ffffff', { k: 1, n: 6, g: .5 });
    if (k === 'claw') b.slab([0, 0, 0], [[.55, 1.3], [.1, .75], [-.14, 0], [0, -.75], [.35, -1.35], [.12, -.72], [.08, 0], [.24, .72]], .08, '#ffffff', { g: 1, b: .02 });
    if (k === 'coin') { b.mat = MAT.metal; b.cone([0, 0, -.05], [0, 0, .05], .27, .27, '#e9b83c', { n: 20 }); b.cone([0, 0, -.065], [0, 0, .065], .17, .17, '#f6d67a', { n: 20 }); }
    if (k === 'charm') { b.cone([0, 0, 0], [0, .5, 0], .36, 0, '#ffffff', { n: 4 }); b.cone([0, 0, 0], [0, -.5, 0], .36, 0, '#e8e0d0', { n: 4 }); b.cone([0, -.05, 0], [0, .05, 0], .4, .4, '#efc14a', { n: 4 }); } 
    if (k === 'back') { b.box([0, 1.5, 0], [2, 2.8, .1], '#fffaf0'); for (const z of [.06, -.06]) { b.box([0, 1.5, z], [1.76, 2.56, .04], '#1f6d6c'); b.slab([0, 1.5, z * 1.5], [[0, 1.05], [-.72, 0], [0, -1.05], [.72, 0]], .05, '#2f8f8a', { b: .05 }); b.slab([0, 1.5, z * 2.2], [[0, .42], [-.29, 0], [0, -.42], [.29, 0]], .05, '#efc14a', { b: .06 }); } }
    return R.mesh(b); })();
  const FX = { plain: ['#fff6e0', '#d8c7a4'], ember: ['#ff7a35', '#ffd35c'], tide: ['#5bb8ea', '#d9f3ff'], leaf: ['#74c25a', '#c8ea8a'], spark: ['#ffe14d', '#fffbd0'], stone: ['#a98a66', '#7d6650'], gale: ['#bdeae6', '#ffffff'], mind: ['#f08fbb', '#ffd9ea'], shade: ['#7b5bc0', '#3c2c63'], wyrm: ['#7b8cf0', '#f0c766'], heal: ['#8fe08a', '#eaffdf'], gold: ['#efc14a', '#fff3c4'], psn: ['#a05cc8', '#6e3a92'] };
  // Drifting bubbles, embers or star dust, so each new world has its own air
  const AIR = { reef: [.7, .06, ['#d8f6ff', '#9fdcf0'], 3.4], caldera: [1.1, .045, ['#ff9a3d', '#ffd35c'], 2.2], starfall: [.12, .05, ['#ffffff', '#ffe9a0', '#bfd6ff'], 4], jungle: [.16, .045, ['#eaff9a', '#fff6b0'], 3.6], fossil: [.3, .04, ['#f3d9a8', '#ffcf6a'], 3], eclipse: [.1, .045, ['#ffe08a', '#cfdcff'], 4], festival: [.22, .05, ['#ff9ab4', '#ffe08a', '#fff6e0'], 4] };
  function air(id, at, dt, wide = 11) { const q = AIR[id]; if (!q || calm || Math.random() > dt * 14) return; bits.push({ p: [at[0] + (Math.random() - .5) * wide * 2, at[1] + Math.random() * (id === 'starfall' ? 5 : 1.5), at[2] + (Math.random() - .7) * wide * 1.6], v: [(Math.random() - .5) * .5, q[0] * (.7 + Math.random() * .6), (Math.random() - .5) * .3], g: 0, life: q[3] * (.7 + Math.random() * .6), t: 0, s: q[1] * (.6 + Math.random()), c: hex(q[2][Math.floor(Math.random() * q[2].length)]) }); }
  function burst(at, type, n = 14, pow = 3, up = 2) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = Math.random(); bits.push({ p: [...at], v: [Math.cos(a) * pow * q, up * (.4 + Math.random()), Math.sin(a) * pow * q], g: type === 'heal' ? -1 : 6, life: .5 + Math.random() * .45, t: 0, s: .07 + Math.random() * .1, c: hex(FX[type][i % 2]) }); }
  }
  const mid = a => [a.pos[0] + a.off[0], a.pos[1] + 1.25 * a.s, a.pos[2] + a.off[2]];

  // --- battle ---------------------------------------------------------------------------
  S3.battle = (el, area, indoor) => {
    tweens = []; bits = []; shake = 0; const f = area.sky[1];
    scene = { kind: 'battle', id: indoor ? '' : area.id, el, me: null, foe: null, extra: [], cond: { me: {}, foe: {} }, land: { mesh: indoor ? dojo(area.id) : arena(area.id), m: M4.trs([0, 0, 0], 0, [1, 1, 1]) }, fogCol: hex(f), light: LIGHT[indoor ? 'hall' : area.id], sky: !indoor && area.sky.map(hex), place: S3.onPlace };
    mount(el);
  };
  S3.put = (side, sp, big = 1) => {
    if (!scene) return; const s = side === 'me' ? -1 : 1, a = actor(sp, [s * 3, 0, side === 'me' ? .9 : -.9], side === 'me' ? .95 : -.75, big); scene[side] = a;
    tween(420, k => { a.off[1] = 5 * (1 - ease(k)) ** 2; a.k = Math.min(1, .4 + k); a.sq = 1 - hop(Math.max(0, k * 2 - 1)) * .18; }, () => { a.off[1] = 0; a.sq = 1; a.k = 1; burst([a.pos[0], .1, a.pos[2]], 'plain', 10, 2.4, 1); });
  };
  // Attacks. Every element has its own: something flies or appears, and lands after attackMs, when game.js shows the damage.
  S3.attackMs = far => calm ? 170 : far ? 520 : 340;
  function fx(shape, c, dur, delay, fn, end) { // one moving piece that lives for dur ms
    const o = { fx: shape, c: hex(c), p: [0, -9, 0], yaw: 0, tip: 0, s: [1, 1, 1], al: 1 }, home = scene; let on = false;
    tween(dur, k => { if (!on) { on = true; home.extra.push(o); } fn(o, k); }, () => { home.extra = home.extra.filter(x => x !== o); end?.(); }, delay);
  }
  const speck = (p, c, s = .1, life = .35, v = [0, .3, 0], g = 0) => bits.push({ p: [...p], v, g, life, t: 0, s, c: hex(c) });
  const near = (p, r) => p.map(x => x + (Math.random() - .5) * r), jab = () => [(Math.random() - .5) * 3, Math.random() * 2, (Math.random() - .5) * 3], all = s => [s, s, s];
  const ATTACK = { // p: from, q: to, T: when it lands, big: a strong move
    // a flying tackle and a burst of stars
    plain(p, q, T, big) { const n = big ? 9 : 5; for (let i = 0; i < n; i++) { const a = i / n * 6.283; fx('star', i % 2 ? '#ffffff' : '#ffe07a', 420, T, (o, k) => { const r = ease(k) * (big ? 2 : 1.4); o.p = [q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r, q[2] + 1]; o.yaw = k * 5; o.s = all((big ? .8 : .55) * (1 - k * .8)); }); } },
    // fireballs, then a ring of flames under the target
    ember(p, q, T, big) {
      for (let i = 0; i < (big ? 3 : 1); i++) fx('flame', '#ff8a2c', T - i * 60, i * 60, (o, k) => { o.p = V.mix(p, q, k); o.p[1] += hop(k) * (big ? 1.3 : .5) + i * .15; o.tip = q[0] > p[0] ? 1.45 : -1.45; o.s = all((big ? .75 : .55) * (.6 + k * .4)); speck(near(o.p, .4), k < .5 ? '#ffd35c' : '#ff7a35', .13); });
      const n = big ? 9 : 5; for (let i = 0; i < n; i++) { const a = i / n * 6.283; fx('flame', i % 2 ? '#ffd35c' : '#ff6a25', big ? 620 : 420, T + i * 18, (o, k) => { const r = big ? 1.15 : .8; o.p = [q[0] + Math.cos(a) * r, .1, q[2] + Math.sin(a) * r + .2]; o.yaw = k * 4 + i; o.s = [.6 * hop(k), (big ? 1.7 : 1) * hop(k), .6 * hop(k)]; }); }
    },
    // a stream of water, or a whole wave, and a splash
    tide(p, q, T, big) {
      for (let i = 0; i < 9; i++) fx('bit', i % 3 ? '#5bb8ea' : '#d9f3ff', T - 90, i * 11, (o, k) => { o.p = V.mix(p, q, k); o.p[1] += hop(k) * .8 + Math.sin(k * 9 + i) * .12; o.s = all(.26 - i * .015); });
      if (big) for (let i = 0; i < 9; i++) fx('orb', ['#2f8fd0', '#5bb8ea', '#8fd8f6'][i % 3], T + 200, i * 9, (o, k) => { const m = V.mix(p, q, Math.min(1.12, k * 1.3)), u = hop(Math.min(1, k * .85 + .12)) * (1 - i * .085), dir = q[0] > p[0] ? -1 : 1; o.p = [m[0] + dir * i * .3, .1 + u * .55, m[2] + Math.sin(i * 2.2) * .65]; o.s = [.55, 1.15 * u, .5]; o.tip = dir * .35; if (i < 4) speck(near([o.p[0], o.p[1] + 1.05 * u, o.p[2]], .5), '#ffffff', .11, .35, [0, .6, 0], 3); });
      const n = big ? 18 : 10; fx('bit', '#d9f3ff', 1, T, () => {}, () => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; speck([q[0], .4, q[2] + .3], i % 2 ? '#d9f3ff' : '#5bb8ea', .15, .8, [Math.cos(a) * 2.2, big ? 6 : 4.4, Math.sin(a) * 2.2], 11); } });
    },
    // razor leaves that spin in and whirl around the target
    leaf(p, q, T, big) { const n = big ? 14 : 7, more = big ? 520 : 260; for (let i = 0; i < n; i++) { const lag = i * (big ? 25 : 26), F = Math.max(120, T - lag); fx('leaf', ['#74c25a', '#a8d86a', '#4f9a45'][i % 3], F + more, lag, (o, k) => { const t = k * (F + more) / F; if (t < 1) { o.p = V.mix(p, q, t); o.p[1] += Math.sin(t * 6 + i * 2.1) * .75 * hop(t); o.p[2] += Math.cos(t * 5 + i * 2.6) * .9 * hop(t); } else { const a = i * 2.4 + (t - 1) * 7, r = 1.1 + (t - 1) * .3; o.p = [q[0] + Math.cos(a) * r, .5 + (i % 5) * .45 + (t - 1) * .7, q[2] + Math.sin(a) * r]; } o.yaw = k * 16 + i; o.tip = k * 12; o.s = all(.8 * Math.min(1, (1 - k) * 5)); }); } },
    // lightning out of the sky
    spark(p, q, T, big) {
      for (let i = 0; i < 6; i++) fx('bit', '#ffe14d', T, 0, (o, k) => { const a = i * 1.05 + k * 10, r = 1.2 * (1 - k); o.p = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2]]; o.s = all(.11); });
      for (let i = 0; i < (big ? 5 : 2); i++) fx('bolt', i % 2 ? '#fffbd0' : '#ffe14d', 170, T - 60 + i * 85, (o, k) => { o.p = [q[0] + (i ? Math.sin(i * 4) * .8 : 0), 0, q[2] + .5]; o.yaw = i % 2 ? 3.14 : 0; o.s = [big ? 1.5 : 1.1, 1.75, 1]; for (let j = 0; j < 2; j++) speck([o.p[0], .15, o.p[2]], '#ffe14d', .08, .4, jab(), 5); });
    },
    // boulders tumble down
    stone(p, q, T, big) { for (let i = 0; i < (big ? 6 : 2); i++) { const x = Math.sin(i * 2.4) * (i ? .9 : 0), z = Math.cos(i * 2.4) * (i ? .5 : 0) + .3, r = big && !i ? .85 : .5 - i * .03; fx('rock', i % 2 ? '#8f7a5e' : '#a98a66', T, i * 55, (o, k) => { o.p = [p[0] + (q[0] + x - p[0]) * ease(k), p[1] + (q[1] - p[1]) * k + hop(k) * 1.7, p[2] + (q[2] + z - p[2]) * k]; o.yaw = k * 5 + i; o.tip = k * 8; o.s = all(r); }, () => { for (let j = 0; j < 7; j++) speck([q[0] + x, q[1], q[2] + z], j % 2 ? '#7d6650' : '#cdb594', .14, .7, jab(), 8); if (big) shake = .2; }); } },
    // a whirlwind that crosses the field
    gale(p, q, T, big) { const n = big ? 9 : 5, L = T + (big ? 520 : 260); for (let i = 0; i < n; i++) fx('disc', i % 2 ? '#ffffff' : '#9fdcd6', L, 0, (o, k) => { const t = Math.min(1, k * L / T), h = i / n, r = (.3 + h * (big ? 1.3 : .8)) * Math.min(1, k * 5, (1 - k) * 5); o.p = [p[0] + (q[0] - p[0]) * t + Math.sin(k * 22 + i) * .14, .15 + h * (big ? 3.6 : 2.4), p[2] + (q[2] - p[2]) * t + .1]; o.s = [r, 1.2, r]; o.yaw = k * 24 + i; o.tip = Math.sin(k * 14 + i) * .14; o.al = .8; if (!i) speck([o.p[0], .1, o.p[2]], '#d8cbb0', .1, .5, jab(), 1); }); },
    // rings of thought that close in on the target
    mind(p, q, T, big) {
      for (let i = 0; i < (big ? 6 : 3); i++) fx('hoop', i % 2 ? '#ffd9ea' : '#f08fbb', T, i * 60, (o, k) => { o.p = V.mix(p, q, k); const r = .25 + k * .85 + Math.sin(k * 18) * .08; o.yaw = .5; o.s = [1, r, r]; o.al = .9; });
      fx('orb', '#f08fbb', big ? 640 : 380, T, (o, k) => { o.p = [...q]; o.s = all((big ? 2 : 1.5) * (1.1 - k * .8)); o.al = .4 * hop(k); }); if (big) for (let i = 0; i < 6; i++) fx('star', '#ffd9ea', 640, T, (o, k) => { const a = i * 1.047 + k * 6; o.p = [q[0] + Math.cos(a) * 1.3, q[1] + 1 + Math.sin(k * 8 + i) * .2, q[2] + Math.sin(a) * 1.3]; o.yaw = k * 8; o.s = all(.5 * hop(k)); });
    },
    // shadows slide along the floor and rise as dark flames
    shade(p, q, T, big) {
      fx('orb', '#241a40', T + 460, 0, (o, k) => { const t = Math.min(1, k * (T + 460) / T), r = (.6 + t * (big ? 1.2 : .7)) * Math.min(1, (1 - k) * 4); o.p = [p[0] + (q[0] - p[0]) * t, .04, p[2] + (q[2] - p[2]) * t]; o.s = [r, .03, r * .7]; o.al = .85; });
      const n = big ? 10 : 6; for (let i = 0; i < n; i++) { const a = i / n * 6.283; fx('flame', i % 2 ? '#7b5bc0' : '#3c2c63', big ? 700 : 460, T - 80 + i * 16, (o, k) => { const r = 1.25 * (1 - k * .75); o.p = [q[0] + Math.cos(a + k * 2.5) * r, .1 + k * 1.7, q[2] + Math.sin(a + k * 2.5) * r]; o.s = [.55 * hop(k), 1.05 * hop(k), .55 * hop(k)]; o.al = .85; }); }
    },
    // glowing claw marks; a strong hit adds a beam of dragon breath
    wyrm(p, q, T, big) {
      if (big) for (let i = 0; i < 44; i++) { const core = i % 2; fx(core ? 'flame' : 'orb', core ? '#ffe08a' : '#6f7ff0', 260, i * 6, (o, k) => { o.p = V.mix(p, q, k); o.p[1] += Math.sin(k * 7) * .12; o.p[2] += core ? .25 : 0; o.tip = q[0] > p[0] ? 1.57 : -1.57; o.s = all(core ? .24 + k * .3 : .2 + k * .42); o.al = core ? 1 : .38; if (i % 6 === 0) speck(near(o.p, .8), '#c9b4ff', .09, .4); }); }
      const m = q[0] > p[0] ? 1 : -1; for (let i = 0; i < 3; i++) fx('claw', i === 1 ? '#f0c766' : '#8f9cff', 330, T - 40 + i * 50, (o, k) => { o.p = [q[0] + (i - 1) * .55, q[1] + .9 - ease(k) * .9, q[2] + 1.1]; o.tip = -.35 * m; o.s = [1.1, (big ? 1.5 : 1.15) * Math.min(1, k * 4), 1]; o.al = Math.min(1, (1 - k) * 2.5); });
    },
  };
  S3.lunge = (side, type, far) => {
    const a = scene?.[side], b = scene?.[side === 'me' ? 'foe' : 'me']; if (!a || !b) return;
    const T = S3.attackMs(far), d = V.sub(b.pos, a.pos), tackle = type === 'plain' || (type === 'wyrm' && !far), go = tackle ? .62 : .12; tween(tackle ? T * 1.7 : 400, k => { const q = hop(k); a.off = [d[0] * q * go, q * .5, d[2] * q * go]; a.sq = 1 + Math.sin(k * 9) * .06; }, () => { a.off = [0, 0, 0]; a.sq = 1; });
    if (!calm) ATTACK[type]?.(mid(a), mid(b), T, far); // people who ask for less motion only see the lunge and a small burst
  };
  S3.hurt = (side, type, hard, hit) => {
    const a = scene?.[side]; if (!a) return; if (!hit) return S3.guard(side); burst(mid(a), type, hard ? 28 : 14, hard ? 5 : 3); if (hard && !calm) shake = .28;
    tween(340, k => { a.off[0] = Math.sin(k * 26) * .22 * (1 - k); a.tint = [1, 1, 1, (1 - k) * .75]; }, () => { a.off[0] = 0; a.tint = [1, 1, 1, 0]; });
  };
  S3.guard = side => { const a = scene?.[side]; if (!a) return; const o = { side, a: .5 }; scene.extra.push(o); tween(520, k => { o.a = .5 * (1 - k); o.k = .8 + ease(k) * .35; }, () => { scene && (scene.extra = scene.extra.filter(x => x !== o)); }); };
  S3.glow = (side, type) => { const a = scene?.[side]; if (a) burst([a.pos[0], .4, a.pos[2]], type, 16, 1.6, 2.6); };
  S3.faint = side => { const a = scene?.[side]; if (!a) return; tween(560, k => { a.tip = (side === 'me' ? 1 : -1) * ease(k) * 1.45; a.k = 1 - Math.max(0, k - .6) * 2.5; }, () => { a.k = 0; burst([a.pos[0], .4, a.pos[2]], 'plain', 14, 2.5); }); };
  S3.cond = s => { if (scene?.kind === 'battle') scene.cond = s; };
  S3.flee = () => { const f = scene?.foe; if (!f) return; tween(850, k => { f.turn = Math.min(1, k * 6) * 1.5; f.off[0] = k * k * 7; f.off[1] = Math.abs(Math.sin(k * 14)) * .5; f.k = 1 - Math.max(0, k - .8) * 5; }, () => { f.k = 0; }); };
  S3.charm = (color, shakes, ok, step, star) => { // times match the waits in game.js
    const f = scene?.foe, m = scene?.me; if (!f || !m) return; const from = mid(m), to = mid(f), o = { charm: true, star, p: [...from], c: hex(color), rot: 0, tip: 0, s: 1 }; scene.extra.push(o);
    const drop = () => { scene && (scene.extra = scene.extra.filter(x => x !== o)); };
    tween(420, k => { o.p = V.mix(from, to, k); o.p[1] += hop(k) * 2.2; o.rot = k * 14; }, () => { burst(to, 'gold', 16, 3); });
    tween(300, k => { f.k = Math.max(.001, 1 - ease(k)); f.tint = [1, 1, .85, k * .9]; o.p = [to[0], to[1] + (.55 - to[1]) * ease(k), to[2]]; }, null, 430);
    for (let i = 0; i < shakes; i++) tween(300, k => { o.tip = Math.sin(k * 12.6) * .5 * (1 - k); }, () => { o.tip = 0; }, 800 + i * 380);
    if (ok) { tween(700, k => { o.s = 1 + hop(k) * .5; o.rot += .15; }, null, step); tween(1, () => {}, () => burst([to[0], .7, to[2]], 'gold', 40, 4.5, 4.5), step); }
    else tween(300, k => { f.k = Math.max(.001, ease(k)); f.tint = [1, 1, 1, .8 * (1 - k)]; }, () => { f.k = 1; f.tint = [1, 1, 1, 0]; drop(); }, step);
  };

  // --- island map -----------------------------------------------------------------------------
  let isles = null, sea = null, leadAt = null;
  function buildMap() {
    isles = AREAS.map((a, n) => {
      const B = BIOME[a.id], b = new Builder(); b.seed = 99 + n * 31; disc(b, [0, .9, 1.8, 2.5, 2.8], 18, r => r > 2.6 ? -.25 : 0, (r, q) => B.g[r < 1 || q.rnd() < .3 ? 1 : 0]);
      b.cone([0, -.24, 0], [0, -1.7, 0], 2.8, 1.7, a.id === 'summit' ? '#828c9c' : '#8c7156', { n: 18, open: 1, m: MAT.stone });
      for (let i = 0; i < 9; i++) { const t = Math.PI * (.95 + i / 8 * 1.1), r = 1.75 + b.rnd() * .5; put(b, Math.cos(t) * r, 0, Math.sin(t) * r, .62 + b.rnd() * .25, b.rnd() * 6, D[B.big[i % B.big.length]]); }
      for (let i = 0; i < 9; i++) { const t = b.rnd() * 6.28, r = 1.5 + b.rnd() * .9; put(b, Math.cos(t) * r, 0, Math.sin(t) * r, .5, t, D[B.small[i % B.small.length]]); }
      if (a.id === 'summit') peak(b, .2, -1.2, 1.7, 4.4, '#7d8796', true);
      lawn(b, a.id, 420, q => { const t = q.rnd() * 6.283, r = Math.sqrt(q.rnd()) * 2.4; return [Math.cos(t) * r, 0, Math.sin(t) * r]; });
      return R.mesh(b);
    });
    const b = new Builder(); disc(b, [0, 4, 8, 12, 16, 21, 27, 35, 48], 44, () => -1.2, (r, q) => q.rnd() < .25 ? '#3a8ba0' : '#2f7d94', { f: .7, m: MAT.water }); sea = R.mesh(b);
  }
  const spots = asp => asp > 1.55 ? [[-25.2, 0, 2.6], [-21, .3, -2.4], [-16.8, 0, 2.8], [-12.6, .4, -2.4], [-8.4, .2, 2.6], [-4.2, 1.4, -2.4], [0, 0, 2.8], [4.2, .4, -2.4], [8.4, 1, 2.4], [12.6, .3, -2.4], [16.8, .2, 2.6], [21, .4, -2.4], [25.2, .2, 2.6]] : [[-8.6, 0, 11.6], [0, .2, 12.4], [8.6, 0, 11.6], [8.6, .3, 3.4], [0, .2, 4.2], [-8.6, .9, 3.4], [-8.6, 0, -5.4], [0, .4, -4.6], [8.6, 1, -5.4], [8.6, .3, -15], [0, .2, -14.2], [-8.6, .4, -15], [-8.6, .2, -25.4]];
  S3.map = (el, o) => { if (!isles) buildMap(); tweens = []; bits = []; scene = { kind: 'map', el, ...o, plank: scene?.plank, place: S3.onPlace }; mount(el); };
  function bridges(sp) { const b = new Builder(); for (let i = 0; i < sp.length - 1; i++) { const p = sp[i], q = sp[i + 1], d = V.sub(q, p), L = Math.hypot(d[0], d[2]), n = Math.round((L - 5) / .42), yaw = Math.atan2(d[0], d[2]) / rad; for (let j = 0; j <= n; j++) { const k = (2.5 + (L - 5) * j / Math.max(1, n)) / L, c = V.mix(p, q, k); c[1] -= .05 + hop(j / Math.max(1, n)) * .22; b.box(c, [.95, .1, .3], j % 2 ? '#c79a66' : '#b48552', { r: [0, yaw, 0], f: .1, m: MAT.wood }); } } return R.mesh(b); }

  // --- partner line-up -------------------------------------------------------------------------
  S3.trio = (el, list, pedestals) => {
    tweens = []; bits = []; const b = new Builder(); if (pedestals) { b.cone([0, 0, 0], [0, .5, 0], 1.45, 1.3, '#cfc7b8', { n: 28, m: MAT.stone }); b.cone([0, .5, 0], [0, .58, 0], 1.38, 1.34, '#c9a04a', { n: 28, m: MAT.metal }); }
    scene = { kind: 'trio', el, cast: list.map((s, i) => actor(s, [0, pedestals ? .58 : 0, i === 1 ? .7 : 0], (1 - i) * .3)), ped: pedestals && R.mesh(b), blind: pedestals, land: { mesh: arena('meadow'), m: M4.trs([0, 0, 0], 0, [1, 1, 1]) }, fogCol: hex(AREAS[0].sky[1]), light: DAY, sky: AREAS[0].sky.map(hex), sel: -1, place: S3.onPlace }; mount(el);
  };
  // Turn one face-down card over: it spins, folds away and the creature pops out.
  S3.choose = i => {
    if (scene?.kind !== 'trio' || scene.sel >= 0) return; scene.sel = i; const a = scene.cast[i]; a.k = .001;
    tween(620, k => { a.flip = k; }, () => { a.open = true; burst([a.pos[0], 1.6, a.pos[2]], SPECIES[a.sp].type, 26, 3.4, 3); tween(360, k => { a.k = Math.max(.001, ease(k)); }); });
    tween(700, k => { a.off[1] = Math.abs(Math.sin(k * 6.28)) * .5; a.turn = ease(k) * 6.283; }, () => { a.off[1] = 0; a.turn = 0; }, 640);
  };

  // --- frame loop --------------------------------------------------------------------------------
  function mount(el) { el.prepend(canvas); last = 0; if (!raf) raf = requestAnimationFrame(frame); }
  function frame(ms) {
    raf = 0; if (!scene || !canvas.isConnected) return; raf = requestAnimationFrame(frame);
    const w = scene.el.clientWidth, h = scene.el.clientHeight; if (!w || !h) return;
    const gap = last ? (ms - last) / 1000 : 0; if (gap > 0 && gap < 1) { pace += (Math.min(.3, gap) - pace) * Math.min(.5, gap * 3); held += gap; } // slow machine: first draw fewer pixels, then fewer things
    if (held > 1 && pace > .022 && sharp > .5) { sharp -= pace > .045 ? .34 : .17; held = 0; pace = .016; } else if (held > 1 && pace > .036 && !lite) { lite = true; held = 0; }
    const q = Math.min(devicePixelRatio || 1, 1.75) * sharp, W = Math.round(w * q), H = Math.round(h * q); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const real = last ? Math.min(.25, (ms - last) / 1000) : .016, dt = document.getElementById('paused') ? 0 : real; last = ms; now += dt; shake = Math.max(0, shake - dt);
    for (const t of [...tweens]) { const k = (now - t.t) / t.dur; if (k < 0) continue; t.fn(Math.min(1, k)); if (k >= 1) { tweens.splice(tweens.indexOf(t), 1); t.end?.(); } }
    bits = bits.filter(b => { if (!b.fixed) { b.t += dt; b.v[1] -= b.g * dt; b.p = V.add(b.p, V.mul(b.v, dt)); if (b.p[1] < .04 && b.g > 0) { b.p[1] = .04; b.v = [b.v[0] * .5, 0, b.v[2] * .5]; } } return b.t < b.life; });
    const asp = w / h, items = [], cam = { t: calm ? 0 : now, fov: .6, lite }, tan = Math.tan(.3), drift = calm ? 0 : Math.sin(now * .25) * .35, marks = {};
    if (scene.kind === 'battle') {
      const sep = Math.max(1.55, Math.min(3.5, asp * 1.6)), near = Math.max((sep + 1.75) / (tan * asp), 9.6); items.push(scene.land); let top = 0;
      for (const [k, s] of [['me', -1], ['foe', 1]]) {
        const a = scene[k]; if (!a) continue; a.pos[0] = s * sep; items.push(actorItem(a)); marks[k] = [a.pos[0], tops[a.sp] * a.s + (FLOATS.has(a.sp) ? .45 : .12), a.pos[2]];
        const c = scene.cond[k] || {}; if (a.k > .9 && !calm && Math.random() < dt * 9) for (const [on, ty] of [[c.burn, 'ember'], [c.psn, 'psn'], [c.weak, 'spark']]) if (on) bits.push({ p: [a.pos[0] + (Math.random() - .5) * 1.4, .5 + Math.random() * 1.4, a.pos[2] + .7], v: [0, .9, 0], g: -.5, life: .7, t: 0, s: .08, c: hex(FX[ty][0]) });
      }
      for (const k in marks) top = Math.max(top, marks[k][1]);
      const room = Math.min(.42, (w < 700 ? 215 : 165) / h), far = Math.max(near, top / (2 * tan * (.9 - room))); scene.far = scene.far ? scene.far + (far - scene.far) * Math.min(1, dt * 5) : far; // step back from a giant, so its name fits above its head
      const dist = Math.max(near, scene.far), lift = Math.max(0, top - 2 * tan * dist * (.5 - room) - 1.75);
      if (scene.id) air(scene.id, [0, .3, -1], dt, 7); cam.eye = [drift, 2.2 + dist * .2, dist]; cam.at = [0, 1.75 + lift, 0]; cam.fog = [dist + 14, dist + 58]; cam.R = 9;
    } else if (scene.kind === 'world') scene.step(dt, asp, items, cam, marks, now, real);
    else if (scene.kind === 'trio') {
      const tall = asp < 1, sep = tall ? 1.75 : Math.min(3.3, asp * 1.75), dist = Math.max((sep + 1.25) / (tan * asp), 8.6); items.push(scene.land);
      scene.cast.forEach((a, i) => { a.pos[0] = (i - 1) * sep; a.pos[2] = i === 1 ? (tall ? 2.6 : .7) : tall ? -1.4 : 0; const ps = tall ? .8 : 1; if (scene.ped) items.push({ mesh: scene.ped, m: M4.trs([a.pos[0], 0, a.pos[2]], 0, [ps, 1, ps]) }); if (scene.blind && !a.open) {
          const f = a.flip || 0, s = (tall ? .8 : 1) * (1 - Math.max(0, f - .6) * 2.4), up = calm ? 0 : Math.sin(now * 1.8 + i * 2) * .05;
          items.push({ mesh: shape('back'), m: M4.trs([a.pos[0], .66 + up + hop(f) * .7, a.pos[2]], (1 - i) * .12 + ease(f) * 9.42, [s, s, s]), tint: scene.sel >= 0 && scene.sel !== i ? [.35, .45, .4, .55] : null });
        } else items.push(actorItem(a));
        marks[i] = [a.pos[0], .3, a.pos[2] + 1.3 * ps]; });
      cam.eye = [drift, 2 + dist * .16, dist]; cam.at = [0, scene.ped ? 1.7 : 1.35, 0]; cam.fog = [dist + 14, dist + 58]; cam.R = 9;
    } else {
      const sp = spots(asp), wide = asp > 1.55, key = wide ? 'w' : 'n'; if (scene.plankKey !== key) { R.free(scene.plank); scene.plank = bridges(sp); scene.plankKey = key; }
      items.push({ mesh: sea, m: M4.trs([0, 0, 0], 0, [1, 1, 1]), noShadow: true }, { mesh: scene.plank, m: M4.trs([0, 0, 0], 0, [1, 1, 1]) });
      isles.forEach((mesh, i) => { const up = calm ? 0 : Math.sin(now * .9 + i) * .05; items.push({ mesh, m: M4.trs(V.add(sp[i], [0, up, 0]), 0, [1, 1, 1]), tint: i > scene.open ? [.36, .5, .58, .72] : null }); marks[i] = [sp[i][0], sp[i][1] - .3, sp[i][2] + 1.7]; });
      if (scene.lead) {
        if (!scene.hero) { const a = scene.hero = actor(scene.lead, [0, 0, 0], .3, .62), from = leadAt; a.at = scene.cur; if (from !== null && from !== scene.cur) { a.from = from; a.go = 0; tween(1000, k => { a.go = k; }, () => { a.from = undefined; }); } leadAt = scene.cur; }
        const a = scene.hero, to = V.add(sp[a.at], [0, 0, .9]); if (a.from !== undefined) { const f = V.add(sp[a.from], [0, 0, .9]); a.pos = V.mix(f, to, a.go); a.pos[1] += Math.abs(Math.sin(a.go * Math.PI * 4)) * .8; a.turn = to[0] > f[0] ? .9 : -.9; a.gait = a.go * Math.PI * 4; a.stride = 1; } else { a.pos = to; a.turn = 0; a.stride = 0; } items.push(actorItem(a));
      }
      const hw = wide ? 33.5 : 12.4, hh = wide ? 6.4 : 26.5, dist = Math.max(hw / (tan * asp), hh / tan * .8); cam.at = [drift * .5, .2, wide ? .7 : -2]; cam.eye = [drift * 2, dist * (wide ? .58 : .84), cam.at[2] + dist * (wide ? .8 : .53)]; cam.R = 25; cam.fog = [dist + 22, dist + 56];
    }
    if (shake) cam.eye = V.add(cam.eye, [Math.sin(now * 70) * shake * .5, Math.cos(now * 57) * shake * .4, 0]);
    for (const b of bits) { const s = b.s * (b.fixed ? 1 : Math.max(.05, 1 - b.t / b.life)); items.push({ mesh: shape('bit'), m: M4.trs(b.p, now * 5, [s, s, s]), tint: [...b.c, 1], noShadow: true }); }
    for (const o of scene.extra || []) if (o.fx) items.push({ mesh: shape(o.fx), m: M4.trs(o.p, o.yaw, o.s, o.tip), tint: [...o.c, .85], a: o.al, noShadow: o.fx !== 'rock' });
    for (const o of scene.extra || []) if (o.charm) items.push({ mesh: shape(o.star ? 'star' : 'charm'), m: M4.trs(o.p, o.rot, [o.s * 1.3, o.s * 1.3, o.s * 1.3], o.tip), tint: [...o.c, .6] });
    const dome = (a, al, k = 1) => { const r = 1.75 * a.s * k; items.push({ mesh: shape('orb'), m: M4.trs([a.pos[0], 1.2 * a.s, a.pos[2]], now * .3, [r, r, r]), tint: [.62, .85, 1, .75], a: al, noShadow: true }); };
    if (scene.kind === 'battle') { for (const k of ['me', 'foe']) if (scene.cond[k]?.block && scene[k]?.k > .9) dome(scene[k], .17); for (const o of scene.extra) if (o.side && scene[o.side]) dome(scene[o.side], o.a, o.k); }
    cam.fogCol = scene.fogCol || hex('#a5dbe6'); cam.light = scene.light; cam.sky = scene.sky || undefined; R.draw(items, { ...cam, cut: scene.cut });
    const out = {}; for (const k in marks) { const p = R.project(marks[k]); if (p) out[k] = p; /* not behind you */ } scene.place?.(out, w, h);
  }
  S3.world = (el, o) => { tweens = []; bits = []; scene = { kind: 'world', el, ...o }; mount(el); };
  // Takes one small picture with the game's own brush; the next frame paints over it.
  S3.photo = (items, c, w, h) => { const W = canvas.width, H = canvas.height; canvas.width = w; canvas.height = h; R.draw(items, c); const url = canvas.toDataURL('image/jpeg', .85); canvas.width = W; canvas.height = H; return url; };
  // Can this block of scenery cast a shadow where shadows are drawn? They fade out at the edge of that square, so none ever pops in or out.
  const AX = V.norm(V.cross([0, 1, 0], R.sun)), AY = V.cross(R.sun, AX);
  const casts = (C, x, z, half, lo = 0, hi = 7) => [AX, AY].every(a => Math.abs((x - C.at[0]) * a[0] + ((lo + hi) / 2 - C.at[1]) * a[1] + (z - C.at[2]) * a[2]) < C.R + half * (Math.abs(a[0]) + Math.abs(a[2])) + (hi - lo) / 2 * Math.abs(a[1]));
  S3.kit = { casts, air, seaDisc, planet, R, put, lawn, peak, LIGHT, D, BIOME, actor, actorItem, shape, burst, disc };
  return S3;
})();

if (Stage.ok) art = id => `<img class="art" alt="" draggable="false" src="${Stage.thumb(id)}">`;
