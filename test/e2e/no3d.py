"""3D cannot start, or stops while the page is open: the page says so and the rest keeps working."""
import common
from common import *
SHOWN = "getComputedStyle(document.querySelector('#no3d')).display !== 'none' && document.querySelector('#no3d').innerText"
async def main():
    async with async_playwright() as p:
        b, cx, pg, errs = await launch(p, viewport={'width': 412, 'height': 780}, has_touch=True, is_mobile=True); ev = pg.evaluate; w = pg.wait_for_timeout
        check('no message while 3D works', await ev(SHOWN) is False)
        await ev("window.gl3 = document.querySelector('#vp canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); gl3.loseContext()"); await w(300)
        check('lost 3D picture: message is shown', 'stopped' in str(await ev(SHOWN)))
        await ev('gl3.restoreContext()'); await w(500); check('3D picture back: message is gone', await ev(SHOWN) is False); await b.close()
        common.ARGS[:] = ['--no-sandbox', '--disable-gpu', '--disable-3d-apis']
        b, cx, pg, errs = await launch(p, viewport={'width': 412, 'height': 780}, has_touch=True, is_mobile=True); ev = pg.evaluate; w = pg.wait_for_timeout
        check('no WebGL: message is shown', 'could not start 3D' in str(await ev(SHOWN)))
        check('no WebGL: the start file is still listed', await ev("UniView.state.files.length") == 1)
        await ev("UniView.load('note.txt', new TextEncoder().encode('hello doc').buffer)"); await w(500)
        check('no WebGL: a document opens', 'hello doc' in await ev("document.querySelector('#doc').innerText"))
        check('no WebGL: page keeps running', not [e for e in errs if e.startswith('PAGEERROR')], errs)
        if os.environ.get('SHOT'): await ev("0"); await pg.screenshot(path=os.environ['SHOT'])
        await b.close()
run(main)
