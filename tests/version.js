// Every file in index.html must carry the same version number: node tests/version.js
const h = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8');
const files = h.match(/(?:src|href)="(?:js|css)\/[^"]+"/g), v = new Set(files.map(f => (f.match(/\?v=(\d+)"/) || [])[1]));
if (v.size !== 1 || v.has(undefined)) { console.log('Version numbers do not match', [...v]); process.exitCode = 1; } else console.log(`${files.length} files, all version ${[...v][0]}`);
