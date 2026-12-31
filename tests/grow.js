// Growing check: node tests/grow.js  (only Foldlings that fight may gain XP, level up or grow up)
const fs = require('fs'), path = require('path'), vm = require('vm'), read = f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8'), game = read('game.js');
const part = game.slice(game.indexOf('const fighters ='), game.indexOf('const xpRows ='));
vm.runInThisContext(`${read('data.js')}\n${read('battle.js')}\nlet S; const save = () => {}, sfx = () => {}, ask = async () => {}, art = () => '', monCard = () => '';\n${part}\nglobalThis.G = { SPECIES, Battle, MAX_LEVEL, gainXp, growUps, set: s => { S = s; } };`);
const { SPECIES, Battle, MAX_LEVEL, gainXp, growUps, set } = globalThis.G, kinds = Object.keys(SPECIES), pick = a => a[Math.random() * a.length | 0]; let alone = 0, grew = 0;
(async () => {
  for (let i = 0; i < 3000; i++) {
    const mons = Array.from({ length: 5 }, (_, uid) => ({ uid, sp: pick(kinds), lvl: 1 + (Math.random() * MAX_LEVEL | 0), xp: 0, star: 0 })), was = mons.map(m => ({ ...m })); set({ mons, seen: {}, caught: {} });
    const b = new Battle({ team: mons.slice(0, 3), foes: [{ sp: pick(kinds), lvl: 20, star: 0 }], kind: 'wild' }), used = new Set([0]); b.start();
    for (let t = 0; t < 60 && !b.over; t++) { const c = b.hand.find(c => b.canPlay(c)); if (c && Math.random() < .8) b.play(c.uid); else b.endTurn(); used.add(b.active); }
    gainXp(400, b); await growUps(b);
    mons.forEach((m, k) => {
      const same = JSON.stringify(m) === JSON.stringify(was[k]);
      if (!used.has(k)) { alone++; if (!same) throw Error('one that never fought still grew'); }
      else { if (was[k].lvl < MAX_LEVEL && m.lvl === was[k].lvl && !m.xp) throw Error('a fighter learned nothing'); if (m.sp !== was[k].sp) grew++; }
      if (m.lvl > MAX_LEVEL) throw Error('above the highest level');
    });
  }
  const m = { uid: 0, sp: 'cindram', lvl: 1, xp: 0, star: 0 }; set({ mons: [m], seen: {}, caught: {} }); gainXp(1e6, new Battle({ team: [m], foes: [{ ...m }] })); if (m.lvl !== 80) throw Error('stopped at ' + m.lvl);
  console.log(`${alone} resting Foldlings never changed, ${grew} fighters grew up, highest level ${m.lvl}`);
})().catch(e => { console.error(e); process.exit(1); });
