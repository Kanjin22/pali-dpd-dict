"""UI test for words that a printed hyphen splits (v1.5.1). Needs the app served over http, e.g.
     python3 -m http.server 8765 --directory <worktree> &
     python3 build/tests/ui_hyphen.py           (BASE=http://localhost:8765/ by default)"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('BASE', 'http://localhost:8765/')
READY = "window.paliDebug && window.paliDebug.dpd() && window.paliDebug.decon()"
ok = True
GROUPS = """() => { const m = {}; document.querySelectorAll('#bkText .tk').forEach(b => { (m[b.dataset.tk] = m[b.dataset.tk] || []).push(b.querySelector('.t').textContent); });
  return Object.values(m).filter(a => a.length > 1); }"""


def check(name, cond, extra=''):
    global ok
    print(('PASS ' if cond else 'FAIL ') + name, extra if not cond else '')
    ok = ok and bool(cond)


async def new_page(browser, w=420, h=900):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    await ctx.route('**/data/splits-extra.json', lambda r, q: r.fulfill(status=200, content_type='application/json', body='{}'))
    await ctx.add_init_script("try { if (localStorage.getItem('pali-book-faith') === null) localStorage.setItem('pali-book-faith', 'false') } catch (e) {}")   # start in the paragraph view
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and pg.errs.append('console: ' + m.text))
    await pg.goto(BASE + 'index.html'); await pg.wait_for_function(READY, timeout=120000); await pg.wait_for_timeout(400)
    return ctx, pg


async def open_page(pg, book, n, faithful):
    await pg.click('#openBook'); await pg.wait_for_selector('button[data-book]', timeout=20000)
    await pg.click(f'button[data-book="{book}"]'); await pg.wait_for_selector('#bkTitle', timeout=30000)
    if faithful and not await pg.is_checked('#bkFaith'): await pg.click('#bkFaith'); await pg.wait_for_timeout(300)
    await pg.fill('#bkPage', str(n)); await pg.press('#bkPage', 'Enter'); await pg.wait_for_timeout(450)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, pg = await new_page(b)

        # ---- a hyphen inside a verse line (sp1 p21), line view ----
        await open_page(pg, 'sp1', 21, True)
        g = await pg.evaluate(GROUPS)
        check('line view: the two halves of a verse word are tied', ['เทสนาสาสนกถา', 'เภทนฺเตสุ'] in g, str(g))
        check('line view: the hyphen is still shown', await pg.evaluate("[...document.querySelectorAll('#bkText .tk')].some(b => b.textContent.includes('เทสนาสาสนกถา') && b.nextElementSibling && b.nextElementSibling.textContent.trim() === '-')"))
        n_tok = await pg.evaluate("new Set([...document.querySelectorAll('#bkText .tk')].map(b => b.dataset.tk)).size")
        check('the words are counted once', f'{n_tok} คำ' in await pg.inner_text('#bkTitle >> xpath=following::p[contains(@class,"how")][1]'), str(n_tok))
        await pg.locator('#bkText .tk', has_text='เภทนฺเตสุ').first.click(); await pg.wait_for_selector('#wsheet:not([hidden])')
        check('tapping the second half selects both halves', await pg.locator('#bkText .tk.sel').count() == 2, str(await pg.locator('#bkText .tk.sel').count()))
        sheet = await pg.inner_text('#wsBody')
        check('the sheet is about the whole word', 'desanāsāsanakathābhedantesu' in sheet or 'เทสนาสาสนกถาเภทนฺเตสุ' in sheet, sheet[:160])
        await pg.click('#wsClose')
        await pg.locator('#bkText .tk', has_text='เทสนาสาสนกถา').first.click(); await pg.wait_for_selector('#wsheet:not([hidden])')
        check('tapping the first half does the same', await pg.locator('#bkText .tk.sel').count() == 2 and sheet == await pg.inner_text('#wsBody'))
        await pg.click('#wsClose')

        # ---- the same page in the paragraph view: no hyphen, one word ----
        await pg.click('#bkFaith'); await pg.wait_for_timeout(500)
        check('paragraph view: one word, no hyphen left', await pg.locator('#bkText .tk', has_text='เทสนาสาสนกถาเภทนฺเตสุ').count() == 1
              and await pg.evaluate("![...document.querySelectorAll('#bkText .pn')].some(x => x.textContent.trim() === '-')"))
        check('paragraph view: nothing is tied (it has no pieces)', await pg.evaluate(GROUPS) == [])

        # ---- a hyphen at the end of a printed line (sp1 p7) ----
        await open_page(pg, 'sp1', 7, True)
        g = await pg.evaluate(GROUPS)
        check('line view: a word split at the end of a line is tied', any(len(x) == 2 and x[0].endswith('ปญฺจ') and x[1].startswith('อรหนฺตสตานิ') for x in g), str(g))
        check('the * marker is not shown', '*' not in await pg.inner_text('#bkText'))
        await pg.click('#bkFaith'); await pg.wait_for_timeout(400)
        check('paragraph view: joined as before', await pg.locator('#bkText .tk', has_text='เอเกนูนปญฺจอรหนฺตสตานิ').count() == 1)

        # ---- a word over several lines ----
        await open_page(pg, 'sp1', 18, True)
        check('a word over three lines: three tied pieces', any(len(x) == 3 for x in await pg.evaluate(GROUPS)))
        await open_page(pg, 'sp1', 131, True)
        check('a word over five lines: five tied pieces', any(len(x) >= 5 for x in await pg.evaluate(GROUPS)))
        big = [x for x in await pg.evaluate(GROUPS) if len(x) >= 5][0]
        await pg.locator('#bkText .tk', has_text=big[2]).first.click(); await pg.wait_for_selector('#wsheet:not([hidden])')
        check('tapping a middle piece selects all pieces', await pg.locator('#bkText .tk.sel').count() == len(big), str(await pg.locator('#bkText .tk.sel').count()))
        await pg.click('#wsClose')

        # ---- one line that ends a word and starts another (sp1 p18) ----
        await open_page(pg, 'sp1', 18, True)
        two = await pg.evaluate("[...document.querySelectorAll('#bkText p')].filter(p => { const t = [...p.querySelectorAll('.tk')]; if (t.length < 2) return false; const a = t[0].dataset.tk, z = t[t.length - 1].dataset.tk; return a !== z && document.querySelectorAll(`#bkText .tk[data-tk=\"${a}\"]`).length > 1 && document.querySelectorAll(`#bkText .tk[data-tk=\"${z}\"]`).length > 1; }).length")
        check('a line can end one tied word and start another', two >= 1, str(two))

        # ---- nothing to continue with ----
        await open_page(pg, 'sp2', 321, True)
        check('last line of a page: the hyphen stays and nothing is tied to it', not [x for x in await pg.evaluate(GROUPS) if any('ททฺทุ' in y for y in x)])
        check('and the page still shows', 'ททฺทุ' in await pg.inner_text('#bkText'))
        await open_page(pg, 'sp1', 8, True)
        check('footnote marks keep their hyphen and tie nothing', '๑-' in await pg.inner_text('#bkText') and await pg.evaluate(GROUPS) == [])
        check('no page errors in the book', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- the pasted-text reader joins Thai words (Roman text is left alone) ----
        ctx, pg = await new_page(b)
        await pg.click('#openRead'); await pg.wait_for_selector('#rdIn'); await pg.fill('#rdIn', 'ยตฺถปฺปติฏฺฐิตญฺเจต-      เมตํ วตฺวา\nsabba-   dhammo'); await pg.click('#rdGo'); await pg.wait_for_timeout(900)
        ids = await pg.evaluate("[...document.querySelectorAll('#rdOut .tk')].map(b => b.dataset.tk)")
        check('reader: a hyphenated Thai word is one button', len(ids) == 4 and len(set(ids)) == 4, str(ids))
        check('no page errors in the reader', not pg.errs, str(pg.errs))
        await ctx.close()

        # ---- small phone ----
        ctx, pg = await new_page(b, 360, 740)
        await open_page(pg, 'sp1', 21, True)
        await pg.locator('#bkText .tk', has_text='เภทนฺเตสุ').first.click(); await pg.wait_for_selector('#wsheet:not([hidden])')
        check('360px: nothing overflows with the sheet open', await pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
        await ctx.close()
        await b.close()
    print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)

asyncio.run(main())
