// Logline surface forms for combo draws. Keeping them separate from cards.js
// makes the card engine cheaper to scan and lets the templates grow without
// pushing the engine over the file-size gate.
const TEMPLATES = [
  (p) => `${p.archetypes.name}在${p.settings.name}里，被「${p.engines.name}」推着走：${p.engines.stakes}。中途转向「${p.twists.name}」，代价落在「${p.costs.name}」，母题是「${p.motifs.name}」。`,
  (p) => `${p.archetypes.name}只想${p.archetypes.want}，却被「${p.engines.name}」拖进${p.settings.name}：${p.engines.stakes}。等「${p.twists.name}」翻上来，他得用「${p.costs.name}」换「${p.motifs.name}」。`,
  (p) => `${p.settings.name}里，${p.archetypes.name}原以为只是${p.archetypes.want}；「${p.engines.name}」让事情失控——${p.engines.stakes}。真正的转折是「${p.twists.name}」，代价是「${p.costs.name}」，母题落回「${p.motifs.name}」。`,
  (p) => `「${p.engines.name}」把${p.archetypes.name}困在${p.settings.name}：${p.engines.stakes}。当「${p.twists.name}」出现，${p.archetypes.name}要付「${p.costs.name}」，最后留下「${p.motifs.name}」。`,
  (p) => `“${p.archetypes.want}。”${p.archetypes.name}在${p.settings.name}说完这句话，才发现「${p.engines.name}」不打算给他这个选项：${p.engines.stakes}。当「${p.twists.name}」翻上来，他要用「${p.costs.name}」换「${p.motifs.name}」。`,
  (p) => `${p.archetypes.name}在${p.settings.name}接下一件小事：${p.archetypes.want}。可「${p.engines.name}」不打算让它小——${p.engines.stakes}。等「${p.twists.name}」掀桌，他得拿「${p.costs.name}」换「${p.motifs.name}」。`,
  (p) => `${p.archetypes.name}以为「${p.engines.name}」只是${p.settings.name}里的一条规矩；直到「${p.twists.name}」让他付「${p.costs.name}」，他才发现母题是「${p.motifs.name}」。`,
];

const EVENT_ENGINES = new Set([
  'eng-ship-decay', 'eng-quarantine-breach', 'eng-first-contact', 'eng-experiment-gone-wrong',
  'eng-body-snatch', 'eng-apocalypse-clock', 'eng-rogue-ai', 'eng-simulation-choice',
  'eng-memory-constructed', 'eng-time-echo', 'eng-corporate-coverup',
]);

function buildLogline(parts, index) {
  // Template 7 frames the engine as a rule; event engines (ship decay, first
  // contact, containment breach...) need the other six forms.
  const available = EVENT_ENGINES.has(parts.engines?.id) ? TEMPLATES.length - 1 : TEMPLATES.length;
  return TEMPLATES[index % available](parts);
}

export { buildLogline, TEMPLATES };
