// Screens, saving and game flow.
const $ = s => document.querySelector(s);
const app = $('#app'), modalEl = $('#modal');
const SAVE = 'wildfold-save-1';
const pick = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rest = ms => new Promise(r => setTimeout(r, FAST ? 0 : ms)), halted = () => !!document.getElementById('paused');
const wait = async ms => { do { while (halted()) await rest(100); await rest(ms); } while (halted()); }; // battles hold still while the game is paused
let FAST = false; // tests can switch this on to skip animation pauses
// The small number in the corner comes from the address this file was loaded from, so it always tells the truth.
// Raise every ?v= in index.html by one with each release: browsers then fetch the new files instead of using old ones.
const VERSION = new URL(document.currentScript.src).searchParams.get('v') || 'test';
document.body.insertAdjacentHTML('beforeend', `<small id="version">Version ${VERSION}</small>`);
let S = null, B = null, busy = false, acts = {}, binderTab = 'team', draft = null;

// --- saving -----------------------------------------------------------------
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { toast('Could not save on this device'); } };
const noCharms = () => Object.fromEntries(Object.keys(CHARMS).map(k => [k, 0]));
const load = () => { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s) { for (const k in RETIRED) { const to = RETIRED[k]; s.mons.forEach(m => { if (m.sp === k) m.sp = to; }); for (const l of [s.seen, s.caught]) if (l[k]) { l[to] = 1; delete l[k]; } } s.charms = { ...noCharms(), ...s.charms }; s.got ||= Object.fromEntries(s.mons.map(m => [m.sp, 1 + m.star])); /* older saves: every bond star was a catch */ AREAS.forEach((a, i) => { if (gyms(a).every(g => s.badges.includes(g.id))) s.unlocked = Math.max(s.unlocked, Math.min(LAST, i + 1)); }); } return s; /* older saves can cross to newly added worlds */ } catch { return null; } };
function newGame(name, starter) {
  S = { name, next: 1, mons: [], team: [], coins: 60, charms: { ...noCharms(), paper: 6 },
    items: { tonic: 2, notes: 1 }, eq: ['tonic', 'tonic', 'notes'], unlocked: 0, area: 0, badges: [], prog: {}, seen: {}, caught: {}, got: {}, sound: true, tips: {}, starter };
  addMon(starter, 5); save();
}
const monOf = uid => S.mons.find(x => x.uid === uid);
const team = () => S.team.map(monOf);
function addMon(sp, lvl) {
  S.seen[sp] = S.caught[sp] = 1;
  const old = S.mons.find(x => x.sp === sp);
  if (old) { old.star = Math.min(5, old.star + 1); if (lvl > old.lvl) { old.lvl = lvl; old.xp = 0; } return { mon: old, dupe: true }; }
  const mon = { uid: S.next++, sp, lvl, xp: 0, star: 0 };
  S.mons.push(mon); if (S.team.length < 3) S.team.push(mon.uid);
  return { mon };
}
const dexCount = () => Object.keys(S.caught).length;

// --- challenges --------------------------------------------------------------
const prog = a => S.prog[a.id] ||= a.challenges.map(() => 0);
function chVal(a, i) {
  const c = a.challenges[i]; if (c.walk && !World) return c.n; // needs the 3D world
  if (c.ev !== 'have' || prog(a)[i] >= c.n) return Math.min(c.n, prog(a)[i]);
  const v = c.what === 'dex' ? dexCount() : team().some(x => Object.values(SPECIES).some(s => s.evoTo === x.sp)) ? 1 : 0;
  return Math.min(c.n, v);
}
const chDone = (a, i) => chVal(a, i) >= a.challenges[i].n;
const allDone = a => a.challenges.every((_, i) => chDone(a, i));
const beaten = g => S.badges.includes(g.id), cleared = a => gyms(a).every(beaten); // one gym, and every gym of an area
function bump(ev, n = 1, type) {
  if (n) for (const a of gyms(AREAS[S.area])) if (!beaten(a)) a.challenges.forEach((c, i) => {
    if (c.ev !== ev || (c.type && c.type !== type) || chDone(a, i)) return;
    prog(a)[i] = Math.min(c.n, prog(a)[i] + n);
  });
}
function settleChallenges(before) { // pays out anything finished since `before`
  gyms(AREAS[S.area]).forEach((a, k) => a.challenges.forEach((c, i) => {
    if (!before[k][i] && chDone(a, i)) {
      prog(a)[i] = c.n; const coins = 25 + S.area * 10; S.coins += coins; S.charms.paper += 2;
      toast(`Challenge complete: ${c.text}. +${coins} coins, +2 Paper Charms`); sfx('win');
    }
  }));
}
const doneList = () => gyms(AREAS[S.area]).map(a => a.challenges.map((c, i) => chDone(a, i) && prog(a)[i] >= c.n));
function deed(ev, n) { // a challenge met while walking around
  const before = doneList(), open = $('.quest')?.open, stars = $('#stars')?.textContent; bump(ev, n); settleChallenges(before); save();
  app.querySelector('.top').outerHTML = topbar(); $('.quest').outerHTML = questPanel(); $('.quest').open = open; if ($('#stars')) $('#stars').textContent = stars;
}

// --- sound --------------------------------------------------------------------
let ac;
function sfx(k) {
  if (!S || !S.sound || FAST) return;
  const T = { play: [[330, .06]], hit: [[150, .1, 'square']], big: [[110, .16, 'sawtooth'], [80, .14, 'sawtooth']], block: [[420, .05, 'triangle'], [300, .08, 'triangle']],
    heal: [[520, .08], [660, .1]], win: [[523, .1], [659, .1], [784, .2]], lose: [[300, .15], [240, .15], [180, .3]], flip: [[600, .04], [800, .04]], shake: [[220, .06, 'triangle']], caught: [[440, .09], [554, .09], [659, .09], [880, .24]] }[k];
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); let at = ac.currentTime;
    for (const [f, d, w] of T) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = w || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.07, at); g.gain.exponentialRampToValueAtTime(.001, at + d);
      o.connect(g).connect(ac.destination); o.start(at); o.stop(at + d); at += d * .85;
    }
  } catch { /* sound is optional */ }
}

function drumBeat(k) { // one deep, short note
  if (!S?.sound || FAST) return;
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = DRUMS[k][2]; o.type = k > 1 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .08); g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + .32); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .34); } catch { /* sound is optional */ }
}

// --- shared pieces ---------------------------------------------------------------
const btn = (act, label, cls = '', arg = '', off = false) => `<button class="btn ${cls}" data-act="${act}" data-arg="${arg}" ${off ? 'disabled' : ''}>${label}</button>`;
const typeTag = ty => `<span class="tag" style="--c:${TYPES[ty].d}">${TYPES[ty].icon} ${TYPES[ty].name}</span>`;
const stars = n => n ? `<span class="stars" title="Bond ${n}">${'★'.repeat(n)}</span>` : '';
// Full screen: hidden where the browser has no support for it, such as on an iPhone.
const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const fullText = () => { const on = isFull(), tx = on ? 'Exit full screen' : 'Full screen'; return `<svg viewBox="0 0 16 16" role="img" aria-label="${tx}"><path d="${on ? 'M6 1v5H1M10 1v5h5M6 15v-5H1M10 15v-5h5' : 'M1 6V1h5M10 1h5v5M1 10v5h5M10 15h5v-5'}" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>${tx}</span>`; };
const fullBtn = () => canFull ? btn('full', fullText()) : '';
const eyesText = () => { const tx = S.eyes ? '3rd person' : '1st person'; return `<svg viewBox="0 0 16 16" role="img" aria-label="${tx}"><path d="M1 8c3.5-5.5 10.5-5.5 14 0-3.5 5.5-10.5 5.5-14 0z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="2.4" fill="currentColor"/></svg><span>${tx}</span>`; };
const eyesBtn = () => World ? btn('eyes', eyesText()) : '';
const pauseBtn = (cls = '') => btn('pause', '<svg viewBox="0 0 16 16" role="img" aria-label="Pause"><path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" fill="currentColor"/></svg><span>Pause</span>', cls);
const soundText = () => { const tx = S.sound ? 'Sound on' : 'Sound off'; return `<i role="img" aria-label="${tx}">${S.sound ? '🔊' : '🔇'}</i><span>${tx}</span>`; };
const charmIcon = k => `<i class="${CHARMS[k].star ? 'star' : 'charm'}" style="--c:${CHARMS[k].c}"></i>`;
function monCard(mon, { cls = '', act = '', hp, spin } = {}) {
  const sp = SPECIES[mon.sp], ty = TYPES[sp.type], mx = maxHp(mon);
  const tag = act ? 'button' : 'div';
  return `<${tag} class="mon ${cls} r${sp.rarity}" style="--c:${ty.c};--d:${ty.d}" ${act ? `data-act="${act}" data-arg="${mon.uid || mon.sp}"` : ''}>
    <span class="mon-top"><b>${sp.name}</b><span>Lv ${mon.lvl}</span></span>
    <span class="mon-art" ${spin ? `data-spin="${mon.sp}"` : ''}>${art(mon.sp)}</span>
    ${hp ? `<span class="bar"><i style="width:100%"></i></span><span class="mon-low"><span class="hpnum">${mx}/${mx}</span><span>${ty.icon}</span></span>`
      : `<span class="mon-low"><span>♥ ${mx}</span><span>${ty.icon} ${ty.name}</span></span>`}${stars(mon.star)}</${tag}>`;
}
function modal(html, cls = '') {
  modalEl.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`; modalEl.hidden = false;
  if (Stage.ok) modalEl.querySelectorAll('[data-spin]').forEach(el => Stage.spin(el, el.dataset.spin));
  modalEl.querySelector('button:not(:disabled), input')?.focus({ preventScroll: true });
}
const closeModal = () => { modalEl.hidden = true; modalEl.innerHTML = ''; };
const ask = (html, buttons, cls) => new Promise(res => {
  modal(html + `<div class="row">${buttons.map(([v, label, c]) => btn('answer', label, c || '', v)).join('')}</div>`, cls);
  acts.answer = v => { closeModal(); res(v); };
});
function toast(msg) {
  const d = document.createElement('div'); d.textContent = msg; $('#toasts').append(d); setTimeout(() => d.remove(), 4200);
}
function effText(d, val) { // val(kind, base) gives the live number when known
  const v = val || ((k, n) => n), a = [];
  if (d.pow) a.push(`Hit ${v('pow', d.pow)}`);
  if (d.blk) a.push(`Shield ${v('blk', d.blk)}`);
  if (d.heal) a.push(`Heal ${v('heal', d.heal)}`);
  if (d.cleanse) a.push('Cure burn, poison and weaken');
  if (d.healPct) a.push(`Heal ${Math.round(d.healPct * 100)}%`);
  if (d.healAll) a.push(`Heal your whole team ${Math.round(d.healAll * 100)}%`);
  if (d.burn) a.push(`Burn ${d.burn}`);
  if (d.psn) a.push(`Poison ${d.psn}`);
  if (d.weak) a.push(`Weaken ${d.weak}`);
  if (d.boost) a.push(`Power +${d.boost}`);
  if (d.energy) a.push(`Energy +${d.energy}`);
  if (d.draw) a.push(`Draw ${d.draw}`);
  if (d.revive) a.push(`Wake a fainted friend`);
  return a.join('<br>');
}

// --- title and starter ---------------------------------------------------------------
function title() {
  const old = load();
  app.className = Stage.ok ? 'title g3' : 'title'; app.innerHTML = `
    <div class="title-cards" aria-hidden="true">${['narlet', 'cindram', 'acornip'].map((s, i) => `<div class="tc t${i}">${monCard({ sp: s, lvl: 5, star: 0 })}</div>`).join('')}</div>
    <h1>Wildfold</h1><p>Unfold a partner. Befriend the wild. Climb to the Crown.</p>
    <div class="row">${old ? btn('resume', `Continue as ${esc(old.name)}`, 'main') : ''}${btn('begin', old ? 'New game' : 'Start your journey', old ? '' : 'main')}${fullBtn()}</div>`;
  if (Stage.ok) { $('.title-cards').className = 'backdrop'; $('.backdrop').innerHTML = ''; Stage.onPlace = null; Stage.trio($('.backdrop'), ['narlet', 'cindram', 'acornip'], false); }
}
acts.resume = () => { S = load(); home(); };
acts.begin = async () => {
  if (load() && await ask('<h2>Start over?</h2><p>Your current save will be replaced once you choose a partner.</p>', [['no', 'Keep my save', 'main'], ['yes', 'Start over']]) !== 'yes') return;
  starter();
};
const STARTERS = {
  acornip: 'Steady and stubborn. Heals while it fights. Good for a calm first journey.',
  cindram: 'Warm wool, hot temper. Hits hard and leaves foes burning.',
  narlet: 'Small horn, big plans. Shields and strikes in the same breath.',
};
const shuffled = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const backCard = (act, i) => `<button class="back" data-act="${act}" data-arg="${i}" aria-label="Face-down card ${i + 1}"></button>`;
// Partners are dealt face down in a random order. The card you turn over is yours.
function starter() {
  if (Stage.ok) return starter3();
  const ids = shuffled(Object.keys(STARTERS)); let sel = null; app.className = 'starter';
  const draw = () => {
    app.innerHTML = `<h1>Turn over your first partner</h1><p>Three cards, face down. The one you turn over is yours for the whole journey.</p>
    <div class="starters">${ids.map((s, i) => sel === null || sel === s ? `<div class="pickme ${sel ? 'on' : ''}">${sel ? monCard({ sp: s, lvl: 5, star: 0 }) + `<p>${STARTERS[s]}</p>` : backCard('choose', i)}</div>` : '').join('')}</div>
    <form id="go"><label>Your name <input id="nm" maxlength="14" autocomplete="off" placeholder="Robin"><small> Other players can see this name.</small></label>
    <button class="btn main" ${sel ? '' : 'disabled'}>${sel ? `Set off with ${SPECIES[sel].name}` : 'Turn over a card'}</button></form>`;
    $('#go').onsubmit = ev => { ev.preventDefault(); if (!sel) return; newGame($('#nm').value.trim() || 'Robin', sel); sfx('caught'); home(); help(); };
  };
  acts.choose = i => { if (sel) return; const nm = $('#nm').value; sel = ids[i]; sfx('flip'); draw(); $('#nm').value = nm; }; draw();
}
function starter3() {
  const ids = shuffled(Object.keys(STARTERS)); let sel = null; app.className = 'starter g3';
  app.innerHTML = `<div class="backdrop" id="line"></div><div class="over"><h1>Turn over your first partner</h1><p>Three cards, face down. The one you turn over is yours.</p></div>
    ${ids.map((s, i) => `<button class="pick3" data-act="choose" data-arg="${i}" aria-label="Face-down card ${i + 1}"><b>Card ${i + 1}</b></button>`).join('')}
    <form id="go"><p id="about">Tap a card to turn it over.</p><label>Your name <input id="nm" maxlength="14" autocomplete="off" placeholder="Robin"><small> Other players can see this name.</small></label><button class="btn main" disabled>Turn over a card</button></form>`;
  const bs = [...app.querySelectorAll('.pick3')];
  Stage.onPlace = (m, w, h) => bs.forEach((b, i) => { b.style.left = m[i][0] + '%'; b.style.top = Math.min(h - 14, m[i][1] / 100 * h) + 'px'; });
  Stage.trio($('#line'), ids, true);
  acts.choose = async i => {
    if (sel) return; sel = ids[i]; Stage.choose(+i); sfx('flip'); bs.forEach(b => { b.disabled = true; }); $('#about').textContent = 'Who will it be?';
    await wait(660); if (!$('#go')) return; const sp = SPECIES[sel], go = $('#go .btn'); sfx('caught');
    bs[i].classList.add('on'); bs[i].innerHTML = `<b>${sp.name}</b><span>${TYPES[sp.type].icon} ${TYPES[sp.type].name}</span>`; bs[i].setAttribute('aria-label', sp.name);
    $('#about').textContent = `${sp.name}! ${STARTERS[sel]}`; go.disabled = false; go.textContent = `Set off with ${sp.name}`;
  };
  $('#go').onsubmit = ev => { ev.preventDefault(); if (!sel) return; newGame($('#nm').value.trim() || 'Robin', sel); sfx('caught'); home(); help(); };
}
function help() {
  modal(`<h2>How to play</h2><ul class="help">${World ? '<li><b>Walk</b> with the arrow keys or WASD, or tap where you want to go. Hold Shift to run. On a phone, drag to walk and drag further to run. Press E or the red button to talk and enter places.</li><li><b>1st person</b> (or V) lets you see through your Foldling’s eyes. Left and right turn you, and dragging with the mouse looks around.</li><li><b>Explore the wild</b> is a jumping level. Find the face-down cards, turn them over to meet wild Foldlings, and reach the glowing gate for a star. Jump with Space, twice to go higher.</li><li><b>Tall grass</b> hides wild Foldlings. <b>Trainers</b> with a gold gem want a duel. A red gem marks a <b>boss</b>.</li><li><b>Stars</b> catch Foldlings. Walk into one to pick it up. Dim Stars lie near the paths; Bright, Comet and Wonder Stars are harder to find and catch far better. A Wonder Star never misses.</li>' : ''}
    <li><b>Your deck is your team.</b> Up to 3 Foldlings each add their own move cards. Trainer cards join in too.</li>
    <li><b>You get 3 energy a turn.</b> Spend it on cards, then end your turn. The foe’s next move is always shown.</li>
    <li><b>Play a teammate’s card to swap them in.</b> The first swap each turn is free, later swaps cost 1 extra.</li>
    <li><b>Elements matter.</b> ▲ means a strong hit, ▼ a weak one. Whoever is in front takes the foe’s hit.</li>
    <li><b>To catch a wild Foldling,</b> tire it out and throw a charm (1 energy), or beat it and pick a star from the side bar. You get one throw. If it escapes, it runs away and you must find another. Wild Foldlings above level ${CATCH_LEVEL} drop to level ${CATCH_LEVEL} when you try to catch them.</li><li><b>Growing:</b> only Foldlings that battle earn XP, level up and grow up. The highest level is ${MAX_LEVEL}.</li>
    <li><b>Finish an area’s 3 challenges</b> to open its gym. Beat the leader inside to cross to the next area. The last island has two gyms.</li>${canFull ? '<li><b>Full screen:</b> use the button at the top, or press F at any time. Esc goes back.</li>' : ''}<li><b>Other players:</b> walk right up to someone to duel, trade or give them a gift. The Friends button lets you do the same from far away, with a room code.</li><li><b>Pause:</b> use the button at the top, or press P. Press P again to carry on.</li></ul>
    <div class="row">${btn('close', 'Got it', 'main')}</div>`);
}
// Everything of ours stops while this window is open: see halted() here and in stage.js.
acts.pause = () => {
  if (!modalEl.hidden) return;
  modal(`<div id="paused"><h2>Paused</h2><p>Your game will wait right here until you come back.${B?.kind === 'duel' ? ` ${esc(B.who)} will have to wait too.` : place === 'world' && !B && !S.solo ? ' Other players can still walk around.' : ''}</p><div class="row">${btn('close', 'Keep playing', 'main')}</div></div>`);
};
acts.close = closeModal; acts.help = help;

// --- map ---------------------------------------------------------------------------
function topbar() {
  return `<header class="top">${Players.button()}<b class="who">${esc(S.name)}</b><span class="badges">${AREAS.flatMap(gyms).map(g => `<i class="${beaten(g) ? 'got' : ''}" title="${g.leader.badge}">${g.leader.icon}</i>`).join('')}</span>
    <span class="purse">🪙 ${S.coins}</span><span class="purse">${Object.keys(CHARMS).filter(k => S.charms[k] || k === 'paper').map(k => `<span title="${CHARMS[k].name}">${charmIcon(k)}${S.charms[k]}</span>`).join(' ')}</span>
    <nav>${pauseBtn()}${place === 'world' ? btn('map', 'Map') : ''}${btn('binder', 'Cards')}${place === 'world' ? '' : btn('shop', 'Shop')}${btn('friends', 'Friends')}${btn('help', 'Help')}${btn('mute', soundText())}${place === 'world' ? eyesBtn() : ''}${fullBtn()}${btn('restart', 'Restart')}</nav></header>`;
}
// The old save stays until a new partner is picked, so closing the page by mistake loses nothing.
acts.restart = async () => {
  if (await ask(`<h2>Start over?</h2><p>You will pick a new first partner and begin again. Your ${S.mons.length} Foldling${S.mons.length > 1 ? 's' : ''}, badges, coins and stars will be gone for good.</p>`, [['no', 'Keep playing', 'main'], ['yes', 'Start over']]) !== 'yes') return;
  place = World ? 'world' : 'map'; starter();
};
acts.full = async () => {
  const d = document, r = d.documentElement; if (!canFull) return;
  try { await (isFull() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (r.requestFullscreen || r.webkitRequestFullscreen).call(r)); } catch { toast('This browser would not switch to full screen.'); }
};
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => document.querySelectorAll('[data-act=full]').forEach(b => { b.innerHTML = fullText(); }));
acts.eyes = () => { // see through your Foldling's eyes, or from behind it
  S.eyes = !S.eyes; Eyes.reset(); save(); const b = app.querySelector('[data-act=eyes]'); if (b) { b.innerHTML = eyesText(); b.blur(); } sfx('flip');
  if (S.eyes && !S.tips.eyes) { S.tips.eyes = 1; toast(matchMedia('(pointer: coarse)').matches ? 'You see through your Foldling’s eyes. Drag up to walk and sideways to turn.' : 'You see through your Foldling’s eyes. Left and right turn you. Hold the mouse button and drag to look around. V switches back.'); }
};
acts.mute = () => { S.sound = !S.sound; save(); app.querySelector('[data-act=mute]').innerHTML = soundText(); };
function mapSvg() {
  const pts = AREAS.map(a => [a.x * 10, a.y * 4]);
  let d = `M${pts[0]}`; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x, y] = pts[i], mx = (x0 + x) / 2; d += ` C${mx} ${y0} ${mx} ${y} ${x} ${y}`; }
  const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 L-13 0 L0 -34Z" fill="#4f9a56"/><path d="M0 0 L13 0 L0 -34Z" fill="#3c7f49"/></g>`;
  const peak = (x, y, s, a, b, snow) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 L-50 0 L0 -90Z" fill="${a}"/><path d="M0 0 L50 0 L0 -90Z" fill="${b}"/>${snow ? '<path d="M0 -90 L-18 -58 L-6 -64 L0 -54Z" fill="#fff"/><path d="M0 -90 L18 -58 L6 -66 L0 -54Z" fill="#dbe6f2"/>' : ''}</g>`;
  return `<svg viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true"><rect width="1000" height="400" fill="#5fb0c9"/>
    <path d="M0 40 L160 0 L1000 0 L1000 400 L560 400 L520 330 L400 340 L340 400 L0 400Z" fill="#f0dfa9"/><path d="M0 60 L170 10 L1000 0 L1000 385 L590 385 L545 300 L390 300 L320 385 L0 385Z" fill="#9ccc77"/>
    <path d="M150 0 L390 0 L370 180 L200 190Z" fill="#c4a983"/><path d="M500 0 L720 0 L700 170 L520 180Z" fill="#a9adbb"/><path d="M660 200 L880 190 L870 350 L680 360Z" fill="#8677a8"/><path d="M800 0 L1000 0 L1000 190 L830 170Z" fill="#e4ecf5"/>
    <path d="M840 310 L1000 300 L1000 400 L820 400Z" fill="#3f9fb0"/><path d="M530 320 L740 330 L730 400 L520 400Z" fill="#6a4442"/><path d="M230 320 L420 325 L400 400 L220 400Z" fill="#5a4f98"/>
    ${peak(200, 80, .8, '#a58763', '#876b4b')}${peak(330, 70, .7, '#a58763', '#876b4b')}${peak(840, 130, .8, '#b9c8dc', '#93a6c0', 1)}${peak(970, 180, .8, '#b9c8dc', '#93a6c0', 1)}
    ${[[40, 330], [70, 350], [190, 340], [180, 230], [30, 200], [230, 300]].map(([x, y]) => tree(x, y)).join('')}${[[690, 330], [830, 330], [850, 260], [690, 240]].map(([x, y]) => `<g style="filter:hue-rotate(150deg) brightness(.7)">${tree(x, y, 1.2)}</g>`).join('')}
    <path d="M530 70 L530 30 L548 30 L548 50 L570 36 L570 50 L592 36 L592 70Z" fill="#646a7e"/><path d="M400 370 q12 -10 24 0 t24 0 M480 380 q12 -10 24 0 t24 0" stroke="#fff9" stroke-width="4" fill="none"/>
    <path d="${d}" fill="none" stroke="#fff8e6" stroke-width="12" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#c98f5a" stroke-width="4" stroke-dasharray="2 14" stroke-linecap="round"/></svg>`;
}
// "home" is wherever you were last: out walking, or looking at the map.
let place = World ? 'world' : 'map';
const home = () => place === 'wild' && Wilds?.level ? wild() : place === 'map' ? mapScreen() : walk();
acts.map = () => { place = 'map'; mapScreen(); };
acts.walk = () => { place = 'world'; walk(); };

const LINES = ['My cards have been itching for this.', 'You look like someone who shuffles properly.', 'One duel. Loser waters the tall grass.', 'I practised this pose all morning. Ready?', 'Your partner has kind eyes. Mine has better cards.'];
function questPanel() {
  const a = AREAS[S.area], won = cleared(a), all = gyms(a), left = all.flatMap(g => g.challenges.filter((_, i) => !chDone(g, i))).length, names = all.length > 1;
  const aim = g => beaten(g) ? '' : g.challenges.some((_, i) => !chDone(g, i)) ? names ? '' : 'Finish the challenges to open the gym.' : S.gym?.[g.id] ? `Beat ${g.leader.name} in the ${g.gym || 'gym'}!` : `The ${g.gym || 'gym'} is open. Go inside!`;
  const goal = won ? ((a.id === 'summit' && !S.caught.origarch ? 'Something stirs in the clearing… ' : `${a.leader.badge} earned. `) + (S.area < LAST ? `Cross the bridge to ${AREAS[S.area + 1].name}.` : S.giants?.[a.id] ? 'You have beaten every leader!' : `${GIANTS[a.id].name} waits in the clearing!`)) : all.map(aim).filter(Boolean).join(' ') || 'Each gym opens when its own challenges are done.';
  return `<details class="quest" ${innerWidth > 700 ? 'open' : ''}><summary>${a.name} <b>${won ? '✓' : `${3 * all.length - left}/${3 * all.length}`}</b></summary>${all.map(a => `${names ? `<h4>${a.leader.icon} ${a.gym}${beaten(a) ? ' ✓' : ''}</h4>` : ''}<ul>${a.challenges.map((c, i) => `<li class="${chDone(a, i) ? 'ok' : ''}"><span>${c.text}</span><b>${chDone(a, i) ? '✓' : `${chVal(a, i)}/${c.n}`}</b></li>`).join('')}</ul>`).join('')}<p>${goal}</p><p id="stars"></p></details>`;
}
// Stars hide in new places each time they come back.
function starList(Z) {
  const list = (S.stars ||= {})[Z.a.id] ||= Object.keys(CHARMS).filter(k => CHARMS[k].star).flatMap(k => Array.from({ length: CHARMS[k].n }, () => ({ k, gone: 1 }))), n = S.fought || 0;
  for (const t of list) if (t.gone && n >= (t.back || 0)) { const [x, z] = Z.starSpot(t.k, list.filter(o => !o.gone)); Object.assign(t, { x, z, gone: 0 }); }
  return list;
}
function foundStar(t) {
  const c = CHARMS[t.k]; t.gone = 1; t.back = (S.fought || 0) + c.back; S.charms[t.k]++; save(); sfx(c.star > 2 ? 'caught' : 'flip');
  toast(`${c.name} found! ${c.sure ? 'It never misses: any wild Foldling is yours.' : `Catches ${c.mult}× better than a Paper Charm.`}`);
  app.querySelector('.top').outerHTML = topbar(); const s = $('#stars'); if (s) s.textContent = starsLeft();
}
const DIAL_TIME = 10; // seconds
const starsLeft = () => { const n = (S.stars?.[AREAS[S.area].id] || []).filter(t => !t.gone).length; return n ? `★ ${n} star${n > 1 ? 's' : ''} hidden here` : 'No stars left. More appear as you battle.'; };
function walk(at) {
  B = null; busy = false; settleChallenges(doneList()); const a = AREAS[S.area]; S.beat ||= {}; S.gym ||= {}; S.giants ||= {}; save();
  app.className = 'world'; app.innerHTML = `<div class="ground" id="ground" style="--s1:${a.sky[0]};--s2:${a.sky[1]}"></div>${topbar()}${questPanel()}${/^gym/.test(at) || (!at && S.pos?.in) ? '' : btn('explore', 'Explore the wild', 'main roam')}<div id="tags"></div><div id="stick" hidden><i></i></div><button class="btn main" id="use" data-act="use" hidden></button>`;
  const tags = new Map(), box = $('#tags'), use = $('#use'), st = $('#stick'), giant = GIANTS[a.id];
  const legendary = a.id === 'summit' && S.badges.includes('summit') && !S.caught.origarch;
  let stars = [];
  const Z = World.enter($('#ground'), S.area, {
    others: me => typeof Online === 'undefined' ? [] : Online.walk(me),
    stars: () => stars, star: foundStar, free: () => modalEl.hidden && !busy, lead: () => team()[0].sp, locked: () => S.unlocked <= S.area, rustle: () => { sfx('shake'); tallGrass(); }, use: meet,
    near: n => { use.hidden = !n; if (n) use.innerHTML = `${n.kind === 'player' ? `Meet ${esc(Online.nameOf(n.id))}` : n.verb} <kbd>E</kbd>`; },
    stick: p => { st.hidden = !p; if (p) { st.style.left = p[0] + 'px'; st.style.top = p[1] + 'px'; st.firstChild.style.transform = `translate(${p[2]}px, ${p[3]}px)`; st.classList.toggle('fast', p[4]); } },
    state: n => n.kind === 'giant' ? legendary ? { sp: 'origarch', name: 'Origarch', verb: 'Approach Origarch', mark: '#e9c7ff' } : !giant || S.giants[a.id] ? { gone: true } : { sp: giant.sp, size: giant.size, name: `${giant.name}, Lv ${giant.lvl}`, verb: `Face ${giant.name}`, mark: '#dd5438' }
      : n.kind === 'boss' ? { mark: !beaten(n.g) && S.gym[n.g.id] ? '#dd5438' : null } : n.kind === 'guard' ? { mark: S.gym[n.g.id] ? null : '#efc14a' } : n.kind === 'drums' ? { mark: allDrums() ? null : '#efc14a' } : n.kind === 'lantern' ? { lit: n.n < (S.lamps || 0) } : n.who ? { mark: S.beat[n.who] ? null : '#efc14a' } : n.kind === 'gym' ? { mark: allDone(n.g) && !beaten(n.g) ? '#dd5438' : null } : {},
    dial: t => { // standing on the sundial
      const g = gyms(a).find(g => g.challenges.some(c => c.ev === 'dial')), i = g.challenges.findIndex(c => c.ev === 'dial'); if (chDone(g, i) || beaten(g)) return;
      const left = Math.ceil(DIAL_TIME - t), say = t > .6 ? `Stand still… ${left}` : 'Stand perfectly still'; if (left <= 0) { deed('dial'); use.textContent = 'The sun nods at you'; return; } if (use.textContent !== say) { use.textContent = say; if (t > .6) sfx('flip'); }
    },
    place: (m, w, h) => { for (const [k, t] of tags) if (!m[k]) { t.remove(); tags.delete(k); } for (const k in m) { let t = tags.get(k); if (!t) { t = document.createElement('span'); t.textContent = Z.ents[k]?.name; box.append(t); tags.set(k, t); } if (!Z.ents[k]) { const nm = Online.nameOf(k); const cl = Online.friends.has(k) ? 'pal friend' : 'pal'; if (t.textContent !== nm || t.className !== cl) { t.textContent = nm; t.className = cl; } } t.style.transform = `translate(-50%, -100%) translate(${m[k][0] / 100 * w}px, ${m[k][1] / 100 * h}px)`; } },
  }, at);
  if (Z.inside) $('#stars').remove(); else { stars = starList(Z); save(); $('#stars').textContent = starsLeft(); }
}
acts.use = () => World?.use();
const travel = (i, at) => { S.area = i; S.pos = null; app.classList.add('fade'); sfx('flip'); setTimeout(() => walk(at), FAST ? 0 : 260); };
async function meet(n) {
  if (n.kind === 'player') return acts.hello(n.id);
  const a = AREAS[S.area], g = n.g || a, L = g.leader, won = beaten(g), tell = tx => ask(`<h2>${n.name}</h2><p class="say">${tx}</p>`, [['ok', 'Got it', 'main']]);
  if (n.kind === 'shop') return acts.shop();
  if (n.kind === 'sign') return ask(`<h2>${a.name}</h2><p>${a.blurb}</p>${gyms(a).map(a => `${a.gym ? `<h3>${a.leader.icon} ${a.gym}</h3>` : ''}<ul class="help">${a.challenges.map((c, i) => `<li>${chDone(a, i) ? '✓' : '○'} ${c.text} (${chVal(a, i)}/${c.n})</li>`).join('')}</ul>`).join('')}<p>Wild Foldlings, level ${a.lv.join(' to ')}, hide in the tall grass, and catching stars are hidden all around: look far from the paths, and behind things. Finish all three challenges and the gym will open its doors.${a.second ? ' The sundial is on the sunny side. The lanterns are on the dark side: light one out of order and they all go out.' : ''}</p>`, [['ok', 'Back to it', 'main']]);
  if (n.kind === 'dial') return tell('“Whoever stands still while the sun moves may enter my gym.” Step onto the stone and do not move for 10 seconds.');
  if (n.kind === 'drums') return acts.drums();
  if (n.kind === 'lantern') {
    const all = gyms(a).find(g => g.challenges.some(c => c.ev === 'lamps')), k = S.lamps || 0; if (k > 4) return tell('It burns with soft moonlight.'); if (n.n < k) return toast('This one is already lit.');
    if (n.n === k) { S.lamps = k + 1; sfx(k === 4 ? 'caught' : 'flip'); if (k < 4) toast(`The lantern glows. ${k + 1} of 5`); } else { S.lamps = 0; sfx('lose'); toast(k ? 'Too soon! Every lantern goes dark. Start again with the smallest.' : 'It will not light. A smaller one must go first.'); }
    const i = all.challenges.findIndex(c => c.ev === 'lamps'); if (!beaten(all)) prog(all)[i] = Math.min(4, S.lamps); return deed('lamps', S.lamps === 5 ? 1 : 0);
  }
  if (n.kind === 'gym') { if (!won && !allDone(g)) return tell(`The doors are shut. A note reads: “Come back when all three challenges are done. ${L.name}.”`); app.classList.add('fade'); sfx('flip'); return setTimeout(() => walk('gym' + n.k), FAST ? 0 : 260); }
  if (n.kind === 'exit') { app.classList.add('fade'); sfx('flip'); return setTimeout(() => walk('door' + World.zone.inside), FAST ? 0 : 260); }
  if (n.kind === 'next') return S.unlocked > S.area ? travel(S.area + 1, 'start') : tell(`The bridge is closed. Win the ${L.badge} from ${L.name} to cross.`);
  if (n.kind === 'prev') return travel(S.area - 1, 'east');
  if (n.kind === 'boss') return won || S.gym[g.id] ? acts.leader() : tell(`Nobody reaches me without passing ${g.trainers[2]} first.`);
  if (n.kind === 'giant') {
    if (a.id === 'summit') { if (await ask('<h2>Origarch</h2><p>The first fold watches you without fear. This one can be befriended, if your charms are strong enough.</p>', [['go', 'Step closer', 'main'], ['no', 'Not yet']]) === 'go') acts.legend(); return; }
    return acts.giant();
  }
  const line = LINES[(n.name.length + S.area) % LINES.length], done = n.kind === 'guard' ? S.gym[g.id] : S.beat[n.who];
  if (await ask(`<h2>${n.name}</h2><p class="say">“${n.kind === 'guard' && !done ? `Beat me and you may face ${L.name}.` : done ? 'Back for another round?' : line}”</p>`, [['go', 'Duel!', 'main'], ['no', 'Not now']]) === 'go') acts.trainer(n.who, () => { if (n.kind === 'guard') S.gym[g.id] = 1; else S.beat[n.who] = 1; });
}
addEventListener('pagehide', () => { if (S && app.className === 'world') save(); });

// The Festival Drums play a tune and you play it back. Each tune is one beat longer, and a wrong beat just starts a new one.
const DRUMS = [['Boom', '#d8433c', 98], ['Bom', '#2f7fc4', 147], ['Tak', '#e0a021', 262], ['Ting', '#3f9a54', 440]];
const drumTask = () => { const g = gyms(AREAS[S.area]).find(g => g.challenges.some(c => c.ev === 'drums')); return [g, g.challenges.findIndex(c => c.ev === 'drums')]; };
const allDrums = () => { const [g, i] = drumTask(); return beaten(g) || chDone(g, i); };
acts.drums = () => {
  const [g, i] = drumTask(), c = g.challenges[i], lit = el => { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 260); };
  modal(`<div id="drums"><h2>Festival Drums</h2><p role="status" id="beat"></p><div class="drums">${DRUMS.map(([n, col], k) => `<button class="drum" data-act="beat" data-arg="${k}" style="--c:${col}" disabled><span>${n}</span><small>${k + 1}</small></button>`).join('')}</div><div class="row">${btn('tune', 'Start', 'main')}${btn('close', 'Leave')}</div></div>`);
  const box = $('#drums'), say = t => { $('#beat').textContent = t; }, pads = [...box.querySelectorAll('.drum')], here = () => box.isConnected, go = box.querySelector('[data-act=tune]');
  let tune = [], at = -1; // at: which beat comes next, or -1 while you cannot play
  const ready = (label, text) => { at = -1; pads.forEach(p => { p.disabled = true; }); go.textContent = label; go.disabled = false; go.focus({ preventScroll: true }); say(text); };
  const left = () => c.n - chVal(g, i);
  ready('Start', allDrums() ? 'You know all the tunes. Play one just for fun!' : `Watch and listen, then play the same tune back. ${left()} to go.`);
  acts.tune = async () => {
    if (!here() || go.disabled) return; go.disabled = true; pads.forEach(p => { p.disabled = true; }); at = -1; const long = 4 + Math.min(c.n - 1, chVal(g, i)); tune = [];
    while (tune.length < long) { const k = Math.floor(Math.random() * 4); if (tune.length < 2 || k !== tune.at(-1) || k !== tune.at(-2)) tune.push(k); } // never three the same in a row
    say('Listen…'); await wait(700);
    for (const k of tune) { if (!here()) return; lit(pads[k]); drumBeat(k); await wait(560); }
    if (!here()) return; at = 0; pads.forEach(p => { p.disabled = false; }); pads[0].focus({ preventScroll: true }); say(`Your turn! ${long} beats.`);
  };
  acts.beat = k => {
    if (!here() || at < 0) return; lit(pads[k]); drumBeat(+k);
    if (+k !== tune[at]) { sfx('lose'); return ready('Try a new tune', 'Not quite. Here comes another one.'); }
    if (++at < tune.length) return say(`${at} of ${tune.length}`);
    const was = allDrums(); if (!was) deed('drums'); else sfx('win');
    ready('Play another', was ? 'Perfect!' : allDrums() ? 'Perfect! The whole festival is cheering. You know all the tunes!' : `Perfect! ${left()} to go, and the next one is a beat longer.`);
  };
};

acts.giant = async () => { // the big one in the clearing, beaten once
  const a = AREAS[S.area], g = GIANTS[a.id], name = SPECIES[g.sp].name, top = Math.max(...team().map(x => x.lvl)), pay = 80 + S.area * 40;
  if (await ask(`<h2>${g.name}</h2><p>A giant level ${g.lvl} ${name} ${g.gift ? 'rules this valley. The ground shakes when it breathes' : 'guards this clearing'}. It has ${g.gift ? 'three times' : 'twice'} the usual health and cannot be caught.${g.gift ? ' Leaf and Tide are strong against it.' : ''}${top < g.lvl - 2 ? ' <b>Your team looks too small for this one.</b>' : ''}</p><p>Reward: ${g.gift ? `<b>a level ${g.gift} ${name} of your own</b>, ` : ''}2 Gold Charms and a pile of coins.</p>`, [['go', 'Face the giant', 'main'], ['no', 'Back away']]) !== 'go') return;
  startBattle('giant', [{ sp: g.sp, lvl: g.lvl, star: 0, king: !!g.gift }], `${g.name} rises!`, g.name, () => { S.giants[a.id] = 1; S.charms.gold += 2; S.coins += pay; toast(`${g.name} is beaten! +2 Gold Charms, +${pay} coins`); return g.gift && { ...addMon(g.sp, g.gift), gift: g.gift }; });
};
function mapScreen() {
  B = null; busy = false; const before = doneList(); settleChallenges(before); save();
  const a = AREAS[S.area], crowned = S.badges.includes('summit');
  app.className = 'home'; app.innerHTML = topbar() + `
  <section class="map ${Stage.ok ? 'g3' : ''}">${Stage.ok ? '' : mapSvg()}${AREAS.map((x, i) => `<button class="node ${i === S.area ? 'on' : ''} ${cleared(x) ? 'done' : ''}" style="left:${x.x}%;top:${x.y}%" data-act="area" data-arg="${i}" ${i > S.unlocked ? 'disabled' : ''}><i>${i > S.unlocked ? '🔒' : x.leader.icon}</i><span>${x.name}</span></button>`).join('')}</section>
  <section class="panel"><div class="place"><h2>${a.name}</h2><p>${a.blurb} Wild Foldlings are level ${a.lv.join(' to ')}.</p>
    <div class="acts">${World ? btn('walk', S.pos ? 'Back to walking' : `Walk around ${a.name}`, 'main') : ''}${btn('explore', 'Explore the wild', World ? '' : 'main')}${World ? '' : btn('trainer', 'Trainer duel') + gyms(a).map((g, k) => btn('leader', `${beaten(g) ? 'Rematch' : 'Face'} ${g.leader.name}`, allDone(g) && !beaten(g) ? 'main hot' : '', k + 1, !allDone(g))).join('')}
    ${!World && GIANTS[a.id] && !S.giants?.[a.id] ? btn('giant', `Face ${GIANTS[a.id].name}`) : ''}${!World && crowned && a.id === 'summit' && !S.caught.origarch ? btn('legend', 'Follow the paper trail', 'main hot') : ''}</div></div>
  <div class="chal">${gyms(a).map(a => `<h3>${beaten(a) ? `${a.leader.badge} earned` : a.gym ? `${a.leader.icon} ${a.gym}` : 'Challenges'}</h3><ul>${a.challenges.map((c, i) => `<li class="${chDone(a, i) ? 'ok' : ''}"><span>${c.text}</span><b>${chDone(a, i) ? '✓' : `${chVal(a, i)}/${c.n}`}</b><i style="width:${100 * chVal(a, i) / c.n}%"></i></li>`).join('')}</ul>`).join('')}</div>
  <div class="myteam"><h3>Your team</h3><div>${team().map(x => monCard(x, { cls: 'small', act: 'detail' })).join('')}</div></div></section>`;
  if (Stage.ok) {
    const nodes = [...app.querySelectorAll('.node')];
    Stage.onPlace = m => nodes.forEach((n, i) => { n.style.left = m[i][0] + '%'; n.style.top = m[i][1] + '%'; });
    Stage.map($('.map'), { open: S.unlocked, cur: S.area, lead: team()[0].sp });
  }
}
acts.home = home;
acts.area = i => { if (+i !== S.area) S.pos = null; S.area = +i; mapScreen(); };

// --- encounters ----------------------------------------------------------------------
const rollSpawn = a => { const w = a.spawns.flatMap(s => Array([0, 6, 4, 2][SPECIES[s].rarity]).fill(s)); return pick(w); };
const lvlIn = a => a.lv[0] + Math.floor(Math.random() * (a.lv[1] - a.lv[0] + 1));
// "Explore the wild" is a platformer level: find the face-down cards, turn them over and catch who is there.
acts.explore = () => {
  if (!Wilds) return tallGrass(); const a = AREAS[S.area], used = new Set();
  Wilds.make(S.area, Array.from({ length: 4 }, () => { let sp; for (let i = 0; i < 12; i++) { sp = rollSpawn(a); if (!used.has(sp)) break; } used.add(sp); return { sp, lvl: lvlIn(a) }; }));
  place = 'wild'; closeModal(); app.classList.add('fade'); sfx('flip'); setTimeout(wild, FAST ? 0 : 240);
};
function wildBar() {
  const L = Wilds.level; return `<header class="top"><b class="who">${L.F.name}</b><span class="purse">🪙 ${S.coins}</span><span class="purse">${Object.keys(CHARMS).filter(k => S.charms[k] || k === 'paper').map(k => `<span title="${CHARMS[k].name}">${charmIcon(k)}${S.charms[k]}</span>`).join(' ')}</span><span class="purse">Cards found ${L.cards.filter(c => c.done).length}/${L.cards.length}</span><nav>${pauseBtn()}${eyesBtn()}${fullBtn()}${btn('leave', 'Leave')}</nav></header>`;
}
function wild() {
  B = null; busy = false; const L = Wilds.level, a = AREAS[L.area], bar = () => { app.querySelector('.top').outerHTML = wildBar(); }; settleChallenges(doneList()); save();
  app.className = 'world wild'; app.innerHTML = `<div class="ground" id="ground" style="--s1:${a.sky[0]};--s2:${a.sky[1]}"></div>${wildBar()}${S.tips.wild ? '' : '<p class="hint" id="hint"><b>Move</b> with the arrow keys or WASD, or drag. Hold <b>Shift</b> or drag further to run. <b>Jump</b> with Space or a tap, and again in mid-air to go higher. Turn over the cards, then reach the glowing gate.</p>'}${S.tips.wild && !S.tips['c-' + a.id] ? `<p class="hint" id="hint"><b>${L.F.name}.</b> ${L.F.hint}</p>` : ''}<div id="stick" hidden><i></i></div><button class="btn main" id="jump" aria-label="Jump">Jump</button>`;
  const st = $('#stick'); $('#jump').onpointerdown = e => { e.preventDefault(); Wilds.jump(); }; if ($('#hint')) setTimeout(() => $('#hint')?.remove(), 12000);
  Wilds.enter($('#ground'), L, {
    free: () => modalEl.hidden, lead: () => team()[0].sp, sound: sfx, note: toast,
    stick: p => { st.hidden = !p; if (p) { st.style.left = p[0] + 'px'; st.style.top = p[1] + 'px'; st.firstChild.style.transform = `translate(${p[2]}px, ${p[3]}px)`; st.classList.toggle('fast', p[4]); } },
    coin: () => { S.coins += 2 + S.area; sfx('block'); bar(); }, star: k => { S.charms[k]++; sfx('caught'); toast(`${CHARMS[k].name} found! Catches ${CHARMS[k].mult}× better than a Paper Charm.`); bar(); save(); },
    meet: c => { c.done = true; S.tips.wild = S.tips['c-' + a.id] = 1; startBattle('wild', [{ sp: c.sp, lvl: c.lvl, star: 0 }], `A wild ${SPECIES[c.sp].name} unfolds!`); },
    goal: async () => {
      const coins = 20 + S.area * 12, q = Math.random(), k = q < .08 ? 'wonder' : q < .35 ? 'comet' : 'bright'; S.coins += coins; S.charms[k]++; S.tips.wild = 1; const before = doneList(); bump('wilds'); settleChallenges(before); save(); const left = L.cards.filter(c => !c.done).length; await wait(700);
      const v = await ask(`<h2>You made it!</h2><p>The gate gives you ${coins} coins and a ${CHARMS[k].name}.${left ? ` ${left} card${left > 1 ? 's are' : ' is'} still face down back there.` : ' You turned over every card!'}</p>`, [['again', 'Explore another level', 'main'], ['no', 'Back to walking']]);
      if (v === 'again') acts.explore(); else acts.leave();
    },
  });
}
acts.leave = () => { place = 'world'; save(); Wilds.leave(); walk(); };
// Tall grass still deals three cards on the spot.
const tallGrass = () => {
  const a = AREAS[S.area]; const used = new Set();
  const cards = [0, 1, 2].map(() => {
    if (Math.random() < .12 && !used.has('gift')) { used.add('gift'); return { gift: true }; }
    let sp; for (let i = 0; i < 12; i++) { sp = rollSpawn(a); if (!used.has(sp)) break; } used.add(sp); return { sp, lvl: lvlIn(a) };
  });
  modal(`<h2>Something rustles…</h2><p>Three cards, face down. Turn one over and see who is there.</p><div class="tracks">${cards.map((c, i) => backCard('flip', i)).join('')}</div><div class="row">${btn('close', 'Head back')}</div>`, 'wide');
  acts.flip = async i => {
    const c = cards[i], all = [...modalEl.querySelectorAll('.back')], el = all[i]; acts.flip = () => {}; sfx('flip');
    modalEl.querySelector('.row').remove(); all.forEach(b => { b.disabled = true; if (b !== el) b.classList.add('fade'); }); el.classList.add('turn'); await wait(230);
    const face = document.createElement('div'); face.className = 'face-up'; face.innerHTML = c.gift ? '<div class="gift"><i>🎁</i><b>Lost satchel</b></div>' : monCard({ sp: c.sp, lvl: c.lvl, star: 0 }); el.replaceWith(face);
    modalEl.querySelector('p').textContent = c.gift ? 'Someone dropped this.' : `It’s a wild ${SPECIES[c.sp].name}!`; await wait(1000);
    if (c.gift) {
      const coins = 25 + S.area * 15, k = Math.random() < .3 ? 'silver' : 'paper', n = k === 'paper' ? 3 : 1; S.coins += coins; S.charms[k] += n; save();
      await ask(`<h2>Lost satchel</h2><p>Inside: ${coins} coins and ${n} ${CHARMS[k].name}${n > 1 ? 's' : ''}.</p>`, [['ok', 'Lucky!', 'main']]); return home();
    }
    closeModal(); startBattle('wild', [{ sp: c.sp, lvl: c.lvl, star: 0 }], `A wild ${SPECIES[c.sp].name} unfolds!`);
  };
};
acts.trainer = (name, onWin) => { // acts.duelWith, in duel.js, is a duel with another player
  const a = AREAS[S.area], n = S.area > 2 ? 3 : 2, who = name || pick(a.trainers);
  startBattle('trainer', Array.from({ length: n }, () => ({ sp: pick(a.spawns.filter(s => s !== 'bubblob')), lvl: lvlIn(a), star: 0 })), `${who} wants to duel!`, who, onWin);
};
acts.leader = async k => { // k: which gym, or the one we are standing in
  const g = gyms(AREAS[S.area])[(+k || S.pos?.in || 1) - 1], L = g.leader;
  const go = await ask(`<h2>${L.name}</h2><p class="say">“${L.say}”</p><div class="foes">${L.team.map(([sp, lvl]) => monCard({ sp, lvl, star: 0 }, { cls: 'small' })).join('')}</div>${L.items ? `<p>${L.name} also carries ${[...new Set(L.items)].map(k => `${L.items.filter(x => x === k).length} ${ITEMS[k].name}s ${ITEMS[k].icon}`).join(' and ')}.</p>` : ''}`, [['go', 'Accept the duel', 'main'], ['no', 'Not yet']], 'wide');
  if (go === 'go') startBattle('boss', L.team.map(([sp, lvl]) => ({ sp, lvl, star: 0 })), `${L.name} steps forward.`, L.name, null, null, g);
};
acts.legend = () => startBattle('wild', [{ sp: 'origarch', lvl: 48, star: 0 }], 'The first fold. Origarch looks at you.');

// --- battle screen -----------------------------------------------------------------------
function placeSides() { // keeps the name plates above the fighters
  const sides = { me: $('.side.me'), foe: $('.side.foe') };
  Stage.onPlace = (m, w, h) => { for (const k in m) { const el = sides[k], half = el.offsetWidth / 2 + 6; el.style.left = Math.max(half, Math.min(w - half, m[k][0] / 100 * w)) + 'px'; el.style.top = Math.max(el.offsetHeight + (w < 700 ? 82 : 46), m[k][1] / 100 * h) + 'px'; } };
}
async function startBattle(kind, foes, intro, who, onWin, made, gym) {
  foes.forEach(f => S.seen[f.sp] = 1); save(); closeModal();
  B = made || new Battle({ team: team(), items: S.eq, foes, foeItems: gym?.leader.items, kind }); S.fought = (S.fought || 0) + 1; B.who = who; B.onWin = onWin; B.gym = gym; const a = AREAS[S.area], indoor = kind === 'boss' || (place === 'world' && !!S.pos?.in);
  app.className = Stage.ok ? 'battle g3' : 'battle'; app.innerHTML = `<section class="field" style="--s1:${a.sky[0]};--s2:${a.sky[1]};--g:${a.ground}">
    <div class="log" role="status" aria-live="polite">${intro}</div>${pauseBtn('hold')}${btn('flee', kind === 'wild' ? 'Run away' : 'Give up', 'flee')}
    <div class="side me"><div class="slot" id="me"></div><div class="stat" id="mestat"></div><div class="bench" id="bench"></div></div>
    <div class="side foe"><div class="intent" id="intent"></div><div class="slot" id="foe"></div><div class="stat" id="foestat"></div><div class="pips" id="pips"></div></div></section>
    <section class="tray"><div class="left"><div class="orb" id="orb"></div><small id="piles"></small></div><div class="hand" id="hand"></div>
    <div class="right">${btn('end', 'End turn <kbd>Shift</kbd>', 'main')}<div id="charms"></div></div></section>`;
  if (Stage.ok) {
    placeSides();
    $('.field').append($('#bench')); Stage.battle($('.field'), indoor ? { ...a, id: (gym || gyms(a)[(+S.pos?.in || 1) - 1] || a).id } : a, indoor);
  }
  const ev = B.start(); shown = { me: null, foe: null }; paint(ev[0].s); hand(); await wait(500);
  if (!S.tips.battle) { S.tips.battle = 1; save(); log('Click a card to play it. Match your shield to the hit shown above the foe.'); }
}
let shown = {};
const log = tx => { const el = $('.log'); if (el) el.textContent = tx; };
const STAT = { burn: ['🔥', 'Burn: takes damage each turn'], psn: ['☠️', 'Poison: takes damage each turn'], weak: ['💫', 'Weakened: hits for half'] };
const statHtml = (u, block, boost) => (block ? `<span class="shield" title="Shield">🛡️ ${block}</span>` : '') + (boost ? `<span title="Extra power this battle">💪 +${boost}</span>` : '')
  + Object.keys(STAT).filter(k => u[k]).map(k => `<span title="${STAT[k][1]}">${STAT[k][0]} ${u[k]}</span>`).join('');
const plate = mon => { const sp = SPECIES[mon.sp], mx = maxHp(mon); return `<div class="plate" style="--c:${TYPES[sp.type].c};--d:${TYPES[sp.type].d}"><span class="mon-top"><b>${TYPES[sp.type].icon} ${sp.name}</b><span>Lv ${mon.lvl}</span></span><span class="bar"><i style="width:100%"></i></span><span class="hpnum">${mx}/${mx}</span></div>`; };
function paint(s) {
  for (const [side, i, list, us] of [['me', s.active, B.team, s.team], ['foe', s.foe, B.foes, s.foes]]) {
    const slot = $('#' + side); if (!slot) return;
    if (shown[side] !== i) { slot.innerHTML = Stage.ok ? plate(list[i].mon) : monCard(list[i].mon, { hp: true, cls: 'enter' }); shown[side] = i; if (Stage.ok) Stage.put(side, list[i].mon.sp, side === 'me' ? 1 : B.kind === 'giant' ? 1.5 : B.kind === 'boss' && i === list.length - 1 ? 1.25 : 1); }
    const u = us[i], pc = 100 * u.hp / u.max, bar = slot.querySelector('.bar i');
    bar.style.width = pc + '%'; bar.className = pc < 25 ? 'low' : pc < 55 ? 'mid' : ''; slot.querySelector('.hpnum').textContent = `${u.hp}/${u.max}`;
    $(`#${side}stat`).innerHTML = statHtml(u, side === 'me' ? s.block : s.foeBlock, side === 'me' ? s.boost : s.foeBoost || 0);
  }
  if (Stage.ok) Stage.cond({ me: { ...s.team[s.active], block: s.block }, foe: { ...s.foes[s.foe], block: s.foeBlock } });
  $('#bench').innerHTML = B.team.map((u, i) => i === s.active ? '' : `<div class="mini ${s.team[i].hp <= 0 ? 'out' : ''}" title="${u.sp.name} ${s.team[i].hp}/${s.team[i].max}" style="--c:${TYPES[u.sp.type].c}">${art(u.mon.sp)}<span class="bar"><i style="width:${100 * s.team[i].hp / s.team[i].max}%"></i></span></div>`).join('');
  $('#pips').innerHTML = B.foes.length > 1 ? s.foes.map(f => `<i class="${f.hp > 0 ? '' : 'out'}"></i>`).join('') : '';
  $('#orb').innerHTML = `<b>${s.energy}</b><span>energy</span>`;
}
function intentUi() {
  const i = B.intent, el = $('#intent'); if (!el) return;
  if (B.over) { el.innerHTML = ''; return; }
  if (B.kind === 'duel') { el.innerHTML = B.myTurn ? '<b>Your turn</b>' : `<small>${esc(B.who)} is choosing…</small>`; return; }
  const n = B.intentDamage(), ef = effect(B.opp.sp.type, B.me.sp.type), left = Math.max(0, n - B.block);
  el.innerHTML = `<small>Next: ${i.label}</small>${n ? `<b class="${i.k === 'heavy' ? 'heavy' : ''}">⚔️ ${n}${ef > 1 ? ' ▲' : ef < 1 ? ' ▼' : ''}</b>` : i.item ? `<b>${ITEMS[i.item].icon} ${ITEMS[i.item].healPct ? 'Heals' : 'Hits get stronger'}</b>` : '<b>Nothing much</b>'}${i.blk ? '<b>🛡️</b>' : ''}${i.psn ? '<b>☠️</b>' : ''}${n && B.block ? `<small>${left ? `${left} gets through` : 'Fully blocked'}</small>` : ''}`;
}
function cardHtml(c, i, n) {
  const d = B.def(c), item = c.owner < 0, u = item ? null : B.team[c.owner], ty = item ? null : TYPES[u.sp.type], cost = B.cost(c);
  const ef = !item && d.pow ? effect(u.sp.type, B.opp.sp.type) : 1;
  const val = (k, x) => k === 'pow' ? `<b>${B.attackDamage(c)}</b>${ef > 1 ? '<em class="up">▲</em>' : ef < 1 ? '<em class="dn">▼</em>' : ''}` : k === 'blk' ? `<b>${item ? Math.round(x * scale(B.me.mon.lvl)) : B.guard(u, x)}</b>` : k === 'heal' ? Math.round(B.power(u, x)) : x;
  const mid = i - (n - 1) / 2;
  return `<button class="card ${B.canPlay(c) ? '' : 'no'} ${item ? 'item' : ''}" data-act="play" data-arg="${c.uid}" style="--c:${item ? '#f3e6c4' : ty.c};--d:${item ? '#8a6a34' : ty.d};--rot:${mid * 2.2}deg;--dy:${Math.abs(mid) * 4}px"${item ? ` title="${d.say}"` : ''}>
    <span class="cost ${cost > d.cost ? 'more' : ''}">${cost}</span><span class="cname">${d.name}</span><span class="cart">${item ? itemFace(c.id) : art(u.mon.sp)}</span>
    <span class="ctext">${effText(d, val)}</span>${!item && c.owner !== B.active ? '<span class="swap">swaps in</span>' : ''}</button>`;
}
function hand() {
  if (!B || !$('#hand')) return;
  $('#hand').innerHTML = B.hand.map((c, i) => cardHtml(c, i, B.hand.length)).join('');
  $('#piles').textContent = `Deck ${B.draw.length}, used ${B.discard.length}`;
  $('#charms').innerHTML = B.kind !== 'wild' || B.over ? '' : Object.keys(CHARMS).filter(k => S.charms[k] || k === 'paper').map(k => btn('throw', `${charmIcon(k)}<span>×${S.charms[k]}</span><b>${Math.round(100 * B.catchChance(k))}%</b>`, 'throw', k, !S.charms[k] || B.energy < 1)).join('');
  $('#charms').querySelectorAll('button').forEach(b => b.title = `${CHARMS[b.dataset.arg].name}: catch chance`);
  $('[data-act=end]').disabled = B.kind === 'duel' && !B.myTurn; intentUi();
}
function pop(side, text, cls = '') {
  const el = $('#' + side); if (!el) return; const d = document.createElement('div'); d.className = 'pop ' + cls; d.innerHTML = text; el.append(d); setTimeout(() => d.remove(), 900);
}
function anim(side, cls, ms = 380, type, big) {
  if (Stage.ok) return cls === 'faint' ? Stage.faint(side) : Stage.lunge(side, type, big);
  const el = $(`#${side} .mon`); if (!el) return; el.classList.remove('enter', cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms);
}
async function run(events) {
  if (!events) return; const b = B; busy = true; app.classList.add('busy');
  for (const x of events) {
    if (B !== b) return; const me = B.team[x.s.active].sp.name, foe = B.foes[x.s.foe].sp.name;
    if (x.t !== 'charm') paint(x.s);
    switch (x.t) {
      case 'swap': log(`${me} jumps in!`); sfx('flip'); await wait(260); break;
      case 'play': { const d = B.def(x.card); log(x.card.owner < 0 ? `You use ${d.name}.` : `${me} uses ${d.name}!`); sfx('play'); if (d.pow) anim('me', 'lunge', 380, B.team[x.s.active].sp.type, d.cost > 1 || d.burn); await wait(d.pow && Stage.ok ? Stage.attackMs(d.cost > 1 || d.burn) : 170); break; }
      case 'foePlay': { const d = B.def(x.card); log(x.card.owner < 0 ? `${B.who} uses ${d.name}.` : `${foe} uses ${d.name}!`); sfx('play'); if (d.pow) anim('foe', 'lungeL', 380, B.foes[x.s.foe].sp.type, d.cost > 1 || d.burn); await wait(d.pow && Stage.ok ? Stage.attackMs(d.cost > 1 || d.burn) : 450); break; }
      case 'theirTurn': log(`${B.who}’s turn.`); await wait(300); break;
      case 'hitFoe': case 'hitMe': {
        const side = x.t === 'hitFoe' ? 'foe' : 'me'; Stage.ok ? Stage.hurt(side, x.type, x.eff > 1, x.n > 0) : anim(side, 'hurt'); sfx(x.n ? x.eff > 1 ? 'big' : 'hit' : 'block');
        pop(side, x.n ? `−${x.n}` : 'Blocked', x.eff > 1 && x.n ? 'crit' : ''); if (x.eff > 1 && x.n) log('A strong hit!'); await wait(380); break; }
      case 'block': if (Stage.ok) Stage.guard('me'); pop('me', `🛡️ +${x.n}`, 'good'); sfx('block'); await wait(200); break;
      case 'foeBlock': if (Stage.ok) Stage.guard('foe'); pop('foe', `🛡️ +${x.n}`, 'good'); sfx('block'); await wait(260); break;
      case 'cleanse': if (Stage.ok) Stage.glow(x.foe ? 'foe' : 'me', 'heal'); pop(x.foe ? 'foe' : 'me', 'Cured!', 'good'); sfx('heal'); await wait(650); break;
      case 'heal': if (Stage.ok) Stage.glow(x.foe ? 'foe' : 'me', 'heal'); pop(x.foe ? 'foe' : 'me', `+${x.n}`, 'good'); sfx('heal'); await wait(260); break;
      case 'boost': if (Stage.ok) Stage.glow(x.foe ? 'foe' : 'me', 'gold'); pop(x.foe ? 'foe' : 'me', `Power +${x.n}`, 'good'); await wait(200); break;
      case 'revive': log(`${(x.foe ? B.foes : B.team)[x.who].sp.name} is back on their feet!`); sfx('heal'); await wait(400); break;
      case 'status': pop(x.foe ? 'foe' : 'me', `${STAT[x.k][0]} +${x.n}`); await wait(260); break;
      case 'tick': if (Stage.ok) Stage.hurt(x.foe ? 'foe' : 'me', x.k === 'burn' ? 'ember' : 'psn', false, true); pop(x.foe ? 'foe' : 'me', `${STAT[x.k][0]} −${x.n}`); sfx('hit'); await wait(380); break;
      case 'foeTurn': $('#hand').innerHTML = ''; await wait(160); break;
      case 'foeMove': log(x.item ? `${B.who} uses a ${x.label} on ${foe}!` : `${foe} uses ${x.label}!`); if (x.item) { sfx('play'); await wait(350); } if (x.hits || !Stage.ok) anim('foe', 'lungeL', 380, B.foes[x.s.foe].sp.type, x.big); await wait(x.hits && Stage.ok ? Stage.attackMs(x.big) : 300); break;
      case 'foeFaint': log(`${foe} folds!`); anim('foe', 'faint', 900); sfx('big'); await wait(560); break;
      case 'meFaint': log(`${me} is worn out!`); anim('me', 'faint', 900); sfx('lose'); await wait(620); break;
      case 'foeIn': log(`${B.who} sends out ${foe}!`); await wait(420); break;
      case 'turn': log(`Turn ${B.turn}. Your move.`); break;
      case 'settle': await settleAnim(x, foe); break;
      case 'charm': await charmAnim(x, foe); break;
    }
  }
  if (B !== b) return;
  busy = false; app.classList.remove('busy'); hand();
  if (B.over) await finish(); else if (B.kind === 'duel') Duels.pump();
}
async function settleAnim(x, foe) {
  const mon = B.opp.mon; $('#foe').innerHTML = Stage.ok ? plate(mon) : monCard(mon, { hp: true }); paint(x.s); log(`${foe} settles down to level ${mon.lvl}.`); sfx('flip'); await wait(900);
}
async function charmAnim(x, foe) {
  if (Stage.ok) {
    log(`You throw a ${CHARMS[x.charm].name}…`); const step = 420 + 380 * x.shakes + 480; Stage.charm(CHARMS[x.charm].c, x.shakes, x.ok, step, !!CHARMS[x.charm].star); await wait(420);
    for (let i = 0; i < x.shakes; i++) { await wait(380); sfx('shake'); } await wait(480);
    if (x.ok) { log(`${foe} trusts you!`); sfx('caught'); await wait(900); } else { log(x.shakes === 2 ? `So close! ${foe} slips free.` : `${foe} shakes it off.`); await wait(350); }
    paint(x.s); if (!x.ok) { log(`${foe} runs away!`); Stage.flee(); await wait(900); } return;
  }
  const slot = $('#foe'), card = slot.querySelector('.mon'), c = document.createElement('div');
  c.className = 'thrown'; c.style.setProperty('--c', CHARMS[x.charm].c); slot.append(c); log(`You throw a ${CHARMS[x.charm].name}…`);
  await wait(420); card.classList.add('shrunk');
  for (let i = 0; i < x.shakes; i++) { await wait(380); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); sfx('shake'); }
  await wait(480);
  if (x.ok) { log(`${foe} trusts you!`); c.classList.add('won'); sfx('caught'); await wait(700); }
  else { c.remove(); card.classList.remove('shrunk'); log(x.shakes === 2 ? `So close! ${foe} slips free.` : `${foe} shakes it off.`); await wait(300); }
  paint(x.s); if (!x.ok) { log(`${foe} runs away!`); card.classList.add('faint'); await wait(700); }
}
acts.play = uid => { if (!busy && B && !B.over) { const ev = B.play(+uid); if (ev) { if (B.kind === 'duel') Duels.sent('p', +uid); run(ev); } else { log('Not enough energy for that card.'); } } };
acts.end = () => { if (!busy && B && !B.over) { const ev = B.endTurn(); if (ev && B.kind === 'duel') Duels.sent('e'); run(ev); } };
acts.throw = k => { if (busy || !B || !S.charms[k]) return; const ev = B.throwCharm(k); if (ev) { S.charms[k]--; save(); run(ev); } };
acts.flee = async () => {
  if (busy || !B || B.over) return;
  if (B.kind === 'duel') { if (await ask('<h2>Give up this duel?</h2><p>It is a friendly duel, so you lose nothing.</p>', [['no', 'Keep fighting', 'main'], ['yes', 'Give up']]) === 'yes') { Duels.close(); home(); } return; }
  if (B.kind !== 'wild' && await ask('<h2>Give up this duel?</h2><p>You keep your cards and coins, but earn nothing.</p>', [['no', 'Keep fighting', 'main'], ['yes', 'Give up']]) !== 'yes') return;
  const before = doneList(); countBattle(); settleChallenges(before); home();
};

// --- after the battle ----------------------------------------------------------------------
function countBattle() {
  bump('bighit', B.count.big >= BIG_HIT ? 1 : 0);
  for (const k of ['block', 'super', 'swap', 'status']) bump(k, B.count[k]); }
const fighters = b => b.team.filter(u => u.fought).map(u => u.mon);
function gainXp(total, b) { // only the Foldlings that fought learn anything
  const out = [];
  for (const mon of fighters(b)) {
    let xp = total; const from = mon.lvl;
    while (xp > 0 && mon.lvl < MAX_LEVEL) { const need = xpNeed(mon.lvl) - mon.xp; if (xp < need) { mon.xp += xp; break; } xp -= need; mon.xp = 0; mon.lvl++; }
    out.push({ mon, from });
  }
  return out;
}
const growTasks = mon => (GROW_TASKS[mon.sp] || []).map(t => { const v = Math.min(t.n, (t.got ? S.got?.[t.got] : mon.wins) || 0); return { text: t.text, v, n: t.n, ok: v >= t.n }; });
const grown = mon => !!SPECIES[mon.sp].evoTo && mon.lvl >= SPECIES[mon.sp].evoLvl && growTasks(mon).every(t => t.ok);
async function growUps(b) {
  for (const mon of fighters(b)) {
    const sp = SPECIES[mon.sp]; if (!grown(mon)) continue;
    const from = mon.sp; mon.sp = sp.evoTo; S.seen[mon.sp] = S.caught[mon.sp] = 1; save();
    sfx('caught'); await ask(`<h2>${sp.name} is refolding…</h2><div class="grow"><div class="old">${art(from)}</div><div class="new">${monCard(mon, { spin: 1 })}</div></div><p>It grew into <b>${SPECIES[mon.sp].name}</b>!</p>`, [['ok', 'Wonderful', 'main']]);
  }
}
const xpRows = rows => `<ul class="xp">${rows.map(({ mon, from }) => `<li><span class="face">${art(mon.sp)}</span><b>${SPECIES[mon.sp].name}</b><span>Lv ${mon.lvl}${mon.lvl > from ? ' <em class="up">▲ up!</em>' : ''}</span><span class="bar"><i class="xpb" style="width:${100 * mon.xp / xpNeed(mon.lvl)}%"></i></span></li>`).join('')}</ul>`;
// After beating a wild Foldling, a side bar lets you choose which charm or star to offer it.
async function befriend(b) {
  const owned = () => Object.keys(CHARMS).filter(k => S.charms[k]), f = b.opp; if (!owned().length) { toast('No charms or stars left, so it slips away.'); return; }
  if (Stage.ok) Stage.put('foe', f.mon.sp, 1); else $('#foe .mon')?.classList.remove('faint'); log(`${f.sp.name} is worn out. Offer it a star?`);
  const bar = document.createElement('aside'); bar.id = 'starbar'; bar.setAttribute('aria-label', 'Choose a star'); app.append(bar);
  bar.innerHTML = `<h3>Catch ${f.sp.name}?</h3><p>One throw only. If it escapes, it runs away.</p>${owned().map(k => btn('offer', `${charmIcon(k)}<span><b>${CHARMS[k].name}</b><small>${S.charms[k]} left</small></span><em>${Math.round(100 * b.catchChance(k))}%</em>`, 'offer', k)).join('')}${btn('offer', 'Let it go', '', '')}`;
  bar.querySelector('button').focus({ preventScroll: true });
  const k = await new Promise(done => { acts.offer = done; }); acts.offer = () => {}; bar.classList.add('away');
  if (k && B === b) { S.charms[k]--; save(); for (const x of b.offer(k)) await (x.t === 'settle' ? settleAnim : charmAnim)(x, f.sp.name); }
  bar.remove();
}
async function finish() {
  const b = B, a = AREAS[S.area], before = doneList(), g = b.gym || a, firstBadge = b.kind === 'boss' && !beaten(g); await wait(350);
  if (b.kind === 'duel') return Duels.finish(b);
  if (b.over === 'win' && b.kind === 'wild') { await befriend(b); if (B !== b) return; }
  countBattle();
  if (b.over === 'lose') {
    sfx('lose'); const rows = gainXp(Math.round(b.foes.filter(f => f.hp <= 0).reduce((s, f) => s + xpNeed(f.mon.lvl) * .5, 6)), b); settleChallenges(before); save();
    await ask(`<h2>Time to rest</h2><p>Your team is worn out, but the ones who battled learned something. Everyone is healed. Try a better element match, or explore to level up.</p>${xpRows(rows)}`, [['ok', 'Head back', 'main']]);
    await growUps(b); if (place === 'wild') return acts.leave(); return home();
  }
  if (b.over === 'fled') {
    sfx('lose'); settleChallenges(before); save(); await ask(`<h2>${b.opp.sp.name} ran away!</h2><p>It escaped, so this one is gone. Find another and try again. Tiring it out more, or using a better star, helps.</p>`, [['ok', 'Keep looking', 'main']]); return home();
  }
  const caught = b.over === 'caught', L = g.leader; let prize;
  for (const mon of fighters(b)) if (GROW_TASKS[mon.sp] && (!caught || b.beaten)) mon.wins = (mon.wins || 0) + 1;
  const xp = Math.round(b.foes.reduce((s, f) => s + xpNeed(f.was || f.mon.lvl) * .72, 0) * (b.kind === 'wild' ? 1 : b.kind === 'trainer' ? .75 : b.kind === 'giant' ? 2 : .85)), rows = gainXp(xp, b);
  const coins = caught && !b.beaten ? 5 : Math.round((b.kind === 'wild' ? 10 : b.kind === 'trainer' ? 28 : 70) * (1 + S.area * .35)); S.coins += coins;
  let head = `<h2>${b.kind === 'boss' ? `${L.name} bows to you` : 'Victory!'}</h2>${b.escaped ? `<p>${b.opp.sp.name} escaped and ran away. Find another to try again.</p>` : ''}`;
  if (caught) {
    const f = b.opp, r = addMon(f.mon.sp, f.mon.lvl), n = (S.got ||= {})[f.mon.sp] = (S.got[f.mon.sp] || 0) + 1, goal = Object.values(GROW_TASKS).flat().find(t => t.got === f.mon.sp); if (goal && n <= goal.n) toast(`${f.sp.name}s caught: ${n} of ${goal.n}`); bump('catch'); bump('catchType', 1, f.sp.type);
    head = `<h2>${f.sp.name} joins you!</h2><div class="center">${monCard(r.mon, { cls: 'shine', spin: 1 })}</div><p>${r.dupe ? `You already know one, so your bond grows to ${r.mon.star} of 5 stars. It is stronger now.` : S.team.includes(r.mon.uid) ? 'It joined your team.' : 'It is waiting in Cards. Your team is full, so swap it in there.'}</p>`;
  }
  if (!caught || b.beaten) {
    prize = b.onWin?.(); if (b.kind === 'trainer') bump('trainer'); if (b.turn <= 3) bump('fast'); if (!b.count.fainted) bump('flawless');
    bump('noitems', b.kind === 'trainer' && !b.count.items ? 1 : 0); bump('alone', b.kind === 'trainer' && b.team.length === 1 ? 1 : 0); bump('brink', b.me.hp > 0 && b.me.hp < b.me.max / 3 ? 1 : 0); bump('trio', b.team.length === 3 && !b.count.fainted && b.team.every(u => u.fought) ? 1 : 0);
    if (!caught) sfx('win');
  }
  if (firstBadge) { S.badges.push(g.id); if (cleared(a)) S.unlocked = Math.max(S.unlocked, Math.min(LAST, S.area + 1)); S.charms.silver += 3; }
  const last = firstBadge && S.area === LAST && cleared(a), other = gyms(a).find(x => !beaten(x));
  settleChallenges(before); save();
  const badge = firstBadge ? `<p class="badge">${L.icon}<b>${L.badge}</b><span>${a.id === 'summit' ? 'You are the Champion. ' : ''}${other ? `One gym down! The ${other.gym} is still waiting.` : S.area < LAST ? `The bridge to ${AREAS[S.area + 1].name} is open.` : 'Every leader is beaten!'} +3 Silver Charms</span></p>` : '';
  await ask(`${head}${badge}<p>+${coins} coins, +${xp} XP</p>${xpRows(rows)}`, [['ok', 'Continue', 'main']]);
  await growUps(b);
  if (prize?.mon) { sfx('caught'); await ask(`<h2>${SPECIES[prize.mon.sp].name} joins you!</h2><div class="center">${monCard(prize.mon, { cls: 'shine', spin: 1 })}</div><p>The king bows its head. ${prize.dupe ? `You already know one, so your bond grows to ${prize.mon.star} of 5 stars.` : `A level ${prize.gift} ${SPECIES[prize.mon.sp].name} wants to walk with you${S.team.includes(prize.mon.uid) ? '. It joined your team.' : '. Your team is full, so it is waiting in Cards.'}`}</p>`, [['ok', 'Welcome!', 'main']]); }
  if (b.kind !== 'wild') await reward();
  if (firstBadge && a.id === 'summit') await ask(`<h2>Champion ${esc(S.name)}</h2><p>From one folded partner to the Crown. ${dexCount()} of ${Object.keys(SPECIES).length} Foldlings know your name.</p><div class="foes">${team().map(x => monCard(x, { cls: 'small' })).join('')}</div><p>But the road goes on. A trail of paper scraps leads higher up the summit, and a new bridge runs down to Coral Deep, the first of seven worlds beyond the Crown.</p>`, [['ok', 'Take the Crown', 'main']], 'wide');
  if (last) await ask(`<h2>${esc(S.name)}, Legend of Wildfold</h2><p>From the sea floor to the stars, from the age of dinosaurs to the edge of day and night and the last beat of the festival, no leader is left to beat.${S.giants?.[a.id] ? '' : ` But ${GIANTS[a.id].name} still waits in the clearing…`} ${dexCount()} of ${Object.keys(SPECIES).length} Foldlings know your name. Can you find the rest?</p><div class="foes">${team().map(x => monCard(x, { cls: 'small' })).join('')}</div>`, [['ok', 'Wear both Crowns', 'main']], 'wide');
  else if (firstBadge && !World && !other) S.area++;
  if (b.foes[0].mon.sp === 'origarch' && caught) await ask('<h2>The first fold</h2><p>Origarch, the Foldling every other was folded from, walks beside you now. The rest of the Almanac is yours to fill.</p>', [['ok', 'Onward', 'main']]);
  save(); home();
}
const itemCard = (k, act, extra = '') => `<button class="card item flat" data-act="${act}" data-arg="${k}" style="--c:#f3e6c4;--d:#8a6a34"><span class="cost">${ITEMS[k].cost}</span><span class="cname">${ITEMS[k].name}</span><span class="cart">${itemFace(k)}</span><span class="ctext">${effText(ITEMS[k])}</span><span class="lore">${ITEMS[k].say}</span>${extra}</button>`;
const reward = () => new Promise(res => {
  const pool = Object.keys(ITEMS).sort(() => Math.random() - .5).slice(0, 3);
  modal(`<h2>Pick a trainer card</h2><p>It is yours to keep, and works once in every battle.</p><div class="tracks">${pool.map(k => itemCard(k, 'take')).join('')}</div>`, 'wide');
  acts.take = k => { gainItem(k); save(); closeModal(); sfx('flip'); res(); };
});
function gainItem(k) { S.items[k] = (S.items[k] || 0) + 1; if (S.eq.length < MAX_ITEMS) S.eq.push(k); }

// --- shop -----------------------------------------------------------------------------------
acts.shop = () => {
  const line = (k, o, icon, owned) => `<li><span class="sic">${icon}</span><span><b>${o.name}</b><small>${o.mult ? `Catch chance ×${o.mult}` : effText(o).replace(/<br>/g, ', ')}. You own ${owned}.</small></span>${btn('buy', `🪙 ${o.price}`, '', k, S.coins < o.price)}</li>`;
  modal(`<h2>Shop <span class="purse">🪙 ${S.coins}</span></h2><ul class="shop">${Object.keys(CHARMS).filter(k => CHARMS[k].price).map(k => line(k, CHARMS[k], charmIcon(k), S.charms[k])).join('')}${Object.keys(ITEMS).map(k => line(k, ITEMS[k], itemArt(k), S.items[k] || 0)).join('')}</ul><div class="row">${btn('home2', 'Done', 'main')}</div>`, 'wide');
};
acts.home2 = () => { closeModal(); home(); };
acts.buy = k => {
  const o = CHARMS[k] || ITEMS[k]; if (S.coins < o.price) return; S.coins -= o.price;
  if (CHARMS[k]) S.charms[k]++; else gainItem(k);
  save(); sfx('flip'); const y = modalEl.scrollTop; acts.shop(); modalEl.scrollTop = y; modalEl.querySelector(`[data-act=buy][data-arg=${k}]`)?.focus({ preventScroll: true });
};

// --- cards, trainer deck and almanac ----------------------------------------------------------
// One card per kind, with a little number on top for how many you have
const stacked = (n, card) => `<div class="stack${n > 1 ? ' deep' : ''}">${card}<b class="many" title="You have ${n}">${n}</b></div>`;
const countOf = list => list.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
const resting = sp => S.mons.filter(x => !S.team.includes(x.uid) && (!sp || x.sp === sp)).sort((x, y) => y.lvl - x.lvl || y.star - x.star);
acts.kind = async sp => { const l = resting(sp); if (l.length < 2) return acts.detail(l[0].uid); const v = await ask(`<h2>Which ${SPECIES[sp].name}?</h2><div class="foes">${l.map(x => monCard(x, { cls: 'small', act: 'answer' })).join('')}</div>`, [['x', 'Close']], 'wide'); if (v !== 'x') acts.detail(v); };
// Cards in one group for each type. Small groups share a row.
const byType = (list, spOf, draw, note, cls = '') => `<div class="types">${Object.keys(TYPES).map(t => [t, list.filter(x => SPECIES[spOf(x)].type === t)]).filter(([, l]) => l.length).map(([t, l]) => `<section><h4 style="--c:${TYPES[t].c};--d:${TYPES[t].d}"><span>${TYPES[t].icon} ${TYPES[t].name}</span> <small>${note(l)}</small></h4><div class="grid ${cls}">${l.map(draw).join('')}</div></section>`).join('')}</div>`;
acts.binder = tab => {
  if (tab) binderTab = tab; const all = Object.values(SPECIES);
  const tabs = [['team', 'Foldlings'], ['deck', 'Trainer cards'], ['dex', `Almanac ${dexCount()}/${all.length}`]];
  let body = '';
  if (binderTab === 'team') body = `<h3>On your team</h3><div class="grid">${team().map(x => monCard(x, { act: 'detail' })).join('')}</div>${S.mons.length > S.team.length ? `<h3>Resting</h3>${byType([...countOf(resting().map(x => x.sp))], ([sp]) => sp, ([sp, n]) => stacked(n, monCard(resting(sp)[0], { act: 'kind' }).replace(/data-arg="[^"]*"/, `data-arg="${sp}"`)), l => l.reduce((m, [, n]) => m + n, 0))}` : '<p>Foldlings you catch will appear here.</p>'}`;
  if (binderTab === 'deck') {
    const spare = Object.keys(S.items).flatMap(k => Array(Math.max(0, S.items[k] - S.eq.filter(x => x === k).length)).fill(k));
    body = `<h3>In your deck (${S.eq.length} of ${MAX_ITEMS})</h3><div class="grid">${[...countOf(S.eq)].map(([k, n]) => stacked(n, itemCard(k, 'unequip', '<span class="swap">take out</span>'))).join('') || '<p>No trainer cards packed.</p>'}</div><h3>Spare</h3><div class="grid">${[...countOf(spare)].map(([k, n]) => stacked(n, itemCard(k, 'equip', '<span class="swap">pack it</span>'))).join('') || '<p>No spares. Win duels or visit the shop for more.</p>'}</div>`;
  }
  if (binderTab === 'dex') body = byType(all, s => s.id, s => `<div class="${S.caught[s.id] ? '' : S.seen[s.id] ? 'seen' : 'unseen'}"><small>No. ${s.no}</small>${art(s.id)}<b>${S.seen[s.id] ? s.name : '???'}</b></div>`, l => `${l.filter(s => S.caught[s.id]).length}/${l.length}`, 'dex');
  app.className = 'binder'; app.innerHTML = `<header class="top"><nav>${btn('home', '← Back')}${tabs.map(([k, n]) => btn('binder', n, binderTab === k ? 'main' : '', k)).join('')}</nav></header><section class="pages">${body}</section>`;
};
acts.equip = k => { if (S.eq.length >= MAX_ITEMS) return toast(`Your deck holds ${MAX_ITEMS} trainer cards. Take one out first.`); S.eq.push(k); save(); acts.binder(); };
acts.unequip = k => { S.eq.splice(S.eq.indexOf(k), 1); save(); acts.binder(); };
acts.detail = async uid => {
  const x = monOf(+uid), sp = SPECIES[x.sp], inT = S.team.includes(x.uid), cnt = {}; movesFor(x).forEach(k => cnt[k] = (cnt[k] || 0) + 1);
  const [st, wk] = CHART[sp.type], names = l => l.map(k => TYPES[k].name).join(', ') || 'nothing';
  const todo = growTasks(x), next = [x.lvl < STRONG_LVL && x.sp !== 'bubblob' && `New card at level ${STRONG_LVL}`, x.lvl >= STRONG_LVL && x.lvl < ULT_LVL && x.sp !== 'bubblob' && `New card at level ${ULT_LVL}`, sp.evoTo && (grown(x) ? 'Ready to grow up after its next battle' : x.lvl < sp.evoLvl ? `Grows up at level ${sp.evoLvl}${todo.length ? ', once its tasks are done' : ''}` : 'Finish its tasks and it will grow up')].filter(Boolean).join('. ');
  const b = []; if (inT && S.team[0] !== x.uid) b.push(['lead', 'Make leader', 'main']); if (!inT) b.push(['add', S.team.length < 3 ? 'Add to team' : 'Swap onto team', 'main']); if (inT && S.team.length > 1) b.push(['drop', 'Rest']); b.push(['x', 'Close']);
  const v = await ask(`<div class="detail">${monCard(x, { spin: 1 })}<div><p>${typeTag(sp.type)} ${RARITY[sp.rarity]}</p><p>Strong against ${names(st)}. Weak against ${names(wk)}.</p><p>${x.lvl < MAX_LEVEL ? `XP ${x.xp}/${xpNeed(x.lvl)}` : 'Top level'}. ${next}${next ? '.' : ''}</p>${todo.length ? `<h3>To grow up</h3><ul class="grow-tasks">${[{ text: `Reach level ${sp.evoLvl}`, v: Math.min(x.lvl, sp.evoLvl), n: sp.evoLvl, ok: x.lvl >= sp.evoLvl }, ...todo].map(t => `<li class="${t.ok ? 'ok' : ''}"><span>${t.text}</span><b>${t.ok ? '✓' : `${t.v}/${t.n}`}</b></li>`).join('')}</ul>` : ''}
    <ul class="moves">${Object.keys(cnt).map(k => `<li><i>${MOVES[k].cost}</i><b>${MOVES[k].name}</b> ×${cnt[k]}<small>${effText(MOVES[k]).replace(/<br>/g, ', ')}</small></li>`).join('')}</ul></div></div>`, b, 'wide');
  if (v === 'lead') S.team = [x.uid, ...S.team.filter(u => u !== x.uid)];
  if (v === 'drop') S.team = S.team.filter(u => u !== x.uid);
  if (v === 'add') {
    if (S.team.length < 3) S.team.push(x.uid);
    else {
      const who = await ask(`<h2>Who rests instead?</h2><div class="foes">${team().map(y => monCard(y, { cls: 'small', act: 'answer' })).join('')}</div>`, [['x', 'Cancel']], 'wide');
      if (who !== 'x') S.team = S.team.map(u => u === +who ? x.uid : u);
    }
  }
  save(); if (v !== 'x') app.className === 'home' ? mapScreen() : acts.binder();
};

// --- input ------------------------------------------------------------------------------------
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  const f = acts[el.dataset.act]; if (f) f(el.dataset.arg);
});
let tap = false; // a tap of Shift on its own ends the turn, but Shift held for a shortcut does not
document.addEventListener('keydown', ev => { if (ev.key !== 'Shift') tap = false; else if (!ev.repeat) tap = !!B && !busy && modalEl.hidden && !ev.ctrlKey && !ev.metaKey && !ev.altKey; }, true);
document.addEventListener('pointerdown', () => { tap = false; }, true);
document.addEventListener('keyup', ev => { if (ev.key === 'Shift' && tap) { tap = false; if (modalEl.hidden) acts.end(); } });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && !modalEl.hidden && modalEl.querySelector('[data-act=close]')) return closeModal();
  if (ev.key.toLowerCase() === 'p' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !/INPUT/.test(ev.target.tagName)) { if (halted()) return closeModal(); if (app.querySelector('[data-act=pause]')) return acts.pause(); }
  if (ev.key.toLowerCase() === 'f' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !/INPUT/.test(ev.target.tagName)) return acts.full();
  if (ev.key.toLowerCase() === 'v' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !/INPUT/.test(ev.target.tagName) && modalEl.hidden && app.querySelector('[data-act=eyes]')) return acts.eyes();
  if (/^[1-4]$/.test(ev.key) && !ev.repeat && $('#drums')) return acts.beat(ev.key - 1);
  if (!B || busy || !modalEl.hidden || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (/^[1-9]$/.test(ev.key) && B.hand[ev.key - 1]) acts.play(B.hand[ev.key - 1].uid);
  if (ev.key.toLowerCase() === 'e') acts.end();
});
title();
