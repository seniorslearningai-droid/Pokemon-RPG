// Trading Foldlings with someone you are touching, or with a friend in your room.
// Each player offers one Foldling to one other player (offers/ME) and agrees to the other's exact offer.
// The database accepts a deal (swaps) only while both have agreed, then each game carries out its own half once.
const Trade = {
  open: false, mine: null, offers: new Map(), no: new Map(), seen: new Set(), busy: new Set(), queue: [], note: '',

  get theirs() { return this.offers.get(this.mine?.to || Online.pick) || null; }, // what the friend we are trading with offers us
  node() { return Online.ref(`offers/${Online.uid}`); },
  begin() { // on connecting, and again after every lost connection
    const o = Online, f = o.f; this.mine = null;
    f.remove(this.node()).then(() => { for (const id of S?.pending || []) f.get(o.ref(`swaps/${id}`)).then(s => { if (s.exists()) this.watchDeal(id); else S.pending = S.pending.filter(x => x !== id); }).catch(() => {}); }).catch(() => {}); // a swap we agreed to may have gone through while we were away
    this.watch ||= f.onValue(f.query(o.ref('offers'), f.orderByChild('to'), f.equalTo(o.uid)), s => {
      this.offers = new Map(Object.entries(s.val() || {}).filter(([id, t]) => id !== o.uid && this.valid(t))); this.check(); callsUi(); o.changed();
    }, () => {});
  },
  check() { if (this.iAgree() && this.theyAgree()) this.settle(); },
  dealId() { return (Online.uid < this.mine.to ? [this.mine, this.theirs] : [this.theirs, this.mine]).map(t => t.v).join(''); },
  watchDeal(id) { if (this.seen.has(id)) return; this.seen.add(id); const r = Online.ref(`swaps/${id}`); Online.f.onValue(r, s => this.deal(id, s.val(), r), () => this.seen.delete(id)); },
  valid: t => !!t && typeof t.v === 'string' && Object.hasOwn(SPECIES, t.sp) && Number.isInteger(t.l) && t.l >= 1 && t.l <= MAX_LEVEL && Number.isInteger(t.s) && t.s >= 0 && t.s <= 5,
  iAgree() { return !!this.mine && !!this.theirs && this.mine.ok === this.theirs.v; },
  theyAgree() { return !!this.mine && !!this.theirs && this.theirs.ok === this.mine.v; },

  async put(t) { // null takes the offer back
    try { if (t) { await Online.f.set(this.node(), t); this.mine = t; this.check(); Online.f.onDisconnect(this.node()).remove().catch(() => {}); } else { this.mine = null; await Online.f.remove(this.node()); } this.note = ''; }
    catch { this.note = 'That did not go through. The database rules may need updating.'; } if ($('#friends')) friendsPanel();
  },
  offer(uid) { const m = monOf(uid); if (m && Online.friend) this.put({ to: Online.pick, v: newId(), m: m.uid, sp: m.sp, l: m.lvl, s: m.star, ok: '' }); },
  agree(yes) {
    const t = this.mine, m = t && monOf(t.m); if (!t || !this.theirs) return;
    if (!m || m.sp !== t.sp || m.lvl !== t.l || m.star !== t.s) return this.put(null); // it changed since it was offered
    if (yes) { const id = this.dealId(); S.pending = [...(S.pending || []).filter(x => x !== id), id].slice(-20); save(); this.watchDeal(id); }
    this.put({ ...t, ok: yes ? this.theirs.v : '' });
  },
  settle() { // both games try this; the database keeps the first and refuses the second
    const me = Online.uid, to = this.mine.to, half = (u, t) => ({ u, m: t.m, sp: t.sp, l: t.l, s: t.s }), [a, b] = [[me, this.mine], [to, this.theirs]].sort((x, y) => x[0] < y[0] ? -1 : 1);
    Online.f.set(Online.ref(`swaps/${this.dealId()}`), { a: half(...a), b: half(...b) }).catch(() => {});
  },
  async deal(id, d, ref) {
    const me = Online.uid, f = Online.f, first = d?.a?.u === me; if (!d?.a || !d.b || !(first || d.b.u === me) || d.done?.[me] || this.busy.has(id)) return;
    // Our own copy may show a deal before the database has accepted it, so ask first: this is refused unless the deal is real.
    this.busy.add(id); try { await f.set(f.child(ref, `seen/${me}`), true); this.queue.push({ id, give: first ? d.a : d.b, get: first ? d.b : d.a, done: () => f.set(f.child(ref, `done/${me}`), true).catch(() => {}) }); this.tick(); } catch { /* not a real deal */ } this.busy.delete(id);
  },
  tick() {
    if (!S) return; if (this.mine && this.open && !$('#friends')) { this.open = false; this.put(null); } // closing the window takes your offer back
    while (!B && this.queue.length) this.swap(this.queue.shift()); // never in the middle of a battle
  },
  swap({ id, give, get, done }) {
    [give, get] = [give, get].map(x => ({ ...x, sp: RETIRED[x.sp] || x.sp }));
    const did = S.trades ||= [], old = monOf(give.m); if (did.includes(id)) return done();
    let line = give.sp; while (old && line && line !== old.sp) line = SPECIES[line].evoTo; // it may have grown up in the meantime
    if (!old || !line || !this.valid({ v: '', ...get })) return done(); // a deal from an older saved game
    const spot = S.team.indexOf(old.uid); S.mons = S.mons.filter(x => x !== old); S.team = S.team.filter(u => u !== old.uid);
    const r = addMon(get.sp, get.l), u = r.mon.uid; if (!r.dupe) r.mon.star = get.s;
    if (spot >= 0 && (!r.dupe || !S.team.includes(u))) { S.team = S.team.filter(x => x !== u); S.team.splice(spot, 0, u); } // it takes the empty place on your team
    S.pending = (S.pending || []).filter(x => x !== id); did.push(id); if (did.length > 200) did.shift(); save(); done(); if (this.mine) this.put(null); this.open = false; sfx('caught');
    const who = esc(Online.person(get.u)?.name || 'Your friend'), name = SPECIES[get.sp].name;
    if ($('#friends') || modalEl.hidden) modal(`<h2>${name} joins you!</h2><div class="center">${monCard(r.mon, { cls: 'shine', spin: 1 })}</div><p>${who} now looks after your ${SPECIES[old.sp].name}.${r.dupe ? ` You already had a ${name}, so your bond grew to ${r.mon.star} of 5 stars.` : ''}</p><div class="row">${btn('home2', 'Wonderful', 'main')}</div>`);
    else toast(`Trade complete: ${name} joins you!`);
  },

  panel() {
    const f = Online.friend, on = f?.on && Online.live, a = this.mine, b = this.theirs, card = t => t ? monCard({ sp: t.sp, lvl: t.l, star: t.s }) : '<div class="tradeslot">Nothing yet</div>', who = esc(f?.name || 'Your friend');
    const say = !on ? `${who} is away right now.` : !a ? 'Choose a Foldling to offer.' : !b ? `Waiting for ${who} to offer a Foldling.` : this.iAgree() ? `You agreed. Waiting for ${who} to agree.` : this.theyAgree() ? `${who} agreed. Do you?` : 'Look carefully, then agree if you are both happy.';
    const mine = a ? '' : `<div class="grid">${[...team(), ...S.mons.filter(x => !S.team.includes(x.uid))].map(x => monCard(x, { act: on ? 'tradePick' : '' })).join('')}</div>`;
    return `<h2>Trade with ${who}</h2><div class="tradebox"><section><h3>You give</h3>${card(a)}</section><b aria-hidden="true">⇄</b><section><h3>You get</h3>${card(b)}</section></div>
      ${b && S.mons.some(x => x.sp === b.sp && x.uid !== a?.m) ? `<p><b>You already have a ${SPECIES[b.sp].name}.</b> This one would raise its bond instead of adding a second.</p>` : ''}<p role="status">${say}</p>
      <div class="row">${a && b ? this.iAgree() ? btn('tradeNo', 'Wait, I changed my mind') : btn('tradeYes', 'Agree to swap', 'main', '', !on) : ''}${a ? btn('tradeClear', 'Offer a different one') : ''}${btn('tradeBack', 'Back')}</div>${mine}`;
  },
};
acts.trade = id => { if (Trade.mine && Trade.mine.to !== id) Trade.put(null); Online.choose(id); Online.view = ''; Trade.open = true; Trade.note = ''; friendsPanel(); };
acts.tradePick = uid => Trade.offer(+uid);
acts.tradeYes = () => Trade.agree(true); acts.tradeNo = () => Trade.agree(false); acts.tradeClear = () => Trade.put(null);
acts.tradeBack = () => { Trade.open = false; if (Trade.mine) Trade.put(null); acts.room(); };
setInterval(() => Trade.tick(), 500);
