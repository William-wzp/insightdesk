import json, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
plt.rcParams['font.family']=['Heiti SC','Hiragino Sans GB','Arial Unicode MS']
plt.rcParams['axes.unicode_minus']=False
S=json.load(open('../data/stats.json',encoding='utf-8'))
NAVY='#1F4E79'; TEAL='#0F9BB0'; AMB='#E8A317'; RED='#C0504D'; GRN='#2E9E6B'; VIO='#6D4FC2'; GRY='#8A94A8'; LT='#EAF1FA'
def clean(ax):
    for s in ['top','right']: ax.spines[s].set_visible(False)
    ax.spines['left'].set_color('#C9D2E3'); ax.spines['bottom'].set_color('#C9D2E3'); ax.tick_params(colors='#4A5568',labelsize=9)
    ax.grid(axis='y',color='#E8EDF5',lw=.8); ax.set_axisbelow(True)
H=S['hist']; qs=[h['q'] for h in H]; NH=15

# ---- fig1 架构 ----
fig,ax=plt.subplots(figsize=(10,6.9)); ax.axis('off'); ax.set_xlim(-2,102); ax.set_ylim(-4,62)
def box(x,y,w,h,t,fc,ec,fs=9.5,bold=False):
    ax.add_patch(FancyBboxPatch((x,y),w,h,boxstyle='round,pad=0.35,rounding_size=1.1',fc=fc,ec=ec,lw=1.4))
    ax.text(x+w/2,y+h/2,t,ha='center',va='center',fontsize=fs,color='#1A2238',fontweight='bold' if bold else 'normal',linespacing=1.5)
def arr(x1,y1,x2,y2,c=NAVY,ls='-'):
    ax.add_patch(FancyArrowPatch((x1,y1),(x2,y2),arrowstyle='-|>',mutation_scale=12,color=c,lw=1.5,linestyle=ls))
ax.text(0,60.5,'慧报 InsightDesk 总体架构：算写分离、证据先行、人在回路',fontsize=11.5,color=NAVY,fontweight='bold')
for y,t in [(51.5,'数据层'),(35.5,'引擎层'),(24,'证据层'),(14,'AI 层'),(-1.6,'治理层')]: ax.text(0,y,t,fontsize=9,color=GRY,fontweight='bold')
xs=[14,35,56,77]
for x,t in zip(xs,['保单管理系统','理赔系统','精算估值系统','财务总账']): box(x,50,19,7,t,'#F4F7FB','#9FB3D1',9.5)
for x in xs: arr(x+9.5,50,x+9.5,46.4,GRY)
box(14,41,82,5,'统一报表数据层（产品 × 区域 × 季度）','#DCEBFA',NAVY,10,bold=True)
for x in [14,40,66]: arr(x+13,41,x+13,37.4,NAVY)
box(14,29,26,8,'质检引擎\n5 类规则 · 受控修复','#E6F6F3',TEAL,9.5,bold=True)
box(43,29,26,8,'预测与归因\n回归 + 会计恒等式','#E6F6F3',TEAL,9.5,bold=True)
box(72,29,24,8,'情景引擎\n5 因子 · 单因子拆解','#E6F6F3',TEAL,9.5,bold=True)
for x in [14,43,72]: arr(x+13,29,x+13,26.4,TEAL)
box(14,21,82,5,'证据包：每条事实带编号 [E1]…[En]，由引擎计算，非模型生成','#FFF6E0',AMB,9.5,bold=True)
arr(40,21,40,17.4,AMB)
box(14,10,36,7,'大模型（HY4）：只能引用证据写作','#EFE8FB',VIO,9.5,bold=True)
box(62,10,34,7,'引用校验器：编号存在 · 数字一致','#FDE9E7',RED,9.5,bold=True)
arr(50.3,13.5,61.7,13.5,VIO)
ax.add_patch(FancyArrowPatch((70,10),(32,10),connectionstyle='arc3,rad=-0.12',arrowstyle='-|>',mutation_scale=11,color=RED,lw=1.3,linestyle='--'))
ax.text(51,4.2,'未通过：带问题清单重写 ≤3 次，仍不过则拦截或降级',fontsize=8.3,color=RED,ha='center',bbox=dict(fc='white',ec='none',pad=1.5))
arr(86,10,86,3.7,NAVY)
ax.text(87.2,6.6,'通过',fontsize=8.3,color=NAVY,ha='left')
box(72,-3,24,5.2,'分析师复核\n接受 / 升级 / 退回','#F4F7FB',NAVY,9)
box(41,-3,26,5.2,'签发发布\n精算复核 · 财务批准','#F4F7FB',NAVY,9)
box(14,-3,22,5.2,'审计日志\n全程留痕','#F4F7FB',NAVY,9)
arr(72,-0.4,67.4,-0.4,NAVY); arr(41,-0.4,36.4,-0.4,NAVY)
plt.savefig('fig/fig1_arch.png',dpi=220,bbox_inches='tight',pad_inches=0.25,facecolor='white'); plt.close()

# ---- fig2 校验流程 ----
fig,ax=plt.subplots(figsize=(10,4.6)); ax.axis('off'); ax.set_xlim(-3,103); ax.set_ylim(0,44)
ax.text(0,42,'证据约束与引用校验流程',fontsize=11.5,color=NAVY,fontweight='bold')
def b2(x,y,w,h,t,fc,ec,fs=9):
    ax.add_patch(FancyBboxPatch((x,y),w,h,boxstyle='round,pad=0.35,rounding_size=1.0',fc=fc,ec=ec,lw=1.4)); ax.text(x+w/2,y+h/2,t,ha='center',va='center',fontsize=fs,linespacing=1.5,color='#1A2238')
def a2(x1,y1,x2,y2,c=NAVY,ls='-'): ax.add_patch(FancyArrowPatch((x1,y1),(x2,y2),arrowstyle='-|>',mutation_scale=11,color=c,lw=1.4,linestyle=ls))
Y=28; H_=9
b2(0,Y,11,H_,'用户提问','#F4F7FB',GRY)
b2(15,Y,15,H_,'意图路由\n关键词 → 工具','#E6F6F3',TEAL)
b2(34,Y,15,H_,'取证\n裁剪证据包','#FFF6E0',AMB)
b2(53,Y,16,H_,'HY4 生成\n逐句标注\n证据编号','#EFE8FB',VIO)
b2(73,Y,15,H_,'引用校验\n① 编号存在\n② 数字一致','#FDE9E7',RED)
b2(92,Y,8,H_,'输出','#E4F5EC',GRN)
for x1,x2,c in [(11.4,14.6,NAVY),(30.4,33.6,TEAL),(49.4,52.6,AMB),(69.4,72.6,VIO),(88.4,91.6,RED)]: a2(x1,Y+H_/2,x2,Y+H_/2,c)
ax.text(90,Y+H_+1.2,'通过',fontsize=8.5,color=GRN,ha='center')
# 分支 A：兜底
a2(22.5,Y,22.5,23.4,AMB,'--'); b2(4,13,37,10,'无工具命中 / 超出授权范围\n→ 受控兜底：不调用模型，转交分析师\n（零幻觉风险）','#FFF6E0',AMB,8.8)
# 分支 B：重写
a2(80.5,Y,80.5,23.4,RED,'--'); b2(56,17.5,40,6,'未通过 → 带问题清单要求重写（最多 3 次）','#FDE9E7',RED,8.8)
a2(60,23.6,60,Y-0.3,RED,'--')
a2(80.5,17.5,80.5,13.4,RED,'--'); b2(52,4,44,9,'3 次仍不过 → 拦截，降级为预录 / 模板\n降级结果仍须通过同一校验器','#FDE9E7',RED,8.8)
plt.savefig('fig/fig2_guard.png',dpi=220,bbox_inches='tight',pad_inches=0.25,facecolor='white'); plt.close()

# ---- fig3 趋势：赔付率 + 资本路径 ----
fig,(a1,a2_)=plt.subplots(1,2,figsize=(10,3.7))
lr=[h['LR']*100 for h in H]; x=list(range(len(H)))
a1.plot(x[:NH],lr[:NH],color=NAVY,lw=2.4,marker='o',ms=4,label='实际')
a1.plot(x[NH-1:],lr[NH-1:],color=NAVY,lw=2.2,ls='--',marker='o',ms=4,mfc='white',label='基准预测')
lo=[(H[i]['claims']-1.645*H[i]['sd'])/H[i]['claims']*lr[i] for i in range(NH-1,len(H))]; hi=[(H[i]['claims']+1.645*H[i]['sd'])/H[i]['claims']*lr[i] for i in range(NH-1,len(H))]
a1.fill_between(range(NH-1,len(H)),lo,hi,color=NAVY,alpha=.13,label='约 90% 区间')
pk=max(range(NH),key=lambda i:lr[i]); a1.set_ylim(36.5,45.8); a1.annotate(f'{qs[pk]} 峰值 {lr[pk]:.1f}%',(pk,lr[pk]),(pk-6.2,lr[pk]+0.35),fontsize=8.5,color=RED,arrowprops=dict(arrowstyle='->',color=RED))
a1.set_xticks(x[::2]); a1.set_xticklabels(qs[::2],rotation=40,fontsize=8); a1.set_ylabel('赔付率（%）',fontsize=9); a1.set_title('赔付率：历史、预测与区间',fontsize=10,color=NAVY,loc='left'); clean(a1); a1.legend(fontsize=8,frameon=False,loc='upper left')
cr=[h['CR']*100 for h in H[:NH]]; xs=list(range(NH-6,NH))
a2_.plot(xs,cr[NH-6:],color=GRY,lw=2.2,marker='o',ms=4,label='实际')
fx=list(range(NH-1,NH+4))
a2_.plot(fx,[cr[-1]]+[v*100 for v in S['basePathCR']],color=TEAL,lw=2.2,ls='--',label='基准')
cols={'mild':AMB,'mid':RED,'severe':VIO}
for s in S['scn']: a2_.plot(fx,[cr[-1]]+[v*100 for v in s['path']],color=cols[s['id']],lw=2.2,label=s['name'])
a2_.axhline(15.0,color=RED,ls=':',lw=1.4); a2_.text(NH-6,15.08,'内部预警线 15.0%',fontsize=8,color=RED)
a2_.set_xticks(list(range(NH-6,NH+4))); a2_.set_xticklabels(qs[NH-6:NH+4],rotation=40,fontsize=8); a2_.set_ylabel('资本代理比率（%）',fontsize=9)
a2_.set_title('资本代理比率：基准与三种情景',fontsize=10,color=NAVY,loc='left'); clean(a2_); a2_.legend(fontsize=7.6,frameon=False,loc='lower left',ncol=2)
plt.tight_layout(); plt.savefig('fig/fig3_trend.png',dpi=220,facecolor='white'); plt.close()

# ---- fig4 CSM 瀑布 ----
c=H[NH-1]; vals=[('期初',c['csmO']),('新业务',c['csmNew']),('利息累积',c['csmAcc']),('经验调整',c['csmAdj']),('释放',-c['csmRel']),('期末',c['csm'])]
fig,ax=plt.subplots(figsize=(7.4,3.6)); cum=0; xs=range(len(vals)); lo=c['csmO']/1e4-0.6
for i,(n,v) in enumerate(vals):
    v/=1e4
    if n in('期初','期末'): ax.bar(i,v-lo,bottom=lo,color=NAVY,width=.55); ax.text(i,v+0.04,f'{v:.2f}',ha='center',fontsize=9,fontweight='bold',color=NAVY); cum=v
    else:
        b=cum if v>=0 else cum+v; ax.bar(i,abs(v),bottom=b,color=GRN if v>=0 else RED,width=.55); ax.text(i,max(cum,cum+v)+0.04,('+' if v>=0 else '−')+f'{abs(v):.2f}',ha='center',fontsize=9,color=GRN if v>=0 else RED,fontweight='bold'); cum+=v
ax.set_xticks(list(xs)); ax.set_xticklabels([v[0] for v in vals],fontsize=9); ax.set_ylim(lo,c['csmO']/1e4+1.9); ax.set_ylabel('亿元（纵轴已截断）',fontsize=9)
ax.set_title('2026Q3 CSM 变动桥（全公司）',fontsize=10,color=NAVY,loc='left'); clean(ax); plt.tight_layout(); plt.savefig('fig/fig4_csm.png',dpi=220,facecolor='white'); plt.close()

# ---- fig5 情景 ----
fig,(a1,a2_)=plt.subplots(1,2,figsize=(10,3.5),gridspec_kw={'width_ratios':[1,1.1]})
names=['基准']+[s['name'] for s in S['scn']]; ends=[S['scn'][0]['base']['cr']*100]+[s['scn']['cr']*100 for s in S['scn']]; cs=[TEAL,AMB,RED,VIO]
bars=a1.bar(names,ends,color=cs,width=.55); a1.axhline(15.0,color=RED,ls=':',lw=1.4); a1.text(3.45,15.2,'预警线 15.0%',fontsize=8,color=RED,ha='right')
for b,v in zip(bars,ends): a1.text(b.get_x()+b.get_width()/2,v-1.1,f'{v:.2f}%',ha='center',va='top',fontsize=9.5,fontweight='bold',color='white')
a1.set_ylim(6,17.5); a1.set_ylabel('期末资本代理比率（%，纵轴自 6 起）',fontsize=9); a1.set_title('各情景期末资本比率',fontsize=10,color=NAVY,loc='left'); clean(a1)
mid=[s for s in S['scn'] if s['id']=='mid'][0]; parts=[p for p in mid['parts']]; nm=[p['name'] for p in parts]; v=[p['cr']*100 for p in parts]
a2_.barh(nm[::-1],v[::-1],color=[RED if x<0 else GRN for x in v[::-1]],height=.5)
for i,x in enumerate(v[::-1]): a2_.text(x-0.05 if x<0 else x+0.03,i,f'{x:+.2f} pp',va='center',ha='right' if x<0 else 'left',fontsize=9)
a2_.set_xlim(-2.9,0.6); a2_.set_title('中度压力下的单因子拆解（资本比率）',fontsize=10,color=NAVY,loc='left'); clean(a2_); a2_.grid(axis='x',color='#E8EDF5'); a2_.grid(axis='y',visible=False)
plt.tight_layout(); plt.savefig('fig/fig5_scn.png',dpi=220,facecolor='white'); plt.close()

# ---- fig6 回测 ----
bt=S['backtest']['claims']; fig,ax=plt.subplots(figsize=(7.4,3.4)); import numpy as np
x=np.arange(len(bt)); ax.bar(x-.18,[b['a']/1e4 for b in bt],.36,color=NAVY,label='实际'); ax.bar(x+.18,[b['f']/1e4 for b in bt],.36,color=AMB,label='预测（仅用 2025Q3 及以前数据）')
for i,b in enumerate(bt): ax.text(i+.18,b['f']/1e4+.15,f"{b['e']*100:+.1f}%",ha='center',fontsize=9,color=RED if abs(b['e'])>.05 else '#4A5568',fontweight='bold')
ax.set_xticks(x); ax.set_xticklabels([b['q'] for b in bt]); ax.set_ylim(8,13.6); ax.set_ylabel('赔款（亿元，纵轴自 8 起）',fontsize=9); ax.legend(frameon=False,fontsize=8.5,loc='upper left',ncol=2)
clean(ax); plt.tight_layout(); plt.savefig('fig/fig6_backtest.png',dpi=220,facecolor='white'); plt.close()
print('done')

# ---- fig_ui 原型界面 2x2 拼图 ----
from PIL import Image
tiles=[('shots/s2_cockpit.png','① 经营驾驶舱'),('shots/s3_quality.png','② 数据质检台'),('shots/s5_scenario.png','③ 情景压力台'),('shots/s6_ai.png','④ AI 评论与问答')]
W,Hh=1200,720; g=24
canvas=Image.new('RGB',(W*2+g*3,Hh*2+g*3),'white')
for i,(p,_) in enumerate(tiles):
    im=Image.open(p).convert('RGB').resize((W,Hh),Image.LANCZOS)
    canvas.paste(im,(g+(i%2)*(W+g),g+(i//2)*(Hh+g)))
canvas.save('fig/fig_ui.jpg',quality=88,optimize=True)
