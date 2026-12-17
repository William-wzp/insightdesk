# 慧报 InsightDesk

**保险管理报表智能工作台：数字由程序算，AI 只负责写，每句话都要过「查引用」。**

慧报 InsightDesk 把一次季度管理报表的全流程搬进一个页面：接入数据 → 自动质检 → 预测与归因 → 情景压力测试 → AI 起草评论与问答 → 人工复核签发，全程留痕。它是一份「保险 × AI」课程作业的完整交付，整个项目以 Vibe Coding 方式完成。

[![在线 Demo](https://img.shields.io/badge/在线_Demo-立即体验-0F9BB0?style=flat-square)](https://william-wzp.github.io/insightdesk/demo/InsightDesk.html)
[![课堂展示](https://img.shields.io/badge/课堂展示-24_页-1F4E79?style=flat-square)](https://william-wzp.github.io/insightdesk/slides/insightdesk-slides.html)
[![License](https://img.shields.io/badge/License-MIT-E8A317?style=flat-square)](LICENSE)

![原型主要界面](report/fig/fig_ui.jpg)

## 为什么要做

保险公司的季度管理报表要回答三件事：这个季度赚了多少、赔了多少、家底够不够赔。它正同时承受三重压力：

1. **口径更细。** 新保险合同准则要求逐期解释合同服务边际（CSM）为什么变多、变少，报表多了一张必须讲清楚的 CSM 变动表。
2. **要求前瞻。** 管理层不再只要事后数字，还要判断「接下来会怎样」。
3. **仍然靠人。** 取数、对账、写评论、复核这条链路大量依赖人工和电子表格。

直接把大模型接进来并不安全。我们给模型一份含 3 处错误的「找茬」样本，它会把 40.5% 的赔付率写成 41.5%，还会编出「重疾理赔集中爆发」这种原因，而这家公司根本没有重疾险。财务报表里一个错数字的代价，远高于十句漂亮的话。

## 核心设计

| 设计 | 含义 | 解决的问题 |
| --- | --- | --- |
| **算写分离** | 所有数字由确定性引擎计算，大模型只负责把算好的事实写成句子 | 数字幻觉 |
| **证据先行** | 引擎结果先固化成带编号的事实（E1–E13，情景下再加 S1–S5），模型只能看到这些 | 编造原因、说不清出处 |
| **引用校验** | 模型写出的每一句话都必须标注出处；校验器逐句核对出处是否存在、句中数字是否与证据一致，不过关就打回重写，最多 3 次，仍不过则拦截并降级到预录或模板结果 | 不可审计 |
| **人在回路** | 高严重度异常的初判、季度评论和情景简报必须由分析师逐项接受，否则报告不能签发 | 责任归属 |

```mermaid
flowchart LR
    A[接入数据] --> B[规则质检<br/>R1–R5]
    B --> C[稳健预测<br/>回归 + 区间]
    C --> D[赔款归因]
    D --> E[CSM 递推与拆解]
    E --> F[情景压力测试]
    F --> G[证据包<br/>E1–E13 / S1–S5]
    G --> H[关键词路由<br/>只给相关证据]
    H --> I[大模型起草<br/>no_think · 温度 0.3]
    I --> J[引用校验器<br/>逐句核对]
    J -- 未通过 --> I
    J -- 通过 --> K[人工复核与签发]
    J -- 3 次未通过 --> L[拦截并降级]
    L --> J
```

十道工序里，大模型只做第 8 道。三种输出来源（模板、预录、实时）共用同一个校验器，所以「换模型」不会改变可信度的下限。

## 功能模块

| 模块 | 做什么 |
| --- | --- |
| 经营驾驶舱 | 保费、赔付率、CSM、资本代理比率的趋势、预测与约 90% 区间，可从全公司下钻到「险种 × 区域」 |
| 数据质检台 | 5 类规则自动查缺失、离群、CSM 不平和跨期冲销，按严重度分级并给出处置建议 |
| CSM 变动 | 期初、新业务、利息累积、经验调整、释放到期末的滚动对账与变动桥 |
| 情景压力台 | 温和 / 中度 / 极端三种预设情景，可自行调整死亡率、退保率、利率等因子，查看对赔款、CSM 与资本的影响 |
| AI 评论与问答 | 基于证据包起草季度评论、回答提问；每句带引用标记，越界提问会被拒答 |
| 异常初判与复核 | 模型对异常给出初步判断，分析师逐条接受、改写或驳回；全部处理完才能签发 |
| 三种 AI 模式 | 模板（完全离线）、预录（真实调用并通过校验后缓存）、实时（经本机代理调用模型网关） |

## 在线体验

- **在线 Demo：** <https://william-wzp.github.io/insightdesk/demo/InsightDesk.html>（默认「预录」模式，无需任何配置）
- **课堂展示页：** <https://william-wzp.github.io/insightdesk/slides/insightdesk-slides.html>（← → 翻页，`N` 显示讲稿备注，`F` 全屏）

## 本地运行

Demo 是单个 HTML 文件，内嵌图表库、计算引擎和预录结果，**下载后双击即可打开，不需要安装任何依赖**。

```bash
git clone https://github.com/William-wzp/insightdesk.git
cd insightdesk
open demo/InsightDesk.html            # macOS
# Windows 直接双击 demo/InsightDesk.html
```

实时模式需要自行配置一个 OpenAI 兼容的模型网关，详见《使用手册》第 10 章。

## 目录结构

```
insightdesk/
├── demo/                       产品原型（单文件离线 Demo）
│   ├── InsightDesk.html          构建产物，可直接打开
│   ├── build.py                  把 src/、引擎、ECharts、预录缓存内联成单文件
│   ├── proxy.py                  可选的本地代理，实时模式使用
│   ├── llm_cache.js              预录的模型输出（均通过引用校验）
│   └── src/                      界面源码：7 个模块视图、样式、启动页
├── engine/                     确定性计算引擎
│   ├── engine.js                 数据模拟、质检、预测、归因、CSM 递推、情景
│   ├── evidence.js               证据包、系统提示词、引用校验器、关键词路由
│   ├── gen_cache.js              调用模型并生成预录缓存
│   └── stats.js                  导出 data/stats.json
├── data/stats.json             引擎结果导出，报告中的数字全部来自这里
├── slides/                     课堂展示页与讲稿
│   ├── insightdesk-slides.html   构建产物，24 页，内嵌 Demo
│   └── speech_v3.py              讲稿与概念速懂手册的来源
├── report/                     产品方案与原型验证报告、计算方法与校验细节
├── guide/                      使用手册
└── index.html                  GitHub Pages 入口
```

## 复现

环境：Python 3.8+、Node.js 18+。重新生成报告中的图表需要 matplotlib 与 Pillow。

```bash
node engine/stats.js            # 重算全部指标，写入 data/stats.json
python3 demo/build.py           # 重建单文件 Demo
python3 slides/build.py         # 重建课堂展示页（需先有 slides/speech_v3.json）
python3 slides/speech_v3.py     # 重新生成讲稿、概念速懂手册与 speech_v3.json
cd report && python3 make_figs.py && cd ..   # 重新绘制报告图表（界面截图 fig_ui 需自备 shots/）
python3 report/build_report.py  # 重建验证报告
python3 report/build_methods.py # 重建计算方法与校验细节
python3 guide/build_guide.py    # 重建使用手册
```

说明：

- 数据由固定随机种子（20261119）的模拟器生成，每次运行结果完全一致。
- `demo/llm_cache.js` 中的预录内容来自 19 次真实模型调用，均已通过引用校验。重新生成需要自行配置 `HY_BASE`、`HYKEY` 环境变量后运行 `node engine/gen_cache.js`。
- 文档生成脚本（`build_report.py`、`build_methods.py`、`build_guide.py`、`speech_v3.py`）依赖作者本机的文档排版辅助模块，仅能在作者环境中重跑；各文档的成品已随仓库提供。

## 验证结果

在一家虚构寿险公司的合成数据上（4 个险种 × 4 个区域 × 15 个季度，共 240 条记录，植入 6 处数据问题）：

| 指标 | 结果 |
| --- | --- |
| 规则质检 | 5 类规则共执行 1,903 次校验，植入的 6 处问题全部命中，零误报，数据健康度 97.5% |
| 赔款归因 | 2026Q3 赔款同比增加 1.74 亿元，完整拆解为业务规模、死亡率、趋势与严重度、因子交互等 |
| 情景压力 | 温和 / 中度 / 极端情景下，期末资本代理比率分别降至 14.43% / 12.89% / 8.68% |
| 回测 | 用前 11 个季度拟合、预测后 4 个季度；赔款被连续低估，区间偏窄，已在报告中如实说明 |
| 模型输出 | 生成 18 份内容（1 份季度评论、3 份情景简报、8 个问答、6 条异常初判），18 份全部通过引用校验；共调用 19 次，1 次被打回重写，无最终失败，用时 14,417 tokens，平均每次 5.6 秒 |
| 越界提问 | 与证据无关的提问被拒答，或明确回答「证据不足以判断」 |

## Vibe Coding 分工与用量

| 环节 | 模型 | 产出 |
| --- | --- | --- |
| 前置调研、计算引擎、证据包与校验器、Demo、报告与手册 | Claude Sonnet 5.5 | `engine/`、`demo/`、`report/`、`guide/` |
| 课堂展示页（视觉与动效） | Claude Opus 5.5 | `slides/` |
| 产品运行时的写手（不参与开发） | 混元 HY4 | `demo/llm_cache.js` |

开发环境为 WorkBuddy。合计 10 个会话、775 轮对话，194,683,270 tokens，124.17 美元（按 1 美元 = 7.10 元约合 881.63 元）。缓存命中率 94.9%，多轮对话中项目上下文被反复读取、只按一折计费，是费用较低的主要原因。产品运行时调用 HY4 的 14,417 tokens 未计入开发费用。

## 交付物

| 文档 | 内容 |
| --- | --- |
| `report/慧报InsightDesk-产品方案与原型验证报告.docx` | 选题背景、产品设计、技术方案、验证结果、局限与路线图，附录含 Vibe Coding 分工与用量 |
| `report/慧报InsightDesk-计算方法与校验细节.docx` | 每个指标怎么算、公式是什么、检验怎么做，共 16 节 |
| `guide/慧报InsightDesk-使用手册.docx` | 7 个模块的逐项说明、三种 AI 模式的选择、实时模式的配置 |
| `slides/慧报InsightDesk-演讲稿 v3.docx` | 约 25 分钟的课堂讲稿，逐页对应展示页 |
| `slides/慧报InsightDesk-概念速懂手册.docx` | 关键概念的通俗解释与常见提问的应答 |

## 局限与下一步

- **合成数据不代表真实精度。** 预测与情景结果用于验证流程是否自洽，不能当作对真实公司的判断。
- **引用校验不等于语义正确。** 校验器能核对出处与数字，但判断不了方向和因果是否说反。
- **关键词路由不够稳健。** 换一种问法可能取不到该取的证据，适合换成向量检索或由模型规划取证。
- **落地需要补齐的能力。** 按合同组计量、区分合同类型、接入真实审批流程。

## 声明

本项目中的公司与全部经营数据均为虚构，仅用于验证产品流程与方法，不代表任何真实保险公司的经营情况。仓库不包含任何模型网关地址或密钥。

## License

[MIT](LICENSE)
