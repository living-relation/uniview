"""Opens every supported file type and checks what the viewer made of it."""
from common import *
MODELS = {'asm.step': (2, 'mm'), 'inch.stp': (1, 'in'), 'plate.iges': (1, 'mm'), 'plate.brep': (1, 'mm'), 'plate.3mf': (1, 'mm'), 'plate.obj': (1, 'mm'), 'plate.ply': (1, 'mm'), 'plate.glb': (1, 'm'), 'plate_ascii.stl': (1, 'mm')}
DOCS = ['test.pdf', 'test.docx', 'test.json', 'parts.csv', 'notes.txt', 'readme.md', 'part.gcode', 'pic.svg', 'pic.png', 'pic.jpg', 'pic.webp', 'pic.gif', 'pic.bmp']
INFO = """(()=>{const s=UniView.state,f=s.files[s.cur];if(!f)return null;if(f.model){const m=f.model,bb=m.bodies[0].tp.bbox;return {name:f.name,bodies:m.bodies.length,unit:m.unit,closed:m.bodies.every(b=>b.tp.closed),size:[0,1,2].map(i=>+(bb[1][i]-bb[0][i]).toFixed(2)),circles:m.bodies[0].tp.edges.filter(e=>e.kind==='circle').length}}
const d=document.querySelector('#doc');return {name:f.name,canvases:d.querySelectorAll('canvas').length,imgW:(d.querySelector('img')||{}).naturalWidth||0,text:d.innerText.length,cells:d.querySelectorAll('td,th').length}})()"""
async def main():
    async with async_playwright() as p:
        b, cx, pg, errs = await launch(p)
        async def op(n):
            await pg.evaluate(f"UniView.openUrl('{FIX}{n}').then(()=>1)"); await pg.wait_for_timeout(250); return await pg.evaluate(INFO)
        for n, (bodies, unit) in MODELS.items():
            r = await op(n); check(n, bool(r) and r['name'] == n and r['bodies'] == bodies and r['unit'] == unit and r['closed'] and r['circles'] >= 2, r)
        r = await op('plate.iges'); check('plate size 60 x 40 x 10', r['size'] == [60, 40, 10], r['size'])
        for n in DOCS:
            r = await op(n); ok = bool(r) and r['name'] == n and (r['canvases'] == 3 if n.endswith('.pdf') else r['imgW'] > 0 if n.startswith('pic.') else r['text'] > 5)
            check(n, ok, r)
        before = await pg.evaluate('UniView.state.files.length'); await pg.evaluate(f"UniView.openUrl('{FIX}fake.sldprt').then(()=>1)")
        check('native CAD file is refused with a message', await pg.evaluate('UniView.state.files.length') == before and 'STEP' in await pg.evaluate("document.querySelector('#toast').textContent"))
        # a model stored as base64 text opens under its own name, and one file that fails does not stop the rest of the start list
        import base64
        raw = base64.b64encode(open(os.path.join(ROOT, 'test/fixtures/plate.glb'), 'rb').read()).decode()
        await pg.route('**/files/manifest.json', lambda r: r.fulfill(json={'files': ['gone.step', 'plate.glb.b64.txt', 'funnel.step.b64.txt'], 'open': 0}))
        await pg.route('**/files/plate.glb.b64.txt', lambda r: r.fulfill(content_type='text/plain', body=raw + '\n'))
        await pg.goto(URL); await pg.wait_for_function('window.UniView && UniView.state.files.length > 1', timeout=60000); await pg.wait_for_timeout(600)
        r = await pg.evaluate(INFO); check('base64 model in the start list', r['name'] == 'plate.glb' and r['closed'] and r['circles'] >= 2, r)
        check('no page errors', not errs, errs); await b.close()
run(main)
