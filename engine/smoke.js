const IDK=require('./engine.js');
const B=IDK.build();
const f=(x)=>Math.round(x).toLocaleString();
console.log('rows',B.raw.length,'anoms',B.val.anomalies.length);
B.val.anomalies.forEach(a=>console.log(a.id,a.rule,IDK.pName(a.p),IDK.rName(a.r),IDK.qLabel(a.t),a.severity,a.detail,a.signals.join('/')));
console.log(B.val.rules.map(r=>r.id+':'+r.hit+'/'+r.checked).join(' '));
const agg=IDK.aggregate(B.all);
console.log('Q  prem claims LR R csm CR');
agg.forEach(o=>console.log(IDK.qLabel(o.t)+(o.fc?'F':' '),f(o.prem),f(o.claims),(o.LR*100).toFixed(1)+'%',f(o.R),f(o.csmC),(o.CR*100).toFixed(2)+'%',f(o.csmNew),f(o.csmRel)));
// 回归拟合优度
const r2=Object.values(B.fit.models).map(m=>m.lr.r2); console.log('LR r2 mean',(r2.reduce((a,b)=>a+b)/r2.length).toFixed(3));
const A={mort:0.25,lapse:0.5,dBp:-50,nb:0,sev:0.1};
const sa=IDK.scenarioAttribution(B.fit,A);
console.log('scn',JSON.stringify(sa.base),JSON.stringify(sa.scn));
sa.parts.forEach(p=>console.log(p.name,f(p.claims),f(p.csm),(p.cr*100).toFixed(2)));
const dr=IDK.claimsDrivers(B.fit,B.all,B.fc,16);console.log('drivers Q+2',JSON.stringify(dr,(k,v)=>typeof v==='number'?Math.round(v):v));
