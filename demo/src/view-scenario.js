/* 情景压力台 */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, B = APP.B, S = APP.S, C = APP.C, { $, $$, yi, pc, sg, esc } = APP.util;
  const V = APP.views.scenario = {}, T = IDK.NH - 1, NQ = IDK.NH + IDK.NF;
  let crC, atC, clC, attM = 'cr', raf = 0, briefTok = 0;

  V.init = function () {
    $('#v-scenario').innerHTML = `
      <div class="grid" style="grid-template-columns:330px 1fr;align-items:start">
        <div class="glass glow pad" style="position:sticky;top:0">
          <div class="h-sec">冲击因子（相对基准）</div>
          <div id="sls"></div>
          <div class="h-sec" style="margin-top:6px">一键情景</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap" id="pre"></div>
          <div style="display:flex;gap:8px;margin-top:16px"><button class="btn pri" id="sBrief" style="flex:1;justify-content:center">✦ 生成 AI 情景简报</button><button class="btn" id="sReset">重置</button></div>
          <div class="muted" style="font-size:11.5px;line-height:1.7;margin-top:12px">预测为分险种分区域回归 + 会计恒等式，不是黑箱。资本代理比率为合成指标，不代表监管偿付能力口径。</div>
        </div>
        <div>
          <div id="sBan"></div>
          <div class="grid g3" id="sCmp" style="margin-top:14px"></div>
          <div class="grid mt" style="grid-template-columns:1.25fr 1fr">
            <div class="glass"><div class="card-h"><h3>资本代理比率路径</h3><span class="tag">基准 vs 情景 · 红区为预警线以下</span></div><div id="crC" style="height:300px"></div></div>
            <div class="glass"><div class="card-h"><h3>驱动拆解</h3><span class="tag">单因子</span><span class="sp"></span><div class="tabs" id="atT"><button data-k="cr">资本比率</button><button data-k="claims">累计赔款</button><button data-k="csm">期末 CSM</button></div></div><div id="atC" style="height:300px"></div></div>
          </div>
          <div class="grid mt" style="grid-template-columns:1fr 1.1fr">
            <div class="glass"><div class="card-h"><h3>未来 4 季赔款</h3><span class="tag">基准 vs 情景</span></div><div id="clC" style="height:250px"></div></div>
            <div class="glass"><div class="card-h"><h3>AI 情景简报</h3><span class="tag">每句带证据 · 经引用校验</span></div><div class="pad" id="sBr"><div class="empty">设定情景后，点击左侧「生成 AI 情景简报」</div></div></div>
          </div>
        </div>
      </div>`;
    $('#sls').innerHTML = IDK.SCN_KEYS.map(s => `<div class="sl"><div class="top"><span>${s.name}</span><b id="sv-${s.k}">0</b></div><input type="range" id="sr-${s.k}" min="${s.min}" max="${s.max}" step="${s.step}" value="0"></div>`).join('');
    IDK.SCN_KEYS.forEach(s => $('#sr-' + s.k).oninput = () => { S.A[s.k] = +$('#sr-' + s.k).value * s.scale; schedule(); });
    $('#pre').innerHTML = `<button class="btn sm" data-p="base">基准</button>` + IDK.PRESETS.map(p => `<button class="btn sm" data-p="${p.id}" title="${p.desc}">${p.name}</button>`).join('');
    $$('#pre button').forEach(b => b.onclick = () => V.apply(b.dataset.p));
    $('#sReset').onclick = () => V.apply('base');
    $$('#atT button').forEach(b => b.onclick = () => { attM = b.dataset.k; render(); });
    $('#sBrief').onclick = brief;
    crC = APP.chart($('#crC')); atC = APP.chart($('#atC')); clC = APP.chart($('#clC'));
    syncSliders(); render();
  };
  V.show = function () { syncSliders(); render(); };
  V.apply = function (id) {
    const A = id === 'base' ? Object.assign({}, IDK.DEFAULT_A) : Object.assign({}, IDK.DEFAULT_A, IDK.PRESETS.filter(p => p.id === id)[0].A);
    S.A = A; if (!crC) return;   /* 页面尚未初始化（例如从问答页直接切情景）：只更新状态，init 时会同步滑块 */
    syncSliders(); render();
  };
  function schedule() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { syncLabels(); render(); }); }
  function syncSliders() { IDK.SCN_KEYS.forEach(s => { const el = $('#sr-' + s.k); if (el) el.value = Math.round((S.A[s.k] || 0) / s.scale); }); syncLabels(); }
  function syncLabels() {
    IDK.SCN_KEYS.forEach(s => { const el = $('#sr-' + s.k); if (!el) return; const v = +el.value, p = (v - s.min) / (s.max - s.min) * 100; el.style.setProperty('--p', p + '%');
      const b = $('#sv-' + s.k); b.textContent = (v > 0 ? '+' : '') + v + s.unit; b.className = v < 0 ? 'neg' : ''; });
    const cur = IDK.PRESETS.filter(p => APP.llm.sameA(p.A, S.A))[0], none = !IDK.describeA(S.A);
    $$('#pre button').forEach(b => b.classList.toggle('pri', b.dataset.p === (none ? 'base' : cur ? cur.id : '__')));
  }
  function render() {
    if (!crC) return;
    const sa = IDK.scenarioAttribution(B.fit, S.A), active = !!IDK.describeA(S.A);
    APP.addEv(IDK.evidence(B, active ? S.A : null));
    const bF = IDK.aggregate(sa.baseFc.rows), sF = IDK.aggregate(sa.scnFc.rows), fcats = bF.map(o => IDK.qLabel(o.t));
    const breachQ = sF.filter(o => o.CR < IDK.CAP_ALERT)[0], breach = sa.scn.cr < IDK.CAP_ALERT;
    // banner
    $('#sBan').innerHTML = !active ? `<div class="banner okb"><b>当前为基准情景</b>拖动左侧因子或点击一键情景，观察资本、CSM 与赔款如何联动。</div>`
      : breach ? `<div class="banner"><b>⚠ 击穿资本预警线</b>情景下资本代理比率 ${pc(sa.scn.cr, 2)}%，低于 ${pc(IDK.CAP_ALERT, 1)}% 预警线${breachQ ? '，首次出现在 ' + IDK.qLabel(breachQ.t) : ''}；建议启动资本补充评估。</div>`
      : `<div class="banner okb"><b>未击穿预警线</b>情景下资本代理比率 ${pc(sa.scn.cr, 2)}%，距预警线仍有 ${((sa.scn.cr - IDK.CAP_ALERT) * 100).toFixed(2)} 个百分点。</div>`;
    const card = (l, from, to, d, bad, cls) => `<div class="cmp ${cls || ''}"><div class="l">${l}</div><div class="row"><span class="from">${from}</span><span class="arr">→</span><span class="to" style="color:${bad ? C.red : '#fff'}">${to}</span></div><div class="dl" style="color:${bad ? C.red : C.green}">${d}</div></div>`;
    const dC = sa.scn.claims - sa.base.claims, dS = sa.scn.csm - sa.base.csm, dR = (sa.scn.cr - sa.base.cr) * 100;
    $('#sCmp').innerHTML = card('未来 4 季累计赔款', yi(sa.base.claims), yi(sa.scn.claims) + ' 亿', (dC >= 0 ? '▲ ' : '▼ ') + yi(Math.abs(dC)) + ' 亿 (' + sg(dC / sa.base.claims * 100) + '%)', dC > 0.005 * sa.base.claims) +
      card('期末 CSM', yi(sa.base.csm), yi(sa.scn.csm) + ' 亿', (dS >= 0 ? '▲ ' : '▼ ') + yi(Math.abs(dS)) + ' 亿 (' + sg(dS / sa.base.csm * 100) + '%)', dS < -0.005 * sa.base.csm) +
      card('期末资本代理比率', pc(sa.base.cr, 2) + '%', pc(sa.scn.cr, 2) + '%', (dR >= 0 ? '▲ ' : '▼ ') + Math.abs(dR).toFixed(2) + ' pp' + (breach ? ' · 低于预警线' : ''), breach, breach ? 'breach' : '');
    // 资本路径
    const ah = IDK.aggregate(B.all).slice(T - 5, T + 1), hcat = ah.map(o => IDK.qLabel(o.t)), cats = hcat.concat(fcats);
    const hv = ah.map(o => +(o.CR * 100).toFixed(3)), bv = hv.map((v, i) => i === hv.length - 1 ? v : null).concat(bF.map(o => +(o.CR * 100).toFixed(3))), sv = hv.map((v, i) => i === hv.length - 1 ? v : null).concat(sF.map(o => +(o.CR * 100).toFixed(3)));
    const all = hv.concat(bF.map(o => o.CR * 100), sF.map(o => o.CR * 100)), ymin = Math.min.apply(null, all.concat([IDK.CAP_ALERT * 100])) - 0.6, ymax = Math.max.apply(null, all) + 0.4;
    crC.setOption(APP.base({ legend: { top: 4, right: 10, textStyle: { color: '#a8b6da' }, icon: 'roundRect', itemWidth: 14, itemHeight: 4 }, grid: { left: 54, right: 24, top: 40, bottom: 28 },
      xAxis: { type: 'category', data: cats, boundaryGap: false, axisTick: { show: false }, axisLabel: { color: '#8a9bc4' }, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } } },
      yAxis: { type: 'value', min: +ymin.toFixed(1), max: +ymax.toFixed(1), axisLabel: { color: '#8a9bc4', formatter: v => v.toFixed(1) + '%' }, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } } },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' }, valueFormatter: v => v == null ? '' : v.toFixed(2) + '%' },
      series: [
        { name: '实际', type: 'line', data: hv.concat(fcats.map(() => null)), lineStyle: { width: 3, color: '#a8b6da' }, symbol: 'circle', symbolSize: 5, itemStyle: { color: '#a8b6da' },
          markArea: { silent: true, itemStyle: { color: 'rgba(251,75,107,.10)' }, data: [[{ yAxis: +ymin.toFixed(1) }, { yAxis: IDK.CAP_ALERT * 100 }]] },
          markLine: { silent: true, symbol: 'none', lineStyle: { color: C.red, type: 'dashed', width: 1.5 }, label: { formatter: '预警线 ' + pc(IDK.CAP_ALERT, 1) + '%', color: C.red, position: 'insideStartTop' }, data: [{ yAxis: IDK.CAP_ALERT * 100 }] } },
        { name: '基准', type: 'line', data: bv, lineStyle: { width: 3, type: 'dashed', color: C.cyan }, symbol: 'circle', symbolSize: 6, itemStyle: { color: C.cyan } },
        { name: '情景', type: 'line', data: sv, lineStyle: { width: 4, color: active ? (breach ? C.red : C.amber) : C.cyan, shadowColor: active ? (breach ? C.red : C.amber) : 'transparent', shadowBlur: 16 }, symbol: 'circle', symbolSize: 8, itemStyle: { color: active ? (breach ? C.red : C.amber) : C.cyan }, z: 5 }
      ] }), true);
    // 归因
    const parts = sa.parts, nameOf = p => p.name, val = p => attM === 'cr' ? p.cr * 100 : (p[attM] / 10000), unit = attM === 'cr' ? ' pp' : ' 亿', worse = v => attM === 'claims' ? v > 0 : v < 0;
    if (!parts.length) { atC.clear(); atC.setOption({ graphic: [{ type: 'text', left: 'center', top: 'middle', style: { text: '拖动左侧因子后\n这里显示每个因子的单独贡献', fill: '#6f7fa8', fontSize: 14, lineHeight: 24, textAlign: 'center' } }] }); }
    else atC.setOption(APP.base({ graphic: [], grid: { left: 96, right: 60, top: 16, bottom: 24 }, tooltip: { show: false },
      xAxis: { type: 'value', axisLabel: { color: '#8a9bc4' }, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } } },
      yAxis: { type: 'category', inverse: true, data: parts.length ? parts.map(nameOf) : ['（未设定冲击）'], axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#a8b6da', fontSize: 12.5 } },
      series: [{ type: 'bar', barWidth: 20, data: parts.map(p => { const v = val(p); return { value: +v.toFixed(3), itemStyle: { color: worse(v) ? new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: '#9f1239' }, { offset: 1, color: '#fb7185' }]) : new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: '#0f766e' }, { offset: 1, color: '#34d399' }]), borderRadius: 5 } }; }),
        label: { show: true, position: 'right', color: '#e8eeff', fontFamily: 'SF Mono,Menlo,monospace', formatter: p => (p.value >= 0 ? '+' : '') + p.value.toFixed(2) + unit }, animationDurationUpdate: 300 }] }), true);
    $$('#atT button').forEach(b => b.classList.toggle('on', b.dataset.k === attM));
    // 赔款对比
    clC.setOption(APP.base({ legend: { top: 4, right: 10, textStyle: { color: '#a8b6da' }, icon: 'roundRect', itemWidth: 12, itemHeight: 8 }, grid: { left: 54, right: 20, top: 40, bottom: 28 },
      xAxis: { type: 'category', data: fcats, axisTick: { show: false }, axisLabel: { color: '#a8b6da' }, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } } },
      yAxis: { type: 'value', axisLabel: { color: '#8a9bc4', formatter: v => (v / 10000).toFixed(0) }, name: '亿元', nameTextStyle: { color: '#6f7fa8' }, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } } },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' }, valueFormatter: v => (v / 10000).toFixed(2) + ' 亿元' },
      series: [{ name: '基准', type: 'bar', data: bF.map(o => o.claims), barWidth: 22, itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#22d3ee' }, { offset: 1, color: '#0e7490' }]), borderRadius: [5, 5, 0, 0] } },
        { name: '情景', type: 'bar', data: sF.map(o => o.claims), barWidth: 22, itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: active ? '#fb7185' : '#22d3ee' }, { offset: 1, color: active ? '#9f1239' : '#0e7490' }]), borderRadius: [5, 5, 0, 0] } }] }), true);
  }
  async function brief() {
    if (!IDK.describeA(S.A)) { APP.toast('请先设定至少一个冲击因子，或点击一键情景', 'warn'); return; }
    const my = ++briefTok, box = $('#sBr'); box.innerHTML = `<div class="muted">AI 正在基于证据包撰写情景简报 ……</div><div class="bar" style="margin-top:10px"><i style="width:60%;background:linear-gradient(90deg,var(--cyan),var(--violet));animation:shimmer 1.2s linear infinite;background-size:200% 100%"></i></div>`;
    const r = await APP.gen.narrative('cur'); if (my !== briefTok) return; S.scnBrief = r;
    box.innerHTML = `<div class="doc" style="padding:2px 4px;font-size:13.5px;line-height:1.85"><b style="font-size:14.5px">${esc(r.title || '')}</b>` + r.sections.map(s => `<h5>${esc(s.h)}</h5>${s.sents.map(APP.sentHTML).join(' ')}`).join('') + `</div><div class="meta">${APP.validBadge(r.valid)}</div>` + APP.metaChips(r);
    const ttl = '压力情景简报：' + IDK.describeA(S.A), ex = APP.review.items['S:1'];
    if (!ex) APP.review.add('S:1', { id: 'S-1', kind: 'scenario', status: 'pending', sev: '中', title: ttl, desc: '情景简报由 AI 基于证据包生成，所有语句通过引用校验，待精算负责人确认后纳入报告。' });
    else if (ex.title !== ttl) { ex.title = ttl; ex.status = 'pending'; ex.note = ''; APP.notify('review'); }   /* 换了情景重新生成：旧的接受结论作废，重新待复核 */
  }
})();
