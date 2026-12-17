/* 经营驾驶舱 */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, B = APP.B, S = APP.S, C = APP.C, { $, $$, yi, pc, sg } = APP.util;
  const V = APP.views.cockpit = {}, T = IDK.NH - 1, NQ = IDK.NH + IDK.NF;
  const M = APP.METRICS = {
    prem: { name: '保费收入', get: o => o.prem, f: v => yi(v), u: '亿元', good: 1, col: C.cyan },
    claims: { name: '赔款支出', get: o => o.claims, f: v => yi(v), u: '亿元', good: -1, col: C.amber },
    LR: { name: '赔付率', get: o => o.LR, f: v => pc(v), u: '%', pp: 1, good: -1, col: C.pink },
    R: { name: '准备金', get: o => o.R, f: v => yi(v), u: '亿元', good: 0, col: C.blue },
    csmC: { name: 'CSM', get: o => o.csmC, f: v => yi(v), u: '亿元', good: 1, col: C.violet },
    CR: { name: '资本代理比率', get: o => o.CR, f: v => pc(v, 2), u: '%', pp: 1, good: 1, col: C.green }
  };
  const KPIS = ['prem', 'LR', 'R', 'csmC', 'CR'];
  let main, heat, prodChart, sparks = {}, hMetric = 'LR', hT = T, playTimer = null;

  V.init = function () {
    const el = $('#v-cockpit');
    el.innerHTML = `
      <div class="fchips" style="margin-bottom:14px" id="ckF"></div>
      <div class="grid g5" id="ckKpi"></div>
      <div class="grid mt" style="grid-template-columns:2fr 1fr">
        <div class="glass glow"><div class="card-h"><h3 id="mainT">趋势与预测</h3><span class="tag" id="mainS"></span><span class="sp"></span><div class="tabs" id="ckTabs"></div></div><div id="mainC" style="height:340px"></div></div>
        <div class="glass"><div class="card-h"><h3 style="white-space:nowrap">区隔热力图</h3><span class="sp"></span><div class="tabs" id="hTabs"></div></div>
          <div style="padding:0 18px"><div id="heatC" style="height:268px"></div>
          <div style="display:flex;gap:10px;align-items:center;padding:2px 0 14px"><button class="btn sm" id="hPlay">▶</button><input type="range" id="hSl" min="0" max="${NQ - 1}" value="${T}" style="flex:1"><b class="mono hl" id="hQ" style="min-width:64px;text-align:right"></b></div></div></div>
      </div>
      <div class="grid mt" style="grid-template-columns:1.25fr 1fr">
        <div class="glass"><div class="card-h"><h3>分险种赔付率</h3><span class="tag" id="prodS"></span></div><div id="prodC" style="height:290px"></div></div>
        <div class="glass"><div class="card-h"><h3>AI 洞察</h3><span class="tag">来自证据包，点击可追问</span></div><div class="pad" style="display:flex;flex-direction:column;gap:10px" id="insights"></div></div>
      </div>`;
    // 过滤 chips
    $('#ckF').innerHTML = `<span class="lab">险种</span>${[['ALL', '全部']].concat(IDK.PRODUCTS.map(p => [p.id, p.name])).map(x => `<button data-p="${x[0]}">${x[1]}</button>`).join('')}<span class="lab" style="margin-left:14px">区域</span>${[['ALL', '全部']].concat(IDK.REGIONS.map(r => [r.id, r.name])).map(x => `<button data-r="${x[0]}">${x[1]}</button>`).join('')}`;
    $$('#ckF [data-p]').forEach(b => b.onclick = () => { S.p = b.dataset.p; V.render(); });
    $$('#ckF [data-r]').forEach(b => b.onclick = () => { S.r = b.dataset.r; V.render(); });
    $('#ckTabs').innerHTML = Object.keys(M).map(k => `<button data-k="${k}">${M[k].name}</button>`).join('');
    $$('#ckTabs button').forEach(b => b.onclick = () => { S.metric = b.dataset.k; V.render(); });
    $('#hTabs').innerHTML = [['LR', '赔付率'], ['prem', '保费'], ['csm', 'CSM'], ['CR', '资本']].map(x => `<button data-k="${x[0]}">${x[1]}</button>`).join('');
    $$('#hTabs button').forEach(b => b.onclick = () => { hMetric = b.dataset.k; drawHeat(); });
    $('#hSl').oninput = e => { hT = +e.target.value; drawHeat(); };
    $('#hPlay').onclick = () => {
      if (playTimer) { clearInterval(playTimer); playTimer = null; $('#hPlay').textContent = '▶'; return; }
      $('#hPlay').textContent = '❚❚'; if (hT >= NQ - 1) hT = 0;
      playTimer = setInterval(() => { hT++; $('#hSl').value = hT; drawHeat(); if (hT >= NQ - 1) { clearInterval(playTimer); playTimer = null; $('#hPlay').textContent = '▶'; } }, 480);
    };
    main = APP.chart($('#mainC')); heat = APP.chart($('#heatC')); prodChart = APP.chart($('#prodC'));
    heat.on('click', p => { const r = IDK.REGIONS[p.value[0]].id, pr = IDK.PRODUCTS[p.value[1]].id; if (S.p === pr && S.r === r) { S.p = 'ALL'; S.r = 'ALL'; } else { S.p = pr; S.r = r; } V.render(); });
    KPIS.forEach(k => { }); V._firstKpi = true; renderInsights();
    APP.on(w => { if (w === 'scenario' || w === 'review') { } });
  };
  V.show = function () { V.render(); };

  function statsFor(k, ag) {
    const m = M[k], cur = m.get(ag[T]), prev = m.get(ag[T - 4]);
    const dv = m.pp ? (cur - prev) * 100 : (cur / prev - 1) * 100;
    return { cur, prev, dv, txt: m.pp ? sg(dv, 2) + ' pp' : sg(dv, 1) + '%' };
  }
  V.render = function () {
    $$('#ckF [data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === S.p));
    $$('#ckF [data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === S.r));
    $$('#ckTabs button').forEach(b => b.classList.toggle('on', b.dataset.k === S.metric));
    $$('#hTabs button').forEach(b => b.classList.toggle('on', b.dataset.k === hMetric));
    const ag = APP.agg();
    // KPI
    const box = $('#ckKpi'); if (!box.children.length) box.innerHTML = KPIS.map(k => `<div class="glass kpi fu" data-k="${k}" style="animation-delay:${KPIS.indexOf(k) * 70}ms"><div class="l">${M[k].name}<span class="muted" style="font-size:11px">${IDK.qLabel(T)}</span></div><div class="v"><span class="vv">0</span><small>${M[k].u}</small></div><div class="d"></div><div class="sp-c"></div></div>`).join('');
    KPIS.forEach(k => {
      const card = $('.kpi[data-k="' + k + '"]'), st = statsFor(k, ag), m = M[k];
      card.classList.toggle('on', S.metric === k || (S.metric === 'claims' && k === 'LR' && false));
      const vv = $('.vv', card), tgt = m.pp ? +(m.get(ag[T]) * 100).toFixed(k === 'CR' ? 2 : 1) : +(m.get(ag[T]) / 10000).toFixed(2);
      APP.countUp(vv, tgt, { dur: 700, dec: m.pp ? (k === 'CR' ? 2 : 1) : 2, comma: false, from: +vv.textContent || 0 });
      const cls = m.good === 0 ? 'nt' : ((st.dv >= 0) === (m.good > 0) ? 'gd' : 'bd');
      $('.d', card).innerHTML = `<span class="${cls}">${st.dv >= 0 ? '▲' : '▼'} ${st.txt}</span><span class="muted">同比</span>`;
      card.onclick = () => { S.metric = k; V.render(); };
      const vals = ag.map(m.get).map(v => m.pp ? v * 100 : v / 10000);
      const opt = { grid: { left: 8, right: 8, top: 6, bottom: 2 }, xAxis: { type: 'category', show: false, data: ag.map(o => o.t) }, yAxis: { type: 'value', show: false, scale: true }, tooltip: { show: false },
        series: [{ type: 'line', smooth: true, symbol: 'none', data: vals.map((v, i) => i <= T ? v : null), lineStyle: { color: m.col, width: 2 }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: m.col + '66' }, { offset: 1, color: m.col + '00' }]) } },
          { type: 'line', smooth: true, symbol: 'none', data: vals.map((v, i) => i >= T ? v : null), lineStyle: { color: m.col, width: 2, type: 'dashed', opacity: .8 } }] };
      if (!sparks[k]) sparks[k] = APP.chart($('.sp-c', card), opt); else sparks[k].setOption(opt, true);
    });
    drawMain(ag); drawHeat(); drawProd();
  };

  function drawMain(ag) {
    const m = M[S.metric], k = S.metric, cats = ag.map(o => IDK.qLabel(o.t)), vals = ag.map(m.get).map(v => m.pp ? +(v * 100).toFixed(3) : +(v / 10000).toFixed(3));
    const hist = vals.map((v, i) => i <= T ? v : null), fc = vals.map((v, i) => i >= T ? v : null);
    $('#mainT').textContent = APP.segName() + ' · ' + m.name; $('#mainS').textContent = '实线=实际 · 虚线=基准预测' + (k === 'claims' || k === 'LR' ? ' · 带=约 90% 区间' : '');
    const sf = o => (k === 'claims' ? o.sdClaims : k === 'LR' ? o.sdClaims / o.prem : 0) * 1.645, scl = k === 'claims' ? 1 / 10000 : 100;
    const lo = ag.map((o, i) => i < T ? null : (m.pp ? vals[i] - sf(o) * scl : vals[i] - sf(o) * scl)), wd = ag.map((o, i) => i < T ? null : 2 * sf(o) * scl);
    const am = { claims: ['claims'], LR: ['claims'], prem: ['premGL'], csmC: ['csmC'] }[k] || [];
    const marks = []; B.val.anomalies.forEach(a => { if (am.indexOf(a.field) < 0 && !(k === 'prem' && a.field === 'premGL')) return; if (S.p !== 'ALL' && a.p !== S.p) return; if (S.r !== 'ALL' && a.r !== S.r) return; if (a.field === 'NB') return; marks.push({ coord: [IDK.qLabel(a.t), vals[a.t]], name: a.id }); });
    const series = [
      { name: '实际', type: 'line', smooth: .25, symbol: 'circle', symbolSize: 6, data: hist, lineStyle: { width: 3, color: m.col, shadowColor: m.col, shadowBlur: 14 }, itemStyle: { color: m.col, borderColor: '#0a1124', borderWidth: 2 },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: m.col + '55' }, { offset: 1, color: m.col + '00' }]) },
        markPoint: marks.length ? { symbol: 'diamond', symbolSize: 14, itemStyle: { color: C.red, shadowColor: C.red, shadowBlur: 14 }, label: { show: false }, data: marks, tooltip: { formatter: p => '质检异常 ' + p.name + '（点击进入质检台）' } } : undefined },
      { name: '预测', type: 'line', smooth: .25, symbol: 'circle', symbolSize: 6, data: fc, lineStyle: { width: 3, type: 'dashed', color: m.col }, itemStyle: { color: '#0a1124', borderColor: m.col, borderWidth: 2 },
        markArea: { silent: true, itemStyle: { color: 'rgba(139,92,246,.07)' }, label: { color: '#9a7bf0', position: 'insideTopRight', fontSize: 11 }, data: [[{ xAxis: IDK.qLabel(T), name: '预测区间' }, { xAxis: IDK.qLabel(NQ - 1) }]] },
        markLine: k === 'CR' ? { silent: true, symbol: 'none', lineStyle: { color: C.red, type: 'dashed' }, label: { formatter: '预警线 ' + pc(IDK.CAP_ALERT, 1) + '%', color: C.red, position: 'insideEndTop' }, data: [{ yAxis: IDK.CAP_ALERT * 100 }] } : undefined }
    ];
    if (k === 'claims' || k === 'LR') {
      series.push({ name: 'lo', type: 'line', data: lo, stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false }, silent: true });
      series.push({ name: '区间', type: 'line', data: wd, stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: m.col + '2a' }, silent: true, tooltip: { show: false } });
    }
    main.setOption(APP.base({
      xAxis: { type: 'category', data: cats, boundaryGap: false, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } }, axisTick: { show: false }, axisLabel: { color: '#8a9bc4', fontSize: 11 } },
      yAxis: { type: 'value', scale: true, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } }, axisLabel: { color: '#8a9bc4', fontSize: 11, formatter: v => v + (m.pp ? '%' : '') }, name: m.pp ? '' : '亿元', nameTextStyle: { color: '#6f7fa8', align: 'right' } },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' }, axisPointer: { type: 'line', lineStyle: { color: 'rgba(34,211,238,.5)' } },
        formatter: ps => { const p = ps.filter(x => x.value != null && (x.seriesName === '实际' || x.seriesName === '预测'))[0]; if (!p) return ''; const i = p.dataIndex; return `<b>${cats[i]}</b> ${i > T ? '<span style="color:#b69cff">· 预测</span>' : ''}<br>${m.name}：<b style="color:${m.col}">${vals[i].toFixed(m.pp ? 2 : 2)}${m.pp ? '%' : ' 亿元'}</b>${(k === 'claims' || k === 'LR') && i >= T && wd[i] ? `<br><span style="color:#8a9bc4">90% 区间 ${(lo[i]).toFixed(2)} ~ ${(lo[i] + wd[i]).toFixed(2)}</span>` : ''}`; } },
      series
    }), true);
    main.off('click'); main.on('click', p => { if (p.componentType === 'markPoint') APP.go('quality'); });
  }

  function drawHeat() {
    const metric = hMetric, rows = B.all, data = IDK.heat(rows, hT, metric === 'csm' ? 'csm' : metric);
    const vs = data.map(d => d[2]).filter(v => v != null), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
    $('#hQ').textContent = IDK.qLabel(hT) + (hT > T ? ' F' : ''); $('#hSl').value = hT;
    const fmt = v => metric === 'LR' ? pc(v) + '%' : metric === 'CR' ? pc(v, 1) + '%' : yi(v);
    heat.setOption(APP.base({
      grid: { left: 70, right: 12, top: 8, bottom: 38 }, tooltip: { backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' }, formatter: p => `${IDK.PRODUCTS[p.value[1]].name} · ${IDK.REGIONS[p.value[0]].name}<br><b>${fmt(p.value[2])}${metric === 'prem' || metric === 'csm' ? ' 亿元' : ''}</b>` },
      xAxis: { type: 'category', data: IDK.REGIONS.map(r => r.name), splitArea: { show: false }, axisLine: { show: false }, axisLabel: { color: '#a8b6da' } },
      yAxis: { type: 'category', data: IDK.PRODUCTS.map(p => p.name), axisLine: { show: false }, axisLabel: { color: '#a8b6da' }, splitLine: { show: false } },
      visualMap: { min: mn, max: mx, calculable: false, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 120, textStyle: { color: '#6f7fa8' }, text: ['高', '低'], inRange: { color: ['#0f2a5c', '#2563eb', '#22d3ee', '#a78bfa', '#ec4899'] }, formatter: v => fmt(v) },
      series: [{ type: 'heatmap', data: data.map(d => ({ value: d, itemStyle: (S.p === IDK.PRODUCTS[d[1]].id || S.p === 'ALL') && (S.r === IDK.REGIONS[d[0]].id || S.r === 'ALL') && !(S.p === 'ALL' && S.r === 'ALL') ? { borderColor: '#fff', borderWidth: 2.5 } : { borderColor: 'rgba(5,9,18,.9)', borderWidth: 3 } })), label: { show: true, color: '#fff', fontSize: 12, fontWeight: 600, formatter: p => p.value[2] == null ? '' : fmt(p.value[2]) }, emphasis: { itemStyle: { shadowBlur: 18, shadowColor: 'rgba(34,211,238,.7)' } }, animationDurationUpdate: 350 }]
    }), true);
  }

  function drawProd() {
    const cats = Array.from({ length: NQ }, (_, i) => IDK.qLabel(i)), cols = [C.cyan, C.violet, C.amber, C.pink];
    $('#prodS').textContent = (S.r === 'ALL' ? '全区域' : IDK.rName(S.r)) + ' · 虚线为预测';
    const series = [];
    IDK.PRODUCTS.forEach((p, i) => {
      const ag = IDK.aggregate(B.all, { p: p.id, r: S.r }), v = ag.map(o => +(o.LR * 100).toFixed(2));
      series.push({ name: p.name, type: 'line', smooth: .2, symbol: 'none', data: v.map((x, k) => k <= T ? x : null), lineStyle: { width: S.p === p.id ? 4 : 2.2, color: cols[i] }, emphasis: { focus: 'series' }, opacity: 1 });
      series.push({ name: p.name + '预测', type: 'line', smooth: .2, symbol: 'none', data: v.map((x, k) => k >= T ? x : null), lineStyle: { width: 2, type: 'dashed', color: cols[i] }, tooltip: { show: false } });
    });
    prodChart.setOption(APP.base({ legend: { data: IDK.PRODUCTS.map(p => p.name), top: 4, textStyle: { color: '#a8b6da' }, icon: 'roundRect', itemWidth: 14, itemHeight: 4 }, grid: { left: 50, right: 20, top: 40, bottom: 28 },
      xAxis: { type: 'category', data: cats, boundaryGap: false, axisLabel: { color: '#8a9bc4', fontSize: 10 }, axisTick: { show: false }, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } } },
      yAxis: { type: 'value', scale: true, axisLabel: { color: '#8a9bc4', formatter: v => v + '%' }, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } } },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' }, valueFormatter: v => v == null ? '' : v + '%' }, series }), true);
  }

  function renderInsights() {
    const ev = IDK.evidence(B); APP.addEv(ev);
    const ag = IDK.aggregate(B.all), c = ag[T], y = ag[T - 4], st = B.val.anomalies, hi = st.filter(a => a.severity === '高').length;
    const dr = IDK.claimsDrivers(B.fit, B.all, B.fc, T), top = dr.scale >= dr.mort ? '业务规模' : '死亡率变化';
    const pkq = ag.slice(0, IDK.NH).reduce((a, o) => o.LR > a.LR ? o : a);
    const list = [
      { ic: '▲', col: C.amber, h: `赔付率同比抬头 ${((c.LR - y.LR) * 100).toFixed(1)} 个百分点`, p: `${top}是最大贡献项，趋势与严重度贡献很小；历史峰值出现在 ${IDK.qLabel(pkq.t)}（${pc(pkq.LR)}%）。`, e: ['E2', 'E4'], q: '为什么 2026Q3 的赔付率比去年同期高？' },
      { ic: '◉', col: C.red, h: `资本缓冲仅剩 ${((c.CR - IDK.CAP_ALERT) * 100).toFixed(2)} 个百分点`, p: `资本代理比率自 ${IDK.qLabel(0)} 起累计下降 ${((ag[0].CR - c.CR) * 100).toFixed(2)} 个百分点，距预警线很近。`, e: ['E7'], q: '资本距离预警线还有多远？' },
      { ic: '◐', col: C.violet, h: c.csmNew < c.csmRel ? 'CSM 新业务贡献低于释放' : 'CSM 新业务贡献覆盖释放', p: `本季新业务 ${yi(c.csmNew)} 亿元，释放 ${yi(c.csmRel)} 亿元，CSM 余额环比 ${sg((c.csmC / ag[T - 1].csmC - 1) * 100, 2)}%。`, e: ['E6'], q: 'CSM 目前健康吗？新业务够不够？' },
      { ic: '✦', col: C.cyan, h: `${st.length} 项数据异常等待复核`, p: `其中高严重度 ${hi} 项（含赔付离群与 CSM 对账不平），均已受控暂估并打标。`, e: ['E9'], go: 'quality' }
    ];
    $('#insights').innerHTML = list.map((x, i) => `<div class="insight" style="animation:fadeUp .5s ${i * 90}ms both"><div class="ic" style="background:${x.col}22;color:${x.col};border:1px solid ${x.col}66">${x.ic}</div><div style="flex:1"><h4>${x.h}</h4><p>${x.p}${APP.cites(x.e)}</p><div class="ask"><button class="btn sm" data-i="${i}">${x.go ? '去质检台处理 →' : '问问 AI →'}</button></div></div></div>`).join('');
    $$('#insights button').forEach(b => b.onclick = () => { const x = list[+b.dataset.i]; if (x.go) APP.go(x.go); else APP.askAI(x.q); });
  }
})();
