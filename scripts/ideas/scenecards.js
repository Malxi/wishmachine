// Scene card draws: one concrete goal, one real obstacle, one paid cost per scene.
// Same shape as namecards/stylecards — pooled cards, de-dup sets per chapter, seeded rng.
// Slots are filled from the plot so a drawn card still points at this story's people and things.
// The deck is genre-aware: forensic cards only for 悬疑/犯罪, neutral cards for every other genre.
import { pick } from '../util.js';
import { sceneDeck } from '../decks/scenes.js';
import { addWarning } from './shared.js';

function fill(text, slots) {
  return String(text)
    .replace(/\{obj\}/g, slots.obj)
    .replace(/\{who\}/g, slots.who)
    .replace(/\{place\}/g, slots.place)
    .replace(/\{case\}/g, slots.caseName);
}

function drawFrom(rng, pool, used, slots) {
  const fresh = pool.filter((card) => !used.has(card.id));
  const card = pick(rng, fresh.length > 0 ? fresh : pool);
  used.add(card.id);
  return { id: card.id, text: fill(card.text, slots) };
}

function scenecards({
  rng, count, cast = [], location = '', caseName = '', genre = '', warnings = null, avoid = null,
}) {
  const deck = sceneDeck(genre);
  if (!Array.isArray(deck.goals) || deck.goals.length === 0
    || !Array.isArray(deck.obstacles) || deck.obstacles.length === 0
    || !Array.isArray(deck.costs) || deck.costs.length === 0) {
    addWarning(warnings, { code: 'scenecard.empty', severity: 'info', message: 'no scene cards in deck' });
    return [];
  }
  // 跨章也去重：同一卷里两次抽到同一张目标牌，等于又回到"每场都一样"。
  const usedGoals = avoid?.goals || new Set();
  const usedObstacles = avoid?.obstacles || new Set();
  const usedCosts = avoid?.costs || new Set();
  const results = [];
  for (let i = 0; i < count; i += 1) {
    const slots = {
      obj: pick(rng, deck.objects),
      who: cast.length > 0 ? cast[i % cast.length] : '对方',
      place: location || pick(rng, deck.places),
      caseName: String(caseName || '').split(/[：:，,]/u)[0].trim() || '这桩事',
    };
    const goal = drawFrom(rng, deck.goals, usedGoals, slots);
    const obstacle = drawFrom(rng, deck.obstacles, usedObstacles, slots);
    const cost = drawFrom(rng, deck.costs, usedCosts, slots);
    results.push({
      order: i + 1,
      goal: goal.text,
      goal_card: goal.id,
      obstacle: obstacle.text,
      obstacle_card: obstacle.id,
      cost: cost.text,
      cost_card: cost.id,
    });
  }
  if (results.length < count) {
    addWarning(warnings, {
      code: 'count.reduced',
      severity: 'info',
      message: `count ${count} exceeded available scene cards; returning ${results.length}`,
    });
  }
  return results;
}

export { scenecards };
