// Leader item check: node tests/leaderitems.js
// Only a leader with items may use them, only Berry Tonics and War Drums, each once, and never in the same turn as an attack.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'battle.js'].map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n') + '\n;globalThis.G={Battle,ITEMS,AREAS,gyms};');
const { Battle, ITEMS, AREAS, gyms } = globalThis.G, used = { tonic: 0, drum: 0 }; let fights = 0;
for (const g of AREAS.flatMap(gyms)) {
  if (g.leader.items && g.leader.items.some(k => !(k in used))) throw Error('a leader carries something else');
  for (let n = 0; n < 200; n++) {
    const mons = l => l.map(([sp, lvl]) => ({ sp, lvl, star: 0 })), b = new Battle({ team: mons([['grovetusk', 80], ['narwarden', 80], ['pyrram', 80]]), foes: mons(g.leader.team), foeItems: g.leader.items, kind: 'boss' }), had = [...(g.leader.items || [])], now = {}; b.start(); fights++;
    while (!b.over && b.turn < 60) {
      for (let c; !b.over && (c = b.hand.find(c => b.canPlay(c)));) b.play(c.uid); if (b.over) break;
      const i = b.intent, f = b.opp, hp = f.hp, boost = b.foeBoost, hit = b.intentDamage(), ev = b.endTurn(), acted = ev.some(e => e.t === 'foeMove');
      if (!acted) continue;
      if (i.item) {
        now[i.item] = (now[i.item] || 0) + 1; used[i.item]++; if (hit || ev.some(e => e.t === 'hitMe')) throw Error('it used an item and attacked');
        if (i.item === 'drum' && b.foeBoost !== boost + ITEMS.drum.boost) throw Error('the drum did nothing');
        if (i.item === 'tonic') { const h = ev.find(e => e.t === 'heal' && e.foe); if (!h || h.n > Math.round(f.max * ITEMS.tonic.healPct) || f.hp > f.max) throw Error(`a strange tonic: ${hp} to ${f.hp}`); }
      } else if (b.foeBoost !== boost) throw Error('stronger without a drum');
    }
    for (const k in now) if (now[k] > had.filter(x => x === k).length) throw Error(`${g.leader.name} used ${now[k]} ${k}`);
  }
}
if (!used.tonic || !used.drum) throw Error('an item was never used');
console.log(`${fights} leader duels: ${used.tonic} Berry Tonics and ${used.drum} War Drums used, and nothing else`);
