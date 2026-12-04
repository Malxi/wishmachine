# 卡池来源与边界

本目录的 `archetypes / engines / settings / twists / costs / motifs` 是组合抽卡用的结构化卡，
不是剧情摘要库，也不保存原文段落或人物名。

## 人类来源

- **CMU Movie Summary Corpus**
  - 页面：<https://www.cs.cmu.edu/~ark/personas/>
  - 数据：<https://www.cs.cmu.edu/~ark/personas/data/MovieSummaries.tar.gz>
  - 人物类型：<https://www.cs.cmu.edu/~ark/personas/data/MovieSummaries/tvtropes.clusters.txt>
  - 来源内容：维基百科电影剧情摘要 + TVTropes 人物类型标注
  - 用途：`archetypes`、`engines`、`settings`、`twists`、`motifs` 中的 `cmu-tvtropes:*` / `cmu-movie-summary:*` 卡
  - 许可：CMU 页面标注 Creative Commons Attribution-ShareAlike（链接为 3.0 US）；卡字段已统一记录为
    `CC BY-SA 3.0 US (derived from CMU Movie Summary Corpus)`。
- **Project Gutenberg**
  - 页面：<https://www.gutenberg.org/>
  - 用途：公版小说的空间/母题模式
  - 许可：public domain

## 题材标签的来源

`genres.json` 的题材名来自 CMU `movie.metadata.tsv` 的 Freebase 类型统计，例如
`爱情 / 喜剧 / 动作 / 历史 / 西部 / 战争 / 反乌托邦 / 动画`。

但单张卡的 `genres` 数组是**适用性标注**，不是 CMU 原始 genre 字段的逐字复制：

- 有 `source` / `source_examples` 的卡，证明概念来源
- `genres` 表示这张卡可以服务哪些题材，可能由本项目人工扩展
- 例如给“保护证人”加 `爱情` 或给“荒野”加 `西部`，属于 curation，不代表原始电影类型

因此：
- 题材名可追溯到 CMU metadata
- 卡片概念可追溯到 `source`
- 单张卡的具体 `genres` 适用性需要按卡复核，不能当作原始数据字段

## 新卡如何追溯

- 每张新卡有 `source`：
  - `cmu-tvtropes:<cluster>`：对应 `tvtropes.clusters.txt` 中的人类标注类型
  - `cmu-movie-summary:<movieId>`：对应 CMU 数据中的电影 ID
- 每张新卡有 `source_examples`：来源电影标题，便于人工核对
- 卡片字段（want/fear/contradiction/cost 等）是本项目对来源模式的结构化改写，不是原文复制

## 不要做的事

- 不要把电影剧情摘要原文、人物名或小说段落直接写进卡池
- 不要把 `source_examples` 当成 canon；它只用于核对来源
- 不要为了凑数量批量复制同一部作品；同一来源最多贡献少量卡
