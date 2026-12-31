// Playing with a friend: room codes and gifts, through Firebase.
// Firebase is only downloaded when someone opens Friends, so solo play still works offline.
const FIREBASE = {
  apiKey: 'AIzaSyAXKDE1lZcxl3J2VdXoHv4PRM4Fpb4bJnk', authDomain: 'wildfold.firebaseapp.com', databaseURL: 'https://wildfold-default-rtdb.firebaseio.com',
  projectId: 'wildfold', storageBucket: 'wildfold.firebasestorage.app', messagingSenderId: '1020679073936', appId: '1:1020679073936:web:0293de55db5be7af55e815',
};
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0 or 1, which look alike
const GIFT_MAX = { coins: 500, charm: 10, item: 3 };     // most in one gift; the database rules check these too

const Online = {
  state: 'off', // off, busy, waiting (alone in a room), together
  code: '', uid: '', friend: null, live: false, stops: [],

  async start() {
    if (this.db) return;
    const [a, u, d] = await Promise.all(['app', 'auth', 'database'].map(m => import(`${SDK}firebase-${m}.js`)));
    const site = a.initializeApp(FIREBASE), who = await u.signInAnonymously(u.getAuth(site));
    this.uid = who.user.uid; this.f = d; this.db = d.getDatabase(site);
    d.onValue(d.ref(this.db, '.info/connected'), s => { this.live = !!s.val(); if (this.live && this.code) this.arrive(); this.changed(); });
  },
  at(path = '') { return this.f.ref(this.db, `rooms/${this.code}${path}`); },

  async create() {
    await this.start();
    this.code = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => CODE_LETTERS[n % 32]).join('');
    await this.f.set(this.at(), { host: this.uid, created: this.f.serverTimestamp() });
    this.enter();
  },
  async join(code) {
    await this.start(); this.code = code;
    // Members may read the room. Anyone else has to take the empty guest seat first.
    let mine = false; try { mine = (await this.f.get(this.at('/host'))).exists(); } catch { /* not a member yet */ }
    if (!mine) await this.f.set(this.at('/guest'), this.uid);
    this.enter();
  },
  enter() {
    S.room = this.code; save(); this.state = 'waiting'; this.arrive();
    this.stops = [
      this.f.onValue(this.at('/players'), s => {
        const all = s.val() || {}, id = Object.keys(all).find(k => k !== this.uid), was = this.friend?.on;
        this.friend = id ? { id, ...all[id] } : null; this.state = this.friend ? 'together' : 'waiting';
        if (this.friend?.on && !was) { toast(`${this.friend.name} is here!`); sfx('win'); }
        this.changed();
      }, () => this.leave()),
      this.f.onChildAdded(this.f.query(this.at('/gifts'), this.f.orderByChild('to'), this.f.equalTo(this.uid)), s => this.receive(s.key, s.val())),
    ];
  },
  arrive() { // the database marks us as away by itself if the page closes
    const me = this.at(`/players/${this.uid}`), name = String(S.name).trim().slice(0, 20) || 'Friend';
    this.f.onDisconnect(this.f.child(me, 'on')).set(false).catch(() => {}); this.f.set(me, { name, on: true }).catch(() => {});
  },
  leave() {
    this.stops.forEach(f => f()); this.stops = [];
    if (this.code && this.db) this.f.set(this.at(`/players/${this.uid}/on`), false).catch(() => {});
    this.code = ''; this.friend = null; this.state = 'off'; this.changed();
  },

  // Gifts leave your bag first and come back if the database refuses them.
  async send(kind, k, n) {
    if (!this.friend?.on || !this.live || !Gifts.can(kind, k, n)) return false;
    Gifts.add(kind, k, -n); save();
    try { await this.f.set(this.f.push(this.at('/gifts')), { from: this.uid, to: this.friend.id, kind, k, n, at: this.f.serverTimestamp() }); return true; } catch { Gifts.add(kind, k, n); save(); return false; }
  },
  // A gift is noted in the save before it is cleared from the room, so it can never count twice.
  receive(id, g) {
    const got = S.gifts ||= [];
    if (!got.includes(id) && Gifts.valid(g)) {
      Gifts.add(g.kind, g.k, g.n); got.push(id); if (got.length > 200) got.shift(); save(); sfx('caught');
      toast(`🎁 ${this.friend?.name || 'Your friend'} sent you ${Gifts.text(g.kind, g.k, g.n)}!`);
    }
    this.f.remove(this.at(`/gifts/${id}`)).catch(() => {}); this.changed();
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

// --- the Friends window -----------------------------------------------------------
function friendsPanel(note = '') {
  const o = Online, f = o.friend, typed = $('#code')?.value || '', y = modalEl.scrollTop, held = modalEl.contains(document.activeElement) ? document.activeElement.dataset : null, done = btn('close', 'Close', 'main'); let body;
  if (o.state === 'busy') body = '<p>Connecting…</p>';
  else if (o.state === 'off') body = `<p>Play with one friend. One of you makes a room, and the other types in its code.</p><div class="row">${btn('roomNew', 'Make a room', 'main')}${S.room ? btn('roomBack', `Go back to ${S.room}`) : ''}</div>
    <p><label>Friend's code <input id="code" maxlength="6" autocomplete="off" spellcheck="false" value="${esc(typed)}"></label> ${btn('roomJoin', 'Join')}</p>`;
  else {
    const line = (kind, k, icon, name, steps) => { const own = Gifts.own(kind, k); return own ? `<li><span class="sic">${icon}</span><span><b>${name}</b><small>You own ${own}</small></span>${steps.map(n => btn('gift', `Give ${n}`, '', `${kind}:${k}:${n}`, !f?.on || !o.live || own < n)).join('')}</li>` : ''; };
    body = `<p>Room code <b class="code">${o.code}</b></p><p>${!o.live ? 'Connection lost. Trying again…' : !f ? 'Waiting for your friend to join. Tell them the code.' : f.on ? `<b>${esc(f.name)}</b> is here. Choose a gift to send.` : `<b>${esc(f.name)}</b> is away right now.`}</p>
      ${f ? `<ul class="shop">${line('coins', 'coins', '🪙', 'Coins', [10, 50])}${Object.keys(CHARMS).map(k => line('charm', k, charmIcon(k), CHARMS[k].name, [1])).join('')}${Object.keys(ITEMS).map(k => line('item', k, ITEMS[k].icon, ITEMS[k].name, [1])).join('')}</ul>` : ''}<div class="row">${btn('roomLeave', 'Leave room')}</div>`;
  }
  modal(`<div id="friends"><h2>Friends</h2>${note ? `<p class="note" role="alert">${note}</p>` : ''}${body}<div class="row">${done}</div></div>`, 'wide');
  modalEl.scrollTop = y; if (held?.act) modalEl.querySelector(`[data-act="${held.act}"][data-arg="${held.arg}"]`)?.focus({ preventScroll: true });
}
async function roomTry(go, sorry) {
  if (Online.state === 'busy') return; Online.state = 'busy'; friendsPanel();
  try { await go(); if ($('#friends')) friendsPanel(); }
  catch (e) { console.warn('Friends:', e.code || e.message); Online.code = ''; Online.state = 'off'; if ($('#friends')) friendsPanel(/PERMISSION/i.test(e.code || e.message) ? sorry : 'Could not connect. Check the internet and try again.'); }
}
const joinRoom = c => roomTry(() => Online.join(c), 'That room was not found, or it already has two players.');
acts.friends = () => friendsPanel();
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
addEventListener('pagehide', () => { if (Online.db) Online.f.goOffline(Online.db); });
addEventListener('pageshow', e => { if (e.persisted && Online.db) Online.f.goOnline(Online.db); });
