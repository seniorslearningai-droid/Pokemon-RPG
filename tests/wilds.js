// Platformer check: node tests/wilds.js
// A simple robot runs hundreds of random levels to prove every island, card and gate can be reached.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js/wilds.js'), 'utf8') + '\n;globalThis.W=WildPlan;');
const W = globalThis.W, dt = 1 / 60;

function go(L, to) { // steer to one island; true when standing on it (or bounced off it)
  const P = L.me; let falls = 0, held = 0;
  for (let i = 0; i < 60 * 25; i++) {
    const tx = to.x + to.dx, dx = tx - P.x, dz = to.z - P.z, d = Math.hypot(dx, dz) || 1, on = P.on; let jump = false, k = d < .3 ? 0 : 1; const ready = W.glow(L, to, .5) && W.glow(L, to, 1.3);
    if (on && on !== to) { const ex = P.x - on.x - on.dx, ez = P.z - on.z, edge = Math.hypot(ex, ez) > on.r - .35 && ex * dx + ez * dz > 0; if (edge) { if (d - to.r > 4.7 * L.F.gap || (!ready && W.glow(L, on, .3) && on.kind !== 'crumble') || to.y - P.y > (L.F.jumps > 2 ? 5 : 2.6)) k = L.F.ice ? -.3 : 0; else jump = true; } }
    else if (!on && P.vy < 0 && P.jumps > 0 && d > to.r - .2 && P.y < Math.max(to.y + .5, P.safe.y + .4)) jump = held++ % 4 === 0;
    const ev = W.move(L, dx / d * k, dz / d * k, jump, dt);
    if (ev === 'fall') { if (++falls > 3) return false; }
    if (P.on === to || (ev === 'bounce' && Math.hypot(P.x - tx, P.z - to.z) < to.r + .3)) return true;
  }
  return false;
}
for (const id of Object.keys(W.RULES)) {
if (process.argv[2] && !process.argv[2].split(',').includes(id)) continue;
let bad = 0, N = 400, side = 0;
for (let s = 1; s <= N; s++) {
  const L = W.make(s * 104729, id); let ok = true;
  for (const p of L.path.slice(1)) { if (!go(L, p)) { ok = false; console.log('stuck', s, L.path.indexOf(p), p.kind); break; } const i = L.plats.indexOf(p); // try the side trip too
    if (L.plats[i + 1]?.side) { const [a, b] = [L.plats[i + 1], L.plats[i + 2]]; if (!(go(L, a) && go(L, b) && go(L, a) && go(L, p))) { ok = false; console.log('side trip', s, i); break; } side++; } }
  if (!ok) bad++;
}
console.log(`${id}: ${N - bad} of ${N} levels finished, ${side} side trips made`); if (bad) process.exitCode = 1;
}
