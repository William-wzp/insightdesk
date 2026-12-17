#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成《慧报 InsightDesk》产品方案与原型验证报告（.docx）。数字全部来自 data/stats.json 与预录缓存。"""
import json, sys, os
sys.path.insert(0, os.path.expanduser('~/.workbuddy/skills/workbuddy-docx/scripts'))
from docx.shared import Pt, RGBColor, Cm, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from make_docx import DocxBuilder, set_run_font, shade_cell, THEME

HERE = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(HERE, '..', 'data', 'stats.json'), encoding='utf-8'))
H = S['hist']; C = H[14]; Y = H[10]
yi = lambda v: f'{v/1e4:.2f}'
NAVY = RGBColor(0x1F, 0x4E, 0x79); GREY = RGBColor(0x5A, 0x65, 0x7A); TXT = RGBColor(0x22, 0x22, 0x22)

b = DocxBuilder(); doc = b.doc
sec = doc.sections[0]
sec.left_margin = sec.right_margin = Cm(2.3); sec.top_margin = Cm(2.2); sec.bottom_margin = Cm(2.0)
st = doc.styles['Normal']; st.paragraph_format.line_spacing = 1.35; st.paragraph_format.space_after = Pt(4)
st.font.name = 'Calibri'; st.font.size = Pt(10.5)
_rf = st.element.get_or_add_rPr().find(qn('w:rFonts'))
if _rf is None:
    _rf = OxmlElement('w:rFonts'); st.element.get_or_add_rPr().append(_rf)
_rf.set(qn('w:eastAsia'), '微软雅黑')
for nm in ['List Bullet', 'List Number']:
    doc.styles[nm].paragraph_format.line_spacing = 1.35; doc.styles[nm].paragraph_format.space_after = Pt(2)

def P(text, bold_lead=None, size=10.5, color=TXT, align=None, after=4, indent=True):
    p = doc.add_paragraph(); pf = p.paragraph_format; pf.space_after = Pt(after)
    if indent: pf.first_line_indent = Cm(0.74)
    if align: p.alignment = align
    if bold_lead:
        r = p.add_run(bold_lead); set_run_font(r, size=size, color=NAVY, bold=True)
    r = p.add_run(text); set_run_font(r, size=size, color=color)
    return p
HEADS = []
# 标题样式：去掉主题字体引用，统一为 微软雅黑/Calibri + 深蓝，保证导航窗格与目录一致
for _lv, _sz in {1: 17, 2: 13.5, 3: 11.5}.items():
    _st = doc.styles[f'Heading {_lv}']; _st.font.size = Pt(_sz); _st.font.bold = True; _st.font.color.rgb = NAVY; _st.font.name = 'Calibri'
    _rp = _st.element.get_or_add_rPr(); _rf = _rp.find(qn('w:rFonts'))
    if _rf is None: _rf = OxmlElement('w:rFonts'); _rp.insert(0, _rf)
    for _a in list(_rf.attrib):
        if 'Theme' in _a: del _rf.attrib[_a]
    for _k, _v in [('ascii', 'Calibri'), ('hAnsi', 'Calibri'), ('eastAsia', '微软雅黑')]: _rf.set(qn('w:' + _k), _v)
    _pp = _st.element.get_or_add_pPr()
    if _pp.find(qn('w:outlineLvl')) is None:
        _ol = OxmlElement('w:outlineLvl'); _ol.set(qn('w:val'), str(_lv - 1)); _pp.append(_ol)
def Hd(text, lv=1, toc=True):
    if toc and lv <= 2: HEADS.append((text, lv))
    p = doc.add_paragraph(style=f'Heading {lv}' if toc else 'Normal'); pf = p.paragraph_format
    pf.space_before = Pt({1: 18, 2: 11, 3: 8}[lv]); pf.space_after = Pt({1: 8, 2: 5, 3: 3}[lv]); pf.keep_with_next = True
    pf.line_spacing = 1.2
    r = p.add_run(text); set_run_font(r, size={1: 17, 2: 13.5, 3: 11.5}[lv], color=NAVY, bold=True)
    if lv == 1:
        pPr = p._p.get_or_add_pPr(); bd = OxmlElement('w:pBdr'); bt = OxmlElement('w:bottom')
        for k, v in [('val', 'single'), ('sz', '8'), ('space', '4'), ('color', '2563EB')]: bt.set(qn('w:' + k), v)
        bd.append(bt); pPr.append(bd)
    return p
def Bul(items, size=10.5):
    for it in items:
        p = doc.add_paragraph(style='List Bullet')
        if isinstance(it, tuple):
            r = p.add_run(it[0]); set_run_font(r, size=size, color=NAVY, bold=True); r = p.add_run(it[1]); set_run_font(r, size=size, color=TXT)
        else:
            r = p.add_run(it); set_run_font(r, size=size, color=TXT)
def Num(items, size=10.5):
    for it in items:
        p = doc.add_paragraph(style='List Number'); r = p.add_run(it); set_run_font(r, size=size, color=TXT)
def Img(path, width_cm=15.2, cap=None):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after = Pt(2); p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(os.path.join(HERE, path), width=Cm(width_cm))
    if cap:
        q = doc.add_paragraph(); q.alignment = WD_ALIGN_PARAGRAPH.CENTER; q.paragraph_format.space_after = Pt(9)
        r = q.add_run(cap); set_run_font(r, size=9, color=GREY)
def cell_border(cell, color='C9D2E3'):
    tcPr = cell._tc.get_or_add_tcPr(); b_ = OxmlElement('w:tcBorders')
    for e in ['top', 'left', 'bottom', 'right']:
        el = OxmlElement('w:' + e)
        for k, v in [('val', 'single'), ('sz', '4'), ('space', '0'), ('color', color)]: el.set(qn('w:' + k), v)
        b_.append(el)
    tcPr.append(b_)
def Tbl(headers, rows, widths=None, size=9, caption=None, align_right=()):
    if caption:
        q = doc.add_paragraph(); q.paragraph_format.space_before = Pt(6); q.paragraph_format.space_after = Pt(3); q.paragraph_format.keep_with_next = True
        r = q.add_run(caption); set_run_font(r, size=9.5, color=GREY, bold=True)
    t = doc.add_table(rows=1, cols=len(headers)); t.alignment = WD_TABLE_ALIGNMENT.CENTER; t.autofit = False
    for i, h in enumerate(headers):
        c = t.rows[0].cells[i]; c.text = ''; pp = c.paragraphs[0]; pp.paragraph_format.space_after = Pt(0); pp.paragraph_format.line_spacing = 1.2
        r = pp.add_run(h); set_run_font(r, size=size, color=RGBColor(255, 255, 255), bold=True); shade_cell(c, '1F4E79'); cell_border(c, '1F4E79')
    for ri, row in enumerate(rows):
        cs = t.add_row().cells
        for i, v in enumerate(row):
            cs[i].text = ''; pp = cs[i].paragraphs[0]; pp.paragraph_format.space_after = Pt(0); pp.paragraph_format.line_spacing = 1.25
            if i in align_right: pp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            r = pp.add_run(str(v)); set_run_font(r, size=size, color=TXT)
            if ri % 2 == 1: shade_cell(cs[i], 'F2F6FC')
            cell_border(cs[i])
    if widths:
        for row in t.rows:
            for i, w in enumerate(widths): row.cells[i].width = Cm(w)
    # 小表整体不跨页：除最后一行外，所有行内段落 keep_with_next
    if len(rows) <= 6:
        for row in t.rows[:-1]:
            for c in row.cells:
                for pp in c.paragraphs: pp.paragraph_format.keep_with_next = True
    # 表头行不跨页拆分 / 重复表头
    trPr = t.rows[0]._tr.get_or_add_trPr(); th = OxmlElement('w:tblHeader'); th.set(qn('w:val'), 'true'); trPr.append(th)
    for row in t.rows:
        trPr = row._tr.get_or_add_trPr(); cs_ = OxmlElement('w:cantSplit'); cs_.set(qn('w:val'), 'true'); trPr.append(cs_)
    sp = doc.add_paragraph(); sp.paragraph_format.space_after = Pt(4); sp.paragraph_format.line_spacing = 0.6
    return t
def Callout(title, text, fill='EAF1FA', edge='2563EB'):
    t = doc.add_table(rows=1, cols=1); t.alignment = WD_TABLE_ALIGNMENT.CENTER; c = t.rows[0].cells[0]; c.width = Cm(16.0); shade_cell(c, fill)
    tcPr = c._tc.get_or_add_tcPr(); bd = OxmlElement('w:tcBorders')
    for e, sz, col in [('left', '36', edge), ('top', '4', fill), ('bottom', '4', fill), ('right', '4', fill)]:
        el = OxmlElement('w:' + e)
        for k, v in [('val', 'single'), ('sz', sz), ('space', '0'), ('color', col)]: el.set(qn('w:' + k), v)
        bd.append(el)
    tcPr.append(bd); c.text = ''
    trPr = t.rows[0]._tr.get_or_add_trPr(); cs_ = OxmlElement('w:cantSplit'); cs_.set(qn('w:val'), 'true'); trPr.append(cs_)
    p = c.paragraphs[0]; p.paragraph_format.space_after = Pt(2); p.paragraph_format.space_before = Pt(3); p.paragraph_format.line_spacing = 1.35
    r = p.add_run(title + '  '); set_run_font(r, size=10.5, color=NAVY, bold=True); r = p.add_run(text); set_run_font(r, size=10.5, color=TXT)
    sp = doc.add_paragraph(); sp.paragraph_format.space_after = Pt(4); sp.paragraph_format.line_spacing = 0.6

def field(par, instr, size=9, color=GREY):
    r = par.add_run(); set_run_font(r, size=size, color=color)
    a = OxmlElement('w:fldChar'); a.set(qn('w:fldCharType'), 'begin'); r._r.append(a)
    i = OxmlElement('w:instrText'); i.set(qn('xml:space'), 'preserve'); i.text = instr; r._r.append(i)
    s = OxmlElement('w:fldChar'); s.set(qn('w:fldCharType'), 'separate'); r._r.append(s)
    t = OxmlElement('w:t'); t.text = '1'; r._r.append(t)
    e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), 'end'); r._r.append(e)

# ===================== 封面 =====================
def cp(text, size, color=NAVY, bold=False, before=0, after=6, align=WD_ALIGN_PARAGRAPH.LEFT):
    p = doc.add_paragraph(); p.alignment = align; p.paragraph_format.space_before = Pt(before); p.paragraph_format.space_after = Pt(after); p.paragraph_format.line_spacing = 1.25
    r = p.add_run(text); set_run_font(r, size=size, color=color, bold=bold); return p
cp('', 10, before=40)
cp('保险 × 人工智能  课程作业', 11.5, GREY, False, 0, 16)
cp('慧报 InsightDesk', 34, NAVY, True, 0, 4)
cp('保险管理报表智能工作台', 22, NAVY, True, 0, 14)
cp('从取数、质检、预测到评论与签发：一个“算写分离、证据先行、人在回路”的端到端产品方案及原型验证', 12.5, TXT, False, 0, 28)
p = doc.add_paragraph(); p.paragraph_format.space_after = Pt(4)
pPr = p._p.get_or_add_pPr(); bd = OxmlElement('w:pBdr'); bt = OxmlElement('w:top')
for k, v in [('val', 'single'), ('sz', '12'), ('space', '1'), ('color', '2563EB')]: bt.set(qn('w:' + k), v)
bd.append(bt); pPr.append(bd)
for k, v in [('作者', '＿＿＿＿＿＿＿＿（请填写姓名 / 学号）'), ('课程', '保险 × 人工智能'), ('日期', '2026 年 11 月'), ('配套交付', '可交互产品原型（InsightDesk.html）·  课堂展示页（慧报InsightDesk-课堂展示.html）')]:
    q = doc.add_paragraph(); q.paragraph_format.space_after = Pt(3)
    r = q.add_run(k + '　'); set_run_font(r, size=10.5, color=GREY, bold=True); r = q.add_run(v); set_run_font(r, size=10.5, color=TXT)
cp('', 10, before=30)
cp('说明：本报告中的所有经营数据均来自虚构公司的合成数据，仅用于验证产品流程与方法，不代表任何真实保险公司的经营情况。', 9, GREY)
doc.add_page_break()

# ===================== 摘要 + 目录 =====================
Hd('摘要', 1)
P('保险公司的管理报表正面临三重压力：会计与监管口径更细（新保险合同准则、偿二代二期）；管理层不再只要事后数字，还要前瞻判断；而取数、对账、写评论、复核这条链路仍大量依赖人工和电子表格。直接把大模型接入这条链路并不安全：它可能写出行文流畅但数字有误的评论，也很难留下可审计的痕迹。', indent=True)
P('本报告提出并实现了「慧报 InsightDesk」：一个面向精算与财务团队的管理报表工作台。其核心设计是“算写分离”：所有数字由确定性引擎计算；大模型只能依据带编号的证据包写作和回答，每一句话都必须通过引用校验（编号存在、数字与证据一致），未通过则重写、拦截或降级，超出授权范围则受控拒答。数据异常不自动修正，只给出打标的暂估值；最终由分析师复核、精算与财务负责人签发，全程留痕。', indent=True)
P(f'我们用一家虚构的寿险公司（4 个险种 × 4 个区域 × 15 个季度，共 {S["nrec"]} 条记录）搭建了可交互原型并做了验证：5 类规则共执行 1,903 次校验，植入的 6 处数据问题全部命中、无误报；2026Q3 赔款同比增加 {yi(S["drivers"]["total"])} 亿元，被拆解为业务规模、死亡率、趋势与严重度及其他因素；温和、中度、极端三种压力情景下，期末资本代理比率分别降至 14.43%、12.89% 和 8.68%；混元 HY4 生成的 18 份评论、问答与异常判断全部通过引用校验，其中 1 次因缺少引用被拦截，重写后通过。', indent=True)
P('报告同时如实说明了方法的边界：数据为合成数据，保险机制被简化，校验器只能保证“数字与引用无误”，不能保证“表述恰当”。最后给出面向中国市场的适配要点与分阶段落地路线。', indent=True)
kw = doc.add_paragraph(); kw.paragraph_format.space_before = Pt(4)
r = kw.add_run('关键词　'); set_run_font(r, size=10, color=NAVY, bold=True)
r = kw.add_run('保险管理报表；大模型；证据约束；引用校验；情景压力测试；新保险合同准则；偿二代二期'); set_run_font(r, size=10, color=TXT)
doc.add_page_break()
TOC_ANCHOR = Hd('目  录', 1, toc=False)
TOC_ANCHOR.paragraph_format.space_before = Pt(0)
TOC_P = doc.add_paragraph()   # 目录占位段：由 build 后处理插入 TOC 域
doc.add_page_break()

# ===================== 1 背景与问题 =====================
Hd('1  背景与问题', 1)
Hd('1.1  管理报表为什么越来越难做', 2)
P('管理报表是保险公司内部最重要的“仪表盘”：它回答保费是否达成、赔付是否恶化、准备金与合同服务边际（CSM）如何变动、资本是否充足。过去，这份报表以事后汇总为主，口径相对稳定。现在有三件事同时改变了它的难度：')
Bul([('口径更细。', '企业会计准则第 25 号——保险合同（财会〔2020〕20 号）要求以合同组为基础计量，并在每个资产负债表日调整合同服务边际、在后续服务期内摊销；有利的精算假设调整不得直接计入当期损益。境内外同时上市等企业自 2023 年 1 月 1 日起执行，其他执行企业会计准则的企业自 2026 年 1 月 1 日起执行。报表里因此多了一张必须解释的“CSM 变动表”。[1][2]'),
     ('监管更严。', '偿二代二期自 2022 年一季度起执行，偿付能力达标需同时满足核心偿付能力充足率不低于 50%、综合偿付能力充足率不低于 100%、风险综合评级不低于 B 类三项。据金融监管总局数据，行业综合偿付能力充足率已由 2021 年末的 232% 降至 2024 年三季度末的 197%，核心偿付能力充足率由 220% 降至 135%，资本变化需要被及时、清楚地解释。[3][4][5]'),
     ('期望更高。', '管理层不再满足于“发生了什么”，而希望同时看到“为什么”和“如果……会怎样”，也就是归因与情景。')])
Hd('1.2  现有流程的四个断点', 2)
P('把一次季度管理报表拆开，通常是下面四步。每一步都有明确的人工瓶颈：')
Tbl(['环节', '典型做法', '痛点', '后果'],
    [['① 取数与对账', '从保单、理赔、精算、总账四类系统导出表格，手工拼接并核对', '口径不一、期间错位、缺失与离群值靠肉眼发现', '错账进入后续环节，越晚发现越贵'],
     ['② 预测与归因', '在电子表格中套公式，另做一份归因说明', '模型和说明分离，换一个假设就要重做', '管理层要的“如果……会怎样”来不及回答'],
     ['③ 撰写评论', '分析师写文字，再人工回填数字', '耗时、风格不一，数字与图表容易对不上', '报告出具后才发现口径或数字错误'],
     ['④ 复核与发布', '邮件往返、版本混乱', '谁改了什么、依据是什么，难以追溯', '审计与监管问询时难以举证']],
    widths=[2.6, 4.6, 4.6, 4.2], caption='表 1-1  管理报表四个环节的断点')
Hd('1.3  把大模型直接放进来为什么不行', 2)
P('最直观的想法是“让大模型读报表、写评论”。但在财务报告场景，这有两个硬伤：')
Bul([('数字幻觉。', '模型擅长写出读起来合理的句子，却可能把 40.5% 写成 41.5%，或者给出证据里根本没有的原因。财务报表里一个错的数字，成本远高于十句漂亮的话。'),
     ('不可审计。', '如果无法回答“这句话的依据是什么”，评论就不能被复核，也就无法承担签发责任。')])
Callout('我们的设计命题', '让 AI 写，但不让 AI 算；让 AI 快，但不让 AI 不可查。——数字由引擎负责，句子由模型负责，每一句都必须能回溯到一条编号证据。')
Hd('1.4  本报告回答什么、怎么回答', 2)
P('本报告围绕三个问题展开：（1）这样的产品应该为谁解决什么问题，边界在哪里；（2）如何用工程手段把“AI 可信地参与报表”落到可运行的设计；（3）在合成数据上，这个设计的实际表现与局限是什么。我们先给出产品定义与方案设计（第 2、3 章），再用可交互原型做验证（第 4 章），随后讨论中国场景适配（第 5 章）、风险与局限（第 6 章）和落地路线（第 7 章），第 8 章给出结论。')

# ===================== 2 产品定义 =====================
Hd('2  产品定义', 1)
Hd('2.1  用户与场景', 2)
Tbl(['角色', '核心诉求', '在产品中的动作'],
    [['精算分析师', '快速确认数据可信，解释赔付与 CSM 变动', '查看质检结果、调查异常、追问归因、拖动情景因子'],
     ['财务报表经理', '口径一致、对得上总账，按时出报告', '核对跨系统差异、复核评论、签发导出'],
     ['管理层', '一页看懂经营、风险与前瞻', '浏览驾驶舱、向系统提问、查看情景简报'],
     ['模型风险 / 内审', '知道每个数字和每句话从哪来', '查阅证据、校验明细、审计日志']],
    widths=[3.0, 5.6, 7.4], caption='表 2-1  目标用户与关键动作')
Hd('2.2  四条设计原则', 2)
Bul([('算写分离。', '校验、预测、归因、情景全部由确定性代码完成，结果可复算。大模型不参与任何数值计算。'),
     ('证据先行。', '大模型只能看到“证据包”——一组带编号的事实（如 [E2] 赔付率 40.5%，较去年同期 37.0%）。每一句输出必须标注依据的编号。'),
     ('受控修复。', '发现缺失或离群值时，系统用可解释的规则给出“暂估值”，并全部打标；不静默覆盖，是否接受由分析师决定。'),
     ('人在回路，责任不转移。', 'AI 只做起草与检索，复核、批准与签发仍由精算与财务负责人完成，操作全程写入审计日志。')])
Hd('2.3  功能范围', 2)
Tbl(['模块', '作用'],
    [['智能生成', '端到端流水线：接入 → 质检 → 预测 → 归因 → 叙事 → 校验 → 复核'],
     ['经营驾驶舱', '五项核心指标、趋势与预测区间、区隔热力图、AI 洞察；可按险种、区域筛选'],
     ['数据质检台', '5 类规则、异常清单、证据信号与受控暂估、AI 初步判断；接受 / 退回 / 升级'],
     ['CSM 变动桥', '期初 → 期末的瀑布与滚动对账；原始数据与暂估后数据对照'],
     ['情景压力台', '五个冲击因子拖动实时重算，基准与情景对比、单因子拆解、预警线'],
     ['AI 评论与问答', '逐句带证据的评论、对话式问数、校验器实验室（可手动“制造幻觉”）'],
     ['复核与发布', '待办队列、审计日志；存在未处理高风险项时禁止签发']],
    widths=[3.0, 13.0], caption='表 2-2  七个功能模块')
Img('fig/fig_ui.jpg', 15.4, '图 2-1  原型主要界面（左上起：经营驾驶舱、数据质检台、情景压力台、AI 评论与问答）')
Hd('2.4  明确不做什么', 2)
Bul(['不替代精算估值系统，也不重新计算 IFRS 17 / 新准则下的完整负债；原型只承接估值之后的“管理报表”。',
     '不自动改账。任何暂估只在报表层生效并打标，源系统数据保持原样。',
     '不输出监管口径的偿付能力结论；原型中的“资本代理比率”只是演示用的合成指标。',
     '不回答报表之外的问题。超出授权范围的提问直接受控拒答，不调用模型。'])

# ===================== 3 方案设计 =====================
Hd('3  方案设计', 1)
Hd('3.1  总体架构', 2)
P('整体分为五层：数据层把四个来源系统统一到“产品 × 区域 × 季度”的口径；引擎层完成质检、预测归因与情景计算；证据层把引擎结果固化为带编号的事实；AI 层在证据约束下写作，并由校验器把关；治理层负责复核、签发与留痕（图 3-1）。')
Img('fig/fig1_arch.png', 13.6, '图 3-1  慧报 InsightDesk 总体架构')
Hd('3.2  数据与质检', 2)
P('原型把四类来源数据对齐到产品、区域、季度三个维度，每个“险种 × 区域”组合（下称区隔，共 16 个）每季一条记录，包含保费、赔款、准备金、新单、CSM 的滚动字段（期初、新业务、利息累积、经验调整、释放、期末）以及驱动变量。质检共 5 类规则（表 3-1）：')
Tbl(['规则', '检查内容', '触发条件'],
    [['R1 完整性', '保费、赔款、新单、准备金等关键字段不得为空', '字段为空'],
     ['R2 异常值', '分险种分区域的赔付率与自身历史比较', '稳健 Z 分数 > 8，或赔付率 > 100%'],
     ['R3 CSM 滚动对账', '期初 + 新业务 + 利息累积 + 经验调整 − 释放 = 期末', '偏差超过期末的 0.05%'],
     ['R4 跨系统对账', '保单系统保费与财务总账保费', '差异 > 1%；相邻季度反向冲销则提示“疑似跨期”'],
     ['R5 准备金突变', '准备金季度环比变动', '绝对值 > 12%']],
    widths=[3.2, 8.0, 4.8], caption='表 3-1  质检规则')
P('命中异常后，系统做两件事：一是给出“暂估值”（缺失赔款按同区隔历史中位赔付率、缺失新单取相邻季度均值、期末 CSM 按滚动公式回算），并全部打标；二是把证据信号（如“规则命中”“历史分位极端”“相邻季度反向冲销”）整理成强度指标，供分析师优先排序。暂估只改变报表层，不改变原始数据。')
Hd('3.3  预测与归因', 2)
P('预测不使用黑箱模型，而是“回归 + 会计恒等式”：对 16 个区隔分别回归新业务件数（含季节项，平均拟合优度 R² = 0.85）和赔付率（对死亡率指数与时间趋势回归，平均 R² = 0.56，区间 0.30–0.80，拟合程度中等，所以预测区间不可忽略）；其余项（保费、准备金、CSM 滚动、资本）按与数据生成口径一致的恒等式逐季推演，因此预测结果在代数上自洽、可逐项复算。每个区隔的赔款还会给出约 90% 的预测区间。')
P('归因采用线性贡献分解，把赔款同比变化拆为：业务规模（保费变化 × 去年赔付率）、死亡率变化（回归系数 × 死亡率指数变化）、趋势与严重度、其他（残差）。这种拆法简单，但每一项都能复算，也恰好适合写进评论。')
Hd('3.4  情景引擎', 2)
P('情景台提供五个冲击因子：死亡率、退保率、折现率、新业务增速、理赔严重度。引擎把冲击作用于预测假设后整体重算，并采用“单因子逐个施加 + 交互项”的方式拆解影响：交互项 = 联合冲击的总效应 − 各单因子效应之和，从而保证拆解加总后与总影响一致。原型同时设置了一条内部预警线（资本代理比率 15.0%），击穿时页面与评论同时告警。')
Hd('3.5  AI 层：证据约束与引用校验', 2)
P('这是整个产品最关键的一层（流程见图 3-2），由四个部件构成：')
Bul([('证据包。', '引擎把结果写成编号事实 [E1]…[E13]，情景下再增加 [S1]…[S5]。例如 [E4] 赔款较去年同期增加 1.74 亿元：业务规模贡献 0.78 亿元，死亡率变化贡献 0.61 亿元，趋势与严重度贡献 0.02 亿元，其他因素 0.33 亿元。'),
     ('受约束的提示词。', '系统提示词规定：每句末尾标注证据编号；句中数字必须与所引证据完全一致，不得自行计算或改写；证据没有的数字一律不得写；不得编造原因；证据不足时输出“证据不足，无法回答”。'),
     ('引用校验器。', '对模型输出逐句检查：① 引用编号是否存在；② 句中所有小数、百分比、金额是否能在所引证据中原样找到。任一不满足即判定未通过。'),
     ('意图路由与受控兜底。', '问答先按关键词把问题路由到工具（经营概览、赔付归因、CSM、资本、预测、质检、情景），只取回相关证据；没有工具命中或超出授权范围时，不调用模型，直接受控拒答并转交分析师。')])
Img('fig/fig2_guard.png', 15.2, '图 3-2  证据约束与引用校验流程')
P('模型本身不做训练或微调，我们控制的是调用方式：关闭思考模式（reasoning_effort = no_think），温度设为 0.3 以减少随机性；每次请求都附上同一段 6 条硬规则的系统提示词；要求只输出 JSON，每句话以 {"t": 句子, "e": [证据编号]} 的形式给出依据；证据不足时允许模型输出 {"fallback": true} 主动放弃，由系统转交分析师；实时调用设 60 秒超时。证据包、引用校验器与意图路由均为自写的 JavaScript 规则代码（engine/evidence.js），不依赖第三方框架，也不调用模型，因此可以离线运行、结果可复现。')
P('校验未通过时，系统把问题清单回传给模型要求重写，最多 3 次；仍未通过则拦截，降级为预录或模板结果，而降级结果也必须通过同一校验器。三种输出来源（模板、HY4 预录、HY4 实时）共用同一套校验，因此“换模型”不会改变可信度的下限。')
Hd('3.6  复核、签发与审计', 2)
P('所有待办——数据异常、评论签发、情景简报——进入同一个复核队列，状态包括待复核、已接受、已升级、已退回。签发有门槛：仍有高严重度异常未处理，或评论尚未确认时，签发按钮不可用。每次操作自动写入审计日志（时间、角色、动作、对象、备注），导出的报告附带异常处置结果与日志。')

# ===================== 4 原型验证 =====================
Hd('4  原型验证（合成数据）', 1)
Hd('4.1  数据环境', 2)
P(f'我们构造了一家虚构的多险种寿险公司：定期寿险、终身寿险、万能险、年金险四个险种，华东、华南、华北、西部四个区域，覆盖 2023Q1 至 2026Q3 共 15 个季度，合计 {S["nrec"]} 条记录。数据由带随机种子的模拟器生成（可复现），包含季节性新业务、死亡率与退保率的外生冲击、利率下行等特征，并在其中植入 6 处典型的数据问题：2 处缺失、1 处赔款离群（放大 3.2 倍）、1 处期末 CSM 与滚动不平、1 对相邻季度反向的总账差异。')
P('分险种看，2026Q3 保费最高的是年金险（10.82 亿元，占 38%），同时赔付率也最高（55.6%）；终身寿险保费 7.79 亿元、赔付率 30.5%，CSM 余额最大（24.00 亿元）；定期寿险赔付率 40.3%、万能险 27.3%。', indent=True)
Hd('4.2  质检结果', 2)
P('5 类规则共执行 1,903 次校验，命中 6 次（R1 完整性 2、R2 异常值 1、R3 CSM 对账 1、R4 跨系统对账 2、R5 准备金突变 0），明细见表 4-1。', indent=True)
P('植入的 6 处问题全部被发现，没有额外误报；240 条记录中 6 条存在问题，数据健康度（无问题记录占比）为 97.5%。需要说明的是，这只能证明“流程可行”，不能证明“检出率”：规则阈值（如 R2 的稳健 Z 分数阈值）是在这份合成数据上校准的——最初设为 5 时曾出现 3 条误报，调到 8 后消除；换到真实数据，阈值需要重新标定。')
rows = [[a['id'], a['rule'] + ' ' + a['ruleName'], f"{a['seg']} {a['q']}", a['sev'], a['detail']] for a in S['anoms']]
Tbl(['编号', '规则', '区隔 · 季度', '严重度', '说明'], rows, widths=[1.5, 3.2, 3.8, 1.5, 6.0], size=8.8, caption='表 4-1  异常清单（按严重度排序）')
Hd('4.3  2026Q3 经营结果与归因', 2)
d = S['drivers']
Tbl(['指标', '2026Q3', '去年同期', '同比变化'],
    [['保费收入（亿元）', yi(C['prem']), yi(Y['prem']), f"{(C['prem']/Y['prem']-1)*100:+.1f}%"],
     ['赔款支出（亿元）', yi(C['claims']), yi(Y['claims']), f"{(C['claims']/Y['claims']-1)*100:+.1f}%"],
     ['赔付率', f"{C['LR']*100:.1f}%", f"{Y['LR']*100:.1f}%", f"{(C['LR']-Y['LR'])*100:+.1f} pp"],
     ['准备金（亿元）', yi(C['R']), yi(Y['R']), f"{(C['R']/Y['R']-1)*100:+.1f}%"],
     ['CSM 期末（亿元）', yi(C['csm']), yi(Y['csm']), f"{(C['csm']/Y['csm']-1)*100:+.1f}%"],
     ['资本代理比率', f"{C['CR']*100:.2f}%", f"{Y['CR']*100:.2f}%", f"{(C['CR']-Y['CR'])*100:+.2f} pp"]],
    widths=[5.2, 3.6, 3.6, 3.6], caption='表 4-2  核心指标（含质检暂估；pp 为百分点）', align_right=(1, 2, 3))
P(f'赔付率较去年同期上升 3.5 个百分点。引擎给出的拆解是：赔款同比增加 {yi(d["total"])} 亿元，其中业务规模贡献 {yi(d["scale"])} 亿元、死亡率变化贡献 {yi(d["mort"])} 亿元、趋势与严重度贡献 {yi(d["trend"])} 亿元、其他因素 {yi(d["other"])} 亿元。也就是说，规模与死亡率合计解释了约八成，趋势与严重度项几乎可以忽略。历史上赔付率的峰值出现在 2026Q1（44.3%），同期死亡率指数较上年同季上升 5.1%。')
Img('fig/fig3_trend.png', 15.4, '图 4-1  左：赔付率历史、预测与约 90% 区间；右：资本代理比率在基准与三种情景下的路径')
P('资本代理比率自 2023Q1 的 16.44% 缓慢降至 15.70%，累计下降 0.74 个百分点；距 15.0% 的内部预警线只剩 0.70 个百分点缓冲（图 4-1 右）。这是驾驶舱上最需要被看见的“慢变量”风险。')
P(f'CSM 方面（图 4-2），本季期初 {yi(C["csmO"])} 亿元；新业务增加 {yi(C["csmNew"])} 亿元，利息累积增加 {yi(C["csmAcc"])} 亿元，经验调整减少 {yi(-C["csmAdj"])} 亿元，释放 {yi(C["csmRel"])} 亿元；期末 {yi(C["csm"])} 亿元。新业务贡献仅相当于释放的 {C["csmNew"]/C["csmRel"]*100:.0f}%，余额基本持平，增长要靠新业务提速。')
Img('fig/fig4_csm.png', 10.4, '图 4-2  2026Q3 CSM 变动桥（全公司，纵轴已截断）')
Hd('4.4  预测与回测', 2)
fc = H[15:]
Tbl(['季度', '保费（亿元）', '赔款（亿元）', '赔付率', '期末 CSM（亿元）', '资本代理比率'],
    [[x['q'], yi(x['prem']), yi(x['claims']), f"{x['LR']*100:.1f}%", yi(x['csm']), f"{x['CR']*100:.2f}%"] for x in fc],
    widths=[2.4, 2.8, 2.8, 2.4, 3.2, 2.8], caption='表 4-3  基准预测（2026Q4–2027Q3）', align_right=(1, 2, 3, 4, 5))
bt = S['backtest']; mp = bt['mape']
P(f'为检验预测是否“站得住”，我们做了一次留出回测：只用 2025Q3 及以前的数据拟合，预测随后四个季度，再与实际对比。平均绝对误差分别为：保费 {mp["prem"]*100:.2f}%、CSM {mp["csm"]*100:.2f}%、资本代理比率 {mp["CR"]*100:.2f}%、赔款 {mp["claims"]*100:.1f}%。前三项都很小，赔款误差明显偏大（图 4-3）。')
Img('fig/fig6_backtest.png', 12.8, '图 4-3  留出集回测：赔款的实际值与预测值（柱顶百分数为预测误差）')
P('赔款四个季度的误差全部为负（−2.1%、−7.8%、−2.9%、−7.1%），即系统性低估。原因并不神秘：回测只用到 2025Q3 为止的数据，死亡率假设取自此前四个季度的季节调整均值，而 2026 年死亡率出现了回测时点无法预知的抬升。这恰恰说明了情景台存在的意义：预测是“在既定假设下的推演”，不是对未来的承诺。同时也要看到，回测数据与预测方法同属一套合成结构，因此它验证的是流水线是否正确，而不是真实世界中的预测精度。')
Hd('4.5  压力情景', 2)
P('三种情景都在同一条基准路径上施加冲击：基准下未来 4 个季度赔款 48.90 亿元、期末 CSM 52.78 亿元、期末资本代理比率 15.54%。')
sc = S['scn']
rows = []
for s in sc:
    rows.append([s['name'], s['desc'], f"{yi(s['scn']['claims'])}（+{yi(s['scn']['claims']-s['base']['claims'])}）", f"{yi(s['scn']['csm'])}（{yi(s['scn']['csm']-s['base']['csm'])}）", f"{s['scn']['cr']*100:.2f}%", '2027Q1' if s['id'] == 'mild' else '2026Q4'])
Tbl(['情景', '冲击设定', '未来 4 季赔款（亿元）', '期末 CSM（亿元）', '期末资本比率', '首次击穿预警线'], rows,
    widths=[1.9, 4.8, 3.2, 2.9, 1.9, 1.9], size=8.8, caption='表 4-4  三种情景的结果（括号内为相对基准的变化）')
Img('fig/fig5_scn.png', 15.2, '图 4-4  左：各情景期末资本比率；右：中度压力下的单因子拆解')
P('有三点发现值得单独说明：')
Bul([('死亡率是资本比率的第一驱动。', '中度压力下，死亡率冲击单独使资本比率下降 2.23 个百分点，折现率下降 50bp 再下降 0.44 个百分点。'),
     ('退保率上升的伤害不体现在资本比率上，而体现在 CSM。', '同一情景中，退保率 +50% 对资本比率几乎没有影响（+0.02 个百分点），却使期末 CSM 减少 1.88 亿元，甚至超过死亡率冲击带来的 1.69 亿元。只盯着资本一个指标会漏掉这类风险，这也是情景台同时展示赔款、CSM、资本三个视角的原因。'),
     ('多因子叠加不是简单相加。', '极端情景下，交互项使累计赔款多增加 3.41 亿元、资本比率多下降 0.59 个百分点——单因子拆解如果不单列交互项，加总就会和总影响对不上。')])
Hd('4.6  AI 评论与问答的表现', 2)
P('我们让混元 HY4（关闭思考模式）基于证据包生成了 18 份内容：1 份基准季度评论、3 份情景简报、8 个典型问答以及 6 条异常的初步判断，并全部经过引用校验后才写入缓存。')
Tbl(['项目', '结果'],
    [['生成内容', '18 份（评论 1、情景简报 3、问答 8、异常判断 6）'],
     ['最终通过引用校验', '18 / 18'],
     ['调用与重试', '共 19 次调用；1 次（极端情景问答）因“无有效证据引用”被拦截，带问题清单重写后通过；0 次最终失败'],
     ['token 用量（本次预录）', '输入 11,608 + 输出 2,809 = 14,417'],
     ['单次耗时', '平均约 5.6 秒/次（3 路并发；19 次调用耗时累计约 106 秒，其中一次异常判断长达 28.9 秒）'],
     ['引擎重算', '全量构建（质检、拟合、预测）约 4 毫秒；情景重算约 0.4 毫秒/次']],
    widths=[4.6, 11.4], caption='表 4-5  HY4 预录与引擎性能')
P('预录结果中有三点值得记录：')
Bul([('校验器确实在起作用。', '极端情景问答第一次输出没有任何引用，被判定“无有效证据引用”，重写后四句均带编号并通过。在页面的“校验器实验室”里，把“赔付率为 40.5%”手动改成 42.2%，系统立即标红“数字 42.2 在所引用证据中找不到”并拦截。'),
     ('模型在证据不足时能保持克制。', '被问到“CSM 目前健康吗”，HY4 的回答以“证据不足以判断 CSM 是否健康”开头，随后只陈述证据中已有的拆解，没有擅自下“健康”的结论。'),
     ('越界问题被直接拒答。', '“明年股市会涨吗？”不会被送到模型：路由器判定超出授权范围，页面显示受控兜底并转交分析师。开发中我们发现，最初的关键词路由曾因“明年”二字把这个问题错配给预测工具，后来增加越界词表才修正。这说明关键词路由本身是脆弱的（见第 6 章）。')])
Callout('校验器的盲区', '问答中有一句为“新业务 1.20 亿元，低于释放 0.26 亿元”。数字全部与证据一致，所以通过了校验，但“低于释放 0.26 亿元”读起来容易让人误以为 1.20 低于 0.26。引用校验保证的是“数字与引用不出错”，并不保证“表述不引起误解”，后者仍需要人工复核和更强的语义校验。', fill='FFF6E0', edge='E8A317')

# ===================== 5 中国场景适配 =====================
Hd('5  中国场景适配', 1)
Hd('5.1  新保险合同准则', 2)
P('新准则把 CSM 变成了管理报表里必须解释的核心项目，这正是原型“CSM 变动桥”与“滚动对账”规则的由来：期初、新业务、利息累积、经验调整、释放、期末的每一段都应能说清来源。落地到真实公司，原型需要补齐三件事：按合同组（含组合、年度队列）而不是产品×区域来计量；区分不同类型合同的计量模型（如一般模型、浮动收费法、保费分配法）；把“假设变更调整 CSM”与“经验差异计入损益”两类变动分开呈现。原型目前只用“经验调整”一项做了简化表达。')
Hd('5.2  偿二代二期', 2)
P('原型里的“资本代理比率”和 15.0% 预警线只是演示用的合成指标。真实场景应对接实际资本、最低资本，分别监控核心与综合偿付能力充足率，并纳入风险综合评级。更重要的是流程价值：季度偿付能力报告的数字变动解释、资本压力情景的敏感性说明，都是“有固定口径、需要逐句可溯源”的写作任务，恰好是证据约束写作最能发挥的地方。')
Hd('5.3  数据与模型合规', 2)
Bul(['数据：生产环境部署在企业内网或私有云，数据不出企业边界；证据包只携带汇总口径的事实，不含个人信息。',
     '模型：经企业网关调用，留存提示词、证据包、输出与校验结果以备审计。是否需要备案或评估由合规部门按届时规定确认，本报告不对具体法规条款作合规结论。',
     '责任：评论由精算与财务负责人签发，AI 辅助不改变责任归属。'])
Hd('5.4  一个值得验证的产品假设', 2)
P('新准则对更多公司自 2026 年起生效，报表口径切换期的人力压力会集中出现；而中小险企的精算与财务人手相对紧张。我们据此提出一个需要在真实客户访谈中验证的假设：对这类机构，“质检与对账自动化 + 可溯源的评论起草”比“更精准的预测模型”更早产生价值。这是推断而不是已验证的结论。')

# ===================== 6 风险与局限 =====================
Hd('6  风险、控制与局限', 1)
Hd('6.1  失效模式与对应控制', 2)
Tbl(['层', '可能的失效', '本产品的控制'],
    [['数据', '缺失、离群、跨期、口径不一致', '5 类规则；暂估打标不静默覆盖；异常强制进入复核队列'],
     ['预测', '外推失真、对冲击不敏感', '回测、预测区间、情景台；预测显式标注为“基准假设下的推演”'],
     ['归因', '把线性贡献当成因果', '界面与报告注明“贡献分解”；评论用“数据显示”“可能”限定'],
     ['叙事', '数字对不上、无依据的原因、过度自信', '证据包约束；逐句引用校验；失败重写与降级；人工签发'],
     ['问答', '答非所问、越界回答', '意图路由取证；越界受控拒答；展示送给模型的证据与提示词'],
     ['流程', '绕过复核直接发布', '高风险未处理时禁止签发；审计日志自动留痕']],
    widths=[2.2, 5.4, 8.4], caption='表 6-1  失效模式与控制')
Hd('6.2  局限', 2)
Bul([('数据是合成的。', '检出率、回测误差、情景结果都只说明流程成立，不代表真实世界的精度或业务收益。'),
     ('保险机制被大幅简化。', '没有合同组、风险调整、再保险、分红险浮动收费法；资本代理比率不是偿付能力口径。'),
     ('预测是回归而非机器学习，归因是线性分解。', '这是有意的取舍：优先可复算与可解释。若换成更复杂的模型，需要同时引入更强的解释与验证手段。'),
     ('校验器只验证数字与引用。', '不能发现遗漏、重点偏移、因果夸大或前述“表述含混”的情形。'),
     ('路由是关键词规则。', '易受措辞影响，生产环境应改为意图分类加白名单，并持续用真实提问做评测。'),
     ('评测样本小、预录非现场。', '18 份内容不足以估计稳定的通过率；预录结果是真实调用的产物，但不等同于现场生成的分布。')])

# ===================== 7 落地路线 =====================
Hd('7  落地路线与度量', 1)
Tbl(['阶段', '做什么', '退出标准'],
    [['0  影子运行（1–2 个季度）', '只读接入真实数据，与人工报表并行生成，不进入正式流程', '质检结果与人工发现一致；归因数字与人工口径对得上'],
     ['1  辅助起草', '分析师使用质检台与评论草稿，人工逐句确认；打通与总账、估值系统的对账', '评论人工改写率持续下降；无引用错误流入正式报告'],
     ['2  嵌入流程', '复核、签发、日志接入内部审批；开放受限的对话问数', '周期缩短且差错率不升高；审计无重大发现'],
     ['3  扩展', '扩展到偿付能力报告说明、监管问询的数字溯源等任务', '模型风险委员会通过独立评审']],
    widths=[3.6, 7.0, 5.4], caption='表 7-1  分阶段落地')
P('度量上建议同时看“效率”和“可信”两类指标：', indent=False)
Bul(['效率：报表出具周期、对账与写评论的人工小时、重复性问数的响应时间。',
     '可信：校验拦截率与重写次数、人工改写率、签发后更正数、审计发现数、越界提问的拒答率。'])
P('责任分工上建议沿用“编制—复核—批准”分离：分析师起草与处理异常，精算负责人复核分析与评论，财务负责人批准签发，模型风险与内审独立监督提示词、校验与评测。AI 不进入任何一个“批准”环节。')

# ===================== 8 结论 =====================
Hd('8  结论', 1)
P('管理报表的难点不在“写”，而在“可信”。我们的回答是把可信拆成两半：数字交给确定性引擎，保证可复算；句子交给大模型，但必须逐句挂证据、过校验，不过就重写、拦截或拒答；所有异常、评论和情景都进入同一个复核与审计闭环，责任仍由精算与财务承担。')
P('在一家虚构寿险公司的合成数据上，这套设计跑通了从质检到签发的全链路：植入问题全部命中，归因与情景结果自洽且可复算，大模型输出全部通过引用校验，越界提问被拒答。同样重要的是，我们也识别出了它的边界：合成数据不代表真实精度，引用校验不等于语义正确，关键词路由并不稳健。这些恰好指向下一步最值得做的事：用真实口径的数据做影子运行，并把校验从“数字与引用”扩展到“语义与遗漏”。')

# ===================== 附录 =====================
Hd('附录 A  原型清单与复现', 1)
Bul([('demo/InsightDesk.html', '：单文件产品原型，离线双击即可打开（内嵌图表库、引擎与预录结果）。'),
     ('demo/proxy.py', '：可选的本地代理，用于“HY4 实时”模式；密钥通过环境变量传入，不写入任何文件。'),
     ('engine/', '：合成数据、质检、预测、情景与归因引擎（engine.js），证据包、提示词、引用校验器与意图路由（evidence.js），预录脚本（gen_cache.js）。'),
     ('designs/课堂展示/慧报InsightDesk-课堂展示.html', '：18 页课堂展示页，已内嵌 Demo，离线双击即可放映。')], size=10.5)
P('三种运行模式：“模板”完全离线、确定性；“HY4 预录”使用已通过校验的真实模型输出，离线可用；“HY4 实时”需要本地运行 proxy.py 并能访问模型服务，检测不到时自动回落到预录结果。', indent=False)
Hd('附录 B  参考资料', 1)
REFS = ['财政部. 企业会计准则第 25 号——保险合同（财会〔2020〕20 号）及修订印发通知. 2020 年 12 月.',
        '财政部会计司有关负责人就新保险合同准则发布实施答记者问. 2020 年 12 月 24 日.',
        '中国银保监会. 保险公司偿付能力监管规则（Ⅱ）及偿二代二期工程相关报道. 中国证券报·中证网，2022 年 1 月 4 日.',
        '中国银行保险报. 2021 年中国保险业回眸与思考（上）——偿付能力达标三项指标.',
        '证券时报·中证网. 保险偿付规则过渡期延长 业界期待更多逆周期实招（引用金融监管总局的行业偿付能力数据与过渡期安排）. 2025 年 1 月 8 日.']
for i, t in enumerate(REFS, 1):
    q = doc.add_paragraph(); q.paragraph_format.space_after = Pt(2); q.paragraph_format.left_indent = Cm(0.9); q.paragraph_format.first_line_indent = Cm(-0.9)
    r = q.add_run(f'[{i}]　' + t); set_run_font(r, size=9.5, color=TXT)


# ===================== 附录 C =====================
U = json.load(open(os.path.join(HERE, '..', 'slides', 'usage.json'), encoding='utf-8'))
def _usd(x):
    p = U['pricing'][x['model']]; return (x['in'] * p['in'] + x['out'] * p['out'] + x['cw'] * p['cw'] + x['cr'] * p['cr']) / 1e6
_T = {'in': 0, 'out': 0, 'cw': 0, 'cr': 0, 'usd': 0.0, 'turns': 0}; _M = {}
for _x in U['sessions']:
    for _k in ['in', 'out', 'cw', 'cr']: _T[_k] += _x[_k]
    _T['usd'] += _usd(_x); _T['turns'] += _x['turns']
    _m = _M.setdefault(_x['model'], {'tok': 0, 'usd': 0.0}); _m['tok'] += _x['in'] + _x['out'] + _x['cw'] + _x['cr']; _m['usd'] += _usd(_x)
_TOK = _T['in'] + _T['out'] + _T['cw'] + _T['cr']
_SO, _OP = _M['Claude Sonnet 5.5'], _M['Claude Opus 5.5']
_hit = _T['cr'] / (_T['in'] + _T['cw'] + _T['cr'])
Hd('附录 C  Vibe Coding 分工与 Token 用量', 1)
P(f'本项目从选题调研到课堂展示，全部在 WorkBuddy 中以对话式编程（Vibe Coding）完成，共 {len(U["sessions"])} 个会话、{_T["turns"]} 轮对话。前置工作、引擎开发、Demo 搭建、报告与手册由 WorkBuddy 接入 Claude Sonnet 5.5 完成；课堂展示页由 Claude Opus 5.5 完成。混元 HY4 是产品运行时被调用的模型，负责生成评论与问答，不参与开发。')
Tbl(['阶段', '模型', '主要产出'],
    [['前置工作', 'Claude Sonnet 5.5', '选题对比、用户与痛点清单、四条设计原则、五层架构'],
     ['引擎开发', 'Claude Sonnet 5.5', 'engine.js、evidence.js、gen_cache.js、stats.json'],
     ['Demo 搭建', 'Claude Sonnet 5.5', 'InsightDesk.html（7 个模块）；评审后修复 5 处缺陷、收紧校验器'],
     ['报告与手册', 'Claude Sonnet 5.5', '本报告、使用手册、7 张图表与界面截图'],
     ['展示页', 'Claude Opus 5.5', '18 页课堂展示（动效、图表、Demo 离线内嵌）'],
     ['产品运行时', '混元 HY4（no_think）', '18 份评论、情景简报、问答与异常判断（19 次调用）']],
    widths=[2.6, 3.6, 9.8], caption='表 C-1  模型分工')
_rows = []
for _x in U['sessions']:
    _rows.append([_x['date'][5:] + ' ' + _x['time'], _x['title'], _x['model'].replace('Claude ', ''), f"{_x['in']:,}", f"{_x['out']:,}", f"{_x['cw']:,}", f"{_x['cr']:,}", f"{_usd(_x):.2f}"])
_rows.append(['合计', '', '', f"{_T['in']:,}", f"{_T['out']:,}", f"{_T['cw']:,}", f"{_T['cr']:,}", f"{_T['usd']:.2f}"])
_t = Tbl(['时间', '任务', '模型', '输入', '输出', '缓存写入', '缓存读取', '费用（美元）'], _rows,
    widths=[1.9, 3.9, 1.8, 1.5, 1.6, 1.7, 2.0, 1.6], size=8, caption='表 C-2  Token 用量与费用（按会话）', align_right=(3, 4, 5, 6, 7))
for _r in _t.rows[-1:]:
    for _c in _r.cells:
        for _pp in _c.paragraphs:
            for _rn in _pp.runs: _rn.font.bold = True
P(f'合计 {_TOK:,} tokens（约 {_TOK/1e8:.2f} 亿），费用 {_T["usd"]:.2f} 美元，约合人民币 {_T["usd"]*U["fx"]:.2f} 元（按 1 美元 = {U["fx"]:.2f} 元）。其中 Sonnet 5.5 共 {_SO["tok"]:,} tokens、{_SO["usd"]:.2f} 美元（{_SO["usd"]/_T["usd"]*100:.0f}%），Opus 5.5 共 {_OP["tok"]:,} tokens、{_OP["usd"]:.2f} 美元（{_OP["usd"]/_T["usd"]*100:.0f}%）。缓存命中率 {_hit*100:.1f}%：多轮对话中项目上下文大量复用，是总费用较低的主要原因。')
P(f'计价口径（美元 / 百万 tokens，输入 / 输出 / 缓存写入 / 缓存读取）：Sonnet 5.5 为 3.00 / 15.00 / 3.75 / 0.30，Opus 5.5 为 5.00 / 25.00 / 6.25 / 0.50。产品运行时的 HY4 预录共 {U["runtime"]["calls"]} 次调用，输入 {U["runtime"]["in"]:,} + 输出 {U["runtime"]["out"]:,} = {U["runtime"]["in"]+U["runtime"]["out"]:,} tokens，未计入上表。', indent=False, size=9.5, color=GREY)

# ===================== 目录（TOC 域）=====================
from docx.enum.style import WD_STYLE_TYPE
for lv, (ind, sz, bd) in {1: (0, 10.5, True), 2: (0.6, 10, False)}.items():
    stl = doc.styles.add_style(f'toc {lv}', WD_STYLE_TYPE.PARAGRAPH); stl.base_style = doc.styles['Normal']
    stl.font.size = Pt(sz); stl.font.bold = bd
    stl.paragraph_format.left_indent = Cm(ind); stl.paragraph_format.space_before = Pt(5 if lv == 1 else 0); stl.paragraph_format.space_after = Pt(2); stl.paragraph_format.line_spacing = 1.25
    tabs = OxmlElement('w:tabs'); tb = OxmlElement('w:tab')
    for k, v in [('val', 'right'), ('leader', 'dot'), ('pos', str(int(16.4 / 2.54 * 1440)))]: tb.set(qn('w:' + k), v)
    tabs.append(tb); stl.element.get_or_add_pPr().append(tabs)
def _fc(par, typ):
    r = par.add_run(); e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), typ); r._r.append(e)
prev = TOC_ANCHOR._p
for i, (t, lv) in enumerate(HEADS):
    q = doc.add_paragraph(style=f'toc {lv}')
    if i == 0:
        _fc(q, 'begin'); r = q.add_run(); it = OxmlElement('w:instrText'); it.set(qn('xml:space'), 'preserve'); it.text = ' TOC \\o "1-2" \\h \\z \\u '; r._r.append(it); _fc(q, 'separate')
    r = q.add_run(t); set_run_font(r, size=10.5 if lv == 1 else 10, color=TXT, bold=(lv == 1))
    if i == len(HEADS) - 1: _fc(q, 'end')
    prev.addnext(q._p); prev = q._p
TOC_P._p.getparent().remove(TOC_P._p)
# 打开时让 Word / WPS 更新目录页码
us = OxmlElement('w:updateFields'); us.set(qn('w:val'), 'true')
_se = doc.settings.element
for _tag in ['hdrShapeDefaults', 'footnotePr', 'endnotePr', 'compat', 'docVars', 'rsids']:
    _x = _se.find(qn('w:' + _tag))
    if _x is not None: _x.addprevious(us); break
else: _se.append(us)

# ===================== 页眉页脚 =====================
for s in doc.sections:
    hp = s.header.paragraphs[0]; hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = hp.add_run('慧报 InsightDesk · 保险管理报表智能工作台'); set_run_font(r, size=8.5, color=GREY)
    fp = s.footer.paragraphs[0]; fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run('— '); set_run_font(r, size=9, color=GREY); field(fp, 'PAGE'); r = fp.add_run(' —'); set_run_font(r, size=9, color=GREY)
s0 = doc.sections[0]; s0.different_first_page_header_footer = True

# 更新域 + 元数据
cp_ = doc.core_properties; cp_.title = '慧报 InsightDesk：保险管理报表智能工作台——产品方案与原型验证'; cp_.author = ''; cp_.subject = '保险×人工智能'
out = os.path.join(HERE, '慧报InsightDesk-产品方案与原型验证报告.docx')
b.save(out); print('OK', out)
