// Outlinepack generator output shape and the idea/outline validators that guard it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateIdeaDraw } from '../scripts/ideas.js';
import { checkProject, validateOutline, validateSetup } from '../scripts/schema.js';
import { loadProject } from '../scripts/project.js';
import { drawCached, fixtureSet, outlinepack } from './fixtures.js';

const { projectWithOutlinepack } = fixtureSet('wishmachine-outlinepack-');

test('multi-volume outlinepack can be written and passes checks', (t) => {
  const { dir } = projectWithOutlinepack(t, {
    name: '多卷校验',
    chapters: 10,
    init: { volumes: 3 },
    pack: { genre: '科幻', seed: 42, volumes: 3, chaptersPerVolume: 10 },
  });
  const check = checkProject(loadProject(dir), { profile: 'all', target: 'outline' });
  assert.equal(check.ok, true);
  assert.equal(check.blocking, false);
  assert.equal(check.summary.high + check.summary.critical, 0);
  assert.equal(check.summary.medium, 0, `unexpected medium findings: ${JSON.stringify(check.findings)}`);
});

test('outlinepack expands plot beats into chapters and a draft outline', () => {
  const pack = outlinepack({ chapters: 10, scenes: 3, targetChars: 2000 });
  assert.equal(pack.chapters.length, 10);
  assert.equal(pack.chapters[0].scenes.length, 3);
  assert.equal(pack.chapters[0].target_chars, 2000);
  const chapter10Index = pack.mystery_registry.findIndex((mystery) => mystery.chapter_id === 'P1-V1-C10');
  const chapter2Index = pack.mystery_registry.findIndex((mystery) => mystery.chapter_id === 'P1-V1-C2');
  assert.ok(chapter10Index > chapter2Index);
  assert.deepEqual(pack.chapters.map((chapter) => chapter.id), Array.from({ length: 10 }, (_, index) => `P1-V1-C${index + 1}`));
  assert.equal(pack.draft_outline.parts[0].volumes[0].chapters.length, 10);
  assert.ok(pack.draft_outline.parts[0].volumes[0].chapters[0].events.length > 0);
  assert.ok(pack.chapters[0].chapter_payoff.desire);
  assert.deepEqual(validateOutline(pack.draft_outline, { structure: {} }), []);
});

test('outlinepack honors a requested 2-chapter volume instead of silently clamping to 3', () => {
  const draw = drawCached({
    type: 'outlinepack', genre: '科幻', count: 1, seed: 7,
    volumes: 1, chaptersPerVolume: 2, scenes: 3, targetChars: 3000,
  });
  const outline = draw.results[0];
  assert.equal(draw.query.chapters_per_volume, 2);
  assert.equal(draw.query.chapters, null, 'unspecified --chapters must not be reported as the default 10');
  assert.equal(outline.chapters.length, 2);
  assert.deepEqual(outline.chapters.map((chapter) => chapter.id), ['P1-V1-C1', 'P1-V1-C2']);
  assert.equal(outline.chapter_config.chapters_per_volume, 2);
  assert.equal(outline.chapter_config.chapters, 2);

  const byChapters = drawCached({
    type: 'outlinepack', genre: '科幻', count: 1, seed: 8,
    chapters: 2, scenes: 3, targetChars: 3000,
  }).results[0];
  assert.equal(byChapters.chapters.length, 2);
  assert.equal(byChapters.chapter_config.chapters_per_volume, 2);
});

test('outlinepack expands into multiple volumes', () => {
  const outline = drawCached({
    type: 'outlinepack', genre: '修仙', count: 1, seed: 42,
    volumes: 3, chaptersPerVolume: 4, scenes: 3, targetChars: 2000,
  }).results[0];
  assert.equal(outline.volumes.length, 3);
  assert.equal(outline.chapters.length, 12);
  assert.equal(outline.chapter_config.volumes, 3);
  assert.equal(outline.chapter_config.chapters_per_volume, 4);
  assert.equal(outline.chapters[0].id, 'P1-V1-C1');
  assert.equal(outline.chapters[11].id, 'P1-V3-C4');
  assert.equal(outline.volumes[2].payoff_contract.big_win.length > 0, true);
  assert.ok(new Set(outline.volumes.map((volume) => volume.payoff_contract.big_win)).size > 1);
  assert.ok(outline.volumes[0].chapters.every((chapter) => chapter.beat_function !== 'resolution'));
  assert.ok(outline.volumes[2].chapters.some((chapter) => chapter.beat_function === 'resolution'));
  assert.ok(outline.volumes[0].opening_beat);
  assert.ok(outline.volumes[0].closing_beat);
  assert.ok(outline.volumes[0].mysteries.planted.length > 0);
  assert.ok(outline.volumes[0].timeline.anchor);
  assert.ok(outline.volumes[0].beat_map.length > 0);
  assert.ok(outline.chapters[0].obstacle);
  assert.ok(outline.chapters[0].mysteries.planted.length > 0);
  assert.ok(outline.chapters[11].mysteries.resolved.length > 0);
  assert.ok(outline.chapters[0].scenes[0].obstacle);
  assert.equal(outline.chapters[0].scenes[0].turn, 'choice');
  assert.equal(outline.chapters[0].scenes[2].turn, 'reversal');
  assert.ok(outline.chapters[0].scenes[0].stakes);
  assert.ok(outline.chapters[0].scenes[0].turn_event);
  assert.ok(outline.chapters[0].scenes[0].mysteries.planted.length > 0);
  assert.ok(outline.chapters[0].scenes[0].mysteries.planted[0].question);
  assert.ok(outline.chapters[0].scenes[2].mysteries.resolved.length > 0);
  assert.ok(outline.chapters[0].scenes[2].mysteries.resolved[0].answer);
  assert.ok(new Set(outline.chapters[0].scenes.map((scene) => scene.obstacle)).size > 1);
  assert.ok(new Set(outline.chapters[0].scenes.map((scene) => scene.goal)).size > 1);
  assert.ok(outline.chapters[0].scenes.every((scene) => scene.consequence));
  assert.ok(outline.chapters[0].scenes.every((scene) => !('result' in scene)));
  // 场景目标现在是抽牌给的：必须具体、互不重复，不能是"承接上一场"这类元连接。
  // 场景目标现在是抽牌给的：同一章的三场必须互不相同（牌池按章去重），
  // 整卷的重复率不能塌陷（牌池大于 12 张时，36 场里至少一半目标唯一）。
  for (const chapter of outline.chapters) {
    const goals = (chapter.scenes || []).map((scene) => scene.goal);
    assert.equal(new Set(goals).size, goals.length, `${chapter.id}: scene goals repeat inside one chapter`);
    assert.ok(goals.every((goal) => !String(goal).includes('承接')), `${chapter.id}: goal carries a meta connector`);
    assert.ok(goals.every((goal) => goal !== chapter.obstacle), `${chapter.id}: goal equals the chapter obstacle`);
  }
  const allGoals = outline.chapters.flatMap((c) => (c.scenes || []).map((s) => s.goal));
  assert.ok(new Set(allGoals).size >= allGoals.length / 2, 'scene goals degenerate across the volume');
  assert.ok(outline.chapters[0].scenes[1].mysteries.planted.length > 0);
  assert.equal(outline.chapters[0].scene_chain.length, 3);
  assert.equal(outline.chapters[0].scene_chain[1].turn, outline.chapters[0].scenes[1].turn_event);
  assert.equal(outline.chapters[1].entry_from_previous, outline.chapters[0].exit_consequence);

  // conflict/obstacle are story content the writer reads as plot: no note-to-self prefixes.
  assert.ok(!outline.chapters[1].conflict.includes('承接上一章后果'), 'conflict must not carry the meta connector');
  assert.ok(outline.chapters[1].conflict.length > 0);
  for (const chapter of outline.chapters) {
    assert.ok(!String(chapter.obstacle).includes('上一章后果未解'), 'obstacle must not carry the meta prefix');
    assert.ok(!String(chapter.summary).includes('：只有') || String(chapter.summary).split('：').length <= 2,
      `summary must not stack colons: ${chapter.summary}`);
  }
  assert.ok(!outline.chapters[1].obstacle.includes('上一章后果未解'), 'obstacle must not carry the meta prefix');
  assert.ok(outline.chapters[1].mysteries.carried.length > 0);
  assert.ok(outline.chapters[1].mysteries.carried[0].id);
  assert.ok(outline.chapters[1].mysteries.carried[0].question);
  assert.ok(outline.chapters[1].mysteries.carried[0].importance);
  assert.ok(outline.chapters[1].mysteries.carried[0].thread);
  assert.ok(outline.chapters[1].mysteries.carried[0].related_cast.length > 0);
  assert.ok(outline.chapters[1].mysteries.carried.some((mystery) => mystery.thread_type === 'scene'));
  assert.ok(outline.chapters[1].mysteries.carried[0].thread.length > 0);
  assert.ok(outline.chapters[1].mysteries.carried[0].thread_id);
  assert.ok(outline.chapters[1].mysteries.carried[0].related_cast_ids.length > 0);
  assert.ok(outline.chapters[11].mysteries.resolved.length > 0);
  assert.ok(outline.chapters[11].mysteries.resolved[0].answer);
  assert.ok(outline.volumes[1].chapters[0].mysteries.carried.length > 0);
  assert.ok(outline.pending_mysteries.length <= 5);
  assert.ok(!outline.chapters[1].scenes[0].obstacle.includes('上一章后果未解'), 'scene obstacle must not carry the meta prefix');
  assert.ok(outline.chapters[1].chapter_payoff.pressure.includes('上一章留下的后果'));
  assert.ok(outline.chapters[0].chapter_payoff.hook.includes('下一章要处理'));
  assert.equal(outline.volumes[1].chapters[0].entry_from_previous, outline.volumes[0].chapters[3].exit_consequence);
  assert.ok(outline.setup_draft.storylines.length >= 2);
  assert.ok(outline.setup_draft.storylines.some((storyline) => storyline.type === 'subplot'));
  assert.ok(outline.setup_draft.storylines[0].thread_id);
  assert.ok(outline.thread_registry.length >= 2);
  assert.ok(outline.thread_registry.some((thread) => thread.id === outline.setup_draft.storylines[0].thread_id));
  assert.ok(outline.thread_registry.every((thread) => ['active', 'abandoned', 'resolved'].includes(thread.status)));
  assert.ok(outline.thread_registry.every((thread) => thread.status !== 'resolved' || thread.resolved_in));
  assert.ok(outline.chapters.every((chapter) => chapter.thread_id));
  assert.ok(outline.thread_registry.some((thread) => thread.status === 'resolved'));
  const resolvedThread = outline.thread_registry.find((thread) => thread.status === 'resolved');
  assert.ok(resolvedThread.resolved_mysteries.length > 0);
  assert.ok(resolvedThread.resolved_mysteries.every((mystery) => mystery.id && mystery.chapter_id));
  assert.ok(outline.mystery_registry.length > 0);
  const sortedRegistry = [...outline.mystery_registry].sort((a, b) => (
    String(a.chapter_id || '').localeCompare(String(b.chapter_id || ''), undefined, { numeric: true })
    || String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true })
  ));
  assert.deepEqual(outline.mystery_registry.map((mystery) => mystery.id), sortedRegistry.map((mystery) => mystery.id));
  assert.ok(outline.mystery_registry.some((mystery) => mystery.status === 'resolved'));
  assert.ok(outline.setup_draft.mystery_registry.length > 0);
  assert.equal(outline.draft_outline.mystery_registry.length, outline.mystery_registry.length);
  assert.ok(outline.setup_draft.core_cast[0].storyline_refs.includes(outline.setup_draft.storylines[0].thread_id));
  assert.equal(validateIdeaDraw({ results: [outline] }).ok, true);
  assert.equal(outline.setup_draft.premises[0].progression.length, 4);
  assert.ok(outline.setup_draft.world_timeline.length >= 2);
  assert.ok(outline.setup_draft.world_resources.every((resource) => ['能源', '消耗品', '材料', '货币'].includes(resource.category)));
  assert.ok(outline.setup_draft.project_name);
  assert.ok(outline.setup_draft.thread_registry.length >= 2);
  assert.equal(outline.draft_outline.thread_registry.length, outline.thread_registry.length);
  assert.deepEqual(validateSetup(outline.setup_draft), []);
  assert.deepEqual(validateOutline(outline.draft_outline, { structure: {} }), []);
  const badOutline = JSON.parse(JSON.stringify(outline.draft_outline));
  badOutline.parts[0].volumes[0].chapters[0].thread_id = 'missing-thread';
  assert.ok(validateOutline(badOutline, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.unknown_thread'));
});

test('long outlinepack records dropped mysteries', () => {
  const outline = outlinepack({ genre: '修仙', chapters: 30, scenes: 3 });
  assert.ok(outline.dropped_mysteries.length > 0);
  assert.ok(outline.dropped_mysteries.every((mystery) => mystery.status === 'dropped'));
  assert.ok(outline.dropped_mysteries.every((mystery) => mystery.dropped_in));
  assert.ok(outline.dropped_mysteries.every((mystery) => mystery.abandoned_thread?.thread_id));
  assert.ok(outline.abandoned_threads.length > 0);
  assert.ok(outline.chapters.some((chapter) => chapter.mysteries.dropped.length > 0));
  const abandonedThread = outline.thread_registry.find((thread) => thread.abandoned_mysteries.length > 0);
  assert.ok(abandonedThread);
  const unlinked = JSON.parse(JSON.stringify(outline.draft_outline));
  unlinked.thread_registry.find((thread) => thread.id === abandonedThread.id).abandoned_mysteries = [];
  assert.ok(validateOutline(unlinked, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread.abandonment_not_linked'));
});

test('idea validation rejects unknown thread ids', () => {
  const outline = outlinepack();
  outline.chapters[0].mysteries.planted[0].thread_id = 'missing-thread';
  const result = validateIdeaDraw({ results: [outline] });
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.rule_id === 'idea.thread.unknown_mystery_thread'));
});

test('outline validation checks thread resolution and abandoned threads', () => {
  const outline = outlinepack();
  const bad = JSON.parse(JSON.stringify(outline.draft_outline));
  const resolved = bad.thread_registry.find((thread) => thread.status === 'resolved');
  assert.ok(resolved);
  const resolvedChapter = bad.parts[0].volumes[0].chapters.find((chapter) => chapter.id === resolved.resolved_in);
  // Quality checks count chapter-level and scene-level resolutions; remove both
  // so the thread really has no matching resolution evidence.
  resolvedChapter.mysteries.resolved = [];
  for (const scene of resolvedChapter.scenes || []) {
    if (scene.mysteries) scene.mysteries.resolved = [];
  }
  assert.ok(validateOutline(bad, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread_resolution_missing'));
  const abandoned = JSON.parse(JSON.stringify(outline.draft_outline));
  abandoned.thread_registry[0].status = 'abandoned';
  abandoned.abandoned_threads = [];
  assert.ok(validateOutline(abandoned, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.abandoned_thread_missing'));
  const unknownMystery = JSON.parse(JSON.stringify(outline.draft_outline));
  const resolvedThread = unknownMystery.thread_registry.find((thread) => thread.status === 'resolved');
  resolvedThread.resolved_mysteries[0].id = 'missing-mystery';
  assert.ok(validateOutline(unknownMystery, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread.resolved_mystery_missing'));
  const missingRegistry = JSON.parse(JSON.stringify(outline.draft_outline));
  missingRegistry.mystery_registry = [];
  assert.ok(validateOutline(missingRegistry, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread.mystery_not_in_registry'));
  const unsorted = JSON.parse(JSON.stringify(outline.draft_outline));
  unsorted.mystery_registry.reverse();
  assert.ok(validateOutline(unsorted, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.mystery.registry_order'));
  const unsortedThreads = JSON.parse(JSON.stringify(outline.draft_outline));
  unsortedThreads.thread_registry.reverse();
  assert.ok(validateOutline(unsortedThreads, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread.registry_order'));
  const unsortedSetup = JSON.parse(JSON.stringify(outline.setup_draft));
  unsortedSetup.mystery_registry.reverse();
  assert.ok(validateSetup(unsortedSetup).some((finding) => finding.rule_id === 'quality.setup.mystery_registry.order'));
  const statusMismatch = JSON.parse(JSON.stringify(outline.draft_outline));
  const resolvedMystery = statusMismatch.mystery_registry.find((mystery) => mystery.status === 'resolved' && mystery.id.endsWith('-mystery-core'));
  resolvedMystery.status = 'open';
  assert.ok(validateOutline(statusMismatch, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.mystery.status_mismatch'));
  const stale = JSON.parse(JSON.stringify(outline.draft_outline));
  stale.mystery_registry.push({ id: 'stale-mystery', status: 'open' });
  assert.ok(validateOutline(stale, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.mystery.stale_registry'));
  const unlinked = JSON.parse(JSON.stringify(outline.draft_outline));
  const unlinkedThread = unlinked.thread_registry.find((thread) => thread.status === 'resolved');
  unlinkedThread.resolved_mysteries = [];
  assert.ok(validateOutline(unlinked, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread.resolution_not_linked'));
  const unsortedLinks = JSON.parse(JSON.stringify(outline.draft_outline));
  const linkThread = unsortedLinks.thread_registry.find((thread) => thread.resolved_mysteries.length > 1);
  if (linkThread) {
    linkThread.resolved_mysteries.reverse();
    assert.ok(validateOutline(unsortedLinks, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread.mystery_link_order'));
  }
  const duplicateLinks = JSON.parse(JSON.stringify(outline.draft_outline));
  const duplicateThread = duplicateLinks.thread_registry.find((thread) => thread.resolved_mysteries.length > 0);
  duplicateThread.resolved_mysteries.push(duplicateThread.resolved_mysteries[0]);
  assert.ok(validateOutline(duplicateLinks, { structure: {} }).some((finding) => finding.rule_id === 'quality.outline.thread.mystery_link_duplicate'));
});

test('idea validation checks thread status consistency', () => {
  const outline = outlinepack();
  const bad = JSON.parse(JSON.stringify(outline));
  bad.thread_registry[0].status = 'active';
  bad.thread_registry[0].resolved_in = 'P1-V1-C1';
  const active = validateIdeaDraw({ results: [bad] });
  assert.ok(active.findings.some((finding) => finding.rule_id === 'idea.thread.active_with_resolution'));
  const missing = JSON.parse(JSON.stringify(outline));
  missing.thread_registry[0].status = 'resolved';
  missing.thread_registry[0].resolved_in = 'missing-chapter';
  const resolved = validateIdeaDraw({ results: [missing] });
  assert.ok(resolved.findings.some((finding) => finding.rule_id === 'idea.thread.unknown_resolved_chapter'));
  const invalid = JSON.parse(JSON.stringify(outline));
  invalid.thread_registry[0].status = 'paused';
  assert.ok(validateIdeaDraw({ results: [invalid] }).findings.some((finding) => finding.rule_id === 'idea.thread.invalid_status'));
});

// Regression: product fields must carry plot content only. Writing instructions
// ("先让读者…"), recursive quote wrappers, meta labels, doubled punctuation and
// English deck placeholders all leaked into chapters/scenes before.
test('outlinepack product fields stay free of meta-instructions and placeholders', () => {
  const pack = outlinepack({ chapters: 6, scenes: 3 });
  const text = JSON.stringify(pack);
  const banned = [
    '先让读者', '主角选择进入：', '处理上一场后果', '承接“', '因为“',
    '。；', '本章冲突：', '复杂化：', '反转：',
    'the loophole', 'the premise', 'the rule', 'the win',
  ];
  for (const marker of banned) {
    assert.equal(text.includes(marker), false, `product field leaked: ${marker}`);
  }
});

test('outlinepack never repeats an obstacle across chapters of a volume', () => {
  const pack = outlinepack({ chapters: 6, scenes: 3 });
  const obstacles = pack.chapters.map((chapter) => chapter.obstacle);
  for (let index = 0; index < obstacles.length; index += 1) {
    const obstacle = obstacles[index];
    assert.ok(obstacle.length > 0);
    assert.equal(obstacle.includes('。；'), false);
    if (index > 0) {
      assert.notEqual(obstacle, obstacles[index - 1], `chapter ${index + 1} repeats the previous obstacle verbatim`);
    }
  }
});

// Regression: chapter titles must not print internal beat codes (setup/midpoint/...).
test('outlinepack chapter titles are titles, not beat codes', () => {
  const pack = outlinepack({ chapters: 6, scenes: 3 });
  const codes = ['setup', 'inciting', 'midpoint', 'crisis', 'climax', 'resolution'];
  for (const chapter of pack.chapters) {
    assert.ok(chapter.title && chapter.title.trim().length > 0);
    for (const code of codes) {
      assert.equal(chapter.title.includes(code), false, `title leaked beat code ${code}: ${chapter.title}`);
    }
  }
});
