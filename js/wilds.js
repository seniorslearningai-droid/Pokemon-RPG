// "Explore the wild": a 3D platformer level of floating islands. Run, jump and turn over the cards you find.

// --- the level and its physics (no drawing, so tests/wilds.js can run it) ---------------------
const WildPlan = (() => {
  const RUN = 6.4, FALL = 24, JUMP = 9.6, AIR = 8.6, BOUNCE = 15.2;

  function layout(seed) {
    let sd = seed % 2147483646 + 1; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
    const plats = [], cards = [], coins = [], stars = [], path = [];
    const add = (from, a, gap, dy, r, kind) => { const d = from.r + gap + r, p = { x: from.x + Math.sin(a) * d, y: from.y + dy, z: from.z - Math.cos(a) * d, r, kind, amp: kind === 'move' ? 1.5 : 0, ph: rnd() * 6, dx: 0 }; plats.push(p); return p; };
    const start = { x: 0, y: 0, z: 0, r: 3.6, kind: 'isle', amp: 0, ph: 0, dx: 0 }; plats.push(start); path.push(start);
    let cur = start, turn = rnd() < .5 ? 1 : -1, side = 0;
    for (let n = 1; n <= 14; n++) {
      const up = cur.kind === 'bounce', big = n === 4 || n === 9, kind = big || up || n === 14 ? 'isle' : n === 6 || n === 11 ? 'bounce' : n % 4 === 3 ? 'move' : 'isle';
      const a = (side ? -side : turn) * (.15 + rnd() * .5); turn = -turn; side = 0;
      const next = add(cur, a, up ? 1.8 : kind === 'move' ? 1.5 : 1.5 + rnd() * 1.1, up ? 3.6 : kind === 'bounce' ? -.2 : -.5 + rnd() * 1.5, n === 14 ? 3.4 : big ? 3 : kind === 'bounce' ? 1.15 : kind === 'move' ? 1.4 : 1.7 + rnd() * 1.1, kind);
      path.push(next); coins.push({ x: (cur.x + next.x) / 2, y: Math.max(cur.y, next.y) + 1.5, z: (cur.z + next.z) / 2 });
      if (kind === 'isle' && n < 14) for (let k = 0; k < 2; k++) { const t = rnd() * 6.28; coins.push({ x: next.x + Math.cos(t) * next.r * .55, y: next.y + .8, z: next.z + Math.sin(t) * next.r * .55 }); }
      if (big) { // a side trip for the curious: better finds, trickier jumps
        side = rnd() < .5 ? 1 : -1; cards.push({ x: next.x, y: next.y, z: next.z - .9, main: true });
        const p1 = add(next, side * (1.35 + rnd() * .3), 1.9, .9, 1.25, 'isle'), p2 = add(p1, side * (1.3 + rnd() * .5), 2.2, .9, 2.3, 'isle'); p1.side = p2.side = true;
        cards.push({ x: p2.x, y: p2.y, z: p2.z }); stars.push({ x: p2.x + side * 1.3, y: p2.y + .9, z: p2.z + .6, k: rnd() < .3 ? 'comet' : 'bright' }); coins.push({ x: p1.x, y: p1.y + .8, z: p1.z });
      }
      cur = next;
    }
    return { plats, path, cards, coins, stars, goal: { x: cur.x, y: cur.y, z: cur.z - 1.4 } };
  }
  const clear = L => L.plats.every((p, i) => L.plats.every((q, j) => j <= i || Math.hypot(p.x - q.x, p.z - q.z) > p.r + q.r + p.amp + q.amp * (p.amp ? 1 : 0) - (p.amp || q.amp ? 1.4 : 0) + .9 || (Math.abs(p.y - q.y) > 5)));
  function make(seed) { for (let k = 0; k < 400; k++) { const L = layout(seed + k * 7919); if (clear(L)) return { ...L, t: 0, me: spawn(L.plats[0]) }; } return { ...layout(seed), t: 0, me: spawn({ x: 0, y: 0, z: 0 }) }; }
  const spawn = p => ({ x: p.x, y: p.y, z: p.z + (p.r ? p.r * .3 : 0), vy: 0, on: null, safe: p, yaw: Math.PI, jumps: 2, late: 0, want: 0 });

  // One tick. Returns what happened: 'jump', 'land', 'bounce', 'fall' or nothing.
  function move(L, wx, wz, jump, dt) {
    const P = L.me; let ev = ''; L.t += dt;
    for (const p of L.plats) if (p.amp) { const x = Math.sin(L.t * 1.05 + p.ph) * p.amp, d = x - p.dx; p.dx = x; if (P.on === p) P.x += d; }
    if (jump) P.want = .13; else P.want = Math.max(0, P.want - dt); P.late = P.on ? .12 : Math.max(0, P.late - dt);
    if (P.want && (P.late || P.jumps > 0)) { const ground = P.late > 0; P.vy = ground ? JUMP : AIR; P.jumps = ground ? 1 : P.jumps - 1; P.on = null; P.late = 0; P.want = 0; ev = 'jump'; }
    P.x += wx * RUN * dt; P.z += wz * RUN * dt; const was = P.y; if (!P.on) { P.vy = Math.max(-22, P.vy - FALL * dt); P.y += P.vy * dt; }
    let on = null;
    for (const p of L.plats) {
      const dx = P.x - p.x - p.dx, dz = P.z - p.z, d = Math.hypot(dx, dz);
      if (d < p.r + .12 && P.vy <= 0 && P.y <= p.y + .02 && Math.max(was, P.y) >= p.y - .34) { on = p; P.y = p.y; }
      else if (d < p.r + .32 && P.y < p.y - .3 && P.y > p.y - 2 && d > .01) { P.x += dx / d * (p.r + .32 - d); P.z += dz / d * (p.r + .32 - d); }
    }
    if (on?.kind === 'bounce') { P.vy = BOUNCE; P.on = null; P.jumps = 1; P.late = 0; return 'bounce'; }
    if (on) { if (!P.on && P.vy < -3) ev ||= 'land'; P.on = on; P.vy = 0; P.jumps = 2; if (on.kind === 'isle') P.safe = on; } else if (P.on) { P.on = null; P.jumps = 1; }
    if (P.y < P.safe.y - 9) { Object.assign(P, spawn(P.safe), { yaw: P.yaw }); ev = 'fall'; }
    return ev;
  }
  return { make, move, layout };
})();

// --- drawing and controls ---------------------------------------------------------------------------
const Wilds = typeof World !== 'undefined' && World ? (() => {
  const { R, put, lawn, peak, LIGHT, D, BIOME, actor, actorItem, shape, burst, disc } = Stage.kit, { trot, ang } = World.kit, ID = M4.trs([0, 0, 0], 0, [1, 1, 1]), CUT = [0, 1, 0, 1.4];
  const ROCK = { meadow: '#7d6a52', cavern: '#6f5b4a', shore: '#a08c6a', works: '#6c6a6e', hollow: '#4d485c', summit: '#7d8796' };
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
      if (p.kind === 'isle') island(b, p, id, p === L.plats[0]);
      else if (p.kind === 'move') { b.mat = MAT.wood; for (let i = -3; i <= 3; i++) { const w = Math.sqrt(1.02 - (i / 3.6) ** 2) * p.r * 2; b.box([0, -.1, i * p.r / 3.5], [w, .2, p.r / 3.7], i % 2 ? '#a5835c' : '#94734e'); } b.cone([0, -.35, 0], [0, -.2, 0], p.r * .5, p.r * .7, '#6b513c', { n: 14 }); b.ball([0, -.42, 0], [.3, .2, .3], '#8fe3f0', { g: .8 }); }
      else { b.cone([0, -2.4, 0], [0, -.3, 0], .16, .42, '#e6dcc8', { n: 14 }); b.ball([0, -.34, 0], [p.r * 1.05, .36, p.r * 1.05], '#c8463a', { d: 3 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.ball([Math.cos(a) * p.r * .62, -.1, Math.sin(a) * p.r * .62], [.17, .07, .17], '#f6efe0'); } b.ball([0, .0, 0], [.22, .05, .22], '#f6efe0'); }
      p.mesh = R.mesh(b);
    }
    const g = new Builder(); g.mat = MAT.stone; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) g.boulder([s * (1.35 - (i > 3 ? .25 : 0)), .3 + i * .58, 0], [.36, .36, .36], '#8d8880', { d: 1 }); } g.boulder([0, 3.1, 0], [1.35, .3, .36], '#8d8880'); g.mat = MAT.skin; g.ball([0, 1.5, 0], [1, 1.35, .06], '#ffe9a8', { g: 1, f: .3 }); L.gate = R.mesh(g);
    const far = new Builder(), end = L.path.at(-1); far.seed = 31; const cx = end.x / 2, cz = end.z / 2, reach = Math.hypot(end.x, end.z) / 2; for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283, d = reach + 46 + far.rnd() * 16; peak(far, cx + Math.sin(a) * d, cz + Math.cos(a) * d, 13 + far.rnd() * 8, 14 + far.rnd() * 20, id === 'summit' ? '#7d8796' : id === 'meadow' || id === 'shore' ? '#6d8064' : ROCK[id], id === 'summit' || id === 'cavern'); } L.far = R.mesh(far);
    const sea = new Builder(); disc(sea, [0, 12, 24, 40, 60, 90, 130], 44, () => 0, (r, q) => q.rnd() < .25 ? '#36879c' : '#2c7a90', { m: MAT.water }); L.sea = R.mesh(sea); L.mid = [cx, cz];
  }
  function free() { if (!L?.far) return; for (const p of L.plats) { R.free(p.mesh); p.mesh = null; } for (const k of ['gate', 'far', 'sea']) R.free(L[k]); L.far = null; }

  const DIR = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  const live = () => el?.isConnected && L && api.free() && !busy;
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (!live() || e.ctrlKey || e.metaKey || e.altKey) return; if (DIR[k]) { keys.add(k); e.preventDefault(); } if (k === ' ') { e.preventDefault(); if (!e.repeat) hop = true; } });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { keys.clear(); stick = null; });
  function pointers() { // drag to run, tap to jump
    el.onpointerdown = e => { if (!live()) return; if (stick) { hop = true; return; } stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; el.setPointerCapture(e.pointerId); };
    el.onpointermove = e => { if (!stick || e.pointerId !== stick.id) return; const dx = e.clientX - stick.x, dy = e.clientY - stick.y, l = Math.hypot(dx, dy); if (l > 14) stick.on = true; const m = Math.max(1, l / 55); stick.dx = dx / 55 / m; stick.dy = dy / 55 / m; api.stick(stick.on && [stick.x, stick.y, dx / m, dy / m]); };
    el.onpointerup = e => { if (!stick || e.pointerId !== stick.id) return; if (!stick.on) hop = true; stick = null; api.stick(null); }; el.onpointercancel = () => { stick = null; api.stick(null); };
  }

  function step(dt, asp, items, C, marks, now) {
    const P = L.me; let wx = 0, wz = 0; if (busy) busy = Math.max(.001, busy - dt);
    if (live()) { for (const k of keys) { wx += DIR[k][0]; wz += DIR[k][1]; } if (stick?.on) { wx = stick.dx; wz = stick.dy; } const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; } } else { keys.clear(); hop = false; }
    // small fixed ticks keep jumps the same on every machine
    for (let left = dt; left > 0; left -= 1 / 60) { const ev = WildPlan.move(L, wx, wz, hop, Math.min(left, 1 / 60)); hop = false; if (ev === 'jump') { api.sound('flip'); squash = -.18; burst([P.x, P.y + .1, P.z], 'plain', 5, 1.6, .8); } if (ev === 'bounce') { api.sound('shake'); squash = -.3; burst([P.x, P.y + .1, P.z], 'gold', 12, 3, 2); } if (ev === 'land') { squash = .2; burst([P.x, P.y + .1, P.z], 'plain', 6, 2, .7); } if (ev === 'fall') { cam = null; api.sound('lose'); api.note('Careful! Back to the last island.'); } }
    const run = Math.hypot(wx, wz); if (run) { P.yaw += ang(P.yaw, Math.atan2(wx, wz)) * Math.min(1, dt * 13); P.walk = (P.walk || 0) + run * dt * 16; } P.v = Math.max(0, Math.min(1, (P.v || 0) + (run ? 8 : -8) * dt)); squash += (0 - squash) * Math.min(1, dt * 9);
    // camera
    const k = asp < 1 ? 1.4 : 1, floor = P.on ? P.y : Math.min(P.y, (P.safe.y + P.y) / 2 + 1); if (!cam) cam = [P.x, floor, P.z]; const q = Math.min(1, dt * 5.5); cam = [cam[0] + (P.x - cam[0]) * q, cam[1] + (floor - cam[1]) * Math.min(1, dt * 3.5), cam[2] + (P.z - cam[2]) * q];
    C.eye = [cam[0], cam[1] + 5.1 * k, cam[2] + 8.4 * k]; C.at = [cam[0], cam[1] + .9, cam[2] - 2.4]; C.fov = .92; C.R = 17; C.fog = [46, 135]; CUT[0] = P.x; CUT[1] = P.y + 1; CUT[2] = P.z;
    const sink = -13; items.push({ mesh: L.sea, m: M4.trs([L.mid[0], sink, L.mid[1]], 0, [1, 1, 1]), noShadow: true }, { mesh: L.far, m: M4.trs([0, sink, 0], 0, [1, 1, 1]), noShadow: true });
    for (const p of L.plats) if (p.z < P.z + 14 && Math.hypot(p.x - P.x, p.z - P.z) < 62) { const press = p.kind === 'bounce' && Math.hypot(p.x - P.x, p.z - P.z) < 1.5 && P.y - p.y < 1.2 && P.vy > 8 ? .82 : 1; items.push({ mesh: p.mesh, m: M4.trs([p.x + p.dx, p.y, p.z], 0, [1, press, 1]), noShadow: Math.hypot(p.x - P.x, p.z - P.z) > 20 }); }
    const G = L.goal; items.push({ mesh: L.gate, m: M4.trs([G.x, G.y, G.z], 0, [1, 1, 1]) });
    // a round shadow straight below shows where you will land
    let under = null; for (const p of L.plats) if (Math.hypot(P.x - p.x - p.dx, P.z - p.z) < p.r && p.y <= P.y + .1 && (!under || p.y > under.y)) under = p;
    if (under && P.y - under.y > .15) { const s = Math.max(.22, .46 - (P.y - under.y) * .05); items.push({ mesh: shape('orb'), m: M4.trs([P.x, under.y + .03, P.z], 0, [s, .02, s]), tint: [.05, .06, .1, 1], a: .45, noShadow: true }); }
    // you are your lead creature
    hero.pos = [P.x, P.y, P.z]; hero.yaw = P.yaw; if (P.on) trot(hero, P); else { hero.off[1] = 0; hero.turn = 0; hero.sq = 1; } hero.sq *= 1 - squash; items.push(actorItem(hero));
    const close = (o, r, h = 1.7) => Math.hypot(o.x - P.x, o.z - P.z) < r && Math.abs(o.y - P.y - .5) < h;
    for (const c of L.coins) if (!c.got) { if (Math.abs(c.z - P.z) < 45) items.push({ mesh: shape('coin'), m: M4.trs([c.x, c.y + Math.sin(now * 3 + c.x) * .07, c.z], now * 3 + c.z, [1, 1, 1]) }); if (close(c, .85, 1.4)) { c.got = true; burst([c.x, c.y, c.z], 'gold', 8, 2, 2); api.coin(); } }
    for (const c of L.stars) if (!c.got) { const t = CHARMS[c.k]; items.push({ mesh: shape('star'), m: M4.trs([c.x, c.y + Math.sin(now * 2.4) * .12, c.z], now * 1.8, [.95, .95, .95]), tint: [...hex(t.c), .8] }); if (close(c, 1.1)) { c.got = true; burst([c.x, c.y, c.z], 'spark', 18, 3, 2.5); api.star(c.k); } }
    for (const c of L.cards) if (!c.done) {
      if (c.f === undefined) { if (Math.abs(c.z - P.z) < 50) items.push({ mesh: shape('back'), m: M4.trs([c.x, c.y + .28 + Math.sin(now * 2 + c.x) * .08, c.z], Math.sin(now * .9 + c.z) * .5, [.58, .58, .58]) }); if (Math.random() < dt * 3) burst([c.x, c.y + 1, c.z], 'gold', 1, 1.2, 1); if (P.on && close(c, 1.15) && live()) { c.f = 0; busy = 9; api.sound('flip'); P.yaw = Math.atan2(c.x - P.x, c.z - P.z); } }
      else { c.f += dt; const f = Math.min(1, c.f / .7), s = .58 * (1 - Math.max(0, f - .6) * 2.45);
        if (f < 1) items.push({ mesh: shape('back'), m: M4.trs([c.x, c.y + .28 + Math.sin(f * 3.14) * .8, c.z], f * 12, [s, s, s]) });
        else { if (!c.actor) { c.actor = actor(c.sp, [c.x, c.y, c.z], Math.atan2(P.x - c.x, P.z - c.z), .8); burst([c.x, c.y + .9, c.z], SPECIES[c.sp].type, 26, 3.4, 3); api.sound('caught'); api.note(`It’s a wild ${SPECIES[c.sp].name}!`); } c.actor.k = Math.min(1, (c.f - .7) / .3 + .01); c.actor.off[1] = Math.abs(Math.sin((c.f - .7) * 7)) * .35; items.push(actorItem(c.actor)); if (c.f > 1.9 && !c.sent) { c.sent = true; api.meet(c); } } }
    }
    if (P.on && close({ ...G, y: G.y + .5 }, 1.05) && live()) { busy = 9; api.sound('win'); burst([G.x, G.y + 1.5, G.z], 'gold', 40, 4.5, 4.5); api.goal(); }
  }

  return {
    // the old level stays on screen until enter() swaps the new one in
    make(i, spawns) { soon = WildPlan.make(Math.floor(Math.random() * 1e9)); soon.area = i; soon.cards.forEach((c, k) => Object.assign(c, spawns[k])); return soon; },
    enter(node, level, hooks) {
      el = node; api = hooks; if (L !== level) free(); L = level; soon = null; area = AREAS[L.area]; keys.clear(); stick = null; hop = false; cam = null; busy = 0; squash = 0; if (!L.far) draw3D(area.id);
      const P = L.me; L.goal.y = L.path.at(-1).y; P.v = 0; hero = actor(api.lead(), [P.x, P.y, P.z], P.yaw, .74); pointers();
      Stage.world(el, { step, cut: CUT, light: LIGHT[area.id], sky: area.sky.map(hex), fogCol: hex(area.sky[1]), place: () => {} });
    },
    jump: () => { if (live()) hop = true; }, leave: () => { free(); L = soon = null; }, get level() { return soon || L; },
  };
})() : null;
