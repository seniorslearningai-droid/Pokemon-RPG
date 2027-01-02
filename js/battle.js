// Battle rules. No drawing in here, so battles can also be simulated (see tests/sim.js).

const HAND = 5, ENERGY = 3;
const MAX_LEVEL = 80; // the highest level a Foldling can reach
const CATCH_LEVEL = 30, ANY_LEVEL = ['origarch']; // wild Foldlings above this level drop to it when you try to catch them, except these
const FOE_POWER = { wild: 1.15, trainer: 1.45, boss: 1.5, giant: 1.5 };
const scale = l => 1 + 0.08 * (l - 1);
const KING = { hp: 3, pow: 1.3 }; // the dinosaur king is tougher than the other giants
const starMul = m => 1 + 0.06 * (m.star || 0);
const maxHp = m => Math.round(SPECIES[m.sp].hp * 1.05 * scale(m.lvl) * starMul(m));
const xpNeed = l => 10 + l * 6;

class Battle {
  constructor({ team, items = [], foes, foeItems = [], kind = 'wild', rng = Math.random }) {
    this.rng = rng; this.kind = kind; items = items.slice(0, MAX_ITEMS);
    this.team = team.map(m => this.unit(m));
    this.foes = foes.map(m => this.unit(m));
    if (kind === 'boss') this.foes.forEach(f => { f.max = f.hp = Math.round(f.max * 1.15); });
    if (kind === 'giant') this.foes.forEach(f => { f.max = f.hp = f.max * (f.mon.king ? KING.hp : 2); });
    this.active = 0; this.foe = 0; this.turn = 0; this.team[0].fought = true; // only Foldlings that fight can grow
    this.block = 0; this.foeBlock = 0; this.boost = 0; this.foeBoost = 0; this.foeItems = [...foeItems]; // trainer cards a gym leader carries, each used once
    this.energy = 0; this.swapped = false; this.over = null;
    this.hand = []; this.discard = []; this.uid = 0; this.events = [];
    this.count = { block: 0, super: 0, swap: 0, status: 0, fainted: 0, big: 0, items: 0 };
    this.draw = this.shuffle([
      ...this.team.flatMap((u, i) => movesFor(u.mon).map(id => this.card(id, i))),
      ...items.map(id => this.card(id, -1))]);
  }
  unit(mon) {
    const max = maxHp(mon);
    return { mon, sp: SPECIES[mon.sp], max, hp: max, burn: 0, psn: 0, weak: 0 };
  }
  card(id, owner) { return { uid: ++this.uid, id, owner }; }
  def(c) { return c.owner < 0 ? ITEMS[c.id] : MOVES[c.id]; }
  shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  get me() { return this.team[this.active]; }
  get opp() { return this.foes[this.foe]; }

  snap() {
    const u = x => ({ hp: x.hp, max: x.max, burn: x.burn, psn: x.psn, weak: x.weak });
    return { active: this.active, foe: this.foe, block: this.block, foeBlock: this.foeBlock, boost: this.boost, foeBoost: this.foeBoost,
      energy: this.energy, team: this.team.map(u), foes: this.foes.map(u) };
  }
  emit(t, d = {}) { this.events.push({ t, ...d, s: this.snap() }); }
  flush() { const e = this.events; this.events = []; return e; }

  // --- numbers -------------------------------------------------------------
  power(u, p) { return p * scale(u.mon.lvl) * (u.sp.atk / 50) * starMul(u.mon); }
  guard(u, p) { return Math.round(p * scale(u.mon.lvl) * (u.sp.def / 50) * starMul(u.mon)); }
  attackDamage(c) {
    const d = this.def(c), u = this.team[c.owner];
    if (!d.pow) return 0;
    return Math.max(1, Math.round(this.power(u, d.pow + this.boost) * effect(u.sp.type, this.opp.sp.type)));
  }
  intentDamage() {
    const i = this.intent; if (!i || !i.pow) return 0;
    const f = this.opp;
    const mul = FOE_POWER[this.kind] * (f.mon.king ? KING.pow : 1) * (f.weak ? 0.5 : 1) * effect(f.sp.type, this.me.sp.type);
    return Math.max(1, Math.round(this.power(f, i.pow + this.foeBoost) * mul));
  }
  cost(c) {
    const swap = c.owner >= 0 && c.owner !== this.active && this.swapped ? 1 : 0;
    return this.def(c).cost + swap;
  }
  canPlay(c) {
    if (this.over || this.cost(c) > this.energy) return false;
    if (this.def(c).revive) return this.team.some(u => u.hp <= 0);
    return true;
  }
  catchChance(charm) {
    if (CHARMS[charm].sure) return 1;
    if (this.kind !== 'wild') return 0;
    const f = this.opp, base = [0, 0.42, 0.3, 0.2, 0.09][f.sp.rarity];
    if (this.over) return Math.min(0.9, base * CHARMS[charm].mult); // already beaten: better stars really count
    const hurt = 1 - f.hp / f.max, status = f.burn || f.psn || f.weak ? 0.1 : 0;
    return Math.min(0.9, (base * (0.45 + 1.15 * hurt) + status) * CHARMS[charm].mult);
  }

  // --- flow ----------------------------------------------------------------
  start() { this.pickIntent(); this.beginTurn(); return this.flush(); }
  beginTurn() {
    this.turn++; this.energy = ENERGY; this.swapped = false; this.block = 0;
    this.drawCards(HAND);
    this.emit('turn');
  }
  drawCards(n) {
    for (let i = 0; i < n && this.hand.length < 9; i++) {
      if (!this.draw.some(c => c.owner >= 0)) { this.draw = this.shuffle([...this.draw, ...this.discard]); this.discard = []; } // never a hand of only trainer cards
      if (!this.draw.length) return;
      this.hand.push(this.draw.pop());
    }
  }
  pickIntent() {
    const f = this.opp; f.n = (f.n || 0) + 1;
    const r = this.rng(), want = f.hp < f.max * .55 ? 'tonic' : 'drum';
    if (this.foeItems.includes(want) && this.rng() < (want === 'tonic' ? .75 : .5)) { this.intent = { k: 'item', item: want, label: ITEMS[want].name }; return; } // playing it takes the whole turn
    if (f.mon.sp === 'bubblob') this.intent = r < 0.6 ? { k: 'flop', label: 'Wobble' } : { k: 'attack', pow: 7, label: 'Splashback' };
    else if (f.n % 3 === 0) this.intent = { k: 'heavy', pow: 16, label: MOVES[f.sp.type + '_strong'].name };
    else if (r < 0.58 || f.n === 1) this.intent = { k: 'attack', pow: 10, label: MOVES[f.sp.type + '_basic'].name };
    else if (r < 0.8) this.intent = { k: 'guard', pow: 5, blk: 8, label: 'Brace' };
    else this.intent = { k: 'hex', pow: 5, psn: 2, label: 'Nasty Trick' };
  }

  play(uid) {
    const idx = this.hand.findIndex(c => c.uid === uid), c = this.hand[idx];
    if (!c || !this.canPlay(c)) return null;
    const d = this.def(c);
    this.energy -= this.cost(c);
    this.hand.splice(idx, 1);
    if (c.owner >= 0) this.discard.push(c); else this.count.items++; // trainer cards are used up
    if (c.owner >= 0 && c.owner !== this.active) {
      this.active = c.owner; this.me.fought = true; this.swapped = true; this.count.swap++; this.emit('swap');
    }
    const u = this.me, foe = this.opp, item = c.owner < 0;
    this.emit('play', { card: c });
    if (d.pow) this.hitFoe(this.attackDamage(c), effect(u.sp.type, foe.sp.type), u.sp.type);
    if (d.blk) { const b = item ? Math.round(d.blk * scale(u.mon.lvl)) : this.guard(u, d.blk); this.block += b; this.emit('block', { n: b }); }
    if (d.cleanse) { Object.assign(u, { burn: 0, psn: 0, weak: 0 }); this.emit('cleanse'); }
    if (d.healAll) { // everyone still standing, resting friends too
      let best = 0; for (const x of this.team) if (x.hp > 0) { const h = Math.min(Math.round(x.max * d.healAll), x.max - x.hp); x.hp += h; best = Math.max(best, h); }
      if (best) this.emit('heal', { n: best });
    }
    if (d.heal || d.healPct) this.heal(u, d.healPct ? u.max * d.healPct : this.power(u, d.heal));
    if (d.boost) { this.boost += d.boost; this.emit('boost', { n: d.boost }); }
    if (d.energy) this.energy += d.energy;
    if (d.revive) {
      const i = this.team.findIndex(x => x.hp <= 0), r = this.team[i];
      r.hp = Math.round(r.max * d.revive);
      this.discard.push(...movesFor(r.mon).map(id => this.card(id, i)));
      this.emit('revive', { who: i });
    }
    for (const k of ['burn', 'psn', 'weak']) if (d[k]) {
      this.count.status++; if (foe.hp <= 0) continue; // still counts toward challenges
      foe[k] += d[k]; this.emit('status', { k, n: d[k], foe: true });
    }
    if (d.draw) this.drawCards(d.draw);
    this.checkFoe();
    return this.flush();
  }
  heal(u, n) {
    const h = Math.min(Math.round(n), u.max - u.hp); u.hp += h;
    if (h) this.emit('heal', { n: h });
  }
  hitFoe(n, eff, type) {
    const f = this.opp, stopped = Math.min(this.foeBlock, n);
    this.foeBlock -= stopped; f.hp = Math.max(0, f.hp - (n - stopped));
    if (eff > 1) this.count.super++; this.count.big = Math.max(this.count.big, n);
    this.emit('hitFoe', { n: n - stopped, stopped, eff, type });
  }
  checkFoe() {
    if (this.over || this.opp.hp > 0) return false;
    this.emit('foeFaint'); this.foeBlock = 0;
    if (this.foe === this.foes.length - 1) { this.over = 'win'; this.emit('over'); }
    else { this.foe++; this.pickIntent(); this.emit('foeIn'); }
    return true;
  }
  settle() { // the moment you try to catch it; it keeps the same share of its health, so your chance stays the same
    const f = this.opp; if (f.mon.lvl <= CATCH_LEVEL || ANY_LEVEL.includes(f.mon.sp)) return;
    const part = f.hp / f.max; f.was = f.mon.lvl; f.mon.lvl = CATCH_LEVEL; f.max = maxHp(f.mon); f.hp = part ? Math.max(1, Math.round(f.max * part)) : 0; this.emit('settle');
  }
  throwCharm(charm) {
    if (this.over || this.kind !== 'wild' || this.energy < 1) return null;
    const p = this.catchChance(charm); this.energy--; this.settle();
    const ok = this.rng() < p;
    const shakes = ok ? 3 : Math.floor(this.rng() * 3);
    this.over = ok ? 'caught' : 'fled'; // one escape and it is gone
    this.emit('charm', { charm, ok, shakes });
    return this.flush();
  }
  // A beaten wild creature can still be befriended, one throw at a time.
  offer(charm) {
    if (this.over !== 'win' || this.kind !== 'wild') return null;
    const ok = this.rng() < this.catchChance(charm); this.settle();
    if (ok) { this.over = 'caught'; this.beaten = true; } else this.escaped = true;
    this.emit('charm', { charm, ok, shakes: ok ? 3 : Math.floor(this.rng() * 3) });
    return this.flush();
  }
  tick(u, foe) {
    for (const k of ['burn', 'psn']) if (u[k] && u.hp > 0) {
      const n = Math.max(1, Math.round((k === 'burn' ? 1.5 : 1) * u[k] * scale(u.mon.lvl)));
      u.hp = Math.max(0, u.hp - n);
      if (k === 'burn') u.burn--;
      else if (!foe) u.psn--; // your own team shakes poison off over time
      this.emit('tick', { k, n, foe });
    }
  }
  endTurn() {
    if (this.over) return null;
    this.discard.push(...this.hand.filter(c => c.owner >= 0));
    this.draw.unshift(...this.hand.filter(c => c.owner < 0)); // unused trainer cards go under the deck
    this.hand = [];
    this.emit('foeTurn');
    this.foeBlock = 0;
    this.tick(this.opp, true);
    if (!this.checkFoe()) this.foeAct();
    if (!this.over) {
      this.tick(this.me, false); this.checkMe();
    }
    if (!this.over) this.beginTurn();
    return this.flush();
  }
  foeAct() {
    const i = this.intent, f = this.opp, u = this.me;
    this.emit('foeMove', { label: i.label, hits: !!i.pow, big: i.k === 'heavy', item: i.item });
    if (i.item) {
      const d = ITEMS[i.item], h = d.healPct ? Math.min(Math.round(f.max * d.healPct), f.max - f.hp) : 0; this.foeItems.splice(this.foeItems.indexOf(i.item), 1);
      if (h) { f.hp += h; this.emit('heal', { n: h, foe: true }); }
      if (d.boost) { this.foeBoost += d.boost; this.emit('boost', { n: d.boost, foe: true }); }
    }
    if (i.pow) {
      const n = this.intentDamage(), stopped = Math.min(this.block, n);
      this.block -= stopped; this.count.block += stopped;
      u.hp = Math.max(0, u.hp - (n - stopped));
      this.emit('hitMe', { n: n - stopped, stopped, eff: effect(f.sp.type, u.sp.type), type: f.sp.type });
      if (i.psn && u.hp > 0 && n > stopped) { u.psn += i.psn; this.emit('status', { k: 'psn', n: i.psn, foe: false }); }
    }
    if (i.blk) { this.foeBlock = this.guard(f, i.blk); this.emit('foeBlock', { n: this.foeBlock }); }
    if (f.weak) f.weak--;
    this.checkMe();
    this.pickIntent();
  }
  checkMe() {
    if (this.over || this.me.hp > 0) return;
    this.count.fainted++;
    const a = this.active, alive = c => c.owner !== a;
    Object.assign(this.me, { burn: 0, psn: 0, weak: 0 });
    this.draw = this.draw.filter(alive); this.discard = this.discard.filter(alive); this.hand = this.hand.filter(alive);
    this.emit('meFaint');
    const next = this.team.findIndex(u => u.hp > 0);
    if (next < 0) { this.over = 'lose'; this.emit('over'); }
    else { this.active = next; this.me.fought = true; this.emit('swap'); }
  }
}

// --- duels between two players ---------------------------------------------------------
// Both games run the same duel from the same shuffle (rng) and only tell each other which cards were played.
// "me" is always the player at this computer: flip() turns the table around, so one set of rules serves both sides.
const DUEL_TURNS = 80;
class Duel extends Battle {
  // a and b are { team }, everyone at their real level and without trainer cards, in an order both games agree on; first = a starts; mine = we are a
  constructor({ a, b, first, mine, rng }) {
    super({ team: a.team, foes: b.team, kind: 'duel', rng });
    this.foeHand = []; this.foeDiscard = []; this.foeEnergy = 0; this.foeSwapped = false; this.foeBoost = 0; this.foeCount = { ...this.count };
    this.foeDraw = this.shuffle([...this.foes.flatMap((u, i) => movesFor(u.mon).map(id => this.card(id, i)))]);
    this.myTurn = first; if (!mine) this.flip();
  }
  flip() {
    for (const [x, y] of [['team', 'foes'], ['active', 'foe'], ['block', 'foeBlock'], ['boost', 'foeBoost'], ['energy', 'foeEnergy'], ['swapped', 'foeSwapped'], ['hand', 'foeHand'], ['draw', 'foeDraw'], ['discard', 'foeDiscard'], ['count', 'foeCount']]) [this[x], this[y]] = [this[y], this[x]];
    this.myTurn = !this.myTurn; this.over = { win: 'lose', lose: 'win' }[this.over] || this.over;
  }
  snap() { return { ...super.snap(), foeEnergy: this.foeEnergy }; }
  mirror(e) {
    const t = { hitFoe: 'hitMe', foeFaint: 'meFaint', meFaint: 'foeFaint', block: 'foeBlock', play: 'foePlay', swap: 'foeIn', foeIn: 'swap', turn: 'theirTurn', foeTurn: 'pass' }[e.t] || e.t, s = e.s;
    return { ...e, t, foe: !e.foe, s: { active: s.foe, foe: s.active, block: s.foeBlock, foeBlock: s.block, boost: s.foeBoost, foeBoost: s.boost, energy: s.foeEnergy, foeEnergy: s.energy, team: s.foes, foes: s.team } };
  }
  // the same thing, done by the player on the other side of the table
  across(fn) { const mine = this.events; this.events = []; this.flip(); fn(); this.flip(); const ev = this.events.map(e => this.mirror(e)); this.events = mine; this.events.push(...ev); }
  theirs(kind, uid) { let ok; this.across(() => { ok = kind === 'end' ? this.endTurn() : this.play(uid); this.events = ok || []; }); const ev = this.flush(); return ok && ev; }
  total() { return [...this.team, ...this.foes].reduce((n, u) => n + u.hp * 7 + u.burn + u.psn * 3 + u.weak * 5, this.turn * 1000 + this.block + this.foeBlock); } // equal in both games, or something went wrong

  start() { if (this.myTurn) this.beginTurn(); else this.across(() => this.beginTurn()); return this.flush(); }
  pickIntent() { this.intent = null; }
  beginTurn() { super.beginTurn(); if (this.turn === 1) this.energy = this.events.at(-1).s.energy = ENERGY - 1; } // going first costs one energy
  canPlay(c) { return this.myTurn && super.canPlay(c); }
  attackDamage(c) { const n = super.attackDamage(c); return n && this.me.weak ? Math.max(1, Math.round(n / 2)) : n; }
  checkFoe() {
    if (this.over || this.opp.hp > 0) return false;
    const f = this.foe, alive = c => c.owner !== f; Object.assign(this.opp, { burn: 0, psn: 0, weak: 0 }); this.foeCount.fainted++;
    this.foeDraw = this.foeDraw.filter(alive); this.foeDiscard = this.foeDiscard.filter(alive); this.foeHand = this.foeHand.filter(alive);
    this.emit('foeFaint'); this.foeBlock = 0;
    const next = this.foes.findIndex(u => u.hp > 0);
    if (next < 0) { this.over = 'win'; this.emit('over'); } else { this.foe = next; this.emit('foeIn'); }
    return true;
  }
  endTurn() {
    if (this.over || !this.myTurn) return null;
    this.discard.push(...this.hand.filter(c => c.owner >= 0)); this.draw.unshift(...this.hand.filter(c => c.owner < 0)); this.hand = [];
    this.emit('foeTurn'); this.tick(this.me, false); if (this.me.weak) this.me.weak--; this.checkMe();
    if (!this.over && this.turn >= DUEL_TURNS) { // nobody can win: most health left does
      const left = us => us.reduce((n, u) => n + u.hp / u.max, 0), d = left(this.team) - left(this.foes); this.over = Math.abs(d) < .001 ? 'draw' : d > 0 ? 'win' : 'lose'; this.emit('over');
    }
    if (!this.over) { this.myTurn = false; this.across(() => this.beginTurn()); }
    return this.flush();
  }
}
// the same "random" numbers for the same words, on every computer
function rngFrom(words) {
  let h = 1779033703; for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = h << 13 | h >>> 19;
  return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
