#!/usr/bin/env python3
"""把 src/ 下的源码、引擎、ECharts、预录缓存内联为单文件 InsightDesk.html（可离线双击打开）。"""
import re, os
D = os.path.dirname(os.path.abspath(__file__))
E = os.path.join(D, '..', 'engine')
def read(p):
    with open(p, encoding='utf-8') as f: return f.read()
SRC = {
    'style.css': os.path.join(D, 'src', 'style.css'),
    'echarts.min.js': os.path.join(D, 'echarts.min.js'),
    'engine.js': os.path.join(E, 'engine.js'),
    'evidence.js': os.path.join(E, 'evidence.js'),
    'llm_cache.js': os.path.join(D, 'llm_cache.js'),
}
for n in ['core', 'llm-client', 'view-boot', 'view-cockpit', 'view-quality', 'view-csm', 'view-scenario', 'view-ai', 'view-review', 'main']:
    SRC[n + '.js'] = os.path.join(D, 'src', n + '.js')
html = read(os.path.join(D, 'src', 'index.src.html'))
def sub(m):
    name = m.group(1); txt = read(SRC[name])
    return txt.replace('</script>', '<\\/script>') if name.endswith('.js') else txt
html = re.sub(r'/\*INLINE:([\w\-.]+)\*/', sub, html)
out = os.path.join(D, 'InsightDesk.html')
with open(out, 'w', encoding='utf-8') as f: f.write(html)
print('OK', out, round(len(html) / 1024), 'KB')
