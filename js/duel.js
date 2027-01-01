// Duels with another player: someone you are touching, or a friend in your room. The rules of a duel are in battle.js.
// Asking: each player writes asks/ME = { to, v: a new code, t: their team, ok: the other's code once agreed }. When both agree, the duel starts.
// Playing: both games run the same duel and send each other their moves (duels/ID/m). Nothing is won or lost, so nobody can cheat you out of anything.
const Duels = {
  mine: null, asks: new Map(), game: null, since: 0, no: new Map(),

  node() { return Online.ref(`asks/${Online.uid}`); },
  begin() { // on connecting, and again after every lost connection
    const o = Online, f = o.f; this.mine = null; f.remove(this.node()).catch(() => {}); if (this.game) this.stop('The connection was lost, so the duel ended. Nobody loses anything.');
    this.watch ||= f.onValue(f.query(o.ref('asks'), f.orderByChild('to'), f.equalTo(o.uid)), s => {
      this.asks = new Map(Object.entries(s.val() || {}).filter(([id, a]) => id !== o.uid && typeof a.v === 'string' && (a.t === '' || this.unpack(a.t)))); this.check(); callsUi(); o.changed();
    }, () => {});
  },
  pack: () => JSON.stringify([team().map(m => [m.sp, m.star, m.lvl]), []]), // no trainer cards between friends
  unpack(t) {
    try {
      const [mons, items] = JSON.parse(t); if (!mons.length || mons.length > 3 || items.length || !mons.every(([sp, s, l]) => Object.hasOwn(SPECIES, sp) && Number.isInteger(s) && s >= 0 && s <= 5 && Number.isInteger(l) && l >= 1 && l <= MAX_LEVEL)) return null;
      return { team: mons.map(([sp, star, lvl]) => ({ sp, star, lvl })) };
    } catch { return null; }
  },
  async put(a) {
    this.mine = a; const f = Online.f;
    try { if (a) { await f.set(this.node(), a); f.onDisconnect(this.node()).remove().catch(() => {}); } else await f.remove(this.node()); return true; }
    catch { if (this.mine === a) this.mine = null; return false; }
  },
  async ask(id) { // also how you say yes to someone who asked you
    const o = Online, p = o.person(id); if (this.game || B) return; if (!p?.on || !o.live) { toast(`${o.nameOf(id)} is not here any more.`); return callsUi(); }
    const theirs = this.asks.get(id); this.since = Date.now(); this.no.delete(id);
    modal(`<div id="waiting"><h2>Duel with ${esc(p.name)}</h2><p role="status">Waiting for ${esc(p.name)} to say yes…</p><p>Every Foldling fights at its own level, and nobody may use trainer cards. It is just for fun: nobody loses anything.</p><div class="row">${btn('close', 'Cancel')}</div></div>`);
    if (!await this.put({ to: id, v: newId(), t: this.pack(), ok: theirs?.t ? theirs.v : '' })) return this.sorry('That did not go through. The database rules may need updating.');
    this.check();
  },
  refuse(id) { // the answer is only a note, so it goes away again by itself
    const a = this.asks.get(id), f = Online.f; this.no.set(id, a?.v); callsUi(); if (!a || this.mine || this.game) return;
    f.set(this.node(), { to: id, v: newId(), t: '', ok: a.v }).then(() => setTimeout(() => { if (!this.mine) f.remove(this.node()).catch(() => {}); }, 4000)).catch(() => {});
  },
  sorry(text) { this.put(null); if ($('#waiting')) modal(`<h2>No duel this time</h2><p>${text}</p><div class="row">${btn('close', 'All right', 'main')}</div>`); },
  check() {
    const m = this.mine, t = m && this.asks.get(m.to); if (!t || this.game) return;
    if (!t.t) { if (t.ok === m.v) this.sorry(`${esc(Online.nameOf(m.to))} can’t duel right now.`); return; }
    if (m.ok !== t.v) return this.put({ ...m, ok: t.v }).then(ok => ok && this.check());
    if (t.ok === m.v && $('#waiting')) this.start(m, t);
  },

  async start(m, t) {
    const o = Online, f = o.f, me = o.uid, low = me < m.to, who = o.nameOf(m.to), id = low ? `${me}-${m.to}-${m.v}${t.v}` : `${m.to}-${me}-${t.v}${m.v}`, ref = o.ref(`duels/${id}`), rng = rngFrom(id), first = rng() < .5;
    const us = this.unpack(m.t), them = this.unpack(t.t), b = new Duel({ a: low ? us : them, b: low ? them : us, first, mine: low, rng });
    const g = this.game = { id, ref, b, to: m.to, who, n: 0, queue: [], ready: false, left: false, met: false, at: Date.now() }; this.mine = null;
    f.onDisconnect(f.child(ref, `left/${me}`)).set(true).catch(() => {}); f.set(f.child(ref, `in/${me}`), true).catch(() => {});
    g.stops = [
      f.onChildAdded(f.child(ref, 'm'), s => { const x = s.val(); if (x.u !== me) { g.queue.push({ ...x, n: +s.key }); this.pump(); } }, () => {}),
      f.onValue(f.child(ref, `in/${g.to}`), s => { if (s.val()) { g.met = true; f.remove(this.node()).catch(() => {}); } }, () => {}), // they have seen our yes, so it can go
      f.onValue(f.child(ref, `left/${g.to}`), s => { if (s.val()) { g.left = true; this.pump(); } }, () => {})];
    await startBattle('duel', b.foes.map(u => u.mon), `${who} steps up. Every Foldling fights at its own level, without trainer cards.`, who, null, b);
    g.ready = true; if (this.game === g) { log(b.myTurn ? 'You go first. Your move.' : `${who} goes first.`); this.pump(); }
  },
  sent(k, c = 0) {
    const g = this.game; if (!g || g.b !== B) return;
    Online.f.set(Online.f.child(g.ref, `m/${g.n++}`), { u: Online.uid, k, c, h: g.b.total() }).catch(() => { if (this.game === g && !g.b.over) this.stop('A move did not go through, so the duel ended. Nobody loses anything.'); });
  },
  pump() { // carries out the other player's moves, one at a time
    const g = this.game; if (!g?.ready || B !== g.b || busy || g.b.over || halted()) return;
    const x = g.queue.shift(); if (!x) { if (g.left) this.stop(`${esc(g.who)} left the duel. Nobody loses anything.`); else if (!g.met && Date.now() - g.at > 20000) this.stop(`${esc(g.who)} did not arrive.`); return; }
    const ev = !g.b.myTurn && x.n === g.n && g.b.theirs(x.k === 'e' ? 'end' : 'play', x.c); g.n++;
    if (!ev || x.h !== g.b.total()) return this.stop('The two games got out of step, so the duel ended. Refresh the page on both sides and try again.');
    run(ev);
  },
  close() {
    const g = this.game, f = Online.f; if (!g) return; this.game = null; g.stops.forEach(s => s()); const mark = f.child(g.ref, `left/${Online.uid}`);
    f.onDisconnect(mark).cancel().catch(() => {}); f.remove(this.node()).catch(() => {}); f.set(mark, true).then(() => f.get(f.child(g.ref, `left/${g.to}`))).then(s => s.exists() && f.remove(g.ref)).catch(() => {}); // the last one out tidies up
  },
  async stop(text) { this.close(); busy = false; app.classList.remove('busy'); await ask(`<h2>The duel is over</h2><p>${text}</p>`, [['ok', 'Head back', 'main']]); home(); },
  async finish(b) {
    const g = this.game, won = b.over === 'win'; this.close(); sfx(won ? 'win' : 'lose'); const who = esc(b.who);
    const again = await ask(`<h2>${b.over === 'draw' ? 'It’s a draw!' : won ? 'You win!' : `${who} wins!`}</h2><p>${won ? `You beat ${who} in a friendly duel.` : b.over === 'draw' ? `You and ${who} are evenly matched.` : 'Good try! Nobody loses anything in a friendly duel.'}</p>`, [['ok', 'Done', 'main'], ['again', 'Duel again']]);
    home(); if (again === 'again' && g) this.ask(g.to);
  },
  tick() {
    if (this.mine && !this.game) { if (!$('#waiting')) this.put(null); else if (Date.now() - this.since > 45000) this.sorry(`${esc(Online.nameOf(this.mine.to))} did not answer.`); }
    this.pump(); callsUi();
  },
};

// --- meeting another player ------------------------------------------------------------
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => CODE_LETTERS[n % 32]).join('');
const callsEl = document.createElement('div'); callsEl.id = 'calls'; callsEl.setAttribute('role', 'status'); callsEl.hidden = true; document.body.append(callsEl);
let callsNow = '';
// a little card at the top when someone wants to duel or trade
function callsUi() {
  const o = Online, list = [];
  if (S && !B && place !== 'wild' && app.querySelector('.top')) {
    for (const [id, a] of Duels.asks) if (a.t && Duels.no.get(id) !== a.v && Duels.mine?.to !== id && o.person(id)?.on) list.push(['duel', id, 'wants to duel you!', 'Duel']);
    for (const id of Trade.offers.keys()) if (!(Trade.open && o.pick === id) && !(Date.now() - Trade.no.get(id) < 60000) && o.person(id)?.on) list.push(['trade', id, 'wants to trade with you!', 'Look']);
  }
  const html = list.slice(0, 3).map(([k, id, text, yes]) => `<div><span><b>${esc(o.nameOf(id))}</b> ${text}</span>${btn(k === 'duel' ? 'duelWith' : k, yes, 'main', id)}${btn('no', 'No thanks', '', `${k}:${id}`)}</div>`).join('');
  if (html === callsNow) return; if (html.length > callsNow.length) sfx('flip'); callsNow = html; callsEl.innerHTML = html; callsEl.hidden = !html;
}
acts.no = arg => { const [k, id] = arg.split(':'); if (k === 'duel') Duels.refuse(id); else { Trade.no.set(id, Date.now()); callsUi(); } };
acts.duelWith = id => /* acts.duel is for trainers */ Duels.ask(id);
acts.hello = id => {
  const p = Online.person(id); if (!p?.on) return toast('They just left.'); const lead = SPECIES[p.sp] ? `, out walking with ${SPECIES[p.sp].name}` : '';
  modal(`<div id="hello"><h2>${esc(p.name)}</h2><p>You met ${esc(p.name)}${lead}. What would you like to do?</p><div class="row">${btn('duelWith', 'Duel', 'main', id)}${btn('trade', 'Trade', 'main', id)}${btn('gifts', 'Give', 'main', id)}</div><div class="row">${btn('close', 'Just say hello')}</div></div>`);
};
setInterval(() => Duels.tick(), 500);
