/* AI 评论与问答 */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, B = APP.B, S = APP.S, C = APP.C, { $, $$, yi, pc, esc } = APP.util;
  const V = APP.views.ai = {}, T = IDK.NH - 1, CACHE = window.LLM_CACHE || { qa: {} };
  let qSeq = 0, which = 'base', cur = null, evChart, miniOK = false, genTok = 0, busy = false, labRefs = ['E2'], labFixed = '';
  const TABS = [['base', '基准季报'], ['mild', '温和冲击'], ['mid', '中度压力'], ['severe', '极端情景']];
  const EVM = { E1: ['prem', T], E2: ['LR', T], E3: ['LR', 12], E4: ['claims', T], E5: ['R', T], E6: ['csmC', T], E7: ['CR', T], E12: ['LR', T], E13: ['prem', T] };

  V.init = function () {
    $('#v-ai').innerHTML = `
      <div class="grid" style="grid-template-columns:1.4fr 1fr;align-items:start">
        <div class="glass glow"><div class="card-h"><h3>管理层评论</h3><span class="tag">逐句可溯源</span><span class="sp"></span><div class="tabs" id="aiTabs">${TABS.map(t => `<button data-k="${t[0]}">${t[1]}</button>`).join('')}</div><button class="btn sm" id="aiRegen">↻ 重新生成</button></div>
          <div class="doc" id="aiDoc"></div><div style="padding:0 26px 18px" id="aiMeta"></div></div>
        <div class="glass"><div class="card-h"><h3>证据面板</h3><span class="tag">AI 只能引用这里的事实</span></div>
          <div class="pad"><div id="evMini" style="height:150px;display:none"></div><div id="evList" style="display:flex;flex-direction:column;gap:8px;max-height:430px;overflow:auto"></div></div></div>
      </div>
      <div class="glass mt"><div class="card-h"><h3>对话式问数</h3><span class="tag">意图路由 → 工具取证 → 生成 → 引用校验</span></div>
        <div class="pad"><div class="qchips" id="qChips"></div>
          <div class="chat" id="chat" style="margin-top:14px;max-height:520px;overflow:auto"></div>
          <div class="ask-row"><input id="qIn" placeholder="向报告提问，例如：赔付率为什么上升？" autocomplete="off"><button class="btn pri" id="qGo">发送</button></div></div></div>
      <div class="glass mt"><div class="card-h"><h3>校验器实验室</h3><span class="tag">亲手“制造幻觉”，看系统怎么拦</span></div>
        <div class="pad"><div class="grid" style="grid-template-columns:1.2fr 1fr;gap:20px">
          <div><div class="muted" style="font-size:12.5px;margin-bottom:6px">模拟模型写出的一句话（可直接编辑）</div><textarea class="lab" id="labT"></textarea>
            <div class="muted" style="font-size:12.5px;margin:10px 0 6px">声称依据的证据（点击切换）</div><div class="fchips" id="labE"></div>
            <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm warn" id="labH">模拟幻觉：篡改一个数字</button><button class="btn sm warn" id="labN">模拟偷懒：不写引用</button><button class="btn sm" id="labR">还原</button></div></div>
          <div id="labRes"></div></div></div></div>`;
    $$('#aiTabs button').forEach(b => b.onclick = () => { which = b.dataset.k; V.gen(); });
    $('#aiRegen').onclick = () => V.gen(true);
    $('#qChips').innerHTML = Object.keys(CACHE.qa).sort().map(k => `<button data-k="${k}">${esc(CACHE.qa[k].q)}${CACHE.qa[k].scn ? ' <i class="qtag">自动切情景</i>' : ''}</button>`).join('') + `<button data-off="1" style="border-color:rgba(251,191,36,.5);color:var(--amber)">明年股市会涨吗？（拒答演示）</button>`;
    $$('#qChips button').forEach(b => b.onclick = () => V.ask(b.dataset.off ? '明年股市会涨吗？' : CACHE.qa[b.dataset.k].q));
    $('#qGo').onclick = () => { const q = $('#qIn').value.trim(); if (q) { $('#qIn').value = ''; V.ask(q); } };
    $('#qIn').onkeydown = e => { if (e.key === 'Enter') $('#qGo').click(); };
    evChart = APP.chart($('#evMini'));
    initLab();
    document.addEventListener('cite-click', e => { if (S.cur === 'ai') activate([e.detail.id], true); });
    APP.on(w => { if (w === 'mode' && S.cur === 'ai') V.gen(); });
  };
  V.show = function () { if (!cur) V.gen(); else { APP.resizeAll(); } };
  APP.askAI = function (q) { APP.go('ai'); setTimeout(() => V.ask(q), 250); };

  /* ---- 叙事 ---- */
  V.gen = async function (replay) {
    const my = ++genTok; $$('#aiTabs button').forEach(b => b.classList.toggle('on', b.dataset.k === which));
    $('#aiDoc').innerHTML = `<div class="muted">生成中 ……</div><div class="bar" style="margin-top:10px"><i style="width:55%;background:linear-gradient(90deg,var(--cyan),var(--violet));animation:shimmer 1.2s linear infinite;background-size:200% 100%"></i></div>`; $('#aiMeta').innerHTML = '';
    const r = await APP.gen.narrative(which); if (my !== genTok) return; cur = r;
    $('#aiDoc').innerHTML = `<h2>${esc(r.title || '')}</h2><div class="muted" style="font-size:12.5px">${which === 'base' ? '2026Q3 · 基准口径' : esc(IDK.PRESETS.filter(p => p.id === which)[0].desc)}</div>` + r.sections.map(s => `<h5>${esc(s.h)}</h5><div>${s.sents.map((x, i) => `<span class="rv" style="opacity:0;transition:opacity .5s">${APP.sentHTML(x, i)}</span>`).join(' ')}</div>`).join('');
    const spans = $$('#aiDoc .rv'); spans.forEach((sp, i) => setTimeout(() => sp.style.opacity = 1, 80 + i * (S.mode === 'live' ? 40 : 150)));
    $('#aiMeta').innerHTML = `<div class="meta">${APP.validBadge(r.valid)}<button class="btn sm" id="aiDet">校验明细</button></div>` + APP.metaChips(r);
    $('#aiDet').onclick = () => showDetail(r);
    const flat = IDK.flattenNarrative(r);
    $$('#aiDoc .s').forEach((sp, idx) => { sp.onmouseenter = () => { sp.classList.add('act'); if (flat[idx]) activate(flat[idx].e); }; sp.onmouseleave = () => sp.classList.remove('act'); });
    drawEv(r.ev);
    if (S.mode !== 'template' && !S.narrativeSigned) APP.review.items['N:1'].desc = '评论共 ' + r.valid.total + ' 句，' + r.valid.passed + ' 句通过引用校验；需精算与财务负责人确认后签发。';
  };
  function drawEv(ev) {
    $('#evList').innerHTML = ev.map(e => `<div class="evi" data-id="${e.id}"><b>${e.id}</b><span class="muted" style="font-size:11px">${esc(e.tag || '')}</span><div>${esc(e.text)}</div></div>`).join('');
    $$('#evList .evi').forEach(d => d.onclick = () => activate([d.dataset.id], true));
  }
  function activate(ids, scroll) {
    $$('#evList .evi').forEach(d => d.classList.toggle('act', ids.indexOf(d.dataset.id) >= 0));
    const first = ids[0]; if (first && scroll) { const d = $('#evList .evi[data-id="' + first + '"]'); d && d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    const m = EVM[first], box = $('#evMini'); if (!m) { box.style.display = 'none'; return; }
    box.style.display = 'block'; evChart.resize();
    const ag = IDK.aggregate(B.all), mm = APP.METRICS[m[0]], vals = ag.map(o => mm.pp ? +(mm.get(o) * 100).toFixed(2) : +(mm.get(o) / 10000).toFixed(2)), cats = ag.map(o => IDK.qLabel(o.t));
    evChart.setOption(APP.base({ grid: { left: 40, right: 12, top: 22, bottom: 20 }, title: { text: mm.name + ' · ' + first + ' 对应曲线', left: 6, top: 0, textStyle: { color: '#a8b6da', fontSize: 11.5, fontWeight: 400 } },
      xAxis: { type: 'category', data: cats, boundaryGap: false, axisLabel: { show: false }, axisTick: { show: false }, axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } } }, yAxis: { type: 'value', scale: true, axisLabel: { color: '#6f7fa8', fontSize: 10 }, splitLine: { show: false } },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff' } },
      series: [{ type: 'line', data: vals, smooth: .25, symbol: 'none', lineStyle: { color: mm.col, width: 2.4 }, areaStyle: { color: mm.col + '22' },
        markPoint: { symbolSize: 54, itemStyle: { color: C.cyan, shadowColor: C.cyan, shadowBlur: 20 }, label: { color: '#042', fontSize: 10, formatter: p => IDK.qLabel(m[1]) }, data: [{ coord: [IDK.qLabel(m[1]), vals[m[1]]] }] },
        markArea: { silent: true, itemStyle: { color: 'rgba(139,92,246,.08)' }, data: [[{ xAxis: IDK.qLabel(T) }, { xAxis: IDK.qLabel(ag.length - 1) }]] } }] }), true);
  }
  function showDetail(r) {
    const map = {}; r.ev.forEach(e => map[e.id] = e);
    const rows = r.sents.map((s, i) => {
      const pool = (s.e || []).map(id => map[id] ? IDK.nums(map[id].text).map(Number) : []).reduce((a, b) => a.concat(b), []);
      const ns = IDK.nums(s.t), v = IDK.validateSents([s], r.ev);
      return `<tr style="cursor:default"><td class="mono hl">${i + 1}</td><td style="white-space:normal;max-width:380px">${esc(s.t)}</td><td>${APP.cites(s.e, r.ev)}</td><td class="mono" style="white-space:normal">${ns.map(n => { const hit = IDK.numHit(s.t, n, pool); return `<span style="color:${hit ? C.green : C.red}">${n}${hit ? '✓' : '✕'}</span>`; }).join(' ') || '<span class="muted">无数字</span>'}</td><td>${v.ok ? '<span class="badge b-ok">通过</span>' : '<span class="badge b-high">拦截</span>'}</td></tr>`;
    }).join('');
    APP.modal(`<div style="display:flex;align-items:center;margin-bottom:12px"><h3 style="font-size:17px">引用校验明细</h3><span class="sp"></span><button class="btn sm" onclick="APP.closeModal()">关闭</button></div><div class="sub" style="font-size:13px;margin-bottom:12px;line-height:1.7">校验规则：① 每句必须引用存在的证据编号；② 句中所有数字（小数、百分比、金额、项数等）必须在所引证据中原样出现，仅“4 个季度”这类时间结构词豁免；③ 不满足则拦截并要求模型重写，三次不过即降级。</div><table class="t"><thead><tr><th>#</th><th>语句</th><th>引用</th><th>数字核对</th><th>结果</th></tr></thead><tbody>${rows}</tbody></table>`);
  }

  /* ---- 问答 ---- */
  V.ask = async function (q) {
    if (busy) { APP.toast('上一个问题还在处理中', 'warn'); return; }
    busy = true;
    try { await ask1(q); } catch (e) { console.error(e); APP.toast('问答处理失败：' + esc(e.message || e), 'warn'); } finally { busy = false; }   /* 任何异常都必须释放锁，否则后续提问全部被挡 */
  };
  async function ask1(q) {
    const chat = $('#chat'), pre = Object.keys(CACHE.qa).map(k => CACHE.qa[k]).filter(x => x.q === q)[0];
    if (pre && pre.scn && !(APP.llm.presetOf(S.A) && APP.llm.presetOf(S.A).id === pre.scn)) { APP.views.scenario.apply(pre.scn); APP.toast('已为该问题切换到「' + IDK.PRESETS.filter(p => p.id === pre.scn)[0].name + '」情景', 'ok'); await APP.sleep(500); }
    chat.insertAdjacentHTML('beforeend', `<div class="msg q">${esc(q)}</div>`);
    const m = document.createElement('div'); m.className = 'msg'; chat.appendChild(m);
    const ST = [['route', '意图路由'], ['evidence', '工具取证'], ['generate', '模型生成'], ['verify', '引用校验']], state = {};
    m.innerHTML = `<div class="steps">${ST.map(s => `<span class="stp" data-s="${s[0]}">${s[1]}</span>`).join('')}<span id="stool" style="display:inline-flex;gap:6px"></span></div><div class="body"></div>`;
    const body = $('.body', m), setS = (k, st) => { const el = $('.stp[data-s="' + k + '"]', m); if (el) el.className = 'stp ' + st; };
    chat.scrollTop = chat.scrollHeight; chat.closest('.glass').scrollIntoView({ behavior: 'smooth', block: 'start' });
    const hook = (stage, st, info) => {
      setS(stage, st);
      if (stage === 'route' && st === 'done') $('#stool', m).innerHTML = (info.tools.length ? info.tools : []).map(t => `<span class="tool">${t.id}</span>`).join('');
      if (stage === 'evidence' && st === 'done') $('#stool', m).insertAdjacentHTML('beforeend', `<span class="muted" style="font-size:12px">取回 ${info.n} 条证据</span>`);
      if (stage === 'verify' && st === 'bad' && info.valid) body.innerHTML = `<div class="muted" style="font-size:12.5px;color:var(--amber)">第 ${info.attempt || 1} 次生成未通过校验：${esc(info.valid.issues.map(i => i.msg).join('；'))}。已自动要求模型重写 ……</div>`;
      chat.scrollTop = chat.scrollHeight;
    };
    let r; try { r = await APP.gen.qa(q, hook); } catch (e) { body.innerHTML = '<span style="color:var(--red)">处理失败：' + esc(e.message) + '</span>'; return; }
    if (r.fallback) {
      setS('generate', 'bad'); setS('verify', 'bad'); m.classList.add('fb');
      if (!Object.values(APP.review.items).some(x => x.kind === 'question' && x.q === q)) { const k = 'Q:' + (++qSeq); APP.review.add(k, { id: 'Q-' + qSeq, kind: 'question', q, status: 'pending', sev: '低', title: '未回答的问题：' + q, desc: r.reason }); }   /* “已转交分析师”必须真的落进复核队列 */
      body.innerHTML = `<div><b style="color:var(--amber)">⚠ 受控兜底：证据不足，拒绝回答</b></div><div class="sub" style="margin-top:6px;line-height:1.8">${esc(r.reason)}</div><div class="meta"><span class="vbadge ok">未调用模型 · 零幻觉风险</span><span class="chip">已转交分析师</span></div>`;
    } else {
      setS('generate', 'done'); setS('verify', r.valid.ok ? 'done' : 'bad');
      body.innerHTML = r.sents.map((s, i) => `<span class="rv" style="opacity:0;transition:opacity .45s">${APP.sentHTML(s, i)}</span>`).join(' ') + `<div class="meta">${APP.validBadge(r.valid)}</div>` + APP.metaChips(r) +
        `<details class="pr"><summary>查看送给模型的证据与提示词（透明度）</summary><pre>${esc(r.prompt || '')}</pre></details>`;
      $$('.rv', body).forEach((sp, i) => setTimeout(() => sp.style.opacity = 1, 60 + i * 180));
    }
    chat.scrollTop = chat.scrollHeight;
  }

  /* ---- 校验器实验室 ---- */
  function initLab() {
    const ev = IDK.evidence(B); APP.addEv(ev); labFixed = '2026Q3 赔付率为 40.5%，较去年同期上升 3.5 个百分点。';
    $('#labT').value = labFixed;
    $('#labE').innerHTML = ev.map(e => `<button data-id="${e.id}">${e.id}</button>`).join('');
    $$('#labE button').forEach(b => b.onclick = () => { const i = labRefs.indexOf(b.dataset.id); if (i >= 0) labRefs.splice(i, 1); else labRefs.push(b.dataset.id); runLab(); });
    $('#labT').oninput = runLab;
    $('#labH').onclick = () => { const t = $('#labT').value; $('#labT').value = t.replace(/(\d+\.\d+)/, (m) => (parseFloat(m) + 1.7).toFixed(1)); runLab(); };
    $('#labN').onclick = () => { labRefs = []; runLab(); };
    $('#labR').onclick = () => { $('#labT').value = labFixed; labRefs = ['E2']; runLab(); };
    runLab();
  }
  function runLab() {
    const ev = IDK.evidence(B), t = $('#labT').value, v = IDK.validateSents([{ t, e: labRefs.slice() }], ev), map = {}; ev.forEach(e => map[e.id] = e);
    $$('#labE button').forEach(b => b.classList.toggle('on', labRefs.indexOf(b.dataset.id) >= 0));
    const pool = labRefs.map(id => IDK.nums(map[id].text).map(Number)).reduce((a, b) => a.concat(b), []), ns = IDK.nums(t);
    $('#labRes').innerHTML = `<div class="vres ${v.ok ? 'ok' : 'bad'}"><b>${v.ok ? '✓ 校验通过：可以进入报告' : '✕ 已拦截：不会出现在报告里'}</b><div style="margin-top:6px">${v.ok ? '引用存在，且句中所有数字都能在所引证据里原样找到。' : esc(v.issues.map(i => i.msg).join('；'))}</div></div>
      <div class="kv" style="margin-top:12px"><span>声称引用</span><span>${labRefs.length ? APP.cites(labRefs) : '<span style="color:var(--red)">无</span>'}</span><span>句中数字</span><span class="mono">${ns.map(n => { const hit = IDK.numHit(t, n, pool); return `<span style="color:${hit ? C.green : C.red}">${n} ${hit ? '✓' : '✕ 证据中不存在'}</span>`; }).join('　') || '无'}</span>
      <span>证据原文</span><span class="sub">${labRefs.map(id => esc(map[id].text)).join('<br>') || '—'}</span></div>`;
  }
})();
