// Balance check: node tests/sim.js  (one part of it: node tests/sim.js 1/4, so four parts can run side by side)
// A simple greedy player fights each area's battles many times and we print win rates.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['data.js', 'battle.js'].map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n');
vm.runInThisContext(src + '\n;globalThis.G={SPECIES,AREAS,ITEMS,MOVES,Battle,CHARMS};');
const { SPECIES, AREAS, Battle } = globalThis.G;

for (const id in SPECIES) { const e = SPECIES[id].evoTo; if (e && !SPECIES[e]) throw Error('bad evo ' + id); }
for (const a of AREAS) for (const s of [...a.spawns, ...[a, a.second].flatMap(g => g ? g.leader.team.map(t => t[0]) : [])]) if (!SPECIES[s]) throw Error('bad spawn ' + s);

function playTurn(b) {
  for (let guard = 0; guard < 40 && !b.over; guard++) {
    const incoming = Math.max(0, b.intentDamage() - b.block);
    let best = null, bs = 0;
    for (const c of b.hand) {
      if (!b.canPlay(c)) continue;
      const d = b.def(c), cost = Math.max(0.5, b.cost(c)), u = c.owner < 0 ? b.me : b.team[c.owner];
      let v = Math.min(b.attackDamage(c), b.opp.hp + 5);
      if (c.owner >= 0 && v >= b.opp.hp) v += 50;
      if (d.blk) v += Math.min(incoming, c.owner < 0 ? 20 : b.guard(u, d.blk)) * 0.9;
      if (d.healPct) v += Math.min(u.max - u.hp, u.max * d.healPct) * 0.7;
      v += (d.draw || 0) * 4 + (d.boost || 0) * 4 + (d.energy || 0) * 6 + ((d.burn || 0) + (d.psn || 0)) * 4 + (d.weak || 0) * incoming * 0.4 + (d.revive ? 30 : 0);
      if (v / cost > bs) { bs = v / cost; best = c; }
    }
    if (!best) break;
    b.play(best.uid);
  }
}
function fight(o) {
  const b = new Battle(o); b.start();
  while (!b.over && b.turn < 60) { playTurn(b); if (!b.over) b.endTurn(); }
  if (!b.over) throw Error('stalemate');
  return b;
}
const evo = (sp, l) => { while (SPECIES[sp].evoLvl <= l) sp = SPECIES[sp].evoTo; return sp; };
const rnd = a => a[Math.floor(Math.random() * a.length)];
const [part, parts] = (process.argv[2] || '1/1').split('/').map(Number); let job = 0;
function report(name, make) {
  if (job++ % parts !== part - 1) return;
  const N = 600; let w = 0, t = 0, f = 0;
  for (let i = 0; i < N; i++) { const b = fight(make()); if (b.over === 'win') w++; t += b.turn; f += b.count.fainted; }
  console.log(name.padEnd(38), 'win', (100 * w / N).toFixed(0).padStart(3) + '%', ' turns', (t / N).toFixed(1), ' fainted', (f / N).toFixed(1));
}
AREAS.forEach((a, i) => {
  const [lo, hi] = a.lv, mon = (sp, lvl) => ({ sp: evo(sp, lvl), lvl, star: 0 });
  const items = ['tonic', 'tonic', 'notes', ...(i > 1 ? ['shield', 'drum', 'energy'] : [])];
  for (const st of ['acornip', 'cindram', 'narlet']) {
    const pool = AREAS.slice(Math.max(0, i - 1), i + 1).flatMap(x => x.spawns).filter(s => s !== 'bubblob');
    const team = l => [mon(st, l + 1), mon(rnd(pool), l), mon(rnd(pool), l)];
    const wild = () => [{ sp: rnd(a.spawns), lvl: lo + Math.floor(Math.random() * (hi - lo + 1)) }];
    if (i === 0) report(`${a.id} ${st} SOLO L5 wild`, () => ({ team: [mon(st, 5)], items, foes: wild() }));
    report(`${a.id} ${st} wild`, () => ({ team: team(lo), items, foes: wild() }));
    report(`${a.id} ${st} trainer`, () => ({ team: team(hi), items, kind: 'trainer', foes: [...wild(), ...wild(), ...(i > 2 ? wild() : [])] }));
    for (const g of [a, a.second]) if (g) report(`${g.id} ${st} LEADER`, () => ({ team: team(g.leader.team.at(-1)[1] - 1), items, kind: 'boss', foeItems: g.leader.items, foes: g.leader.team.map(([sp, lvl]) => ({ sp, lvl })) }));
    if (a.second) report(`${a.id} ${st} ALONE trainer`, () => ({ team: [mon(st, hi + 2)], items, kind: 'trainer', foes: [...wild(), ...wild(), ...wild()] }));
  }
});
// the level 80 dinosaur king, against teams of different levels
for (const lvl of [66, 70, 74, 78, 80]) for (const st of ['acornip', 'cindram', 'narlet']) {
  const pool = AREAS.slice(-3).flatMap(x => x.spawns), mon = sp => ({ sp: evo(sp, lvl), lvl, star: 0 });
  report(`KING L80 vs ${st} team L${lvl}`, () => ({ team: [mon(st), mon(rnd(pool)), mon(rnd(pool))], items: ['tonic', 'tonic', 'notes', 'shield', 'drum', 'energy'], kind: 'giant', foes: [{ sp: 'tyrannolith', lvl: 80, star: 0, king: true }] }));
}
