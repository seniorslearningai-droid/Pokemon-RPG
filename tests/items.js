// Trainer card check: node tests/items.js  (plays every trainer card from a hurt, sick team and checks what it promises)
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'battle.js'].map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n') + '\n;globalThis.G={ITEMS,Battle,scale};');
const { ITEMS, Battle, scale } = globalThis.G, bad = [], is = (k, what, ok) => { if (!ok) bad.push(k + ': ' + what); };
for (const k in ITEMS) {
  const d = ITEMS[k], b = new Battle({ team: [{ sp: 'acornip', lvl: 20 }, { sp: 'narlet', lvl: 20 }, { sp: 'cindram', lvl: 20 }], items: [k], foes: [{ sp: 'cairnhound', lvl: 20 }] }); b.start();
  const c = [...b.hand, ...b.draw].find(c => c.owner < 0); b.hand = [c]; b.energy = 3; const [u, v, w] = b.team, f = b.opp;
  u.hp = 20; v.hp = 20; w.hp = 0; Object.assign(u, { burn: 2, psn: 2, weak: 1 }); const pile = b.draw.length, ev = b.play(c.uid);
  is(k, 'can be played', !!ev); is(k, 'energy', b.energy === 3 - d.cost + (d.energy || 0)); is(k, 'shield', b.block === Math.round((d.blk || 0) * scale(20))); is(k, 'power', b.boost === (d.boost || 0));
  is(k, 'heal', u.hp === 20 + Math.round(u.max * (d.healPct || d.healAll || 0))); is(k, 'team heal', v.hp === 20 + Math.round(v.max * (d.healAll || 0))); is(k, 'wake', w.hp === Math.round(w.max * (d.revive || 0)));
  is(k, 'cure', d.cleanse ? !u.burn && !u.psn && !u.weak : u.burn === 2 && u.psn === 2); for (const s of ['burn', 'psn', 'weak']) is(k, s, f[s] === (d[s] || 0));
  is(k, 'draw', b.hand.length === Math.min(d.draw || 0, pile)); is(k, 'used up', !b.discard.includes(c)); is(k, 'name, icon and price', d.name && d.icon && d.price > 0);
}
bad.forEach(x => console.log(x)); console.log(`${Object.keys(ITEMS).length} trainer cards checked, ${bad.length} problems`); process.exit(bad.length ? 1 : 0);
