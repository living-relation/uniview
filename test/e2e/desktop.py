"""Mouse controls and the measure tool on a desktop-size page."""
from common import *
async def main():
    async with async_playwright() as p:
        b, cx, pg, errs = await launch(p); ev = pg.evaluate; w = pg.wait_for_timeout
        proj = lambda pt, body=0: ev(f"UniView.project({json.dumps(pt)},UniView.state.model.bodies[{body}])")
        cam = lambda: ev('[UniView.camera.cx,UniView.camera.cy,UniView.camera.h,...UniView.camera.q.toArray()].map(v=>+v.toFixed(5))')
        await ev(f"UniView.openUrl('{FIX}asm.step').then(()=>1)"); await w(300)
        await pg.click('#bMeasure'); check('measure switches to shaded with edges', await ev('UniView.prefs.style') == 'edges')
        s = math.sqrt(0.5) * 4
        xy = await proj([-15 + s, -s, 5]); await pg.mouse.move(*xy); await w(150); await pg.mouse.click(*xy); r = await ev(MR); check('hole edge gives diameter 8', 'Diameter\t8.000 mm' in r, r)
        xy = await proj([15 + s, -s, 5]); await pg.mouse.click(*xy); r = await ev(MR); check('two holes give centre distance 30', '30.000 mm' in r, r)
        await pg.mouse.click(640, 780); check('click on empty space keeps the picks', await ev('UniView.state.sel.length') == 2)
        await pg.keyboard.press('Escape'); check('first Esc clears picks, keeps tool', await ev('[UniView.state.sel.length,UniView.state.measure]') == [0, True])
        xy = await proj([0, -10, 20], 1); await pg.mouse.click(*xy); r = await ev(MR); check('pin face gives diameter 20', 'Diameter\t20.000 mm' in r, r)
        await pg.keyboard.press('Escape'); await pg.locator('#side .row span', has_text='pin').click(); r = await ev(MR); check('body pick gives volume and area', 'Volume' in r and 'Surface area' in r, r)
        await pg.locator('#mUnits button', has_text='Both').click(); r = await ev(MR); check('dual units show mm and inch', ' mm' in r and ' in' in r)
        await pg.locator('#mUnits button', has_text='mm').click(); await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); check('second Esc closes the tool', not await ev('UniView.state.measure'))
        c0 = await cam(); await pg.mouse.move(640, 450); await pg.mouse.down(button='middle'); await pg.mouse.move(740, 400, steps=5); await pg.mouse.up(button='middle'); c1 = await cam()
        check('middle drag rotates', c0[3:] != c1[3:]); check('rotation keeps the model centre still', c0[:3] == c1[:3])
        await pg.mouse.down(button='left'); await pg.mouse.move(600, 300, steps=5); await pg.mouse.up(button='left'); check('left drag does not rotate', c1 == await cam())
        await pg.keyboard.down('Control'); await pg.mouse.move(640, 450); await pg.mouse.down(button='middle'); await pg.mouse.move(700, 480, steps=4); await pg.mouse.up(button='middle'); await pg.keyboard.up('Control'); c2 = await cam()
        check('ctrl + middle drag pans only', c2[:2] != c1[:2] and c2[2:] == c1[2:])
        await pg.mouse.move(900, 300); a = await ev("UniView.project([15,0,5],UniView.state.model.bodies[0])"); await pg.mouse.move(*a); await pg.mouse.wheel(0, -400); await w(100); a2 = await ev("UniView.project([15,0,5],UniView.state.model.bodies[0])"); c3 = await cam()
        check('wheel zooms toward the pointer', c3[2] < c2[2] and abs(a[0] - a2[0]) + abs(a[1] - a2[1]) < 2, [a, a2])
        await pg.locator('#gViews button').nth(2).click(); await w(500); await pg.keyboard.press('f'); await w(500)
        xy = await proj([22, 12, 5]); await pg.mouse.click(*xy, button='right'); await w(150)
        names = await ev("[...document.querySelectorAll('#ctx button')].map(b=>b.title).join(' | ')"); check('right-click toolbar leaves out the current view', 'Top view' not in names and 'Front view' in names and 'square-on' in names, names)
        await pg.keyboard.press('Escape'); await pg.click('#bProj'); check('perspective toggle', await ev('UniView.prefs.proj') == 'persp'); await pg.click('#bProj')
        for i, sname in enumerate(['wire', 'hidden', 'hlr', 'shaded', 'edges']):
            await pg.locator('#gStyles button').nth(i).click(); await w(120); check('style ' + sname, await ev('UniView.prefs.style') == sname)
        check('no page errors', not errs, errs); await b.close()
run(main)
