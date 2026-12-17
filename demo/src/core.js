/* 核心：状态、工具、背景、图表主题、复核存储、证据池、路由 */
(function () {
  'use strict';
  const IDK = window.IDK;
  const APP = window.APP = { views: {}, util: {}, charts: [], subs: [] };
  APP.IDK = IDK;
  APP.B = IDK.build();
  APP.S = { p: 'ALL', r: 'ALL', metric: 'claims', t: IDK.NH - 1, A: Object.assign({}, IDK.DEFAULT_A), mode: 'cache', cur: 'boot',
    bootDone: false, scnBrief: null, narrativeSigned: false };
  const B = APP.B, S = APP.S;

  /* ---------- 工具 ---------- */
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const yi = v => (v / 10000).toFixed(2), pc = (v, d) => (v * 100).toFixed(d == null ? 1 : d);
  const sg = (v, d) => (v >= 0 ? '+' : '') + v.toFixed(d == null ? 1 : d);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  APP.util = { $, $$, yi, pc, sg, esc };

  APP.countUp = function (el, to, o) {
    o = o || {}; const from = o.from || 0, dur = o.dur || 1200, dec = o.dec == null ? 0 : o.dec, t0 = performance.now();
    const f = o.fmt || (v => v.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, o.comma === false ? '' : ','));
    (function tick(n) { const k = Math.min(1, (n - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = f(from + (to - from) * e); if (k < 1) requestAnimationFrame(tick); })(t0);
  };
  APP.toast = function (msg, type) {
    const d = document.createElement('div'); d.className = 'toast ' + (type || ''); d.innerHTML = msg; $('#toast').appendChild(d);
    setTimeout(() => { d.style.transition = '.4s'; d.style.opacity = 0; setTimeout(() => d.remove(), 400); }, 3600);
  };
  APP.modal = function (html) { $('#modalBox').innerHTML = html; $('#modal').classList.add('on'); };
  APP.closeModal = function () { $('#modal').classList.remove('on'); };
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') APP.closeModal(); });
  const sleep = ms => new Promise(r => setTimeout(r, ms)); APP.sleep = sleep;

  /* ---------- 证据池 + 引用气泡 ---------- */
  APP.evPool = {};
  APP.addEv = list => { (list || []).forEach(e => { APP.evPool[e.id + (e.id[0] === 'X' ? '' : '')] = e; }); return list; };
  APP.curEv = function () { const ev = IDK.evidence(B, IDK.describeA(S.A) ? S.A : null); APP.addEv(ev); return ev; };
  APP.snap = [];   /* 引用快照：每个角标渲染时固化当时的证据原文，避免情景切换后被后来的同号证据覆盖 */
  APP.cites = (ids, ev) => (ids || []).map(id => { const hit = ev && ev.filter(x => x.id === id)[0]; let k = ''; if (hit) { APP.snap.push(hit); k = ` data-k="${APP.snap.length - 1}"`; } return `<span class="cite" data-e="${id}"${k}>${id}</span>`; }).join('');
  const pop = $('#pop');
  document.addEventListener('click', e => {
    const c = e.target.closest('.cite');
    if (!c) { pop.style.display = 'none'; return; }
    e.stopPropagation();
    const id = c.dataset.e, ev = (c.dataset.k != null && c.dataset.k !== '' ? APP.snap[+c.dataset.k] : null) || APP.evPool[id] || APP.curEv().filter(x => x.id === id)[0];
    if (!ev) return;
    pop.innerHTML = `<b>[${ev.id}] ${esc(ev.tag || '')}</b><br>${esc(ev.text)}<div class="muted" style="margin-top:6px;font-size:11.5px">来源：由引擎计算的结构化证据 · 非模型生成</div>`;
    const r = c.getBoundingClientRect(); pop.style.display = 'block';
    pop.style.left = Math.min(innerWidth - 360, Math.max(10, r.left - 20)) + 'px';
    pop.style.top = (r.bottom + 8 + pop.offsetHeight > innerHeight ? r.top - pop.offsetHeight - 8 : r.bottom + 8) + 'px';
    document.dispatchEvent(new CustomEvent('cite-click', { detail: { id } }));
  });

  /* ---------- 背景粒子网络 ---------- */
  (function bg() {
    const cv = $('#bg'), cx = cv.getContext('2d'); let W, H, pts = [];
    function rs() { const d = Math.min(2, devicePixelRatio || 1); W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; cx.setTransform(d, 0, 0, d, 0, 0); pts = Array.from({ length: Math.round(innerWidth * innerHeight / 17000) }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22, r: Math.random() * 1.4 + .4 })); }
    rs(); addEventListener('resize', rs);
    (function draw() {
      const w = innerWidth, h = innerHeight;
      const g = cx.createRadialGradient(w * .2, h * .1, 0, w * .2, h * .1, w * .9); g.addColorStop(0, '#0e1a3a'); g.addColorStop(.55, '#070d1e'); g.addColorStop(1, '#040711');
      cx.fillStyle = g; cx.fillRect(0, 0, w, h);
      const g2 = cx.createRadialGradient(w * .9, h * .85, 0, w * .9, h * .85, w * .55); g2.addColorStop(0, 'rgba(110,60,220,.20)'); g2.addColorStop(1, 'rgba(110,60,220,0)'); cx.fillStyle = g2; cx.fillRect(0, 0, w, h);
      cx.strokeStyle = 'rgba(100,140,255,.045)'; cx.lineWidth = 1; for (let x = 0; x < w; x += 56) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, h); cx.stroke(); } for (let y = 0; y < h; y += 56) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(w, y); cx.stroke(); }
      pts.forEach(p => { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; });
      for (let i = 0; i < pts.length; i++) { for (let j = i + 1; j < pts.length; j++) { const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, d = dx * dx + dy * dy; if (d < 14000) { cx.strokeStyle = 'rgba(110,160,255,' + (0.16 * (1 - d / 14000)) + ')'; cx.beginPath(); cx.moveTo(pts[i].x, pts[i].y); cx.lineTo(pts[j].x, pts[j].y); cx.stroke(); } } cx.fillStyle = 'rgba(160,200,255,.55)'; cx.beginPath(); cx.arc(pts[i].x, pts[i].y, pts[i].r, 0, 7); cx.fill(); }
      requestAnimationFrame(draw);
    })();
  })();

  /* ---------- ECharts 暗色基础 ---------- */
  APP.C = { cyan: '#22d3ee', blue: '#4f8cff', violet: '#8b5cf6', pink: '#ec4899', amber: '#fbbf24', red: '#fb4b6b', green: '#34d399', sub: '#a8b6da', mute: '#6f7fa8' };
  APP.base = function (o) {
    return Object.assign({
      backgroundColor: 'transparent', animationDuration: 900, animationEasing: 'cubicOut',
      textStyle: { color: '#a8b6da', fontFamily: '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif' },
      grid: { left: 52, right: 22, top: 34, bottom: 28 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,30,.94)', borderColor: 'rgba(110,150,255,.4)', textStyle: { color: '#e8eeff', fontSize: 12.5 }, extraCssText: 'backdrop-filter:blur(8px);border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.5)', axisPointer: { type: 'cross', lineStyle: { color: 'rgba(34,211,238,.5)' }, crossStyle: { color: 'rgba(34,211,238,.5)' }, label: { backgroundColor: '#13203f' } } },
      xAxis: { type: 'category', axisLine: { lineStyle: { color: 'rgba(110,150,255,.25)' } }, axisTick: { show: false }, axisLabel: { color: '#8a9bc4', fontSize: 11 } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: 'rgba(110,150,255,.09)' } }, axisLabel: { color: '#8a9bc4', fontSize: 11 }, axisLine: { show: false } }
    }, o);
  };
  APP.chart = function (el, opt) {
    const c = echarts.init(el, null, { renderer: 'canvas' }); if (opt) c.setOption(opt); APP.charts.push({ c, el }); return c;
  };
  addEventListener('resize', () => APP.charts.forEach(x => { if (x.el.offsetWidth) x.c.resize(); }));
  APP.resizeAll = () => setTimeout(() => APP.charts.forEach(x => { if (x.el.offsetWidth) x.c.resize(); }), 60);

  /* ---------- 复核存储 + 审计 ---------- */
  APP.review = {
    items: {}, log: [],
    init() {
      B.val.anomalies.forEach(a => { this.items['A:' + a.id] = { id: a.id, kind: 'anomaly', status: 'pending', sev: a.severity, title: a.ruleName + ' · ' + IDK.pName(a.p) + '·' + IDK.rName(a.r) + ' ' + IDK.qLabel(a.t), desc: a.detail, a }; });
      this.items['N:1'] = { id: 'N-1', kind: 'narrative', status: 'pending', sev: '中', title: '本季管理层评论签发', desc: '评论中全部语句已通过引用校验，需精算与财务负责人确认后签发。' };
    },
    set(key, status, note) {
      const it = this.items[key]; if (!it || it.status === status) return; it.status = status; it.note = note || it.note;
      const act = { accepted: '接受', escalated: '升级', returned: '退回', pending: '重置' }[status];
      this.log.unshift({ ts: new Date().toLocaleTimeString('zh-CN', { hour12: false }), who: '分析师(演示)', act, item: it.id, title: it.title, note });
      APP.notify('review');
    },
    add(key, it) { if (!this.items[key]) { this.items[key] = it; APP.notify('review'); } },
    stat() { const v = Object.values(this.items); return { total: v.length, done: v.filter(x => x.status !== 'pending').length, pendHigh: v.filter(x => x.status === 'pending' && x.sev === '高').length, pend: v.filter(x => x.status === 'pending').length }; }
  };
  APP.review.init();
  APP.on = function (fn) { APP.subs.push(fn); };
  APP.notify = function (what) { APP.subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } }); updateNavBadge(); };

  /* ---------- 导航与路由 ---------- */
  const ICON = {
    boot: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    cockpit: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    quality: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L16 9.5"/>',
    csm: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    scenario: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    ai: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    review: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>'
  };
  APP.NAV = [
    { id: 'boot', name: '智能生成', t: '一键生成本季报告', c: '端到端流水线 · 实时运行' },
    { id: 'cockpit', name: '经营驾驶舱', t: '经营驾驶舱', c: '核心指标 · 趋势预测 · 区隔热力' },
    { id: 'quality', name: '数据质检台', t: '数据质检台', c: '规则校验 · 异常调查 · 受控修复' },
    { id: 'csm', name: 'CSM 变动桥', t: 'CSM 变动桥', c: '期初 → 期末 · 对账校验' },
    { id: 'scenario', name: '情景压力台', t: '情景压力台', c: '拖动因子 · 实时重算 · 资本预警' },
    { id: 'ai', name: 'AI 评论与问答', t: 'AI 评论与问答', c: '每句话都带证据 · 引用校验' },
    { id: 'review', name: '复核与发布', t: '复核与发布', c: '分析师签发 · 审计留痕' }
  ];
  function buildNav() {
    $('#navList').innerHTML = APP.NAV.map((n, i) => `<button class="nav-i" data-v="${n.id}"><svg viewBox="0 0 24 24">${ICON[n.id]}</svg>${n.name}<span class="no" data-b="${n.id}">0${i + 1}</span></button>`).join('');
    $$('.nav-i').forEach(b => b.onclick = () => APP.go(b.dataset.v));
  }
  function updateNavBadge() {
    const st = APP.review.stat(), el = $('[data-b="review"]'); if (!el) return;
    if (st.pend > 0) { el.className = 'dot'; el.textContent = st.pend; } else { el.className = 'no'; el.textContent = '07'; }
  }
  APP.go = function (id) {
    if (!APP.views[id]) return;
    S.cur = id; const n = APP.NAV.filter(x => x.id === id)[0];
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + id));
    $$('.nav-i').forEach(b => b.classList.toggle('on', b.dataset.v === id));
    $('#vTitle').textContent = n.t; $('#vCrumb').textContent = n.c;
    const v = APP.views[id]; if (!v._inited) { v._inited = true; v.init && v.init(); } v.show && v.show();
    APP.resizeAll(); $('#v-' + id).scrollTop = 0;
  };
  APP.buildNav = buildNav; APP.updateNavBadge = updateNavBadge;

  /* 公共数据助手 */
  APP.agg = (flt) => IDK.aggregate(B.all, flt || { p: S.p, r: S.r });
  APP.segName = () => (S.p === 'ALL' ? '全公司' : IDK.pName(S.p)) + (S.r === 'ALL' ? '' : '·' + IDK.rName(S.r));
})();
