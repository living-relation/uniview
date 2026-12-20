"""Phone-size page with touch: pan, pinch, rotate pad, tap, long press."""
from common import *
async def main():
    async with async_playwright() as p:
        b, cx, pg, errs = await launch(p, viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True, device_scale_factor=2); ev = pg.evaluate; w = pg.wait_for_timeout
        cdp = await cx.new_cdp_session(pg)
        async def touch(kind, pts): await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
        cam = lambda: ev('[UniView.camera.cx,UniView.camera.cy,UniView.camera.h,...UniView.camera.q.toArray()].map(v=>+v.toFixed(4))')
        check('rotate pad is shown', await ev("getComputedStyle(document.querySelector('#pad')).display") == 'grid')
        check('buttons are at least 42 px', await ev("Math.min(...[...document.querySelectorAll('#bar button, #pad button')].map(b=>b.getBoundingClientRect().height))") >= 42)
        c0 = await cam(); await touch('touchStart', [(200, 450)])
        for i in range(1, 6): await touch('touchMove', [(200 + i * 12, 450 + i * 8)])
        await touch('touchEnd', []); c1 = await cam(); check('one finger pans only', c0[:2] != c1[:2] and c0[2:] == c1[2:])
        await touch('touchStart', [(160, 450), (240, 450)])
        for i in range(1, 9): await touch('touchMove', [(160 - i * 8, 450), (240 + i * 8, 450)])
        await touch('touchEnd', []); c2 = await cam(); check('pinch zooms in, no rotation', c2[2] < c1[2] and c1[3:] == c2[3:], round(c1[2] / c2[2], 2))
        await pg.locator('#pad button[data-r=right]').tap(); await w(500); c3 = await cam(); ang = 2 * math.degrees(math.acos(min(1, abs(sum(x * y for x, y in zip(c2[3:], c3[3:]))))))
        check('arrow tap turns 15 degrees', abs(ang - 15) < 0.3, round(ang, 2))
        await pg.locator('#pad button[data-r=fit]').tap(); await w(500); await pg.locator('#bMeasure').tap(); await w(200)
        xy = await ev("UniView.project([26.2,0,60],UniView.state.model.bodies[0])"); await pg.touchscreen.tap(*xy); await w(300); r = await ev(MR); check('tap picks something to measure', ' mm' in r, r)
        await pg.locator('#bMeasure').tap(); await touch('touchStart', [(200, 420)]); await w(750); await touch('touchEnd', []); await w(200)
        check('press and hold opens the toolbar', await ev("getComputedStyle(document.querySelector('#ctx')).display") == 'flex')
        check('no page errors', not errs, errs); await b.close()
run(main)
