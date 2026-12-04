// Scene cards must fit the genre: the forensic vocabulary is useful for 悬疑/犯罪 and wrong for
// 修仙/言情/历史/科幻. Keep the two decks structurally parallel and select at draw time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scenecards } from '../scripts/ideas/scenecards.js';
import { hashSeed, mulberry32 } from '../scripts/util.js';

const FORENSIC = /批文|卷宗|立案|尸检|登记页|证物袋|鉴定报告|上级|查案/;

function draw(genre) {
  return scenecards({
    rng: mulberry32(hashSeed('scene-test')),
    count: 6,
    cast: ['甲', '乙'],
    location: '某处',
    caseName: '某案',
    genre,
  });
}

function textOf(cards) {
  return cards.map((card) => `${card.goal} ${card.obstacle} ${card.cost}`).join(' ');
}

test('悬疑/犯罪场景卡保留刑侦语汇', () => {
  const text = textOf(draw('悬疑'));
  assert.match(text, FORENSIC);
});

test('其他题材不继承刑侦语汇', () => {
  for (const genre of ['科幻', '修仙', '言情', '历史', '都市']) {
    const text = textOf(draw(genre));
    assert.doesNotMatch(text, FORENSIC, `${genre} scene cards contain forensic vocabulary: ${text}`);
  }
});

test('场景卡带目标/阻碍/代价三张牌且顺序稳定', () => {
  const first = draw('修仙');
  const second = draw('修仙');
  assert.deepEqual(first, second);
  for (const card of first) {
    assert.ok(card.goal && card.obstacle && card.cost);
    assert.ok(card.goal_card && card.obstacle_card && card.cost_card);
  }
});
