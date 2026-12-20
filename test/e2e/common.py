import asyncio, json, math, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = int(os.environ.get('UNIVIEW_PORT', '8765'))
URL = f'http://localhost:{PORT}/app/index.html'
FIX = '../test/fixtures/'
ARGS = ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
MR = "document.querySelector('#mres').innerText.replace(/\\n/g,' | ')"

def serve():
    p = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.0)
    return p

async def launch(p, **ctx):
    kw = {'args': ARGS}
    if os.environ.get('CHROME'): kw['executable_path'] = os.environ['CHROME']
    b = await p.chromium.launch(**kw)
    cx = await b.new_context(**(ctx or {'viewport': {'width': 1280, 'height': 800}}))
    pg = await cx.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
    await pg.goto(URL); await pg.wait_for_function('window.UniView && UniView.state.files.length > 0', timeout=60000); await pg.wait_for_timeout(600)
    return b, cx, pg, errs

def check(name, ok, detail=''):
    print(('PASS ' if ok else 'FAIL ') + name + (' : ' + str(detail) if detail != '' else ''))
    if not ok: check.failed += 1
check.failed = 0

def run(main):
    srv = serve()
    try: asyncio.run(main())
    finally: srv.terminate()
    print('\n%d failed' % check.failed); sys.exit(1 if check.failed else 0)
