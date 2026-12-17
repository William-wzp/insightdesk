/* 数据质检台 */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, B = APP.B, S = APP.S, C = APP.C, { $, $$, yi, pc, esc } = APP.util;
  const V = APP.views.quality = {}; let sel = null, chart = null, tok = 0;
  const FIELD = { claims: ['赔款', '亿元', v => yi(v)], premGL: ['保费', '亿元', v => yi(v)], csmC: ['期末 CSM', '亿元', v => yi(v)], NB: ['新单件数', '件', v => Math.round(v).toLocaleString()], R: ['准备金', '亿元', v => yi(v)], prem: ['保费', '亿元', v => yi(v)] };
  const STAT = { pending: ['待复核', 'b-pend'], accepted: ['已接受', 'b-ok'], escalated: ['已升级', 'b-esc'], returned: ['已退回', 'b-ret'] };
  const SEV = { '高': 'b-high', '中': 'b-mid', '低': 'b-low' };
  const key = a => 'A:' + a.id;

  V.init = function () {
    const flagged = new Set(B.val.anomalies.map(a => a.p + a.r + a.t)).size, score = (1 - flagged / B.raw.length) * 100;
    const R = B.val.rules, SRC = [['保单管理系统', '保费 · 新单 · 件数'], ['理赔系统', '赔款 · 件数 · 严重度'], ['精算估值系统', '准备金 · CSM 滚动'], ['财务总账', '保费入账 · 投资收益']];
    $('#v-quality').innerHTML = `
      <div class="glass glow pad"><div class="srcs">
        ${SRC.map((s, i) => `<div class="src fu" style="animation-delay:${i * 90}ms"><b>${s[0]}</b><small>${s[1]}</small><small class="mono hl">${B.raw.length} 条</small></div>`).join('')}
        <div class="merge"><svg viewBox="0 0 56 56"><path d="M2 8 C28 8 28 28 50 28 M2 20 C24 20 28 28 50 28 M2 36 C24 36 28 28 50 28 M2 48 C28 48 28 28 50 28" stroke="#22d3ee" stroke-width="1.8" fill="none" stroke-dasharray="4 4" style="animation:dash 1.2s linear infinite"/><polygon points="50,22 56,28 50,34" fill="#22d3ee"/></svg></div>
        <div class="hub" style="display:flex;gap:16px;align-items:center">
          <div class="ring"><svg width="96" height="96"><circle cx="48" cy="48" r="40" stroke="rgba(120,150,230,.18)" stroke-width="8" fill="none"/><circle id="qRing" cx="48" cy="48" r="40" stroke="url(#qg)" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="251.3" stroke-dashoffset="251.3" style="transition:stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)"/><defs><linearGradient id="qg"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#34d399"/></linearGradient></defs></svg><div class="c" id="qScore">0</div></div>
          <div><b style="font-size:14px">统一报表数据层</b><div class="muted" style="font-size:12px;margin-top:4px;line-height:1.7">${B.raw.length} 条记录 · ${flagged} 条存在问题<br>数据健康度（无问题记录占比）</div></div>
        </div></div></div>
      <div class="grid mt" style="grid-template-columns:repeat(5,1fr)">${R.map((r, i) => `<div class="rule fu ${r.hit ? 'hit' : ''}" style="animation-delay:${i * 80}ms"><span class="rid">${r.id}</span><h4>${r.name}</h4><p>${r.desc}</p><div style="display:flex;justify-content:space-between;font-size:12px"><span class="sub">校验 <b class="mono">${r.checked}</b> 次</span><span style="color:${r.hit ? C.red : C.green}">${r.hit ? '命中 ' + r.hit : '全部通过'}</span></div><div class="bar"><i style="width:${Math.max(3, 100 - r.hit / r.checked * 100 * 8)}%"></i></div></div>`).join('')}</div>
      <div class="grid mt" style="grid-template-columns:1.2fr 1fr">
        <div class="glass"><div class="card-h"><h3>异常清单</h3><span class="tag">按严重度排序 · 点击行调查</span></div>
          <div class="pad"><table class="t"><thead><tr><th>编号</th><th>规则</th><th>区隔 · 季度</th><th>严重度</th><th class="num">观察 / 预期</th><th>状态</th></tr></thead><tbody id="qBody"></tbody></table></div></div>
        <div class="glass glow" id="qDetail" style="min-height:420px"></div>
      </div>`;
    setTimeout(() => { $('#qRing').style.strokeDashoffset = 251.3 * (1 - score / 100); APP.countUp($('#qScore'), score, { dur: 1400, dec: 1, comma: false, fmt: v => v.toFixed(1) + '%' }); }, 300);
    drawRows(); select(B.val.anomalies[0].id);
    APP.on(w => { if (w === 'review') { drawRows(); if (sel) drawActions(); } });
  };
  V.show = function () { chart && setTimeout(() => chart.resize(), 80); };

  function fmtv(a, v) { const f = FIELD[a.field] || FIELD.claims; return v == null ? '缺失' : f[2](v) + ' ' + f[1]; }
  function drawRows() {
    $('#qBody').innerHTML = B.val.anomalies.map(a => { const st = APP.review.items[key(a)].status, sv = STAT[st];
      return `<tr data-id="${a.id}" class="${sel === a.id ? 'sel' : ''}"><td class="mono hl">${a.id}</td><td>${a.rule} ${a.ruleName}</td><td>${IDK.pName(a.p)}·${IDK.rName(a.r)} ${IDK.qLabel(a.t)}</td><td><span class="badge ${SEV[a.severity]}">${a.severity}</span></td><td class="num">${a.observed == null ? '<span style="color:var(--red)">缺失</span>' : fmtv(a, a.observed)}${a.expected != null ? ' <span class="muted">/ ' + fmtv(a, a.expected) + '</span>' : ''}</td><td><span class="badge ${sv[1]}">${sv[0]}</span></td></tr>`; }).join('');
    $$('#qBody tr').forEach(tr => tr.onclick = () => select(tr.dataset.id));
  }
  function seg(a) { return B.raw.filter(x => x.p === a.p && x.r === a.r).sort((x, y) => x.t - y.t); }
  function segCur(a) { return B.cur.rows.filter(x => x.p === a.p && x.r === a.r).sort((x, y) => x.t - y.t); }
  async function select(id) {
    sel = id; const a = B.val.anomalies.filter(x => x.id === id)[0]; drawRows(); const my = ++tok;
    const f = FIELD[a.field] || FIELD.claims, k = a.p + '|' + a.r + '|' + a.t, flag = (B.cur.flags[k] || []).join('；');
    const rawS = seg(a), curS = segCur(a), conv = v => v == null ? null : (a.field === 'NB' ? v : +(v / 10000).toFixed(3));
    const cats = rawS.map(x => IDK.qLabel(x.t));
    const curV = curS.filter(x => x.t === a.t)[0][a.field === 'premGL' ? 'premGL' : a.field];
    $('#qDetail').innerHTML = `<div class="card-h"><h3>异常调查 · <span class="hl mono">${a.id}</span></h3><span class="badge ${SEV[a.severity]}">${a.severity}</span><span class="tag">${a.rule} ${a.ruleName}</span></div>
      <div class="pad"><div style="font-size:13.5px;margin-bottom:6px"><b>${IDK.pName(a.p)}·${IDK.rName(a.r)} · ${IDK.qLabel(a.t)}</b> <span class="sub">${esc(a.detail)}</span></div>
      <div id="qChart" style="height:210px"></div>
      <div class="kv" style="margin:4px 0 10px"><span>证据信号</span><span>${a.signals.map(s => `<span class="badge b-low" style="margin-right:6px">${esc(s)}</span>`).join('')}<span class="muted mono">强度 ${(a.strength * 100).toFixed(0)}%</span></span><span>受控处理</span><span>${flag ? esc(flag) + ` <span class="muted">（${fmtv(a, a.observed)} → ${fmtv(a, curV)}）</span>` : '<span class="sub">不自动修正，仅标记并保留原值，交由分析师核对源账</span>'}</span></div>
      <div class="h-sec" style="margin-top:12px">AI 初步判断</div><div id="qAI" class="sub" style="line-height:1.85;font-size:13.5px"><div class="muted">生成中 ……</div></div>
      <div style="display:flex;gap:8px;margin-top:14px;align-items:center" id="qAct"></div></div>`;
    drawActions();
    chart && chart.dispose(); const idx = APP.charts.findIndex(c => c.c === chart); if (idx >= 0) APP.charts.splice(idx, 1);
    chart = APP.chart($('#qChart'));
    const mk = { symbol: 'pin', symbolSize: 42, itemStyle: { color: C.red }, label: { color: '#fff', formatter: '!' }, data: [{ coord: [IDK.qLabel(a.t), conv(a.observed == null ? curV : a.observed)] }] };
    const sr = [];
    if (a.field === 'premGL') { sr.push({ name: '保单系统', type: 'line', data: rawS.map(x => conv(x.prem)), lineStyle: { color: C.cyan, width: 2.5 }, symbol: 'none' }, { name: '财务总账', type: 'line', data: rawS.map(x => conv(x.premGL)), lineStyle: { color: C.amber, width: 2.5 }, symbol: 'circle', symbolSize: 6, markPoint: mk }); }
    else { sr.push({ name: '原始数据', type: 'line', data: rawS.map(x => conv(x[a.field])), lineStyle: { color: C.red, width: 2.5 }, symbol: 'circle', symbolSize: 6, markPoint: mk, connectNulls: false }, { name: '暂估后', type: 'line', data: curS.map(x => conv(x[a.field])), lineStyle: { color: C.cyan, width: 2, type: 'dashed' }, symbol: 'none' }); }
    chart.setOption(APP.base({ legend: { top: 0, left: 110, textStyle: { color: '#a8b6da' }, icon: 'roundRect', itemWidth: 14, itemHeight: 4 }, grid: { left: 54, right: 14, top: 32, bottom: 24 },
      xAxis: { type: 'category', data: cats, boundaryGap: false, axisLabel: { color: '#8a9bc4', fontSize: 10, interval: 2 }, axisTick: { show: false }, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } } },
      yAxis: { type: 'value', scale: true, name: f[1], nameTextStyle: { color: '#6f7fa8' }, axisLabel: { color: '#8a9bc4' }, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } } },
      series: sr }), true);
    const r = await APP.gen.anomaly(a); if (my !== tok) return;
    $('#qAI').innerHTML = r.sents.map(APP.sentHTML).join(' ') + `<div class="meta">${APP.validBadge(r.valid)}</div>` + APP.metaChips(r);
  }
  function drawActions() {
    const a = B.val.anomalies.filter(x => x.id === sel)[0], it = APP.review.items[key(a)], act = $('#qAct'); if (!act) return;
    const sv = STAT[it.status];
    act.innerHTML = `<button class="btn ok sm" data-s="accepted">✓ 接受暂估</button><button class="btn bad sm" data-s="returned">↩ 退回重算</button><button class="btn warn sm" data-s="escalated">⇡ 升级</button><span class="sp"></span><span class="badge ${sv[1]}">${sv[0]}</span>`;
    $$('#qAct [data-s]').forEach(b => b.onclick = () => { APP.review.set(key(a), b.dataset.s, ''); APP.toast(`${a.id} 已${{ accepted: '接受', returned: '退回', escalated: '升级' }[b.dataset.s]}，已写入审计日志`, 'ok'); });
  }
  V.focus = function (id) { if (!this._inited) { this._inited = true; this.init(); } select(id); };
})();
