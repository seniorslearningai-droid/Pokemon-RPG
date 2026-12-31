// Catch check: node tests/catch.js
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'battle.js'].map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n') + '\n;globalThis.G={SPECIES,Battle,CHARMS,AREAS};');
const { SPECIES, Battle, CHARMS } = globalThis.G; let n = 0;
for (const sp of Object.keys(SPECIES)) for (const lvl of [1, 29, 30, 31, 45, 50]) for (const way of ['throwCharm', 'offer']) for (const k of Object.keys(CHARMS)) {
  const b = new Battle({ team: [{ sp: 'cindram', lvl: 30, star: 0 }], foes: [{ sp, lvl, star: 0 }], rng: () => 0 }); b.start(); const f = b.opp;
  if (f.mon.lvl !== lvl) throw Error('lowered too early'); if (way === 'offer') { f.hp = 0; b.over = 'win'; } else f.hp = Math.ceil(f.max / 3);
  const chance = b.catchChance(k), ev = b[way](k), want = sp === 'origarch' ? lvl : Math.min(30, lvl); n++;
  if (f.mon.lvl !== want || b.over !== 'caught') throw Error(`${sp} ${lvl} ${way}: caught at ${f.mon.lvl}`);
  if (ev.some(e => e.t === 'settle') !== (want < lvl) || (way === 'throwCharm' && Math.abs(b.opp.hp / b.opp.max - 1 / 3) > .05) || !(chance > 0)) throw Error(`${sp} ${lvl} ${way}: wrong steps`);
}
console.log(`${n} catches checked: none above level 30, except Origarch`);
