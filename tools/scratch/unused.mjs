// names defined or imported at the top of a file and never used again: node unused.mjs files...
import fs from 'node:fs';
for (const f of process.argv.slice(2)) {
  const s = fs.readFileSync(f, 'utf8');
  const code = s.replace(/\.\.\./g, ' ').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const names = new Set();
  for (const m of code.matchAll(/^import (?:(\w+)|(?:\* as (\w+))|(?:\{([^}]*)\})) from/gm)) {
    if (m[1]) names.add(m[1]); if (m[2]) names.add(m[2]);
    if (m[3]) for (const n of m[3].split(',')) { const x = n.trim().split(/\s+as\s+/).pop(); if (x) names.add(x); }
  }
  for (const m of code.matchAll(/^(export )?(?:const|let|function|class) (\w+)/gm)) if (!m[1]) names.add(m[2]);
  for (const m of code.matchAll(/^(export )?const \{([^}]*)\} =/gm)) if (!m[1]) for (const n of m[2].split(',')) { const x = n.trim().split(':').pop().trim(); if (x) names.add(x); }
  const dead = [...names].filter((n) => (code.match(new RegExp(`(?<![\\w$.])${n}(?![\\w$])`, 'g')) || []).length < 2);
  if (dead.length) console.log(f, dead.join(' '));
}
