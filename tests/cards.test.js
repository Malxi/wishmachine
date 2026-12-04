// JSON card pool + combo engine: schema stats, deterministic draw, genre filter,
// strategy ranking, avoid lists and CLI exposure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cardStats, drawCombos, drawIdeas, ideasTypes, loadCardPool, validateCardPool } from '../scripts/ideas.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'scripts', 'wishmachine.js');

test('card pool validates and reports sources and licenses', () => {
  const validation = validateCardPool();
  assert.equal(validation.ok, true, JSON.stringify(validation.errors));
  assert.ok(validation.cards >= 80);
  assert.ok(validation.packs.archetypes >= 20);
  const stats = cardStats();
  assert.ok(stats.cards >= 80);
  assert.ok(stats.tags > 40);
  assert.ok(stats.genre_coverage['科幻'].archetypes >= 10);
  assert.ok(stats.genre_coverage['科幻'].engines >= 10);
  assert.ok(stats.genre_coverage['科幻'].settings >= 10);
  assert.ok(stats.genre_coverage['科幻'].twists >= 10);
  assert.ok(stats.genre_coverage['科幻'].costs >= 10);
  assert.ok(stats.genre_coverage['科幻'].motifs >= 10);
  assert.ok(stats.genre_coverage['爱情'].engines >= 10);
  assert.ok(Array.isArray(stats.thin_genres));
  assert.ok(stats.thin_genres.includes('动画'));
  assert.ok(!stats.thin_genres.includes('科幻'));
  assert.ok(!stats.thin_genres.includes('爱情'));
  assert.ok(!stats.thin_genres.includes('动作'));
  assert.ok(!stats.thin_genres.includes('冒险'));
  assert.ok(!stats.thin_genres.includes('战争'));
  assert.ok(!stats.thin_genres.includes('西部'));
  assert.ok(!stats.thin_genres.includes('历史'));
  assert.ok(!stats.thin_genres.includes('奇幻'));
  assert.ok(!stats.thin_genres.includes('喜剧'));
  assert.ok(!stats.thin_genres.includes('反乌托邦'));
  assert.deepEqual(stats.thin_genres, ['动画']);
  assert.deepEqual(stats.thin_genre_details, [{
    genre: '动画',
    missing: ['archetypes', 'engines', 'settings', 'twists', 'costs', 'motifs'],
  }]);
  assert.ok(stats.missing_source_or_license.length === 0);
  assert.ok(stats.sources.includes('CMU Movie Summary Corpus'));
  assert.ok(stats.sources.includes('Project Gutenberg'));
  const pool = loadCardPool();
  assert.ok(pool.packs.engines.length >= 12);
});

test('manifest pack counts and CMU licenses stay in sync with the JSON files', () => {
  const pool = loadCardPool();
  assert.ok(pool.manifest, 'card manifest must exist');
  for (const pack of pool.manifest.packs) {
    assert.equal(pool.packs[pack.name].length, pack.count, `${pack.name} manifest count is stale`);
  }
  const licenses = Object.values(pool.packs).flat().map((card) => card.license || '');
  assert.ok(!licenses.some((license) => /CC BY-SA 4\.0/.test(license)), 'CMU cards must use the 3.0 US license');
});

test('combo draw warns when a genre has no cards in a component pack', () => {
  const draw = drawIdeas({ type: 'combo', genre: '动画', count: 3, seed: 42 });
  assert.equal(draw.results.length, 3);
  assert.equal(draw.meta.deck, 'combo');
  assert.deepEqual(draw.meta.fallback_packs, ['archetypes', 'engines', 'settings', 'twists', 'costs', 'motifs']);
  const warning = draw.meta.warning_details.find((item) => item.code === 'combo.genre_fallback');
  assert.ok(warning);
  assert.deepEqual(warning.packs, ['archetypes', 'engines', 'settings', 'twists', 'costs', 'motifs']);
  assert.match(warning.suggestion, /add cards tagged 动画/);
});

test('supported genres have full quality and component coverage', () => {
  for (const genre of ['爱情', '动作', '冒险', '战争', '西部', '历史', '奇幻', '喜剧', '反乌托邦']) {
    const draw = drawIdeas({ type: 'combo', genre, count: 10, seed: 42 });
    assert.ok(draw.results.length >= 4, genre);
    assert.ok(!draw.meta.warning_details.some((item) => item.code === 'combo.genre_fallback'), genre);
    assert.ok(!draw.meta.warning_details.some((item) => item.code === 'genre.fallback'), genre);
    assert.ok(new Set(draw.results.map((item) => item.title)).size >= 2, genre);
    assert.ok(draw.results.every((item) => item.quality >= 0.5), genre);
    assert.ok(draw.results.every((item) => item.why.includes('genre 1')), genre);
  }
});

test('combo draw filters compositions below the quality floor when alternatives exist', () => {
  const draw = drawIdeas({ type: 'combo', genre: '科幻', count: 10, seed: 20261118 });
  assert.ok(draw.results.every((item) => item.quality >= 0.5));
  assert.ok(!draw.meta.warning_details.some((item) => item.code === 'combo.low_quality'));
});

test('combo draw is deterministic and ranked by score', () => {
  const first = drawCombos({ genre: '科幻', seed: 88, count: 3, strategy: 'diverse' });
  const second = drawCombos({ genre: '科幻', seed: 88, count: 3, strategy: 'diverse' });
  assert.equal(first.length, 3);
  assert.deepEqual(first.map((item) => item.id), second.map((item) => item.id));
  assert.ok(first.every((item) => item.logline.length > 0));
  assert.ok(first.every((item) => item.components.archetypes && item.components.engines && item.components.costs));
  assert.ok(first.every((item) => item.why.some((line) => line.startsWith('collision '))));
  assert.ok(first.every((item) => item.quality >= 0 && item.quality <= 1));
  assert.ok(first.every((item) => item.rank >= 1));
  assert.ok(first[0].score >= first[1].score);
  assert.ok(first.every((item) => item.sources.length > 0 && item.licenses.length > 0));
});

test('comedy combo keeps titles distinct even when archetype pool is smaller than count', () => {
  const combos = drawCombos({ genre: '喜剧', seed: 42, count: 10, strategy: 'balanced' });
  assert.equal(combos.length, 10);
  assert.equal(new Set(combos.map((item) => item.title)).size, 10);
});

test('quality filter keeps ten usable sf combos across seeds', () => {
  for (const seed of [42, 88, 20261118, 7, 2026]) {
    const combos = drawCombos({ genre: '科幻', seed, count: 10, strategy: 'balanced' });
    assert.equal(combos.length, 10);
    assert.equal(new Set(combos.map((item) => item.title)).size, 10);
    assert.ok(combos.every((item) => item.quality >= 0.5), `seed ${seed}`);
  }
});

test('sci-fi combo pool has enough variety for a 10-card draw', () => {
  const combos = drawCombos({ genre: '科幻', seed: 20261118, count: 10, strategy: 'balanced' });
  assert.equal(combos.length, 10);
  assert.equal(new Set(combos.map((item) => item.components.archetypes.id)).size, 10);
  assert.equal(new Set(combos.map((item) => item.components.engines.id)).size, 10);
  assert.ok(new Set(combos.map((item) => item.components.settings.id)).size >= 9);
  assert.ok(new Set(combos.map((item) => item.components.twists.id)).size >= 8);
  assert.ok(new Set(combos.map((item) => item.components.costs.id)).size >= 8);
  assert.ok(new Set(combos.map((item) => item.components.motifs.id)).size >= 8);
});

test('combo draw filters candidates by genre and avoids requested ids', () => {
  const combos = drawCombos({ genre: '科幻', seed: 7, count: 3 });
  assert.ok(combos.every((item) => Object.values(item.components).some((card) => (card.genres || []).includes('科幻'))));
  const avoidId = combos[0].components.archetypes.id;
  const avoided = drawCombos({ genre: '科幻', seed: 7, count: 3, avoid: [avoidId] });
  assert.ok(avoided.every((item) => item.components.archetypes.id !== avoidId));
});

test('combo type is exposed through drawIdeas without a genre fallback warning', () => {
  const types = ideasTypes().map((item) => item.name);
  assert.ok(types.includes('combo'));
  const draw = drawIdeas({ type: 'combo', genre: '科幻', seed: 88, count: 2 });
  assert.equal(draw.query.type, 'combo');
  assert.equal(draw.count, 2);
  assert.ok(!draw.meta.warnings.some((warning) => warning.includes('unknown genre')));
  assert.ok(draw.results.every((item) => item.components && item.score > 0));
});

test('ideas cards and ideas draw --type combo work from the CLI', () => {
  const cards = spawnSync(process.execPath, [cli, 'ideas', 'cards'], { cwd: root, encoding: 'utf8' });
  assert.equal(cards.status, 0, cards.stderr);
  const stats = JSON.parse(cards.stdout);
  assert.ok(stats.cards >= 80);
  const draw = spawnSync(process.execPath, [
    cli, 'ideas', 'draw', '--type', 'combo', '--genre', '科幻', '--count', '2', '--seed', '88',
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(draw.status, 0, draw.stderr);
  const result = JSON.parse(draw.stdout);
  assert.equal(result.results.length, 2);
  assert.equal(result.query.type, 'combo');
});
