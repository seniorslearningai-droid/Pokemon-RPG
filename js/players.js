// Who else is playing right now, in any world: the button in the top left, and the window with a small picture of where each player is.
// It looks at every world once in a while instead of listening to them all, which would be far too many messages.
const Players = {
  all: new Map(), last: -1e9, busy: false, ready: false, photos: new Map(), shooting: false,
  list() { const now = performance.now(); return S?.solo ? [] : [...this.all.values()].filter(p => now - p.at < SILENT).sort((a, b) => (b.area === S.area) - (a.area === S.area) || a.area - b.area || a.name.localeCompare(b.name)); },
  label() {
    const n = this.list().length, [text, more] = !S ? ['', ''] : S.solo ? ['Hidden', ''] : !this.ready || !Online.live ? ['…', ''] : [`${n} other${n === 1 ? '' : 's'}`, ' playing'];
    return `<i class="${n ? 'on' : ''}"></i>👥 ${text}<span>${more}</span>${S && !S.solo && Watch.by.size ? ` 👀 ${Watch.by.size}` : ''}`;
  },
  button() { return `<button class="btn" id="online" data-act="players" title="See who else is playing">${this.label()}</button>`; },
  async look() {
    const o = Online, now = performance.now(); if (this.busy || !S || S.solo || document.hidden) return;
    if (!o.db) { if (now > o.retryAt) { o.retryAt = now + 30000; o.start().catch(() => {}); } return; } if (!o.live) return;
    this.busy = true; const fresh = now - this.last > SILENT; this.last = now; // after a long break, start again
    try {
      const f = o.f, worlds = await Promise.all(AREAS.map((_, i) => f.get(f.query(o.ref(`world/${i}`), f.limitToLast(60))).then(s => s.val() || {}, () => null)));
      const next = new Map(), at = performance.now();
      worlds.forEach((w, area) => {
        if (!w) { for (const p of this.all.values()) if (p.area === area) next.set(p.id, p); return; } // that world did not answer: keep what we knew
        for (const [id, q] of Object.entries(w)) {
          if (id === o.uid || !Object.hasOwn(SPECIES, q.sp) || ![q.x, q.z, q.y].every(Number.isFinite)) continue;
          const sig = JSON.stringify([area, q]), was = !fresh && this.all.get(id); // players who stay silent have gone, see beat() in online.js
          next.set(id, { id, area, ...o.room(q), z: q.z, yaw: q.y, sp: q.sp, name: typeof q.n === 'string' && q.n.trim() ? q.n.slice(0, 20) : 'Player', sig, at: was && was.sig === sig ? was.at : at });
        }
      });
      this.all = next; this.ready = true;
    } finally { this.busy = false; this.show(); }
  },
  fit() { const t = app.querySelector('.top'), h = t ? Math.ceil(t.getBoundingClientRect().height) + 'px' : ''; if (h && document.body.style.getPropertyValue('--bar') !== h) document.body.style.setProperty('--bar', h); }, // what hangs below the top bar follows its height
  show() {
    this.fit();
    const b = $('#online'), t = this.label(); if (b && b.innerHTML !== t) b.innerHTML = t;
    if ($('#players')) this.panel();
  },
  spot: p => [p.area, p.inside, Math.round(p.x), Math.round(p.z), p.sp].join(),
  row(p) { const a = AREAS[p.area], pic = this.photos.get(p.id)?.url; return `<li data-id="${esc(p.id)}"><span class="photo" style="--s1:${a.sky[0]};--s2:${a.sky[1]};--g:${a.ground}">${pic ? `<img alt="${esc(p.name)} in ${a.name}" src="${pic}">` : art(p.sp)}</span><span><b>${esc(p.name)}</b><span>${a.leader.icon} ${a.name}${p.inside ? `, in the ${gyms(a)[p.inside - 1]?.gym || 'gym'}` : ''}</span><small>World ${p.area + 1}${p.area === S.area ? ', the same as you' : ''}. Playing as ${SPECIES[p.sp].name}</small></span>${Watch.can() ? btn('watch', 'Watch', 'main', esc(p.id)) : ''}</li>`; },
  panel() {
    const l = this.list(), box = $('#players'), body = S.solo ? '<p>You are hiding from other players, so you can’t see them either.</p>' : !this.ready || !Online.live ? '<p>Looking for other players…</p>' : l.length ? `<ul class="shop">${l.slice(0, 20).map(p => this.row(p)).join('')}</ul>${l.length > 20 ? `<p>And ${l.length - 20} more.</p>` : ''}` : '<p>Nobody else is playing right now. Invite a friend!</p>', eyes = !S.solo && Watch.by.size ? `<p>👀 Watching you: ${[...Watch.by.values()].slice(0, 8).map(esc).join(', ')}</p>` : '';
    if (!box) modal(`<div id="players"><h2>Playing now</h2><div id="here"></div><div class="row">${S.solo ? btn('showMe', 'Show other players') : ''}${btn('close', 'Close', 'main')}</div></div>`);
    const here = $('#here'); if (here.was !== eyes + body) { const y = modalEl.scrollTop; here.innerHTML = here.was = eyes + body; modalEl.scrollTop = y; }
    this.shoot();
  },
  async shoot() { // takes the pictures one at a time, so the game keeps running
    if (this.shooting || !World) return; this.shooting = true; let done = 0;
    try {
      for (const p of this.list().slice(0, 20)) {
        const k = this.spot(p); if (this.photos.get(p.id)?.k === k) continue;
        await new Promise(r => setTimeout(r, 60)); if (!$('#players')) return;
        this.photos.set(p.id, { k, url: World.photo(p, this.list().filter(q => q.id !== p.id && q.area === p.area && q.inside === p.inside)) }); done++;
        const li = [...modalEl.querySelectorAll('#here li')].find(x => x.dataset.id === p.id); if (li) li.outerHTML = this.row(p);
      }
    } catch (e) { console.warn('Photo:', e.message); } finally { this.shooting = false; }
    for (const id of this.photos.keys()) if (!this.all.has(id)) this.photos.delete(id);
  },
};
addEventListener('resize', () => Players.fit());
new MutationObserver(() => Players.fit()).observe(app, { childList: true });
acts.players = () => { Players.panel(); Players.look(); };
acts.showMe = () => { S.solo = false; save(); closeModal(); Players.show(); acts.players(); };
setInterval(() => { if (performance.now() - Players.last > ($('#players') ? 3000 : 10000)) Players.look(); else Players.show(); }, 1000);
