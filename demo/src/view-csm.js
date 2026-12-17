/* CSM 变动桥 */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, B = APP.B, S = APP.S, C = APP.C, { $, $$, yi, pc, sg } = APP.util;
  const V = APP.views.csm = {}, T = IDK.NH - 1, NQ = IDK.NH + IDK.NF;
  let wf, tr, pd, src = 'cur', t = T, fp = 'ALL', fr = 'ALL';

  V.init = function () {
    $('#v-csm').innerHTML = `
      <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:14px">
        <div class="fchips" id="cF"><span class="lab">险种</span>${[['ALL', '全部']].concat(IDK.PRODUCTS.map(p => [p.id, p.name])).map(x => `<button data-p="${x[0]}">${x[1]}</button>`).join('')}<span class="lab" style="margin-left:12px">区域</span>${[['ALL', '全部']].concat(IDK.REGIONS.map(r => [r.id, r.name])).map(x => `<button data-r="${x[0]}">${x[1]}</button>`).join('')}</div>
        <span class="sp"></span>
        <div class="seg" id="cSrc"><button data-s="cur" title="缺失与错账已受控暂估">暂估后数据</button><button data-s="raw" title="系统原始取数，含错账">原始数据</button></div>
      </div>
      <div class="grid" style="grid-template-columns:1.55fr 1fr">
        <div class="glass glow"><div class="card-h"><h3 id="wfT">CSM 变动桥</h3><span class="tag">纵轴已截断以突出变动 · 单位：亿元</span><span class="sp"></span>
          <div style="display:flex;gap:8px;align-items:center"><span class="muted" style="font-size:12px">季度</span><input type="range" id="cSl" min="0" max="${NQ - 1}" value="${T}" style="width:150px"><b class="mono hl" id="cQ" style="min-width:60px"></b></div></div>
          <div id="wfC" style="height:360px"></div></div>
        <div class="glass"><div class="card-h"><h3>滚动对账</h3><span class="tag">期初 + 新业务 + 利息 ± 调整 − 释放 = 期末</span></div><div class="pad" id="cRec"></div></div>
      </div>
      <div class="grid mt" style="grid-template-columns:1.55fr 1fr">
        <div class="glass"><div class="card-h"><h3>CSM 构成趋势</h3><span class="tag">柱=本季变动来源 · 线=期末余额 · 虚线区为预测</span></div><div id="trC" style="height:290px"></div></div>
        <div class="glass"><div class="card-h"><h3>分险种期末 CSM</h3><span class="tag" id="pdS"></span></div><div id="pdC" style="height:290px"></div></div>
      </div>`;
    $$('#cF [data-p]').forEach(b => b.onclick = () => { fp = b.dataset.p; V.render(); });
    $$('#cF [data-r]').forEach(b => b.onclick = () => { fr = b.dataset.r; V.render(); });
    $$('#cSrc button').forEach(b => b.onclick = () => { src = b.dataset.s; V.render(); });
    $('#cSl').oninput = e => { t = +e.target.value; V.render(); };
    wf = APP.chart($('#wfC')); tr = APP.chart($('#trC')); pd = APP.chart($('#pdC'));
  };
  V.show = function () { V.render(); };
  V.setQuarter = q => { t = q; };

  const rowsSrc = () => src === 'raw' ? B.raw.concat(B.fc.rows) : B.all;
  V.render = function () {
    $$('#cF [data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === fp)); $$('#cF [data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === fr));
    $$('#cSrc button').forEach(b => b.classList.toggle('on', b.dataset.s === src)); $('#cSl').value = t; $('#cQ').textContent = IDK.qLabel(t) + (t > T ? ' 预测' : '');
    const ag = IDK.aggregate(rowsSrc(), { p: fp, r: fr }), o = ag[t], nm = (fp === 'ALL' ? '全公司' : IDK.pName(fp)) + (fr === 'ALL' ? '' : '·' + IDK.rName(fr));
    $('#wfT').textContent = nm + ' · ' + IDK.qLabel(t) + ' CSM 变动桥';
    const roll = o.csmO + o.csmNew + o.csmAcc + o.csmAdj - o.csmRel, diff = o.csmC - roll, bad = Math.abs(diff) > 0.0005 * Math.abs(o.csmC);
    const a = v => +(v / 10000).toFixed(3);
    const cum1 = o.csmO + o.csmNew, cum2 = cum1 + o.csmAcc, cum3 = cum2 + o.csmAdj;
    const lv = [o.csmO, cum1, cum2, cum3, roll, o.csmC], mn = Math.min.apply(null, lv), mx = Math.max.apply(null, lv), pad = Math.max((mx - mn) * 0.6, mx * 0.004);
    const axMin = Math.floor((mn - pad) / 1000) * 1000 / 10000;
    const cats = ['期初 CSM', '新业务', '利息累积', '经验调整', '释放', '滚动期末', '报表期末'];
    const base = [null, a(o.csmO), a(cum1), a(o.csmAdj >= 0 ? cum2 : cum3), a(cum3 - o.csmRel), null, null];
    const up = [null, a(o.csmNew), a(o.csmAcc), o.csmAdj >= 0 ? a(o.csmAdj) : null, null, null, null];
    const dn = [null, null, null, o.csmAdj < 0 ? a(-o.csmAdj) : null, a(o.csmRel), null, null];
    const tot = [a(o.csmO), null, null, null, null, a(roll), null];
    const rep = [null, null, null, null, null, null, a(o.csmC)];
    const lab = (txt) => ({ show: true, position: 'top', color: '#e8eeff', fontSize: 12, fontFamily: 'SF Mono,Menlo,monospace', formatter: p => p.value == null ? '' : txt(p) });
    wf.setOption(APP.base({
      grid: { left: 58, right: 20, top: 30, bottom: 30 },
      xAxis: { type: 'category', data: cats, axisTick: { show: false }, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } }, axisLabel: { color: '#a8b6da', fontSize: 12 } },
      yAxis: { type: 'value', min: axMin, scale: true, axisLabel: { color: '#8a9bc4', formatter: v => v.toFixed(1) }, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } } },
      tooltip: { trigger: 'item', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' }, formatter: p => p.seriesName === '底' ? '' : `${p.name}<br><b>${p.seriesName === '下降' ? '−' : ''}${p.value.toFixed(2)} 亿元</b>` },
      series: [
        { name: '底', type: 'bar', stack: 'w', data: base, itemStyle: { color: 'transparent' }, silent: true },
        { name: '增加', type: 'bar', stack: 'w', data: up, barWidth: '46%', itemStyle: { borderRadius: [6, 6, 0, 0], color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#34d399' }, { offset: 1, color: '#0f766e' }]) }, label: lab(p => '+' + p.value.toFixed(2)) },
        { name: '下降', type: 'bar', stack: 'w', data: dn, barWidth: '46%', itemStyle: { borderRadius: [6, 6, 0, 0], color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#fb7185' }, { offset: 1, color: '#9f1239' }]) }, label: lab(p => '−' + p.value.toFixed(2)) },
        { name: '合计', type: 'bar', stack: 'w', data: tot, barWidth: '46%', itemStyle: { borderRadius: [6, 6, 0, 0], color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#60a5fa' }, { offset: 1, color: '#4338ca' }]) }, label: lab(p => p.value.toFixed(2)) },
        { name: '报表', type: 'bar', stack: 'w', data: rep, barWidth: '46%', itemStyle: { borderRadius: [6, 6, 0, 0], color: bad ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#fbbf24' }, { offset: 1, color: '#b45309' }]) : new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#a78bfa' }, { offset: 1, color: '#5b21b6' }]), shadowColor: bad ? C.amber : 'transparent', shadowBlur: bad ? 18 : 0 }, label: lab(p => p.value.toFixed(2)) }
      ]
    }), true);
    // 对账卡
    const rows = [['期初 CSM', o.csmO, ''], ['+ 新业务', o.csmNew, 'g'], ['+ 利息累积', o.csmAcc, 'g'], ['± 经验调整', o.csmAdj, o.csmAdj >= 0 ? 'g' : 'r'], ['− 释放', -o.csmRel, 'r'], ['= 滚动期末', roll, 'b'], ['报表期末', o.csmC, 'b']];
    const anom = B.val.anomalies.filter(x => x.rule === 'R3' && (fp === 'ALL' || x.p === fp) && (fr === 'ALL' || x.r === fr) && x.t === t)[0];
    const cover = o.csmNew / o.csmRel, relRate = o.csmRel / (o.csmO + o.csmNew + o.csmAcc + o.csmAdj);
    $('#cRec').innerHTML = `<table class="t"><tbody>${rows.map(r => `<tr style="cursor:default"><td>${r[0]}</td><td class="num" style="color:${r[2] === 'g' ? C.green : r[2] === 'r' ? C.red : '#e8eeff'}">${(r[1] >= 0 && (r[2] === 'g') ? '+' : '') + yi(r[1])}</td></tr>`).join('')}</tbody></table>
      <div class="banner ${bad ? '' : 'okb'}" style="margin-top:14px">${bad ? `<b>✕ 对账不平</b>报表期末与滚动结果相差 ${yi(diff)} 亿元（${(diff / o.csmC * 100).toFixed(2)}%）` : '<b>✓ 对账通过</b>报表期末与滚动结果一致，差异在容差 0.05% 内'}</div>
      ${bad && anom ? `<div style="margin-top:10px"><button class="btn sm" id="goQ">在质检台查看 ${anom.id} →</button></div>` : bad ? `<div class="muted" style="font-size:12px;margin-top:8px">差异来自该季度存在原始数据错账；切换到「暂估后数据」可见受控修复后的结果。</div>` : ''}
      <div class="kv" style="margin-top:16px"><span>新业务 / 释放</span><span class="mono" style="color:${cover < 1 ? C.amber : C.green}">${(cover * 100).toFixed(0)}%</span><span>释放率（本季）</span><span class="mono">${(relRate * 100).toFixed(2)}%</span><span>环比变动</span><span class="mono">${t > 0 ? sg((o.csmC / ag[t - 1].csmC - 1) * 100, 2) + '%' : '—'}</span></div>`;
    const g = $('#goQ'); if (g) g.onclick = () => { APP.go('quality'); setTimeout(() => APP.views.quality.focus(anom.id), 60); };
    // 趋势
    const cats2 = ag.map(x => IDK.qLabel(x.t));
    tr.setOption(APP.base({ legend: { top: 4, textStyle: { color: '#a8b6da' }, icon: 'roundRect', itemWidth: 12, itemHeight: 8 }, grid: { left: 54, right: 56, top: 40, bottom: 28 },
      xAxis: { type: 'category', data: cats2, axisTick: { show: false }, axisLabel: { color: '#8a9bc4', fontSize: 10 }, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } } },
      yAxis: [{ type: 'value', name: '变动', nameTextStyle: { color: '#6f7fa8' }, axisLabel: { color: '#8a9bc4', formatter: v => v / 10000 }, splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } } }, { type: 'value', name: '余额', scale: true, nameTextStyle: { color: '#6f7fa8' }, axisLabel: { color: '#8a9bc4', formatter: v => v / 10000 }, splitLine: { show: false } }],
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' }, valueFormatter: v => v == null ? '' : (v / 10000).toFixed(2) + ' 亿元' },
      series: [
        { name: '新业务', type: 'bar', stack: 'p', data: ag.map(x => x.csmNew), itemStyle: { color: C.green, opacity: .9 } },
        { name: '利息累积', type: 'bar', stack: 'p', data: ag.map(x => x.csmAcc), itemStyle: { color: C.cyan, opacity: .9 } },
        { name: '经验调整', type: 'bar', stack: 'p', data: ag.map(x => x.csmAdj), itemStyle: { color: C.amber, opacity: .9 } },
        { name: '释放', type: 'bar', stack: 'n', data: ag.map(x => -x.csmRel), itemStyle: { color: C.red, opacity: .85 } },
        { name: '期末 CSM', type: 'line', yAxisIndex: 1, data: ag.map(x => x.csmC), smooth: .2, symbol: 'circle', symbolSize: 5, lineStyle: { color: C.violet, width: 3, shadowColor: C.violet, shadowBlur: 12 }, itemStyle: { color: C.violet },
          markLine: { silent: true, symbol: 'none', lineStyle: { color: '#fff', type: 'dashed', opacity: .5 }, label: { formatter: IDK.qLabel(t), color: '#fff' }, data: [{ xAxis: IDK.qLabel(t) }] },
          markArea: { silent: true, itemStyle: { color: 'rgba(139,92,246,.07)' }, data: [[{ xAxis: IDK.qLabel(T) }, { xAxis: IDK.qLabel(NQ - 1) }]] } }
      ] }), true);
    // 分险种
    $('#pdS').textContent = IDK.qLabel(t) + ' · ' + (fr === 'ALL' ? '全区域' : IDK.rName(fr));
    const pv = IDK.PRODUCTS.map(p => { const x = IDK.aggregate(rowsSrc(), { p: p.id, r: fr })[t]; return { n: p.name, v: x.csmC, id: p.id }; });
    pd.setOption(APP.base({ grid: { left: 70, right: 70, top: 14, bottom: 20 }, tooltip: { show: false },
      xAxis: { type: 'value', axisLabel: { show: false }, splitLine: { show: false } }, yAxis: { type: 'category', data: pv.map(x => x.n).reverse(), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#a8b6da', fontSize: 13 } },
      series: [{ type: 'bar', data: pv.map(x => ({ value: x.v, itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: (fp === 'ALL' || fp === x.id) ? '#4338ca' : '#1f2a4d' }, { offset: 1, color: (fp === 'ALL' || fp === x.id) ? '#22d3ee' : '#2b3a6b' }]), borderRadius: 6 } })).reverse(), barWidth: 22, label: { show: true, position: 'right', color: '#e8eeff', fontFamily: 'SF Mono,Menlo,monospace', formatter: p => yi(p.value) + ' 亿' }, showBackground: true, backgroundStyle: { color: 'rgba(120,150,230,.08)', borderRadius: 6 } }] }), true);
    pd.off('click'); pd.on('click', p => { const x = pv[pv.length - 1 - p.dataIndex]; fp = fp === x.id ? 'ALL' : x.id; V.render(); });
  };
})();
