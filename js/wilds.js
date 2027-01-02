// "Explore the wild": a 3D platformer level of floating islands. Run, jump and turn over the cards you find.

// --- the level and its physics (no drawing, so tests/wilds.js can run it) ---------------------
const WildPlan = (() => {
  // How it feels to move.
  const BASE = { run: 6.4, fall: 24, jump: 9.6, air: 8.6, bounce: 15.2, max: 22, jumps: 2, gap: 1, lift: 3.6 };
  // Every world has its own course. row: its platforms in order (see KIND), way: where each step heads, rise: how far it goes up or down.
  const zig = w => (k, m, r) => (k % 2 ? m : -m) * (w * .3 + r * w), sway = w => (k, m, r) => m * Math.sin(k * .8) * w + (r - .5) * .3;
  const RULES = {
    meadow: { ...BASE, name: 'Rolling Hills', row: 'iimBibimBibimE', way: zig(.5), rise: [-.5, 1], hint: 'Bounce on the mushrooms and ride the floating planks.' },
    cavern: { ...BASE, name: 'The Long Way Down', row: 'iciBcicciBcicE', way: sway(.9), rise: [-2, -.8], hint: 'This cave goes down and down. Cracked stones crumble soon after you step on them!' },
    shore: { ...BASE, name: 'Stepping Stones', row: 'oomoBoomoomBoomoE', way: (k, m, r) => m * (.7 - k * .085) + (r - .5) * .4, rise: [-.15, .2], gap: .85, hint: 'Small stones bob in the waves, and rafts drift between them. Mind your step!' },
    works: { ...BASE, name: 'Lifts and Belts', row: 'ilkBilikBlkilE', way: (k, m, r) => [0, 1.1, 0, -1.1][k % 4] * m + (r - .5) * .2, rise: [0, .8], hint: 'Ride the lifts up. The belts push you along, so keep walking!' },
    hollow: { ...BASE, name: 'Vanishing Lanterns', row: 'igigBgigigBgigE', way: sway(1), rise: [-.6, .8], hint: 'Ghost lanterns fade in and out. Wait until one glows, then hop across.' },
    summit: { ...BASE, name: 'The Icy Climb', row: 'iioiBiibiiBioibiE', way: (k, m, r) => (Math.floor((k - 1) / 4) % 2 ? -m : m) * (.85 + r * .3), rise: [.7, 1.5], ice: 5, hint: 'Climb the winding path to the peak. The ice is slippery, so slow down early.' },
    reef: { ...BASE, name: 'The Great Swim Up', row: 'iimiBibimBimibiE', way: zig(.7), rise: [1.2, 2.4], run: 5.6, fall: 12, jump: 6.8, air: 5.4, bounce: 11, max: 7, jumps: 5, hint: 'Swim all the way up: press Jump again and again.' },
    caldera: { ...BASE, name: 'Sinking Stones', row: 'immBmibmmBimmibiE', way: zig(.6), rise: [-.4, .9], bounce: 17.4, lift: 5, sink: 1.1, hint: 'The black stones sink into the lava. Hop off quickly! Vents blow you sky high.' },
    starfall: { ...BASE, name: 'Giant Leaps', row: 'imiBmibiBmiE', way: (k, m, r) => m * (k * .2 - 1.1) + (r - .5) * .3, rise: [-1, 1.6], run: 6.8, fall: 10.5, jump: 8.2, air: 7, bounce: 12.6, max: 14, gap: 2, lift: 5, hint: 'You weigh almost nothing here. The gaps are wide, but you can leap them.' },
    jungle: { ...BASE, name: 'Mushroom Trail', row: 'ibibBibiibBibiE', way: zig(.55), rise: [-1.6, -.2], jumps: 3, fall: 22, hint: 'Bounce from mushroom to mushroom through the treetops. You can jump three times in a row.' },
    fossil: { ...BASE, name: 'Raptor Run', row: 'icicBiccicBciccE', way: (k, m, r) => (r - .5) * .3, rise: [-.3, .3], run: 8, air: 10.4, gap: 1.35, wide: .5, hint: 'A long, straight dash! You run as fast as a raptor, and the old bones crumble behind you.' },
    eclipse: { ...BASE, name: 'Sun and Moon Stones', row: 'isinBsinBinisiE', way: zig(.9), rise: [-.4, .9], fall: 18, jump: 9, air: 8, max: 15, hint: 'Sun stones and moon stones take turns: when one fades out, the other fades in. You float down softly here.' },
    festival: { ...BASE, name: 'The Drum Line', row: 'ibisnmBibinscBsbimsniE', way: (k, m, r) => m * Math.sin(k * .55) * 1.05 + (r - .5) * .3, rise: [-.5, .9], bounce: 16.4, lift: 4.2, hint: 'Bounce from drum to drum! Red and blue drums take turns on the beat: when one fades out, the other fades in.' },
  };
  // i island, B big island with a side trip, E the end, o stepping stone, m moving, b bouncy, c crumbling, l lift, k belt, g ghost, s sun, n moon
  const KIND = { i: ['isle'], B: ['isle', 3], E: ['isle', 3.4], o: ['isle', 1.15, 'stone'], k: ['isle', 2.1, 'belt'], m: ['move', 1.4], b: ['bounce', 1.15], c: ['crumble', 1.4], l: ['lift', 1.5], g: ['ghost', 1.5], s: ['sun', 1.5], n: ['moon', 1.5] };

  function layout(seed, F = RULES.meadow) {
    let sd = seed % 2147483646 + 1; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
    const plats = [], cards = [], coins = [], stars = [], path = [], m = rnd() < .5 ? 1 : -1;
    const add = (from, a, gap, dy, r, kind, look) => {
      const d = from.r + gap + r, p = { x: from.x + Math.sin(a) * d, y: from.y + dy, z: from.z - Math.cos(a) * d, r, kind, look, amp: kind === 'move' && !F.sink ? 1.5 : 0, rise: kind === 'lift' ? 1.5 : look === 'stone' && !F.ice ? .3 : 0, y0: from.y + dy, ph: rnd() * 6, dx: 0 };
      if (look === 'belt') { const t = a + (rnd() < .5 ? 1.57 : -1.57); p.belt = [Math.sin(t) * 2, -Math.cos(t) * 2]; } plats.push(p); return p;
    };
    const start = { x: 0, y: 0, z: 0, r: 3.6, kind: 'isle', amp: 0, ph: 0, dx: 0 }; plats.push(start); path.push(start);
    const way = Array.from(F.row, (_, k) => F.way(k + 1, m, rnd())), [lo, hi] = F.rise; let cur = start;
    for (let n = 1; n <= F.row.length; n++) {
      const c = F.row[n - 1], [kind, size, look] = KIND[c], up = cur.kind === 'bounce', plain = kind === 'isle';
      const next = add(cur, way[n - 1], (up ? 1.8 : plain ? 1.5 + rnd() * 1.1 : 1.5) * F.gap, up ? F.lift : kind === 'bounce' ? Math.min(-.2, lo) : kind === 'lift' ? 1.1 : lo + rnd() * (hi - lo), size || 1.7 + rnd() * 1.1 + (F.wide || 0), kind, look);
      path.push(next); coins.push({ x: (cur.x + next.x) / 2, y: Math.max(cur.y, next.y) + 1.5, z: (cur.z + next.z) / 2 });
      if (c === 'i') for (let k = 0; k < 2; k++) { const t = rnd() * 6.28; coins.push({ x: next.x + Math.cos(t) * next.r * .55, y: next.y + .8, z: next.z + Math.sin(t) * next.r * .55 }); }
      if (c === 'B') { // a side trip for the curious, away from where the path goes on: better finds, trickier jumps
        const side = way[n] > 0 ? -1 : 1; cards.push({ x: next.x, y: next.y, z: next.z - .9, main: true });
        const p1 = add(next, side * (1.35 + rnd() * .3), 1.9, .9, 1.25, 'isle'), p2 = add(p1, side * (1.3 + rnd() * .5), 2.2, .9, 2.3, 'isle'); p1.side = p2.side = true;
        cards.push({ x: p2.x, y: p2.y, z: p2.z }); stars.push({ x: p2.x + side * 1.3, y: p2.y + .9, z: p2.z + .6, k: rnd() < .3 ? 'comet' : 'bright' }); coins.push({ x: p1.x, y: p1.y + .8, z: p1.z });
      }
      cur = next;
    }
    return { plats, path, cards, coins, stars, goal: { x: cur.x, y: cur.y, z: cur.z - 1.4 } };
  }
  // Can you stand on it (in `soon` seconds)? Ghosts come and go one by one; sun and moon stones take turns, all together.
  const TIDE = 7.2, glow = (L, p, soon = 0) => { if (p.kind === 'crumble') return !(p.gone > soon); if (!/ghost|sun|moon/.test(p.kind)) return true; const t = (L.t + soon + (p.kind === 'ghost' ? p.ph : p.kind === 'moon' ? TIDE / 2 : 0)) % TIDE; return t < TIDE * .6; };
  const clear = L => L.plats.every((p, i) => L.plats.every((q, j) => j <= i || Math.hypot(p.x - q.x, p.z - q.z) > p.r + q.r + p.amp + q.amp * (p.amp ? 1 : 0) - (p.amp || q.amp ? 1.4 : 0) + .9 || (Math.abs(p.y - q.y) > 5)));
  function make(seed, id) { const F = RULES[id] || RULES.meadow; for (let k = 0; k < 400; k++) { const L = layout(seed + k * 7919, F); if (clear(L)) return { ...L, seed, F, t: 0, me: spawn(L.plats[0]) }; } return { ...layout(seed, F), seed, F, t: 0, me: spawn({ x: 0, y: 0, z: 0 }) }; }
  const spawn = p => ({ x: p.x, y: p.y, z: p.z + (p.r ? p.r * .3 : 0), vy: 0, on: null, safe: p, yaw: Math.PI, jumps: 2, late: 0, want: 0 });

  // One tick. Returns what happened: 'jump', 'land', 'bounce', 'fall' or nothing.
  function move(L, wx, wz, jump, dt) {
    const P = L.me, F = L.F; let ev = ''; L.t += dt;
    if (F.sink) for (const p of L.plats) if (p.kind === 'move') { const was = p.y; p.y = P.on === p ? Math.max(p.y0 - 2, p.y - F.sink * dt) : Math.min(p.y0, p.y + dt * 1.6); if (P.on === p) P.y += p.y - was; }
    for (const p of L.plats) if (p.amp) { const x = Math.sin(L.t * 1.05 + p.ph) * p.amp, d = x - p.dx; p.dx = x; if (P.on === p) P.x += d; }
    for (const p of L.plats) { // lifts and bobbing stones, crumbling stones, belts
      if (p.rise) { const y = p.y0 + Math.sin(L.t * (p.kind === 'lift' ? 1.1 : 1.6) + p.ph) * p.rise, d = y - p.y; p.y = y; if (P.on === p) P.y += d; }
      if (p.kind === 'crumble') { if (p.gone > 0) { p.gone -= dt; p.wear = 0; } else if (P.on === p || p.wear > 0) { p.wear = (p.wear || 0) + dt; if (p.wear > 1.3) { p.gone = 2.6; ev = 'crumble'; } } }
      if (p.belt && P.on === p) { P.x += p.belt[0] * dt; P.z += p.belt[1] * dt; }
    }
    if (F.ice) { const k = Math.min(1, dt * (P.on ? F.ice : 14)); P.sx = (P.sx || 0) + (wx - (P.sx || 0)) * k; P.sz = (P.sz || 0) + (wz - (P.sz || 0)) * k; wx = P.sx; wz = P.sz; }
    if (jump) P.want = .13; else P.want = Math.max(0, P.want - dt); P.late = P.on ? .12 : Math.max(0, P.late - dt);
    if (P.want && (P.late || P.jumps > 0)) { const ground = P.late > 0; P.vy = ground ? F.jump : F.air; P.jumps = ground ? F.jumps - 1 : P.jumps - 1; P.on = null; P.late = 0; P.want = 0; ev = 'jump'; }
    P.x += wx * F.run * dt; P.z += wz * F.run * dt; const was = P.y; if (!P.on) { P.vy = Math.max(-F.max, P.vy - F.fall * dt); P.y += P.vy * dt; }
    let on = null;
    for (const p of L.plats) {
      if (!glow(L, p)) continue; const dx = P.x - p.x - p.dx, dz = P.z - p.z, d = Math.hypot(dx, dz);
      if (d < p.r + .12 && P.vy <= 0 && P.y <= p.y + .02 && Math.max(was, P.y) >= p.y - .34) { on = p; P.y = p.y; }
      else if (d < p.r + .32 && P.y < p.y - .3 && P.y > p.y - 2 && d > .01) { P.x += dx / d * (p.r + .32 - d); P.z += dz / d * (p.r + .32 - d); }
    }
    if (on?.kind === 'bounce') { P.vy = F.bounce; P.on = null; P.jumps = F.jumps - 1; P.late = 0; return 'bounce'; }
    if (on) { if (!P.on && P.vy < -3) ev ||= 'land'; P.on = on; P.vy = 0; P.jumps = F.jumps; if (on.kind === 'isle') P.safe = on; } else if (P.on) { P.on = null; P.jumps = F.jumps - 1; }
    if (P.y < P.safe.y - 9) { Object.assign(P, spawn(P.safe), { yaw: P.yaw, sx: 0, sz: 0 }); ev = 'fall'; }
    return ev;
  }
  return { make, move, layout, glow, RULES };
})();

// --- drawing and controls ---------------------------------------------------------------------------
const Wilds = typeof World !== 'undefined' && World ? (() => {
  const { casts, air, seaDisc, planet, R, put, lawn, peak, LIGHT, D, BIOME, actor, actorItem, shape, burst, disc } = Stage.kit, { trot, ang, gallop, steer } = World.kit, ID = M4.trs([0, 0, 0], 0, [1, 1, 1]), CUT = [0, 1, 0, 1.4];
  const ROCK = { meadow: '#7d6a52', cavern: '#6f5b4a', shore: '#a08c6a', works: '#6c6a6e', hollow: '#4d485c', summit: '#7d8796', reef: '#8c8068', caldera: '#3c3336', starfall: '#5d5888', jungle: '#5f5a3e', fossil: '#96603e', eclipse: '#6a5a78', festival: '#94604e' };
  const run = { on: false, k: 1.45 }; // hold Shift to run
  let L, soon, el, api, area, keys = new Set(), stick = null, hop = false, cam, hero, busy = 0, squash = 0;

  function island(b, p, id, start) { // ground on top, rock hanging below
    const B = BIOME[id], r = p.r, s = b.rnd() * 9, seg = 26, rim = a => 1 + .05 * Math.sin(a * 3 + s) + .03 * Math.sin(a * 7 - s), g = [hex(B.g[0]), hex(B.g[1])], rock = hex(ROCK[id]);
    disc(b, [0, r * .35, r * .7, r * .93, r * 1.02], seg, (q, x, z) => q > r * .95 ? -.13 : 0, (q, bb) => B.g[bb.rnd() < .4 ? 1 : 0]);
    const rows = [[1.02, -.13], [1.04, -.4], [.88, -.95], [.62, -1.6], [.34, -2.3], [.02, -2.9]], at = (k, i) => { const a = i / seg * 6.283, w = k ? rim(a) * (1 + .1 * Math.sin(a * 5 + k * 2 + s)) : 1, h = Math.min(1.25, .5 + r * .25); return [Math.cos(a) * r * rows[k][0] * w, rows[k][1] * (k > 1 ? h * (1 + .14 * Math.sin(a * 4 + k + s)) : 1), Math.sin(a) * r * rows[k][0] * w]; };
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < seg; i++) { const c = [k ? rock : g[0], k ? rock : g[0], rock], o = { m: MAT.stone }, mid = [0, -1, 0]; b.tri(at(k, i), at(k, (i + 1) % seg), at(k + 1, i), c, o, mid); b.tri(at(k, (i + 1) % seg), at(k + 1, (i + 1) % seg), at(k + 1, i), [c[0], rock, rock], o, mid); }
    lawn(b, id, r * r * 24, q => { const a = q.rnd() * 6.283, d = Math.sqrt(q.rnd()) * r * .92; return [Math.cos(a) * d, 0, Math.sin(a) * d]; });
    if (r > 1.6) for (let i = 0; i < r * 2.2; i++) { const a = b.rnd() * 6.283; put(b, Math.cos(a) * r * .8, 0, Math.sin(a) * r * .8, .7 + b.rnd() * .3, a, D[B.small[i % B.small.length]]); }
    if (r > 2.2) for (const t of start ? [2.6, .5] : [b.rnd() < .5 ? .1 : 3.04]) put(b, Math.cos(t) * r * .82, -.05, Math.sin(t) * r * .82, .85 + b.rnd() * .25, b.rnd() * 6, D[B.big[Math.floor(b.rnd() * 2)]]);
  }
  function draw3D(id) { // meshes for one level
    for (const p of L.plats) {
      const b = new Builder(); b.seed = 50 + Math.floor(Math.abs(p.x * 31 + p.z * 17)); b.mat = MAT.skin;
      if (p.look === 'stone') { b.mat = MAT.stone; b.boulder([0, -.5, 0], [p.r * .96, .52, p.r * .96], id === 'summit' ? '#a9cfe8' : '#9aa0a0', { d: 2 }); b.cone([0, -.1, 0], [0, 0, 0], p.r * 1.02, p.r, id === 'summit' ? '#d6eefa' : '#c9c3ae', { n: 11 }); b.mat = MAT.skin; if (id === 'shore') { b.ball([p.r * .5, .03, p.r * .4], [.13, .06, .13], '#f3a0b4', { d: 1 }); b.ball([-p.r * .55, .03, -p.r * .2], [.16, .05, .1], '#6fae7c', { d: 1 }); } }
      else if (p.look === 'belt') { b.mat = MAT.metal; b.cone([0, -.5, 0], [0, -.06, 0], p.r * .86, p.r, '#4a4f63', { n: 8 }); b.cone([0, -.06, 0], [0, 0, 0], p.r, p.r * .98, '#2f3342', { n: 8 }); b.mat = MAT.skin; const A = Math.atan2(p.belt[0], p.belt[1]); for (const q of [-.55, 0, .55]) put(b, Math.sin(A) * q * p.r, .03, Math.cos(A) * q * p.r, 1, A, g => { for (const s of [-1, 1]) g.tube([[s * .55, 0, -.2], [0, 0, .25]], .07, '#ffd23e', { n: 5, k: 1, g: .7 }); }); }
      else if (p.kind === 'lift') { b.mat = MAT.metal; b.cone([0, -.2, 0], [0, 0, 0], p.r * .94, p.r, '#8a90a6', { n: 6 }); b.cone([0, 0, 0], [0, .012, 0], p.r * .78, p.r * .76, '#c98a3c', { n: 6 }); b.cone([0, -1, 0], [0, -.2, 0], .2, .36, '#5a6078', { n: 8 }); b.mat = MAT.skin; b.ball([0, -1.1, 0], [.3, .2, .3], '#7fe3ff', { g: .9 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.ball([Math.cos(a) * p.r * .86, .02, Math.sin(a) * p.r * .86], [.08, .05, .08], '#ffe07a', { g: .8, d: 1 }); } }
      else if (p.kind === 'crumble') { const c = id === 'fossil' ? ['#efe3c6', '#cdb98f'] : ['#a58b6e', '#7d6650']; b.mat = MAT.stone; for (let i = 0; i < 7; i++) { const a = i * 1.047, q = i === 6 ? 0 : p.r * .62; b.boulder([Math.cos(a) * q, -.2, Math.sin(a) * q], [p.r * .42, .22, p.r * .42], c[i % 2], { d: 1 }); } b.cone([0, -.12, 0], [0, 0, 0], p.r * .9, p.r * .94, c[0], { n: 9 }); b.mat = MAT.skin; for (let i = 0; i < 4; i++) { const a = i * 1.6 + .4; b.tube([[0, .01, 0], [Math.cos(a) * p.r * .4, .015, Math.sin(a + .5) * p.r * .4], [Math.cos(a) * p.r * .85, .01, Math.sin(a) * p.r * .85]], .035, '#4d3d30', { n: 4, k: 2 }); } }
      else if (p.kind === 'ghost') { b.cone([0, -.16, 0], [0, 0, 0], p.r * .8, p.r, '#b48cf0', { n: 12, g: .55 }); b.cone([0, 0, 0], [0, .012, 0], p.r * .8, p.r * .78, '#e6d4ff', { n: 12, g: .7 }); b.cone([0, -.75, 0], [0, -.16, 0], .22, .42, '#7a5cc0', { n: 8, g: .3 }); b.ball([0, -.8, 0], [.3, .34, .3], '#ffe9a8', { g: 1 }); }
      else if (id === 'festival' && /sun|moon|bounce/.test(p.kind)) { // drums of all kinds
        const big = p.kind === 'bounce', c = big ? '#b83a5c' : p.kind === 'sun' ? '#e0483f' : '#3a86d0', h = big ? 1.5 : .6; b.mat = MAT.wood; b.cone([0, -h, 0], [0, -.05, 0], p.r * .78, p.r, c, { n: 22, g: big ? 0 : .3 }); b.mat = MAT.skin; for (const y of [-h, -.13]) b.cone([0, y, 0], [0, y + .12, 0], p.r * (y > -.2 ? 1.03 : .84), p.r * (y > -.2 ? 1.03 : .84), '#efc14a', { n: 22, g: .15 }); b.cone([0, -.02, 0], [0, .01, 0], p.r * .97, p.r * .95, '#fbf1da', { n: 22, g: .15 }); b.cone([0, .01, 0], [0, .02, 0], p.r * .4, p.r * .4, c, { n: 22, g: .3 });
        for (let i = 0; i < 10; i++) { const a = i * .6283, e = a + .31; b.tube([[Math.sin(a) * p.r * .82, .1 - h, Math.cos(a) * p.r * .82], [Math.sin(e) * p.r * 1.01, -.14, Math.cos(e) * p.r * 1.01]], .025, '#fff6e0', { n: 4, k: 1 }); } }
      else if (p.kind === 'sun' || p.kind === 'moon') { const u = p.kind === 'sun', c = u ? ['#f5a91e', '#ffe07a'] : ['#5a68b8', '#cfd8ff']; b.cone([0, -.2, 0], [0, 0, 0], p.r * .86, p.r, c[0], { n: 16, g: .35 }); b.cone([0, 0, 0], [0, .012, 0], p.r * .7, p.r * .68, c[1], { n: 16, g: .75 }); if (u) for (let i = 0; i < 8; i++) { const a = i * .785; b.cone([Math.cos(a) * p.r, -.1, Math.sin(a) * p.r], [Math.cos(a) * p.r * 1.25, -.1, Math.sin(a) * p.r * 1.25], .17, 0, '#ffd35c', { n: 4, g: .6 }); } else { b.ball([p.r * .28, .012, 0], [p.r * .5, .01, p.r * .5], '#5a68b8', { d: 2, g: .35 }); for (const [x, z] of [[-.85, .3], [.3, -.85], [.55, .7]]) b.ball([x * p.r, .01, z * p.r], [.08, .04, .08], '#ffffff', { g: 1, d: 1 }); } }
      else if (p.kind === 'isle') island(b, p, id, p === L.plats[0]);
      else if (p.kind === 'move' && L.F.sink) { b.mat = MAT.stone; b.cone([0, -.6, 0], [0, 0, 0], p.r * .8, p.r, '#3a3236', { n: 7 }); b.cone([0, 0, 0], [0, .01, 0], p.r, .01, '#4c4246', { n: 7 }); b.mat = MAT.skin; for (let i = 0; i < 3; i++) { const a = i * 2.1; b.tube([[0, .02, 0], [Math.cos(a) * p.r * .5, .03, Math.sin(a + .3) * p.r * .5], [Math.cos(a) * p.r * .93, .02, Math.sin(a) * p.r * .93]], .045, '#ff7a26', { n: 5, g: 1 }); } b.cone([0, -.66, 0], [0, -.55, 0], p.r * .7, p.r * .84, '#ff7a26', { n: 7, g: .9 }); }
      else if (p.kind === 'move' && id === 'reef') { b.slab([0, -.12, 0], Array.from({ length: 15 }, (_, i) => { const a = i * .4488; return [Math.cos(a) * p.r * (i % 2 ? 1 : 1.09), Math.sin(a) * p.r * (i % 2 ? 1 : 1.09)]; }), .2, '#f0b8a4', { r: [90, 0, 0], f: .2 }); for (let i = -3; i <= 3; i++) b.tube([[0, .0, p.r * .85], [i * p.r * .14, .02, 0], [i * p.r * .27, .0, -p.r * Math.sqrt(1 - (i * .27) ** 2) * .93]], .04, '#fff0e4', { n: 5 }); b.ball([0, -.4, 0], [.35, .22, .35], '#8fe3f0', { g: .7 }); }
      else if (p.kind === 'move' && id === 'starfall') { b.cone([0, -.16, 0], [0, 0, 0], p.r * .92, p.r, '#8f84e0', { n: 6, g: .25 }); b.cone([0, 0, 0], [0, .01, 0], p.r, .01, '#c4bcff', { n: 6, g: .2 }); b.cone([0, -1.1, 0], [0, -.16, 0], 0, p.r * .6, '#a89cff', { n: 6, g: .5 }); }
      else if (p.kind === 'move') { b.mat = MAT.wood; for (let i = -3; i <= 3; i++) { const w = Math.sqrt(1.02 - (i / 3.6) ** 2) * p.r * 2; b.box([0, -.1, i * p.r / 3.5], [w, .2, p.r / 3.7], i % 2 ? '#a5835c' : '#94734e'); } b.cone([0, -.35, 0], [0, -.2, 0], p.r * .5, p.r * .7, '#6b513c', { n: 14 }); b.ball([0, -.42, 0], [.3, .2, .3], '#8fe3f0', { g: .8 }); }
      else if (id === 'caldera') { b.mat = MAT.stone; b.cone([0, -2.2, 0], [0, -.05, 0], .5, p.r * .95, '#463a3c', { n: 12 }); for (let i = 0; i < 9; i++) { const a = i * .698; b.boulder([Math.cos(a) * p.r * .9, -.08, Math.sin(a) * p.r * .9], [.26, .2, .26], '#564648', { d: 1 }); } b.mat = MAT.skin; b.ball([0, -.06, 0], [p.r * .74, .1, p.r * .74], '#ffa23a', { g: 1, f: .3 }); }
      else if (id === 'starfall') { b.slab([0, -.12, 0], Array.from({ length: 10 }, (_, i) => { const a = i * .6283; return [Math.cos(a) * p.r * (i % 2 ? .62 : 1.2), Math.sin(a) * p.r * (i % 2 ? .62 : 1.2)]; }), .22, '#ffe07a', { r: [90, 0, 0], g: .7, f: .2 }); b.ball([0, -.02, 0], [p.r * .4, .1, p.r * .4], '#fff6d0', { g: .9 }); b.cone([0, -.9, 0], [0, -.2, 0], 0, p.r * .4, '#ffd04a', { n: 5, g: .6 }); }
      else if (id === 'reef') { b.cone([0, -1.8, 0], [0, -.3, 0], .5, p.r * .8, '#b5527a', { n: 14 }); b.ball([0, -.26, 0], [p.r * .95, .28, p.r * .95], '#d4709a', { d: 2 }); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = p.r * (.45 + .5 * Math.sqrt(i / 22)); b.tube([[Math.cos(a) * r, -.2, Math.sin(a) * r], [Math.cos(a) * r * 1.12, .02, Math.sin(a) * r * 1.12], [Math.cos(a) * r * 1.3, .1, Math.sin(a) * r * 1.3]], [.07, .045], '#f3a0b4', { n: 5, k: 2 }); b.ball([Math.cos(a) * r * 1.3, .13, Math.sin(a) * r * 1.3], [.07, .07, .07], '#fff0c8', { d: 0, g: .3 }); } }
      else { b.cone([0, -2.4, 0], [0, -.3, 0], .16, .42, '#e6dcc8', { n: 14 }); b.ball([0, -.34, 0], [p.r * 1.05, .36, p.r * 1.05], '#c8463a', { d: 3 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.ball([Math.cos(a) * p.r * .62, -.1, Math.sin(a) * p.r * .62], [.17, .07, .17], '#f6efe0'); } b.ball([0, .0, 0], [.22, .05, .22], '#f6efe0'); }
      p.mesh = R.mesh(b);
    }
    const g = new Builder(); g.mat = MAT.stone; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) g.boulder([s * (1.35 - (i > 3 ? .25 : 0)), .3 + i * .58, 0], [.36, .36, .36], '#8d8880', { d: 1 }); } g.boulder([0, 3.1, 0], [1.35, .3, .36], '#8d8880'); g.mat = MAT.skin; g.ball([0, 1.5, 0], [1, 1.35, .06], '#ffe9a8', { g: 1, f: .3 }); L.gate = R.mesh(g);
    const far = new Builder(), end = L.path.at(-1); far.seed = 31; const cx = end.x / 2, cz = end.z / 2, reach = Math.hypot(end.x, end.z) / 2; if (id === 'starfall') for (let i = 0; i < 9; i++) { const a = i * .698, d = reach + 50 + far.rnd() * 14; planet(far, [cx + Math.sin(a) * d, 16 + far.rnd() * 22, cz + Math.cos(a) * d], 3 + far.rnd() * 6, ['#d89a7a', '#7fb0e0', '#e0b8f0', '#8fd0b0'][i % 4], i % 2 ? '' : '#f3dcb0'); } else for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283, d = reach + 46 + far.rnd() * 16; peak(far, cx + Math.sin(a) * d, cz + Math.cos(a) * d, 13 + far.rnd() * 8, 14 + far.rnd() * 20, id === 'summit' ? '#7d8796' : id === 'meadow' || id === 'shore' ? '#6d8064' : ROCK[id], id === 'summit' || id === 'cavern'); } L.far = R.mesh(far);
    L.sea = seaDisc(id, [0, 6, 12, 18, 24, 32, 40, 50, 60, 75, 90, 130], 0); L.mid = [cx, cz];
  }
  function free() { if (!L?.far) return; for (const p of L.plats) { R.free(p.mesh); p.mesh = null; } for (const k of ['gate', 'far', 'sea']) R.free(L[k]); L.far = null; }

  const DIR = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  const live = () => el?.isConnected && L && api.free() && !busy;
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (!live() || e.ctrlKey || e.metaKey || e.altKey) return; if (DIR[k]) { keys.add(k); e.preventDefault(); } if (k === ' ') { e.preventDefault(); if (!e.repeat) hop = true; } });
  addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); run.on = e.shiftKey; }); addEventListener('keydown', e => { run.on = e.shiftKey; }); addEventListener('blur', () => { keys.clear(); stick = null; run.on = false; });
  function pointers() { // drag to run, tap to jump
    el.onpointerdown = e => { if (!live()) return; if (stick) { hop = true; return; } stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; el.setPointerCapture(e.pointerId); };
    el.onpointermove = e => { if (!stick || e.pointerId !== stick.id || Eyes.drag(stick, e)) return; run.on = steer(stick, e) || e.shiftKey; api.stick(stick.on && stick.at); };
    el.onpointerup = e => { if (!stick || e.pointerId !== stick.id) return; if (!stick.on) hop = true; stick = null; run.on = e.shiftKey; api.stick(null); }; el.onpointercancel = () => { stick = null; run.on = false; api.stick(null); };
  }

  // someone else's level, when we are watching: the same level grows from the same seed, and L.me follows what their game sends, see watch.js
  let ghost = null, heard = '';
  function shadow(dt) {
    const g = ghost(), P = L.me, mx = g.x - P.x, mz = g.z - P.z, jump = Math.hypot(mx, mz) > 6; if (jump) cam = null; P.x = g.x; P.y = g.y; P.z = g.z; P.yaw += ang(P.yaw, g.yaw) * Math.min(1, dt * 13); P.on = g.on ? L.path[0] : null; L.t = g.t;
    for (const p of L.plats) { const on = g.on && Math.abs(g.y - p.y) < .6 && Math.hypot(g.x - p.x, g.z - p.z) < p.r; if (p.amp) p.dx = Math.sin(L.t * 1.05 + p.ph) * p.amp; if (p.rise) p.y = p.y0 + Math.sin(L.t * (p.kind === 'lift' ? 1.1 : 1.6) + p.ph) * p.rise;
      if (L.F.sink && p.kind === 'move') p.y = on ? Math.min(p.y, g.y) : Math.min(p.y0, p.y + dt * 1.6);
      if (p.kind === 'crumble') { if (p.gone > 0) { p.gone -= dt; p.wear = 0; } else if (on || p.wear > 0) { p.wear = (p.wear || 0) + dt; if (p.wear > 1.3) { p.gone = 2.6; burst([p.x, p.y, p.z], 'stone', 18, 3, 1); } } } }
    if (g.g !== heard) { heard = g.g; const [a, b, c] = g.g.split('|'); L.coins.forEach((o, i) => { if (a[i] === '1') o.got = true; }); L.stars.forEach((o, i) => { if (b[i] === '1') o.got = true; }); L.cards.forEach((o, i) => { if (c[i] === '1') o.done = true; if (c[i] === '2' && o.f === undefined && g.up) { o.sp = g.up; o.f = 0; } }); }
    return [0, 1, run.k][g.m];
  }
  function step(dt, asp, items, C, marks, now) {
    const P = L.me, eyes = Eyes.on && !ghost; if (eyes) Eyes.start(P); let wx = 0, wz = 0; if (busy) busy = Math.max(.001, busy - dt);
    if (live()) { for (const k of keys) { wx += DIR[k][0]; wz += DIR[k][1]; } if (stick?.on && !stick.look) { wx = stick.dx; wz = stick.dy; } if (eyes) [wx, wz] = Eyes.steer(wx, wz, dt); const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; } if (run.on) { wx *= run.k; wz *= run.k; } } else { keys.clear(); hop = false; }
    // small fixed ticks keep jumps the same on every machine
    if (!ghost) for (let left = dt; left > 0; left -= 1 / 60) { const ev = WildPlan.move(L, wx, wz, hop, Math.min(left, 1 / 60)); hop = false; if (ev === 'jump') { api.sound('flip'); squash = -.18; burst([P.x, P.y + .1, P.z], 'plain', 5, 1.6, .8); } if (ev === 'bounce') { api.sound('shake'); squash = -.3; burst([P.x, P.y + .1, P.z], 'gold', 12, 3, 2); } if (ev === 'crumble') { api.sound('hit'); const p = L.plats.find(p => p.gone > 2.5); if (p) burst([p.x, p.y, p.z], 'stone', 18, 3, 1); } if (ev === 'land') { squash = .2; burst([P.x, P.y + .1, P.z], 'plain', 6, 2, .7); } if (ev === 'fall') { cam = null; api.sound('lose'); api.note('Careful! Back to the last island.'); } }
    const pace = ghost ? shadow(dt) : Math.hypot(wx, wz), fast = ghost ? pace > 1.2 : run.on; gallop(P, fast && pace, dt); if (pace) { if (!ghost) P.yaw += ang(P.yaw, Math.atan2(wx, wz)) * Math.min(1, dt * 13); P.walk = (P.walk || 0) + pace * dt * 16; if (fast && P.on && Math.random() < dt * 14) burst([P.x, P.y + .1, P.z], 'plain', 1, .8, .7); } P.v = Math.max(0, Math.min(1, (P.v || 0) + (pace ? 8 : -8) * dt)); squash += (0 - squash) * Math.min(1, dt * 9);
    if (eyes) P.yaw = Eyes.yaw;
    // camera
    const k = asp < 1 ? 1.4 : 1, floor = P.on ? P.y : Math.min(P.y, (P.safe.y + P.y) / 2 + 1); if (!cam) cam = [P.x, floor, P.z]; const q = Math.min(1, dt * 5.5); cam = [cam[0] + (P.x - cam[0]) * q, cam[1] + (floor - cam[1]) * Math.min(1, dt * 3.5), cam[2] + (P.z - cam[2]) * q];
    C.eye = [cam[0], cam[1] + 5.1 * k, cam[2] + 8.4 * k]; C.at = [cam[0], cam[1] + .9, cam[2] - 2.4]; C.fov = .92; C.R = C.lite ? 17 : 23; C.fog = [46, 135]; CUT[0] = P.x; CUT[1] = P.y + 1; CUT[2] = P.z; CUT[3] = eyes ? 0 : 1.4; if (eyes) Eyes.see(C, [P.x, P.y, P.z], asp, dt, P.on ? -.24 : -.32, busy ? 1.9 : 0);
    const sink = -13; items.push({ mesh: L.sea, m: M4.trs([L.mid[0], sink, L.mid[1]], 0, [1, 1, 1]), noShadow: true }, { mesh: L.far, m: M4.trs([0, sink, 0], 0, [1, 1, 1]), noShadow: true });
    const faint = []; for (const p of L.plats) if ((eyes || p.z < P.z + 14) && Math.hypot(p.x - P.x, p.z - P.z) < (C.lite ? 40 : 62)) { const press = p.kind === 'bounce' && Math.hypot(p.x - P.x, p.z - P.z) < 1.5 && P.y - p.y < 1.2 && P.vy > 8 ? .82 : 1; const on = WildPlan.glow(L, p), soon = on && !WildPlan.glow(L, p, .9), fall = p.gone > 0 ? 2.6 - p.gone : 0; if (fall > 1.2) continue; // it has dropped out of sight
      const x = p.x + p.dx + (p.wear > .2 ? Math.sin(now * 46) * .05 : 0), it = { mesh: p.mesh, m: M4.trs([x, p.y - fall * fall * 9, p.z], 0, [1, press, 1]), noShadow: !on || !casts(C, p.x, p.z, p.r + 1, p.y - 3, p.y + 5) }; if (p.kind !== 'crumble' && (!on || soon)) { it.a = on ? .6 + .4 * Math.sin(now * 16) : .2; faint.push(it); } else items.push(it); }
    items.push(...faint);
    const G = L.goal; items.push({ mesh: L.gate, m: M4.trs([G.x, G.y, G.z], 0, [1, 1, 1]) });
    // a round shadow straight below shows where you will land
    let under = null; for (const p of L.plats) if (WildPlan.glow(L, p) && Math.hypot(P.x - p.x - p.dx, P.z - p.z) < p.r && p.y <= P.y + .1 && (!under || p.y > under.y)) under = p;
    if (under && P.y - under.y > .15) { const s = Math.max(.22, .46 - (P.y - under.y) * .05); items.push({ mesh: shape('orb'), m: M4.trs([P.x, under.y + .03, P.z], 0, [s, .02, s]), tint: [.05, .06, .1, 1], a: .45, noShadow: true }); }
    air(area.id, [P.x, P.y, P.z], dt);
    // you are your lead creature
    hero.pos = [P.x, P.y, P.z]; hero.yaw = P.yaw; if (P.on) trot(hero, P); else { hero.off[1] = 0; hero.turn = 0; hero.sq = 1; hero.gait = 0; hero.stride = 1; /* legs apart in mid-air */ } hero.sq *= 1 - squash; if (!eyes) items.push(actorItem(hero));
    const close = (o, r, h = 1.7) => Math.hypot(o.x - P.x, o.z - P.z) < r && Math.abs(o.y - P.y - .5) < h;
    for (const c of L.coins) if (!c.got) { if (Math.abs(c.z - P.z) < 45) items.push({ mesh: shape('coin'), m: M4.trs([c.x, c.y + Math.sin(now * 3 + c.x) * .07, c.z], now * 3 + c.z, [1, 1, 1]) }); if (close(c, .85, 1.4)) { c.got = true; burst([c.x, c.y, c.z], 'gold', 8, 2, 2); api.coin(); } }
    for (const c of L.stars) if (!c.got) { const t = CHARMS[c.k]; items.push({ mesh: shape('star'), m: M4.trs([c.x, c.y + Math.sin(now * 2.4) * .12, c.z], now * 1.8, [.95, .95, .95]), tint: [...hex(t.c), .8] }); if (close(c, 1.1)) { c.got = true; burst([c.x, c.y, c.z], 'spark', 18, 3, 2.5); api.star(c.k); } }
    for (const c of L.cards) if (!c.done) {
      if (c.f === undefined) { if (Math.abs(c.z - P.z) < 50) items.push({ mesh: shape('back'), m: M4.trs([c.x, c.y + .28 + Math.sin(now * 2 + c.x) * .08, c.z], Math.sin(now * .9 + c.z) * .5, [.58, .58, .58]) }); if (Math.random() < dt * 3) burst([c.x, c.y + 1, c.z], 'gold', 1, 1.2, 1); if (P.on && close(c, 1.15) && live()) { c.f = 0; busy = 9; api.sound('flip'); P.yaw = Math.atan2(c.x - P.x, c.z - P.z); if (eyes) Eyes.face = P.yaw; } }
      else { c.f += dt; const f = Math.min(1, c.f / .7), s = .58 * (1 - Math.max(0, f - .6) * 2.45);
        if (f < 1) items.push({ mesh: shape('back'), m: M4.trs([c.x, c.y + .28 + Math.sin(f * 3.14) * .8, c.z], f * 12, [s, s, s]) });
        else { if (!c.actor) { c.actor = actor(c.sp, [c.x, c.y, c.z], Math.atan2(P.x - c.x, P.z - c.z), .8); burst([c.x, c.y + .9, c.z], SPECIES[c.sp].type, 26, 3.4, 3); api.sound('caught'); api.note(`It’s a wild ${SPECIES[c.sp].name}!`); } c.actor.k = Math.min(1, (c.f - .7) / .3 + .01); c.actor.off[1] = Math.abs(Math.sin((c.f - .7) * 7)) * .35; items.push(actorItem(c.actor)); if (c.f > 1.9 && !c.sent) { c.sent = true; api.meet(c); } } }
    }
    if (P.on && close({ ...G, y: G.y + .5 }, 1.05) && live()) { busy = 9; api.sound('win'); burst([G.x, G.y + 1.5, G.z], 'gold', 40, 4.5, 4.5); api.goal(); }
  }

  return {
    // the old level stays on screen until enter() swaps the new one in
    make(i, spawns) { soon = WildPlan.make(Math.floor(Math.random() * 1e9), AREAS[i].id); soon.area = i; soon.cards.forEach((c, k) => Object.assign(c, spawns[k])); return soon; },
    watch(node, i, seed, lead, where) {
      const none = () => {}; free(); L = WildPlan.make(seed, AREAS[i].id); L.area = i; soon = null; area = AREAS[i]; el = node; ghost = where; heard = ''; keys.clear(); stick = null; hop = false; cam = null; busy = 0; squash = 0; draw3D(area.id);
      api = { free: () => false, sound: none, note: none, stick: none, coin: none, star: none, meet: none, goal: none }; const P = L.me; L.goal.y = L.path.at(-1).y; P.v = 0; hero = actor(lead, [P.x, P.y, P.z], P.yaw, .74);
      Stage.world(el, { step, cut: CUT, light: LIGHT[area.id], sky: area.sky.map(hex), fogCol: hex(area.sky[1]), place: none });
    },
    enter(node, level, hooks) {
      ghost = null; el = node; api = hooks; if (L !== level) free(); L = level; soon = null; area = AREAS[L.area]; keys.clear(); stick = null; hop = false; cam = null; busy = 0; squash = 0; if (!L.far) draw3D(area.id);
      const P = L.me; L.goal.y = L.path.at(-1).y; P.v = 0; hero = actor(api.lead(), [P.x, P.y, P.z], P.yaw, .74); Eyes.reset(); pointers();
      Stage.world(el, { step, cut: CUT, light: LIGHT[area.id], sky: area.sky.map(hex), fogCol: hex(area.sky[1]), place: () => {} });
    },
    jump: () => { if (live()) hop = true; }, leave: () => { free(); L = soon = null; }, get level() { return soon || L; },
  };
})() : null;
