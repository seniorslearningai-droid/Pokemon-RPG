// The 3D stage: battle arenas, the island map, the partner line-up, effects and card portraits.
// If the browser has no WebGL2, Stage.ok is false and the game keeps its flat paper art.

const Stage = (() => {
  const S3 = { ok: false }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let R, P, canvas, pc, scene = null, meshes = {}, tops = {}, now = 0, raf = 0, last = 0, pace = .016, sharp = 1, held = 0;
  try {
    canvas = document.createElement('canvas'); canvas.className = 'gl'; R = new Renderer(canvas);
    pc = document.createElement('canvas'); pc.width = pc.height = 320; P = new Renderer(pc); S3.ok = true;
  } catch (err) { console.info('Using flat art:', err.message); return S3; }

  // --- creatures and portraits -------------------------------------------------
  const size = id => .84 + SPECIES[id].hp / 98 * .36;
  function creature(id) {
    if (!meshes[id]) { const b = buildCreature(id); let y = 0; for (let i = 1; i < b.v.length; i += 11) y = Math.max(y, b.v[i]); tops[id] = y; meshes[id] = R.mesh(b); }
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
  const D = {
    tree: b => { b.cone([0, 0, 0], [0, 1.3, 0], .2, .13, '#7a5434', { n: 6 }); b.ball([0, 1.9, 0], [.85, .75, .85], '#5aa24c', { d: 1, f: .2 }); b.ball([.45, 1.5, .3], [.55, .45, .55], '#6fb857', { d: 1, f: .2 }); b.ball([-.45, 1.6, -.1], [.5, .45, .5], '#4a8f43', { d: 1, f: .2 }); },
    grass: b => { for (let i = 0; i < 6; i++) { const a = i * 1.05, r = .12; b.cone([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 2.6, .4 + b.rnd() * .25, Math.sin(a) * r * 2.6], .05, 0, i % 2 ? '#5fa548' : '#7cbd55', { n: 3, f: .35 }); } },
    flower: b => { b.cone([0, 0, 0], [0, .4, 0], .025, .02, '#4d8b3c', { n: 4 }); const c = ['#f2ead6', '#f0b84a', '#dd6f9c'][Math.floor(b.rnd() * 3)]; for (let i = 0; i < 5; i++) { const a = i * 1.257; b.ball([Math.cos(a) * .1, .44, Math.sin(a) * .1], [.08, .04, .08], c, { d: 0, f: .2 }); } b.ball([0, .46, 0], [.06, .05, .06], '#e8a33d', { d: 0, f: .2 }); },
    rock: b => { b.ball([0, .2, 0], [.55, .42, .45], '#9b958c', { d: 0 }); b.ball([.4, .1, .2], [.28, .22, .25], '#87817a', { d: 0 }); },
    spike: b => { b.cone([0, -.1, 0], [.1, 1.9, 0], .5, 0, '#8a705a', { n: 6 }); b.cone([.45, -.1, .2], [.5, 1, .25], .3, 0, '#745c49', { n: 5 }); },
    crystal: b => { for (const [x, h, c] of [[0, 1.5, '#7fc4e0'], [.35, .9, '#a5dbee'], [-.32, 1, '#b48ae0']]) { b.cone([x * .6, 0, 0], [x * 1.4, h * .7, 0], .15, .2, c, { n: 6, g: .4 }); b.cone([x * 1.4, h * .7, 0], [x * 1.9, h, 0], .2, 0, c, { n: 6, g: .5 }); } },
    palm: b => { b.tube([[0, 0, 0], [.15, .9, 0], [.5, 1.9, 0]], [.16, .09], '#a87f52'); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.tube([[.5, 1.9, 0], [.5 + Math.cos(a) * .55, 2.1, Math.sin(a) * .55], [.5 + Math.cos(a) * 1.1, 1.65, Math.sin(a) * 1.1]], [.14, .02], i % 2 ? '#5aa24c' : '#6fb857', { n: 4, f: .5 }); } b.ball([.55, 1.8, .15], [.12, .12, .12], '#7a5434', { d: 0 }); },
    shell: b => { b.cone([0, .05, 0], [.3, .15, 0], .16, 0, '#f3c6b0', { n: 6 }); b.ball([0, .1, 0], [.17, .15, .16], '#fbe4d4', { d: 1 }); },
    pylon: b => { b.box([0, .2, 0], [.8, .4, .8], '#5b6076'); b.cone([0, .4, 0], [0, 2.1, 0], .22, .16, '#7d8296', { n: 8 }); for (const y of [.8, 1.15, 1.5, 1.85]) b.cone([0, y, 0], [0, y + .1, 0], .36, .36, '#c9823f', { n: 10 }); b.ball([0, 2.35, 0], [.3, .3, .3], '#ffe06a', { d: 1, g: .9 }); },
    barrel: b => { b.cone([0, 0, 0], [0, .8, 0], .34, .34, '#d2694a', { n: 10 }); for (const y of [.2, .55]) b.cone([0, y, 0], [0, y + .07, 0], .37, .37, '#4b4f63', { n: 10 }); },
    pipe: b => b.tube([[-.8, 0, 0], [-.8, .7, 0], [0, .9, 0], [.8, .7, 0], [.8, 0, 0]], .16, '#8d92a6'),
    dead: b => { b.tube([[0, 0, 0], [.1, .9, 0], [-.1, 1.9, .1]], [.2, .05], '#3f3354', { n: 5 }); b.tube([[.08, .9, 0], [.6, 1.4, .1], [.75, 1.9, 0]], [.09, .02], '#3f3354', { n: 4 }); b.tube([[0, 1.2, 0], [-.55, 1.6, -.1], [-.9, 1.6, .1]], [.08, .02], '#3f3354', { n: 4 }); },
    lantern: b => { b.tube([[0, 0, 0], [0, 1.4, 0], [.2, 1.6, 0], [.45, 1.5, 0]], .05, '#2f2742', { n: 5 }); b.ball([.45, 1.25, 0], [.18, .23, .18], '#ffc85a', { d: 1, g: 1 }); },
    glowcap: b => { for (const [x, s] of [[0, 1], [.35, .6], [-.28, .7]]) { b.cone([x, 0, 0], [x, .45 * s, 0], .08 * s, .06 * s, '#d8cfe8', { n: 5 }); b.ball([x, .48 * s, 0], [.26 * s, .17 * s, .26 * s], '#6fe0d0', { d: 1, g: .7 }); } },
    snowpine: b => { b.cone([0, 0, 0], [0, .5, 0], .13, .12, '#6d5240', { n: 5 }); for (const [y, r] of [[.4, .75], [.95, .58], [1.45, .4]]) { b.cone([0, y, 0], [0, y + .8, 0], r, 0, '#4f8a80', { n: 7 }); b.cone([0, y + .35, 0], [0, y + .84, 0], r * .62, 0, '#f4f8fc', { n: 7 }); } },
    snowrock: b => { b.ball([0, .2, 0], [.6, .45, .5], '#8e9bb0', { d: 0 }); b.ball([0, .42, 0], [.48, .26, .4], '#f7fafd', { d: 0 }); },
    banner: b => { b.cone([0, 0, 0], [0, 2.2, 0], .05, .05, '#d9a521', { n: 5 }); b.slab([.38, 1.7, 0], [[-.35, .4], [.35, .4], [.35, -.35], [0, -.6], [-.35, -.35]], .04, '#dd5438', { f: .5 }); },
  };
  const BIOME = {
    meadow: { g: ['#8cc665', '#a5d678'], big: ['tree', 'tree', 'rock'], small: ['grass', 'grass', 'grass', 'flower', 'flower'], back: '#5d9e58', hill: .5 },
    cavern: { g: ['#8a705a', '#a48a70'], big: ['spike', 'spike', 'crystal', 'rock'], small: ['rock', 'crystal'], back: '#5f4d45', hill: 1 },
    shore: { g: ['#ead6a0', '#f3e4b8'], big: ['palm', 'palm', 'rock'], small: ['shell', 'grass', 'shell'], back: '#6aa56a', hill: .25 },
    works: { g: ['#777a8a', '#8b8e9d'], big: ['pylon', 'pylon', 'pipe', 'barrel'], small: ['barrel', 'rock'], back: '#565a70', hill: .4 },
    hollow: { g: ['#5b4f7a', '#6d5f8e'], big: ['dead', 'dead', 'lantern'], small: ['glowcap', 'glowcap', 'grass'], back: '#40345e', hill: .6 },
    summit: { g: ['#e4ecf5', '#f6f9fc'], big: ['snowpine', 'snowpine', 'snowrock', 'banner'], small: ['snowrock'], back: '#b7c7dc', hill: .9 },
  };
  function disc(b, rings, seg, h, col, o) {
    const pt = (r, i) => { const a = i / seg * 2 * Math.PI, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, h(r, x, z), z]; };
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) {
      const p = pt(rings[k], i), q = pt(rings[k], i + 1), s = pt(rings[k + 1], i), t = pt(rings[k + 1], i + 1), c = hex(col(rings[k], b)), below = [p[0], -99, p[2]];
      if (rings[k]) b.tri(p, q, s, c, o, below); b.tri(q, t, s, c, o, below);
    }
  }
  const arenas = {};
  function arena(id) {
    if (arenas[id]) return arenas[id];
    const B = BIOME[id], b = new Builder(), sea = id === 'shore'; b.seed = 1234 + id.length * 77;
    const noise = (x, z) => Math.sin(x * .7 + 1) * Math.cos(z * .6) + Math.sin(x * .31 - z * .43) * .8;
    const h = (r, x, z) => sea && z < -5 ? -(-5 - z) * .16 : r < 8 ? noise(x, z) * .03 : z > 3 ? 0 : (r - 8) * .13 * B.hill * (1.4 + noise(x, z));
    disc(b, [0, 1.6, 3.2, 4.8, 6.4, 8, 10, 12.5, 15.5, 19, 24, 31], 40, h, (r, q) => r < 4.7 ? B.g[1] : r > 18 && !sea ? B.back : B.g[q.rnd() < .25 ? 1 : 0]);
    if (sea) disc(b, [0, 5, 10, 15, 20, 27, 36, 50], 40, () => -.55, (r, q) => q.rnd() < .3 ? '#6cc8e0' : '#55b5d3', { f: .8 });
    const drop = (list, n, lo, hi, s) => { for (let i = 0; i < n; i++) { const a = Math.PI * (1.02 + b.rnd() * .96), r = lo + b.rnd() * (hi - lo), x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r; if (sea && z < -6) continue; put(b, x, h(Math.hypot(x, z), x, z) - .05, z, s * (.8 + b.rnd() * .5), b.rnd() * 6, D[list[i % list.length]]); } };
    drop(B.big, 26, 7.2, 15, 1.35); drop(B.small, 34, 5, 11, 1); for (let i = 0; i < 12; i++) { const a = b.rnd() * 6.28, r = 5 + b.rnd() * 1.5; put(b, Math.cos(a) * r * 1.3, 0, Math.sin(a) * r * .8 + .8, .75, a, D[B.small[i % B.small.length]]); }
    if (id === 'summit' || id === 'cavern') for (let i = 0; i < 9; i++) { const x = -26 + i * 6.5, H = 7 + b.rnd() * 6; b.cone([x, -1, -23], [x, H, -23], 5.5, 0, id === 'summit' ? '#9db0ca' : '#6a5647', { n: 6 }); if (id === 'summit') b.cone([x, H * .62, -23], [x, H + .1, -23], 2.05, 0, '#ffffff', { n: 6 }); }
    if (id === 'works') for (const x of [-13, 0, 12]) { b.box([x, 2, -19], [6, 5, 3], '#5a5f75'); b.cone([x + 2, 4, -19], [x + 2, 8, -19], .8, .6, '#7a5b55', { n: 8 }); for (const w of [-1.6, 0, 1.6]) b.box([x + w, 2.6, -17.4], [.8, .9, .1], '#ffd98a', { g: 1 }); }
    return arenas[id] = R.mesh(b);
  }

  function dojo(id) { // the gym's battle floor
    const key = 'gym-' + id; if (arenas[key]) return arenas[key]; const B = BIOME[id], b = new Builder(), C = { meadow: '#dd5438', cavern: '#6a4c3a', shore: '#2f86b5', works: '#e0a42c', hollow: '#4a3278', summit: '#c99a2e' }[id];
    for (let x = -14; x <= 14; x += 2) for (let z = -8; z <= 12; z += 2) b.box([x, -.1, z], [1.94, .2, 1.94], ((x + z) / 2) % 2 ? '#e9dcc0' : B.g[0]);
    b.box([0, 3.5, -9.4], [34, 8, .6], '#f4e9d2'); b.box([0, .7, -9], [34, 1.4, .3], C); b.box([0, 7.3, -9], [34, .6, .5], C); disc(b, [2.2, 2.6], 28, () => .03, () => C); disc(b, [6.4, 6.8], 36, () => .03, () => C);
    for (let i = 0; i < 7; i++) { const x = -13.5 + i * 4.5; b.cone([x, 0, -8.2], [x, 7, -8.2], .45, .38, '#fffaf0', { n: 8 }); if (i < 6) b.slab([x + 2.25, 4.3, -8.9], [[-.9, 1.9], [.9, 1.9], [.9, -1.3], [0, -2.1], [-.9, -1.3]], .08, C, { f: .1 }); }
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
    return { mesh: a.mesh, m: M4.trs([a.pos[0] + a.off[0], a.pos[1] + a.off[1] + fl * a.k, a.pos[2] + a.off[2]], a.yaw + a.turn, [s * (2 - sy), s * sy, s * (2 - sy)], a.tip), tint: a.tint };
  }
  const unit = {}; const shape = k => unit[k] ||= (() => { const b = new Builder(); if (k === 'bit') b.ball([0, 0, 0], [1, 1, 1], '#ffffff', { d: 0 }); if (k === 'orb') b.ball([0, 0, 0], [1, 1, 1], '#ffffff', { d: 2 });
    if (k === 'star') { const o = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .22 : .52; o.push([Math.sin(a) * r, Math.cos(a) * r]); } b.slab([0, 0, 0], o, .2, '#ffffff', { g: .5, b: .08 }); }
    if (k === 'charm') { b.cone([0, 0, 0], [0, .5, 0], .36, 0, '#ffffff', { n: 4 }); b.cone([0, 0, 0], [0, -.5, 0], .36, 0, '#e8e0d0', { n: 4 }); b.cone([0, -.05, 0], [0, .05, 0], .4, .4, '#efc14a', { n: 4 }); } 
    if (k === 'back') { b.box([0, 1.5, 0], [2, 2.8, .1], '#fffaf0'); for (const z of [.06, -.06]) { b.box([0, 1.5, z], [1.76, 2.56, .04], '#1f6d6c'); b.slab([0, 1.5, z * 1.5], [[0, 1.05], [-.72, 0], [0, -1.05], [.72, 0]], .05, '#2f8f8a', { b: .05 }); b.slab([0, 1.5, z * 2.2], [[0, .42], [-.29, 0], [0, -.42], [.29, 0]], .05, '#efc14a', { b: .06 }); } }
    return R.mesh(b); })();
  const FX = { plain: ['#fff6e0', '#d8c7a4'], ember: ['#ff7a35', '#ffd35c'], tide: ['#5bb8ea', '#d9f3ff'], leaf: ['#74c25a', '#c8ea8a'], spark: ['#ffe14d', '#fffbd0'], stone: ['#a98a66', '#7d6650'], gale: ['#bdeae6', '#ffffff'], mind: ['#f08fbb', '#ffd9ea'], shade: ['#7b5bc0', '#3c2c63'], wyrm: ['#7b8cf0', '#f0c766'], heal: ['#8fe08a', '#eaffdf'], gold: ['#efc14a', '#fff3c4'], psn: ['#a05cc8', '#6e3a92'] };
  function burst(at, type, n = 14, pow = 3, up = 2) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = Math.random(); bits.push({ p: [...at], v: [Math.cos(a) * pow * q, up * (.4 + Math.random()), Math.sin(a) * pow * q], g: type === 'heal' ? -1 : 6, life: .5 + Math.random() * .45, t: 0, s: .07 + Math.random() * .1, c: hex(FX[type][i % 2]) }); }
  }
  const mid = a => [a.pos[0] + a.off[0], a.pos[1] + 1.25 * a.s, a.pos[2] + a.off[2]];

  // --- battle ---------------------------------------------------------------------------
  S3.battle = (el, area, indoor) => {
    tweens = []; bits = []; shake = 0; const f = area.sky[1];
    scene = { kind: 'battle', el, me: null, foe: null, extra: [], cond: { me: {}, foe: {} }, land: { mesh: indoor ? dojo(area.id) : arena(area.id), m: M4.trs([0, 0, 0], 0, [1, 1, 1]) }, fogCol: hex(f), place: S3.onPlace };
    mount(el);
  };
  S3.put = (side, sp, big = 1) => {
    if (!scene) return; const s = side === 'me' ? -1 : 1, a = actor(sp, [s * 3, 0, side === 'me' ? .9 : -.9], side === 'me' ? .95 : -.75, big); scene[side] = a;
    tween(420, k => { a.off[1] = 5 * (1 - ease(k)) ** 2; a.k = Math.min(1, .4 + k); a.sq = 1 - hop(Math.max(0, k * 2 - 1)) * .18; }, () => { a.off[1] = 0; a.sq = 1; a.k = 1; burst([a.pos[0], .1, a.pos[2]], 'plain', 10, 2.4, 1); });
  };
  S3.lunge = (side, type, far) => {
    const a = scene?.[side], b = scene?.[side === 'me' ? 'foe' : 'me']; if (!a || !b) return;
    const d = V.sub(b.pos, a.pos), go = far ? .12 : .5; tween(400, k => { const q = hop(k); a.off = [d[0] * q * go, q * .5, d[2] * q * go]; a.sq = 1 + Math.sin(k * 9) * .06; }, () => { a.off = [0, 0, 0]; a.sq = 1; });
    if (far && !calm) for (let i = 0; i < 9; i++) { const from = mid(a), to = mid(b), o = { p: [...from], s: .13 + Math.random() * .12, c: hex(FX[type][i % 2]), fixed: true, life: 9, t: 0 }; tween(230, k => { o.p = V.mix(from, to, k); o.p[1] += hop(k) * .7 + Math.sin(k * 12 + i) * .16; if (!bits.includes(o)) bits.push(o); }, () => { o.life = 0; }, 40 + i * 16); }
  };
  S3.hurt = (side, type, hard, hit) => {
    const a = scene?.[side]; if (!a) return; if (!hit) return S3.guard(side); burst(mid(a), type, hard ? 28 : 14, hard ? 5 : 3); if (hard && !calm) shake = .28;
    tween(340, k => { a.off[0] = Math.sin(k * 26) * .22 * (1 - k); a.tint = [1, 1, 1, (1 - k) * .75]; }, () => { a.off[0] = 0; a.tint = [1, 1, 1, 0]; });
  };
  S3.guard = side => { const a = scene?.[side]; if (!a) return; const o = { side, a: .5 }; scene.extra.push(o); tween(520, k => { o.a = .5 * (1 - k); o.k = .8 + ease(k) * .35; }, () => { scene && (scene.extra = scene.extra.filter(x => x !== o)); }); };
  S3.glow = (side, type) => { const a = scene?.[side]; if (a) burst([a.pos[0], .4, a.pos[2]], type, 16, 1.6, 2.6); };
  S3.faint = side => { const a = scene?.[side]; if (!a) return; tween(560, k => { a.tip = (side === 'me' ? 1 : -1) * ease(k) * 1.45; a.k = 1 - Math.max(0, k - .6) * 2.5; }, () => { a.k = 0; burst([a.pos[0], .4, a.pos[2]], 'plain', 14, 2.5); }); };
  S3.cond = s => { if (scene?.kind === 'battle') scene.cond = s; };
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
      b.cone([0, -.24, 0], [0, -1.7, 0], 2.8, 1.7, a.id === 'summit' ? '#9db0ca' : '#a07c58', { n: 18, open: 1 });
      for (let i = 0; i < 9; i++) { const t = Math.PI * (.95 + i / 8 * 1.1), r = 1.75 + b.rnd() * .5; put(b, Math.cos(t) * r, 0, Math.sin(t) * r, .62 + b.rnd() * .25, b.rnd() * 6, D[B.big[i % B.big.length]]); }
      for (let i = 0; i < 9; i++) { const t = b.rnd() * 6.28, r = 1.5 + b.rnd() * .9; put(b, Math.cos(t) * r, 0, Math.sin(t) * r, .5, t, D[B.small[i % B.small.length]]); }
      if (a.id === 'summit') { b.cone([.2, 0, -1.2], [.2, 3.4, -1.2], 1.5, 0, '#a9bbd3', { n: 7 }); b.cone([.2, 2, -1.2], [.2, 3.45, -1.2], .66, 0, '#ffffff', { n: 7 }); }
      return R.mesh(b);
    });
    const b = new Builder(); disc(b, [0, 4, 8, 12, 16, 21, 27, 35, 48], 44, () => -1.2, (r, q) => q.rnd() < .25 ? '#52aec8' : '#4ba6c1', { f: .7 }); sea = R.mesh(b);
  }
  const spots = asp => asp > 1.55 ? [[-13, 0, 2.2], [-7.8, .3, -2], [-2.6, 0, 2.4], [2.6, .4, -2], [7.8, .2, 2.2], [13, 1.4, -2]] : [[-6, 0, 5], [0, .2, 6], [6, 0, 5], [6, .3, -2.4], [0, .2, -1.6], [-6, 1.2, -2.6]];
  S3.map = (el, o) => { if (!isles) buildMap(); tweens = []; bits = []; scene = { kind: 'map', el, ...o, plank: scene?.plank, place: S3.onPlace }; mount(el); };
  function bridges(sp) { const b = new Builder(); for (let i = 0; i < 5; i++) { const p = sp[i], q = sp[i + 1], d = V.sub(q, p), L = Math.hypot(d[0], d[2]), n = Math.round((L - 5) / .42), yaw = Math.atan2(d[0], d[2]) / rad; for (let j = 0; j <= n; j++) { const k = (2.5 + (L - 5) * j / Math.max(1, n)) / L, c = V.mix(p, q, k); c[1] -= .05 + hop(j / Math.max(1, n)) * .22; b.box(c, [.95, .1, .3], j % 2 ? '#c79a66' : '#b48552', { r: [0, yaw, 0], f: .1 }); } } return R.mesh(b); }

  // --- partner line-up -------------------------------------------------------------------------
  S3.trio = (el, list, pedestals) => {
    tweens = []; bits = []; const b = new Builder(); if (pedestals) { b.cone([0, 0, 0], [0, .5, 0], 1.45, 1.3, '#f7ecd2', { n: 12 }); b.cone([0, .5, 0], [0, .58, 0], 1.38, 1.34, '#efc14a', { n: 12 }); }
    scene = { kind: 'trio', el, cast: list.map((s, i) => actor(s, [0, pedestals ? .58 : 0, i === 1 ? .7 : 0], (1 - i) * .3)), ped: pedestals && R.mesh(b), blind: pedestals, land: { mesh: arena('meadow'), m: M4.trs([0, 0, 0], 0, [1, 1, 1]) }, fogCol: hex(AREAS[0].sky[1]), sel: -1, place: S3.onPlace }; mount(el);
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
    const gap = last ? (ms - last) / 1000 : 0; if (gap > 0 && gap < .15) pace += (gap - pace) * .05; // slow machine: draw fewer pixels
    if (++held > 60 && pace > .026 && sharp > .5) { sharp -= .17; held = 0; pace = .016; }
    const q = Math.min(devicePixelRatio || 1, 1.75) * sharp, W = Math.round(w * q), H = Math.round(h * q); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const dt = last ? Math.min(.05, (ms - last) / 1000) : .016; last = ms; now += dt; shake = Math.max(0, shake - dt);
    for (const t of [...tweens]) { const k = (now - t.t) / t.dur; if (k < 0) continue; t.fn(Math.min(1, k)); if (k >= 1) { tweens.splice(tweens.indexOf(t), 1); t.end?.(); } }
    bits = bits.filter(b => { if (!b.fixed) { b.t += dt; b.v[1] -= b.g * dt; b.p = V.add(b.p, V.mul(b.v, dt)); if (b.p[1] < .04 && b.g > 0) { b.p[1] = .04; b.v = [b.v[0] * .5, 0, b.v[2] * .5]; } } return b.t < b.life; });
    const asp = w / h, items = [], cam = { t: calm ? 0 : now, fov: .6 }, tan = Math.tan(.3), drift = calm ? 0 : Math.sin(now * .25) * .35, marks = {};
    if (scene.kind === 'battle') {
      const sep = Math.max(1.55, Math.min(3.5, asp * 1.6)), dist = Math.max((sep + 1.75) / (tan * asp), 9.6); items.push(scene.land);
      for (const [k, s] of [['me', -1], ['foe', 1]]) {
        const a = scene[k]; if (!a) continue; a.pos[0] = s * sep; items.push(actorItem(a)); marks[k] = [a.pos[0], tops[a.sp] * a.s + (FLOATS.has(a.sp) ? .45 : .12), a.pos[2]];
        const c = scene.cond[k] || {}; if (a.k > .9 && !calm && Math.random() < dt * 9) for (const [on, ty] of [[c.burn, 'ember'], [c.psn, 'psn'], [c.weak, 'spark']]) if (on) bits.push({ p: [a.pos[0] + (Math.random() - .5) * 1.4, .5 + Math.random() * 1.4, a.pos[2] + .7], v: [0, .9, 0], g: -.5, life: .7, t: 0, s: .08, c: hex(FX[ty][0]) });
      }
      cam.eye = [drift, 2.2 + dist * .2, dist]; cam.at = [0, 1.75, 0]; cam.fog = [dist + 8, dist + 32]; cam.R = 9;
    } else if (scene.kind === 'world') scene.step(dt, asp, items, cam, marks, now);
    else if (scene.kind === 'trio') {
      const tall = asp < 1, sep = tall ? 1.75 : Math.min(3.3, asp * 1.75), dist = Math.max((sep + 1.25) / (tan * asp), 8.6); items.push(scene.land);
      scene.cast.forEach((a, i) => { a.pos[0] = (i - 1) * sep; a.pos[2] = i === 1 ? (tall ? 2.6 : .7) : tall ? -1.4 : 0; const ps = tall ? .8 : 1; if (scene.ped) items.push({ mesh: scene.ped, m: M4.trs([a.pos[0], 0, a.pos[2]], 0, [ps, 1, ps]) }); if (scene.blind && !a.open) {
          const f = a.flip || 0, s = (tall ? .8 : 1) * (1 - Math.max(0, f - .6) * 2.4), up = calm ? 0 : Math.sin(now * 1.8 + i * 2) * .05;
          items.push({ mesh: shape('back'), m: M4.trs([a.pos[0], .66 + up + hop(f) * .7, a.pos[2]], (1 - i) * .12 + ease(f) * 9.42, [s, s, s]), tint: scene.sel >= 0 && scene.sel !== i ? [.35, .45, .4, .55] : null });
        } else items.push(actorItem(a));
        marks[i] = [a.pos[0], .3, a.pos[2] + 1.3 * ps]; });
      cam.eye = [drift, 2 + dist * .16, dist]; cam.at = [0, scene.ped ? 1.7 : 1.35, 0]; cam.fog = [dist + 8, dist + 32]; cam.R = 9;
    } else {
      const sp = spots(asp), wide = asp > 1.55, key = wide ? 'w' : 'n'; if (scene.plankKey !== key) { R.free(scene.plank); scene.plank = bridges(sp); scene.plankKey = key; }
      items.push({ mesh: sea, m: M4.trs([0, 0, 0], 0, [1, 1, 1]), noShadow: true }, { mesh: scene.plank, m: M4.trs([0, 0, 0], 0, [1, 1, 1]) });
      isles.forEach((mesh, i) => { const up = calm ? 0 : Math.sin(now * .9 + i) * .05; items.push({ mesh, m: M4.trs(V.add(sp[i], [0, up, 0]), 0, [1, 1, 1]), tint: i > scene.open ? [.36, .5, .58, .72] : null }); marks[i] = [sp[i][0], sp[i][1] - .3, sp[i][2] + 1.7]; });
      if (scene.lead) {
        if (!scene.hero) { const a = scene.hero = actor(scene.lead, [0, 0, 0], .3, .62), from = leadAt; a.at = scene.cur; if (from !== null && from !== scene.cur) { a.from = from; a.go = 0; tween(1000, k => { a.go = k; }, () => { a.from = undefined; }); } leadAt = scene.cur; }
        const a = scene.hero, to = V.add(sp[a.at], [0, 0, .9]); if (a.from !== undefined) { const f = V.add(sp[a.from], [0, 0, .9]); a.pos = V.mix(f, to, a.go); a.pos[1] += Math.abs(Math.sin(a.go * Math.PI * 4)) * .8; a.turn = to[0] > f[0] ? .9 : -.9; } else { a.pos = to; a.turn = 0; } items.push(actorItem(a));
      }
      const hw = wide ? 16.2 : 10, hh = wide ? 6.4 : 8, dist = Math.max(hw / (tan * asp), hh / tan * .8); cam.at = [drift * .5, .2, wide ? .7 : .6]; cam.eye = [drift * 2, dist * .58, cam.at[2] + dist * .8]; cam.R = 17; cam.fog = [dist + 14, dist + 45];
    }
    if (shake) cam.eye = V.add(cam.eye, [Math.sin(now * 70) * shake * .5, Math.cos(now * 57) * shake * .4, 0]);
    for (const b of bits) { const s = b.s * (b.fixed ? 1 : Math.max(.05, 1 - b.t / b.life)); items.push({ mesh: shape('bit'), m: M4.trs(b.p, now * 5, [s, s, s]), tint: [...b.c, 1], noShadow: true }); }
    for (const o of scene.extra || []) if (o.charm) items.push({ mesh: shape(o.star ? 'star' : 'charm'), m: M4.trs(o.p, o.rot, [o.s * 1.3, o.s * 1.3, o.s * 1.3], o.tip), tint: [...o.c, .6] });
    const dome = (a, al, k = 1) => { const r = 1.75 * a.s * k; items.push({ mesh: shape('orb'), m: M4.trs([a.pos[0], 1.2 * a.s, a.pos[2]], now * .3, [r, r, r]), tint: [.62, .85, 1, .75], a: al, noShadow: true }); };
    if (scene.kind === 'battle') { for (const k of ['me', 'foe']) if (scene.cond[k]?.block && scene[k]?.k > .9) dome(scene[k], .17); for (const o of scene.extra) if (o.side && scene[o.side]) dome(scene[o.side], o.a, o.k); }
    cam.fogCol = scene.fogCol || hex('#a5dbe6'); R.draw(items, { ...cam, cut: scene.cut });
    const out = {}; for (const k in marks) out[k] = R.project(marks[k]); scene.place?.(out, w, h);
  }
  S3.world = (el, o) => { tweens = []; bits = []; scene = { kind: 'world', el, ...o }; mount(el); };
  S3.kit = { R, put, D, BIOME, actor, actorItem, shape, burst, disc };
  return S3;
})();

if (Stage.ok) art = id => `<img class="art" alt="" draggable="false" src="${Stage.thumb(id)}">`;
