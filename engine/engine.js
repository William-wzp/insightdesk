/* InsightDesk 计算引擎：合成数据 / 质检 / 预测 / 情景 / 归因
 * 纯函数，无 DOM 依赖；浏览器与 Node 通用。所有数字均由本文件真实计算。
 * 金额单位：万元。季度索引 t=0 为 2023Q1，历史 0..14（至 2026Q3），预测 15..18。 */
(function (g) {
  'use strict';
  var IDK = g.IDK = g.IDK || {};

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gauss(rng) {
    var u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  var PRODUCTS = [
    { id: 'TERM', name: '定期寿险', N0: 120000, ppp: 0.045, LR: 0.38, sens: 1.2, nbRate: 0.040, csmNB: 0.20, rel: 0.045, spread: 0.000, expR: 0.14 },
    { id: 'WHOLE', name: '终身寿险', N0: 45000, ppp: 0.30, LR: 0.30, sens: 0.6, nbRate: 0.030, csmNB: 0.80, rel: 0.020, spread: 0.002, expR: 0.12 },
    { id: 'UL', name: '万能险', N0: 60000, ppp: 0.18, LR: 0.26, sens: 1.0, nbRate: 0.035, csmNB: 0.35, rel: 0.030, spread: 0.004, expR: 0.10 },
    { id: 'ANN', name: '年金险', N0: 30000, ppp: 0.60, LR: 0.52, sens: 0.5, nbRate: 0.030, csmNB: 0.50, rel: 0.025, spread: -0.002, expR: 0.08 }
  ];
  var REGIONS = [
    { id: 'E', name: '华东', w: 1.35 }, { id: 'S', name: '华南', w: 1.0 },
    { id: 'N', name: '华北', w: 1.15 }, { id: 'W', name: '西部', w: 0.7 }
  ];
  var NH = 15, NF = 4, RHO = 0.12, LOCKED = 0.03, CAP_ALERT = 0.150;
  var STRENGTH_K = 1.2, DUR_OFFSET = 0.1, DUR = { TERM: 7, WHOLE: 12, UL: 4, ANN: 9 };
  var NB_SEASON = [1.12, 0.92, 0.86, 1.10];

  IDK.PRODUCTS = PRODUCTS; IDK.REGIONS = REGIONS; IDK.NH = NH; IDK.NF = NF; IDK.CAP_ALERT = CAP_ALERT;
  IDK.qLabel = function (i) { return (2023 + Math.floor(i / 4)) + 'Q' + (i % 4 + 1); };
  IDK.pName = function (id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i].name; return id; };
  IDK.rName = function (id) { for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i].name; return id; };
  function pObj(id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; }
  function rObj(id) { for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i]; }
  function clone(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  IDK.util = { median: median, mean: mean, clone: clone };

  /* ---------- 1. 宏观驱动 + 合成数据 ---------- */
  function genMacro(rng) {
    var mS = [1.05, 0.98, 0.95, 1.02], m = [], lap = [], d = [];
    for (var t = 0; t < NH; t++) {
      var q = t % 4, bump = t >= 12 ? [0.05, 0.035, 0.04][t - 12] : 0;
      m.push(mS[q] * (1 + 0.002 * t + bump) * (1 + 0.006 * gauss(rng)));
      lap.push(0.0105 + 0.00008 * t + (t >= 12 ? 0.0012 : 0) + 0.0002 * gauss(rng));
      d.push(0.032 - 0.0004 * t + 0.0003 * gauss(rng));
    }
    return { m: m, lap: lap, d: d, mS: mS };
  }

  IDK.generate = function (seed) {
    seed = seed || 20261119;
    var rng = mulberry32(seed), macro = genMacro(rng), rows = [];
    PRODUCTS.forEach(function (p) {
      REGIONS.forEach(function (r) {
        var scale = 1 + 0.05 * gauss(rng), N0 = p.N0 * r.w * scale, N = N0;
        var R = 24 * N0 * p.ppp, K = 0.165 * R;
        var nbBase = p.nbRate * N0, csmC = 0.95 * (nbBase * p.csmNB) / p.rel;
        for (var t = 0; t < NH; t++) {
          var q = t % 4, lap = macro.lap[t] * p.sens, m = macro.m[t], d = macro.d[t];
          var NB = nbBase * NB_SEASON[q] * (1 + 0.006 * t) * (1 + 0.06 * gauss(rng));
          N = N * (1 - lap - 0.0003) + NB;
          var prem = N * p.ppp * (1 + 0.0025 * t) * (1 + 0.015 * gauss(rng));
          var claims = prem * p.LR * m * (1 + 0.0015 * t) * (1 + 0.05 * gauss(rng));
          var exp = prem * p.expR * (1 + 0.01 * gauss(rng));
          var inv = R * (d + p.spread) / 4, surr = R * lap * 0.5;
          var net = prem + inv - claims - exp - surr, dR = (1 - RHO) * net, dK = RHO * net;
          R += dR; K += dK;
          var csmO = csmC, csmNew = NB * p.csmNB * (1 + 15 * (d - 0.03)), csmAcc = csmO * LOCKED / 4;
          var csmAdj = -0.15 * (claims - prem * p.LR);
          var csmRel = (csmO + csmNew + csmAcc + csmAdj) * p.rel * (1 + 0.02 * gauss(rng));
          csmC = csmO + csmNew + csmAcc + csmAdj - csmRel;
          rows.push({ t: t, p: p.id, r: r.id, N: N, NB: NB, prem: prem, premGL: prem, claims: claims, exp: exp, inv: inv, surr: surr, dR: dR, R: R, K: K,
            csmO: csmO, csmNew: csmNew, csmAcc: csmAcc, csmAdj: csmAdj, csmRel: csmRel, csmC: csmC, m: m, lap: lap, d: d });
        }
      });
    });
    return { rows: rows, macro: macro, seed: seed };
  };

  /* 植入数据问题（模拟真实生产环境中的脏数据） */
  IDK.INJECTIONS = [
    { p: 'ANN', r: 'S', t: 10, kind: 'missing', field: 'claims' },
    { p: 'WHOLE', r: 'W', t: 12, kind: 'missing', field: 'NB' },
    { p: 'TERM', r: 'E', t: 11, kind: 'scale', field: 'claims', factor: 3.2 },
    { p: 'WHOLE', r: 'N', t: 13, kind: 'scale', field: 'csmC', factor: 1.045 },
    { p: 'UL', r: 'E', t: 12, kind: 'scale', field: 'premGL', factor: 0.957 },
    { p: 'UL', r: 'E', t: 13, kind: 'scale', field: 'premGL', factor: 1.043 }
  ];
  IDK.injectIssues = function (rows) {
    var raw = rows.map(clone);
    IDK.INJECTIONS.forEach(function (j) {
      raw.forEach(function (x) {
        if (x.p === j.p && x.r === j.r && x.t === j.t) {
          if (j.kind === 'missing') x[j.field] = null; else x[j.field] = x[j.field] * j.factor;
        }
      });
    });
    return raw;
  };

  /* ---------- 2. 质检规则引擎 ---------- */
  IDK.RULES = [
    { id: 'R1', name: '完整性检查', desc: '关键字段（保费/赔付/新单/准备金）不得为空' },
    { id: 'R2', name: '异常值检测', desc: '分险种分区域的赔付率，稳健 Z 分数 >8 或赔付率 >100%' },
    { id: 'R3', name: 'CSM 滚动对账', desc: '期初 + 新业务 + 利息累积 + 经验调整 − 释放 = 期末，容差 0.05%' },
    { id: 'R4', name: '跨系统保费对账', desc: '保单系统保费 vs 财务总账保费，差异 >1% 即告警' },
    { id: 'R5', name: '准备金环比突变', desc: '准备金季度环比变动绝对值 >12%' }
  ];
  function segKey(x) { return x.p + '|' + x.r; }
  IDK.segKey = segKey;

  IDK.validate = function (raw) {
    var anomalies = [], stat = { R1: 0, R2: 0, R3: 0, R4: 0, R5: 0 }, checked = { R1: 0, R2: 0, R3: 0, R4: 0, R5: 0 };
    var bySeg = {};
    raw.forEach(function (x) { (bySeg[segKey(x)] = bySeg[segKey(x)] || []).push(x); });
    function push(rule, x, field, observed, expected, impact, sev, detail, signals) {
      anomalies.push({ rule: rule, ruleName: IDK.RULES[+rule.slice(1) - 1].name, p: x.p, r: x.r, t: x.t, field: field,
        observed: observed, expected: expected, impact: impact, severity: sev, detail: detail, signals: signals });
    }
    Object.keys(bySeg).forEach(function (k) {
      var s = bySeg[k].sort(function (a, b) { return a.t - b.t; });
      var lrs = s.filter(function (x) { return x.claims != null; }).map(function (x) { return x.claims / x.prem; });
      var med = median(lrs), mad = median(lrs.map(function (v) { return Math.abs(v - med); })) || 1e-6;
      s.forEach(function (x, i) {
        ['claims', 'NB', 'prem', 'R'].forEach(function (f) {
          checked.R1++;
          if (x[f] == null || isNaN(x[f])) { stat.R1++; push('R1', x, f, null, null, f === 'claims' ? med * x.prem : 0, '中', '字段' + ({ claims: '赔款', NB: '新单件数', prem: '保费', R: '准备金' }[f] || f) + '缺失', ['空值']); }
        });
        if (x.claims != null) {
          checked.R2++;
          var lr = x.claims / x.prem, z = 0.6745 * (lr - med) / mad;
          if (Math.abs(z) > 8 || lr > 1.0) {
            stat.R2++;
            push('R2', x, 'claims', x.claims, med * x.prem, x.claims - med * x.prem, lr > 1 ? '高' : '中',
              '赔付率 ' + (lr * 100).toFixed(0) + '%，同区隔历史中位 ' + (med * 100).toFixed(0) + '%（稳健Z=' + z.toFixed(1) + '）', ['规则命中', '历史分位极端', lr > 1 ? '赔付率>100%' : '']);
          }
        }
        checked.R3++;
        var roll = x.csmO + x.csmNew + x.csmAcc + x.csmAdj - x.csmRel, diff = x.csmC - roll;
        if (Math.abs(diff) > 0.0005 * Math.abs(x.csmC)) {
          stat.R3++;
          push('R3', x, 'csmC', x.csmC, roll, diff, Math.abs(diff) > 0.02 * x.csmC ? '高' : '中',
            '期末 CSM 与滚动公式差 ' + diff.toFixed(0) + ' 万元（' + (diff / x.csmC * 100).toFixed(1) + '%）', ['规则命中', '期末≠滚动']);
        }
        checked.R4++;
        var gd = (x.premGL - x.prem) / x.prem;
        if (Math.abs(gd) > 0.01) {
          stat.R4++;
          push('R4', x, 'premGL', x.premGL, x.prem, x.premGL - x.prem, Math.abs(gd) > 0.03 ? '中' : '低',
            '总账保费较保单系统 ' + (gd > 0 ? '+' : '') + (gd * 100).toFixed(1) + '%', ['规则命中', '跨系统差异']);
        }
        if (i > 0) {
          checked.R5++;
          var jump = s[i].R / s[i - 1].R - 1;
          if (Math.abs(jump) > 0.12) { stat.R5++; push('R5', x, 'R', x.R, s[i - 1].R, x.R - s[i - 1].R, '中', '准备金环比 ' + (jump * 100).toFixed(1) + '%', ['规则命中']); }
        }
      });
    });
    // R4 的相邻两季差异相互冲销 => 判断为跨期（cut-off）问题
    anomalies.forEach(function (a) {
      if (a.rule === 'R4') {
        var other = anomalies.filter(function (b) { return b.rule === 'R4' && b.p === a.p && b.r === a.r && Math.abs(b.t - a.t) === 1; })[0];
        if (other) a.signals.push('相邻季度反向冲销');
      }
      a.signals = a.signals.filter(function (s) { return s; });
    });
    var sevRank = { '高': 0, '中': 1, '低': 2 };
    anomalies.sort(function (a, b) { return sevRank[a.severity] - sevRank[b.severity] || b.t - a.t; });
    anomalies.forEach(function (a, i) { a.id = 'A-' + (i < 9 ? '0' : '') + (i + 1); a.strength = Math.min(1, a.signals.length / 3); });
    var rules = IDK.RULES.map(function (r) { return { id: r.id, name: r.name, desc: r.desc, checked: checked[r.id], hit: stat[r.id] }; });
    return { anomalies: anomalies, rules: rules, totalChecked: raw.length * 1, totalRecords: raw.length };
  };

  /* 受控修复：缺失/离群值使用“暂估值”，并全部打标，等待分析师确认 */
  IDK.curate = function (raw, anomalies) {
    var cur = raw.map(clone), flags = {};
    var bySeg = {};
    cur.forEach(function (x) { (bySeg[segKey(x)] = bySeg[segKey(x)] || []).push(x); });
    function f(x) { return x.p + '|' + x.r + '|' + x.t; }
    anomalies.forEach(function (a) {
      var s = bySeg[a.p + '|' + a.r], x = s.filter(function (y) { return y.t === a.t; })[0];
      var lrs = s.filter(function (y) { return y.claims != null && !(y.p === a.p && y.r === a.r && y.t === a.t && a.rule === 'R2'); }).map(function (y) { return y.claims / y.prem; });
      var medLR = median(lrs);
      if (a.rule === 'R1' && a.field === 'claims') { x.claims = x.prem * medLR; flags[f(x)] = (flags[f(x)] || []).concat('赔付缺失→按同区隔中位赔付率暂估'); }
      if (a.rule === 'R1' && a.field === 'NB') {
        var nb = s.filter(function (y) { return Math.abs(y.t - a.t) === 1 && y.NB != null; }).map(function (y) { return y.NB; });
        x.NB = mean(nb); flags[f(x)] = (flags[f(x)] || []).concat('新单缺失→取相邻季度均值暂估');
      }
      if (a.rule === 'R2') { x.claims = x.prem * medLR; flags[f(x)] = (flags[f(x)] || []).concat('赔付离群→按同区隔中位赔付率暂估'); }
      if (a.rule === 'R3') { x.csmC = x.csmO + x.csmNew + x.csmAcc + x.csmAdj - x.csmRel; flags[f(x)] = (flags[f(x)] || []).concat('期末CSM→按滚动公式暂估'); }
    });
    return { rows: cur, flags: flags };
  };

  /* ---------- 3. 回归 + 结构化预测 ---------- */
  function ols(X, y) {
    var n = X.length, k = X[0].length, A = [], b = [], i, j, l;
    for (i = 0; i < k; i++) { A.push(new Array(k + 1).fill(0)); }
    for (l = 0; l < n; l++) for (i = 0; i < k; i++) { for (j = 0; j < k; j++) A[i][j] += X[l][i] * X[l][j]; A[i][k] += X[l][i] * y[l]; }
    for (i = 0; i < k; i++) A[i][i] += 1e-9;
    for (i = 0; i < k; i++) {
      var piv = i; for (j = i + 1; j < k; j++) if (Math.abs(A[j][i]) > Math.abs(A[piv][i])) piv = j;
      var tmp = A[i]; A[i] = A[piv]; A[piv] = tmp;
      for (j = i + 1; j < k; j++) { var fct = A[j][i] / A[i][i]; for (l = i; l <= k; l++) A[j][l] -= fct * A[i][l]; }
    }
    var beta = new Array(k).fill(0);
    for (i = k - 1; i >= 0; i--) { var s = A[i][k]; for (j = i + 1; j < k; j++) s -= A[i][j] * beta[j]; beta[i] = s / A[i][i]; }
    var res = 0; for (l = 0; l < n; l++) { var p = 0; for (i = 0; i < k; i++) p += X[l][i] * beta[i]; res += (y[l] - p) * (y[l] - p); }
    var ym = mean(y), tot = 0; for (l = 0; l < n; l++) tot += (y[l] - ym) * (y[l] - ym);
    return { beta: beta, sigma: Math.sqrt(res / Math.max(1, n - k)), r2: tot > 0 ? 1 - res / tot : 1 };
  }
  function nbFeat(t) { var q = t % 4; return [1, t, q === 1 ? 1 : 0, q === 2 ? 1 : 0, q === 3 ? 1 : 0]; }

  IDK.fit = function (cur, macro, nh) {
    nh = nh || NH;
    var models = {}, bySeg = {};
    cur.forEach(function (x) { (bySeg[segKey(x)] = bySeg[segKey(x)] || []).push(x); });
    Object.keys(bySeg).forEach(function (k) {
      var s = bySeg[k].sort(function (a, b) { return a.t - b.t; }), last = s[s.length - 1];
      var mNB = ols(s.map(function (x) { return nbFeat(x.t); }), s.map(function (x) { return x.NB; }));
      var mLR = ols(s.map(function (x) { return [1, x.m, x.t]; }), s.map(function (x) { return x.claims / x.prem; }));
      var ppp = mean(s.slice(-4).map(function (x) { return x.prem / x.N; }));
      models[k] = { p: last.p, r: last.r, nb: mNB, lr: mLR, ppp: ppp, last: last };
    });
    var mdes = mean([nh - 4, nh - 3, nh - 2, nh - 1].map(function (t) { return macro.m[t] / macro.mS[t % 4]; }));
    var base = { mdes: mdes, lap: mean(macro.lap.slice(nh - 4, nh)), d: macro.d[nh - 1], mS: macro.mS };
    return { models: models, base: base, macro: macro, nh: nh };
  };

  IDK.DEFAULT_A = { mort: 0, lapse: 0, dBp: 0, nb: 0, sev: 0 };
  /* 预测：回归给出驱动项，会计恒等式（与生成口径一致）给出准备金 / CSM / 资本 */
  IDK.forecast = function (fit, A) {
    A = A || IDK.DEFAULT_A;
    var NHf = fit.nh || NH, rows = [], base = fit.base, macroF = { m: [], lap: [], d: [] };
    Object.keys(fit.models).forEach(function (k) {
      var md = fit.models[k], p = pObj(md.p), st = md.last;
      var N = st.N, R = st.R, K = st.K, csmC = st.csmC;
      for (var h = 1; h <= NF; h++) {
        var t = NHf - 1 + h, q = t % 4;
        var m = base.mdes * base.mS[q] * (1 + A.mort), lap = base.lap * (1 + A.lapse), d = base.d + A.dBp / 10000;
        macroF.m[t] = m; macroF.lap[t] = lap; macroF.d[t] = d;
        var nbp = md.nb.beta, NB = (nbp[0] + nbp[1] * t + nbp[2] * (q === 1) + nbp[3] * (q === 2) + nbp[4] * (q === 3)) * (1 + A.nb);
        N = N * (1 - lap * p.sens - 0.0003) + NB;
        var prem = N * md.ppp * (1 + 0.0025 * h);
        var LR = (md.lr.beta[0] + md.lr.beta[1] * m + md.lr.beta[2] * t) * (1 + A.sev);
        var claims = prem * LR, exp = prem * p.expR;
        var inv = R * (d + p.spread) / 4, surr = R * lap * p.sens * 0.5;
        var net = prem + inv - claims - exp - surr, dR = (1 - RHO) * net, dK = RHO * net;
        R += dR; K += dK;
        var LR0 = md.lr.beta[0] + md.lr.beta[1] * base.mdes * base.mS[q] + md.lr.beta[2] * t;
        var strengthen = STRENGTH_K * prem * (LR - LR0);
        if (h === 1) strengthen += (R - dR) * DUR[p.id] * (-(A.dBp / 10000)) * DUR_OFFSET;
        R += strengthen; K -= strengthen;
        var csmO = csmC, csmNew = NB * p.csmNB * (1 + 15 * (d - 0.03)), csmAcc = csmO * LOCKED / 4;
        var csmAdj = -0.15 * (claims - prem * p.LR) - csmO * (lap * p.sens - base.lap * p.sens) * 2, csmRel = (csmO + csmNew + csmAcc + csmAdj) * p.rel;
        csmC = csmO + csmNew + csmAcc + csmAdj - csmRel;
        rows.push({ t: t, p: md.p, r: md.r, N: N, NB: NB, prem: prem, premGL: prem, claims: claims, exp: exp, inv: inv, surr: surr, dR: dR, R: R, K: K,
          csmO: csmO, csmNew: csmNew, csmAcc: csmAcc, csmAdj: csmAdj, csmRel: csmRel, csmC: csmC, m: m, lap: lap * p.sens, d: d, sdClaims: prem * md.lr.sigma, fc: true });
      }
    });
    return { rows: rows, macroF: macroF, A: A };
  };

  /* ---------- 4. 聚合 / 筛选 ---------- */
  var SUM = ['N', 'NB', 'prem', 'premGL', 'claims', 'exp', 'inv', 'surr', 'dR', 'R', 'K', 'csmO', 'csmNew', 'csmAcc', 'csmAdj', 'csmRel', 'csmC'];
  IDK.aggregate = function (rows, flt) {
    flt = flt || {};
    var by = {};
    rows.forEach(function (x) {
      if (flt.p && flt.p !== 'ALL' && x.p !== flt.p) return;
      if (flt.r && flt.r !== 'ALL' && x.r !== flt.r) return;
      var o = by[x.t] = by[x.t] || { t: x.t, fc: !!x.fc, sd2: 0 };
      SUM.forEach(function (f) { o[f] = (o[f] || 0) + (x[f] || 0); });
      if (x.sdClaims) o.sd2 += x.sdClaims * x.sdClaims;
    });
    return Object.keys(by).map(function (t) { return by[t]; }).sort(function (a, b) { return a.t - b.t; }).map(function (o) {
      o.LR = o.claims / o.prem; o.CR = o.K / o.R; o.sdClaims = Math.sqrt(o.sd2); return o;
    });
  };
  IDK.heat = function (rows, t, metric) {
    var out = [];
    PRODUCTS.forEach(function (p, pi) { REGIONS.forEach(function (r, ri) {
      var x = rows.filter(function (y) { return y.p === p.id && y.r === r.id && y.t === t; })[0], v = null;
      if (x) v = metric === 'LR' ? x.claims / x.prem : metric === 'CR' ? x.K / x.R : metric === 'csm' ? x.csmC : x.prem;
      out.push([ri, pi, v]);
    }); });
    return out;
  };

  /* ---------- 5. 归因 ---------- */
  /* 赔付同比变动（线性贡献分解）：规模 / 死亡率 / 趋势与严重度 / 其他 */
  IDK.claimsDrivers = function (fit, allRows, fc, t) {
    var comp = { scale: 0, mort: 0, trend: 0, other: 0, total: 0 };
    var macro = fit.macro, mAt = function (tt) { return tt < NH ? macro.m[tt] : fc.macroF.m[tt]; };
    Object.keys(fit.models).forEach(function (k) {
      var md = fit.models[k], x1 = allRows.filter(function (x) { return x.p === md.p && x.r === md.r && x.t === t; })[0];
      var x0 = allRows.filter(function (x) { return x.p === md.p && x.r === md.r && x.t === t - 4; })[0];
      if (!x1 || !x0) return;
      var lr0 = x0.claims / x0.prem, lr1 = x1.claims / x1.prem, b = md.lr.beta;
      var scale = (x1.prem - x0.prem) * lr0, mort = x1.prem * b[1] * (mAt(t) - mAt(t - 4)), trend = x1.prem * b[2] * 4;
      var tot = x1.claims - x0.claims;
      comp.scale += scale; comp.mort += mort; comp.trend += trend; comp.total += tot; comp.other += tot - scale - mort - trend;
    });
    return comp;
  };

  IDK.SCN_KEYS = [
    { k: 'mort', name: '死亡率冲击', unit: '%', min: -20, max: 60, step: 1, scale: 0.01, def: 0 },
    { k: 'lapse', name: '退保率冲击', unit: '%', min: -30, max: 100, step: 5, scale: 0.01, def: 0 },
    { k: 'dBp', name: '折现率变动', unit: 'bp', min: -150, max: 100, step: 5, scale: 1, def: 0 },
    { k: 'nb', name: '新业务增速冲击', unit: '%', min: -40, max: 30, step: 1, scale: 0.01, def: 0 },
    { k: 'sev', name: '理赔严重度冲击', unit: '%', min: -10, max: 40, step: 1, scale: 0.01, def: 0 }
  ];
  /* 情景下四项指标的单因子贡献 + 交互项（一次只动一个因子） */
  IDK.scenarioAttribution = function (fit, A) {
    var base = IDK.forecast(fit, IDK.DEFAULT_A), full = IDK.forecast(fit, A);
    function sums(fc) { var a = IDK.aggregate(fc.rows); var last = a[a.length - 1]; return { claims: a.reduce(function (s, o) { return s + o.claims; }, 0), csm: last.csmC, cr: last.CR, prem: a.reduce(function (s, o) { return s + o.prem; }, 0) }; }
    var b = sums(base), f = sums(full), parts = [], sumC = 0, sumS = 0, sumR = 0;
    IDK.SCN_KEYS.forEach(function (s) {
      if (!A[s.k]) return;
      var one = clone(IDK.DEFAULT_A); one[s.k] = A[s.k];
      var o = sums(IDK.forecast(fit, one));
      parts.push({ k: s.k, name: s.name, claims: o.claims - b.claims, csm: o.csm - b.csm, cr: o.cr - b.cr });
      sumC += o.claims - b.claims; sumS += o.csm - b.csm; sumR += o.cr - b.cr;
    });
    if (parts.length > 1) parts.push({ k: 'inter', name: '因子交互', claims: (f.claims - b.claims) - sumC, csm: (f.csm - b.csm) - sumS, cr: (f.cr - b.cr) - sumR });
    return { base: b, scn: f, parts: parts, baseFc: base, scnFc: full };
  };

  /* ---------- 6. 一次性构建全部结果 ---------- */
  IDK.build = function (seed) {
    var gen = IDK.generate(seed), raw = IDK.injectIssues(gen.rows), val = IDK.validate(raw);
    var cur = IDK.curate(raw, val.anomalies), fit = IDK.fit(cur.rows, gen.macro), fc = IDK.forecast(fit, IDK.DEFAULT_A);
    var all = cur.rows.concat(fc.rows);
    return { gen: gen, raw: raw, val: val, cur: cur, fit: fit, fc: fc, all: all, macro: gen.macro };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = IDK;
})(typeof window !== 'undefined' ? window : globalThis);
