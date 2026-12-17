/* 证据包构建 + 提示词 + 引用校验器。AI 只能引用此处生成的 [E#] 事实。浏览器 / Node 通用。 */
(function (g) {
  'use strict';
  var IDK = g.IDK = g.IDK || {};
  var yi = function (x) { return (x / 10000).toFixed(2); };
  var pc = function (x, d) { return (x * 100).toFixed(d == null ? 1 : d); };
  var sg = function (x, d) { return (x >= 0 ? '+' : '') + x.toFixed(d == null ? 1 : d); };

  IDK.PRESETS = [
    { id: 'mild', name: '温和冲击', desc: '死亡率 +10%，折现率 −25bp', A: { mort: 0.10, lapse: 0, dBp: -25, nb: 0, sev: 0 } },
    { id: 'mid', name: '中度压力', desc: '死亡率 +25%，退保率 +50%，折现率 −50bp', A: { mort: 0.25, lapse: 0.5, dBp: -50, nb: 0, sev: 0 } },
    { id: 'severe', name: '极端情景', desc: '死亡率 +40%，严重度 +20%，折现率 −100bp，新业务 −20%', A: { mort: 0.40, lapse: 0, dBp: -100, nb: -0.2, sev: 0.20 } }
  ];

  function describeA(A) {
    var parts = [];
    IDK.SCN_KEYS.forEach(function (s) { var v = A[s.k]; if (v) parts.push(s.name + (s.unit === 'bp' ? sg(v, 0) + 'bp' : sg(v * 100, 0) + '%')); });
    return parts.join('，');
  }
  IDK.describeA = describeA;

  /* 生成证据包。B = IDK.build() 结果；A = 情景参数（可选） */
  IDK.evidence = function (B, A) {
    var ev = [], add = function (id, tag, text) { ev.push({ id: id, tag: tag, text: text }); };
    var agg = IDK.aggregate(B.all), T = IDK.NH - 1, c = agg[T], y = agg[T - 4], q = agg[T - 1], ql = IDK.qLabel;
    add('E1', '保费', ql(T) + ' 保费收入 ' + yi(c.prem) + ' 亿元，同比 ' + sg((c.prem / y.prem - 1) * 100) + '%，环比 ' + sg((c.prem / q.prem - 1) * 100) + '%。');
    add('E2', '赔付', ql(T) + ' 赔款支出 ' + yi(c.claims) + ' 亿元，赔付率 ' + pc(c.LR) + '%，较去年同期 ' + pc(y.LR) + '% 上升 ' + ((c.LR - y.LR) * 100).toFixed(1) + ' 个百分点。');
    var pk = agg.slice(0, IDK.NH).reduce(function (a, o) { return o.LR > a.LR ? o : a; });
    var m = B.macro.m;
    add('E3', '峰值', ql(pk.t) + ' 赔付率达 ' + pc(pk.LR) + '%，为 ' + IDK.NH + ' 个历史季度最高；同期死亡率指数较上年同季上升 ' + ((m[pk.t] / m[pk.t - 4] - 1) * 100).toFixed(1) + '%。');
    var dr = IDK.claimsDrivers(B.fit, B.all, B.fc, T);
    add('E4', '归因', ql(T) + ' 赔款较去年同期增加 ' + yi(dr.total) + ' 亿元：业务规模贡献 ' + yi(dr.scale) + ' 亿元，死亡率变化贡献 ' + yi(dr.mort) + ' 亿元，趋势与严重度贡献 ' + yi(dr.trend) + ' 亿元，其他因素 ' + yi(dr.other) + ' 亿元。');
    add('E5', '准备金', ql(T) + ' 准备金余额 ' + yi(c.R) + ' 亿元，环比 ' + sg((c.R / q.R - 1) * 100) + '%，同比 ' + sg((c.R / y.R - 1) * 100) + '%。');
    add('E6', 'CSM', ql(T) + ' 合同服务边际（CSM）期末 ' + yi(c.csmC) + ' 亿元；本季新业务 ' + yi(c.csmNew) + ' 亿元，利息累积 ' + yi(c.csmAcc) + ' 亿元，经验调整 ' + yi(c.csmAdj) + ' 亿元，释放 ' + yi(c.csmRel) + ' 亿元；新业务贡献低于释放 ' + yi(c.csmRel - c.csmNew) + ' 亿元。');
    var c0 = agg[0], buf = (c.CR - IDK.CAP_ALERT) * 100;
    add('E7', '资本', ql(T) + ' 资本代理比率 ' + pc(c.CR, 2) + '%，距内部预警线 ' + pc(IDK.CAP_ALERT, 1) + '% 的缓冲为 ' + buf.toFixed(2) + ' 个百分点；较 ' + ql(0) + ' 的 ' + pc(c0.CR, 2) + '% 累计下降 ' + ((c0.CR - c.CR) * 100).toFixed(2) + ' 个百分点。');
    var f = agg.slice(IDK.NH), fl = f[f.length - 1];
    var fp = f.reduce(function (s, o) { return s + o.prem; }, 0), fcl = f.reduce(function (s, o) { return s + o.claims; }, 0);
    add('E8', '基准预测', '基准预测（' + ql(IDK.NH) + ' 至 ' + ql(IDK.NH + 3) + '）：累计保费 ' + yi(fp) + ' 亿元，累计赔付 ' + yi(fcl) + ' 亿元（赔付率 ' + pc(fcl / fp) + '%），期末 CSM ' + yi(fl.csmC) + ' 亿元，期末资本代理比率 ' + pc(fl.CR, 2) + '%。');
    var an = B.val.anomalies, hi = an.filter(function (a) { return a.severity === '高'; }).length;
    add('E9', '质检', '数据质检共覆盖 ' + B.raw.length + ' 条产品×区域×季度记录与 5 类规则，发现 ' + an.length + ' 项异常（高 ' + hi + ' 项、中 ' + an.filter(function (a) { return a.severity === '中'; }).length + ' 项）；缺失或离群值已用暂估值替代并全部打标，等待分析师复核。');
    var a2 = an.filter(function (a) { return a.rule === 'R2'; })[0];
    if (a2) add('E10', '异常', IDK.pName(a2.p) + '·' + IDK.rName(a2.r) + ' ' + ql(a2.t) + ' 赔款 ' + yi(a2.observed) + ' 亿元，按区隔历史赔付率应约 ' + yi(a2.expected) + ' 亿元，差额 ' + yi(a2.impact) + ' 亿元；赔付率 ' + ((a2.observed / (B.raw.filter(function (x) { return x.p === a2.p && x.r === a2.r && x.t === a2.t; })[0].prem)) * 100).toFixed(0) + '%。');
    var a3 = an.filter(function (a) { return a.rule === 'R4'; });
    if (a3.length === 2) add('E11', '对账', '万能险·华东 ' + ql(a3[1].t) + ' 与 ' + ql(a3[0].t) + ' 总账保费与保单系统分别相差 ' + (a3[1].detail.match(/[-+]\d+\.\d/) || [''])[0] + '% 与 ' + (a3[0].detail.match(/[-+]\d+\.\d/) || [''])[0] + '%，方向相反、金额相近，疑似跨期入账。');
    var seg = [];
    IDK.PRODUCTS.forEach(function (p) { IDK.REGIONS.forEach(function (r) {
      var x = B.all.filter(function (z) { return z.p === p.id && z.r === r.id && z.t === T; })[0]; seg.push({ n: p.name + '·' + r.name, lr: x.claims / x.prem });
    }); });
    seg.sort(function (a, b) { return b.lr - a.lr; });
    add('E12', '区隔', ql(T) + ' 赔付率最高的区隔为 ' + seg[0].n + '（' + pc(seg[0].lr) + '%），最低为 ' + seg[seg.length - 1].n + '（' + pc(seg[seg.length - 1].lr) + '%）。');
    var byP = IDK.PRODUCTS.map(function (p) { var s = IDK.aggregate(B.all, { p: p.id })[T]; return { n: p.name, prem: s.prem, lr: s.LR }; }).sort(function (a, b) { return b.prem - a.prem; });
    add('E13', '产品', ql(T) + ' 保费占比最高的险种为 ' + byP[0].n + '（' + yi(byP[0].prem) + ' 亿元，占 ' + pc(byP[0].prem / c.prem, 0) + '%），其赔付率 ' + pc(byP[0].lr) + '%；赔付率最高的险种为 ' + byP.slice().sort(function (a, b) { return b.lr - a.lr; })[0].n + '（' + pc(byP.slice().sort(function (a, b) { return b.lr - a.lr; })[0].lr) + '%）。');
    if (A && describeA(A)) {
      var sa = IDK.scenarioAttribution(B.fit, A), sf = IDK.aggregate(sa.scnFc.rows), sl = sf[sf.length - 1];
      var dcl = sa.scn.claims - sa.base.claims;
      add('S1', '情景设定', '压力情景设定：' + describeA(A) + '。');
      add('S2', '情景赔付', '情景下未来 4 季累计赔款 ' + yi(sa.scn.claims) + ' 亿元，较基准 ' + yi(sa.base.claims) + ' 亿元增加 ' + yi(dcl) + ' 亿元（' + sg(dcl / sa.base.claims * 100) + '%）。');
      add('S3', '情景CSM', '情景下期末 CSM 为 ' + yi(sa.scn.csm) + ' 亿元，较基准 ' + yi(sa.base.csm) + ' 亿元减少 ' + yi(sa.base.csm - sa.scn.csm) + ' 亿元（' + sg((sa.scn.csm / sa.base.csm - 1) * 100) + '%）。');
      var br = sa.scn.cr < IDK.CAP_ALERT;
      add('S4', '情景资本', '情景下期末资本代理比率 ' + pc(sa.scn.cr, 2) + '%，较基准 ' + pc(sa.base.cr, 2) + '% 下降 ' + ((sa.base.cr - sa.scn.cr) * 100).toFixed(2) + ' 个百分点，' + (br ? '已低于' : '仍高于') + '内部预警线 ' + pc(IDK.CAP_ALERT, 1) + '%。');
      var top = sa.parts.filter(function (p) { return p.k !== 'inter'; }).sort(function (a, b) { return Math.abs(b.cr) - Math.abs(a.cr); })[0];
      if (top) add('S5', '主要驱动', '单因子拆解显示，对资本比率影响最大的因子是' + top.name + '（' + sg(top.cr * 100, 2) + ' 个百分点），对累计赔款影响为 ' + yi(top.claims) + ' 亿元。');
    }
    return ev;
  };

  /* ---- 提示词 ---- */
  IDK.SYSTEM_PROMPT = [
    '你是保险公司管理报表的分析助理，只能依据用户提供的【证据】写作。',
    '硬性规则：',
    '1. 每一句话末尾必须用方括号标注所依据的证据编号，如 [E2] 或 [E2,E4]，编号只能取自给定证据。',
    '2. 句中出现的所有带小数的数字、百分比、金额必须与所引用证据中的数字完全一致，不得自行计算、四舍五入或改写单位；证据没有的数字一律不得写。',
    '3. 不得编造原因。证据只说明了"贡献拆解"，就只描述拆解结果；涉及因果推断时用"数据显示""可能"等限定语。',
    '4. 不得给出投资或精算结论性承诺，只做管理层可读的客观描述与需关注事项。',
    '5. 若证据不足以回答，必须输出：证据不足，无法回答。',
    '6. 只输出用户要求的 JSON，不要任何额外文字或 Markdown 代码围栏。'
  ].join('\n');

  function evText(ev) { return ev.map(function (e) { return '[' + e.id + '] ' + e.text; }).join('\n'); }
  IDK.evText = evText;
  IDK.promptNarrative = function (ev, ctx) {
    return '【证据】\n' + evText(ev) + '\n\n【任务】撰写' + (ctx || '本季') + '管理层经营评论。输出 JSON：{"title":"一句话标题","sections":[{"h":"小标题","sents":[{"t":"句子正文（不含编号）","e":["E1","E2"]}]}]}。' +
      '要求：恰好 4 个小节（经营概览、风险与归因、数据质量与控制、展望与建议），每节 2-3 句，每句只写一个要点、不超过 50 个汉字，只挑选最关键的 1-2 个数字，不要整段照抄证据；"e" 数组列出该句依据的证据编号。';
  };
  IDK.promptQA = function (ev, q) {
    return '【证据】\n' + evText(ev) + '\n\n【问题】' + q + '\n\n输出 JSON：{"sents":[{"t":"句子正文（不含编号）","e":["E1"]}]}。用 2-4 句直接回答，每句不超过 60 个汉字、只引用关键数字，每句列出依据的证据编号；若证据不足，输出 {"sents":[],"fallback":true}。';
  };
  IDK.anomalyEvidence = function (B, a) {
    var base = IDK.evidence(B), pick = base.filter(function (e) { return e.id === 'E9' || (a.rule === 'R2' && e.id === 'E10') || (a.rule === 'R4' && e.id === 'E11'); });
    pick.push({ id: 'X1', tag: '异常明细', text: a.id + ' ' + a.ruleName + '：' + IDK.pName(a.p) + '·' + IDK.rName(a.r) + ' ' + IDK.qLabel(a.t) + '，' + a.detail + '；系统暂估处理，待复核。' });
    return pick;
  };
  IDK.promptAnomaly = function (ev, a) {
    return '【证据】\n' + evText(ev) + '\n\n【任务】为异常 ' + a.id + '（X1）撰写分析师初步判断：先描述现象，再给出一两种可能原因（用"可能"限定），最后一句必须是建议的核查动作。不下定论，不引入证据之外的数字。\n输出 JSON：{"sents":[{"t":"句子正文（不含编号）","e":["X1"]}]}，共 3 句。';
  };
  IDK.promptScenario = function (ev) {
    return '【证据】\n' + evText(ev) + '\n\n【任务】撰写压力情景分析简报。输出 JSON：{"title":"一句话标题","sections":[{"h":"小标题","sents":[{"t":"句子正文（不含编号）","e":["S1"]}]}]}。' +
      '要求：恰好 3 个小节（情景设定与冲击幅度、对赔付 CSM 与资本的影响、管理层应对建议），每节 2 句、每句不超过 50 个汉字；建议类句子不得出现新的数字，并引用最相关的证据。';
  };

  /* ---- 引用校验器 ---- */
  function nums(s) {
    s = s.replace(/\[[^\]]*\]/g, '').replace(/\d{4}\s*Q\d/gi, '').replace(/\d{4}\s*年/g, '').replace(/第\s*\d+\s*(季|项|条|类|个|步)/g, '');
    return (s.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) || []).map(function (x) { return x.replace(/,/g, ''); });
  }
  IDK.nums = nums;
  /* 单个数字是否被证据覆盖：必须在所引证据里原样出现。
     唯一豁免：≤12 且紧跟时间/结构单位的整数（如“未来 4 个季度”“第 2 节”“3 步”），它们是叙述结构而非经营数据。
     项数、件数、百分点这类指标性整数（如“7 项异常”“上升 5 个百分点”）不豁免，必须有证据。 */
  IDK.numHit = function (text, n, pool) {
    var v = parseFloat(n);
    if (pool.indexOf(v) >= 0 || pool.indexOf(Math.abs(v)) >= 0) return true;
    if (/^\d+$/.test(n) && v <= 12) return new RegExp('(^|[^\\d.])' + n + '\\s*(?:个季度|个月|季|年|月|节|步)').test(text);
    return false;
  };
  IDK.validateSents = function (sents, ev) {
    var map = {}; ev.forEach(function (e) { map[e.id] = e; });
    var issues = [], ok = 0;
    (sents || []).forEach(function (s, i) {
      var refs = (s.e || []).filter(function (id) { return map[id]; });
      if (!refs.length) { issues.push({ i: i, type: 'noref', msg: '无有效证据引用' }); return; }
      if ((s.e || []).length !== refs.length) { issues.push({ i: i, type: 'badref', msg: '引用了不存在的证据编号' }); return; }
      var pool = []; refs.forEach(function (id) { nums(map[id].text).forEach(function (n) { pool.push(parseFloat(n)); }); });
      var bad = nums(s.t).filter(function (n) { return !IDK.numHit(s.t, n, pool); });
      if (bad.length) { issues.push({ i: i, type: 'num', msg: '数字 ' + bad.join('、') + ' 在所引用证据中找不到' }); return; }
      ok++;
    });
    return { ok: issues.length === 0 && ok > 0, passed: ok, total: (sents || []).length, issues: issues };
  };
  IDK.extractJSON = function (txt) {
    if (!txt) return null;
    var t = txt.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(), i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j < 0) return null;
    try { return JSON.parse(t.slice(i, j + 1)); } catch (e) { return null; }
  };
  IDK.flattenNarrative = function (n) { var out = []; (n.sections || []).forEach(function (s) { (s.sents || []).forEach(function (x) { out.push(x); }); }); return out; };

  /* ---- 问答路由器（规则型规划器：决定调用哪些“工具”并裁剪证据） ---- */
  IDK.TOOLS = [
    { id: 'summary', name: '经营概览', ev: ['E1', 'E2', 'E5', 'E13'], kw: ['概览', '总体', '整体', '保费', '规模', '经营', '怎么样', '总结', '险种', '产品'] },
    { id: 'drivers', name: '赔付归因', ev: ['E2', 'E3', 'E4', 'E12'], kw: ['赔付', '赔款', '理赔', '死亡率', '归因', '原因', '为什么', '驱动', '赔付率', '区域', '区隔', '最高'] },
    { id: 'csm', name: 'CSM 变动', ev: ['E6'], kw: ['csm', '合同服务边际', '边际', '释放', '新业务', '新单'] },
    { id: 'capital', name: '资本监控', ev: ['E7', 'E8'], kw: ['资本', '偿付', '预警', '充足', '比率'] },
    { id: 'forecast', name: '基准预测', ev: ['E8', 'E1', 'E2'], kw: ['预测', '未来', '展望', '下季', '趋势'] },
    { id: 'validate', name: '数据质检', ev: ['E9', 'E10', 'E11'], kw: ['质检', '异常', '数据质量', '对账', '缺失', '离群', '错误', '可靠', '可信'] },
    { id: 'scenario', name: '情景压力', ev: ['S1', 'S2', 'S3', 'S4', 'S5'], kw: ['情景', '压力测试', '压力情景', '冲击', '假设', '如果', '极端', '敏感'] }
  ];
  IDK.plan = function (q, ev) {
    var ql = q.toLowerCase(), picked = [], have = {}; ev.forEach(function (e) { have[e.id] = e; });
    var OUT = ['股市', '股票', '大盘', '基金', '房价', '天气', '彩票', '比特币', '汇率', '油价', '选举', '八卦'];
    if (OUT.some(function (k) { return ql.indexOf(k) >= 0; })) return { tools: [], ev: [], outOfScope: true };
    IDK.TOOLS.forEach(function (t) { if (t.kw.some(function (k) { return ql.indexOf(k) >= 0; })) picked.push(t); });
    var ids = {}; picked.forEach(function (t) { t.ev.forEach(function (id) { if (have[id]) ids[id] = 1; }); });
    return { tools: picked, ev: ev.filter(function (e) { return ids[e.id]; }) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
