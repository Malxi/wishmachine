# 可选 Python 工具

主 CLI（`scripts/wishmachine.js`）不依赖 Python。这里的脚本是 SKILL.md / references 里
提到的辅助检查器，随 skill zip 与 DSH bundle 一起分发；用不用由使用者决定。

## 依赖

- `check_stylepack.py`、`check_collocation.py`：只用 Python 3 标准库。
- `collocation_corpus.py`：`build` 和 `check` 都需要 [jieba](https://pypi.org/project/jieba/)。
  安装：

  ```bash
  python3 -m pip install -r tools/requirements.txt
  ```

Windows 上如果 `python3` 不在 PATH，把命令换成 `python` 或 `py -3`。

## 用法

```bash
# 风格卡验收：段均句数、句长均值、意象黑名单
python3 tools/check_stylepack.py chapters/P1-V1-C1.md stylepack.json

# 抽象名词 + 生命动词候选句（只报候选，不判违规）
python3 tools/check_collocation.py chapters/

# 语料共现查动宾搭配；data/collocation/verb-object.json 已随包提供，无需重建
python3 tools/collocation_corpus.py check \
  --table data/collocation/verb-object.json chapters/P1-V1-C1.md
```

## 边界

- 这些是**给人看的镜片**，不是自动判定。语料表由特定语料构建，会漏掉日常搭配，
  也会报出正常用法；精度约 1/3，读完候选再决定改哪一句。
- 不要把它们接成 blocking gate，也不要把命中当成“必须替换”的词表禁令。
