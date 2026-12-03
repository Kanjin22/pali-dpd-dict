"""UI test for picking / typing a split (v1.5.0). Needs the app served over http, e.g.
     python3 -m http.server 8765 --directory <worktree> &
     python3 build/tests/ui_splits.py           (BASE=http://localhost:8765/ by default)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('BASE', 'http://localhost:8765/')
READY = "window.paliDebug && window.paliDebug.dpd() && window.paliDebug.decon()"
ok = True


def check(name, cond, extra=''):
    global ok
    print(('PASS ' if cond else 'FAIL ') + name, extra if not cond else '')
    ok = ok and bool(cond)


async def new_page(browser, w=420, h=900, init=None, ctx=None, teacher='{}'):
    ctx = ctx or await browser.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    # the teacher's file is served as the test wants it, so the reader-side flows do not depend on what is checked in
    if teacher is not None:
        await ctx.route('**/data/splits-extra.json', serve(teacher))
    await ctx.add_init_script("try { localStorage.setItem('pali-book-wide', 'true') } catch (e) {}")   # the word list unfolded
    await ctx.add_init_script("try { if (localStorage.getItem('pali-book-faith') === null) localStorage.setItem('pali-book-faith', 'false') } catch (e) {}")   # start in the paragraph view
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and pg.errs.append('console: ' + m.text))
    if init: await ctx.add_init_script(init)
    await pg.goto(BASE + 'index.html')
    await pg.wait_for_function(READY, timeout=120000); await pg.wait_for_timeout(400)
    return ctx, pg


def serve(body):
    return lambda route, request: route.fulfill(status=200, content_type='application/json', body=body)


async def open_book(pg, n):
    await pg.click('#openBook'); await pg.wait_for_selector('button[data-book]', timeout=20000)
    await pg.click('button[data-book="sp1"]'); await pg.wait_for_selector('#bkTitle', timeout=30000)
    await pg.fill('#bkPage', str(n)); await pg.press('#bkPage', 'Enter'); await pg.wait_for_timeout(350)


def tok(pg, thai): return pg.locator('#bkText .tk', has_text=thai).first
def row(pg, part): return pg.locator(f'#bkWords > li:has(.dcp[data-w="{part}"])').first


async def open_sheet(pg, thai):
    await tok(pg, thai).click(); await pg.wait_for_selector('#wsheet:not([hidden]) details.spl', timeout=5000)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---- asambudhaṃ on page 1: the right split is among the candidates ----
        ctx, pg = await new_page(b)
        await open_book(pg, 1)
        check('before: computed split is labelled unsure', 'ไม่แน่ใจ' in await row(pg, 'budhaṃ').inner_text())
        await open_sheet(pg, 'อสมฺพุธํ')
        n = await pg.locator('#wsheet button.spc').count()
        check('sheet offers the splitter candidates', n >= 3, str(n))
        check('a + sambudhaṃ is one of them', await pg.locator('#wsheet button.spc[data-parts="a + sambudhaṃ"]').count() == 1)
        check('editor is open for a computed split', await pg.get_attribute('#wsheet details.spl', 'open') is not None)
        await pg.click('#wsheet button.spc[data-parts="a + sambudhaṃ"]'); await pg.wait_for_timeout(400)
        check('picked split shows in the word list as mine', 'แยกเอง' in await row(pg, 'sambudhaṃ').inner_text() and 'ไม่แน่ใจ' not in await row(pg, 'sambudhaṃ').inner_text())
        check('the word is still marked as a split in the text', 'cp' in (await tok(pg, 'อสมฺพุธํ').get_attribute('class')).split())
        check('sheet re-opens on the same word', await pg.locator('#wsheet:not([hidden]) details.spl').count() == 1 and 'แยกเอง' in await pg.inner_text('#wsBody'))
        check('book page is kept', 'หน้า ๑ /' in await pg.inner_text('#bkTitle'))
        await pg.reload(); await pg.wait_for_function(READY, timeout=120000); await open_book(pg, 1)
        check('choice survives a reload', 'แยกเอง' in await row(pg, 'sambudhaṃ').inner_text())
        await open_sheet(pg, 'อสมฺพุธํ'); await pg.click('#spReset'); await pg.wait_for_timeout(400)
        check('reset returns to the computed split', 'ไม่แน่ใจ' in await row(pg, 'budhaṃ').inner_text())
        check('reset button gone when nothing is saved', await pg.locator('#spReset').count() == 0)
        # typed, Thai script
        await open_sheet(pg, 'อสมฺพุธํ')
        await pg.fill('#spIn', 'อ + สมฺพุธํ'); await pg.wait_for_timeout(200)
        check('preview shows the meaning of each part', await pg.locator('#spPrev li').count() == 2, str(await pg.locator('#spPrev li').count()))
        await pg.click('#spSave'); await pg.wait_for_timeout(400)
        check('typed Thai split is saved', 'แยกเอง' in await row(pg, 'sambudhaṃ').inner_text())
        check('copy button appears once something is saved', await pg.locator('#spCopy').count() == 1)
        await pg.click('#spReset')
        # junk input
        await pg.wait_for_timeout(300); await open_sheet(pg, 'อสมฺพุธํ')
        before = await pg.evaluate("localStorage.getItem('pali-splits')")
        for junk in ['', '+', 'a', 'a + w', '<img src=x onerror=window.__pwn=1> + a', 'a' * 500]:
            await pg.evaluate("document.querySelector('#toast').textContent = ''")
            await pg.fill('#spIn', junk); await pg.click('#spSave'); await pg.wait_for_timeout(150)
            check(f'junk {junk[:12]!r} is refused with a message', 'พิมพ์ส่วนที่แยก' in await pg.inner_text('#toast') and await pg.evaluate("localStorage.getItem('pali-splits')") == before, await pg.inner_text('#toast'))
        check('nothing was injected', await pg.evaluate("window.__pwn") is None)
        # parts that DPD does not know
        await pg.fill('#spIn', 'ghghgh + sambudhaṃ'); await pg.click('#spSave'); await pg.wait_for_timeout(400)
        r = pg.locator('#bkWords > li:has(.dcp[data-w="ghghgh"])').first
        check('a part unknown to DPD is saved and labelled', 'แยกเอง' in await r.inner_text())
        check('row with one known part keeps its known button', await r.locator('.bk-known').count() == 1 and await r.locator('.bk-known').get_attribute('data-lem') == 'sambudha')
        await open_sheet(pg, 'อสมฺพุธํ'); await pg.fill('#spIn', 'ghghgh + kkhkhk'); await pg.click('#spSave'); await pg.wait_for_timeout(400)
        r = pg.locator('#bkWords > li:has(.dcp[data-w="ghghgh"])').first
        check('row with no resolvable part has no known button', await r.count() == 1 and await r.locator('.bk-known').count() == 0)
        check('no page errors in the book flow', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- a word DPD already knows can still be split by the reader ----
        ctx, pg = await new_page(b)
        await open_book(pg, 5)
        t = pg.locator('#bkText .tk.ok').first; thai = await t.inner_text()
        await t.click(); await pg.wait_for_selector('#wsheet:not([hidden]) details.spl')
        check('editor is also there for a found word, closed', await pg.get_attribute('#wsheet details.spl', 'open') is None)
        await ctx.close()

        # ---- reader screen ----
        ctx, pg = await new_page(b)
        await pg.click('#openRead'); await pg.wait_for_selector('#rdIn'); await pg.fill('#rdIn', 'asambudhaṃ buddhanisevitaṃ'); await pg.click('#rdGo'); await pg.wait_for_timeout(800)   # the typing debounce (500 ms) must have fired before a word is tapped
        await pg.locator('#rdOut .tk').first.click(); await pg.wait_for_selector('#wsheet:not([hidden]) details.spl')
        await pg.click('#wsheet button.spc[data-parts="a + sambudhaṃ"]'); await pg.wait_for_timeout(500)
        check('reader keeps the typed text after saving', await pg.input_value('#rdIn') == 'asambudhaṃ buddhanisevitaṃ')
        check('reader sheet shows the saved split', 'แยกเอง' in await pg.inner_text('#wsBody'))
        check('no page errors in the reader flow', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- search page card ----
        ctx, pg = await new_page(b)
        await pg.fill('#q', 'asambudhaṃ'); await pg.wait_for_selector('button.spc[data-form]', timeout=20000)
        await pg.evaluate("document.querySelector('#toast').textContent = ''")
        await pg.click('button.spc[data-parts="a + sambudhaṃ"]'); await pg.wait_for_timeout(200)
        check('card button saves the split and says so', 'จดการแยก' in await pg.inner_text('#toast'), await pg.inner_text('#toast'))
        await pg.fill('#q', ''); await open_book(pg, 1)
        check('and the book uses it', 'แยกเอง' in await row(pg, 'sambudhaṃ').inner_text())
        await ctx.close()

        # ---- the teacher's file ----
        T = json.dumps({'asambudhaṃ': 'a + sambudhaṃ'}, ensure_ascii=False)
        ctx, pg = await new_page(b, teacher=T)
        await open_book(pg, 1)
        check('teacher split is used and labelled', 'ครูตรวจแล้ว' in await row(pg, 'sambudhaṃ').inner_text() and 'ไม่แน่ใจ' not in await row(pg, 'sambudhaṃ').inner_text())
        await open_sheet(pg, 'อสมฺพุธํ')
        check('sheet says who checked it', 'ครูตรวจแล้ว' in await pg.inner_text('#wsBody'))
        check('no reset button for a teacher split', await pg.locator('#spReset').count() == 0)
        await pg.click('#wsheet button.spc[data-parts="asaṃ + budhaṃ"]'); await pg.wait_for_timeout(400)
        check('the reader own choice wins over the teacher', 'แยกเอง' in await row(pg, 'budhaṃ').inner_text())
        await open_sheet(pg, 'อสมฺพุธํ'); await pg.click('#spReset'); await pg.wait_for_timeout(400)
        check('reset goes back to the teacher split', 'ครูตรวจแล้ว' in await row(pg, 'sambudhaṃ').inner_text())
        check('no page errors with a teacher file', not pg.errs, str(pg.errs))
        await ctx.close()
        # the file that is shipped
        ctx, pg = await new_page(b, teacher=None)
        await open_book(pg, 1)
        check('the shipped teacher file covers asambudhaṃ', 'ครูตรวจแล้ว' in await row(pg, 'sambudhaṃ').inner_text())
        await ctx.close()
        # missing, broken or odd teacher files never get in the way
        for body, label in [(None, 'aborted'), ('[]', 'a list'), ('null', 'null'), ('{"x":5,"asambudhaṃ":7,"__proto__":"a + b"}', 'odd values'), ('not json', 'not json'), ('', 'empty')]:
            ctx, pg = await new_page(b, teacher=None)
            if body is None: await ctx.route('**/data/splits-extra.json', lambda r: r.abort())
            else: await ctx.route('**/data/splits-extra.json', serve(body))
            await pg.reload(); await pg.wait_for_function(READY, timeout=120000); await pg.wait_for_timeout(400)
            await open_book(pg, 1)
            check(f'teacher file {label}: the split stays computed', 'ไม่แน่ใจ' in await row(pg, 'budhaṃ').inner_text())
            check(f'teacher file {label}: no page errors', not pg.errs, str(pg.errs))
            await ctx.close()
        # copying what the reader saved
        ctx, pg = await new_page(b, init="window.__clip = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__clip = t; return Promise.resolve(); } }, configurable: true });")
        await open_book(pg, 1); await open_sheet(pg, 'อสมฺพุธํ')
        check('no copy button before anything is saved', await pg.locator('#spCopy').count() == 0)
        await pg.click('#wsheet button.spc[data-parts="a + sambudhaṃ"]'); await pg.wait_for_timeout(400)
        await pg.click('#spCopy'); await pg.wait_for_timeout(200)
        check('copy puts the reader splits on the clipboard', 'asambudhaṃ → a + sambudhaṃ' in await pg.evaluate('window.__clip'), await pg.evaluate('window.__clip'))
        await ctx.close()

        # ---- damaged and blocked storage ----
        for init, label in [("try { localStorage.setItem('pali-splits', '{bad'); } catch (e) {}", 'corrupt text'),
                            ("try { localStorage.setItem('pali-splits', '[1]'); } catch (e) {}", 'a list'),
                            ("try { localStorage.setItem('pali-splits', '{\"__proto__\":\"a + b\",\"x\":5}'); } catch (e) {}", 'odd keys'),
                            ("Storage.prototype.setItem = function () { throw new Error('blocked'); };", 'blocked saving')]:
            ctx, pg = await new_page(b, init=init)
            await open_book(pg, 1); await open_sheet(pg, 'อสมฺพุธํ')
            await pg.click('#wsheet button.spc[data-parts="a + sambudhaṃ"]'); await pg.wait_for_timeout(400)
            check(f'{label}: picking still works', 'แยกเอง' in await row(pg, 'sambudhaṃ').inner_text())
            check(f'{label}: no page errors', not pg.errs, str(pg.errs))
            await ctx.close()

        # ---- small phone ----
        ctx, pg = await new_page(b, 360, 740)
        await open_book(pg, 1); await open_sheet(pg, 'อสมฺพุธํ'); await pg.fill('#spIn', 'อ + สมฺพุธํ + ' + 'ก' * 40); await pg.wait_for_timeout(300)
        check('sheet and editor fit 360px', await pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1 && document.querySelector('#wsheet').scrollWidth <= document.querySelector('#wsheet').clientWidth + 1"), str(await pg.evaluate("[document.documentElement.scrollWidth, document.querySelector('#wsheet').scrollWidth, document.querySelector('#wsheet').clientWidth]")))
        await ctx.close()
        await b.close()
    print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)

asyncio.run(main())
