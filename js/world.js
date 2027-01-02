// The walkable 3D world: thirteen island areas, a gym hall in each (two on Eclipse Isle), townsfolk, tall grass and giant wild bosses.

const GIANTS = { // one roaming boss per area, beaten once for a big reward
  meadow: { sp: 'grandoze', lvl: 9, name: 'Old Grandoze' }, cavern: { sp: 'cairnhound', lvl: 16, name: 'Cairnhound the Hill' }, shore: { sp: 'leviajel', lvl: 22, name: 'Leviajel of the Deep' },
  works: { sp: 'cauldroar', lvl: 28, name: 'Cauldroar the Furnace' }, hollow: { sp: 'gloombrella', lvl: 35, name: 'Gloombrella the Night' },
  reef: { sp: 'oraclam', lvl: 43, name: 'Oraclam the Ancient' }, caldera: { sp: 'toadstove', lvl: 47, name: 'Toadstove the Hearth' }, starfall: { sp: 'galactiger', lvl: 50, name: 'Galactiger of the Void' },
  jungle: { sp: 'tricerabloom', lvl: 60, name: 'Tricerabloom the Garden' }, fossil: { sp: 'tyrannolith', lvl: 80, name: 'Tyrannolith the Dinosaur King', gift: 50, size: 2.15 }, eclipse: { sp: 'solion', lvl: 78, name: 'Solion the Endless Noon' }, festival: { sp: 'breadnought', lvl: 80, name: 'Breadnought the Great Feast' }, // gift: beat it and one of this level joins you
};

const World = (() => {
  if (!Stage.ok) return null;
  const { casts, air, seaDisc, R, put, lawn, LIGHT, D, BIOME, actor, actorItem, shape, burst, disc } = Stage.kit, ID = M4.trs([0, 0, 0], 0, [1, 1, 1]);
  const LOOK = {
    meadow: { path: '#b39b72', wall: '#e6d8ba', roof: '#a8452f', tall: ['#4a6a2c', '#86a24a'] }, cavern: { path: '#b09676', wall: '#b59a7d', roof: '#6a4c3a', tall: ['#5f6c3c', '#97a05c'] },
    shore: { path: '#b99c70', wall: '#ece5d6', roof: '#2f6f94', tall: ['#5d7a44', '#a0ad66'] }, works: { path: '#b3b7c6', wall: '#8f94a8', roof: '#e0a42c', tall: ['#5c6a3c', '#969a5c'] },
    hollow: { path: '#9488b8', wall: '#6d5f8e', roof: '#33264f', tall: ['#33504f', '#6d9a90'] }, summit: { path: '#a9afba', wall: '#eceef3', roof: '#a47c2c', tall: ['#58766a', '#b9cdc4'] },
    reef: { path: '#e6dcbc', wall: '#e9d9cf', roof: '#1f8f98', tall: ['#1f6b55', '#63c08f'] }, caldera: { path: '#7a625a', wall: '#6a5856', roof: '#b8401c', tall: ['#7a3a22', '#e08a3c'], edge: '#3a2a2c' }, starfall: { path: '#c9c2ec', wall: '#d4cfee', roof: '#5a48b0', tall: ['#3f5aa0', '#9fd0f0'], edge: '#b8b0e4' },
    jungle: { path: '#a08a5c', wall: '#d9cfa4', roof: '#3f8a4a', tall: ['#2a5a2c', '#6fae48'] }, fossil: { path: '#e0bd8c', wall: '#e8d5b0', roof: '#b8692c', tall: ['#7a6a30', '#c2b25a'], edge: '#a9794b' },
    eclipse: { path: '#d8c9a0', wall: '#f0e2bc', roof: '#d99a24', tall: ['#8f8434', '#e0cb66'], edge: '#cbb8c8' }, eclipse2: { path: '#8a90b8', wall: '#c9cfe8', roof: '#4a4a9a', tall: ['#3b4a86', '#8296dc'] },
    festival: { path: '#d9b98a', wall: '#f6e3c6', roof: '#b83a5c', tall: ['#7a7c2c', '#d6b84e'], edge: '#dcc48e' },
  };
  const box = (b, p, s, c, o) => b.box(p, s, c, o);

  // --- people ---------------------------------------------------------------------
  const folk = {};
  function person(key, { coat, trim, hair, skin = '#e8b88f', hat, cape }) {
    if (folk[key]) return folk[key];
    const b = new Builder();
    b.cone([0, .42, 0], [0, 1.18, 0], .4, .2, coat, { n: 10 }); b.cone([0, .42, 0], [0, .5, 0], .41, .4, trim, { n: 10 }); b.ball([0, 1.2, 0], [.22, .09, .2], trim, { d: 1 });
    for (const s of [-1, 1]) { b.tube([[s * .2, 1.08, 0], [s * .38, .82, .06], [s * .37, .62, .16]], [.09, .075], coat, { n: 6, k: 2 }); b.ball([s * .37, .57, .18], [.08, .08, .08], skin, { d: 1 }); }
    b.ball([0, 1.52, 0], [.3, .3, .28], skin); for (const s of [-1, 1]) { b.ball([s * .11, 1.53, .26], [.04, .055, .03], INK, { d: 1 }); b.ball([s * .17, 1.45, .235], [.045, .03, .02], '#ee9c86', { d: 0 }); }
    b.tube([[-.06, 1.42, .265], [0, 1.4, .28], [.06, 1.42, .265]], .014, INK, { n: 4, k: 2 }); b.ball([0, 1.6, -.06], [.32, .29, .28], hair, { d: 1 });
    if (hat === 'brim') { b.cone([0, 1.7, 0], [0, 1.74, 0], .52, .48, trim, { n: 12 }); b.cone([0, 1.72, 0], [0, 2, 0], .3, .2, trim, { n: 10 }); }
    if (hat === 'cap') { b.ball([0, 1.68, 0], [.33, .2, .31], trim, { d: 1 }); b.box([0, 1.66, .34], [.36, .05, .26], trim); }
    if (hat === 'hood') { b.ball([0, 1.56, -.1], [.37, .38, .3], coat, { d: 1 }); b.cone([0, 1.8, -.12], [0, 2.12, -.34], .2, 0, coat, { n: 7 }); }
    if (hat === 'bun') b.ball([0, 1.92, -.1], [.15, .15, .15], hair, { d: 1 }); if (hat === 'helm') { b.ball([0, 1.68, 0], [.36, .25, .34], '#e8b92e', { d: 1 }); b.ball([0, 1.74, .3], [.08, .08, .06], '#fff6c0', { g: 1, d: 1 }); }
    if (hat === 'crown') for (let i = 0; i < 6; i++) { const a = i * 1.047; b.cone([Math.cos(a) * .22, 1.78, Math.sin(a) * .22], [Math.cos(a) * .27, 2.04, Math.sin(a) * .27], .09, 0, '#efc14a', { n: 4 }); }
    if (cape) b.slab([0, .78, -.26], [[-.2, .42], [.2, .42], [.46, -.5], [0, -.42], [-.46, -.5]], .05, cape, { f: .5, b: .03, r: [8, 0, 0] });
    const g = new Builder(); g.cone([0, 0, 0], [0, -.36, 0], .1, .085, '#3f3a55', { n: 7 }); g.ball([.05, -.39, 0], [.15, .07, .1], '#4a3428', { d: 1 });
    return folk[key] = { body: R.mesh(b), leg: R.mesh(g) };
  }
  const SKIN = ['#f0c8a4', '#c98f62', '#8d5a3c', '#e2ae82'], HAIR = ['#3b2a26', '#8a4b2a', '#d9a84e', '#4a4452', '#b8553a'], HATS = ['brim', 'cap', 'bun', 'hood'];
  const LEADERS = { festival: { coat: '#b83a5c', trim: '#ffd35c', hair: '#3b2a26', skin: SKIN[2], hat: 'crown', cape: '#e0a42c' }, eclipse: { coat: '#f0b02e', trim: '#fff3d0', hair: '#c9542a', skin: SKIN[1], hat: 'crown', cape: '#d9612a' }, eclipse2: { coat: '#3a3f8a', trim: '#dfe6ff', hair: '#dfe3f2', skin: SKIN[2], hat: 'crown', cape: '#22265e' }, jungle: { coat: '#3f8a4a', trim: '#ffd35c', hair: '#5a2f22', skin: SKIN[2], hat: 'bun', cape: '#2c5f3a' }, fossil: { coat: '#b98a54', trim: '#6b4a30', hair: '#e8e2d4', skin: SKIN[0], hat: 'brim', cape: '#8a4a2a' }, reef: { coat: '#1f8f98', trim: '#ffd9c2', hair: '#e8697a', skin: SKIN[1], hat: 'bun', cape: '#17606e' }, caldera: { coat: '#5a3a34', trim: '#ff8a2c', hair: '#2b2426', skin: SKIN[2], hat: 'helm', cape: '#b8401c' }, starfall: { coat: '#2e2766', trim: '#ffe9a0', hair: '#dfe6ff', skin: SKIN[3], hat: 'crown', cape: '#5a48b0' }, meadow: { coat: '#5c8f4a', trim: '#f0d58a', hair: '#8a4b2a', hat: 'brim', cape: '#8ac0c4' }, cavern: { coat: '#7a5b44', trim: '#e0a24c', hair: '#3b2a26', skin: SKIN[2], hat: 'helm' }, shore: { coat: '#2f6fa0', trim: '#ffffff', hair: '#d9a84e', skin: SKIN[1], hat: 'cap', cape: '#1d4a75' }, works: { coat: '#40455f', trim: '#e8b92e', hair: '#d8d2e0', hat: 'bun', cape: '#e0a42c' }, hollow: { coat: '#4a3278', trim: '#dd6f9c', hair: '#ece4f4', skin: SKIN[3], hat: 'hood', cape: '#33264f' }, summit: { coat: '#f4f0fa', trim: '#efc14a', hair: '#3b2a26', skin: SKIN[2], hat: 'crown', cape: '#c23b32' } };
  const trainerLook = (a, n) => { const i = AREAS.indexOf(a) * 3 + n; return person('t' + i, { coat: ['#c65a48', '#3f7f8f', '#8a62a8', '#cf8d35', '#4f7f56', '#9c4a68'][i % 6], trim: ['#f3e6c4', '#efc14a', '#e8ddf4'][i % 3], hair: HAIR[i % 5], skin: SKIN[i % 4], hat: HATS[(i * 3 + 1) % 4] }); };

  // --- building an area ---------------------------------------------------------------
  const edge = (x, z) => (x / 27) ** 4 + (z / 31) ** 4, zones = {};
  const seg = (x, z, [a, b, c, d]) => { const vx = c - a, vz = d - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))); return Math.hypot(x - a - vx * t, z - b - vz * t); };
  function chunker(cell = 11) { const m = new Map(); return { at(x, z) { const i = Math.floor(x / cell), j = Math.floor(z / cell), k = i + ',' + j; if (!m.has(k)) { const b = new Builder(); b.seed = 77 + i * 13 + j * 131 + 5000; m.set(k, { b, x: (i + .5) * cell, z: (j + .5) * cell }); } return m.get(k).b; }, done: () => [...m.values()].map(c => ({ mesh: R.mesh(c.b), x: c.x, z: c.z })) }; }
  function gym(b, a) { // front door faces +z
    const L = LOOK[a.id], B = BIOME[a.id], ac = L.roof; b.mat = MAT.wall;
    box(b, [0, .15, -.2], [11.4, .3, 7.4], '#8b8796'); box(b, [0, 2.1, -.5], [10, 3.8, 6], L.wall); box(b, [0, .7, -.5], [10.15, .9, 6.15], ac); for (const x of [-4.9, -2, 2, 4.9]) box(b, [x, 2.1, 2.55], [.45, 3.9, .45], '#fffaf0');
    b.slab([0, 5.15, -.5], [[-6, -1.15], [6, -1.15], [0, 2]], 7.2, ac, { m: MAT.roof }); b.slab([0, 5.05, 3.15], [[-4.4, -.8], [4.4, -.8], [0, 1.4]], .1, '#fffaf0');
    box(b, [0, 1.45, 2.55], [2.5, 2.5, .2], '#fffaf0'); box(b, [0, 1.35, 2.62], [2, 2.25, .2], '#2a2433'); box(b, [0, 1.35, 2.7], [.06, 2.2, .12], '#efc14a'); box(b, [0, .17, 3.9], [3, .25, 1.4], '#a5a1b0');
    b.cone([0, 5.1, 3.2], [0, 6, 3.3], .62, 0, '#efc14a', { n: 4, g: .3 }); b.cone([0, 5.1, 3.2], [0, 4.2, 3.3], .62, 0, '#c9922a', { n: 4, g: .2 });
    for (const x of [-3.5, 3.5]) { b.slab([x, 2.5, 2.68], [[-.55, .9], [.55, .9], [.55, -.7], [0, -1.1], [-.55, -.7]], .06, ac, { f: .15 }); b.ball([x, 2.65, 2.74], [.24, .24, .06], '#efc14a', { d: 1 }); }
    for (const x of [-5.6, 5.6]) { b.cone([x, 0, 3], [x, 1.1, 3], .3, .24, '#8b8796', { n: 14, m: MAT.stone }); b.cone([x, 1.1, 3], [x, 1.7, 3], .26, 0, B.g[1] === '#f6f9fc' ? '#9be3ff' : '#ff9a3d', { n: 6, g: 1, f: .5 }); }
    b.mat = MAT.skin;
  }
  function build(i) {
    const a = AREAS[i], B = BIOME[a.id], L = LOOK[a.id], s = i % 2 ? -1 : 1, C = chunker(), low = chunker() /* ground and grass: cast no shadows */, solid = [], ents = [];
    let sd = 4242 + i * 991; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const two = a.second, yard = two ? 17.5 : 7.5, sideOf = x => two && x < 0 ? BIOME[two.id] : B, doors = two ? [9.5, -9.5] : [0]; // with two gyms, one half of the island is night
    const paths = two ? [[0, 28, 0, -6], ...(i < LAST ? [[0, -2, s * 26, -2]] : []), [0, -6, 9.5, -14], [0, -6, -9.5, -14], [0, 4, 7, 4], [0, -2, 15, -2], [0, 7, 11, 7]] : [[0, 28, 0, -14], ...(i < LAST ? [[0, -2, s * 26, -2]] : []), [0, 4, -s * 7, 4], [0, -8, -s * 17, -10], ...(a.id === 'festival' ? [[0, 4, 11, 3]] : [])], patches = two ? [[-12, 15, 5], [13, 16.5, 4.6], [-17.5, 3.6, 3.4]] : [[s * 12, 15, 5], [-s * 13, 15, 5.2], [s * 14, -13, 4.6], [-s * 16, 1.5, 4.2]], den = two ? [18, -3] : [-s * 17.5, -13];
    const onPath = (x, z) => Math.min(...paths.map(p => seg(x, z, p))), height = (x, z) => { const q = edge(x, z); return q < .82 ? 0 : Math.max(-2.4, -(q - .82) * 4.5); };
    // ground colours blend into each other with wandering edges
    const wob = (x, z) => Math.sin(x * 1.3 + z * .7) * .22 + Math.sin(z * 1.9 - x * .8) * .2 + Math.sin(x * 3.1 + z * 2.3) * .12, C3 = { path: hex(L.path), wild: hex(L.tall[0]), g0: hex(B.g[0]), g1: hex(B.g[1]), sand: hex(L.edge || (a.id === 'summit' ? '#c3cedd' : '#d8c596')) }, step01 = (e0, e1, q) => { const t = Math.max(0, Math.min(1, (q - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    const bare = (x, z) => { const w = wob(x, z); return Math.max(1 - step01(1.25, 2, onPath(x, z) + w), 1 - step01(4.2, 5, Math.hypot(x, z - 3) + w), 1 - step01(3.4, 4.4, Math.hypot(x - den[0], z - den[1]) + w)); };
    const tint = (x, z) => { const w = wob(x, z); const k = .5 + .5 * Math.sin(x * .33 + z * .21 + w * 3); let c = V.mix(C3.g0, C3.g1, k); if (two) c = V.mix(c, V.mix(...BIOME[two.id].g.map(hex), k), step01(-1.5, 1.5, w * 2 - x)); for (const p of patches) c = V.mix(c, two && p[0] < 0 ? hex(LOOK[two.id].tall[0]) : C3.wild, .75 * (1 - step01(p[2] - .7, p[2] + .5, Math.hypot(x - p[0], z - p[1]) + w))); c = V.mix(c, C3.path, bare(x, z)); return V.mix(c, C3.sand, step01(.76, .9, edge(x, z) + w * .08)); };
    const memo = new Map(), G = .75, vert = (i, j) => { const k = i * 1000 + j; let q = memo.get(k); if (!q) { const x = i * G, z = j * G; memo.set(k, q = { p: [x, height(x, z), z], c: tint(x, z) }); } return q; };
    for (let i = -48; i < 48; i++) for (let j = -54; j < 54; j++) {
      const cx = (i + .5) * G, cz = (j + .5) * G; if (edge(cx, cz) > 2.2) continue; const b = low.at(cx, cz), p = vert(i, j), q = vert(i + 1, j), s2 = vert(i, j + 1), t = vert(i + 1, j + 1), under = [cx, -99, cz], o = { m: MAT.ground };
      b.tri(p.p, q.p, s2.p, [p.c, q.c, s2.c], o, under); b.tri(q.p, t.p, s2.p, [q.c, t.c, s2.c], o, under);
    }
    for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) { const X = i * 11, Z = j * 11; lawn(low.at(X + 5, Z + 5), two && i < 0 ? two.id : a.id, 260, q => { const x = X + q.rnd() * 10.7, z = Z + q.rnd() * 10.7; return edge(x, z) > .8 || bare(x, z) > .3 ? null : [x, height(x, z), z]; }); }
    patches.forEach(([px, pz, r]) => { for (let n = 0; n < r * r * 5; n++) { const t = rnd() * 6.283, q = Math.sqrt(rnd()) * r, x = px + Math.cos(t) * q, z = pz + Math.sin(t) * q; if (edge(x, z) > .8 || onPath(x, z) < 1.5) continue; put(low.at(x, z), x, 0, z, 1.25 + rnd() * .5, t, b => { const T = two && px < 0 ? LOOK[two.id].tall : L.tall, c1 = hex(T[0]), c2 = hex(T[1]); for (let k = 0; k < 9; k++) { const A = k * 2.4, q = .05 + k * .025; b.blade([Math.cos(A) * q, 0, Math.sin(A) * q], A, .42 + b.rnd() * .3, .034, .12 + b.rnd() * .16, c1, c2, .55); } }); } });
    const free = (x, z, m) => edge(x, z) < .8 && onPath(x, z) > 1.7 + m && Math.hypot(x, z - 3) > 5 + m && !(Math.abs(x) < yard + m && z < -12) && Math.hypot(x - den[0], z - den[1]) > 5 + m && Math.hypot(x + s * 7, z - 4) > 3 + m && solid.every(o => Math.hypot(x - o.x, z - o.z) > o.r + m + .5);
    if (two) { // the sundial in the sun, and the lanterns hidden in the dark
      const dial = [12, 7]; solid.push({ x: dial[0], z: dial[1], r: 3.2 });
      put(C.at(...dial), dial[0], 0, dial[1], 1, 0, b => { b.cone([0, -.1, 0], [0, .06, 0], 1.9, 1.8, '#cfc3a4', { n: 32, m: MAT.stone }); b.cone([0, .06, 0], [0, .08, 0], 1.45, 1.45, '#f0e2bc', { n: 32, m: MAT.stone }); for (let k = 0; k < 12; k++) { const t = k * .5236; b.box([Math.sin(t) * 1.2, .1, Math.cos(t) * 1.2], [.12, .05, k % 3 ? .2 : .36], '#d99a24', { r: [0, k * 30, 0] }); } b.slab([0, .1, -.25], [[-.5, 0], [.5, 0], [-.5, .95]], .08, '#efc14a', { r: [0, 90, 0] }); });
      for (const [n, x, z] of [[0, -20, 9], [1, -3.6, 22.5], [2, -14, -7.5], [3, -7, 7], [4, -21.5, -11]]) {
        const h = .7 + n * .6; solid.push({ x, z, r: .5 }); ents.push({ kind: 'lantern', name: 'Moon lantern', verb: 'Light the lantern', n, h, x, z, r: .35, reach: 1.9, tall: h + .9 });
        put(C.at(x, z), x, 0, z, 1, 0, b => { b.cone([0, 0, 0], [0, .16, 0], .34, .26, '#7d86b4', { n: 10, m: MAT.stone }); b.cone([0, .16, 0], [0, h, 0], .08, .07, '#3f4478', { n: 8, m: MAT.metal }); b.cone([0, h, 0], [0, h + .06, 0], .24, .24, '#3f4478', { n: 6, m: MAT.metal }); for (let k = 0; k < 6; k++) b.box([Math.sin(k * 1.047) * .2, h + .26, Math.cos(k * 1.047) * .2], [.03, .4, .03], '#3f4478', { m: MAT.metal }); b.cone([0, h + .46, 0], [0, h + .7, 0], .28, 0, '#5b62a8', { n: 6, m: MAT.metal }); });
      }
    }
    if (a.id === 'festival') { // the four Festival Drums, each its own size and colour
      const [x, z] = [14, 2.5]; for (const q of [-2.3, -.8, .8, 2.3]) solid.push({ x: x + q, z, r: .75 }); ents.push({ kind: 'drums', name: 'Festival Drums', verb: 'Play the drums', x, z: z + .6, reach: 3.3, tall: 2.6 });
      put(C.at(x, z), x, 0, z, 1, 0, b => {
        [['#d8433c', .74, 1.15], ['#2f7fc4', .62, .95], ['#e0a021', .52, .78], ['#3f9a54', .44, .62]].forEach(([c, r, h], k) => { const X = [-2.3, -.7, .7, 1.9][k]; b.cone([X, .05, 0], [X, h, 0], r * .8, r, c, { n: 22, m: MAT.wood }); for (const y of [.05, h - .08]) b.cone([X, y, 0], [X, y + .1, 0], r * (y > .1 ? 1.03 : .85), r * (y > .1 ? 1.03 : .85), '#efc14a', { n: 22 }); b.cone([X, h + .02, 0], [X, h + .06, 0], r * .97, r * .95, '#f9efd8', { n: 22 }); for (let j = 0; j < 10; j++) { const t = j * .6283, u = t + .31; b.tube([[X + Math.sin(t) * r * .84, .16, Math.cos(t) * r * .84], [X + Math.sin(u) * r * 1.01, h - .1, Math.cos(u) * r * 1.01]], .022, '#fff6e0', { n: 4, k: 1 }); } });
        for (const q of [-3.3, 3.1]) { b.cone([q, 0, -.9], [q, 3.1, -.9], .09, .07, '#8a5a34', { n: 8, m: MAT.wood }); b.ball([q, 3.2, -.9], [.15, .15, .15], '#efc14a', { d: 1, g: .3 }); } const at = k => [-3.3 + k * 6.4, 3 - Math.sin(k * 3.1416) * .6, -.9]; b.tube([0, .17, .33, .5, .67, .83, 1].map(at), .03, '#fff6e0', { n: 5 }); for (let j = 0; j < 9; j++) { const [X, Y, Z2] = at((j + .5) / 9); b.slab([X, Y, Z2], [[-.24, 0], [.24, 0], [0, -.6]], .03, ['#d8433c', '#efc14a', '#3f9a54', '#2f7fc4'][j % 4], { f: .4 }); }
      });
    }
    for (let n = 0, tries = 0; n < 62 && tries < 1500; tries++) { const x = (rnd() * 2 - 1) * 26, z = (rnd() * 2 - 1) * 30, k = 1.1 + rnd() * .55; if (!free(x, z, .7) || patches.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + .8) || (rnd() > .35 && edge(x, z) < .32)) continue; put(C.at(x, z), x, 0, z, k, rnd() * 6, D[sideOf(x).big[n % B.big.length]]); solid.push({ x, z, r: .55 * k }); n++; }
    for (let n = 0, tries = 0; n < 110 && tries < 900; tries++) { const x = (rnd() * 2 - 1) * 26, z = (rnd() * 2 - 1) * 30; if (!free(x, z, 0)) continue; put(C.at(x, z), x, 0, z, .8 + rnd() * .5, rnd() * 6, D[sideOf(x).small[n % B.small.length]]); n++; }
    gyms(a).forEach((g, k) => { const x = doors[k]; put(C.at(x, -19), x, 0, -19, 1, 0, b => gym(b, g)); solid.push({ box: [x - 5.9, x + 5.9, -23.5, -15.4] }); });
    if (two) solid.splice(solid.findIndex(o => o.r === 3.2), 1), ents.push({ kind: 'dial', name: 'Sundial', verb: 'Read the sundial', x: 12, z: 7, reach: 1.9 }); // you can stand on it
    // shop stall and noticeboard
    put(C.at(-s * 7, 3), -s * 7, 0, 2.6, 1, 0, b => { b.mat = MAT.wood; box(b, [0, .5, .3], [3, 1, .8], '#a8703f'); box(b, [0, 1.04, .3], [3.2, .1, 1], '#e9d8b4'); for (const x of [-1.45, 1.45]) box(b, [x, 1.3, -.9], [.14, 2.6, .14], '#7a5434'); for (let k = 0; k < 6; k++) box(b, [-1.4 + k * .56, 2.5, -.2], [.56, .1, 2.2], k % 2 ? '#efe8da' : '#b8442f', { r: [14, 0, 0], m: MAT.skin }); b.mat = MAT.skin; for (const [x, c] of [[-1, '#d9614c'], [-.4, '#7f98b5'], [.3, '#d9a521'], [.95, '#62b34a']]) b.ball([x, 1.25, .35], [.17, .17, .17], c, { d: 0 }); }); solid.push({ box: [-s * 7 - 1.7, -s * 7 + 1.7, 1.2, 3.5] });
    put(C.at(s * 3.4, 1), s * 3.4, 0, .6, 1, 0, b => { b.mat = MAT.wood; box(b, [-.7, .7, 0], [.12, 1.4, .12], '#7a5434'); box(b, [.7, .7, 0], [.12, 1.4, .12], '#7a5434'); box(b, [0, 1.25, 0], [1.8, 1, .12], '#a8703f'); for (const [x, y] of [[-.5, 1.35], [0, 1.2], [.5, 1.32]]) box(b, [x, y, .09], [.38, .5, .03], '#fffaf0', { r: [0, 0, x * 12], m: MAT.wall }); b.mat = MAT.skin; }); solid.push({ x: s * 3.4, z: .6, r: .8 });
    const gate = (x, z, ry) => put(C.at(x, z), x, 0, z, 1, ry, b => { b.mat = MAT.wood; for (const q of [-1.6, 1.6]) { b.cone([q, 0, 0], [q, 3, 0], .22, .17, '#8a5a34', { n: 7 }); b.ball([q, 3.1, 0], [.26, .26, .26], '#efc14a', { d: 0, g: .3 }); } box(b, [0, 2.8, 0], [3.9, .28, .24], '#a8703f'); for (let k = 0; k < 16; k++) box(b, [0, -.02 - k * .012, k * .5], [2.6, .12, .42], k % 2 ? '#a5835c' : '#94734e'); b.mat = MAT.skin; });
    if (i < LAST) gate(s * 24.6, -2, s * Math.PI / 2); if (i > 0) gate(0, 28.3, 0);
    // who and what you can meet
    let walkable; // every spot you can really walk to, found by spreading out from the start
    const reach = () => {
      if (walkable) return walkable; const all = Object.values(ents).filter(n => n.r).map(n => ({ x: n.x, z: n.z, r: n.r + .05 })).concat(solid), seen = new Map(), q = [[0, 32]];
      const open = (x, z) => edge(x, z) < .78 && all.every(o => o.box ? x < o.box[0] - .45 || x > o.box[1] + .45 || z < o.box[2] - .45 || z > o.box[3] + .45 : Math.hypot(x - o.x, z - o.z) > o.r + .4);
      while (q.length) { const [u, v] = q.pop(), k = u + ',' + v, x = u * .75, z = v * .75; if (seen.has(k) || !open(x, z)) continue; seen.set(k, [x, z]); q.push([u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]); }
      return walkable = [...seen.values()];
    };
    // the better the star, the further from the paths it hides; Wonder Stars sit behind trees and buildings
    const starSpot = (k, taken) => {
      const tier = CHARMS[k].star, fit = reach().filter(([x, z]) => {
        const p = onPath(x, z), e = edge(x, z); if (taken.some(o => Math.hypot(o.x - x, o.z - z) < 3.5) || ents.some(n => Math.hypot(n.x - x, n.z - z) < 3)) return false;
        if (tier === 1) return p > 1.2 && p < 4; if (tier === 2) return p > 4.5 && e < .5; if (tier === 3) return p > 6 && e > .35;
        return (z < -24.4 && Math.abs(x) < 5) || (p > 7 && e > .4 && solid.some(o => o.r > .5 && Math.abs(o.x - x) < .5 && o.z - z > .8 && o.z - z < 1.9));
      }); return fit[Math.floor(Math.random() * fit.length)] || [0, 20];
    };
    const [t1, t2] = a.trainers, spot = [[s * 5.5, 10.5], [-s * 6, -5]];
    [t1, t2].forEach((n, k) => { const [x, z] = spot[k]; ents.push({ kind: 'trainer', name: n, verb: `Talk to ${n}`, x, z, r: .5, folk: trainerLook(a, k), yaw: k ? .6 * s : -.6 * s, who: n }); });
    ents.push({ kind: 'shop', name: 'Shop', verb: 'Visit the shop', x: -s * 7, z: 1.7, reach: 3.4, folk: person('shop', { coat: '#fffaf0', trim: '#dd5438', hair: '#b8553a', hat: 'bun' }), yaw: 0 });
    ents.push({ kind: 'sign', name: 'Noticeboard', verb: 'Read the noticeboard', x: s * 3.4, z: .6, reach: 2.6 }); gyms(a).forEach((g, k) => ents.push({ kind: 'gym', g, k: k + 1, name: g.gym || `${a.name} Gym`, verb: `Enter the ${g.gym || 'gym'}`, x: doors[k], z: -14.2, reach: 2.6, tall: 3.2 }));
    if (i < LAST) ents.push({ kind: 'next', name: AREAS[i + 1].name, verb: `Cross to ${AREAS[i + 1].name}`, x: s * 24.4, z: -2, reach: 2.4, tall: 3.2 }); if (i > 0) ents.push({ kind: 'prev', name: AREAS[i - 1].name, verb: `Back to ${AREAS[i - 1].name}`, x: 0, z: 27.6, reach: 2, tall: 3.2 });
    ents.push({ kind: 'giant', x: den[0], z: den[1], reach: 4.2, r: 1.6 });
    const bar = new Builder(); if (i < LAST) put(bar, s * 24.6, 0, -2, 1, s * Math.PI / 2, b => { box(b, [0, .9, 0], [3, .24, .16], '#dd5438', { r: [0, 0, 14] }); box(b, [0, .9, .05], [3, .24, .16], '#fffaf0', { r: [0, 0, -14] }); });
    return { a, i, s, reach, starSpot, chunks: [...C.done(), ...low.done().map(c => ({ ...c, low: true }))], solid, ents, patches, bar: i < LAST && R.mesh(bar), ok: (x, z) => edge(x, z) < .8, start: [0, 24, Math.PI], east: [s * 21.5, -2, -s * Math.PI / 2], doors: doors.map(x => [x, -12.6, 0]), yard, sky: a.sky, sea: true };
  }
  function hall(i, k) { // inside the gym; k is 1, or 2 in the second gym
    const a = AREAS[i], h = gyms(a)[k - 1], L = LOOK[h.id], B = BIOME[h.id], C = chunker(40), b = C.at(1, 1), solid = [], back = -12;
    for (let x = -9; x < 9; x += 1.5) for (let z = -12; z < 12; z += 1.5) { const mid = Math.abs(x + .75) < 1.6; box(b, [x + .75, -.1, z + .75], [1.46, .2, 1.46], mid ? L.roof : (Math.round((x + z) / 1.5) % 2 ? L.wall : B.g[0]), { m: mid ? MAT.skin : MAT.wall }); } b.mat = MAT.wall;
    box(b, [0, 2.6, back - .3], [19, 5.6, .6], L.wall); for (const x of [-9.3, 9.3]) box(b, [x, 1.1, 0], [.6, 2.4, 24.6], L.wall); box(b, [0, 5.3, back - .2], [19, .4, .8], L.roof); box(b, [0, .5, back + .05], [18.4, 1, .1], L.roof);
    box(b, [0, .15, -8.6], [7, .3, 4.6], '#8b8796'); box(b, [0, .31, -8.6], [6.4, .04, 4], L.roof);
    b.cone([0, 3.2, back + .2], [0, 4.6, back + .2], .95, 0, '#efc14a', { n: 4, g: .4 }); b.cone([0, 3.2, back + .2], [0, 1.8, back + .2], .95, 0, '#c9922a', { n: 4, g: .3 });
    for (const x of [-7.6, 7.6]) for (const z of [-10, -5, 0, 5]) { b.cone([x, 0, z], [x, 3.4, z], .4, .32, '#efe8da', { n: 18 }); box(b, [x, .2, z], [1.1, .4, 1.1], '#8b8796'); b.cone([x, 3.4, z], [x, 4.1, z], .3, 0, '#ffb04a', { n: 6, g: 1, f: .5 }); solid.push({ x, z, r: .7 }); }
    for (const x of [-5.4, -2.8, 2.8, 5.4]) b.slab([x, 3, back + .1], [[-.7, 1.3], [.7, 1.3], [.7, -1], [0, -1.6], [-.7, -1]], .06, L.roof, { f: .1 });
    b.mat = MAT.skin; [[-5.6, -2.5], [5.6, -2.5], [-5.6, 3], [5.6, 3], [-5, -9.5], [5, -9.5]].forEach(([x, z], k) => { put(b, x, 0, z, 1, k, D[B.big[k % B.big.length]]); solid.push({ x, z, r: .7 }); });
    const g = h.trainers[2], ents = [
      { kind: 'guard', g: h, name: g, verb: `Talk to ${g}`, x: 2.3, z: 1.5, r: .5, folk: trainerLook(a, 1 + k), yaw: -.5, who: g }, { kind: 'boss', g: h, name: h.leader.name, verb: `Challenge ${h.leader.name}`, x: 0, z: -7.8, y: .33, r: .8, reach: 3.4, folk: person('L' + h.id, LEADERS[h.id]), size: 1.25, yaw: 0, tall: 2.9 },
      { kind: 'exit', name: 'Way out', verb: 'Leave the gym', x: 0, z: 10.6, reach: 1.9 }];
    return { a, i, inside: k, chunks: C.done().map(c => ({ ...c, x: 0, z: 0 })), solid, ents, patches: [], ok: (x, z) => Math.abs(x) < 8.6 && z > -9.4 && z < 11, start: [0, 8.6, Math.PI], sky: ['#2a2433', '#3a3148'] };
  }
  const zone = (i, inside) => zones[i + 'g'.repeat(inside)] ||= inside ? hall(i, +inside) : build(i); // inside: 0, or which gym

  const human = (items, f, x, y, z, yaw, walk, v, k = 1, tall = 1) => { const up = Math.abs(Math.sin(walk)) * .07 * v; items.push({ mesh: f.body, m: M4.trs([x, y + up, z], yaw, [k * (2 - tall), k * tall, k * (2 - tall)], Math.sin(walk) * .035 * v) }); for (const s of [-1, 1]) { const ox = Math.cos(yaw) * s * .15 * k, oz = -Math.sin(yaw) * s * .15 * k; items.push({ mesh: f.leg, m: M4.trs([x + ox, y + up + .46 * k, z + oz], yaw - Math.PI / 2, [k, k, k], Math.sin(walk + (s > 0 ? 3.14 : 0)) * .65 * v) }); } };

  // A creature's run: its feet step in turn and its body rocks along. One without legs hops instead.
  const trot = (a, P) => { const w = (P.walk || 0) * 1.1, s = Math.abs(Math.sin(w)); const r = a.run = a.mesh.legs === 4 ? P.run || 0 : 0; a.gait = w; a.stride = P.v * (1 + r * .35); a.off[1] = (s * (a.mesh.legs ? .07 : .2) * (1 - r) + (1 + Math.cos(w)) * .11 * r) * P.v; a.sq = 1 + (s - .5) * .08 * P.v; a.turn = Math.cos(w) * .07 * P.v * (1 - r); };
  const gallop = (P, on, dt) => { P.run = (P.run || 0) + ((on ? 1 : 0) - (P.run || 0)) * Math.min(1, dt * 9); }; // eases between walking and running

  // --- walking ---------------------------------------------------------------------------
  const SEA_RINGS = [0, 8, 16, 24, 27, 30, 33, 36, 40, 45, 50, 57, 64, 90], CUT = [0, 1, 0, 1.7]; let Z, P, F, cam, keys = new Set(), stick = null, goal = null, near = null, tags = [], api = {}, stuck = 0, tall = 0, next = 6, seas = {}, el;
  const paused = () => !api.free(), ang = (a, b) => { let d = (b - a) % 6.283; if (d > 3.1416) d -= 6.283; if (d < -3.1416) d += 6.283; return d; };
  function collide(x, z) {
    for (const o of Z.solid) {
      if (o.box) { const [a, b, c, d] = o.box, m = .4; if (x > a - m && x < b + m && z > c - m && z < d + m) { const e = [x - a + m, b + m - x, z - c + m, d + m - z], k = e.indexOf(Math.min(...e)); if (k === 0) x = a - m; if (k === 1) x = b + m; if (k === 2) z = c - m; if (k === 3) z = d + m; } }
      else { const dx = x - o.x, dz = z - o.z, q = Math.hypot(dx, dz), r = o.r + .35; if (q < r && q > .001) { x = o.x + dx / q * r; z = o.z + dz / q * r; } }
    }
    for (const n of Z.ents) if (n.r && !n.gone) { const dx = x - n.x, dz = z - n.z, q = Math.hypot(dx, dz), r = n.r + .4; if (q < r && q > .001) { x = n.x + dx / q * r; z = n.z + dz / q * r; } }
    return [x, z];
  }
  const DIR = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  const run = { on: false, k: 1.6 }; // hold Shift to run, or drag further on a phone
  function steer(s, e) { // a finger on the screen: a short drag is already full speed, a longer one (the answer is true) runs
    const dx = e.clientX - s.x, dy = e.clientY - s.y, l = Math.hypot(dx, dy), m = Math.max(30, l), k = Math.max(1, l / 55), fast = l > 62; if (l > 14) s.on = true;
    s.dx = dx / m; s.dy = dy / m; s.at = [s.x, s.y, dx / k, dy / k, fast]; return fast;
  }
  function wish(dt) {
    let x = 0, z = 0; for (const k of keys) { x += DIR[k][0]; z += DIR[k][1]; } if (stick?.on && !stick.look) { x = stick.dx; z = stick.dy; }
    const go = x || z; if (Eyes.on) [x, z] = Eyes.steer(x, z, dt);
    if (go) { goal = null; const l = Math.hypot(x, z); return l > 1 ? [x / l, z / l] : [x, z]; }
    if (goal) { const dx = goal[0] - P.x, dz = goal[1] - P.z, l = Math.hypot(dx, dz); if (l < .25) { goal = null; return [0, 0]; } if (Eyes.on) Eyes.toward(Math.atan2(dx, dz), dt); return [dx / l, dz / l]; }
    return [0, 0];
  }
  function pad(dt, wx, wz, sp) { // one small step
    if (wx || wz) {
      let nx = P.x + wx * sp * dt, nz = P.z + wz * sp * dt; [nx, nz] = collide(nx, nz); if (!Z.ok(nx, nz)) { if (Z.ok(nx, P.z)) nz = P.z; else if (Z.ok(P.x, nz)) nx = P.x; else { nx = P.x; nz = P.z; } }
      const mv = Math.hypot(nx - P.x, nz - P.z); if (goal) { stuck = mv < sp * dt * .25 ? stuck + dt : 0; if (stuck > .4) { goal = null; stuck = 0; } }
      P.x = nx; P.z = nz; P.yaw += ang(P.yaw, Math.atan2(wx, wz)) * Math.min(1, dt * 12); P.walk += mv * (run.on ? 2.1 : 2.6); P.v = Math.min(1, P.v + dt * 8); if (run.on && mv > sp * dt * .5 && Math.random() < dt * 14) burst([P.x, .1, P.z], 'plain', 1, .8, .7);
      if (Z.patches.some(p => Math.hypot(P.x - p[0], P.z - p[1]) < p[2])) { tall += mv; if (Math.random() < dt * 9) burst([P.x, .3, P.z], 'leaf', 2, 1.4, 1.6); if (tall > next) { tall = 0; next = 7 + Math.random() * 9; api.rustle(); } }
    } else P.v = Math.max(0, P.v - dt * 8);
  }
  // someone else's walk, when we are watching: P follows the spots their game sends, see watch.js
  let ghost = null;
  function shadow(dt) {
    const g = ghost(), mv = Math.hypot(g.x - P.x, g.z - P.z), jump = mv > 6; if (jump) cam = null; P.x = g.x; P.z = g.z; P.yaw += ang(P.yaw, g.yaw) * Math.min(1, dt * 12);
    P.v = Math.max(0, Math.min(1, P.v + (g.m ? 8 : -8) * dt)); if (g.m) P.walk += dt * (g.m > 1 ? 21.5 : 16.6); // the legs keep their own time, so late messages don't trip them up
    if (g.m > 1 && Math.random() < dt * 14) burst([P.x, .1, P.z], 'plain', 1, .8, .7); return g.m > 1;
  }
  function step(dt, asp, items, C, marks, now, real = dt) {
    const calmly = paused(), sp = 6.4 * (run.on ? run.k : 1); if (calmly) { keys.clear(); goal = null; }
    const eyes = Eyes.on && !ghost; if (eyes) Eyes.start(P); let wx = 0, wz = 0; if (!ghost) for (let left = dt; left > 0; left -= .034) { [wx, wz] = calmly ? [0, 0] : wish(Math.min(left, .034)); pad(Math.min(left, .034), wx, wz, sp); } if (eyes) P.yaw = Eyes.yaw; // small steps, so a slow phone walks as fast as a quick one
    gallop(P, ghost ? shadow(dt) : run.on && (wx || wz), dt); const pos = [P.x, near?.kind === 'boss' && Z.inside && P.z < -6.4 ? .33 : 0, P.z];
    // camera follows from above and behind
    const far = asp < 1 ? 1.45 : 1, to = Z.inside ? [P.x * .6, 7.2 * far, P.z + 8.8 * far] : P.z < -21.5 && Math.abs(P.x) < Z.yard + 1.5 ? [P.x, 15.5, P.z + 3.4] : [P.x, 7.4 * far, P.z + 9.6 * far]; if (!cam) cam = [...to, P.x, P.z]; const q = Math.min(1, dt * 5);
    cam = [cam[0] + (to[0] - cam[0]) * q, cam[1] + (to[1] - cam[1]) * q, cam[2] + (to[2] - cam[2]) * q, cam[3] + ((Z.inside ? P.x * .6 : P.x) - cam[3]) * q, cam[4] + (P.z - cam[4]) * q];
    C.eye = [cam[0], cam[1], cam[2]]; C.at = [cam[3], 1.1, cam[4] - 1.6]; C.fov = .82; C.R = C.lite ? 17 : 23; CUT[0] = P.x; CUT[2] = P.z; CUT[3] = eyes ? 0 : 1.7; C.fog = Z.inside ? [40, 80] : [26, 58]; if (eyes) Eyes.see(C, pos, asp, dt, -.08, 0); Z.view = { eye: C.eye, at: C.at, asp, fov: C.fov };
    const see = Z.inside ? 99 : eyes ? (C.lite ? 42 : 64) : C.lite ? 30 : 40; if (C.lite && !Z.inside) C.fog = [20, 36]; for (const c of Z.chunks) { const d = Math.hypot(c.x - P.x, c.z - P.z + (eyes ? 0 : 6)); if (d < see && (eyes ? d < 16 || (c.x - P.x) * Math.sin(P.yaw) + (c.z - P.z) * Math.cos(P.yaw) > -8 : c.z < P.z + 16)) items.push({ mesh: c.mesh, m: ID, noShadow: c.low || !(Z.inside || casts(C, c.x, c.z, 7)) }); }
    if (Z.sea) { air(Z.a.id, [P.x, .2, P.z], dt); items.push({ mesh: seas[Z.a.id], m: ID, noShadow: true }); } if (Z.bar && api.locked()) items.push({ mesh: Z.bar, m: ID });
    // you are your lead creature
    if (F) { F.pos = pos; F.yaw = P.yaw; trot(F, P); if (!eyes) items.push(actorItem(F)); }
    others(real, items, marks); // they keep moving while we are paused
    let best = null, bd = 99; Z.ents.forEach((n, k) => {
      const st = api.state(n); n.gone = st.gone; if (n.gone) return; const d = Math.hypot(n.x - P.x, n.z - P.z), h = n.tall || 2.3;
      if (n.folk) { const face = d < 5 ? Math.atan2(P.x - n.x, P.z - n.z) : n.yaw; n.now = (n.now ?? n.yaw) + ang(n.now ?? n.yaw, face) * Math.min(1, dt * 5); human(items, n.folk, n.x, n.y || 0, n.z, n.now, now * .1, 0, n.size || 1); }
      if (n.kind === 'lantern' && st.lit) for (const [r, al] of [[.17, 1], [.42 + Math.sin(now * 3 + n.n) * .03, .28]]) items.push({ mesh: shape('orb'), m: M4.trs([n.x, n.h + .27, n.z], 0, [r, r, r]), tint: [.86, .93, 1, 1], a: al, noShadow: true });
      if (n.kind === 'dial') { const t = performance.now(), gap = Math.min(1, (t - (n.seen || t)) / 1000); n.seen = t; n.still = d < 1.9 && !calmly && P.v < .05 ? (n.still || 0) + gap : 0; if (d < 1.9) api.dial(n.still); }
      if (n.kind === 'giant') { if (!n.actor || n.actor.sp !== st.sp) { n.actor = actor(st.sp, [n.x, 0, n.z], n.x > 0 ? -.5 : .5, st.size || 1.75); } n.name = st.name; n.verb = st.verb; if (d < (eyes ? 50 : 26)) items.push(actorItem(n.actor)); }
      if (st.mark && d < 24) { const y = (n.kind === 'giant' ? 5.4 : h + .75) + Math.sin(now * 3 + k) * .12; items.push({ mesh: shape('charm'), m: M4.trs([n.x, y, n.z], now * 1.5, [.6, .75, .6]), tint: [...hex(st.mark), .75], noShadow: true }); }
      if (d < (n.kind === 'giant' ? 13 : 9.5)) marks[k] = [n.x, (n.kind === 'giant' ? 4.8 : h) + (n.y || 0), n.z]; if (d < (n.reach || 2.3) && d < bd) { bd = d; best = n; }
    });
    if (!Z.inside) for (const t of api.stars()) if (!t.gone) {
      const c = CHARMS[t.k], d = Math.hypot(t.x - P.x, t.z - P.z); if (d > c.see) continue; const k = .75 + c.star * .08;
      items.push({ mesh: shape('star'), m: M4.trs([t.x, .85 + Math.sin(now * 2.4 + t.x) * .13, t.z], now * 1.8 + t.z, [k, k, k]), tint: [...hex(c.c), .8] });
      if (c.star > 2 && Math.random() < dt * 5) burst([t.x, c.star > 3 ? 4.6 : 1.4, t.z], c.star > 3 ? 'mind' : 'tide', 1, 1, 1); if (d < 1.1 && !calmly) { burst([t.x, .9, t.z], 'spark', 16, 3, 2.5); api.star(t); }
    }
    for (const M of mates.values()) { const d = Math.hypot(M.x - P.x, M.z - P.z); if (d < 1.5 && d < bd) { bd = d; best = M.ent; } } // touching another player
    if (best !== near) { near = best; api.near(near); } if (!ghost) S.pos = { x: +P.x.toFixed(1), z: +P.z.toFixed(1), in: Z.inside || 0 };
  }
  // other people playing now, shown as their lead creatures; they glide between the spots we hear about
  let mates = new Map();
  function others(dt, items, marks) {
    const list = api.others?.({ area: Z.i, inside: Z.inside || 0, x: P.x, z: P.z, yaw: P.yaw }) || [], ids = new Set(list.map(o => o.id));
    for (const id of mates.keys()) if (!ids.has(id)) mates.delete(id);
    for (const o of list) {
      let M = mates.get(o.id); if (!M || M.sp !== o.sp) mates.set(o.id, M = { ent: M?.ent || { kind: 'player', id: o.id }, sp: o.sp, x: o.x, z: o.z, yaw: o.yaw, walk: 0, v: 0, F: actor(o.sp, [o.x, 0, o.z], o.yaw, .74) });
      const dx = o.x - M.x, dz = o.z - M.z, l = Math.hypot(dx, dz);
      if (l > 8) { M.x = o.x; M.z = o.z; } else if (l > .06) { const mv = Math.min(l, Math.max(6.4, l * 4) * dt); M.x += dx / l * mv; M.z += dz / l * mv; M.walk += mv * 2.6; M.v = Math.min(1, M.v + dt * 8); } else M.v = Math.max(0, M.v - dt * 8);
      M.pace = (M.pace || 0) + (Math.min(12, Math.hypot(M.x - M.F.pos[0], M.z - M.F.pos[2]) / Math.max(dt, .001)) - (M.pace || 0)) * Math.min(1, dt * 4); gallop(M, M.pace > 8, dt);
      M.yaw += ang(M.yaw, l > .3 ? Math.atan2(dx, dz) : o.yaw) * Math.min(1, dt * 10); M.F.pos = [M.x, 0, M.z]; M.F.yaw = M.yaw; trot(M.F, M);
      if (Math.hypot(M.x - P.x, M.z - P.z) < 30) { items.push(actorItem(M.F)); marks[o.id] = [M.x, 2.1, M.z]; }
    }
  }
  function tapTo(px, py) { // screen point to ground
    const v = Z.view, r = el.getBoundingClientRect(), [fx, fy] = R.toFlat((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), nx = fx * Math.tan(v.fov / 2) * v.asp, ny = fy * Math.tan(v.fov / 2), f = V.norm(V.sub(v.at, v.eye)), rt = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(rt, f), d = V.add(f, V.add(V.mul(rt, nx), V.mul(u, ny)));
    if (d[1] > -.05) return; const t = -v.eye[1] / d[1]; goal = [v.eye[0] + d[0] * t, v.eye[2] + d[2] * t]; stuck = 0;
  }
  function pointers() {
    el.onpointerdown = e => { if (paused()) return; stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; el.setPointerCapture(e.pointerId); };
    el.onpointermove = e => { if (!stick || e.pointerId !== stick.id || Eyes.drag(stick, e)) return; run.on = steer(stick, e) || e.shiftKey; api.stick(stick.on && stick.at); };
    el.onpointerup = e => { if (stick && !stick.on) tapTo(e.clientX, e.clientY); stick = null; run.on = e.shiftKey; api.stick(null); }; el.onpointercancel = () => { stick = null; run.on = false; api.stick(null); };
  }
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (!P || !el?.isConnected || paused() || /INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (DIR[k]) { keys.add(k); e.preventDefault(); } if ((k === 'e' || ((k === ' ' || k === 'enter') && !/BUTTON/.test(e.target.tagName))) && near && !e.repeat) { e.preventDefault(); api.use(near); } });
  addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); run.on = e.shiftKey; }); addEventListener('keydown', e => { run.on = e.shiftKey; }); addEventListener('blur', () => { keys.clear(); stick = null; run.on = false; });

  // A small picture of a player ({ area, inside, x, z, yaw, sp }) and everyone near them, in any world
  function photo(o, near) {
    const z = zone(o.area, o.inside), items = [], id = z.a.id; if (z.sea) items.push({ mesh: seas[id] ||= seaDisc(id, SEA_RINGS, -.75), m: ID, noShadow: true });
    for (const c of z.chunks) if (z.inside || (Math.hypot(c.x - o.x, c.z - o.z + 6) < 40 && c.z < o.z + 16)) items.push({ mesh: c.mesh, m: ID, noShadow: !!c.low });
    for (const n of z.ents) if (n.folk) human(items, n.folk, n.x, n.y || 0, n.z, n.yaw, 0, 0, n.size || 1);
    for (const p of [o, ...near]) items.push(actorItem(actor(p.sp, [p.x, 0, p.z], p.yaw, .74)));
    return Stage.photo(items, { eye: z.inside ? [o.x, 3.4, o.z + 4.8] : [o.x, 3.5, o.z + 5.2], at: [o.x, 1.1, o.z - .6], fov: .82, R: 15, cut: [o.x, 1, o.z, 1.7], fog: z.inside ? [40, 80] : [26, 58], light: LIGHT[z.inside ? 'hall' : id], sky: z.inside ? undefined : z.a.sky.map(hex), fogCol: hex(z.sky[1]) }, 320, 200);
  }

  return {
    photo, kit: { trot, ang, gallop, steer },
    still() { near = null; goal = null; api = { ...api, free: () => false }; }, // no more walking until enter()
    watch(node, i, inside, lead, where, others) {
      el = node; ghost = where; mates.clear(); keys.clear(); stick = null; goal = null; near = null; cam = null; Z = zone(i, inside); seas[Z.a.id] ||= seaDisc(Z.a.id, SEA_RINGS, -.75);
      const g = where(), none = () => {}; P = { x: g.x, z: g.z, yaw: g.yaw, walk: 0, v: 0 }; F = actor(lead, [P.x, 0, P.z], P.yaw, .74);
      api = { free: () => false, others, state: n => n.kind === 'giant' ? { gone: true } : {}, stars: () => [], locked: () => false, near: none, use: none, dial: none, stick: none };
      Stage.world(el, { step, cut: CUT, light: LIGHT[Z.inside ? 'hall' : Z.a.id], sky: !Z.inside && Z.a.sky.map(hex), fogCol: hex(Z.sky[1]), place: none });
    },
    enter(node, i, hooks, at) {
      ghost = null; el = node; api = hooks; mates.clear(); keys.clear(); stick = null; goal = null; near = null; cam = null; const p = S.pos, inside = /^gym/.test(at) ? +at.slice(3) || 1 : at ? 0 : Math.min(gyms(AREAS[i]).length, +(p?.in || 0)); Z = zone(i, inside);
      seas[Z.a.id] ||= seaDisc(Z.a.id, SEA_RINGS, -.75);
      const from = at === 'east' ? Z.east : /^door/.test(at) ? Z.doors[(+at.slice(4) || 1) - 1] : !at && p ? [p.x, p.z, P?.yaw ?? 0] : Z.start; P = { x: from[0], z: from[1], yaw: from[2], walk: 0, v: 0 }; if (!Z.ok(P.x, P.z)) [P.x, P.z] = Z.start;
      Eyes.reset(); const lead = api.lead(); F = lead && actor(lead, [P.x, 0, P.z], P.yaw, .74); pointers();
      Stage.world(el, { step, cut: CUT, light: LIGHT[Z.inside ? 'hall' : Z.a.id], sky: !Z.inside && Z.a.sky.map(hex), fogCol: hex(Z.sky[1]), place: api.place }); return Z;
    },
    use: () => near && api.use(near), get mates() { return mates; }, get zone() { return Z; }, get me() { return P; }, go: (x, z) => { goal = [x, z]; },
  };
})();
