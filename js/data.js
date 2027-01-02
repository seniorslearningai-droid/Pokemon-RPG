// All game content lives here: elements, creatures, move cards, trainer cards and areas.

const TYPES = {
  plain: { name: 'Plain', icon: '🐾', c: '#a89c84', d: '#6d6250' },
  ember: { name: 'Ember', icon: '🔥', c: '#ee7440', d: '#a03c14' },
  tide:  { name: 'Tide',  icon: '💧', c: '#4596cf', d: '#1d5788' },
  leaf:  { name: 'Leaf',  icon: '🍃', c: '#64ab50', d: '#2e6a28' },
  spark: { name: 'Spark', icon: '⚡', c: '#e8b92e', d: '#86650a' },
  stone: { name: 'Stone', icon: '🪨', c: '#b08c62', d: '#694c2c' },
  gale:  { name: 'Gale',  icon: '🌀', c: '#72b8b4', d: '#2f6c6c' },
  mind:  { name: 'Mind',  icon: '🔮', c: '#dd6f9c', d: '#8e2f5a' },
  shade: { name: 'Shade', icon: '🌙', c: '#7d68ac', d: '#443272' },
  wyrm:  { name: 'Wyrm',  icon: '🐉', c: '#5767c4', d: '#2b3784' },
};

// attacker -> [strong against], [weak against]
const CHART = {
  plain:   [[], ['stone', 'shade']],
  ember:     [['leaf'], ['tide', 'stone', 'wyrm', 'ember']],
  tide:    [['ember', 'stone'], ['leaf', 'wyrm', 'tide']],
  leaf:    [['tide', 'stone'], ['ember', 'gale', 'wyrm', 'leaf']],
  spark: [['tide', 'gale'], ['leaf', 'stone', 'wyrm', 'spark']],
  stone:     [['ember', 'gale', 'spark'], ['leaf', 'tide']],
  gale:   [['leaf'], ['stone', 'spark']],
  mind:  [['shade'], ['mind']],
  shade:    [['mind', 'shade'], ['plain']],
  wyrm:   [['wyrm'], ['mind']],
};
function effect(atk, def) {
  const [s, w] = CHART[atk];
  return s.includes(def) ? 1.5 : w.includes(def) ? 0.65 : 1;
}

// id: [name, element, hp, atk, def, rarity 1-4, grows at level, grows into]
const RAW = {
  acornip:    ['Acornip', 'leaf', 50, 49, 50, 3, 12, 'oakhog'],
  oakhog:     ['Oakhog', 'leaf', 60, 57, 58, 3, 24, 'grovetusk'],
  grovetusk:  ['Grovetusk', 'leaf', 74, 66, 68, 3],
  cindram:    ['Cindram', 'ember', 46, 53, 46, 3, 12, 'smoulram'],
  smoulram:   ['Smoulram', 'ember', 56, 61, 53, 3, 24, 'pyrram'],
  pyrram:     ['Pyrram', 'ember', 70, 72, 61, 3],
  narlet:     ['Narlet', 'tide', 49, 47, 55, 3, 12, 'narvane'],
  narvane:    ['Narvane', 'tide', 60, 54, 64, 3, 24, 'narwarden'],
  narwarden:  ['Narwarden', 'tide', 73, 64, 75, 3],
  flufflit:   ['Flufflit', 'leaf', 40, 43, 42, 1, 8, 'velvane'],
  velvane:    ['Velvane', 'leaf', 58, 57, 52, 2],
  hootle:     ['Hootle', 'gale', 42, 44, 42, 1, 13, 'stormhoot'],
  stormhoot:  ['Stormhoot', 'gale', 58, 58, 53, 2],
  dozemouse:  ['Dozemouse', 'plain', 40, 47, 40, 1, 13, 'grandoze'],
  grandoze:   ['Grandoze', 'plain', 62, 58, 52, 2],
  turnipper:  ['Turnipper', 'leaf', 46, 48, 48, 1, 15, 'rootlord'],
  rootlord:   ['Rootlord', 'leaf', 60, 59, 58, 2],
  cobblet:    ['Cobblet', 'stone', 44, 48, 58, 1, 18, 'cairnhound'],
  cairnhound: ['Cairnhound', 'stone', 60, 61, 68, 2, 30, 'dolmastiff'],
  dolmastiff: ['Dolmastiff', 'stone', 80, 71, 80, 3],
  kitelet:    ['Kitelet', 'gale', 42, 47, 42, 1, 16, 'galekite'],
  galekite:   ['Galekite', 'gale', 58, 62, 54, 2],
  geosnail:   ['Geosnail', 'stone', 42, 50, 50, 1, 17, 'geodame'],
  geodame:    ['Geodame', 'stone', 58, 62, 62, 2],
  stalagoat:  ['Stalagoat', 'stone', 60, 54, 66, 3],
  bubblob:    ['Bubblob', 'tide', 34, 26, 40, 1, 18, 'leviajel'],
  leviajel:   ['Leviajel', 'tide', 78, 74, 62, 3],
  crabuckle:  ['Crabuckle', 'tide', 46, 49, 54, 1, 18, 'crabastion'],
  crabastion: ['Crabastion', 'tide', 62, 60, 68, 2],
  quillip:    ['Quillip', 'tide', 42, 53, 46, 2, 20, 'quillord'],
  quillord:   ['Quillord', 'tide', 60, 67, 58, 3],
  puffloon:   ['Puffloon', 'gale', 56, 50, 54, 2],
  boltick:    ['Boltick', 'spark', 42, 53, 52, 1, 22, 'ampbeetle'],
  ampbeetle:  ['Ampbeetle', 'spark', 58, 66, 66, 2],
  bulbird:    ['Bulbird', 'spark', 43, 55, 42, 2, 22, 'chandelark'],
  chandelark: ['Chandelark', 'spark', 60, 70, 54, 3],
  magmug:     ['Magmug', 'ember', 48, 50, 50, 1, 22, 'cauldroar'],
  cauldroar:  ['Cauldroar', 'ember', 68, 65, 62, 2],
  patchcat:   ['Patchcat', 'plain', 60, 58, 54, 3],
  umbrolly:   ['Umbrolly', 'shade', 42, 56, 42, 1, 27, 'gloombrella'],
  gloombrella:['Gloombrella', 'shade', 64, 72, 57, 3],
  dreamcap:   ['Dreamcap', 'mind', 56, 52, 52, 1, 27, 'somnishroom'],
  somnishroom:['Somnishroom', 'mind', 72, 64, 62, 2],
  maskit:     ['Maskit', 'mind', 42, 59, 40, 2, 28, 'masquerare'],
  masquerare: ['Masquerare', 'mind', 58, 74, 52, 3],
  noodrake:   ['Noodrake', 'wyrm', 48, 54, 50, 2, 34, 'nimbusnake'],
  nimbusnake: ['Nimbusnake', 'wyrm', 62, 64, 60, 3, 40, 'skywyrm'],
  skywyrm:    ['Skywyrm', 'wyrm', 82, 78, 72, 3],
  yakumulus:  ['Yakumulus', 'plain', 94, 62, 62, 3],
  dandecub:   ['Dandecub', 'plain', 43, 46, 43, 1, 14, 'manelion'],
  manelion:   ['Manelion', 'plain', 62, 61, 54, 2],
  bunbee:     ['Bunbee', 'gale', 40, 48, 41, 2, 15, 'honeyhare'],
  honeyhare:  ['Honeyhare', 'gale', 58, 63, 52, 3],
  glimmole:   ['Glimmole', 'stone', 46, 47, 52, 1, 17, 'molantern'],
  molantern:  ['Molantern', 'stone', 62, 60, 63, 2],
  flitbell:   ['Flitbell', 'shade', 41, 50, 46, 2, 20, 'belfrybat'],
  belfrybat:  ['Belfrybat', 'shade', 60, 66, 58, 3],
  sippet:     ['Sippet', 'tide', 46, 45, 55, 1, 19, 'kettortoise'],
  kettortoise:['Kettortoise', 'tide', 66, 58, 70, 2],
  pointelle:  ['Pointelle', 'mind', 54, 55, 52, 2],
  rollabolt:  ['Rollabolt', 'spark', 45, 50, 56, 1, 22, 'dynadillo'],
  dynadillo:  ['Dynadillo', 'spark', 62, 63, 68, 2],
  embrush:    ['Embrush', 'ember', 42, 55, 43, 2, 23, 'kilnfox'],
  kilnfox:    ['Kilnfox', 'ember', 60, 70, 54, 3],
  waxwisp:    ['Waxwisp', 'shade', 44, 54, 45, 1, 28, 'wicklord'],
  wicklord:   ['Wicklord', 'shade', 64, 69, 58, 3],
  strawcaw:   ['Strawcaw', 'gale', 60, 61, 55, 2],
  brrcub:     ['Brrcub', 'tide', 54, 54, 52, 1, 36, 'avalanbear'],
  avalanbear: ['Avalanbear', 'tide', 80, 68, 70, 3],
  hatchling:  ['Hatchling', 'wyrm', 48, 55, 52, 2, 36, 'dracrest'],
  dracrest:   ['Dracrest', 'wyrm', 63, 64, 59, 3, 44, 'dracrown'],
  dracrown:   ['Dracrown', 'wyrm', 82, 77, 71, 3],
  origarch:   ['Origarch', 'mind', 88, 84, 72, 4],
  trotide:    ['Trotide', 'tide', 50, 56, 54, 1, 42, 'cavaltide'],
  cavaltide:  ['Cavaltide', 'tide', 70, 70, 65, 3],
  clamuse:    ['Clamuse', 'mind', 50, 52, 62, 1, 43, 'oraclam'],
  oraclam:    ['Oraclam', 'mind', 70, 64, 76, 3],
  glowgulp:   ['Glowgulp', 'shade', 66, 68, 54, 2],
  kelpaca:    ['Kelpaca', 'leaf', 72, 58, 62, 2],
  toastoad:   ['Toastoad', 'ember', 52, 57, 54, 1, 45, 'toadstove'],
  toadstove:  ['Toadstove', 'ember', 76, 70, 67, 3],
  flintfawn:  ['Flintfawn', 'stone', 50, 58, 56, 2, 45, 'obsidoe'],
  obsidoe:    ['Obsidoe', 'stone', 66, 75, 68, 3],
  bellowcan:  ['Bellowcan', 'gale', 58, 60, 55, 1, 46, 'forgecan'],
  forgecan:   ['Forgecan', 'gale', 74, 73, 66, 3],
  popcorgi:   ['Popcorgi', 'plain', 64, 66, 57, 2],
  cometten:   ['Cometten', 'spark', 50, 60, 52, 1, 40, 'galactiger'],
  galactiger: ['Galactiger', 'spark', 72, 78, 62, 3],
  lullamb:    ['Lullamb', 'shade', 56, 54, 58, 1, 48, 'eclipsheep'],
  eclipsheep: ['Eclipsheep', 'shade', 78, 70, 70, 3],
  astronewt:  ['Astronewt', 'mind', 64, 67, 60, 2],
  meteorhino: ['Meteorhino', 'stone', 80, 68, 74, 3],
  triceratot: ['Triceratot', 'leaf', 56, 58, 62, 1, 58, 'tricerabloom'],
  tricerabloom:['Tricerabloom', 'leaf', 78, 72, 74, 3],
  glidactyl:  ['Glidactyl', 'gale', 64, 71, 58, 2, 40, 'origadactyl'],
  ankyloaf:   ['Ankyloaf', 'plain', 76, 60, 78, 2, 40, 'toastodon'],
  stegawatt:  ['Stegawatt', 'spark', 74, 70, 70, 2, 40, 'stegigawatt'],
  tyrannolith:['Tyrannolith', 'stone', 92, 86, 80, 4],
  solion:     ['Solion', 'ember', 78, 75, 66, 3],
  lunabun:    ['Lunabun', 'mind', 74, 69, 74, 3],
  toastodon:  ['Toastodon', 'plain', 84, 69, 85, 3, 60, 'breadnought'],
  breadnought:['Breadnought', 'plain', 90, 77, 91, 3],
  origadactyl:['Origadactyl', 'gale', 74, 80, 64, 3],
  stegigawatt:['Stegigawatt', 'spark', 84, 76, 78, 3],
};
const SPECIES = {};
for (const id in RAW) {
  const [name, type, hp, atk, def, rarity, evoLvl, evoTo] = RAW[id];
  SPECIES[id] = { id, no: Object.keys(SPECIES).length + 1, name, type, hp, atk, def, rarity, evoLvl, evoTo };
}
// Some Foldlings need more than a level to grow up. got = caught in the wild since the game began, wins = battles won while it fought.
const GROW_TASKS = { toastodon: [{ got: 'ankyloaf', n: 5, text: 'Catch 5 Ankyloafs' }, { wins: 1, n: 5, text: 'Win 5 battles with Toastodon fighting' }] };
// Foldlings that were taken out of the game, and what they turn into in older saves and trades
const RETIRED = { pretzelon: 'toastodon' };
const RARITY = ['', 'Common', 'Uncommon', 'Rare', 'Legendary'];

// Move cards. pow = damage, blk = shield, burn / psn / weak = status stacks,
// draw, boost = extra power for the rest of the battle, heal = damage healed.
const MOVES = {};
function moveSet(type, rows) {
  const slots = ['basic', 'guard', 'util', 'strong', 'ult'];
  rows.forEach((r, i) => { MOVES[type + '_' + slots[i]] = { type, slot: slots[i], name: r[0], cost: r[1], ...r[2] }; });
}
moveSet('plain', [['Bonk', 1, { pow: 6 }], ['Curl Up', 1, { blk: 7 }], ['Scamper', 0, { pow: 5 }], ['Big Shove', 2, { pow: 15 }], ['Stampede', 3, { pow: 27 }]]);
moveSet('ember', [['Cinder Flick', 1, { pow: 6 }], ['Smoke Coat', 1, { blk: 7 }], ['Slow Burn', 1, { pow: 3, burn: 3 }], ['Bonfire Rush', 2, { pow: 15 }], ['Wildfire', 3, { pow: 22, burn: 3 }]]);
moveSet('tide', [['Splashback', 1, { pow: 6 }], ['Foam Wall', 1, { blk: 7 }], ['Bubble Bump', 1, { pow: 4, blk: 5 }], ['Riptide', 2, { pow: 13, blk: 4 }], ['Tidal Crown', 3, { pow: 27 }]]);
moveSet('leaf', [['Twig Snap', 1, { pow: 6 }], ['Bark Skin', 1, { blk: 5, heal: 3 }], ['Sap Sip', 1, { pow: 5, heal: 4 }], ['Bramble Swing', 2, { pow: 15 }], ['Forest’s Roar', 3, { pow: 24, heal: 6 }]]);
moveSet('spark', [['Static Zap', 1, { pow: 6 }], ['Ground Wire', 1, { blk: 7 }], ['Short Circuit', 1, { pow: 3, weak: 1 }], ['Live Wire', 2, { pow: 15 }], ['Blackout', 3, { pow: 24, weak: 1 }]]);
moveSet('stone', [['Pebble Toss', 1, { pow: 6 }], ['Dig In', 1, { blk: 8 }], ['Stand Firm', 2, { blk: 17 }], ['Boulder Roll', 2, { pow: 15 }], ['Landslide', 3, { pow: 27 }]]);
moveSet('gale', [['Puff', 1, { pow: 6 }], ['Windbreak', 1, { blk: 7 }], ['Tailwind', 1, { blk: 3, draw: 2 }], ['Cyclone Cut', 2, { pow: 13, draw: 1 }], ['Hurricane', 3, { pow: 27 }]]);
moveSet('mind', [['Head Buzz', 1, { pow: 6 }], ['Clear Mind', 1, { blk: 7 }], ['Daydream', 1, { blk: 2, boost: 2 }], ['Brainstorm', 2, { pow: 15 }], ['Lucid Nightmare', 3, { pow: 24, weak: 1 }]]);
moveSet('shade', [['Chill Touch', 1, { pow: 6 }], ['Fade Out', 1, { blk: 7 }], ['Creeping Dread', 1, { psn: 3 }], ['Dusk Fang', 2, { pow: 15 }], ['Midnight Bell', 3, { pow: 22, psn: 3 }]]);
moveSet('wyrm', [['Tail Whirl', 1, { pow: 6 }], ['Scale Up', 1, { blk: 7 }], ['Sky Dance', 1, { boost: 2, draw: 1 }], ['Rending Claw', 2, { pow: 15 }], ['Wyrmstorm', 3, { pow: 27 }]]);

const STRONG_LVL = 5, ULT_LVL = 15;
function movesFor(mon) {
  const t = SPECIES[mon.sp].type;
  const m = [t + '_basic', t + '_basic', t + '_basic', t + '_guard', t + '_guard', t + '_util'];
  if (mon.sp === 'bubblob') { return ['wobble', 'wobble', 'tide_basic', 'tide_basic', 'tide_guard']; }
  if (mon.lvl >= STRONG_LVL) m.push(t + '_strong');
  if (mon.lvl >= ULT_LVL) m.push(t + '_ult');
  return m;
}
MOVES.wobble = { type: 'tide', slot: 'util', name: 'Wobble', cost: 0, draw: 1 };

// Trainer cards: shuffled into your deck, each works once per battle.
const ITEMS = {
  tonic:  { name: 'Berry Tonic', icon: '🧪', cost: 1, healPct: 0.35, price: 60, kind: 'care', say: 'Squeezed from wild berries. It tastes like summer.' },
  notes:   { name: 'Field Notes', icon: '📓', cost: 0, draw: 2, price: 80, kind: 'trick', say: 'Every page holds a plan someone forgot.' },
  shield:  { name: 'Iron Shield', icon: '🛡️', cost: 1, blk: 15, price: 80, kind: 'guard', say: 'Heavy, dented, and never once broken.' },
  drum: { name: 'War Drum', icon: '🥁', cost: 1, boost: 3, price: 110, kind: 'power', say: 'One beat and the whole team stands taller.' },
  energy:  { name: 'Sunstone', icon: '✨', cost: 0, energy: 2, price: 130, kind: 'power', say: 'A warm piece of noon, kept for later.' },
  smoke:   { name: 'Smoke Jar', icon: '💨', cost: 0, weak: 2, price: 100, kind: 'trick', say: 'Open it, count to three, and be elsewhere.' },
  revive:  { name: 'Phoenix Tea', icon: '💖', cost: 2, revive: 0.5, price: 150, kind: 'care', say: 'One sip, and the fire inside wakes up.' },
  cake:    { name: 'Honey Cake', icon: '🍯', cost: 0, healPct: 0.15, price: 50, kind: 'care', say: 'Still warm. The bees want their honey back.' },
  bandage: { name: 'Clean Bandage', icon: '🩹', cost: 0, cleanse: true, healPct: 0.1, price: 70, kind: 'care', say: 'Fixes scrapes, stings and bad days.' },
  cracker: { name: 'Fire Cracker', icon: '🧨', cost: 1, burn: 4, price: 90, kind: 'hit', say: 'Light it, throw it, cover your ears.' },
  cactus:  { name: 'Cactus Dart', icon: '🌵', cost: 1, psn: 4, price: 90, kind: 'hit', say: 'Small, green and very rude.' },
  map:     { name: 'Trail Map', icon: '🗺️', cost: 1, draw: 4, price: 90, kind: 'trick', say: 'X marks the spot. So do the other X’s.' },
  soup:    { name: 'Stone Soup', icon: '🥣', cost: 1, healPct: 0.2, blk: 8, price: 100, kind: 'care', say: 'Yes, there is a real stone in it.' },
  tent:    { name: 'Cozy Tent', icon: '⛺', cost: 2, blk: 32, price: 130, kind: 'guard', say: 'Zip it shut and let the storm pass.' },
  horn:    { name: 'Storm Horn', icon: '📯', cost: 2, boost: 6, price: 150, kind: 'power', say: 'Blow it once and the clouds answer.' },
  picnic:  { name: 'Picnic Basket', icon: '🧺', cost: 2, healAll: 0.3, price: 160, kind: 'care', say: 'Packed with enough for everyone.' },
};
const MAX_ITEMS = 6; // trainer cards in one battle
const BIG_HIT = 250; // one enormous hit, for a challenge

// Charms are what you use to befriend (catch) a wild creature.
const CHARMS = {
  paper:  { name: 'Paper Charm',  mult: 1,   price: 25,  c: '#d9614c' },
  silver: { name: 'Silver Charm', mult: 1.5, price: 60,  c: '#7f98b5' },
  gold:   { name: 'Gold Charm',   mult: 2.2, price: 130, c: '#d9a521' },
  // Stars are never sold, only found. n = how many hide in each area, back = battles until a new one appears, see = how close you must be to spot it.
  dim:    { name: 'Dim Star',     mult: 1.3, star: 1, c: '#e8a25c', n: 4, back: 2,  see: 30 },
  bright: { name: 'Bright Star',  mult: 2,   star: 2, c: '#ffd93b', n: 3, back: 4,  see: 22 },
  comet:  { name: 'Comet Star',   mult: 3.2, star: 3, c: '#58c8ff', n: 2, back: 8,  see: 12 },
  wonder: { name: 'Wonder Star',  mult: 9,   star: 4, c: '#ff7bd5', n: 1, back: 16, see: 7, sure: true },
};

// Challenge events: catch, catchType, trainer, block, super, swap, fast, flawless, status.
// "have" challenges look at your save instead of counting. A leader's items are trainer cards that leader uses in battle.
const AREAS = [
  { id: 'meadow', name: 'Sunny Meadow', x: 11, y: 70, lv: [3, 5], sky: ['#a9dcf5', '#e9f6d8'], ground: '#8cc665',
    blurb: 'Tall grass, soft wind and first friends.',
    spawns: ['flufflit', 'hootle', 'dozemouse', 'turnipper', 'dandecub', 'bunbee'], trainers: ['Beekeeper Milo', 'Scout Tess', 'Picnicker Juno'],
    leader: { name: 'Ranger Wren', badge: 'Feather Badge', icon: '🪶', team: [['dozemouse', 6], ['hootle', 7]], say: 'The meadow tells me you listen before you leap. Show me!' },
    challenges: [
      { ev: 'catch', n: 2, text: 'Catch 2 wild Foldlings' },
      { ev: 'trainer', n: 1, text: 'Win a trainer duel' },
      { ev: 'block', n: 30, text: 'Block 30 damage with shields' }] },
  { id: 'cavern', name: 'Pebble Cavern', x: 26, y: 34, lv: [8, 10], sky: ['#54465f', '#a98a72'], ground: '#7d644e',
    blurb: 'Hard heads and harder rocks. Leaf and Tide shine here.',
    spawns: ['cobblet', 'kitelet', 'geosnail', 'stalagoat', 'glimmole', 'flitbell'], trainers: ['Climber Bram', 'Miner Opal', 'Caver Finn'],
    leader: { name: 'Foreman Slate', badge: 'Bedrock Badge', icon: '🪨', team: [['geosnail', 11], ['cobblet', 12], ['stalagoat', 13]], say: 'You want through? Then crack me like a boulder.' },
    challenges: [
      { ev: 'catchType', type: 'stone', n: 1, text: 'Catch a Stone Foldling' },
      { ev: 'trainer', n: 2, text: 'Win 2 trainer duels' },
      { ev: 'super', n: 5, text: 'Land 5 strong ▲ hits (try Leaf or Tide)' }] },
  { id: 'shore', name: 'Misty Shore', x: 45, y: 66, lv: [13, 16], sky: ['#7fd0e8', '#fbe8c4'], ground: '#e8cf96',
    blurb: 'Something in the shallows is wobbling with great ambition.',
    spawns: ['bubblob', 'crabuckle', 'quillip', 'puffloon', 'narlet', 'sippet', 'pointelle'], trainers: ['Swimmer Kai', 'Sailor Dot', 'Surfer Lani'],
    leader: { name: 'Captain Marina', badge: 'Tide Badge', icon: '🌊', team: [['puffloon', 17], ['crabastion', 18], ['quillord', 20]], say: 'The tide takes the slow ones first. Ready?' },
    challenges: [
      { ev: 'catch', n: 2, text: 'Catch 2 wild Foldlings' },
      { ev: 'swap', n: 10, text: 'Swap Foldlings 10 times in battle' },
      { ev: 'fast', n: 1, text: 'Win a battle in 3 turns or fewer' }] },
  { id: 'works', name: 'Thunder Works', x: 60, y: 27, lv: [19, 22], sky: ['#4b5578', '#e8a85c'], ground: '#6d6f7d',
    blurb: 'An old power plant that never quite switched off.',
    spawns: ['bulbird', 'boltick', 'magmug', 'cindram', 'patchcat', 'rollabolt', 'embrush'], trainers: ['Engineer Watt', 'Rocker Zed', 'Welder Pim'],
    leader: { name: 'Chief Volta', badge: 'Spark Badge', icon: '⚡', team: [['ampbeetle', 24], ['cauldroar', 24], ['chandelark', 25]], say: 'I run on nine thousand volts and no sleep. Let’s go!' },
    challenges: [
      { ev: 'catchType', type: 'spark', n: 1, text: 'Catch a Spark Foldling' },
      { ev: 'have', what: 'evolved', n: 1, text: 'Have a grown-up Foldling on your team' },
      { ev: 'super', n: 6, text: 'Land 6 strong ▲ hits (try Stone)' }] },
  { id: 'hollow', name: 'Whisper Hollow', x: 76, y: 64, lv: [25, 28], sky: ['#3a2b5c', '#a884b8'], ground: '#4d4468',
    blurb: 'The fog knows your name. It is probably fine.',
    spawns: ['umbrolly', 'dreamcap', 'maskit', 'acornip', 'waxwisp', 'strawcaw', 'belfrybat'], trainers: ['Medium Ivy', 'Dreamer Sol', 'Lanternist Nim'],
    leader: { name: 'Seer Morwen', badge: 'Lantern Badge', icon: '🏮', team: [['somnishroom', 30], ['masquerare', 31], ['gloombrella', 32]], say: 'I have already seen how this ends. Have you?' },
    challenges: [
      { ev: 'catchType', type: 'shade', n: 1, text: 'Catch a Shade Foldling' },
      { ev: 'status', n: 6, text: 'Burn, poison or weaken foes 6 times (Ember, Shade, Spark)' },
      { ev: 'flawless', n: 2, text: 'Win 2 battles with nobody fainting' }] },
  { id: 'summit', name: 'Crown Summit', x: 90, y: 24, lv: [32, 35], sky: ['#8fb8ee', '#fdf3f3'], ground: '#dfe8f2',
    blurb: 'Above the clouds, only champions and dragons.',
    spawns: ['noodrake', 'yakumulus', 'cairnhound', 'galekite', 'velvane', 'brrcub', 'hatchling', 'manelion'], trainers: ['Ace Rhea', 'Ace Corin', 'Wyrm Tamer Yu'],
    leader: { name: 'Leader Aurel', badge: 'Crown', icon: '👑', team: [['leviajel', 37], ['pyrram', 37], ['yakumulus', 38], ['skywyrm', 40]], say: 'Every road climbs to this place. Every legend starts here. Show me yours.' },
    challenges: [
      { ev: 'catchType', type: 'wyrm', n: 1, text: 'Catch a Wyrm Foldling' },
      { ev: 'have', what: 'dex', n: 15, text: 'Record 15 Foldlings in your Almanac' },
      { ev: 'trainer', n: 2, text: 'Win 2 ace trainer duels' }] },
  { id: 'reef', name: 'Coral Deep', x: 91, y: 86, lv: [37, 39], sky: ['#0f5c86', '#3aa6bb'], ground: '#cbbd96',
    blurb: 'A world on the sea floor. In the wild you can swim upward again and again.',
    spawns: ['trotide', 'clamuse', 'glowgulp', 'kelpaca', 'trotide', 'crabastion', 'pointelle'], trainers: ['Diver Pax', 'Pearl Hunter Suli', 'Sub Pilot Gus'],
    leader: { name: 'Leader Nerissa', badge: 'Pearl Badge', icon: '🐚', team: [['glowgulp', 41], ['kelpaca', 42], ['oraclam', 43], ['cavaltide', 44]], say: 'Up there you were a champion. Down here, everyone learns to breathe again.' },
    challenges: [
      { ev: 'catch', n: 3, text: 'Catch 3 wild Foldlings' },
      { ev: 'super', n: 8, text: 'Land 8 strong ▲ hits (try Spark)' },
      { ev: 'flawless', n: 2, text: 'Win 2 battles with nobody fainting' }] },
  { id: 'caldera', name: 'Cinder Caldera', x: 62, y: 89, lv: [41, 43], sky: ['#3a1a24', '#c4572f'], ground: '#4a4040',
    blurb: 'An island inside a volcano. In the wild the black stones sink under your feet, so keep moving!',
    spawns: ['toastoad', 'flintfawn', 'bellowcan', 'popcorgi', 'toastoad', 'kilnfox', 'cauldroar'], trainers: ['Smith Hilda', 'Ash Walker Ren', 'Stoker Boz'],
    leader: { name: 'Leader Brand', badge: 'Magma Badge', icon: '🌋', team: [['bellowcan', 44], ['popcorgi', 45], ['obsidoe', 46], ['toadstove', 47]], say: 'Good steel and good teams are made the same way. Into the fire!' },
    challenges: [
      { ev: 'catchType', type: 'ember', n: 1, text: 'Catch an Ember Foldling' },
      { ev: 'fast', n: 2, text: 'Win 2 battles in 3 turns or fewer' },
      { ev: 'trainer', n: 3, text: 'Win 3 trainer duels' }] },
  { id: 'starfall', name: 'Starfall Isles', x: 31, y: 90, lv: [44, 47], sky: ['#0b0a2a', '#4b408e'], ground: '#8a86b0',
    blurb: 'Islands adrift among the stars. You weigh almost nothing here, so every jump is a giant leap.',
    spawns: ['cometten', 'lullamb', 'astronewt', 'meteorhino', 'cometten', 'nimbusnake', 'wicklord'], trainers: ['Cadet Nova', 'Comet Chaser Lio', 'Moonkeeper Ada'],
    leader: { name: 'Leader Vesper', badge: 'Star Crown', icon: '🌠', team: [['astronewt', 47], ['meteorhino', 48], ['eclipsheep', 49], ['galactiger', 50]], say: 'I have watched your light climb all the way up here. Let me see how bright it burns.' },
    challenges: [
      { ev: 'catch', n: 3, text: 'Catch 3 wild Foldlings' },
      { ev: 'have', what: 'dex', n: 25, text: 'Record 25 Foldlings in your Almanac' },
      { ev: 'block', n: 150, text: 'Block 150 damage with shields' }] },
  { id: 'jungle', name: 'Fernwild Jungle', x: 10, y: 92, lv: [51, 55], sky: ['#5fb8a8', '#e6f2b8'], ground: '#5f8f3f',
    blurb: 'A forest older than the first map. In the wild, the warm wind lets you jump three times in a row.',
    spawns: ['triceratot', 'ankyloaf', 'glidactyl', 'triceratot', 'grovetusk', 'honeyhare', 'somnishroom'], trainers: ['Explorer Moss', 'Vine Swinger Jojo', 'Botanist Olive'],
    leader: { name: 'Leader Liana', badge: 'Fern Badge', icon: '🌴', team: [['ankyloaf', 57], ['glidactyl', 58], ['grovetusk', 59], ['tricerabloom', 60]], say: 'These trees were old when the Crown was a pebble. Did you hear that roar just now?' },
    challenges: [
      { ev: 'catchType', type: 'leaf', n: 1, text: 'Catch a Leaf Foldling' },
      { ev: 'super', n: 10, text: 'Land 10 strong ▲ hits (try Ember)' },
      { ev: 'swap', n: 15, text: 'Swap Foldlings 15 times in battle' }] },
  { id: 'fossil', name: 'Fossil Valley', x: 9, y: 34, lv: [61, 66], sky: ['#c9683e', '#fbe0a4'], ground: '#c8955f',
    blurb: 'Bones, amber and one enormous set of footprints. In the wild you run as fast as a raptor.',
    spawns: ['stegawatt', 'ankyloaf', 'glidactyl', 'stegawatt', 'tricerabloom', 'dolmastiff', 'forgecan'], trainers: ['Digger Pearl', 'Bone Collector Otis', 'Professor Flint'],
    leader: { name: 'Leader Digby', badge: 'Fossil Crown', icon: '🦴', team: [['ankyloaf', 68], ['stegawatt', 69], ['tricerabloom', 70], ['dracrown', 72]], say: 'I have dug up every secret in this valley but one. It is awake, and it is hungry. Prove you are ready for it!' },
    challenges: [
      { ev: 'catchType', type: 'spark', n: 1, text: 'Catch a Spark Foldling' },
      { ev: 'have', what: 'dex', n: 35, text: 'Record 35 Foldlings in your Almanac' },
      { ev: 'flawless', n: 3, text: 'Win 3 battles with nobody fainting' }] },
  { id: 'eclipse', name: 'Eclipse Isle', x: 46, y: 91, lv: [69, 73], sky: ['#5a4a9a', '#ffc48a'], ground: '#b7a050',
    blurb: 'Half of this island is always day and half is always night, so it needs two gyms. In the wild, you drift down as softly as moonlight.',
    spawns: ['solion', 'lunabun', 'glidactyl', 'velvane', 'stegawatt', 'chandelark', 'gloombrella'], trainers: ['Gardener Ray', 'Stargazer Nova', 'Sunkeeper Aurum'],
    gym: 'Sun Gym', leader: { name: 'Leader Soleil', badge: 'Sun Crown', icon: '☀️', team: [['tricerabloom', 74], ['chandelark', 74], ['pyrram', 75], ['solion', 76]], say: 'You stood still, you stood alone, and you struck like noon. Now let us see you shine!' },
    challenges: [
      { ev: 'dial', n: 1, walk: 1, text: 'Stand perfectly still on the sundial for 10 seconds' },
      { ev: 'alone', n: 1, text: 'Win a trainer duel with just one Foldling on your team' },
      { ev: 'bighit', n: 1, text: `Deal ${BIG_HIT} damage with a single card` }],
    second: { id: 'eclipse2', gym: 'Moon Gym', trainers: ['', '', 'Moonkeeper Argent'],
      leader: { name: 'Leader Selene', badge: 'Moon Crown', icon: '🌙', team: [['gloombrella', 74], ['oraclam', 75], ['galactiger', 75], ['lunabun', 77]], say: 'You found my lanterns in the dark, and you held on when the light was nearly gone. Good. I never go easy on the brave.' },
      challenges: [
        { ev: 'lamps', n: 5, walk: 1, text: 'Light the 5 moon lanterns, from the smallest to the tallest' },
        { ev: 'brink', n: 1, text: 'Win a battle while your fighter has less than a third of its health' },
        { ev: 'trio', n: 1, text: 'Win a battle where all 3 of your Foldlings take part and nobody faints' }] } },
  { id: 'festival', name: 'Drumberry Fields', x: 28, y: 62, lv: [73, 76], sky: ['#d8698a', '#ffdca8'], ground: '#a3a850',
    blurb: 'The harvest festival never ends here. Berries as big as your head, and drums you can feel in your paws.',
    spawns: ['honeyhare', 'popcorgi', 'manelion', 'honeyhare', 'oakhog', 'rootlord', 'kilnfox', 'dynadillo'], trainers: ['Berry Picker Poppy', 'Piper Fenn', 'Drum Major Rolo'],
    leader: { name: 'Leader Tambor', badge: 'Drum Crown', icon: '🥁', items: ['tonic', 'tonic', 'drum', 'drum'], team: [['popcorgi', 75], ['manelion', 76], ['rootlord', 77], ['toastodon', 78]], say: 'Hear that? It is your own heart, keeping time. I bring Berry Tonics and War Drums to every duel. What do you bring?' },
    challenges: [
      { ev: 'wilds', n: 1, walk: 1, text: 'Explore the wild here and reach the glowing gate' },
      { ev: 'drums', n: 3, walk: 1, text: 'Listen to the Festival Drums and play back 3 tunes' },
      { ev: 'noitems', n: 1, text: 'Win a trainer duel without playing any trainer cards' }] },
];
// An area can have a second gym with its own challenges, leader and badge; it is shaped like a small area.
const gyms = a => a.second ? [a, a.second] : [a];
const LAST = AREAS.length - 1;
