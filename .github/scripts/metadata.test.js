'use strict';
// Run with: node .github/scripts/metadata.test.js
const assert = require('assert');
const m = require('./metadata.js');
let n = 0; const t = (name, fn) => { fn(); n++; };

t('type set, label missing -> add label', () => {
  const p = m.planType({ type: 'Feature', labels: [], body: '', action: 'opened' });
  assert.deepStrictEqual(p, { type: 'Feature', setType: false, addLabels: ['enhancement'], removeLabels: [] });
});
t('type wins over a contradicting label', () => {
  const p = m.planType({ type: 'Bug', labels: ['enhancement', 'triage'], body: '', action: 'edited' });
  assert.deepStrictEqual(p, { type: 'Bug', setType: false, addLabels: ['bug'], removeLabels: ['enhancement'] });
});
t('a newly added type label wins over the type', () => {
  const p = m.planType({ type: 'Bug', labels: ['bug', 'setup'], body: '', action: 'labeled', eventLabel: 'setup' });
  assert.deepStrictEqual(p, { type: 'Setup', setType: true, addLabels: [], removeLabels: ['bug'] });
});
t('a non-type label added does not change the type', () => {
  const p = m.planType({ type: 'Idea', labels: ['idea', 'triage'], body: '', action: 'labeled', eventLabel: 'triage' });
  assert.deepStrictEqual(p, { type: 'Idea', setType: false, addLabels: [], removeLabels: [] });
});
t('no type, a label -> type from the label', () => {
  const p = m.planType({ type: null, labels: ['backend'], body: '', action: 'opened' });
  assert.deepStrictEqual(p, { type: 'Backend', setType: true, addLabels: [], removeLabels: [] });
});
t('no type, no label -> guessed from the form headings', () => {
  const p = m.planType({ type: null, labels: [], body: '### Hypothesis\n\nx\n\n### What to measure\n\ny', action: 'opened' });
  assert.deepStrictEqual(p, { type: 'Experiment', setType: true, addLabels: ['experiment'], removeLabels: [] });
});
t('nothing to go on -> Idea', () => assert.strictEqual(m.guessType('hello'), 'Idea'));

const now = new Date('2026-12-06T16:00:00Z');
t('empty fields: defaults, target = start + 1 day', () => {
  const f = m.planFields({ values: [], type: 'Feature', labels: [], createdAt: '2026-12-06T15:00:00Z', now });
  assert.deepStrictEqual(f.map(x => x.value), ['Medium', '2026-12-06', '2026-12-07', 'Low']);
});
t('bug defaults to High', () => {
  const f = m.planFields({ values: [], type: 'Bug', labels: [], createdAt: '2026-12-06T15:00:00Z', now });
  assert.strictEqual(f[0].value, 'High');
});
t('start date uses Toronto time (late evening UTC-5)', () => {
  const f = m.planFields({ values: [], type: 'Idea', labels: [], createdAt: '2026-12-07T03:00:00Z', now });
  assert.strictEqual(f[1].value, '2026-12-06');
});
t('existing values are kept', () => {
  const values = [
    { issue_field_id: 50009938, value: 1, single_select_option: { name: 'Low' } },
    { issue_field_id: 50009939, value: '2026-12-01' },
    { issue_field_id: 50009940, value: '2026-12-03' },
    { issue_field_id: 50009941, value: 2, single_select_option: { name: 'High' } },
  ];
  assert.deepStrictEqual(m.planFields({ values, type: 'Bug', labels: [], createdAt: '2026-12-01T00:00:00Z', now }), []);
});
t('code-black label forces Code Black and target today', () => {
  const values = [
    { issue_field_id: 50009938, value: 1, single_select_option: { name: 'Low' } },
    { issue_field_id: 50009940, value: '2026-12-09' },
  ];
  const f = m.planFields({ values, type: 'Bug', labels: ['code-black'], createdAt: '2026-12-06T15:00:00Z', now });
  assert.deepStrictEqual(f, [
    { field_id: 50009938, value: 'Code Black' }, { field_id: 50009939, value: '2026-12-06' },
    { field_id: 50009940, value: '2026-12-06' }, { field_id: 50009941, value: 'Low' },
  ]);
});
t('PR label from the ticked box', () => {
  assert.strictEqual(m.prLabel('- [ ] **Bug fix**\n- [x] **Refactor / Chore** (x)'), 'setup');
  assert.strictEqual(m.prLabel('- [x] **Documentation**'), 'documentation');
  assert.strictEqual(m.prLabel('- [ ] **Bug fix**'), null);
});
console.log(`${n} tests passed`);
