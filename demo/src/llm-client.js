/* LLM 客户端：模板 / HY4 预录 / HY4 实时（经本地代理）。所有路径都经过同一个引用校验器。 */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, S = APP.S, B = APP.B, CACHE = window.LLM_CACHE || { narrative: {}, qa: {}, anomaly: {}, meta: {} };
  const cfg = { endpoint: 'http://127.0.0.1:8787', model: 'hy4', online: false, last: '' };
  APP.cfg = cfg;

  async function ping() {
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch(cfg.endpoint + '/health', { signal: ctl.signal }); clearTimeout(to);
      const j = await r.json(); cfg.online = !!j.ok; cfg.last = j.ok ? (j.upstream ? '代理在线 · HY4 上游可达' : '代理在线，但模型上游不可达：请确认这台电脑能访问模型网关，且 HY_BASE 与 HYKEY 配置正确') : '代理异常'; cfg.upstream = !!j.upstream;
    } catch (e) { cfg.online = false; cfg.upstream = false; cfg.last = '未检测到本地代理'; }
    return cfg.online && cfg.upstream;
  }
  async function chat(user) {
    const t0 = performance.now(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 60000);   /* 60 秒无响应即放弃并降级，避免课堂上卡死 */
    const r = await fetch(cfg.endpoint + '/chat', { signal: ctl.signal, method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: cfg.model, reasoning_effort: 'no_think', temperature: 0.3, stream: false, messages: [{ role: 'system', content: IDK.SYSTEM_PROMPT }, { role: 'user', content: user }] }) });
    clearTimeout(to); const j = await r.json(); if (!r.ok || !j.choices) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
    return { content: j.choices[0].message.content, usage: j.usage || {}, ms: Math.round(performance.now() - t0) };
  }

  /* 实时生成 + 校验 + 重试 */
  async function liveRun(prompt, ev, kind, hook) {
    let fb = '', trail = [], tokens = 0, ms = 0;
    for (let a = 1; a <= 3; a++) {
      hook && hook('generate', 'run', { attempt: a });
      const res = await chat(prompt + fb); tokens += (res.usage.total_tokens || 0); ms += res.ms;
      const obj = IDK.extractJSON(res.content);
      if (obj && obj.fallback) return { obj, valid: { ok: true, passed: 0, total: 0, issues: [] }, fallback: true, trail, tokens, ms, attempts: a };
      const sents = obj && (kind === 'narr' ? IDK.flattenNarrative(obj) : obj.sents);
      const v = sents ? IDK.validateSents(sents, ev) : { ok: false, passed: 0, total: 0, issues: [{ i: 0, msg: 'JSON 解析失败' }] };
      trail.push({ attempt: a, ok: v.ok, issues: v.issues });
      hook && hook('verify', v.ok ? 'done' : 'bad', { attempt: a, valid: v });
      if (v.ok) return { obj, valid: v, trail, tokens, ms, attempts: a };
      fb = '\n\n【上一版未通过校验，请修正后重新输出完整 JSON】问题：' + v.issues.map(i => '第' + (i.i + 1) + '句 ' + i.msg).join('；') + '。请只使用证据中原样出现的数字，并为每句标注有效证据编号。';
    }
    return { obj: null, valid: { ok: false, passed: 0, total: 0, issues: [{ msg: '3 次生成均未通过校验，已拦截' }] }, trail, tokens, ms, attempts: 3, blocked: true };
  }

  /* ---------- 模板（确定性） ---------- */
  const byId = ev => { const m = {}; ev.forEach(e => m[e.id] = e); return m; };
  function sec(h, ids, m) { return { h, sents: ids.filter(i => m[i]).map(i => ({ t: m[i].text, e: [i] })) }; }
  function tplNarrative(ev) { const m = byId(ev); return { title: '2026Q3 季度经营评论（模板版）', sections: [sec('经营概览', ['E1', 'E2', 'E5'], m), sec('风险与归因', ['E3', 'E4', 'E7'], m), sec('数据质量与控制', ['E9', 'E10', 'E11'], m), sec('展望与建议', ['E8', 'E6'], m)] }; }
  function tplScenario(ev) { const m = byId(ev); return { title: '压力情景简报（模板版）', sections: [sec('情景设定与冲击幅度', ['S1'], m), sec('对赔付 CSM 与资本的影响', ['S2', 'S3', 'S4'], m), sec('主要驱动', ['S5'], m)] }; }
  function tplQA(pl) { return { sents: pl.ev.slice(0, 4).map(e => ({ t: e.text, e: [e.id] })) }; }
  function tplAnomaly(a, ev) { const m = byId(ev); return { sents: [{ t: m.X1.text, e: ['X1'] }, { t: '建议：核对源系统台账与上游口径，确认暂估值是否可接受，再决定接受或退回。', e: ['X1'] }] }; }

  function pack(obj, ev, source, extra) {
    obj = JSON.parse(JSON.stringify(obj));   /* 深拷贝：预录对象是共享的，不能在上面挂证据快照 */
    (obj.sections ? IDK.flattenNarrative(obj) : obj.sents || []).forEach(s => { s._ev = ev; });
    const sents = obj.sections ? IDK.flattenNarrative(obj) : obj.sents || [];
    return Object.assign({ obj, title: obj.title, sections: obj.sections, sents, ev, source, valid: IDK.validateSents(sents, ev), fallback: !!obj.fallback }, extra || {});
  }
  function fromCache(entry, ev, label) {
    return pack(entry.obj, ev, 'HY4·预录', { meta: { ms: entry.ms, tokens: (entry.usage && entry.usage.total_tokens) || 0, attempts: entry.attempts, trail: entry.trail }, label });
  }
  const sameA = (a, b) => IDK.SCN_KEYS.every(k => (a[k.k] || 0) === (b[k.k] || 0));
  const presetOf = A => IDK.PRESETS.filter(p => sameA(p.A, A))[0];

  /* ---------- 对外生成接口 ---------- */
  const gen = APP.gen = {
    async narrative(which, hook) {
      let ev, A = null, id = 'base';
      if (which === 'base') { ev = IDK.evidence(B); }
      else if (which === 'cur') { A = S.A; const p = presetOf(A); id = p ? p.id : 'cur'; ev = IDK.evidence(B, A); }
      else { const p = IDK.PRESETS.filter(x => x.id === which)[0]; A = p.A; id = which; ev = IDK.evidence(B, A); }
      APP.addEv(ev);
      const isScn = which !== 'base', prompt = isScn ? IDK.promptScenario(ev) : IDK.promptNarrative(ev, '2026Q3 季度');
      if (S.mode === 'live') {
        try { const r = await liveRun(prompt, ev, 'narr', hook); if (r.obj) return pack(r.obj, ev, 'HY4·实时', { meta: { ms: r.ms, tokens: r.tokens, attempts: r.attempts, trail: r.trail } }); APP.toast('实时结果未通过引用校验，已拦截并降级', 'warn'); }
        catch (e) { APP.toast('实时调用失败：' + esc(e.message) + '，已自动降级', 'warn'); }
      }
      if (S.mode !== 'template' && CACHE.narrative[id]) return fromCache(CACHE.narrative[id], ev);
      return pack(isScn ? tplScenario(ev) : tplNarrative(ev), ev, S.mode === 'template' ? '模板' : '模板(未预录)', { meta: { ms: 0, tokens: 0, attempts: 1, trail: [] } });
    },
    async qa(q, hook) {
      const preset = Object.values(CACHE.qa).filter(x => x.q === q)[0];
      const ev = IDK.evidence(B, IDK.describeA(S.A) ? S.A : null); APP.addEv(ev);
      hook && hook('route', 'run'); await APP.sleep(S.mode === 'live' ? 120 : 380);
      const pl = IDK.plan(q, ev);
      hook && hook('route', 'done', { tools: pl.tools });
      hook && hook('evidence', 'run'); await APP.sleep(S.mode === 'live' ? 80 : 420);
      if (!pl.tools.length || !pl.ev.length) {
        hook && hook('evidence', 'bad', { n: 0 });
        const needScn = pl.tools.some(t => t.id === 'scenario') && !pl.ev.length;
        return { fallback: true, q, tools: pl.tools, ev: [], sents: [], source: '受控兜底', valid: { ok: true, passed: 0, total: 0, issues: [] }, reason: pl.outOfScope ? '该问题超出本报告的授权数据范围（本系统只回答公司经营报表相关问题）。系统不调用模型、不作推测，已记录并转交分析师。' : needScn ? '当前未设置压力情景，请先到「情景压力台」设定冲击。' : '问题不在已授权的报告证据范围内，系统不调用模型、不作推测，已转交分析师。' };
      }
      hook && hook('evidence', 'done', { n: pl.ev.length });
      const prompt = IDK.promptQA(pl.ev, q);
      let res;
      if (S.mode === 'live') {
        try { const r = await liveRun(prompt, pl.ev, 'qa', hook); if (r.fallback) res = { fallback: true, q, tools: pl.tools, ev: pl.ev, sents: [], source: '受控兜底', valid: r.valid, reason: '模型判断证据不足，已启动受控兜底。' }; else if (r.obj) res = pack(r.obj, pl.ev, 'HY4·实时', { meta: { ms: r.ms, tokens: r.tokens, attempts: r.attempts, trail: r.trail } }); else APP.toast('实时结果未通过引用校验，已拦截并降级', 'warn'); }
        catch (e) { APP.toast('实时调用失败：' + esc(e.message) + '，已自动降级', 'warn'); }
      }
      if (!res) {
        hook && hook('generate', 'run'); await APP.sleep(S.mode === 'template' ? 200 : 900);
        if (S.mode !== 'template' && preset && (!preset.scn || (presetOf(S.A) && presetOf(S.A).id === preset.scn))) {
          hook && hook('generate', 'done'); hook && hook('verify', 'run'); await APP.sleep(420);
          res = fromCache(preset, pl.ev); res.tools = pl.tools; res.prompt = prompt;
          hook && hook('verify', res.valid.ok ? 'done' : 'bad', { valid: res.valid, trail: preset.trail });
        } else {
          hook && hook('generate', 'done'); hook && hook('verify', 'run'); await APP.sleep(300);
          res = pack(tplQA(pl), pl.ev, S.mode === 'template' ? '模板' : '模板(未预录)', { meta: { ms: 0, tokens: 0, attempts: 1, trail: [] } });
          hook && hook('verify', 'done', { valid: res.valid });
        }
      }
      res.tools = pl.tools; res.q = q; res.prompt = res.prompt || prompt; return res;
    },
    async anomaly(a) {
      const ev = IDK.anomalyEvidence(B, a); APP.addEv(ev);
      if (S.mode === 'live') {
        try { const r = await liveRun(IDK.promptAnomaly(ev, a), ev, 'qa'); if (r.obj) return pack(r.obj, ev, 'HY4·实时', { meta: { ms: r.ms, tokens: r.tokens, attempts: r.attempts, trail: r.trail } }); }
        catch (e) { APP.toast('实时调用失败，已降级', 'warn'); }
      }
      if (S.mode !== 'template' && CACHE.anomaly[a.id]) return fromCache(CACHE.anomaly[a.id], ev);
      return pack(tplAnomaly(a, ev), ev, S.mode === 'template' ? '模板' : '模板(未预录)', { meta: { ms: 0, tokens: 0, attempts: 1, trail: [] } });
    }
  };
  const esc = APP.util.esc;
  APP.llm = { ping, chat, cfg, CACHE, presetOf, sameA };

  /* 渲染：句子 + 引用角标 */
  const FIELD_ZH = { claims: '赔款', NB: '新单件数', premGL: '总账保费', prem: '保费', csmC: '期末 CSM', R: '准备金' };
  const zh = t => String(t).replace(/\s*\b(claims|NB|premGL|csmC)\b\s*/g, (m, k) => FIELD_ZH[k]);   /* 仅展示层：把模型偶尔写出的英文字段名换成中文，校验仍按原文进行 */
  APP.sentHTML = (s, i) => `<span class="s" data-i="${i}">${esc(zh(s.t))}${APP.cites(s.e, s._ev)}</span>`;
  APP.validBadge = v => v.total === 0 ? `<span class="vbadge ok">受控兜底 · 未调用模型</span>` : v.ok ? `<span class="vbadge ok">✓ 引用校验 ${v.passed}/${v.total} 句通过</span>` : `<span class="vbadge bad">✕ 校验未通过 ${v.passed}/${v.total}</span>`;
  APP.metaChips = r => {
    if (!r.meta) return '';
    const m = r.meta, cached = r.source === 'HY4·预录';
    return `<div class="meta"><span class="chip">${esc(r.source)}</span>${m.ms ? `<span class="chip">${cached ? '原调用 ' : ''}${(m.ms / 1000).toFixed(1)}s</span>` : ''}${m.tokens ? `<span class="chip">${m.tokens.toLocaleString()} tokens${cached ? '（原调用）' : ''}</span>` : ''}${m.attempts > 1 ? `<span class="chip" style="color:var(--amber);border-color:rgba(251,191,36,.5)">校验拦截 ${m.attempts - 1} 次后重试通过</span>` : ''}</div>`;
  };
})();
