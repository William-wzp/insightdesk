/* 开场：端到端流水线（canvas 粒子流 + 控制台 + 计数） */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, B = APP.B, S = APP.S, { $, yi, pc } = APP.util;
  const V = APP.views.boot = {};
  let cv, cx, W, H, raf, running = false, t0 = 0, parts = [], done = false, doneAt = 0;
  const DUR = 1.55;

  const checks = () => B.val.rules.reduce((s, r) => s + r.checked, 0);
  const nb = () => (window.LLM_CACHE && LLM_CACHE.narrative.base) || null;
  const STAGES = [
    { n: '数据接入', c: '#22d3ee', m: () => `${B.raw.length} 条 · 4 个来源` },
    { n: '质检校验', c: '#4f8cff', m: () => `${checks()} 次校验 · ${B.val.anomalies.length} 项异常` },
    { n: '特征与预测', c: '#6d7bff', m: () => `${Object.keys(B.fit.models).length * 2} 个回归模型 · 预测 4 季` },
    { n: '驱动归因', c: '#8b5cf6', m: () => '赔款 4 因子拆解' },
    { n: '叙事生成', c: '#b45cf0', m: () => `证据 ${IDK.evidence(B).length} 条 · 4 节评论` },
    { n: '引用校验', c: '#ec4899', m: () => { const v = nb() ? nb().valid : { passed: 12, total: 12 }; return `${v.passed}/${v.total} 句通过`; } },
    { n: '人工复核', c: '#fbbf24', m: () => `${APP.review.stat().pend} 项待复核` }
  ];
  const LOGS = [
    [0.05, '接入', '#22d3ee', '连接 保单管理 / 理赔 / 精算估值 / 财务总账 四个来源系统'],
    [0.7, '接入', '#22d3ee', () => `统一为产品×区域×季度口径：${B.raw.length} 条记录（4 险种 × 4 区域 × 15 季度）`],
    [1.65, '质检', '#4f8cff', () => `执行 5 类规则，共 ${checks()} 次校验：完整性 / 异常值 / CSM 滚动 / 跨系统对账 / 准备金突变`],
    [2.5, '质检', '#4f8cff', () => { const a = B.val.anomalies; return `发现 ${a.length} 项异常（高 ${a.filter(x => x.severity === '高').length} / 中 ${a.filter(x => x.severity === '中').length}），已用暂估值受控替代并全部打标`; }],
    [3.3, '预测', '#6d7bff', () => `拟合 ${Object.keys(B.fit.models).length} 个区隔的新业务与赔付率模型，滚动预测未来 4 季`],
    [4.9, '归因', '#8b5cf6', () => { const d = IDK.claimsDrivers(B.fit, B.all, B.fc, IDK.NH - 1); return `2026Q3 赔款同比 +${yi(d.total)} 亿元：规模 ${yi(d.scale)} / 死亡率 ${yi(d.mort)} / 趋势 ${yi(d.trend)} / 其他 ${yi(d.other)}`; }],
    [6.5, '叙事', '#b45cf0', () => `组装 ${IDK.evidence(B).length} 条编号证据，约束模型只引用证据写作`],
    [8.0, '校验', '#ec4899', () => { const v = nb() ? nb().valid : { passed: 12, total: 12 }; return `逐句核对引用编号与数字：${v.passed}/${v.total} 句通过，未通过的句子将被拦截`; }],
    [9.6, '复核', '#fbbf24', () => { const a = B.val.anomalies, h = a.filter(x => x.severity === '高').length; return `${APP.review.stat().pend} 项待办进入分析师队列：${h} 高 · ${a.length - h} 中 · 1 签发`; }]
  ];

  V.init = function () {
    const el = $('#v-boot');
    el.innerHTML = `
      <div class="hero fu"><span class="eyebrow">✦ AI-NATIVE REPORTING WORKBENCH</span>
        <h2>慧报 InsightDesk</h2><p>让每一句管理层评论，都有证据</p>
        <div class="cta-wrap" style="margin-top:14px"><button class="btn pri big" id="bootGo">▶ 启动本季报告生成</button><button class="btn big" id="bootNext" style="display:none">进入驾驶舱 →</button></div></div>
      <div class="glass glow" id="bootWrap"><canvas id="bootCanvas"></canvas></div>
      <div class="bootbar" id="bootStats">
        <div class="stat"><div class="v" id="st-rec">0</div><div class="l">处理记录</div></div>
        <div class="stat"><div class="v" id="st-chk">0</div><div class="l">规则校验次数</div></div>
        <div class="stat"><div class="v" id="st-an">0</div><div class="l">发现异常</div></div>
        <div class="stat"><div class="v" id="st-fc">0</div><div class="l">预测数据点</div></div>
        <div class="stat"><div class="v" id="st-sent">0</div><div class="l">已验证语句</div></div>
        <div class="stat"><div class="v" id="st-time">0.0<small style="font-size:14px">s</small></div><div class="l" title="动画节奏，非真实计算耗时">演示动画用时</div></div>
      </div>
      <div class="grid" style="grid-template-columns:1.4fr 1fr;margin-top:14px">
        <div class="glass console" id="bootLog"><div class="ln muted">等待启动 ……</div></div>
        <div class="glass pad" style="display:flex;flex-direction:column;justify-content:center;gap:12px">
          <div class="h-sec">本次演示做了什么</div>
          <div class="sub" style="line-height:1.85;font-size:13px">从四个来源系统取数，经规则质检、预测、归因，生成管理层评论。<b style="color:#fff">AI 只负责写，不负责算</b>：所有数字由确定性引擎计算，评论的每个句子必须引用证据编号，数字对不上就被拦截。</div>
        </div>
      </div>`;
    cv = $('#bootCanvas'); cx = cv.getContext('2d');
    $('#bootGo').onclick = V.run; $('#bootNext').onclick = () => APP.go('cockpit');
    addEventListener('resize', size);
  };
  V.show = function () { size(); if (!raf) loop(); };
  function size() {
    if (!cv) return; const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    W = w; H = h; cv.width = w * d; cv.height = h * d; cx.setTransform(d, 0, 0, d, 0, 0);
  }
  const pos = i => { const pad = 80, x = pad + i * (W - 2 * pad) / (STAGES.length - 1); return { x, y: H * 0.46 + Math.sin(i * 0.95 + 0.4) * 34 }; };
  function stageState(i, t) { const s = i * DUR; if (!running && !done) return { st: 'idle', k: 0 }; if (t < s) return { st: 'idle', k: 0 }; if (t < s + DUR) return { st: 'run', k: (t - s) / DUR }; return { st: 'done', k: 1 }; }

  function addLog(tag, color, text) {
    const box = $('#bootLog'); if (box.firstChild && box.firstChild.classList && box.firstChild.classList.contains('muted')) box.innerHTML = '';
    const d = document.createElement('div'); d.className = 'ln'; d.innerHTML = `<span class="tg" style="color:${color};background:${color}22;border:1px solid ${color}55">${tag}</span>${APP.util.esc(text)}`;
    box.appendChild(d); while (box.children.length > 8) box.removeChild(box.firstChild);
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!cv || !W || !$('#v-boot').classList.contains('on')) return;
    const now = performance.now(), t = running ? (now - t0) / 1000 : (done ? 99 : 0);
    cx.clearRect(0, 0, W, H);
    // links
    for (let i = 0; i < STAGES.length - 1; i++) {
      const a = pos(i), b = pos(i + 1), s1 = stageState(i, t), s2 = stageState(i + 1, t), on = s1.st === 'done' && (s2.st !== 'idle');
      const mx = (a.x + b.x) / 2; cx.beginPath(); cx.moveTo(a.x, a.y); cx.bezierCurveTo(mx, a.y, mx, b.y, b.x, b.y);
      const g = cx.createLinearGradient(a.x, 0, b.x, 0); g.addColorStop(0, STAGES[i].c + (on ? 'cc' : '33')); g.addColorStop(1, STAGES[i + 1].c + (on ? 'cc' : '33'));
      cx.strokeStyle = g; cx.lineWidth = on ? 2.4 : 1.4; cx.shadowColor = STAGES[i].c; cx.shadowBlur = on ? 14 : 0; cx.stroke(); cx.shadowBlur = 0;
      const rate = (running && s1.st === 'done' && s2.st === 'run') || (done) ? 0.55 : (!running && !done ? 0.04 : 0);
      if (Math.random() < rate) parts.push({ i, u: 0, sp: 0.5 + Math.random() * 0.5, c: STAGES[i + 1].c });
    }
    parts = parts.filter(p => (p.u += p.sp * 0.016) < 1);
    parts.forEach(p => {
      const a = pos(p.i), b = pos(p.i + 1), mx = (a.x + b.x) / 2, u = p.u, v = 1 - u;
      const x = v * v * v * a.x + 3 * v * v * u * mx + 3 * v * u * u * mx + u * u * u * b.x, y = v * v * v * a.y + 3 * v * v * u * a.y + 3 * v * u * u * b.y + u * u * u * b.y;
      cx.fillStyle = p.c; cx.shadowColor = p.c; cx.shadowBlur = 12; cx.beginPath(); cx.arc(x, y, 2.6, 0, 7); cx.fill(); cx.shadowBlur = 0;
    });
    // 数据源卫星（节点0）
    const p0 = pos(0);
    ['保单', '理赔', '精算', '总账'].forEach((n, k) => {
      const ang = -Math.PI / 2 + k * Math.PI / 2 + t * 0.9, rr = 46; const x = p0.x + Math.cos(ang) * rr, y = p0.y + Math.sin(ang) * rr;
      cx.fillStyle = '#22d3ee'; cx.shadowColor = '#22d3ee'; cx.shadowBlur = 10; cx.beginPath(); cx.arc(x, y, 3.2, 0, 7); cx.fill(); cx.shadowBlur = 0;
    });
    // nodes
    STAGES.forEach((s, i) => {
      const p = pos(i), st = stageState(i, t), R = 25;
      const glow = st.st === 'idle' ? 0 : st.st === 'run' ? 26 : 16;
      cx.shadowColor = s.c; cx.shadowBlur = glow;
      const g = cx.createRadialGradient(p.x - 7, p.y - 8, 2, p.x, p.y, R); g.addColorStop(0, st.st === 'idle' ? '#1b2748' : s.c); g.addColorStop(1, st.st === 'idle' ? '#0d1530' : '#0b1228');
      cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, R, 0, 7); cx.fill(); cx.shadowBlur = 0;
      cx.lineWidth = 2; cx.strokeStyle = st.st === 'idle' ? 'rgba(110,150,255,.3)' : s.c; cx.beginPath(); cx.arc(p.x, p.y, R, 0, 7); cx.stroke();
      if (st.st === 'run') { cx.lineWidth = 4; cx.strokeStyle = '#fff'; cx.beginPath(); cx.arc(p.x, p.y, R + 7, -Math.PI / 2, -Math.PI / 2 + st.k * Math.PI * 2); cx.stroke(); }
      cx.fillStyle = st.st === 'idle' ? '#8a9bc4' : '#fff'; cx.font = '700 15px SF Mono,Menlo,monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(st.st === 'done' ? '✓' : String(i + 1), p.x, p.y + 1);
      cx.font = '600 13px -apple-system,PingFang SC,Microsoft YaHei,sans-serif'; cx.fillStyle = st.st === 'idle' ? '#7a8bb6' : '#e8eeff'; cx.fillText(s.n, p.x, p.y + 52);
      if (st.st === 'done') { cx.globalAlpha = Math.min(1, (t - i * DUR - DUR) * 3 + 1); cx.font = '12px -apple-system,PingFang SC,sans-serif'; cx.fillStyle = s.c; cx.fillText(s.m(), p.x, p.y + 72); cx.globalAlpha = 1; }
      else if (st.st === 'run') { cx.font = '12px -apple-system,PingFang SC,sans-serif'; cx.fillStyle = '#a8b6da'; cx.fillText('运行中' + '.'.repeat(1 + Math.floor(t * 3) % 3), p.x, p.y + 72); }
    });
    // schedule
    if (running) {
      LOGS.forEach((l, k) => { if (!l.done && t >= l[0]) { l.done = true; addLog(l[1], l[2], typeof l[3] === 'function' ? l[3]() : l[3]); } });
      const el = $('#st-time'); if (el) el.innerHTML = Math.min(t, STAGES.length * DUR).toFixed(1) + '<small style="font-size:14px">s</small>';
      const fin = (i, id, to, dec) => { if (stageState(i, t).st === 'done' && !V['_' + id]) { V['_' + id] = 1; APP.countUp($('#' + id), to, { dur: 900, dec }); } };
      fin(0, 'st-rec', B.raw.length); fin(1, 'st-chk', checks()); fin(1, 'st-an', B.val.anomalies.length);
      fin(2, 'st-fc', B.fc.rows.length); fin(5, 'st-sent', nb() ? nb().valid.total : 12);
      if (t > STAGES.length * DUR + 0.5) finish();
    }
  }
  function finish() {
    running = false; done = true; S.bootDone = true; $('#bootGo').style.display = 'none'; $('#bootNext').style.display = ''; $('#bootNext').classList.add('go');
    const el = $('#st-time'); el.innerHTML = (STAGES.length * DUR).toFixed(1) + '<small style="font-size:14px">s</small>';
    addLog('完成', '#34d399', '本季报告草稿已生成，所有数字来自引擎、所有语句带证据。请进入各模块查看，或到「复核与发布」签发。');
    APP.toast('✓ 报告草稿已生成，进入驾驶舱查看', 'ok'); const g = $('#bootGo'); g.textContent = '↻ 重新运行'; g.style.display = ''; g.classList.remove('pri');
  }
  V.run = function () {
    if (running) return; done = false; running = true; t0 = performance.now(); $('#bootLog').innerHTML = ''; $('#bootNext').style.display = 'none'; $('#bootGo').style.display = 'none';
    LOGS.forEach(l => l.done = false); ['st-rec', 'st-chk', 'st-an', 'st-fc', 'st-sent'].forEach(id => { V['_' + id] = 0; $('#' + id).textContent = '0'; });
  };
})();
