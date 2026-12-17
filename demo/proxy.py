#!/usr/bin/env python3
"""InsightDesk 本地代理：把浏览器请求转发给 OpenAI 兼容的模型网关（默认按混元 HY4 的请求格式）。网关地址用环境变量 HY_BASE 配置。
用法：  export HYKEY=sk-xxxx   然后   python3 proxy.py
Key 只从环境变量读取，不写入任何文件。仅依赖 Python 标准库。
"""
import os, sys, json, time, getpass, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = os.environ.get('HY_BASE', 'https://your-llm-gateway.example.com/v1')
PORT = int(os.environ.get('PORT', '8787'))
KEY = os.environ.get('HYKEY') or getpass.getpass('请输入 HY4 API Key（输入不回显）：').strip()
DIRECT = urllib.request.build_opener(urllib.request.ProxyHandler({}))   # 直连，绕过系统代理
VIASYS = urllib.request.build_opener()                                  # 走系统代理（备用）
_up = {'t': 0, 'ok': False}


def call(path, body=None, timeout=90):
    last = None
    for op in (DIRECT, VIASYS):
        try:
            req = urllib.request.Request(BASE + path, data=body, method='POST' if body is not None else 'GET',
                                         headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
            with op.open(req, timeout=timeout) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()
        except Exception as e:  # 网络层失败，换下一种出口
            last = e
    raise last


class H(BaseHTTPRequestHandler):
    def _cors(self):
        # 只允许本地打开的页面（file:// 的 Origin 为 null，或 localhost/127.0.0.1）调用，避免你浏览的其他网站借代理消耗 Key
        o = self.headers.get('Origin', '')
        if o == 'null' or o.startswith(('http://127.0.0.1', 'http://localhost')):
            self.send_header('Access-Control-Allow-Origin', o)
            self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        self.send_header('Access-Control-Allow-Private-Network', 'true')

    def _send(self, code, data, ct='application/json'):
        self.send_response(code); self._cors()
        self.send_header('Content-Type', ct); self.send_header('Content-Length', str(len(data))); self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self._send(204, b'')

    def do_GET(self):
        if self.path.startswith('/health'):
            if time.time() - _up['t'] > 15:
                try:
                    s, _ = call('/models', None, 4); _up.update(t=time.time(), ok=(s == 200))
                except Exception:
                    _up.update(t=time.time(), ok=False)
            return self._send(200, json.dumps({'ok': True, 'upstream': _up['ok']}).encode())
        self._send(404, b'{}')

    def do_POST(self):
        if not self.path.startswith('/chat'):
            return self._send(404, b'{}')
        n = int(self.headers.get('Content-Length', 0))
        if n > 200_000:
            return self._send(413, json.dumps({'error': {'message': '请求体过大'}}).encode())
        body = self.rfile.read(n)
        try:
            s, d = call('/chat/completions', body)
            if s in (401, 403) and not d.strip().startswith(b'{'):
                d = json.dumps({'error': {'message': '被模型网关拒绝（401/403）：请确认 Key 有效，且这台电脑有权限访问该网关'}}).encode()
            self._send(s, d)
        except Exception as e:
            self._send(502, json.dumps({'error': {'message': '上游不可达：' + str(e)}}).encode())

    def log_message(self, *a):
        sys.stderr.write('[proxy] %s\n' % (a[0] % a[1:]))


if __name__ == '__main__':
    print('InsightDesk 代理已启动： http://127.0.0.1:%d  → %s' % (PORT, BASE))
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
