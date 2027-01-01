// Duel check: node tests/duel.js
// Plays many duels twice at once, as each player's computer would, and makes sure both always agree.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'battle.js'].map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n') + '\n;globalThis.G={SPECIES,ITEMS,Duel,rngFrom};');
const { SPECIES, ITEMS, Duel, rngFrom } = globalThis.G, pickFrom = (r, a) => a[Math.floor(r() * a.length)], N = +process.argv[2] || 800;
let firstWins = 0, draws = 0, turns = 0, longest = 0, moves = 0;
for (let i = 0; i < N; i++) {
  const r = rngFrom('test' + i), side = () => ({ team: [...new Set([0, 1, 2].slice(0, 1 + Math.floor(r() * 3)).map(() => pickFrom(r, Object.keys(SPECIES))))].map(sp => ({ sp, star: Math.floor(r() * 6), lvl: 1 + Math.floor(r() * 80) })), items: Array.from({ length: Math.floor(r() * 7) }, () => pickFrom(r, Object.keys(ITEMS))) });
  const a = side(), b = i % 2 ? side() : { team: a.team, items: a.items }, first = r() < .5, x = new Duel({ a, b, first, mine: true, rng: rngFrom('d' + i) }), y = new Duel({ a, b, first, mine: false, rng: rngFrom('d' + i) });
  const same = why => {
    const s = x.snap(), m = y.mirror({ t: '', s: y.snap() }).s; if (JSON.stringify(s) !== JSON.stringify({ ...m, ...Object.fromEntries(Object.keys(s).map(k => [k, m[k]])) }) && Object.keys(s).some(k => JSON.stringify(s[k]) !== JSON.stringify(m[k]))) throw Error(`duel ${i}: tables differ after ${why}`);
    if (x.total() !== y.total() || x.myTurn === y.myTurn || (x.over === 'win') !== (y.over === 'lose') || JSON.stringify(x.hand) !== JSON.stringify(y.foeHand)) throw Error(`duel ${i}: out of step after ${why}`);
  };
  if (x.team.some((u, k) => u.mon.lvl !== a.team[k].lvl) || x.foes.some((u, k) => u.mon.lvl !== b.team[k].lvl)) throw Error('wrong level');
  if ([...x.draw, ...x.foeDraw, ...y.draw, ...y.foeDraw].some(c => c.owner < 0)) throw Error('a trainer card got into a duel');
  x.start(); y.start(); same('start');
  for (let n = 0; !x.over; n++) {
    if (n > 3000) throw Error('never ends'); const me = x.myTurn ? x : y, other = me === x ? y : x, can = me.hand.filter(c => me.canPlay(c));
    const best = can.map(c => { const d = me.def(c); return [me.attackDamage(c) * (r() + .5) + (d.blk || 0) * 2 + (d.heal || 0) + (d.healPct ? 10 : 0) + (d.draw ? 9 : 0) + (d.weak || 0) * 8 + r() * 5, c]; }).sort((p, q) => q[0] - p[0])[0];
    if (other.play(other.hand[0]?.uid) || other.endTurn()) throw Error('played out of turn');
    if (best) { if (!me.play(best[1].uid) || !other.theirs('play', best[1].uid)) throw Error('refused'); } else if (!me.endTurn() || !other.theirs('end')) throw Error('refused end'); moves++; same(best ? 'play ' + best[1].id : 'end');
    if ([...x.team, ...x.foes].some(u => u.hp < 0 || u.hp > u.max || !Number.isInteger(u.hp))) throw Error('bad health');
  }
  if (i % 2 === 0) { if (x.over === 'draw') draws++; else if ((x.over === 'win') === first) firstWins++; } turns += x.turn; longest = Math.max(longest, x.turn);
}
console.log(`${N} duels agreed after all ${moves} moves. Even teams: the first player won ${Math.round(200 * firstWins / N)}%, draws ${Math.round(200 * draws / N)}%. Turns ${(turns / N).toFixed(1)}, longest ${longest}`);
