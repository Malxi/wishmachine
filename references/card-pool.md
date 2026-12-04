# 卡池：JSON 数据 + JS 引擎

`ideas draw --type combo` 使用独立的结构化卡池：**JSON 存数据，JS 引擎负责过滤、组合、打分、排序**。
数据在 `data/cards/`，引擎在 `scripts/ideas/cards.js`。

## 为什么不用单张随机

单卡随机只能给“元素”；组合抽卡给的是可写的**设定骨架**：

```
archetype（谁） × engine（被什么推着走） × setting（在哪）
× twist（中途怎么翻） × cost（付什么代价） × motif（母题）
```

引擎会按题材过滤、避开 `--avoid`、计算契合度/矛盾度/具体度/新颖度/凝聚力，
一次生成候选组合再排序，输出 top-N。抽卡结果仍是参考，不是 canon。

## 数据形状

每张卡至少：

```json
{
  "id": "arch-archivist",
  "name": "档案员",
  "summary": "以记录对抗遗忘的人……",
  "tags": ["秩序", "记忆"],
  "genres": ["悬疑", "科幻"],
  "want": "把被抽走的那一页放回卷宗",
  "fear": "那一页写的是自己家人的名字",
  "contradiction": "替所有人保存真相，却不敢查自己家旧案",
  "cost": "每核对一次，记忆少一小段",
  "requires": ["档案系统", "缺页"],
  "forbids": ["天选之子"],
  "specificity": 3,
  "source": "cmu-tvtropes:consummate_professional",
  "license": "CC BY-SA 4.0 (derived from CMU Movie Summary Corpus)"
}
```

`contradiction`、`cost`、`requires/forbids` 是组合有没有戏的关键；没有这几项，卡池就只是名词表。
新增卡可带 `source_examples`（来源电影标题），用于人工核对来源；不保存摘要原文或人物名。

## 卡包

| 包 | 内容 | 来源 |
|---|---|---|
| `archetypes.json` | 37 个角色原型 | CMU `tvtropes.clusters.txt` 归纳 + 本项目改写；新增卡保留 `source_examples` 指向来源电影 |
| `engines.json` | 39 个冲突引擎 | CMU `plot_summaries.txt` 的剧情模式归纳；新增卡保留来源电影 ID |
| `settings.json` | 26 个场景/世界 | CMU 类型 + Gutenberg 公版小说空间；新增空间来自 CMU 剧情摘要 |
| `twists.json` | 29 个转折 | CMU 剧情反转模式；新增反转来自 CMU 剧情摘要 |
| `costs.json` | 17 种代价 | 公版小说/电影交易结构；新增代价来自 CMU 剧情摘要 |
| `motifs.json` | 21 个母题 | Gutenberg 公版小说 + CMU；新增母题来自 CMU 剧情摘要 |
| `genres.json` | 16 个类型画像 | CMU `movie.metadata.tsv` 类型计数 |

数据来源与许可见 `data/cards/manifest.json`；逐条来源、电影 ID、题材标签的 curation 边界与
再分发说明见 `data/cards/SOURCES.md`。题材名来自 CMU metadata，但单张卡的 `genres` 是
适用性标注，不保存剧情摘要原文、人物名或小说段落。

## CLI

```bash
# 卡池体检（含 genre_coverage、thin_genres、thin_genre_details：某题材在六个卡包中的可用数量、有空卡包的题材，以及具体缺哪个包）
wishmachine ideas cards

# 组合抽卡（默认 balanced，3 组）
wishmachine ideas draw --type combo --genre 科幻 --count 3 --seed 88

# 策略：focused 更贴题材 / diverse 更多样 / wild 更反套路 / safe 更稳
wishmachine ideas draw --type combo --genre 悬疑 --strategy diverse --candidates 20 --count 5

# 避开已用过的卡/标签
wishmachine ideas draw --type combo --genre 科幻 --avoid arch-archivist,记忆
```

每条结果包含 `logline`、`score`、`quality`（语义连贯性辅助分）、`why`（各项分数）、
`components`（六张原卡）、`sources`、`licenses`。`--save`/`--output` 与其他抽卡类型一致。

## 打分

默认权重：题材契合 0.25、矛盾 0.2、具体度 0.15、新颖度 0.2、凝聚力 0.2；
`focused/diverse/wild/safe` 会改变权重。打分是确定性的，方便同一 seed 复现；
它不是质量裁判，最终仍要 AI/人挑。

## 世界包覆盖（worldpack）

| 题材 | 世界包数量 |
|---|---:|
| 科幻 | 10 |
| 修仙 | 6 |
| 悬疑 | 4 |
| 历史 | 4 |
| 言情 | 4 |
| 都市 | 4 |

`worldpack` 的 `count` 超过可用数时会返回 `count.reduced`；`plotpack` 的请求数超过可用
worldpack 时会返回 `plotpack.premise_reused`，不会静默复制 premise。

> `动画` 是媒介标签，不是叙事题材；卡池不把动画标签强行加给所有卡。
> 因此 `combo --genre 动画` 会触发 `combo.genre_fallback`，这是预期行为，不建议为它批量补卡。

## 怎么继续扩卡

1. 先从公版/许可数据抽**模式**，人工改写成中文卡，登记 `source`/`license`。
2. 每张卡补 `contradiction/cost/requires/forbids`；缺这些字段的卡不进入组合池。
3. 跑 `wishmachine ideas cards` 看覆盖与缺失；再跑组合抽卡看碰撞率。
4. 记录采用/弃用（后续 `ideas feedback` 会接入）；不要盲目堆数量。

ROCStories 因需要申请数据访问，当前未纳入；拿到后可补 `causal-chains` 卡包。
