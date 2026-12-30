// Battle rules. No drawing in here, so battles can also be simulated (see tests/sim.js).

const HAND = 5, ENERGY = 3;
const FOE_POWER = { wild: 1.15, trainer: 1.45, boss: 1.5, giant: 1.5 };
const scale = l => 1 + 0.08 * (l - 1);
const starMul = m => 1 + 0.06 * (m.star || 0);
const maxHp = m => Math.round(SPECIES[m.sp].hp * 1.05 * scale(m.lvl) * starMul(m));
const xpNeed = l => 10 + l * 6;

class Battle {
  constructor({ team, items = [], foes, kind = 'wild', rng = Math.random }) {
    this.rng = rng; this.kind = kind;
    this.team = team.map(m => this.unit(m));
    this.foes = foes.map(m => this.unit(m));
    if (kind === 'boss') this.foes.forEach(f => { f.max = f.hp = Math.round(f.max * 1.15); });
    if (kind === 'giant') this.foes.forEach(f => { f.max = f.hp = f.max * 2; });
    this.active = 0; this.foe = 0; this.turn = 0;
    this.block = 0; this.foeBlock = 0; this.boost = 0;
    this.energy = 0; this.swapped = false; this.over = null;
    this.hand = []; this.discard = []; this.uid = 0; this.events = [];
    this.count = { block: 0, super: 0, swap: 0, status: 0, fainted: 0 };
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
    return { active: this.active, foe: this.foe, block: this.block, foeBlock: this.foeBlock, boost: this.boost,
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
    const mul = FOE_POWER[this.kind] * (f.weak ? 0.5 : 1) * effect(f.sp.type, this.me.sp.type);
    return Math.max(1, Math.round(this.power(f, i.pow) * mul));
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
    const f = this.opp, base = [0, 0.62, 0.46, 0.34, 0.16][f.sp.rarity];
    if (this.over) return Math.min(0.96, base * CHARMS[charm].mult); // already beaten: better stars really count
    const hurt = 1 - f.hp / f.max, status = f.burn || f.psn || f.weak ? 0.1 : 0;
    return Math.min(0.96, (base * (0.45 + 1.15 * hurt) + status) * CHARMS[charm].mult);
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
      if (!this.draw.length) { this.draw = this.shuffle(this.discard); this.discard = []; }
      if (!this.draw.length) return;
      this.hand.push(this.draw.pop());
    }
  }
  pickIntent() {
    const f = this.opp; f.n = (f.n || 0) + 1;
    const r = this.rng();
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
    if (c.owner >= 0) this.discard.push(c); // trainer cards are used up
    if (c.owner >= 0 && c.owner !== this.active) {
      this.active = c.owner; this.swapped = true; this.count.swap++; this.emit('swap');
    }
    const u = this.me, foe = this.opp, item = c.owner < 0;
    this.emit('play', { card: c });
    if (d.pow) this.hitFoe(this.attackDamage(c), effect(u.sp.type, foe.sp.type), u.sp.type);
    if (d.blk) { const b = item ? Math.round(d.blk * scale(u.mon.lvl)) : this.guard(u, d.blk); this.block += b; this.emit('block', { n: b }); }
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
    if (eff > 1) this.count.super++;
    this.emit('hitFoe', { n: n - stopped, stopped, eff, type });
  }
  checkFoe() {
    if (this.over || this.opp.hp > 0) return false;
    this.emit('foeFaint'); this.foeBlock = 0;
    if (this.foe === this.foes.length - 1) { this.over = 'win'; this.emit('over'); }
    else { this.foe++; this.pickIntent(); this.emit('foeIn'); }
    return true;
  }
  throwCharm(charm) {
    if (this.over || this.kind !== 'wild' || this.energy < 1) return null;
    const p = this.catchChance(charm); this.energy--;
    const ok = this.rng() < p;
    const shakes = ok ? 3 : Math.floor(this.rng() * 3);
    this.over = ok ? 'caught' : 'fled'; // one escape and it is gone
    this.emit('charm', { charm, ok, shakes });
    return this.flush();
  }
  // A beaten wild creature can still be befriended, one throw at a time.
  offer(charm) {
    if (this.over !== 'win' || this.kind !== 'wild') return null;
    const ok = this.rng() < this.catchChance(charm);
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
    this.emit('foeMove', { label: i.label });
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
    else { this.active = next; this.emit('swap'); }
  }
}
