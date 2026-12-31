// Name check: node tests/names.js  (two files must never give the same button action or the same function name)
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../js'), seen = {};
for (const f of fs.readdirSync(dir)) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^(acts\.\w+) = |^(?:async )?function (\w+)|^(?:const|let|class) (\w+)/gm)) {
  const n = m[1] || m[2] || m[3]; if (seen[n]) throw Error(`${n} is in both ${seen[n]} and ${f}`); seen[n] = f;
}
console.log(`${Object.keys(seen).length} names checked, none used twice`);
