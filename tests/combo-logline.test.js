// Combo loglines must vary by index instead of reusing one surface template.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLogline, TEMPLATES } from '../scripts/ideas/combo-logline.js';

const parts = {
  archetypes: { name: '档案员', want: '找回被抽走的一页' },
  engines: { name: '记忆伪造', stakes: '越接近真相，越不确定谁在替谁记忆' },
  settings: { name: '轨道孤站' },
  twists: { name: '记录是活的' },
  costs: { name: '身份' },
  motifs: { name: '回响/复制' },
};

test('event engines avoid the rule-shaped logline template', () => {
  const eventLine = buildLogline({ ...parts, engines: { ...parts.engines, id: 'eng-ship-decay' } }, 6);
  assert.ok(!eventLine.includes('一条规矩'));
  const ruleLine = buildLogline({ ...parts, engines: { ...parts.engines, id: 'eng-predictive-audit' } }, 6);
  assert.ok(ruleLine.includes('一条规矩'));
});

test('combo logline uses seven distinct templates', () => {
  assert.equal(TEMPLATES.length, 7);
  const lines = TEMPLATES.map((_, index) => buildLogline(parts, index));
  assert.equal(new Set(lines).size, 7);
  assert.ok(lines.every((line) => line.includes('档案员')));
});
