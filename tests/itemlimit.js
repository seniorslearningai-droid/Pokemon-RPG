// Item check: node tests/itemlimit.js
// At most 6 trainer cards come into a battle, each works once, and saving them never keeps your moves away.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'battle.js'].map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n') + '\n;globalThis.G={Battle,ITEMS,MAX_ITEMS};');
const { Battle, ITEMS, MAX_ITEMS } = globalThis.G, keys = Object.keys(ITEMS); let worst = 0;
for (let i = 0; i < 400; i++) {
  const items = Array.from({ length: i % 12 }, (_, k) => keys[(i + k) % keys.length]), b = new Battle({ team: [{ sp: 'grovetusk', lvl: 70 }, { sp: 'narwarden', lvl: 70 }].slice(0, 1 + i % 2), items, foes: [{ sp: 'solion', lvl: 70 }] });
  const mine = () => [...b.hand, ...b.draw].filter(c => c.owner < 0).length, all = () => b.hand.length + b.draw.length + b.discard.length, packed = mine();
  if (packed !== Math.min(items.length, 6) || MAX_ITEMS !== 6) throw Error('wrong number of items: ' + packed);
  b.start(); const total = all(); let dry = 0;
  for (let t = 0; t < 60; t++) { // hold on to every item, play every move
    b.me.hp = b.me.max; b.opp.hp = b.opp.max; dry = b.hand.some(c => c.owner >= 0) ? 0 : dry + 1; worst = Math.max(worst, dry);
    for (const c of [...b.hand]) if (c.owner >= 0 && b.canPlay(c)) { b.play(c.uid); b.opp.hp = b.opp.max; }
    if (mine() !== packed || all() !== total) throw Error('a card was lost'); b.endTurn(); b.over = null;
  }
  const it = b.hand.find(c => c.owner < 0 && b.canPlay(c)); if (it) { b.play(it.uid); if ([...b.hand, ...b.draw, ...b.discard].some(c => c.uid === it.uid)) throw Error('an item came back after use'); }
}
if (worst > 2) throw Error(`no moves for ${worst} turns in a row`);
console.log(`400 battles checked: 6 items at most, each used once, and never more than ${worst} turn${worst === 1 ? '' : 's'} in a row without a move card`);
