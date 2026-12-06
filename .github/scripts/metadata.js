'use strict';
// Metadata robot. Makes every open issue and pull request complete:
//   issues: assignee, type, a matching label, milestone, Priority, Start date, Target date, Effort
//   pull requests: assignee, label, milestone
// It only fills what is missing, except that it fixes a label and a type that contradict
// each other, and sets Priority to Code Black when the item has the code-black label.
// Changes made with GITHUB_TOKEN do not trigger workflows, so it never loops.

const OWNER_LOGIN = 'spark-eloise';
const TZ = 'America/Toronto';
const DEFAULT_MILESTONE = 'Backlog';

// Issue type -> label. Order matters: it is the order in AGENTS.md.
const TYPES = [
  ['Bug', 'bug'], ['Feature', 'enhancement'], ['Decision', 'decision'], ['Experiment', 'experiment'],
  ['Idea', 'idea'], ['Setup', 'setup'], ['Frontend', 'frontend'], ['Backend', 'backend'],
];
const labelOf = (type) => (TYPES.find(t => t[0].toLowerCase() === String(type).toLowerCase()) || [])[1];
const typeOf = (label) => (TYPES.find(t => t[1] === String(label).toLowerCase()) || [])[0];

// Headings that only one issue form uses, to guess the type of an issue that has neither type nor label.
const FORM_HEADINGS = [
  ['Bug', ['what happened?', 'steps to reproduce']],
  ['Feature', ['problem statement', 'proposed solution']],
  ['Decision', ['the choice']],
  ['Experiment', ['hypothesis', 'what to measure']],
  ['Idea', ['the idea']],
  ['Setup', ['what to set up']],
  ['Frontend', ['where on the page']],
  ['Backend', ['which part']],
];

// Issue fields (organization level). Single-select values are option names.
const FIELDS = { priority: 50009938, start: 50009939, target: 50009940, effort: 50009941 };

// PR template "Type of Change" box -> label.
const PR_BOXES = [
  [/bug fix/i, 'bug'], [/new feature/i, 'enhancement'], [/breaking change/i, 'enhancement'],
  [/refactor|chore/i, 'setup'], [/documentation/i, 'documentation'],
];

function dayIn(tz, date) {
  // YYYY-MM-DD of a date in the given time zone.
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
function addDays(ymd, n) {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function guessType(body) {
  const heads = new Set();
  for (const line of String(body || '').replace(/\r/g, '').split('\n')) {
    const m = line.match(/^#{2,4}\s+(.+?)\s*$/);
    if (m) heads.add(m[1].trim().toLowerCase());
  }
  for (const [type, hs] of FORM_HEADINGS) if (hs.some(h => heads.has(h))) return type;
  return 'Idea'; // AGENTS.md: if no type fits, use Idea.
}

// Decide the issue type and the type labels. Pure function, tested in metadata.test.js.
//   action: the event action ('labeled', 'typed', ...) or '' for a sweep
//   eventLabel: the label added or removed by the event, if any
function planType({ type, labels, body, action, eventLabel }) {
  const typeLabels = labels.filter(l => typeOf(l));
  let want;
  if (action === 'labeled' && typeOf(eventLabel)) want = typeOf(eventLabel); // the newest label wins
  else if (type && labelOf(type)) want = TYPES.find(t => t[0].toLowerCase() === type.toLowerCase())[0];
  else if (typeLabels.length) want = TYPES.find(t => typeLabels.includes(t[1]))[0];
  else want = guessType(body);
  const keep = labelOf(want);
  return {
    type: want,
    setType: !type || type.toLowerCase() !== want.toLowerCase(),
    addLabels: labels.includes(keep) ? [] : [keep],
    removeLabels: typeLabels.filter(l => l !== keep),
  };
}

// Decide which issue fields to fill. Pure function, tested in metadata.test.js.
function planFields({ values, type, labels, createdAt, now }) {
  const have = {};
  for (const v of values || []) have[v.issue_field_id] = v.single_select_option ? v.single_select_option.name : v.value;
  const codeBlack = labels.includes('code-black');
  const today = dayIn(TZ, now);
  const start = have[FIELDS.start] || dayIn(TZ, new Date(createdAt));
  const out = [];
  if (codeBlack && have[FIELDS.priority] !== 'Code Black') out.push({ field_id: FIELDS.priority, value: 'Code Black' });
  else if (!have[FIELDS.priority]) out.push({ field_id: FIELDS.priority, value: type === 'Bug' ? 'High' : 'Medium' });
  if (!have[FIELDS.start]) out.push({ field_id: FIELDS.start, value: start });
  if (codeBlack && (!have[FIELDS.target] || have[FIELDS.target] > today)) out.push({ field_id: FIELDS.target, value: today });
  else if (!have[FIELDS.target]) out.push({ field_id: FIELDS.target, value: addDays(start, 1) });
  if (!have[FIELDS.effort]) out.push({ field_id: FIELDS.effort, value: 'Low' });
  return out;
}

function prLabel(body) {
  const lines = String(body || '').split('\n').filter(l => /^\s*[-*]\s*\[[xX]\]/.test(l));
  for (const [re, label] of PR_BOXES) if (lines.some(l => re.test(l))) return label;
  return null;
}

async function pickMilestone(github, owner, repo, core) {
  const open = await github.paginate(github.rest.issues.listMilestones, { owner, repo, state: 'open', per_page: 100 });
  const dated = open.filter(m => m.due_on).sort((a, b) => a.due_on.localeCompare(b.due_on));
  if (dated.length) return dated[0].number;
  if (open.length) return open.sort((a, b) => b.created_at.localeCompare(a.created_at))[0].number;
  const made = await github.rest.issues.createMilestone({ owner, repo, title: DEFAULT_MILESTONE, description: 'Default milestone set by the metadata robot when no other milestone is open.' });
  core.info(`Created milestone ${DEFAULT_MILESTONE}`);
  return made.data.number;
}

async function fixItem({ github, owner, repo, core, number, action = '', eventLabel = '', now = new Date(), cache }) {
  const { data: item } = await github.rest.issues.get({ owner, repo, issue_number: number });
  if (item.state !== 'open') return;
  const isPR = !!item.pull_request;
  const labels = item.labels.map(l => (typeof l === 'string' ? l : l.name).toLowerCase());
  const done = [];

  if (!item.assignees || !item.assignees.length) {
    await github.rest.issues.addAssignees({ owner, repo, issue_number: number, assignees: [OWNER_LOGIN] });
    done.push('assignee');
  }
  if (!item.milestone) {
    if (!cache.milestone) cache.milestone = await pickMilestone(github, owner, repo, core);
    await github.rest.issues.update({ owner, repo, issue_number: number, milestone: cache.milestone });
    done.push('milestone');
  }

  if (isPR) {
    if (!labels.length) {
      const label = prLabel(item.body);
      if (label) { await github.rest.issues.addLabels({ owner, repo, issue_number: number, labels: [label] }); done.push('label ' + label); }
      else core.warning(`#${number}: no box ticked in Type of Change, so no label was added.`);
    }
  } else {
    // Labels set when the issue is created also send 'labeled' events: those are not a newer choice.
    const fresh = now - new Date(item.created_at) < 120 * 1000;
    const plan = planType({ type: item.type && item.type.name, labels, body: item.body, action: fresh ? '' : action, eventLabel });
    if (plan.setType) { await github.request('PATCH /repos/{owner}/{repo}/issues/{issue_number}', { owner, repo, issue_number: number, type: plan.type }); done.push('type ' + plan.type); }
    if (plan.addLabels.length) { await github.rest.issues.addLabels({ owner, repo, issue_number: number, labels: plan.addLabels }); done.push('label ' + plan.addLabels[0]); }
    for (const name of plan.removeLabels) {
      try { await github.rest.issues.removeLabel({ owner, repo, issue_number: number, name }); done.push('removed label ' + name); } catch (e) { /* already gone */ }
    }
    const { data: values } = await github.request('GET /repos/{owner}/{repo}/issues/{issue_number}/issue-field-values', { owner, repo, issue_number: number });
    const finalLabels = labels.filter(l => !plan.removeLabels.includes(l)).concat(plan.addLabels);
    const fields = planFields({ values, type: plan.type, labels: finalLabels, createdAt: item.created_at, now });
    // One request per field, so a field that is not available for this type does not block the others.
    for (const f of fields) {
      try {
        await github.request('POST /repos/{owner}/{repo}/issues/{issue_number}/issue-field-values', { owner, repo, issue_number: number, issue_field_values: [f] });
        done.push(`field ${f.field_id}=${f.value}`);
      } catch (e) { core.warning(`#${number}: could not set field ${f.field_id} (${e.status || ''} ${e.message})`); }
    }
  }
  core.info(`#${number}: ${done.length ? done.join(', ') : 'already complete'}`);
}

async function run({ github, context, core }) {
  const { owner, repo } = context.repo;
  const cache = {};
  const p = context.payload;
  if (context.eventName === 'issues' || context.eventName === 'pull_request') {
    const item = p.issue || p.pull_request;
    const eventLabel = p.label ? p.label.name : '';
    await fixItem({ github, owner, repo, core, number: item.number, action: p.action, eventLabel, cache });
    return;
  }
  // Schedule or manual run: sweep every open issue and pull request.
  const items = await github.paginate(github.rest.issues.listForRepo, { owner, repo, state: 'open', per_page: 100 });
  for (const i of items) {
    try { await fixItem({ github, owner, repo, core, number: i.number, cache }); }
    catch (e) { core.warning(`#${i.number}: ${e.message}`); }
  }
}

module.exports = { run, planType, planFields, prLabel, guessType, dayIn, addDays };
