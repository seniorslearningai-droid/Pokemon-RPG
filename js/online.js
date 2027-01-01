// Playing online, through Firebase: everyone sees everyone else walking around, and players who touch, or share a room code, can send gifts, trade (js/trade.js) and duel (js/duel.js).
// If Firebase cannot be reached the game carries on as a solo game.
const FIREBASE = {
  apiKey: 'AIzaSyAXKDE1lZcxl3J2VdXoHv4PRM4Fpb4bJnk', authDomain: 'wildfold.firebaseapp.com', databaseURL: 'https://wildfold-default-rtdb.firebaseio.com',
  projectId: 'wildfold', storageBucket: 'wildfold.firebasestorage.app', messagingSenderId: '1020679073936', appId: '1:1020679073936:web:0293de55db5be7af55e815',
};
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0 or 1, which look alike
const GIFT_MAX = { coins: 500, charm: 10, item: 3 };     // most in one gift; the database rules check these too

const BEAT = 15000, SILENT = 45000;                       // we say we are still here this often, and hide players not heard from for this long

const Online = {
  state: 'off', // off, busy, room
  friends: new Map(), pick: '', pickName: '', view: '', // everyone else in our room, and the one we are giving to or trading with
  get friend() { return this.pick ? this.person(this.pick) || { id: this.pick, name: this.pickName || 'Player', on: false } : null; },
  person(id) { // someone in our room, or someone walking around in our area
    const f = this.friends.get(id), q = this.crowd.get(id), near = !!q && performance.now() - q.at < SILENT;
    return f?.on ? { sp: q?.sp, ...f, id } : near ? { id, name: this.nameOf(id), on: true, area: this.area, sp: q.sp } : f ? { ...f, id } : null;
  },
  choose(id) { this.pick = id; this.pickName = this.nameOf(id); },
  code: '', uid: '', live: false, stops: [],
  crowd: new Map(), area: null, sent: null, sentAt: 0, mute: false, retryAt: 0, unwatch: null, // everyone in our area, and what we last told them

  start() { return this.starting ||= this.connect().catch(e => { this.starting = null; throw e; }); },
  async connect() {
    const [a, u, d] = await Promise.all(['app', 'auth', 'database'].map(m => import(`${SDK}firebase-${m}.js`)));
    const site = a.initializeApp(FIREBASE), who = await u.signInAnonymously(u.getAuth(site));
    this.uid = who.user.uid; this.f = d; this.db = d.getDatabase(site);
    d.onValue(d.ref(this.db, '.info/connected'), s => { this.live = !!s.val(); if (this.live) this.begin(); if (this.live && this.code) this.arrive(); if (this.live && this.area !== null) this.stand(); this.changed(); });
  },
  ref(path) { return this.f.ref(this.db, path); },
  begin() {
    Trade.begin(); Duels.begin(); Watch.begin();
    this.gifts ||= this.f.onChildAdded(this.ref(`gifts/${this.uid}`), s => this.receive(s.ref, s.key, s.val()), () => { this.gifts = null; });
  },
  at(path = '') { return this.f.ref(this.db, `rooms/${this.code}${path}`); },

  async create() {
    await this.start();
    this.code = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => CODE_LETTERS[n % 32]).join('');
    await this.f.set(this.at(), { host: this.uid, created: this.f.serverTimestamp() });
    await this.arrive(); this.enter();
  },
  async join(code) {
    await this.start(); this.code = code;
    await this.arrive(); // refused if there is no such room
    this.enter();
  },
  enter() {
    S.room = this.code; save(); this.state = 'room'; let first = true;
    this.stops = [
      this.f.onValue(this.at('/players'), s => {
        const all = s.val() || {}, was = this.friends; delete all[this.uid]; this.friends = new Map(Object.entries(all));
        const here = [...this.friends].filter(([id, f]) => f.on && !was.get(id)?.on).map(([, f]) => f.name);
        if (here.length) { toast(here.length > 1 ? `${here.length} friends are here!` : `${here[0]} is here!`); if (!first) sfx('win'); } first = false;
        this.changed();
      }, () => this.leave()),
      this.f.onChildAdded(this.f.query(this.at('/gifts'), this.f.orderByChild('to'), this.f.equalTo(this.uid)), s => this.receive(s.ref, s.key, s.val()), () => {}), // from games not refreshed yet
    ];
    this.stops.push(this.f.onChildAdded(this.at('/deals'), s => Trade.deal(s.key, s.val(), s.ref), () => {}));
  },
  arrive() { // the database marks us as away by itself if the page closes
    const me = this.at(`/players/${this.uid}`), name = this.myName();
    const here = this.f.set(me, { name, on: true, ...(this.area === null ? {} : { area: this.area }) });
    here.then(() => this.f.onDisconnect(this.f.child(me, 'on')).set(false)).catch(() => {}); // only after our entry exists, or the rules refuse it
    return here;
  },
  leave() {
    if (Trade.mine) Trade.put(null); Trade.open = false; this.stops.forEach(f => f()); this.stops = [];
    if (this.code && this.db) this.f.set(this.at(`/players/${this.uid}/on`), false).catch(() => {});
    this.code = ''; this.friends = new Map(); this.pick = this.view = ''; this.state = 'off'; this.changed();
  },

  // --- everyone playing now ---
  // Called on every frame of the walking world: shares where we are and returns who else is here.
  walk(me) {
    if (S.solo) return [];
    const now = performance.now(), r = n => Math.round(n * 100) / 100;
    if (!this.db) { if (now > this.retryAt) { this.retryAt = now + 30000; this.start().catch(() => {}); } return []; }
    if (this.mute) return [];
    if (this.area !== me.area) this.goTo(me.area);
    const p = { g: !!me.inside, x: r(me.x + (me.inside === 2 ? 30 : 0)), z: r(me.z), y: r(Math.atan2(Math.sin(me.yaw), Math.cos(me.yaw))), sp: team()[0].sp, n: this.myName() }, o = this.sent;
    if (this.live && now - this.sentAt > 200 && (!o || Object.keys(p).some(k => p[k] !== o[k]))) { this.sent = p; this.sentAt = now; this.tilt = false; this.f.set(this.mine(), p).catch(() => this.refused()); }
    return [...this.crowd.values()].filter(q => q.inside === me.inside && now - q.at < SILENT).slice(0, 20); // at most 20 others at once
  },
  room: w => w.g && w.x > 15 ? { inside: 2, x: w.x - 30 } : { inside: w.g ? 1 : 0, x: w.x }, // which gym; the second one travels as x + 30, because the database only knows inside or outside
  mine() { return this.f.ref(this.db, `world/${this.area}/${this.uid}`); },
  stand() { this.sent = null; this.f.onDisconnect(this.mine()).remove().catch(() => {}); }, // the database removes us by itself if the page closes
  beat() { // a tiny turn is enough to tell everyone we are still here, also while we stand still, battle or pause
    if (!this.sent || !this.live || this.mute || document.hidden) return;
    this.tilt = !this.tilt; this.f.set(this.mine(), { ...this.sent, y: this.sent.y + (this.tilt ? .01 : 0) }).catch(() => {});
  },
  refused() { this.goAway(); this.mute = true; }, // the rules said no: stop asking and play on alone
  goTo(area) {
    this.goAway(); this.area = area; this.stand(); if (this.code) this.arrive();
    const f = this.f, q = f.query(f.ref(this.db, `world/${area}`), f.limitToLast(60)), crowd = this.crowd = new Map(); // some may be silent
    const see = s => {
      const w = s.val(); if (s.key === this.uid) return;
      if (w && Object.hasOwn(SPECIES, w.sp) && [w.x, w.z, w.y].every(Number.isFinite)) crowd.set(s.key, { id: s.key, ...this.room(w), z: w.z, yaw: w.y, sp: w.sp, name: typeof w.n === 'string' ? w.n.slice(0, 20) : '', at: performance.now() }); else crowd.delete(s.key);
    };
    const stops = [f.onChildAdded(q, see, () => this.refused()), f.onChildChanged(q, see), f.onChildRemoved(q, s => crowd.delete(s.key))]; this.unwatch = () => stops.forEach(x => x());
  },
  goAway() {
    this.unwatch?.(); this.unwatch = null; this.crowd = new Map(); if (this.area === null || !this.db) return;
    this.f.onDisconnect(this.mine()).cancel().catch(() => {}); this.f.remove(this.mine()).catch(() => {}); this.area = this.sent = null;
  },
  myName: () => String(S.name).trim().slice(0, 20) || 'Player',
  nameOf(id) { return this.friends.get(id)?.name || this.crowd.get(id)?.name || 'Player'; }, // the name they typed at the start of their game

  // Gifts leave your bag first and come back if the database refuses them.
  async send(kind, k, n) {
    if (!this.friend?.on || !this.live || !Gifts.can(kind, k, n)) return false;
    Gifts.add(kind, k, -n); save();
    try { await this.f.set(this.f.push(this.ref(`gifts/${this.friend.id}`)), { from: this.uid, kind, k, n, at: this.f.serverTimestamp() }); return true; } catch { Gifts.add(kind, k, n); save(); return false; }
  },
  // A gift is noted in the save before it is cleared from the room, so it can never count twice.
  receive(ref, id, g) {
    const got = S.gifts ||= [];
    if (!got.includes(id) && Gifts.valid(g)) {
      Gifts.add(g.kind, g.k, g.n); got.push(id); if (got.length > 200) got.shift(); save(); sfx('caught');
      toast(`🎁 ${this.person(g.from)?.name || 'A friend'} sent you ${Gifts.text(g.kind, g.k, g.n)}!`);
    }
    this.f.remove(ref).catch(() => {}); this.changed();
  },
  changed() { refreshPurse(); if ($('#friends')) friendsPanel(); },
};

const Gifts = {
  own: (kind, k) => kind === 'coins' ? S.coins : kind === 'charm' ? S.charms[k] || 0 : S.items[k] || 0,
  valid: g => !!g && Number.isInteger(g.n) && g.n > 0 && g.n <= (GIFT_MAX[g.kind] || 0) && (g.kind === 'coins' ? g.k === 'coins' : Object.hasOwn(g.kind === 'charm' ? CHARMS : ITEMS, g.k)),
  can: (kind, k, n) => Gifts.valid({ kind, k, n }) && Gifts.own(kind, k) >= n,
  add(kind, k, n) {
    if (kind === 'coins') S.coins += n; else if (kind === 'charm') S.charms[k] = (S.charms[k] || 0) + n;
    else if (n > 0) for (let i = 0; i < n; i++) gainItem(k);
    else { S.items[k] += n; while (S.eq.filter(x => x === k).length > S.items[k]) S.eq.splice(S.eq.lastIndexOf(k), 1); } // a card you gave away leaves your deck
  },
  text: (kind, k, n) => kind === 'coins' ? `${n} coins` : `${n} ${(kind === 'charm' ? CHARMS : ITEMS)[k].name}${n > 1 ? 's' : ''}`,
};

function refreshPurse() { // updates the numbers without redrawing the screen
  if (!S) return; const old = app.querySelectorAll('.top .purse'); if (!old.length) return;
  const t = document.createElement('template'); t.innerHTML = topbar(); t.content.querySelectorAll('.purse').forEach((p, i) => old[i]?.replaceWith(p));
}

function giftList(f) {
  const line = (kind, k, icon, name, steps) => { const own = Gifts.own(kind, k); return own ? `<li><span class="sic">${icon}</span><span><b>${name}</b><small>You own ${own}</small></span>${steps.map(n => btn('gift', `Give ${n}`, '', `${kind}:${k}:${n}`, !f.on || !Online.live || own < n)).join('')}</li>` : ''; };
  return `<p>${!Online.live ? 'Connection lost. Trying again…' : f.on ? 'Choose a gift to send.' : `${esc(f.name)} is away right now.`}</p>
    <ul class="shop">${line('coins', 'coins', '🪙', 'Coins', [10, 50])}${Object.keys(CHARMS).map(k => line('charm', k, charmIcon(k), CHARMS[k].name, [1])).join('')}${Object.keys(ITEMS).map(k => line('item', k, itemArt(k), ITEMS[k].name, [1])).join('')}</ul><div class="row">${btn('room', 'Back')}</div>`;
}
// --- the Friends window -----------------------------------------------------------
function friendsPanel(note = '') {
  const o = Online, f = o.friend, typed = $('#code')?.value || '', y = modalEl.scrollTop, held = modalEl.contains(document.activeElement) ? document.activeElement.dataset : null, done = btn('close', 'Close', 'main'); let body;
  if (Trade.open && f) { body = Trade.panel(); note ||= Trade.note; }
  else if (o.view && f) body = giftList(f);
  else if (o.state === 'busy') body = '<p>Connecting…</p>';
  else if (o.state === 'off') body = `<p><b>Close by:</b> walk right up to another player to duel, trade or give a gift.</p><p><b>From anywhere:</b> one of you makes a room and everyone else types in its code. Any number of friends can join.</p><div class="row">${btn('roomNew', 'Make a room', 'main')}${S.room ? btn('roomBack', `Go back to ${S.room}`) : ''}</div>
    <p><label>Friend's code <input id="code" maxlength="6" autocomplete="off" spellcheck="false" value="${esc(typed)}"></label> ${btn('roomJoin', 'Join')}</p>`;
  else {
    const all = [...o.friends], here = all.filter(([, x]) => x.on), away = all.filter(([, x]) => !x.on);
    body = `<p>Room code <b class="code">${o.code}</b></p><p>${!o.live ? 'Connection lost. Trying again…' : here.length ? 'Choose a friend to duel, trade with or give a gift to.' : all.length ? 'Your friends are away right now.' : 'Waiting for friends to join. Tell them the code.'}</p>
      ${here.length ? `<ul class="shop pals">${here.map(([id, x]) => `<li><span><b>${esc(x.name)}</b><small>${Duels.asks.get(id)?.t ? 'Wants to duel you!' : Trade.offers.has(id) ? 'Wants to trade with you!' : AREAS[x.area] ? `Exploring ${AREAS[x.area].name}` : 'Playing now'}</small></span>${btn('duelWith', 'Duel', Duels.asks.get(id)?.t ? 'main' : '', id, !o.live)}${btn('trade', 'Trade', Trade.offers.has(id) ? 'main' : '', id, !o.live)}${btn('gifts', 'Give', '', id, !o.live)}${Watch.can() ? btn('watch', 'Watch', '', id, !o.live) : ''}</li>`).join('')}</ul>` : ''}
      ${away.length ? `<p class="away">Away: ${away.slice(0, 12).map(([, x]) => esc(x.name)).join(', ')}${away.length > 12 ? ` and ${away.length - 12} more` : ''}</p>` : ''}<div class="row">${btn('roomLeave', 'Leave room')}</div>`;
  }
  modal(`<div id="friends">${Trade.open && f ? '' : `<h2>${o.view && f ? `Gifts for ${esc(f.name)}` : 'Friends'}</h2>`}${note ? `<p class="note" role="alert">${note}</p>` : ''}${body}<p class="crowd">${S.solo ? 'Other players are hidden, and they cannot see you.' : `You can see other people who are playing. They see your lead Foldling and your name, ${esc(o.myName())}, and they can watch you play.`} ${btn('crowd', S.solo ? 'Show other players' : 'Hide other players')}</p><div class="row">${done}</div></div>`, 'wide');
  modalEl.scrollTop = y; if (held?.act) modalEl.querySelector(`[data-act="${held.act}"][data-arg="${held.arg}"]`)?.focus({ preventScroll: true });
}
async function roomTry(go, sorry) {
  if (Online.state === 'busy') return; Online.state = 'busy'; friendsPanel();
  try { await go(); if ($('#friends')) friendsPanel(); }
  catch (e) { console.warn('Friends:', e.code || e.message); Online.code = ''; Online.state = 'off'; if ($('#friends')) friendsPanel(/PERMISSION/i.test(e.code || e.message) ? sorry : 'Could not connect. Check the internet and try again.'); }
}
const joinRoom = c => roomTry(() => Online.join(c), 'That room was not found. Check the code and try again.');
acts.friends = () => { Online.view = ''; if (Trade.open) { Trade.open = false; if (Trade.mine) Trade.put(null); } friendsPanel(); };
acts.room = () => { const o = Online, far = o.friends.has(o.pick); o.view = ''; if (far) friendsPanel(); else closeModal(); }; // back to the room, or to the person in front of you
acts.gifts = id => { Trade.open = false; Online.choose(id); Online.view = 'gifts'; friendsPanel(); };
acts.crowd = () => { S.solo = !S.solo; if (S.solo) Online.goAway(); save(); friendsPanel(); };
acts.roomNew = () => roomTry(() => Online.create(), 'The room could not be made. The database rules may not be set up yet.');
acts.roomBack = () => joinRoom(S.room);
acts.roomJoin = () => { const c = $('#code').value.trim().toUpperCase(); if (/^[A-HJ-NP-Z2-9]{6}$/.test(c)) joinRoom(c); else friendsPanel('A code has 6 letters and numbers.'); };
acts.roomLeave = () => { Online.leave(); friendsPanel(); };
acts.gift = async arg => {
  const [kind, k, n] = arg.split(':'), to = Online.friend?.name;
  const ok = await Online.send(kind, k, +n); if (ok) { sfx('flip'); toast(`You sent ${to} ${Gifts.text(kind, k, +n)}.`); }
  refreshPurse(); if ($('#friends')) friendsPanel(ok ? '' : 'That gift did not go through, so you still have it.');
};
// Browsers may keep a closed page asleep, so hang up at once and reconnect if the player comes back to it.
// Say goodbye ourselves first: a step sent just before closing can otherwise reach the database after it has removed us.
addEventListener('pagehide', () => {
  const o = Online; if (!o.db) return;
  if (o.area !== null) o.f.remove(o.mine()).catch(() => {}); if (o.code) o.f.set(o.at(`/players/${o.uid}/on`), false).catch(() => {});
  o.f.goOffline(o.db);
});
setInterval(() => Online.beat(), BEAT); document.addEventListener('visibilitychange', () => Online.beat());
addEventListener('pageshow', e => { if (e.persisted && Online.db) Online.f.goOnline(Online.db); });
