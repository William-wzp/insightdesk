/* 启动与全局交互 */
(function () {
  'use strict';
  const APP = window.APP, S = APP.S, { $, $$, esc } = APP.util, CACHE = window.LLM_CACHE || { meta: {} };
  APP.buildNav(); APP.updateNavBadge();
  const mt = CACHE.meta && CACHE.meta.totals;
  $('#envNote').innerHTML = mt ? `预录 HY4 ${mt.calls} 次调用<br>${(mt.prompt + mt.completion).toLocaleString()} tokens` : '未找到预录缓存';

  function chip() {
    const c = $('#llmChip'), m = S.mode;
    c.className = 'chip ' + (m === 'live' ? 'live' : m === 'cache' ? 'live' : 'off');
    c.innerHTML = m === 'live' ? 'HY4 实时 · ' + APP.cfg.model : m === 'cache' ? 'HY4 预录 · 已校验' : '模板 · 离线';
    $$('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  }
  APP.setMode = async function (m) {
    if (m === 'live') {
      APP.toast('正在检测本地代理与 HY4 上游 ……');
      const ok = await APP.llm.ping();
      if (!ok) { APP.toast('未能连接实时服务：' + esc(APP.cfg.last) + '。已保持原模式；请见「设置」中的启动说明。', 'warn'); chip(); return; }
      APP.toast('已连接 HY4 实时服务', 'ok');
    }
    S.mode = m; chip(); APP.notify('mode');
  };
  $$('#modeSeg button').forEach(b => b.onclick = () => APP.setMode(b.dataset.m));
  chip();

  $('#btnSet').onclick = function () {
    const meta = CACHE.meta || {}, t = meta.totals || {};
    APP.modal(`<div style="display:flex;align-items:center;margin-bottom:16px"><h3 style="font-size:18px">设置与说明</h3><span class="sp"></span><button class="btn sm" onclick="APP.closeModal()">关闭</button></div>
      <div class="grid g2" style="gap:24px"><div>
        <div class="h-sec">实时模式（可选）</div>
        <div class="field"><label>本地代理地址</label><input id="setEp" value="${esc(APP.cfg.endpoint)}"></div>
        <div class="field"><label>模型</label><select id="setMd">${['hy4', 'hy3', 'hy4-flash'].map(x => `<option ${x === APP.cfg.model ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <button class="btn pri" id="setTest">测试连接</button> <span id="setRes" class="sub" style="margin-left:8px;font-size:13px"></span>
        <div class="sub" style="font-size:12.5px;line-height:1.85;margin-top:16px">Key 不会出现在页面里。在能访问模型网关的电脑上执行：<br><span class="mono" style="color:var(--cyan)">export HYKEY=sk-你的Key<br>python3 proxy.py</span><br>然后在上方切换到「HY4 实时」。检测不到代理时系统会自动使用预录结果，不影响演示。</div>
      </div><div>
        <div class="h-sec">预录结果说明</div>
        <div class="kv"><span>模型</span><span>${esc(meta.model || '—')}（${esc(meta.mode || '')}）</span><span>生成时间</span><span>${esc((meta.generatedAt || '').replace('T', ' ').slice(0, 19))}</span><span>调用次数</span><span>${t.calls || 0} 次</span><span>输入 tokens</span><span>${(t.prompt || 0).toLocaleString()}</span><span>输出 tokens</span><span>${(t.completion || 0).toLocaleString()}</span><span>累计耗时</span><span>${((t.ms || 0) / 1000).toFixed(0)} 秒</span><span>校验拦截重试</span><span>${t.retries || 0} 次</span><span>最终未通过</span><span>${t.failed || 0} 次</span></div>
        <div class="sub" style="font-size:12.5px;line-height:1.85;margin-top:14px">预录内容是 HY4 对证据包的真实回答，且全部通过引用校验后才写入。页面里所有数字都来自确定性引擎，模型只负责措辞。</div>
        <div class="h-sec" style="margin-top:18px">边界声明</div>
        <div class="sub" style="font-size:12.5px;line-height:1.85">数据为合成；预测为分区隔回归 + 会计恒等式，不是机器学习黑箱；资本代理比率不代表偿付能力监管口径；归因为线性贡献分解。</div>
      </div></div>`);
    $('#setTest').onclick = async () => { APP.cfg.endpoint = $('#setEp').value.trim().replace(/\/$/, ''); APP.cfg.model = $('#setMd').value; $('#setRes').textContent = '检测中 ……'; const ok = await APP.llm.ping(); $('#setRes').innerHTML = ok ? '<span style="color:var(--green)">✓ ' + esc(APP.cfg.last) + '</span>' : '<span style="color:var(--amber)">✕ ' + esc(APP.cfg.last) + '</span>'; chip(); };
  };

  document.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select')) return;
    const i = '1234567'.indexOf(e.key); if (i >= 0) APP.go(APP.NAV[i].id);
    if (e.key === 'Escape') APP.closeModal();
  });
  APP.go('boot');
})();
