// Button check: node tests/names.js
// Every button action (acts.something) must be made only once, or the later one silently replaces the first.
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../js'), made = {};
for (const f of fs.readdirSync(dir)) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of src.matchAll(/^acts\.(\w+) = /gm)) (made[m[1]] ||= []).push(f);
}
const twice = Object.keys(made).filter(k => made[k].length > 1);
for (const k of twice) console.log(`acts.${k} is made more than once: ${made[k].join(', ')}`);
console.log(`${Object.keys(made).length} button actions, ${twice.length} made twice`); process.exit(twice.length ? 1 : 0);
