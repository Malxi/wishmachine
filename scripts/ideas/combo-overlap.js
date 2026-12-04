// Redundancy checks for combo draws. Kept separate from cards.js so the card
// engine stays under the file-size gate and the heuristics can be tested alone.
function tagsOf(card) {
  return Array.isArray(card?.tags) ? card.tags.map((tag) => String(tag).trim()).filter(Boolean) : [];
}

function semanticOverlap(cards) {
  let overlaps = 0;
  for (let left = 0; left < cards.length; left += 1) {
    for (let right = left + 1; right < cards.length; right += 1) {
      const a = cards[left];
      const b = cards[right];
      const aName = String(a.name || '');
      const bName = String(b.name || '');
      if (aName && bName && (aName.includes(bName) || bName.includes(aName))) {
        overlaps += 1;
        continue;
      }
      const aTokens = aName.split(/[/·、\s]+/).filter((token) => token.length >= 2);
      if (aTokens.some((token) => bName.includes(token))) {
        overlaps += 1;
        continue;
      }
      const aTags = new Set(tagsOf(a));
      if (tagsOf(b).filter((tag) => aTags.has(tag)).length >= 2) overlaps += 1;
    }
  }
  return overlaps;
}

const SHIP_ENGINES = new Set(['eng-ship-decay', 'eng-quarantine-breach']);
const SHIP_SETTINGS = new Set([
  'set-isolated-ship', 'set-colony-ship', 'set-derelict-generation-ship',
  'set-orbital-station', 'set-alien-derelict', 'set-orbital-debris', 'set-orbital-prison',
]);

function settingMismatch(parts) {
  return SHIP_ENGINES.has(parts.engines?.id) && !SHIP_SETTINGS.has(parts.settings?.id) ? 1 : 0;
}

const CONCEPT_TERMS = [
  '模拟', '造物', '首次接触', '接触', '记忆', '隔离', '方舟', '代际', '弃船', '残骸',
  '预知', '循环', '身份', '信任', '档案', '信号', '回应', '时间', '资源', '实验',
];
const CONCEPT_PAIRS = [['archetypes', 'engines'], ['engines', 'twists'], ['engines', 'motifs']];

function conceptsOf(card) {
  const name = String(card?.name || '');
  return CONCEPT_TERMS.filter((term) => name.includes(term));
}

// Same engine + twist/motif concept reads like the same sentence twice
// (“模拟抉择” + “模拟/镜像”). Penalize only those high-signal pairs, not every
// shared tag, so deliberate thematic cohesion still survives.
const CONCEPT_FAMILIES = [
  ['记忆', '身份', '名字', '档案', '记录', '副本', '原件'],
  ['时间', '循环', '回响', '倒计时', '寿命'],
  ['隔离', '封闭', '边界', '收容', '舱段'],
  ['模拟', '镜像', '复制', '替身', '双重'],
  ['权力', '制度', '系统', '组织', '公司', '官僚'],
  ['暴力', '复仇', '追杀', '战争', '猎杀'],
  ['信号', '接触', '回应', '翻译', '坐标'],
  ['身体', '寄生', '感染', '样本', '基因'],
  ['秘密', '谎言', '真相', '证据', '证词'],
  ['资源', '生存', '末日', '灾难', '配给'],
];

function familiesOf(card) {
  const text = `${card?.name || ''} ${tagsOf(card).join(' ')}`;
  return CONCEPT_FAMILIES.map((terms, index) => (
    terms.some((term) => text.includes(term)) ? index : -1
  )).filter((index) => index >= 0);
}

// Second-layer check: different from literal name/tag overlap. Count pairs
// that land in two or more broad concept families ("记忆 + 身份", "模拟 + 替身").
function semanticCollision(cards) {
  let collisions = 0;
  for (let left = 0; left < cards.length; left += 1) {
    for (let right = left + 1; right < cards.length; right += 1) {
      const a = new Set(familiesOf(cards[left]));
      if (familiesOf(cards[right]).filter((family) => a.has(family)).length >= 2) collisions += 1;
    }
  }
  return collisions;
}

function conceptOverlapCount(parts) {
  let overlaps = 0;
  for (const [left, right] of CONCEPT_PAIRS) {
    const leftConcepts = conceptsOf(parts[left]);
    const rightConcepts = conceptsOf(parts[right]);
    if (leftConcepts.some((term) => rightConcepts.includes(term))) overlaps += 1;
  }
  return overlaps;
}

export { conceptOverlapCount, semanticCollision, semanticOverlap, settingMismatch };
