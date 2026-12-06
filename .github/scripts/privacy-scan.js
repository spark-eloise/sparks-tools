'use strict';
// Privacy scanner. Looks for personal information and secrets in issues, comments,
// pull requests and commits. It NEVER repeats what it finds: it only reports
// where (title, body, file and line) and what kind (email, phone, ...).
const fs = require('fs');
const path = require('path');

const IGNORE_MARK = 'privacy-scan: ignore';
const MARKER = '<!-- privacy-scan -->';
const SKIP_DIRS = ['dist/', 'assets/', 'node_modules/', '.git/'];

const ALLOW_DOMAINS = ['users.noreply.github.com', 'example.com', 'example.org', 'example.net', 'localhost'];
const ALLOW_EMAILS = ['noreply@github.com', 'noreply@anthropic.com'];
const FILE_EXT_TLDS = new Set(['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico', 'css', 'js', 'json', 'html', 'md', 'yml', 'yaml', 'txt', 'woff', 'woff2']);
const ALLOW_PATH_NAMES = new Set(['user', 'users', 'runner', 'runneradmin', 'ubuntu', 'node', 'root', 'you', 'me', 'name', 'username', 'yourname', 'shared']);

const luhn = (digits) => {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = +digits[i];
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
};
const ibanOk = (raw) => {
  const s = raw.replace(/ /g, '').toUpperCase();
  if (s.length < 15 || s.length > 34) return false;
  const moved = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const v = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) rem = (rem * 10 + +d) % 97;
  }
  return rem === 1;
};

function readAllow() {
  const out = [];
  try {
    const f = path.join(process.env.GITHUB_WORKSPACE || '.', '.github', 'privacy-allow.txt');
    for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
      const t = l.trim().toLowerCase();
      if (t && !t.startsWith('#')) out.push(t);
    }
  } catch (e) { /* no allow file */ }
  return out;
}

const emailHit = (line, allow) => {
  const re = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.([A-Za-z]{2,}))/g;
  let m;
  while ((m = re.exec(line))) {
    const email = m[0].toLowerCase(), domain = m[1].toLowerCase(), tld = m[2].toLowerCase(), local = email.split('@')[0];
    if (ALLOW_EMAILS.includes(email) || allow.includes(email) || allow.includes('@' + domain)) continue;
    if (ALLOW_DOMAINS.some((d) => domain === d || domain.endsWith('.' + d))) continue;
    if (allow.some((a) => a.startsWith('@') && domain.endsWith(a.slice(1)))) continue;
    if (FILE_EXT_TLDS.has(tld)) continue;               // icon@2x.png
    if (local === 'git' && /^(github|gitlab)\.com$/.test(domain)) continue; // ssh urls
    return true;
  }
  return false;
};

const phoneHit = (line) =>
  /(?<![\w.])(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\w)/.test(line) ||
  /(?<![\w.])\+\d{1,3}[\s.-]?\d{1,4}(?:[\s.-]?\d{2,4}){2,4}(?!\w)/.test(line);

const cardHit = (line) => {
  const re = /\b(?:\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{1,7}|\d{4}[ -]\d{6}[ -]\d{5})\b/g;
  let m;
  while ((m = re.exec(line))) {
    const d = m[0].replace(/\D/g, '');
    if (d.length >= 13 && d.length <= 19 && luhn(d) && !/^(\d)\1+$/.test(d)) return true;
  }
  return false;
};
const sinHit = (line) => {
  const re = /\b\d{3}[ -]\d{3}[ -]\d{3}\b/g;
  let m;
  while ((m = re.exec(line))) { const d = m[0].replace(/\D/g, ''); if (luhn(d) && !/^(\d)\1+$/.test(d)) return true; }
  return false;
};
const ssnHit = (line) => {
  const re = /\b(\d{3})-(\d{2})-(\d{4})\b/g;
  let m;
  while ((m = re.exec(line))) { if (m[1] !== '000' && m[1] !== '666' && m[1][0] !== '9' && m[2] !== '00' && m[3] !== '0000') return true; }
  return false;
};
const ibanHit = (line) => {
  const re = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g;
  let m;
  while ((m = re.exec(line))) if (ibanOk(m[0])) return true;
  return false;
};
const pathHit = (line) => {
  const re = /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)([A-Za-z0-9._-]+)/g;
  let m;
  while ((m = re.exec(line))) if (!ALLOW_PATH_NAMES.has(m[1].toLowerCase())) return true;
  return false;
};
const secretHit = (line) => {
  if (/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35})/.test(line)) return true;
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(line)) return true;
  if (/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(line)) return true;
  const m = /\b(?:password|passwd|pwd|secret|token|api[_-]?key|apikey|auth)\b["']?\s*[:=]\s*["']?([A-Za-z0-9_\-+/=]{16,})/i.exec(line);
  return !!(m && /\d/.test(m[1]) && /[A-Za-z]/.test(m[1]));
};
const addressHit = (line) =>
  // English: long words in any case; abbreviations and lane/drive/court/place only after a Capitalised name
  /\b\d{1,5}[A-Za-z]?,?\s+(?:[A-Za-z0-9.'’-]+\s+){0,3}?(?:street|avenue|road|boulevard)\b/i.test(line) ||
  /\b\d{1,5}[A-Za-z]?,?\s+(?:[A-Z][A-Za-z0-9.'’-]*\s+){1,4}(?:St|Ave|Rd|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Place|Pl)\b/.test(line) ||
  // French: number, then rue / chemin / boulevard ...
  /\b\d{1,5}[A-Za-z]?,?\s+(?:rue|chemin|boulevard|boul\.?|avenue|montée|rang)\s+\S/i.test(line) ||
  /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]\d[ABCEGHJ-NPRSTV-Z]\d\b/.test(line);   // Canadian postal code

const DETECTORS = [
  ['email address', (l, o) => emailHit(l, o.allow)],
  ['phone number', phoneHit],
  ['street address or postal code', addressHit],
  ['key, token or password', secretHit],
  ['card number', cardHit],
  ['social insurance / security number', (l) => sinHit(l) || ssnHit(l)],
  ['bank account (IBAN)', ibanHit],
  ['local file path with a user name', pathHit],
];

// Returns [{type, line}] for text. line is 1-based. Never returns the matched text.
function scanText(text, opts = {}) {
  const o = { allow: opts.allow || [], terms: opts.terms || [] };
  const out = [], seen = new Set();
  const push = (type, line) => { const k = type + '#' + line; if (!seen.has(k)) { seen.add(k); out.push({ type, line }); } };
  String(text || '').split('\n').forEach((raw, i) => {
    if (raw.length > 2000 || raw.toLowerCase().includes(IGNORE_MARK)) return;
    for (const [type, fn] of DETECTORS) if (fn(raw, o)) push(type, i + 1);
    const low = raw.toLowerCase();
    for (const t of o.terms) if (low.includes(t)) { push('one of your private terms', i + 1); break; }
  });
  return out;
}

function addedLines(patch) {
  const out = [];
  let n = 0;
  for (const l of String(patch || '').split('\n')) {
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(l);
    if (m) { n = +m[1]; continue; }
    if (l.startsWith('+')) { out.push({ line: n, text: l.slice(1) }); n++; }
    else if (!l.startsWith('-') && !l.startsWith('\\')) n++;
  }
  return out;
}

const skipPath = (f) => SKIP_DIRS.some((d) => f.startsWith(d) || f.includes('/' + d));

function scanPatch(file, patch, opts, add) {
  if (skipPath(file) || !patch) return;
  for (const a of addedLines(patch)) {
    if (a.text.length > 2000 || a.text.toLowerCase().includes(IGNORE_MARK)) continue;
    for (const f of scanText(a.text, opts)) add(`file ${file}`, f.type, a.line);
  }
}

const mailAllowed = (email, allow) => {
  const e = String(email || '').toLowerCase();
  if (!e) return true;
  return !emailHit(e, allow);
};

function walk(dir, base, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name), rel = path.relative(base, full).split(path.sep).join('/');
    if (name === '.git') continue;
    const st = fs.statSync(full);
    if (st.isDirectory()) { if (!skipPath(rel + '/')) walk(full, base, out); }
    else if (st.size < 1000000) out.push({ full, rel });
  }
}

const describe = (findings) => {
  const g = new Map();
  for (const f of findings) {
    const k = f.where + (f.line ? ` (line ${f.line})` : '');
    if (!g.has(k)) g.set(k, new Set());
    g.get(k).add(f.type);
  }
  return [...g].map(([k, v]) => `- ${k}: ${[...v].join(', ')}`).join('\n');
};

async function run({ github, context, core }) {
  const { owner, repo } = context.repo;
  const ev = context.eventName, p = context.payload;
  const allow = readAllow();
  const terms = (process.env.PRIVACY_TERMS || '').split('\n').map((s) => s.trim().toLowerCase()).filter((s) => s.length >= 3);
  const opts = { allow, terms };
  const findings = [];
  const add = (where, type, line) => findings.push({ where, type, line });
  const addText = (where, text) => { for (const f of scanText(text, opts)) add(where, f.type, f.line); };
  const addCommitMeta = (label, c) => {
    const author = c.author && c.author.email, committer = c.committer && c.committer.email;
    if (!mailAllowed(author, allow)) add(`${label}, author email`, 'email address');
    if (!mailAllowed(committer, allow)) add(`${label}, committer email`, 'email address');
    addText(`${label}, message`, c.message);
  };

  if (p.sender && p.sender.type === 'Bot' && ev !== 'push') { core.info('Bot event, skipped.'); return; }

  let number = null;
  if (ev === 'issues') {
    number = p.issue.number;
    addText('the issue title', p.issue.title);
    addText('the issue description', p.issue.body);
  } else if (ev === 'issue_comment') {
    number = p.issue.number;
    addText('a comment', p.comment.body);
  } else if (ev === 'pull_request') {
    number = p.pull_request.number;
    addText('the pull request title', p.pull_request.title);
    addText('the pull request description', p.pull_request.body);
    const files = await github.paginate(github.rest.pulls.listFiles, { owner, repo, pull_number: number, per_page: 100 });
    for (const f of files) scanPatch(f.filename, f.patch, opts, add);
    const commits = await github.paginate(github.rest.pulls.listCommits, { owner, repo, pull_number: number, per_page: 100 });
    for (const c of commits) addCommitMeta(`commit ${c.sha.slice(0, 7)}`, { author: c.commit.author, committer: c.commit.committer, message: c.commit.message });
  } else if (ev === 'push') {
    for (const c of (p.commits || [])) {
      addCommitMeta(`commit ${c.id.slice(0, 7)}`, { author: c.author, committer: c.committer, message: c.message });
      const full = await github.rest.repos.getCommit({ owner, repo, ref: c.id });
      for (const f of (full.data.files || [])) scanPatch(f.filename, f.patch, opts, (w, t, l) => add(`commit ${c.id.slice(0, 7)}, ${w}`, t, l));
    }
  } else if (ev === 'workflow_dispatch') {
    const base = process.env.GITHUB_WORKSPACE || '.';
    const files = []; walk(base, base, files);
    for (const f of files) {
      const buf = fs.readFileSync(f.full);
      if (buf.includes(0)) continue;
      for (const x of scanText(buf.toString('utf8'), opts)) add(`file ${f.rel}`, x.type, x.line);
    }
  } else { core.info('Event not scanned: ' + ev); return; }

  // Not tied to an issue or PR: report by log (and a new issue for pushes).
  if (number === null) {
    if (!findings.length) { core.info('Privacy scan: nothing found.'); return; }
    const list = describe(findings);
    core.info('Possible personal information (not repeated here):\n' + list);
    if (ev === 'push') {
      try { await github.rest.issues.createLabel({ owner, repo, name: 'code-black', color: '000000', description: 'Personal information exposed in the repo' }); } catch (e) { /* exists */ }
      await github.rest.issues.create({
        owner, repo, labels: ['code-black'],
        title: `Code Black: possible personal info in ${(p.head_commit && p.head_commit.id || context.sha).slice(0, 7)}`,
        body: `@${owner}\n\nThe privacy scanner found what looks like personal information in a push to main. It is not repeated here on purpose.\n\n${list}\n\n**What to do:** remove it and check the history. If it is real, rewrite or purge it, and rotate any key or password. If it is a false positive, add \`${IGNORE_MARK}\` on that line.`
      });
    }
    core.setFailed(`Possible personal information found (${findings.length}). See the log.`);
    return;
  }

  // Tied to an issue, comment or pull request: upsert one comment, label, fail.
  const comments = await github.paginate(github.rest.issues.listComments, { owner, repo, issue_number: number, per_page: 100 });
  const mine = comments.find((c) => (c.body || '').includes(MARKER));
  if (!findings.length) {
    if (mine) {
      await github.rest.issues.deleteComment({ owner, repo, comment_id: mine.id });
      try { await github.rest.issues.removeLabel({ owner, repo, issue_number: number, name: 'code-black' }); } catch (e) { /* not set */ }
    }
    core.info('Privacy scan: nothing found.');
    return;
  }
  const list = describe(findings);
  const body = `${MARKER}\n### ⚠️ Possible personal information (Code Black)\n\n@${owner} the privacy scanner found what looks like personal information or a secret. It is **not repeated here on purpose**.\n\n${list}\n\n**What to do**\n1. Remove it from the places listed above.\n2. Edited text stays in GitHub's history. If it is real, delete the comment, issue or commit, and rotate any key or password.\n3. If it is a false positive, write \`${IGNORE_MARK}\` on the same line, or add the address to \`.github/privacy-allow.txt\`.`;
  if (mine) await github.rest.issues.updateComment({ owner, repo, comment_id: mine.id, body });
  else await github.rest.issues.createComment({ owner, repo, issue_number: number, body });
  try { await github.rest.issues.createLabel({ owner, repo, name: 'code-black', color: '000000', description: 'Personal information exposed in the repo' }); } catch (e) { /* exists */ }
  await github.rest.issues.addLabels({ owner, repo, issue_number: number, labels: ['code-black'] });
  core.info('Possible personal information (not repeated here):\n' + list);
  core.setFailed(`Possible personal information found (${findings.length}). See the comment.`);
}

module.exports = { run, scanText, addedLines };
