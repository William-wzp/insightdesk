/* 复核与发布 */
(function () {
  'use strict';
  const APP = window.APP, IDK = APP.IDK, B = APP.B, S = APP.S, C = APP.C, { $, $$, yi, pc, esc } = APP.util;
  const V = APP.views.review = {}, R = APP.review;
  const KIND = { anomaly: ['数据异常', '#fb4b6b'], narrative: ['评论签发', '#8b5cf6'], scenario: ['情景简报', '#fbbf24'], question: ['未答问题', '#38bdf8'] };
  const ST = { pending: ['待复核', 'b-pend'], accepted: ['已接受', 'b-ok'], escalated: ['已升级', 'b-esc'], returned: ['已退回', 'b-ret'] };
  const SEV = { '高': 'b-high', '中': 'b-mid', '低': 'b-low' };

  V.init = function () {
    $('#v-review').innerHTML = `
      <div class="glass glow pad" style="display:flex;gap:26px;align-items:center;flex-wrap:wrap" id="rTop"></div>
      <div class="grid mt" style="grid-template-columns:1.5fr 1fr;align-items:start">
        <div><div class="h-sec">待办队列</div><div style="display:flex;flex-direction:column;gap:12px" id="rList"></div></div>
        <div class="glass"><div class="card-h"><h3>审计日志</h3><span class="tag">不可篡改的操作留痕</span></div><div class="pad tl" id="rLog" style="max-height:640px;overflow:auto"></div></div>
      </div>`;
    V.render(); APP.on(w => { if (w === 'review') V.render(); });
  };
  V.show = function () { V.render(); };

  /* 签发门槛：必须“接受”才算放行；退回/升级表示问题仍未解决，不能签发 */
  function gate(its) {
    const b = [], hi = its.filter(x => x.kind === 'anomaly' && x.sev === '高' && x.status !== 'accepted').length;
    if (hi) b.push(`${hi} 项高严重度异常尚未“接受”`);
    if (R.items['N:1'].status !== 'accepted') b.push('评论尚未接受签发');
    if (R.items['S:1'] && R.items['S:1'].status !== 'accepted') b.push('情景简报尚未接受');
    return b;
  }
  let publishing = false;

  V.render = function () {
    const st = R.stat(), its = Object.keys(R.items).map(k => Object.assign({ key: k }, R.items[k]));
    const c = s => its.filter(x => x.status === s).length, blockers = gate(its);
    const pct = st.total ? st.done / st.total : 0;
    $('#rTop').innerHTML = `<div class="ring"><svg width="96" height="96"><circle cx="48" cy="48" r="40" stroke="rgba(120,150,230,.18)" stroke-width="8" fill="none"/><circle cx="48" cy="48" r="40" stroke="url(#rg)" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="251.3" stroke-dashoffset="${251.3 * (1 - pct)}" style="transition:stroke-dashoffset .8s"/><defs><linearGradient id="rg"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs></svg><div class="c">${st.done}/${st.total}</div></div>
      <div style="display:flex;gap:26px">${[['待复核', c('pending'), '#e8eeff'], ['已接受', c('accepted'), C.green], ['已升级', c('escalated'), C.violet], ['已退回', c('returned'), C.amber]].map(x => `<div><div class="mono" style="font-size:26px;font-weight:700;color:${x[2]}">${x[1]}</div><div class="muted" style="font-size:12px">${x[0]}</div></div>`).join('')}</div>
      <div class="sp"></div>
      <div style="font-size:12px;line-height:1.9" class="sub"><div class="h-sec" style="margin:0 0 4px">责任分工（RACI）</div><b style="color:#fff">编制</b> AI + 分析师　<b style="color:#fff">复核</b> 精算负责人<br><b style="color:#fff">批准</b> 财务负责人　<b style="color:#fff">监督</b> 模型风险<br><span class="muted">AI 不转移责任：最终口径由精算与财务签字</span></div>
      <div style="text-align:right"><button class="btn pri big" id="rPub" ${blockers.length ? 'disabled' : ''}>签发并导出报告</button><div class="muted" style="font-size:12px;margin-top:8px;max-width:230px">${blockers.length ? '尚不能签发：' + blockers.join('；') : '所有门槛已满足，可以签发'}</div></div>`;
    $('#rPub').onclick = publish;
    const order = { pending: 0, escalated: 1, returned: 2, accepted: 3 }, sv = { '高': 0, '中': 1, '低': 2 };
    its.sort((a, b) => order[a.status] - order[b.status] || sv[a.sev] - sv[b.sev]);
    $('#rList').innerHTML = its.map(x => { const k = KIND[x.kind], s = ST[x.status];
      return `<div class="ritem ${x.status !== 'pending' ? 'done' : ''}"><div><h4><span class="badge" style="color:${k[1]};border-color:${k[1]}77;background:${k[1]}18">${k[0]}</span><span class="mono hl">${x.id}</span>${esc(x.title)}<span class="badge ${SEV[x.sev]}">${x.sev}</span></h4><p>${esc(x.desc)}${x.note ? ` <span class="muted">· 备注：${esc(x.note)}</span>` : ''}</p></div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><span class="badge ${s[1]}">${s[0]}</span><div style="display:flex;gap:6px"><button class="btn sm ok" data-k="${x.key}" data-s="accepted">接受</button><button class="btn sm warn" data-k="${x.key}" data-s="escalated">升级</button><button class="btn sm bad" data-k="${x.key}" data-s="returned">退回</button>${x.kind === 'anomaly' ? `<button class="btn sm" data-g="${x.id}">调查</button>` : ''}</div></div></div>`; }).join('');
    $$('#rList [data-s]').forEach(b => b.onclick = () => { const it = R.items[b.dataset.k]; let note = ''; if (b.dataset.s === 'returned') note = '要求补充说明与源账核对'; if (b.dataset.s === 'escalated') note = '升级至精算负责人'; R.set(b.dataset.k, b.dataset.s, note); if (b.dataset.k === 'N:1') S.narrativeSigned = b.dataset.s === 'accepted'; });
    $$('#rList [data-g]').forEach(b => b.onclick = () => { APP.go('quality'); setTimeout(() => APP.views.quality.focus(b.dataset.g), 60); });
    $('#rLog').innerHTML = R.log.length ? R.log.map(l => `<div class="e"><small>${l.ts}</small><b>${esc(l.who)}</b> ${l.act} <span class="mono hl">${esc(l.item)}</span> ${esc(l.title)}${l.note ? `<br><span class="muted">备注：${esc(l.note)}</span>` : ''}</div>`).join('') : '<div class="muted" style="padding:6px 0">暂无操作。你在各模块做的接受、升级、退回都会记录在这里。</div>';
  };

  async function publish() {
    if (publishing) return; if (gate(Object.keys(R.items).map(k => R.items[k])).length) return;
    publishing = true; const btn = $('#rPub'); if (btn) { btn.disabled = true; btn.textContent = '生成中 ……'; }
    try { await publish1(); } finally { publishing = false; V.render(); }   /* 实时模式下生成可能要数秒：期间禁用按钮，避免重复点击写入多条签发日志 */
  }
  async function publish1() {
    const nar = await APP.gen.narrative('base'), ag = IDK.aggregate(B.all), c = ag[IDK.NH - 1], y = ag[IDK.NH - 5], its = Object.keys(R.items).map(k => R.items[k]);
    R.log.unshift({ ts: new Date().toLocaleTimeString('zh-CN', { hour12: false }), who: '财务负责人(演示)', act: '签发', item: 'REPORT', title: '2026Q3 管理报表', note: '' }); APP.notify('review');
    const css = 'body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1a2238;max-width:860px;margin:30px auto;padding:0 24px;line-height:1.8}h1{font-size:26px;border-bottom:3px solid #2563eb;padding-bottom:10px}h2{font-size:17px;margin:26px 0 8px;color:#1e3a8a}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #d7deef;padding:7px 10px;text-align:left}th{background:#eef3ff}.k{display:flex;gap:12px;margin:14px 0}.k div{flex:1;border:1px solid #d7deef;border-radius:10px;padding:10px 14px}.k b{font-size:21px;display:block}sup{color:#0e7490;font-size:11px;margin-left:2px}.f{color:#6b7694;font-size:12px;margin-top:30px;border-top:1px solid #d7deef;padding-top:10px}';
    const kp = [['保费收入', yi(c.prem) + ' 亿元'], ['赔付率', pc(c.LR) + '%'], ['准备金', yi(c.R) + ' 亿元'], ['CSM', yi(c.csmC) + ' 亿元'], ['资本代理比率', pc(c.CR, 2) + '%']];
    let html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>2026Q3 管理报表</title><style>${css}</style></head><body><h1>2026Q3 管理报表</h1><p style="color:#6b7694">虚构寿险公司 · 合成数据 · 由慧报 InsightDesk 生成 · 评论来源：${esc(nar.source)}</p><div class="k">${kp.map(x => `<div><span style="color:#6b7694;font-size:12px">${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div><h2>管理层评论</h2>`;
    nar.sections.forEach(s => { html += `<h3 style="font-size:14px;margin:12px 0 2px">${esc(s.h)}</h3><p>${s.sents.map(x => esc(x.t) + '<sup>[' + x.e.join(',') + ']</sup>').join('')}</p>`; });
    if (S.scnBrief) { html += `<h2>压力情景简报</h2>`; S.scnBrief.sections.forEach(s => { html += `<h3 style="font-size:14px;margin:12px 0 2px">${esc(s.h)}</h3><p>${s.sents.map(x => esc(x.t) + '<sup>[' + x.e.join(',') + ']</sup>').join('')}</p>`; }); }
    html += `<h2>数据异常处理结果</h2><table><tr><th>编号</th><th>事项</th><th>严重度</th><th>处理结果</th><th>备注</th></tr>${its.filter(x => x.kind === 'anomaly').map(x => `<tr><td>${x.id}</td><td>${esc(x.title)}</td><td>${x.sev}</td><td>${ST[x.status][0]}</td><td>${esc(x.note || '')}</td></tr>`).join('')}</table>`;
    const qs = its.filter(x => x.kind === 'question');
    if (qs.length) html += `<h2>未回答的问题（已转交分析师）</h2><table><tr><th>编号</th><th>问题</th><th>处理结果</th></tr>${qs.map(x => `<tr><td>${x.id}</td><td>${esc(x.q)}</td><td>${ST[x.status][0]}</td></tr>`).join('')}</table>`;
    html += `<h2>审计日志</h2><table><tr><th>时间</th><th>角色</th><th>动作</th><th>对象</th></tr>${R.log.map(l => `<tr><td>${l.ts}</td><td>${esc(l.who)}</td><td>${l.act}</td><td>${esc(l.item + ' ' + l.title)}</td></tr>`).join('')}</table><div class="f">说明：数据为合成数据；预测为回归与会计恒等式；资本代理比率不代表监管偿付能力口径；评论中每句话的证据编号可追溯到引擎计算结果。</div></body></html>`;
    APP.modal(`<div style="display:flex;align-items:center;margin-bottom:14px"><h3 style="font-size:18px">✓ 报告已签发</h3><span class="sp"></span><button class="btn pri" id="dl">下载 HTML 报告</button><button class="btn" style="margin-left:8px" onclick="APP.closeModal()">关闭</button></div><iframe style="width:100%;height:60vh;border:1px solid var(--line);border-radius:12px;background:#fff" id="pf"></iframe>`);
    $('#pf').srcdoc = html;
    $('#dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = '2026Q3-管理报表.html'; a.click(); };
    APP.toast('✓ 已签发，审计日志已留痕', 'ok');
  }
})();
