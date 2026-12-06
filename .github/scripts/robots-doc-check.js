'use strict';
// Fails if ROBOTS.md does not keep up with the robots.
// Usage: node .github/scripts/robots-doc-check.js <base-sha> <head-sha>
// Without shas (or with an all-zero base), only the "every workflow is named" check runs.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..', '..');
const doc = fs.readFileSync(path.join(root, 'ROBOTS.md'), 'utf8');
const problems = [];

for (const f of fs.readdirSync(path.join(root, '.github', 'workflows'))) {
  if (/\.ya?ml$/.test(f) && !doc.includes(`.github/workflows/${f}`)) problems.push(`ROBOTS.md does not describe .github/workflows/${f}.`);
}

const [base, head] = process.argv.slice(2);
if (base && head && !/^0+$/.test(base)) {
  const changed = execFileSync('git', ['diff', '--name-only', base, head], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  const robots = changed.filter(f => /^(\.github\/workflows\/|\.github\/scripts\/|scripts\/)/.test(f));
  if (robots.length && !changed.includes('ROBOTS.md')) {
    problems.push(`These robot files changed but ROBOTS.md did not: ${robots.join(', ')}. Update ROBOTS.md so it describes what the robots do now.`);
  }
}

if (problems.length) { console.log(problems.map(p => '- ' + p).join('\n')); process.exit(1); }
console.log('ROBOTS.md is up to date.');
