// Watching another player live: their walking, their wild levels and their battles, in a window or full screen.
// Whoever watches writes watch/THEM/ME = my name. Only then does the other game send what it shows, to show/THEM, a few times a second.
// Everything that arrives was written by another computer, so it is checked before it is used.
const Watch = {
  by: new Map(), ring: [], count: 0, battle: 0, b: null, s: null, puts: {}, told: '', // being watched
  on: null, // watching: { id, name, list of the last messages, what is on screen now }

  // --- being watched ---
  begin() { // on connecting, and again after every lost connection
    const o = Online, f = o.f, mine = o.ref(`show/${o.uid}`); this.told = ''; f.onDisconnect(mine).remove().catch(() => {});
    this.stop ||= f.onValue(o.ref(`watch/${o.uid}`), s => {
      const was = this.by; this.by = new Map(Object.entries(s.val() || {}).filter(([id, n]) => id !== o.uid && typeof n === 'string').map(([id, n]) => [id, n.slice(0, 20)]));
      if (!S?.solo) for (const [id, n] of this.by) if (!was.has(id)) toast(`👀 ${n} is watching you play!`);
      this.told = ''; if (!this.by.size) f.remove(mine).catch(() => {}); Players.show();
    }, () => { this.stop = null; });
    if (this.on) this.join();
  },
  note(k, a) { if (B) { this.same(); if (k === 'put') this.puts[a[0]] = [a[1], a[2] || 1]; this.ring.push([++this.count, k, ...a.map(x => x ?? 0)]); if (this.ring.length > 9) this.ring.shift(); } },
  same() { if (this.b !== B) { this.b = B; this.battle++; this.ring = []; this.puts = {}; this.s = null; } },
  moves: P => P.v > .4 ? P.run > .5 ? 2 : 1 : 0, // standing, walking or running
  state() { // what is on our screen, as small as possible
    const r = n => Math.round(n * 100) / 100, sp = team()[0].sp;
    if (B) {
      this.same(); const s = this.s; if (!s) return null; const u = (x, m, block, boost) => [m.sp, m.lvl, Math.round(x.hp), x.max, block || 0, boost || 0, x.burn || 0, x.psn || 0, x.weak || 0], room = B.kind === 'boss' || (place === 'world' && !!S.pos?.in), a = AREAS[S.area];
      return { k: 'battle', a: S.area, n: this.battle, r: room ? (B.gym || gyms(a)[(+S.pos?.in || 1) - 1] || a).id : '', o: B.kind, w: String(B.who || '').slice(0, 24), log: ($('.log')?.textContent || '').slice(0, 140), p: this.puts, c: this.count,
        me: u(s.team[s.active], B.team[s.active].mon, s.block, s.boost), foe: u(s.foes[s.foe], B.foes[s.foe].mon, s.foeBlock, s.foeBoost), t: s.team.map((x, i) => i === s.active ? 0 : [B.team[i].mon.sp, Math.round(x.hp), x.max]), f: s.foes.map(x => x.hp > 0 ? 1 : 0).join(''), fx: this.ring };
    }
    const L = place === 'wild' && Wilds?.level, P = L ? L.me : place === 'world' && World?.me;
    if (L) { const turning = L.cards.find(c => c.f !== undefined && !c.done); return { k: 'wild', m: this.moves(P), a: L.area, sd: L.seed, sp, x: r(P.x), y: r(P.y), z: r(P.z), yaw: r(P.yaw), t: r(L.t), on: P.on ? 1 : 0, g: [L.coins, L.stars].map(l => l.map(c => c.got ? 1 : 0).join('')).join('|') + '|' + L.cards.map(c => c.done ? 1 : c === turning ? 2 : 0).join(''), up: turning?.sp || '' }; }
    return P ? { k: 'walk', m: this.moves(P), a: S.area, i: S.pos?.in || 0, sp, x: r(P.x), z: r(P.z), yaw: r(P.yaw) } : { k: place === 'watch' ? 'watch' : 'away' };
  },
  send() {
    const o = Online; if (!this.by.size || !S || !o.live) return; const now = S.solo ? null : this.state(), text = now ? JSON.stringify(now) : '';
    if (text === this.told || (!text && !S.solo)) return; this.told = text; (text ? o.f.set(o.ref(`show/${o.uid}`), text) : o.f.remove(o.ref(`show/${o.uid}`))).catch(() => {});
  },

  // --- watching ---
  can: () => !!World && !S.solo,
  join() { const o = Online, w = this.on, me = o.ref(`watch/${w.id}/${o.uid}`); o.f.onDisconnect(me).remove().catch(() => {}); o.f.set(me, o.myName()).catch(() => { if (this.on === w) w.sorry = 'Watching is not switched on yet. The database rules may need updating.'; }); },
  open(id) {
    const o = Online, p = Players.all.get(id), name = p?.name || o.nameOf(id); if (!this.can() || B || this.on || !/^world$|^map$/.test(place)) return; if (!o.live) return toast('Not connected right now.');
    closeModal(); save(); const w = this.on = { id, name, from: place, at: performance.now(), buf: [], shown: '', big: false }; place = 'watch'; World.still();
    app.className = 'watch'; app.innerHTML = `<div class="watchbar"><b><i class="live"></i>Watching ${esc(name)}</b><span id="where" role="status">Connecting…</span><div class="row">${btn('watchBig', this.bigText(), 'main')}${btn('watchEnd', 'Stop watching')}</div></div><div class="screen" id="screen"></div>`;
    this.join(); w.stop = o.f.onValue(o.ref(`show/${id}`), s => this.hear(w, s.val()), () => { w.sorry = 'Watching is not switched on yet. The database rules may need updating.'; });
    this.say(`Connecting to ${name}…`);
  },
  close() {
    const w = this.on, o = Online; if (!w) return; this.on = null; w.stop?.(); const me = o.ref(`watch/${w.id}/${o.uid}`); o.f.onDisconnect(me).cancel().catch(() => {}); o.f.remove(me).catch(() => {});
    if (w.full && isFull()) acts.full(); if (w.shown.startsWith('wild')) Wilds.leave(); Stage.onPlace = null; place = w.from; home();
  },
  bigText() { const on = this.on?.big; return on ? 'Exit full screen' : 'Full screen'; },
  setBig(big) { const w = this.on; if (!w || w.big === big) return; w.big = big; app.classList.toggle('big', big); app.querySelector('[data-act=watchBig]').textContent = this.bigText(); },
  say(text) { const w = this.on; if (w.shown === 'say' + text) return; this.clear(); w.shown = 'say' + text; $('#screen').innerHTML = `<p class="wait">${esc(text)}</p>`; $('#where').textContent = ''; },
  clear() { const w = this.on; if (w.shown.startsWith('wild')) Wilds.leave(); Stage.onPlace = null; },
  check(d) { // is this message something the game could have sent?
    const sp = x => Object.hasOwn(SPECIES, x), num = (...l) => l.every(n => Number.isFinite(n) && Math.abs(n) < 1e6), int = (...l) => l.every(n => Number.isInteger(n) && n >= 0 && n < 1e10);
    if (!d || typeof d !== 'object') return false; if (d.k === 'away' || d.k === 'watch') return true; if (!AREAS[d.a]) return false;
    if (d.k === 'walk' || d.k === 'wild') d.m = [1, 2].includes(d.m) ? d.m : 0;
    if (d.k === 'walk') return sp(d.sp) && num(d.x, d.z, d.yaw) && int(d.i) && d.i <= gyms(AREAS[d.a]).length;
    if (d.k === 'wild') return sp(d.sp) && num(d.x, d.y, d.z, d.yaw, d.t) && int(d.sd) && /^[01]*\|[01]*\|[012]*$/.test(d.g) && (d.up === '' || sp(d.up));
    const unit = u => Array.isArray(u) && u.length === 9 && sp(u[0]) && int(...u.slice(1)) && u[3] > 0, put = p => p === undefined || (Array.isArray(p) && sp(p[0]) && num(p[1]) && p[1] > 0 && p[1] < 4);
    return d.k === 'battle' && int(d.n, d.c) && unit(d.me) && unit(d.foe) && put(d.p?.me) && put(d.p?.foe) && typeof d.log === 'string' && typeof d.w === 'string' && typeof d.r === 'string' && /^[01]{1,9}$/.test(d.f) && Array.isArray(d.t) && d.t.length < 7 && d.t.every(t => t === 0 || (sp(t[0]) && int(t[1], t[2]) && t[2] > 0)) && Array.isArray(d.fx) && d.fx.length < 12 && d.fx.every(Array.isArray);
  },
  hear(w, text) {
    if (this.on !== w) return; if (!text) { if (w.got) { w.got = false; w.gone = performance.now(); } return; }
    let d; try { d = JSON.parse(text); } catch { return; } if (!this.check(d)) return;
    w.got = true; w.gone = 0; w.sorry = ''; try { this.show(w, d); } catch (e) { console.warn('Watch:', e.message); }
  },
  show(w, d) {
    const a = AREAS[d.a], where = d.k === 'walk' ? `${a.leader.icon} ${a.name}${d.i ? `, in the ${gyms(a)[d.i - 1].gym || 'gym'}` : ''}` : d.k === 'wild' ? `${a.leader.icon} Exploring the ${a.name} wilds` : d.k === 'battle' ? `⚔️ ${d.o === 'wild' ? 'Battling a wild Foldling' : `Battling ${d.w || 'a trainer'}`}, ${a.name}` : '';
    if (d.k === 'away') return this.say(`${w.name} is looking at a menu.`); if (d.k === 'watch') return this.say(`${w.name} is watching someone else play.`);
    if (d.k === 'battle') { const key = 'battle' + d.n; if (w.shown !== key) this.field(w, d, key); this.paint(w, d); }
    else {
      const key = [d.k, d.a, d.k === 'walk' ? d.i : d.sd, d.sp].join(' '), now = performance.now(); if (w.shown !== key) w.buf = [];
      if (!w.buf.length || now - w.buf.at(-1).at > 400) w.buf.push({ ...(w.buf.at(-1) || d), at: now - 170 }); // they stood still until now
      w.buf.push({ ...d, at: now }); if (w.buf.length > 12) w.buf.shift();
      if (w.shown !== key) {
        this.clear(); w.shown = key; $('#screen').innerHTML = `<div class="ground" style="--s1:${a.sky[0]};--s2:${a.sky[1]}"></div>`; const el = $('#screen').firstChild, get = () => this.now(w);
        if (d.k === 'walk') World.watch(el, d.a, d.i, d.sp, get, () => Players.list().filter(p => p.id !== w.id && p.area === d.a && p.inside === d.i)); else Wilds.watch(el, d.a, d.sd, d.sp, get);
      }
    }
    if ($('#where').textContent !== where) $('#where').textContent = where;
  },
  now(w) { // where they were a moment ago, smoothly between two messages
    const t = performance.now() - 380, b = w.buf; let i = b.length - 1; while (i > 0 && b[i].at > t) i--; const p = b[i], q = b[i + 1] || p, k = q === p ? 0 : Math.max(0, Math.min(1, (t - p.at) / (q.at - p.at)));
    const jump = Math.hypot(q.x - p.x, q.z - p.z) > 8, mix = n => p[n] === undefined ? 0 : jump ? q[n] : p[n] + (q[n] - p[n]) * k; return { ...p, x: mix('x'), y: mix('y'), z: mix('z'), t: mix('t'), yaw: p.yaw };
  },
  field(w, d, key) { // the same stage as a real battle, without the cards
    this.clear(); w.shown = key; w.seen = d.c; w.plates = {}; const a = AREAS[d.a], in_ = gyms(a).find(g => g.id === d.r) || (d.r && a);
    $('#screen').innerHTML = `<div class="battle g3"><section class="field" style="--s1:${a.sky[0]};--s2:${a.sky[1]};--g:${a.ground}"><div class="log"></div><div class="side me"><div class="slot" id="me"></div><div class="stat" id="mestat"></div></div><div class="side foe"><div class="slot" id="foe"></div><div class="stat" id="foestat"></div><div class="pips" id="pips"></div></div><div class="bench" id="bench"></div></section></div>`;
    placeSides(); Stage.battle($('.field'), in_ ? { ...a, id: in_.id } : a, !!in_);
    for (const s of ['me', 'foe']) { const p = d.p[s] || [d[s][0], 1]; Stage.put(s, p[0], p[1]); if (d[s][2] <= 0) Stage.faint(s); }
  },
  paint(w, d) {
    const side = s => s === 'me' || s === 'foe', dos = { put: (s, sp, big) => Object.hasOwn(SPECIES, sp) && big > 0 && big < 4 && Stage.put(s, sp, big), lunge: (s, ty, far) => { sfx('play'); Stage.lunge(s, ty, far); }, hurt: (s, ty, x, y) => { sfx('hit'); Stage.hurt(s, ty, x, y); }, guard: s => { sfx('block'); Stage.guard(s); }, glow: (s, ty) => { sfx('heal'); Stage.glow(s, ty); }, faint: s => Stage.faint(s), pop: (s, t, c) => pop(s, esc(String(t)).slice(0, 30), /^(crit|good)$/.test(c) ? c : '') };
    for (const [n, k, ...a] of d.fx) if (n > w.seen) { w.seen = n; if (k === 'flee') Stage.flee(); else if (k === 'charm') { if (/^#[0-9a-f]{6}$/i.test(a[0]) && a[1] >= 0 && a[1] < 9 && a[3] > 0 && a[3] < 9000) Stage.charm(a[0], a[1], !!a[2], a[3], !!a[4]); } else if (Object.hasOwn(dos, k) && side(a[0])) try { dos[k](...a); } catch { /* an effect we don't know */ } }
    for (const s of ['me', 'foe']) {
      const [sp, lvl, hp, max, block, boost, burn, psn, weak] = d[s], el = $('#' + s), k = `${sp} ${lvl}`, pc = Math.min(100, 100 * hp / max); if (w.plates[s] !== k) { w.plates[s] = k; el.innerHTML = plate({ sp, lvl, star: 0 }); }
      const bar = el.querySelector('.bar i'); bar.style.width = pc + '%'; bar.className = pc < 25 ? 'low' : pc < 55 ? 'mid' : ''; el.querySelector('.hpnum').textContent = `${hp}/${max}`; $(`#${s}stat`).innerHTML = statHtml({ burn, psn, weak }, block, boost);
    }
    const c = u => ({ hp: u[2], max: u[3], block: u[4], burn: u[6], psn: u[7], weak: u[8] }); Stage.cond({ me: c(d.me), foe: c(d.foe) });
    $('#bench').innerHTML = d.t.map(t => t && `<div class="mini ${t[1] <= 0 ? 'out' : ''}" style="--c:${TYPES[SPECIES[t[0]].type].c}">${art(t[0])}<span class="bar"><i style="width:${Math.min(100, 100 * t[1] / t[2])}%"></i></span></div>`).filter(Boolean).join(''); $('#pips').innerHTML = d.f.length > 1 ? [...d.f].map(f => `<i class="${f === '1' ? '' : 'out'}"></i>`).join('') : '';
    $('.log').textContent = d.log.replace(/\bYou (use|throw)\b/, `${w.name} $1s`).replace('Your move', `${w.name}’s move`);
  },
  tick() {
    this.send(); const w = this.on, t = performance.now(); if (!w) return;
    if (w.sorry) this.say(w.sorry); else if (w.gone && t - w.gone > 2500) this.say(`${w.name} stopped playing, or is hiding from other players.`); else if (!w.got && !w.gone && t - w.at > 9000) this.say(`Nothing to see from ${w.name} yet. They may need to refresh their game, or they are hiding from other players.`);
  },
};
// Notes down what the battle screen does, so that it can be shown again on the screen of whoever is watching.
for (const k of ['put', 'lunge', 'hurt', 'guard', 'glow', 'faint', 'flee', 'charm']) { const was = Stage[k]; if (was) Stage[k] = (...a) => { Watch.note(k, a); return was(...a); }; }
{ const draw = paint, show = pop; paint = s => { if (B) { Watch.same(); Watch.s = s; } draw(s); }; pop = (...a) => { Watch.note('pop', a); show(...a); }; }
acts.watch = id => Watch.open(id);
acts.watchEnd = () => Watch.close();
acts.watchBig = () => { // the picture fills the page, and the page the whole screen where the browser allows it
  const w = Watch.on; if (!w) return; const big = !w.big; Watch.setBig(big); if (canFull && isFull() !== big && (big || w.full)) { w.full = big; acts.full(); }
};
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (Watch.on?.full && !isFull()) { Watch.on.full = false; Watch.setBig(false); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && Watch.on && !isFull() && modalEl.hidden) { if (Watch.on.big) Watch.setBig(false); else Watch.close(); } });
addEventListener('pagehide', () => { const o = Online; if (Watch.on && o.db) o.f.remove(o.ref(`watch/${Watch.on.id}/${o.uid}`)).catch(() => {}); });
setInterval(() => Watch.tick(), 170);
