// Combo redundancy heuristics: same-name/tag overlap and same concept across
// archetype↔engine / engine↔twist / engine↔motif should be detected, while
// unrelated components should stay neutral.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conceptOverlapCount, semanticCollision, semanticOverlap, settingMismatch } from '../scripts/ideas/combo-overlap.js';

const card = (name, tags = []) => ({ name, tags });

test('semanticOverlap catches containment and repeated tags', () => {
  assert.equal(semanticOverlap([card('记忆'), card('记忆是录音')]), 1);
  assert.equal(semanticOverlap([card('甲', ['记忆', '身份']), card('乙', ['身份', '记忆'])]), 1);
  assert.equal(semanticOverlap([card('甲', ['记忆']), card('乙', ['身份'])]), 0);
});

test('ship engines reject inland settings', () => {
  assert.equal(settingMismatch({
    engines: { id: 'eng-ship-decay' },
    settings: { id: 'set-border-town' },
  }), 1);
  assert.equal(settingMismatch({
    engines: { id: 'eng-ship-decay' },
    settings: { id: 'set-colony-ship' },
  }), 0);
});

test('semanticCollision catches pairs sharing two broad concept families', () => {
  assert.equal(semanticCollision([
    card('甲', ['记忆', '时间']),
    card('乙', ['身份', '循环']),
  ]), 1);
  assert.equal(semanticCollision([
    card('甲', ['记忆', '时间']),
    card('乙', ['隔离', '资源']),
  ]), 0);
});

test('conceptOverlapCount catches engine and twist/motif sharing a concept', () => {
  const base = {
    archetypes: card('赏金猎人'),
    engines: card('模拟抉择', ['模拟']),
    settings: card('殖民星舰'),
    twists: card('模拟/镜像', ['模拟']),
    costs: card('时间'),
    motifs: card('战斗'),
  };
  assert.equal(conceptOverlapCount(base), 1);
  assert.equal(conceptOverlapCount({
    ...base,
    engines: card('造物测试', ['造物']),
    twists: card('造物就是目标', ['造物']),
  }), 1);
  assert.equal(conceptOverlapCount({
    ...base,
    engines: card('隔离失守', ['隔离']),
    twists: card('预言是骗局', ['预言']),
    motifs: card('机械/系统', ['机械']),
  }), 0);
});

test('conceptOverlapCount checks archetype to engine as well', () => {
  assert.equal(conceptOverlapCount({
    archetypes: card('预知成瘾者', ['预知']),
    engines: card('预知审计', ['预知']),
    settings: card('殖民星舰'),
    twists: card('规则本身是谎言'),
    costs: card('时间'),
    motifs: card('机械/系统'),
  }), 1);
});
