"""Measuring a mesh part with rounded corners: one face per click, outline, line and value."""
from common import *
SHOTS = os.environ.get('SHOTS')
async def main():
    async with async_playwright() as p:
        b, cx, pg, errs = await launch(p, viewport={'width': 1280, 'height': 800}, device_scale_factor=2 if SHOTS else 1); ev = pg.evaluate; w = pg.wait_for_timeout
        proj = lambda pt: ev(f"UniView.project({json.dumps(pt)},UniView.state.model.bodies[0])")
        async def shot(n):
            if SHOTS: await w(400); await pg.mouse.move(5, 790); await w(200); await pg.screenshot(path=f'{SHOTS}/{n}.png')
        await ev(f"UniView.openUrl('{FIX}clip.stl').then(()=>1)"); await w(300)
        await pg.click('#bMeasure')
        await ev("UniView.view('trimetric')"); await w(500); await pg.keyboard.press('f'); await w(500)
        await pg.mouse.click(*await proj([0, -12, 30])); r = await ev(MR); check('top click picks only the flat top', 'Flat face' in r and '1,000.00 mm²' in r, r); await shot('1-top')
        check('an area has no measure line', await ev('UniView.measureLines().length') == 0)
        await pg.keyboard.press('Escape'); q = 5 * math.sqrt(.5); await pg.mouse.click(*await proj([20 + q, -20, 25 + q])); r = await ev(MR); check('rounded corner is its own face', 'Radius\t5.000 mm' in r, r); check('radius shows its line', await ev('UniView.measureLines().length') == 1); await shot('2-corner')
        await pg.keyboard.press('Escape'); a = await proj([25, -20, 12]); await pg.mouse.click(*a); check('side face stops at the corner', 'Flat face' in await ev(MR)); await shot('3-side')
        await ev("UniView.view('left')"); await w(500); await pg.mouse.click(*await proj([-25, -20, 18]))
        r = await ev(MR); check('both sides picked: 50 mm square-on', '50.000 mm' in r, r); check('two faces highlighted', await ev('UniView.state.sel.length') == 2)
        await ev("UniView.view('front')"); await w(500); await shot('4-square-on-front')
        seg = (await ev('UniView.measureLines()'))[0]; check('line is square-on', abs(abs(seg[1][0] - seg[0][0]) - 50) < 1e-3 and abs(seg[0][1] - seg[1][1]) + abs(seg[0][2] - seg[1][2]) < 1e-3, seg)
        lb = await ev("(()=>{const r=document.querySelector('#labels .lbl').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); m = await proj([(seg[0][i] + seg[1][i]) / 2 for i in range(3)]); check('value sits on the line', abs(lb[0] - m[0]) + abs(lb[1] - m[1]) < 6, [lb, m])
        await pg.locator('#mMode button').nth(1).click(); seg = (await ev('UniView.measureLines()'))[0]; check('point-to-point shows its line too', math.dist(*seg) > 50, seg); await shot('5-point-to-point')
        check('no page errors', not errs, errs); await b.close()
run(main)
