/* 调用 HY4 预录真实输出 -> demo/llm_cache.js。Key 与网关地址通过环境变量 HYKEY / HY_BASE 传入，不落盘。 */
const fs=require('fs'), path=require('path'), crypto=require('crypto');
const IDK=require('./engine.js'); require('./evidence.js');
const KEY=process.env.HYKEY; if(!KEY){console.error('缺少 HYKEY');process.exit(1);}
const BASE=process.env.HY_BASE||'https://your-llm-gateway.example.com/v1', URL=BASE.replace(/\/+$/,'')+'/chat/completions', MODEL=process.env.HY_MODEL||'hy4';
const B=IDK.build();
const tot={calls:0,prompt:0,completion:0,reasoning:0,ms:0,retries:0,failed:0};

async function chat(user, tag){
  const t0=Date.now();
  const r=await fetch(URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+KEY,'X-Model-Request-Id':crypto.randomUUID()},
    body:JSON.stringify({model:MODEL,reasoning_effort:'no_think',temperature:0.3,stream:false,messages:[{role:'system',content:IDK.SYSTEM_PROMPT},{role:'user',content:user}]})});
  const j=await r.json(); if(!r.ok) throw new Error(tag+' HTTP '+r.status+' '+JSON.stringify(j).slice(0,200));
  const u=j.usage||{}; tot.calls++; tot.prompt+=u.prompt_tokens||0; tot.completion+=u.completion_tokens||0; tot.reasoning+=(u.completion_tokens_details||{}).reasoning_tokens||0; tot.ms+=Date.now()-t0;
  return {content:j.choices[0].message.content, usage:u, ms:Date.now()-t0};
}
async function run(tag, prompt, ev, kind){
  let feedback='', last=null;
  for(let a=1;a<=4;a++){
    const res=await chat(prompt+feedback, tag), obj=IDK.extractJSON(res.content);
    let sents=obj&&(kind==='narr'?IDK.flattenNarrative(obj):obj.sents);
    if(obj&&obj.fallback) return {obj,valid:{ok:true,passed:0,total:0,issues:[]},attempts:a,usage:res.usage,ms:res.ms,fallback:true,evIds:ev.map(e=>e.id)};
    const v=sents?IDK.validateSents(sents,ev):{ok:false,passed:0,total:0,issues:[{msg:'JSON 解析失败'}]};
    last={obj,valid:v,attempts:a,usage:res.usage,ms:res.ms,evIds:ev.map(e=>e.id)};
    console.log(`  ${tag} 尝试${a}: ${v.ok?'通过':'未通过 '+JSON.stringify(v.issues)}`);
    if(v.ok) return last;
    tot.retries++;
    feedback='\n\n【上一版未通过校验，请修正后重新输出完整 JSON】问题：'+v.issues.map(i=>'第'+(i.i+1)+'句 '+i.msg).join('；')+'。请只使用证据中原样出现的数字，并为每句标注有效证据编号。';
  }
  tot.failed++; last.failedValidation=true; return last;
}
async function pool(tasks,n){const out=[];let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<tasks.length){const k=i++;out[k]=await tasks[k]();}}));return out;}

(async()=>{
  const cache={meta:{model:MODEL,mode:'no_think',generatedAt:new Date().toISOString(),note:'HY4 真实调用结果，经引用校验器验证后缓存'},narrative:{},qa:{},anomaly:{},evidence:{}};
  const base=IDK.evidence(B); cache.evidence.base=base;
  const tasks=[];
  tasks.push(async()=>{cache.narrative.base=await run('叙事·基准',IDK.promptNarrative(base,'2026Q3 季度'),base,'narr');});
  IDK.PRESETS.forEach(p=>{const ev=IDK.evidence(B,p.A); cache.evidence[p.id]=ev;
    tasks.push(async()=>{cache.narrative[p.id]=await run('叙事·'+p.id,IDK.promptScenario(ev),ev,'narr');});});
  const QA=[
    ['q1','为什么 2026Q3 的赔付率比去年同期高？',null],
    ['q2','哪个险种和区域的赔付压力最突出？',null],
    ['q3','CSM 目前健康吗？新业务够不够？',null],
    ['q4','数据质量可靠吗？有哪些问题需要人工确认？',null],
    ['q5','未来四个季度大概怎么走？',null],
    ['q6','资本距离预警线还有多远？',null],
    ['q7','在中度压力情景下，资本会怎样？','mid'],
    ['q8','如果出现极端情景，最先要关注什么？','severe'],
  ];
  QA.forEach(([id,q,sc])=>{
    const preset=IDK.PRESETS.filter(p=>p.id===sc)[0], ev=IDK.evidence(B,preset&&preset.A), pl=IDK.plan(q,ev);
    tasks.push(async()=>{const r=await run('问答·'+id,IDK.promptQA(pl.ev,q),pl.ev,'qa'); r.q=q; r.scn=sc; r.tools=pl.tools.map(t=>t.id); cache.qa[id]=r;});
  });
  B.val.anomalies.forEach(a=>{const ev=IDK.anomalyEvidence(B,a);
    tasks.push(async()=>{cache.anomaly[a.id]=await run('异常·'+a.id,IDK.promptAnomaly(ev,a),ev,'qa'); cache.anomaly[a.id].ev=ev;});});
  await pool(tasks,3);
  cache.meta.totals=tot;
  fs.writeFileSync(path.join(__dirname,'..','demo','llm_cache.js'),'window.LLM_CACHE='+JSON.stringify(cache)+';');
  fs.writeFileSync(path.join(__dirname,'cache_report.json'),JSON.stringify({meta:cache.meta,totals:tot},null,1));
  console.log('完成',JSON.stringify(tot));
})().catch(e=>{console.error(e);process.exit(1)});
