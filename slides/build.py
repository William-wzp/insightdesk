#!/usr/bin/env python3
"""把用量数据、讲稿与 Demo 内联进展示页，生成可离线双击打开的单文件 slides/insightdesk-slides.html。"""
import base64, json, os
D = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(D, 'index.src.html'), encoding='utf-8').read()
usage = json.load(open(os.path.join(D, 'usage.json'), encoding='utf-8'))
speech = json.load(open(os.path.join(D, 'speech_v3.json'), encoding='utf-8'))
demo = open(os.path.join(D, '..', 'demo', 'InsightDesk.html'), 'rb').read()
html = src.replace('/*__USAGE__*/null', json.dumps(usage, ensure_ascii=False))
html = html.replace('/*__SPEECH__*/null', json.dumps(speech, ensure_ascii=False))
html = html.replace('__DEMO_B64__', base64.b64encode(demo).decode('ascii'))
out = os.path.join(D, 'insightdesk-slides.html')
open(out, 'w', encoding='utf-8').write(html)
print('OK', out, round(len(html.encode('utf-8')) / 1024), 'KB')
